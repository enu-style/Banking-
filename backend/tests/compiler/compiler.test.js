'use strict';

const { tokenize } = require('../../src/compiler/lexer');
const { parse } = require('../../src/compiler/parser');
const { analyze } = require('../../src/compiler/semantic');
const { generateTac, interpretTac, makeInstruction } = require('../../src/compiler/tac');
const { optimize } = require('../../src/compiler/optimizer');
const { generateTarget } = require('../../src/compiler/codeGenerator');
const { compile } = require('../../src/compiler');
const { toCents, fromCents } = require('../../src/utils/money');

const SAMPLE = [
  'account ACC101 = 5000;',
  'deposit ACC101, 2000;',
  'withdraw ACC101, 500;',
  'balance ACC101;',
].join('\n');

const db = (accountNumber, balance, status = 'ACTIVE') => ({ accountNumber, balance, status });

const astOf = (src) => parse(tokenize(src).tokens).ast;
const codes = (errors) => errors.map((e) => e.code);

describe('money utility', () => {
  test('converts to cents and back without floating-point error', () => {
    expect(toCents('2000')).toBe(200000);
    expect(toCents('10.5')).toBe(1050);
    expect(toCents('0.07')).toBe(7);
    expect(fromCents(650000)).toBe('6500');
    expect(fromCents(650050)).toBe('6500.50');
    expect(fromCents(toCents('0.1') + toCents('0.2'))).toBe('0.30');
  });

  test('rejects malformed amounts and flags amounts that are too large', () => {
    expect(toCents('abc')).toBeNull();
    expect(toCents('1.234')).toBeNull();
    expect(toCents('99999999999999999999')).toBe(Infinity);
  });
});

describe('Phase 1: lexer', () => {
  test('recognizes the four keywords', () => {
    const { tokens, errors } = tokenize('account deposit withdraw balance');
    expect(errors).toHaveLength(0);
    expect(tokens.map((t) => t.type)).toEqual(['KEYWORD', 'KEYWORD', 'KEYWORD', 'KEYWORD']);
  });

  test('recognizes identifiers', () => {
    const { tokens, errors } = tokenize('ACC101 ABC X9Z BANK12345');
    expect(errors).toHaveLength(0);
    expect(tokens.map((t) => t.type)).toEqual(['IDENTIFIER', 'IDENTIFIER', 'IDENTIFIER', 'IDENTIFIER']);
  });

  test('recognizes integers and decimals', () => {
    const { tokens, errors } = tokenize('5000 10.5 0.07');
    expect(errors).toHaveLength(0);
    expect(tokens.map((t) => t.value)).toEqual(['5000', '10.5', '0.07']);
    expect(tokens.every((t) => t.type === 'NUMBER')).toBe(true);
  });

  test('recognizes operator, comma and semicolon', () => {
    const { tokens } = tokenize('= , ;');
    expect(tokens.map((t) => t.type)).toEqual(['OPERATOR', 'COMMA', 'SEMICOLON']);
  });

  test('tracks line and column numbers', () => {
    const { tokens } = tokenize('account ACC101 = 5000;\ndeposit ACC101, 20;');
    expect(tokens[0]).toEqual({ type: 'KEYWORD', value: 'account', line: 1, column: 1 });
    expect(tokens[1].column).toBe(9);
    const deposit = tokens.find((t) => t.value === 'deposit');
    expect(deposit.line).toBe(2);
    expect(deposit.column).toBe(1);
  });

  test('rejects invalid characters with their position', () => {
    const { errors } = tokenize('deposit ACC101, 20@0;');
    expect(codes(errors)).toEqual(['INVALID_CHARACTER']);
    expect(errors[0].line).toBe(1);
    expect(errors[0].column).toBe(19);
  });

  test('rejects malformed identifiers and numbers', () => {
    expect(codes(tokenize('acc101').errors)).toEqual(['INVALID_IDENTIFIER']);
    expect(codes(tokenize('AB').errors)).toEqual(['INVALID_IDENTIFIER']);
    expect(codes(tokenize('ABCDEFGHIJK').errors)).toEqual(['INVALID_IDENTIFIER']);
    expect(codes(tokenize('12.345').errors)).toEqual(['INVALID_NUMBER']);
    expect(codes(tokenize('5000ACC').errors)).toEqual(['INVALID_NUMBER']);
  });

  test('treats reserved words as keywords, never as identifiers', () => {
    const { tokens } = tokenize('deposit');
    expect(tokens[0].type).toBe('KEYWORD');
  });

  test('skips whitespace and // comments', () => {
    const { tokens, errors } = tokenize('  balance   ACC101 ; // check it\n');
    expect(errors).toHaveLength(0);
    expect(tokens).toHaveLength(3);
  });

  test('can emit WHITESPACE tokens on request', () => {
    const { tokens } = tokenize('balance ACC101;', { includeWhitespace: true });
    expect(tokens.map((t) => t.type)).toEqual(['KEYWORD', 'WHITESPACE', 'IDENTIFIER', 'SEMICOLON']);
  });
});

