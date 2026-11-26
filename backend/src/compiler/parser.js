'use strict';

/**
 * Phase 2: Syntax analysis (recursive descent).
 *
 * Context-Free Grammar:
 *   <program>             -> <statement_list>
 *   <statement_list>      -> <statement> <statement_list> | <statement>
 *   <statement>           -> <account_statement> | <deposit_statement>
 *                          | <withdraw_statement> | <balance_statement>
 *   <account_statement>   -> account  IDENTIFIER = NUMBER ;
 *   <deposit_statement>   -> deposit  IDENTIFIER , NUMBER ;
 *   <withdraw_statement>  -> withdraw IDENTIFIER , NUMBER ;
 *   <balance_statement>   -> balance  IDENTIFIER ;
 *
 * One function per non-terminal. Produces:
 *   - ast:       compact Abstract Syntax Tree used by later phases
 *   - parseTree: full derivation tree with the non-terminals above
 * Errors are collected (panic-mode recovery) so several can be reported.
 */

class ParseError extends Error {
  constructor(message, line, column, code = 'SYNTAX_ERROR') {
    super(message);
    this.line = line;
    this.column = column;
    this.code = code;
  }
}

const EXPECTED_LABELS = {
  IDENTIFIER: 'an account identifier (IDENTIFIER)',
  NUMBER: 'a number (NUMBER)',
  COMMA: "',' (COMMA)",
  SEMICOLON: "';' (SEMICOLON)",
  OPERATOR: "'=' (OPERATOR)",
};

const describe = (tok) => (tok ? `${tok.type} '${tok.value}'` : 'end of input');

