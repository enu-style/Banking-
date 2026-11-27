'use strict';

/**
 * BankLang execution engine.
 *
 * It does NOT run generated target code and has no access to SQL or the
 * operating system. It walks the validated AST and calls a fixed set of
 * typed banking functions (`deps`), the same ones the teller screens use:
 *   account  -> deps.createAccount   (opening balance is recorded as a DEPOSIT)
 *   deposit  -> deps.applyTransaction
 *   withdraw -> deps.applyTransaction
 *   balance  -> deps.readBalances
 *
 * The caller runs runProgram() inside ONE database transaction `tx`, so if any
 * statement fails the whole program is rolled back.
 */

const { AppError } = require('../utils/AppError');
const { formatMoney, toCents } = require('../utils/money');

const MAX_EXECUTABLE_STATEMENTS = 50;

function assertProgramSize(ast) {
  if (ast.body.length > MAX_EXECUTABLE_STATEMENTS) {
    throw new AppError(
      `An executed program can have at most ${MAX_EXECUTABLE_STATEMENTS} statements (this one has ${ast.body.length}).`,
      400,
      'PROGRAM_TOO_LONG'
    );
  }
}

// Rebuild the statement text for display.
function formatStatement(node) {
  switch (node.type) {
    case 'AccountStatement':
      return `account ${node.account} = ${node.amount};`;
    case 'DepositStatement':
      return `deposit ${node.account}, ${node.amount};`;
    case 'WithdrawStatement':
      return `withdraw ${node.account}, ${node.amount};`;
    default:
      return `balance ${node.account};`;
  }
}

// "10.5" -> "10.50"
const canonicalAmount = (text) => formatMoney(toCents(text));

/**
 * Executes the statements one after another.
 *
 * `results` is filled in as we go and belongs to the caller, so it still holds
 * the progress when an error is thrown. A thrown error carries `bankLangLine`.
 *
 * Existing accounts are locked first, in sorted order. Two programs that use
 * the same accounts in opposite orders therefore cannot deadlock each other.
 */
async function runProgram(tx, program, actor, deps, results) {
  const { ast, lockAccounts, accountNumbers, customerId, executionId } = program;

  for (const accountNumber of [...lockAccounts].sort()) {
    await deps.lockAccount(tx, accountNumber);
  }

  const shortId = String(executionId).slice(0, 8);
  const output = [];

  for (const node of ast.body) {
    const entry = { line: node.line, statement: formatStatement(node), status: 'PENDING' };
    results.push(entry);

    try {
      if (node.type === 'AccountStatement') {
        if (!customerId) {
          throw new AppError('A customer is required to create accounts', 400, 'CUSTOMER_REQUIRED');
        }
        const openingBalance = canonicalAmount(node.amount);
        const account = await deps.createAccount(
          tx,
          { customerId, accountType: 'SAVINGS', accountNumber: node.account, openingBalance },
          actor
        );
        entry.type = 'account';
        entry.balance = account.balance;
        entry.message = `Account ${node.account} created with balance ${account.balance}`;
      } else if (node.type === 'DepositStatement' || node.type === 'WithdrawStatement') {
        const isDeposit = node.type === 'DepositStatement';
        const receipt = await deps.applyTransaction(
          tx,
          {
            type: isDeposit ? 'DEPOSIT' : 'WITHDRAWAL',
            accountNumber: node.account,
            amount: canonicalAmount(node.amount),
            description: `BankLang ${shortId} line ${node.line}`,
          },
          actor
        );
        entry.type = isDeposit ? 'deposit' : 'withdraw';
        entry.referenceNumber = receipt.referenceNumber;
        entry.previousBalance = receipt.previousBalance;
        entry.newBalance = receipt.newBalance;
        entry.message = `${isDeposit ? 'Deposited' : 'Withdrew'} ${canonicalAmount(node.amount)}: ${receipt.previousBalance} -> ${receipt.newBalance}`;
      } else {
        const [row] = await deps.readBalances(tx, [node.account]);
        entry.type = 'balance';
        entry.balance = row.balance;
        entry.message = `Balance of ${node.account} is ${row.balance}`;
        output.push(`${node.account} balance: ${row.balance}`);
      }
      entry.status = 'OK';
    } catch (err) {
      entry.status = 'FAILED';
      err.bankLangLine = node.line;
      throw err;
    }
  }

  const finalBalances = await deps.readBalances(tx, accountNumbers);
  return { output, finalBalances };
}

// After a rollback, statements that had succeeded were undone too.
function markRolledBack(results) {
  for (const r of results) {
    if (r.status === 'OK') r.status = 'ROLLED_BACK';
  }
  return results;
}

/** Do the balances in the database match what the compiler predicted? */
function matchesPrediction(finalBalances, symbolTable) {
  const actual = new Map(finalBalances.map((b) => [b.accountNumber, b.balance]));
  return symbolTable.every((s) => actual.get(s.name) === canonicalAmount(s.finalBalance));
}

module.exports = {
  runProgram,
  markRolledBack,
  matchesPrediction,
  assertProgramSize,
  formatStatement,
  canonicalAmount,
  MAX_EXECUTABLE_STATEMENTS,
};
