'use strict';

/**
 * BankLang compiler pipeline.
 *
 *   source -> lexer -> parser -> semantic -> TAC -> optimizer -> target code
 *
 * The compiler never touches the database. The caller passes the accounts
 * that already exist (`existingAccounts`) and receives every phase's output.
 * The pipeline stops at the first phase that reports errors, but keeps the
 * output of the phases that did finish so the UI can still display them.
 */

const { tokenize } = require('./lexer');
const { parse, formatParseTree } = require('./parser');
const { analyze } = require('./semantic');
const { generateTac, interpretTac } = require('./tac');
const { optimize } = require('./optimizer');
const { generateTarget } = require('./codeGenerator');

function sameResult(a, b) {
  return JSON.stringify(a.balances) === JSON.stringify(b.balances) &&
    JSON.stringify(a.output) === JSON.stringify(b.output);
}

function compile(source, { existingAccounts = [], optimize: runOptimizer = true } = {}) {
  const result = {
    success: false,
    failedPhase: null,
    errors: [],
    warnings: [],
    tokens: [],
    ast: null,
    parseTree: null,
    parseTreeText: '',
    symbolTable: [],
    tac: null,
    optimizedTac: null,
    optimizationLog: [],
    optimizationVerified: null,
    target: null,
  };

  const fail = (phase, errors) => {
    result.failedPhase = phase;
    result.errors = errors;
    return result;
  };

  // Phase 1: lexical analysis
  const lexed = tokenize(source);
  result.tokens = lexed.tokens;
  if (lexed.errors.length) return fail('lexical', lexed.errors);

  // Phase 2: syntax analysis
  const parsed = parse(lexed.tokens);
  result.ast = parsed.ast;
  result.parseTree = parsed.parseTree;
  result.parseTreeText = formatParseTree(parsed.parseTree);
  if (parsed.errors.length) return fail('syntax', parsed.errors);

  // Phase 3: semantic analysis
  const semantic = analyze(parsed.ast, existingAccounts);
  result.symbolTable = semantic.symbolTable;
  result.warnings = semantic.warnings;
  if (!semantic.ok) return fail('semantic', semantic.errors);

  // Phase 4: intermediate code
  result.tac = generateTac(parsed.ast);
  let finalInstructions = result.tac.instructions;

  // Phase 5: optimization (with a behaviour check)
  if (runOptimizer) {
    const optimized = optimize(result.tac.instructions);
    result.optimizedTac = optimized;
    result.optimizationLog = optimized.log;
    finalInstructions = optimized.instructions;

    const initial = Object.fromEntries(existingAccounts.map((a) => [a.accountNumber, String(a.balance)]));
    const before = interpretTac(result.tac.instructions, initial);
    const after = interpretTac(optimized.instructions, initial);
    result.optimizationVerified = sameResult(before, after);
    if (!result.optimizationVerified) {
      return fail('optimization', [{
        phase: 'optimization',
        code: 'OPTIMIZER_MISMATCH',
        message: 'Internal error: optimized code does not behave like the original code',
        line: 1,
        column: 1,
      }]);
    }
  }

  // Phase 6: target code
  result.target = generateTarget(finalInstructions);

  result.success = true;
  return result;
}

module.exports = { compile };
