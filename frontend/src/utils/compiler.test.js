import {
  phaseLabel, programCreatesAccounts, markerRange, buildMarkers,
  fromCompileResponse, fromHistoryRun, countTokensByType, summarizeStatus,
} from './compiler';

describe('programCreatesAccounts', () => {
  test('detects account statements', () => {
    expect(programCreatesAccounts('account ACC101 = 5000;')).toBe(true);
    expect(programCreatesAccounts('deposit ACC101, 5;\naccount ACC102 = 1;')).toBe(true);
    expect(programCreatesAccounts('deposit ACC101, 5; account ACC102 = 1;')).toBe(true);
    expect(programCreatesAccounts('  account ACC101 = 5;')).toBe(true);
  });

  test('ignores comments, other statements and other words', () => {
    expect(programCreatesAccounts('// account ACC101 = 5;\nbalance ACC101;')).toBe(false);
    expect(programCreatesAccounts('deposit ACC101, 5;')).toBe(false);
    expect(programCreatesAccounts('balance ACCOUNTX;')).toBe(false);
    expect(programCreatesAccounts('')).toBe(false);
    expect(programCreatesAccounts(null)).toBe(false);
  });
});

describe('error markers', () => {
  const lines = ['account ACC101 = 5000;', 'deposit ACC101, 20@0;', 'withdraw ACC101, 500 // note'];

  test('a lexical error underlines the word at the position', () => {
    const r = markerRange({ phase: 'lexical', line: 2, column: 19 }, lines);
    expect(r).toEqual({ startLineNumber: 2, startColumn: 19, endLineNumber: 2, endColumn: 20 });
    const word = markerRange({ phase: 'lexical', line: 1, column: 9 }, lines);
    expect(word.endColumn - word.startColumn).toBe('ACC101'.length);
  });

  test('a semantic error underlines the whole statement, without the comment', () => {
    const r = markerRange({ phase: 'semantic', line: 3, column: 1 }, lines);
    expect(r.startColumn).toBe(1);
    expect(r.endColumn).toBe('withdraw ACC101, 500'.length + 1);
  });

  test('positions outside the text are kept inside it', () => {
    expect(markerRange({ phase: 'syntax', line: 99, column: 1 }, lines).startLineNumber).toBe(3);
    expect(markerRange({ phase: 'syntax', line: 1, column: 500 }, lines).startColumn).toBe(lines[0].length + 1);
    expect(markerRange({ phase: 'syntax' }, lines).startLineNumber).toBe(1);
    expect(markerRange({ phase: 'syntax', line: 1, column: 1 }, []).startLineNumber).toBe(1);
  });

  test('buildMarkers labels the phase and separates errors from warnings', () => {
    const markers = buildMarkers(
      [{ phase: 'syntax', line: 2, column: 1, message: "Missing ';'" }],
      [{ phase: 'semantic', line: 1, column: 1, message: 'Account is suspended' }],
      lines.join('\n')
    );
    expect(markers).toHaveLength(2);
    expect(markers[0].severity).toBe('error');
    expect(markers[0].message).toBe("Syntax analysis: Missing ';'");
    expect(markers[1].severity).toBe('warning');
    expect(buildMarkers(null, undefined, '')).toEqual([]);
  });
});

describe('result shapes', () => {
  test('a compile response is normalized with safe defaults', () => {
    const run = fromCompileResponse({ executionId: 'e1', success: false, failedPhase: 'lexical', errors: [{ message: 'x' }], tokens: [{ type: 'KEYWORD' }] }, 'balance ACC101;');
    expect(run.source).toBe('balance ACC101;');
    expect(run.warnings).toEqual([]);
    expect(run.symbolTable).toEqual([]);
    expect(run.tac).toBeNull();
    expect(run.execution).toBeNull();
    expect(run.optimizationVerified).toBeNull();
  });

  test('an execute response keeps its execution result', () => {
    const run = fromCompileResponse({ executionId: 'e2', success: true, execution: { status: 'EXECUTED' }, optimizationVerified: true }, 's');
    expect(run.execution.status).toBe('EXECUTED');
    expect(run.optimizationVerified).toBe(true);
  });

  test('a stored run maps the history fields to the same shape', () => {
    const run = fromHistoryRun({ id: 'h1', sourceCode: 'src', compilationStatus: 'SUCCESS', tac: 't1 = 1', optimizedTac: null, targetCode: '; SIMULATED', execution: null });
    expect(run.executionId).toBe('h1');
    expect(run.source).toBe('src');
    expect(run.success).toBe(true);
    expect(run.optimizedTac).toBeNull();
    expect(fromHistoryRun({ id: 'h2', sourceCode: '', compilationStatus: 'FAILED' }).success).toBe(false);
  });
});

describe('small helpers', () => {
  test('phase labels', () => {
    expect(phaseLabel('lexical')).toBe('Lexical analysis');
    expect(phaseLabel('semantic')).toBe('Semantic analysis');
    expect(phaseLabel('unknown')).toBe('unknown');
  });

  test('countTokensByType', () => {
    expect(countTokensByType([{ type: 'KEYWORD' }, { type: 'NUMBER' }, { type: 'KEYWORD' }])).toEqual({ KEYWORD: 2, NUMBER: 1 });
    expect(countTokensByType([])).toEqual({});
  });

  test('summarizeStatus covers every state', () => {
    const ok = { success: true, errors: [] };
    const bad = { success: false, failedPhase: 'syntax', errors: [{}, {}] };
    expect(summarizeStatus(null, false, null).label).toBe('Not compiled yet');
    expect(summarizeStatus(ok, false, 'compile').label).toBe('Compiling…');
    expect(summarizeStatus(ok, false, 'run').label).toBe('Running…');
    expect(summarizeStatus(ok, true, null).tone).toBe('warning');
    expect(summarizeStatus(ok, false, null)).toEqual({ tone: 'success', label: 'Compiled successfully' });
    expect(summarizeStatus(bad, false, null)).toEqual({ tone: 'destructive', label: '2 errors (syntax analysis)' });
    expect(summarizeStatus({ success: false, failedPhase: 'lexical', errors: [{}] }, false, null).label).toBe('1 error (lexical analysis)');
  });
});