describe('Phase 2: parser', () => {
  test('accepts the sample program and builds an AST', () => {
    const { ast, errors } = parse(tokenize(SAMPLE).tokens);
    expect(errors).toHaveLength(0);
    expect(ast.body.map((n) => n.type)).toEqual([
      'AccountStatement',
      'DepositStatement',
      'WithdrawStatement',
      'BalanceStatement',
    ]);
    expect(ast.body[1].account).toBe('ACC101');
    expect(ast.body[1].amount).toBe('2000');
  });

  test('builds a parse tree following the grammar', () => {
    const { parseTree } = parse(tokenize('balance ACC101;').tokens);
    expect(parseTree.symbol).toBe('<program>');
    expect(parseTree.children[0].symbol).toBe('<statement_list>');
    const stmt = parseTree.children[0].children[0];
    expect(stmt.symbol).toBe('<statement>');
    expect(stmt.children[0].symbol).toBe('<balance_statement>');
  });

  test('reports a missing semicolon on the correct line', () => {
    const { errors } = parse(tokenize('account ACC101 = 5000;\ndeposit ACC101, 2000\nbalance ACC101;').tokens);
    expect(codes(errors)).toEqual(['MISSING_SEMICOLON']);
    expect(errors[0].line).toBe(2);
  });

  test('reports a wrong token, and keeps going after the error', () => {
    const { errors, ast } = parse(tokenize('deposit ACC101 2000;\nbalance ACC101;').tokens);
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toMatch(/COMMA/);
    expect(ast.body).toHaveLength(1); // the valid second statement was still parsed
  });

  test('rejects an empty program and a program that does not start with a keyword', () => {
    expect(codes(parse(tokenize('').tokens).errors)).toEqual(['EMPTY_PROGRAM']);
    expect(parse(tokenize('ACC101;').tokens).errors).toHaveLength(1);
  });

  test('reports unexpected end of input', () => {
    const { errors } = parse(tokenize('deposit ACC101,').tokens);
    expect(codes(errors)).toEqual(['UNEXPECTED_END']);
  });
});

describe('Phase 3: semantic analysis', () => {
  test('accepts the sample program and computes the final balance', () => {
    const r = analyze(astOf(SAMPLE), []);
    expect(r.ok).toBe(true);
    expect(r.symbolTable).toHaveLength(1);
    expect(r.symbolTable[0].initialBalance).toBe('5000');
    expect(r.symbolTable[0].finalBalance).toBe('6500');
  });

  test('detects duplicate account declarations in the program', () => {
    const r = analyze(astOf('account ACC101 = 10;\naccount ACC101 = 20;'), []);
    expect(codes(r.errors)).toEqual(['DUPLICATE_ACCOUNT']);
    expect(r.errors[0].line).toBe(2);
  });

  test('detects an account that already exists in the database', () => {
    const r = analyze(astOf('account ACC101 = 10;'), [db('ACC101', '100')]);
    expect(codes(r.errors)).toEqual(['DUPLICATE_ACCOUNT']);
  });

  test('detects unknown accounts', () => {
    const r = analyze(astOf('deposit ACC999, 10;\nbalance ACC999;'), []);
    expect(codes(r.errors)).toEqual(['UNKNOWN_ACCOUNT', 'UNKNOWN_ACCOUNT']);
  });

  test('detects insufficient balance, including after earlier statements', () => {
    const r = analyze(astOf('account ACC101 = 100;\nwithdraw ACC101, 60;\nwithdraw ACC101, 60;'), []);
    expect(codes(r.errors)).toEqual(['INSUFFICIENT_BALANCE']);
    expect(r.errors[0].line).toBe(3);
  });

  test('allows withdrawing the exact balance', () => {
    const r = analyze(astOf('account ACC101 = 100;\nwithdraw ACC101, 100;'), []);
    expect(r.ok).toBe(true);
    expect(r.symbolTable[0].finalBalance).toBe('0');
  });

  test('rejects zero amounts', () => {
    const r = analyze(astOf('account ACC101 = 100;\ndeposit ACC101, 0;\nwithdraw ACC101, 0.00;'), []);
    expect(codes(r.errors)).toEqual(['NON_POSITIVE_AMOUNT', 'NON_POSITIVE_AMOUNT']);
  });

  test('rejects transactions on suspended accounts but allows balance inquiry with a warning', () => {
    const accounts = [db('ACC105', '1000', 'SUSPENDED')];
    const bad = analyze(astOf('deposit ACC105, 10;\nwithdraw ACC105, 10;'), accounts);
    expect(codes(bad.errors)).toEqual(['ACCOUNT_NOT_ACTIVE', 'ACCOUNT_NOT_ACTIVE']);
    const ok = analyze(astOf('balance ACC105;'), accounts);
    expect(ok.ok).toBe(true);
    expect(ok.warnings).toHaveLength(1);
  });

  test('rejects amounts that exceed the database limit', () => {
    const r = analyze(astOf('account ACC101 = 99999999999999999;'), []);
    expect(codes(r.errors)).toEqual(['AMOUNT_TOO_LARGE']);
  });

  test('uses database balances and lists only accounts the program mentions', () => {
    const accounts = [db('ACC101', '12100'), db('ACC102', '17000')];
    const r = analyze(astOf('deposit ACC101, 2000;'), accounts);
    expect(r.symbolTable).toHaveLength(1);
    expect(r.symbolTable[0].origin).toBe('database');
    expect(r.symbolTable[0].finalBalance).toBe('14100');
  });

  test('does not apply an invalid statement to the balance', () => {
    const r = analyze(astOf('account ACC101 = 100;\nwithdraw ACC101, 500;\nwithdraw ACC101, 100;'), []);
    expect(codes(r.errors)).toEqual(['INSUFFICIENT_BALANCE']);
    expect(r.symbolTable[0].finalBalance).toBe('0');
  });
});

