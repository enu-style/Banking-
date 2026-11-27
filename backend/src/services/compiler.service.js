'use strict';

/**
 * Connects the BankLang compiler to the database.
 *
 *   compileSource   compile only (nothing is changed), the run is saved to the history
 *   executeProgram  compile, then execute inside ONE database transaction
 *   listHistory / getHistory   past runs (admin: all, teller: own)
 *
 * The compiler itself never touches the database. This service loads the
 * accounts the program mentions and passes them in.
 */

const prisma = require('../config/prisma');
const audit = require('./audit.service');
const { compile } = require('../compiler');
const { tokenize } = require('../compiler/lexer');
const {
  runProgram,
  markRolledBack,
  matchesPrediction,
  assertProgramSize,
} = require('../compiler/executor');
const { applyTransaction, lockAccount, runInTransaction } = require('./transaction.service');
const { createAccountInTx } = require('./account.service');
const { AppError, notFound } = require('../utils/AppError');
const { formatDecimal } = require('../utils/money');
const { buildPagination } = require('../utils/pagination');

const MAX_IDENTIFIERS_LOOKED_UP = 1000;

// ---------- helpers ----------

// Only the accounts the program mentions are loaded.
async function loadExistingAccounts(source) {
  const { tokens } = tokenize(source);
  const names = [...new Set(tokens.filter((t) => t.type === 'IDENTIFIER').map((t) => t.value))].slice(
    0,
    MAX_IDENTIFIERS_LOOKED_UP
  );
  if (names.length === 0) return [];

  const rows = await prisma.account.findMany({
    where: { accountNumber: { in: names } },
    select: { accountNumber: true, balance: true, status: true },
  });
  return rows.map((r) => ({ accountNumber: r.accountNumber, balance: formatDecimal(r.balance), status: r.status }));
}

const diagnostics = (result) => ({
  failedPhase: result.failedPhase,
  errors: result.errors,
  warnings: result.warnings,
  optimizationLog: result.optimizationLog,
  optimizationVerified: result.optimizationVerified,
});

// What is stored in the CompilerExecution table.
// astOutput holds the AST plus the compile diagnostics (errors, warnings, optimizations).
function toRecordData(source, result, userId) {
  const errorText = result.errors
    .map((e) => `[${e.phase}] line ${e.line}, column ${e.column}: ${e.message}`)
    .join('\n')
    .slice(0, 4000);

  return {
    userId,
    sourceCode: source,
    compilationStatus: result.success ? 'SUCCESS' : 'FAILED',
    tokenOutput: result.tokens,
    astOutput: { ast: result.ast, parseTreeText: result.parseTreeText, ...diagnostics(result) },
    symbolTable: result.symbolTable.length ? result.symbolTable : undefined,
    tacOutput: result.tac ? result.tac.text : null,
    optimizedTac: result.optimizedTac ? result.optimizedTac.text : null,
    targetCode: result.target ? result.target.text : null,
    errorMessage: errorText || null,
  };
}

// What the API returns after compiling.
function toCompileResponse(executionId, result) {
  return {
    executionId,
    success: result.success,
    failedPhase: result.failedPhase,
    errors: result.errors,
    warnings: result.warnings,
    tokens: result.tokens,
    ast: result.ast,
    parseTreeText: result.parseTreeText,
    symbolTable: result.symbolTable,
    tac: result.tac ? result.tac.text : null,
    optimizedTac: result.optimizedTac ? result.optimizedTac.text : null,
    optimizationLog: result.optimizationLog,
    optimizationVerified: result.optimizationVerified,
    targetCode: result.target ? result.target.text : null,
  };
}

async function compileWithDatabase(source, actor) {
  const existingAccounts = await loadExistingAccounts(source);
  const result = compile(source, { existingAccounts });
  return result;
}

// ---------- compile only ----------

async function compileSource(source, actor) {
  const result = await compileWithDatabase(source, actor);
  const record = await prisma.compilerExecution.create({ data: toRecordData(source, result, actor.id) });
  return toCompileResponse(record.id, result);
}

// ---------- compile + execute ----------

// The only operations the executor may perform. Same functions the teller screens use.
const deps = {
  lockAccount,
  applyTransaction,
  async createAccount(tx, args, actor) {
    const account = await createAccountInTx(tx, args, actor);
    return { accountNumber: account.accountNumber, balance: formatDecimal(account.balance) };
  },
  async readBalances(tx, accountNumbers) {
    const rows = await tx.account.findMany({
      where: { accountNumber: { in: accountNumbers } },
      select: { accountNumber: true, balance: true },
      orderBy: { accountNumber: 'asc' },
    });
    return rows.map((r) => ({ accountNumber: r.accountNumber, balance: formatDecimal(r.balance) }));
  },
};

