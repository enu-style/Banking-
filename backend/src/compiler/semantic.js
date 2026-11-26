'use strict';

/**
 * Phase 3: Semantic analysis.
 *
 * Builds the symbol table and simulates the program on it, statement by
 * statement, so every rule is checked against the balance the account
 * would have at that point:
 *   - account identifiers must exist (database or earlier `account` statement)
 *   - no duplicate account declarations
 *   - deposit/withdraw amounts must be greater than zero
 *   - the account must be ACTIVE for deposits and withdrawals
 *   - withdrawals must not exceed the balance (no overdraft)
 *   - balances must stay within the database limit
 *
 * `existingAccounts` is an array of { accountNumber, balance, status }
 * loaded from the database by the caller (the compiler stays database-free).
 */

const { toCents, fromCents, MAX_CENTS } = require('../utils/money');

function analyze(ast, existingAccounts = []) {
  const symbols = new Map();
  const errors = [];
  const warnings = [];

  for (const acc of existingAccounts) {
    const cents = toCents(String(acc.balance));
    if (cents === null || cents === Infinity) {
      throw new Error(`Invalid balance for account ${acc.accountNumber}`);
    }
    symbols.set(acc.accountNumber, {
      name: acc.accountNumber,
      origin: 'database',
      declaredLine: null,
      status: acc.status,
      initialCents: cents,
      balanceCents: cents,
      deposits: 0,
      withdrawals: 0,
      inquiries: 0,
    });
  }

  const addError = (code, message, node) =>
    errors.push({ phase: 'semantic', code, message, line: node.line, column: node.column });

  // Shared checks for deposit and withdraw. Returns the symbol if usable.
  function checkTransaction(node, verb) {
    const sym = symbols.get(node.account);
    let ok = true;
    if (!sym) {
      addError('UNKNOWN_ACCOUNT', `Unknown account '${node.account}': it does not exist in the database or in this program`, node);
      ok = false;
    }

    const cents = toCents(node.amount);
    if (cents === Infinity) {
      addError('AMOUNT_TOO_LARGE', `${verb} amount ${node.amount} exceeds the maximum allowed amount`, node);
      ok = false;
    } else if (cents === 0) {
      addError('NON_POSITIVE_AMOUNT', `${verb} amount must be greater than zero (got ${node.amount})`, node);
      ok = false;
    }

    if (sym && sym.status !== 'ACTIVE') {
      addError('ACCOUNT_NOT_ACTIVE', `Account '${node.account}' is ${sym.status}: ${verb.toLowerCase()}s are not allowed`, node);
      ok = false;
    }
    return ok ? { sym, cents } : null;
  }

  for (const node of ast.body) {
    switch (node.type) {
      case 'AccountStatement': {
        const cents = toCents(node.amount);
        if (symbols.has(node.account)) {
          const prev = symbols.get(node.account);
          const where = prev.origin === 'database' ? 'already exists in the database' : `was already declared on line ${prev.declaredLine}`;
          addError('DUPLICATE_ACCOUNT', `Duplicate account '${node.account}': it ${where}`, node);
        } else if (cents === Infinity) {
          addError('AMOUNT_TOO_LARGE', `Opening balance ${node.amount} exceeds the maximum allowed amount`, node);
        } else {
          symbols.set(node.account, {
            name: node.account,
            origin: 'program',
            declaredLine: node.line,
            status: 'ACTIVE',
            initialCents: cents,
            balanceCents: cents,
            deposits: 0,
            withdrawals: 0,
            inquiries: 0,
          });
        }
        break;
      }

      case 'DepositStatement': {
        const r = checkTransaction(node, 'Deposit');
        if (!r) break;
        if (r.sym.balanceCents + r.cents > MAX_CENTS) {
          addError('BALANCE_LIMIT_EXCEEDED', `Deposit would push '${node.account}' above the maximum allowed balance`, node);
          break;
        }
        r.sym.balanceCents += r.cents;
        r.sym.deposits += 1;
        break;
      }

      case 'WithdrawStatement': {
        const r = checkTransaction(node, 'Withdrawal');
        if (!r) break;
        if (r.cents > r.sym.balanceCents) {
          addError(
            'INSUFFICIENT_BALANCE',
            `Insufficient balance in '${node.account}': balance is ${fromCents(r.sym.balanceCents)} but withdrawal is ${node.amount}`,
            node
          );
          break;
        }
        r.sym.balanceCents -= r.cents;
        r.sym.withdrawals += 1;
        break;
      }

      case 'BalanceStatement': {
        const sym = symbols.get(node.account);
        if (!sym) {
          addError('UNKNOWN_ACCOUNT', `Unknown account '${node.account}': it does not exist in the database or in this program`, node);
          break;
        }
        if (sym.status !== 'ACTIVE') {
          warnings.push({
            phase: 'semantic',
            code: 'ACCOUNT_NOT_ACTIVE',
            message: `Account '${node.account}' is ${sym.status}; balance inquiry is allowed but no transactions are`,
            line: node.line,
            column: node.column,
          });
        }
        sym.inquiries += 1;
        break;
      }

      default:
        throw new Error(`Unknown AST node type: ${node.type}`);
    }
  }

  // Only accounts the program mentions belong in the symbol table
  // (the database may hold thousands of unrelated accounts).
  const used = new Set(ast.body.map((n) => n.account));
  const symbolTable = [...symbols.values()].filter((s) => used.has(s.name)).map((s) => ({
    name: s.name,
    origin: s.origin,
    declaredLine: s.declaredLine,
    status: s.status,
    initialBalance: fromCents(s.initialCents),
    finalBalance: fromCents(s.balanceCents),
    deposits: s.deposits,
    withdrawals: s.withdrawals,
    inquiries: s.inquiries,
  }));

  return { ok: errors.length === 0, symbolTable, errors, warnings };
}

module.exports = { analyze };