describe('Phase 4: three-address code', () => {
  test('generates the expected TAC for a deposit', () => {
    const tac = generateTac(astOf('deposit ACC101, 2000;'));
    expect(tac.text).toBe('t1 = balance[ACC101] + 2000\nbalance[ACC101] = t1');
  });

  test('generates the expected TAC for a withdrawal', () => {
    const tac = generateTac(astOf('withdraw ACC101, 500;'));
    expect(tac.text).toBe('t1 = balance[ACC101] - 500\nbalance[ACC101] = t1');
  });

  test('generates TAC for the whole sample program', () => {
    const tac = generateTac(astOf(SAMPLE));
    expect(tac.text.split('\n')).toEqual([
      'new_account ACC101',
      'balance[ACC101] = 5000',
      't1 = balance[ACC101] + 2000',
      'balance[ACC101] = t1',
      't2 = balance[ACC101] - 500',
      'balance[ACC101] = t2',
      't3 = balance[ACC101]',
      'print t3',
    ]);
  });

  test('the TAC interpreter reproduces the expected final balance', () => {
    const result = interpretTac(generateTac(astOf(SAMPLE)).instructions);
    expect(result.balances).toEqual({ ACC101: '6500' });
    expect(result.output).toEqual(['6500']);
  });
});

describe('Phase 5: optimizer', () => {
  test('constant folding computes constant expressions', () => {
    const opt = optimize(generateTac(astOf('account ACC101 = 5000;\ndeposit ACC101, 2000;')).instructions);
    expect(opt.log.some((l) => l.technique === 'Constant folding' && l.after === 't1 = 7000')).toBe(true);
    expect(opt.text).toBe('new_account ACC101\nbalance[ACC101] = 7000');
  });

  test('dead code elimination removes unused temporaries and overwritten stores', () => {
    const opt = optimize(generateTac(astOf(SAMPLE)).instructions);
    expect(opt.text.split('\n')).toEqual(['new_account ACC101', 'balance[ACC101] = 6500', 'print 6500']);
    const removed = opt.log.filter((l) => l.technique === 'Dead code elimination');
    expect(removed.length).toBeGreaterThan(0);
  });

  test('algebraic simplification removes additions and subtractions of zero', () => {
    const input = [
      makeInstruction({ op: 'add', dest: 't1', arg1: 'balance[ACC101]', arg2: '0', line: 1 }),
      makeInstruction({ op: 'store', dest: 'balance[ACC101]', arg1: 't1', line: 1 }),
      makeInstruction({ op: 'sub', dest: 't2', arg1: 'balance[ACC101]', arg2: '0', line: 2 }),
      makeInstruction({ op: 'store', dest: 'balance[ACC101]', arg1: 't2', line: 2 }),
    ];
    const opt = optimize(input);
    expect(opt.log.filter((l) => l.technique === 'Algebraic simplification')).toHaveLength(2);
    expect(opt.text.split('\n')[0]).toBe('t1 = balance[ACC101]');
    expect(opt.text).not.toMatch(/\+ 0|- 0/);
    const initial = { ACC101: '250' };
    expect(interpretTac(opt.instructions, initial)).toEqual(interpretTac(input, initial));
  });

  test('never folds balances of accounts that already exist in the database', () => {
    const tac = generateTac(astOf('deposit ACC101, 2000;\nwithdraw ACC101, 500;'));
    const opt = optimize(tac.instructions);
    expect(opt.text).toBe(tac.text);
  });

  test('keeps the final balance store and every print', () => {
    const tac = generateTac(astOf('account ACC101 = 100;\nbalance ACC101;\ndeposit ACC101, 5;\nbalance ACC101;'));
    const opt = optimize(tac.instructions);
    expect(opt.text.split('\n').filter((l) => l.startsWith('print'))).toEqual(['print 100', 'print 105']);
    expect(opt.text).toContain('balance[ACC101] = 105');
  });

  test('optimized code behaves exactly like the original', () => {
    const programs = [
      SAMPLE,
      'account ACC101 = 100.50;\nwithdraw ACC101, 0.50;\nbalance ACC101;',
      'account ACC101 = 10;\naccount ACC102 = 20;\ndeposit ACC101, 5;\nwithdraw ACC102, 20;\nbalance ACC101;\nbalance ACC102;',
    ];
    for (const src of programs) {
      const tac = generateTac(astOf(src));
      const before = interpretTac(tac.instructions);
      const after = interpretTac(optimize(tac.instructions).instructions);
      expect(after).toEqual(before);
    }
  });

  test('optimized code behaves like the original on database accounts', () => {
    const initial = { ACC101: '12100' };
    const tac = generateTac(astOf('deposit ACC101, 2000;\nwithdraw ACC101, 500;\nbalance ACC101;'));
    const before = interpretTac(tac.instructions, initial);
    const after = interpretTac(optimize(tac.instructions).instructions, initial);
    expect(after).toEqual(before);
    expect(after.balances.ACC101).toBe('13600');
  });
});