function rollbackResult(err, results) {
  const expected = err instanceof AppError;
  if (!expected) console.error('BankLang execution failed unexpectedly:', err);
  markRolledBack(results);
  return {
    status: 'ROLLED_BACK',
    statements: results,
    output: [],
    finalBalances: [],
    matchesPrediction: null,
    error: {
      message: expected ? err.message : 'An unexpected error stopped the program. No changes were saved.',
      code: expected ? err.code : 'EXECUTION_FAILED',
      line: err.bankLangLine ?? null,
    },
  };
}

const saveExecution = (id, execution) =>
  prisma.compilerExecution.update({ where: { id }, data: { executionResult: execution } });

async function executeProgram({ source, customerId }, actor) {
  const result = await compileWithDatabase(source, actor);

  // Rules that need the compiled program, checked before anything is saved.
  if (result.success) {
    assertProgramSize(result.ast);
    const createsAccounts = result.ast.body.some((n) => n.type === 'AccountStatement');
    if (createsAccounts && !customerId) {
      throw new AppError(
        'This program creates accounts, so choose the customer who will own them (customerId).',
        400,
        'CUSTOMER_REQUIRED'
      );
    }
  }

  const record = await prisma.compilerExecution.create({ data: toRecordData(source, result, actor.id) });
  const response = toCompileResponse(record.id, result);

  // Invalid programs are never executed.
  if (!result.success) {
    const execution = {
      status: 'NOT_EXECUTED',
      statements: [],
      output: [],
      finalBalances: [],
      matchesPrediction: null,
      error: {
        message: 'The program has errors, so nothing was executed.',
        code: 'COMPILATION_FAILED',
        line: result.errors[0] ? result.errors[0].line : null,
      },
    };
    await saveExecution(record.id, execution);
    return { ...response, execution };
  }

  const lockAccounts = result.symbolTable.filter((s) => s.origin === 'database').map((s) => s.name);
  const accountNumbers = [...new Set(result.ast.body.map((n) => n.account))];
  const results = []; // filled by the executor; still available if the transaction fails

  let execution;
  try {
    const outcome = await runInTransaction(async (tx) => {
      const run = await runProgram(
        tx,
        { ast: result.ast, lockAccounts, accountNumbers, customerId, executionId: record.id },
        actor,
        deps,
        results
      );
      await audit.log(
        {
          userId: actor.id,
          action: 'BANKLANG_EXECUTED',
          entityType: 'CompilerExecution',
          entityId: record.id,
          description: `Executed BankLang program ${record.id.slice(0, 8)} (${results.length} statements)`,
        },
        tx
      );
      return run;
    });

    execution = {
      status: 'EXECUTED',
      statements: results,
      output: outcome.output,
      finalBalances: outcome.finalBalances,
      matchesPrediction: matchesPrediction(outcome.finalBalances, result.symbolTable),
      error: null,
    };
  } catch (err) {
    execution = rollbackResult(err, results);
  }

  await saveExecution(record.id, execution);
  return { ...response, execution };
}

// ---------- history ----------

const userSelect = { select: { id: true, fullName: true, role: true } };

async function listHistory({ status, page, limit }, actor) {
  const filters = [];
  if (status) filters.push({ compilationStatus: status });
  if (actor.role !== 'ADMIN') filters.push({ userId: actor.id }); // tellers see only their own runs
  const where = filters.length ? { AND: filters } : {};

  const [total, rows] = await Promise.all([
    prisma.compilerExecution.count({ where }),
    prisma.compilerExecution.findMany({
      where,
      select: {
        id: true,
        createdAt: true,
        sourceCode: true,
        compilationStatus: true,
        executionResult: true,
        errorMessage: true,
        user: userSelect,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    items: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      compilationStatus: r.compilationStatus,
      executionStatus: r.executionResult ? r.executionResult.status : null,
      sourcePreview: r.sourceCode.slice(0, 120),
      errorMessage: r.errorMessage ? r.errorMessage.slice(0, 200) : null,
      user: r.user,
    })),
    pagination: buildPagination(total, page, limit),
  };
}

async function getHistory(id, actor) {
  const r = await prisma.compilerExecution.findUnique({ where: { id }, include: { user: userSelect } });
  // Someone else's run is reported as "not found" for tellers.
  if (!r || (actor.role !== 'ADMIN' && r.userId !== actor.id)) throw notFound('Compiler run not found');

  const out = r.astOutput || {};
  return {
    id: r.id,
    createdAt: r.createdAt,
    user: r.user,
    sourceCode: r.sourceCode,
    compilationStatus: r.compilationStatus,
    failedPhase: out.failedPhase ?? null,
    errors: out.errors || [],
    warnings: out.warnings || [],
    tokens: r.tokenOutput || [],
    ast: out.ast ?? null,
    parseTreeText: out.parseTreeText || '',
    symbolTable: r.symbolTable || [],
    tac: r.tacOutput,
    optimizedTac: r.optimizedTac,
    optimizationLog: out.optimizationLog || [],
    targetCode: r.targetCode,
    execution: r.executionResult,
    errorMessage: r.errorMessage,
  };
}

module.exports = { compileSource, executeProgram, listHistory, getHistory, loadExistingAccounts };
