'use strict';

/**
 * Phase 1: Lexical analysis.
 *
 * Token categories: KEYWORD, IDENTIFIER, NUMBER, OPERATOR, COMMA,
 * SEMICOLON, WHITESPACE (WHITESPACE is only emitted on request).
 *
 * Regular expressions:
 *   KEYWORD     account|deposit|withdraw|balance
 *   IDENTIFIER  [A-Z][A-Z0-9]{2,9}
 *   NUMBER      [0-9]+(\.[0-9]{1,2})?
 *   OPERATOR    =
 *   COMMA       ,
 *   SEMICOLON   ;
 *
 * Also supported: // line comments (skipped like whitespace).
 */

const KEYWORDS = new Set(['account', 'deposit', 'withdraw', 'balance']);
const IDENTIFIER_RE = /^[A-Z][A-Z0-9]{2,9}$/;
const NUMBER_RE = /^[0-9]+(\.[0-9]{1,2})?$/;

const TokenType = Object.freeze({
  KEYWORD: 'KEYWORD',
  IDENTIFIER: 'IDENTIFIER',
  NUMBER: 'NUMBER',
  OPERATOR: 'OPERATOR',
  COMMA: 'COMMA',
  SEMICOLON: 'SEMICOLON',
  WHITESPACE: 'WHITESPACE',
});

// Every helper guards against undefined, because /re/.test(undefined)
// would test the string "undefined" and wrongly return true.
const isWhitespace = (ch) => ch !== undefined && /\s/.test(ch);
const isDigit = (ch) => ch !== undefined && ch >= '0' && ch <= '9';
const isWordStart = (ch) => ch !== undefined && /[A-Za-z_]/.test(ch);
const isWordPart = (ch) => ch !== undefined && /[A-Za-z0-9_]/.test(ch);
const isNumberPart = (ch) => ch !== undefined && /[A-Za-z0-9_.]/.test(ch);

function tokenize(source, { includeWhitespace = false } = {}) {
  const text = String(source ?? '');
  const tokens = [];
  const errors = [];
  let i = 0;
  let line = 1;
  let column = 1;

  // Read one character and keep line/column up to date.
  function advance() {
    const ch = text[i++];
    if (ch === '\n') {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
    return ch;
  }

  const addToken = (type, value, l, c) => tokens.push({ type, value, line: l, column: c });
  const addError = (code, message, l, c) =>
    errors.push({ phase: 'lexical', code, message, line: l, column: c });

  while (i < text.length) {
    const ch = text[i];
    const startLine = line;
    const startCol = column;

    // Whitespace
    if (isWhitespace(ch)) {
      let ws = '';
      while (isWhitespace(text[i])) ws += advance();
      if (includeWhitespace) addToken(TokenType.WHITESPACE, ws, startLine, startCol);
      continue;
    }

    // Comment: // until end of line
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') advance();
      continue;
    }

    // Keyword or identifier
    if (isWordStart(ch)) {
      let lexeme = '';
      while (isWordPart(text[i])) lexeme += advance();
      if (KEYWORDS.has(lexeme)) {
        // Reserved words are checked first, before identifiers.
        addToken(TokenType.KEYWORD, lexeme, startLine, startCol);
      } else if (IDENTIFIER_RE.test(lexeme)) {
        addToken(TokenType.IDENTIFIER, lexeme, startLine, startCol);
      } else {
        addError(
          'INVALID_IDENTIFIER',
          `Invalid identifier '${lexeme}': an identifier must be 3-10 characters, ` +
            'start with an uppercase letter and contain only uppercase letters and digits',
          startLine,
          startCol
        );
      }
      continue;
    }

    // Number (read the whole run so "12.345" or "5000ACC" is one clear error)
    if (isDigit(ch)) {
      let lexeme = '';
      while (isNumberPart(text[i])) lexeme += advance();
      if (NUMBER_RE.test(lexeme)) {
        addToken(TokenType.NUMBER, lexeme, startLine, startCol);
      } else {
        addError(
          'INVALID_NUMBER',
          `Invalid number '${lexeme}': use digits with at most 2 decimal places`,
          startLine,
          startCol
        );
      }
      continue;
    }

    // Single-character tokens
    if (ch === '=') {
      addToken(TokenType.OPERATOR, advance(), startLine, startCol);
    } else if (ch === ',') {
      addToken(TokenType.COMMA, advance(), startLine, startCol);
    } else if (ch === ';') {
      addToken(TokenType.SEMICOLON, advance(), startLine, startCol);
    } else {
      advance();
      addError('INVALID_CHARACTER', `Invalid character '${ch}'`, startLine, startCol);
    }
  }

  return { tokens, errors };
}

module.exports = { tokenize, TokenType, KEYWORDS, IDENTIFIER_RE, NUMBER_RE };