function parse(inputTokens) {
  const tokens = inputTokens.filter((t) => t.type !== 'WHITESPACE');
  const errors = [];
  let pos = 0;

  const peek = () => tokens[pos];
  const advance = () => tokens[pos++];

  // Where the previous token ended: the right place to report a missing ';'
  function previousTokenEnd() {
    const t = tokens[pos - 1];
    return t ? { line: t.line, column: t.column + t.value.length } : { line: 1, column: 1 };
  }

  const terminal = (tok) => ({
    symbol: tok.type,
    lexeme: tok.value,
    line: tok.line,
    column: tok.column,
    terminal: true,
  });

  // Consume a token of the given type (and value, if given) or throw.
  function expect(type, value) {
    const t = peek();
    if (t && t.type === type && (value === undefined || t.value === value)) return advance();

    const wanted = EXPECTED_LABELS[type] || type;
    if (type === 'SEMICOLON') {
      const p = previousTokenEnd();
      throw new ParseError(
        `Missing ';' at end of statement` + (t ? ` (found ${describe(t)} instead)` : ''),
        p.line,
        p.column,
        'MISSING_SEMICOLON'
      );
    }
    if (!t) {
      const p = previousTokenEnd();
      throw new ParseError(
        `Unexpected end of input: expected ${wanted}`,
        p.line,
        p.column,
        'UNEXPECTED_END'
      );
    }
    throw new ParseError(`Expected ${wanted} but found ${describe(t)}`, t.line, t.column);
  }

  // <account_statement> -> account IDENTIFIER = NUMBER ;
  function parseAccountStatement() {
    const kw = expect('KEYWORD', 'account');
    const id = expect('IDENTIFIER');
    const eq = expect('OPERATOR', '=');
    const num = expect('NUMBER');
    const semi = expect('SEMICOLON');
    return {
      node: { type: 'AccountStatement', account: id.value, amount: num.value, line: kw.line, column: kw.column },
      tree: {
        symbol: '<account_statement>',
        children: [kw, id, eq, num, semi].map(terminal),
      },
    };
  }

  // <deposit_statement> / <withdraw_statement> -> keyword IDENTIFIER , NUMBER ;
  function parseAmountStatement(keyword, nodeType, symbol) {
    const kw = expect('KEYWORD', keyword);
    const id = expect('IDENTIFIER');
    const comma = expect('COMMA');
    const num = expect('NUMBER');
    const semi = expect('SEMICOLON');
    return {
      node: { type: nodeType, account: id.value, amount: num.value, line: kw.line, column: kw.column },
      tree: { symbol, children: [kw, id, comma, num, semi].map(terminal) },
    };
  }

  // <balance_statement> -> balance IDENTIFIER ;
  function parseBalanceStatement() {
    const kw = expect('KEYWORD', 'balance');
    const id = expect('IDENTIFIER');
    const semi = expect('SEMICOLON');
    return {
      node: { type: 'BalanceStatement', account: id.value, line: kw.line, column: kw.column },
      tree: { symbol: '<balance_statement>', children: [kw, id, semi].map(terminal) },
    };
  }

  // <statement> -> one of the four statement forms
  function parseStatement() {
    const t = peek();
    if (t.type !== 'KEYWORD') {
      throw new ParseError(
        `Expected a statement (account, deposit, withdraw or balance) but found ${describe(t)}`,
        t.line,
        t.column
      );
    }
    let result;
    switch (t.value) {
      case 'account':
        result = parseAccountStatement();
        break;
      case 'deposit':
        result = parseAmountStatement('deposit', 'DepositStatement', '<deposit_statement>');
        break;
      case 'withdraw':
        result = parseAmountStatement('withdraw', 'WithdrawStatement', '<withdraw_statement>');
        break;
      default:
        result = parseBalanceStatement();
    }
    return {
      node: result.node,
      tree: { symbol: '<statement>', children: [result.tree] },
    };
  }

  // Panic-mode recovery: skip to just after the next ';' or to the next keyword.
  function synchronize() {
    while (pos < tokens.length) {
      if (tokens[pos - 1] && tokens[pos - 1].type === 'SEMICOLON') return;
      if (tokens[pos].type === 'KEYWORD') return;
      pos += 1;
    }
  }

  // <program> -> <statement_list>
  if (tokens.length === 0) {
    errors.push({
      phase: 'syntax',
      code: 'EMPTY_PROGRAM',
      message: 'Program is empty: at least one statement is required',
      line: 1,
      column: 1,
    });
  }

  const statements = [];
  while (pos < tokens.length) {
    const start = pos;
    try {
      statements.push(parseStatement());
    } catch (e) {
      if (!(e instanceof ParseError)) throw e;
      errors.push({ phase: 'syntax', code: e.code, message: e.message, line: e.line, column: e.column });
      if (pos === start) pos += 1; // always make progress
      synchronize();
    }
  }

  // <statement_list> -> <statement> <statement_list> | <statement>
  // Built from the end (iteratively) so long programs cannot overflow the stack.
  let listNode = null;
  for (let i = statements.length - 1; i >= 0; i -= 1) {
    listNode = {
      symbol: '<statement_list>',
      children: listNode ? [statements[i].tree, listNode] : [statements[i].tree],
    };
  }

  const ast = { type: 'Program', body: statements.map((s) => s.node) };
  const parseTree = listNode ? { symbol: '<program>', children: [listNode] } : null;

  return { ast, parseTree, errors };
}

/** Render a parse tree as indented text (for the terminal, report and UI). */
function formatParseTree(tree) {
  if (!tree) return '';
  const lines = [];
  const label = (n) => (n.terminal ? `${n.symbol} '${n.lexeme}'` : n.symbol);

  function walk(node, prefix, isLast, isRoot) {
    lines.push(isRoot ? label(node) : `${prefix}${isLast ? '└── ' : '├── '}${label(node)}`);
    const children = node.children || [];
    const childPrefix = isRoot ? '' : prefix + (isLast ? '    ' : '│   ');
    children.forEach((c, idx) => walk(c, childPrefix, idx === children.length - 1, false));
  }

  walk(tree, '', true, true);
  return lines.join('\n');
}

module.exports = { parse, formatParseTree, ParseError };