describe('Phase 6: target code', () => {
  test('generates LOAD / ADD / STORE for a deposit', () => {
    const target = generateTarget(generateTac(astOf('deposit ACC101, 2000;')).instructions);
    expect(target.instructions).toEqual([
      'LOAD R1, balance[ACC101]',
      'ADD R1, 2000',
      'STORE balance[ACC101], R1',
    ]);
  });

  test('generates LOAD / SUB / STORE for a withdrawal', () => {
    const target = generateTarget(generateTac(astOf('withdraw ACC101, 500;')).instructions);
    expect(target.instructions).toEqual([
      'LOAD R1, balance[ACC101]',
      'SUB R1, 500',
      'STORE balance[ACC101], R1',
    ]);
  });

  test('generates account creation and balance inquiry', () => {
    const target = generateTarget(generateTac(astOf('account ACC101 = 5000;\nbalance ACC101;')).instructions);
    expect(target.instructions).toEqual([
      'NEWACC ACC101',
      'MOV R1, 5000',
      'STORE balance[ACC101], R1',
      'LOAD R1, balance[ACC101]',
      'PRINT R1',
    ]);
  });

  test('labels the output as a simulated architecture and reuses registers', () => {
    const target = generateTarget(generateTac(astOf(SAMPLE)).instructions);
    expect(target.text.split('\n')[0]).toMatch(/SIMULATED/);
    expect(target.instructions.join('\n')).not.toMatch(/R4/);
  });
});

describe('Full pipeline', () => {
  test('compiles the sample program and every phase produces output', () => {
    const r = compile(SAMPLE);
    expect(r.success).toBe(true);
    expect(r.tokens.length).toBeGreaterThan(0);
    expect(r.ast.body).toHaveLength(4);
    expect(r.parseTreeText).toContain('<account_statement>');
    expect(r.symbolTable[0].finalBalance).toBe('6500');
    expect(r.tac.text).toContain('t1 = balance[ACC101] + 2000');
    expect(r.optimizedTac.text).toContain('balance[ACC101] = 6500');
    expect(r.optimizationVerified).toBe(true);
    expect(r.target.text).toContain('STORE balance[ACC101]');
  });

  test('stops at the first failing phase and keeps earlier output', () => {
    const lexical = compile('deposit ACC101, 5#;');
    expect(lexical.failedPhase).toBe('lexical');

    const syntax = compile('deposit ACC101, 5');
    expect(syntax.failedPhase).toBe('syntax');
    expect(syntax.tokens.length).toBeGreaterThan(0);

    const semantic = compile('withdraw ACC101, 5;');
    expect(semantic.failedPhase).toBe('semantic');
    expect(semantic.ast).not.toBeNull();
    expect(semantic.tac).toBeNull();
  });

  test('can skip optimization and generates target code from the plain TAC', () => {
    const r = compile('account ACC101 = 5;', { optimize: false });
    expect(r.success).toBe(true);
    expect(r.optimizedTac).toBeNull();
    expect(r.target.instructions[0]).toBe('NEWACC ACC101');
  });

  test('uses database accounts supplied by the caller', () => {
    const r = compile('deposit ACC101, 2000;\nbalance ACC101;', {
      existingAccounts: [db('ACC101', '12100')],
    });
    expect(r.success).toBe(true);
    expect(r.symbolTable[0].finalBalance).toBe('14100');
  });
});
