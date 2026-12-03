// Helpers for the compiler page. All of them are plain functions, so they are easy to test.

export const PHASE_LABELS = {
  lexical: 'Lexical analysis',
  syntax: 'Syntax analysis',
  semantic: 'Semantic analysis',
  optimization: 'Optimization',
};

export const phaseLabel = (phase) => PHASE_LABELS[phase] ?? phase;

const stripComment = (line) => line.replace(/\/\/.*$/, '');

/** True if the program contains an `account` statement (so it needs an owner for the new accounts). */
export function programCreatesAccounts(source) {
  const code = String(source || '').split('\n').map(stripComment).join('\n');
  return /(^|;)\s*account\b/m.test(code);
}

/**
 * The part of the source line to underline for an error.
 *   lexical / syntax: the word at the error position
 *   semantic: the whole statement (the error is about its meaning, not one character)
 */
export function markerRange(error, lines) {
  const lineNumber = Math.min(Math.max(error.line || 1, 1), Math.max(lines.length, 1));
  const text = lines[lineNumber - 1] ?? '';
  const startColumn = Math.min(Math.max(error.column || 1, 1), text.length + 1);

  let endColumn;
  if (error.phase === 'semantic') {
    endColumn = Math.max(stripComment(text).trimEnd().length + 1, startColumn + 1);
  } else {
    const word = /^[A-Za-z0-9_.]+/.exec(text.slice(startColumn - 1));
    endColumn = startColumn + (word ? word[0].length : 1);
  }
  return { startLineNumber: lineNumber, startColumn, endLineNumber: lineNumber, endColumn };
}

/** Editor markers (red and yellow underlines) for a compile result. */
export function buildMarkers(errors, warnings, source) {
  const lines = String(source || '').split('\n');
  const toMarker = (item, severity) => ({
    ...markerRange(item, lines),
    message: `${phaseLabel(item.phase)}: ${item.message}`,
    severity,
  });
  return [...(errors || []).map((e) => toMarker(e, 'error')), ...(warnings || []).map((w) => toMarker(w, 'warning'))];
}

/** The response of compile/execute, in the shape the page uses. */
export function fromCompileResponse(data, source) {
  return {
    source,
    executionId: data.executionId,
    success: data.success,
    failedPhase: data.failedPhase ?? null,
    errors: data.errors || [],
    warnings: data.warnings || [],
    tokens: data.tokens || [],
    ast: data.ast ?? null,
    parseTreeText: data.parseTreeText || '',
    symbolTable: data.symbolTable || [],
    tac: data.tac ?? null,
    optimizedTac: data.optimizedTac ?? null,
    optimizationLog: data.optimizationLog || [],
    optimizationVerified: data.optimizationVerified ?? null,
    targetCode: data.targetCode ?? null,
    execution: data.execution ?? null,
  };
}

/** A stored run from the history, in the same shape. */
export function fromHistoryRun(run) {
  return {
    source: run.sourceCode,
    executionId: run.id,
    success: run.compilationStatus === 'SUCCESS',
    failedPhase: run.failedPhase ?? null,
    errors: run.errors || [],
    warnings: run.warnings || [],
    tokens: run.tokens || [],
    ast: run.ast ?? null,
    parseTreeText: run.parseTreeText || '',
    symbolTable: run.symbolTable || [],
    tac: run.tac ?? null,
    optimizedTac: run.optimizedTac ?? null,
    optimizationLog: run.optimizationLog || [],
    optimizationVerified: null, // not stored with the run
    targetCode: run.targetCode ?? null,
    execution: run.execution ?? null,
  };
}

/** How many tokens of each type: { KEYWORD: 4, IDENTIFIER: 4, ... } */
export function countTokensByType(tokens) {
  const counts = {};
  for (const token of tokens) counts[token.type] = (counts[token.type] || 0) + 1;
  return counts;
}

/** Short status for the badge above the editor. */
export function summarizeStatus(run, stale, busy) {
  if (busy) return { tone: 'muted', label: busy === 'run' ? 'Running…' : 'Compiling…' };
  if (!run) return { tone: 'muted', label: 'Not compiled yet' };
  if (stale) return { tone: 'warning', label: 'Changed since the last compile' };
  if (run.success) return { tone: 'success', label: 'Compiled successfully' };
  const count = run.errors.length;
  return { tone: 'destructive', label: `${count} error${count === 1 ? '' : 's'} (${phaseLabel(run.failedPhase).toLowerCase()})` };
}
