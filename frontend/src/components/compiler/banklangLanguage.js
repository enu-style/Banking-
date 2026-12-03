// BankLang for the code editor: syntax highlighting rules, completion snippets and the colour theme.
// This file is plain data (no Monaco import), so it can be tested on its own.
// The token rules deliberately follow the real lexer in the backend (compiler/lexer.js):
//   keyword     account | deposit | withdraw | balance
//   identifier  [A-Z][A-Z0-9]{2,9}
//   number      [0-9]+(\.[0-9]{1,2})?
// Anything the lexer would reject is highlighted as "invalid" (red).

export const LANGUAGE_ID = 'banklang';
export const THEME_ID = 'banklang-light';

export const KEYWORDS = ['account', 'deposit', 'withdraw', 'balance'];

// Rules are tried in order at the current position; the first match wins (this is how Monarch works).
export const ROOT_RULES = [
  [/\/\/.*$/, 'comment'],
  // words that start with a lower-case letter: a keyword, or invalid
  [/[a-z][A-Za-z0-9_]*/, { cases: { '@keywords': 'keyword', '@default': 'invalid' } }],
  // a valid account identifier
  [/[A-Z][A-Z0-9]{2,9}(?![A-Za-z0-9_])/, 'identifier.account'],
  // any other word is invalid
  [/[A-Za-z_][A-Za-z0-9_]*/, 'invalid'],
  // numbers with at most two decimals; a malformed number is invalid as a whole
  [/\d+(?:\.\d{1,2})?(?![A-Za-z0-9_.])/, 'number'],
  [/\d[A-Za-z0-9_.]*/, 'invalid'],
  [/=/, 'operator'],
  [/,/, 'delimiter.comma'],
  [/;/, 'delimiter.semicolon'],
  [/\s+/, 'white'],
  [/./, 'invalid'],
];

export const MONARCH_DEFINITION = {
  keywords: KEYWORDS,
  tokenizer: { root: ROOT_RULES },
};

export const LANGUAGE_CONFIGURATION = {
  comments: { lineComment: '//' },
  autoClosingPairs: [],
  surroundingPairs: [],
};

// Text inserted by the completion list. ${1:...} are fields to fill in (Tab moves between them).
export const SNIPPETS = [
  { label: 'account', detail: 'Create an account', insertText: 'account ${1:ACC101} = ${2:0};' },
  { label: 'deposit', detail: 'Deposit money', insertText: 'deposit ${1:ACC101}, ${2:1000};' },
  { label: 'withdraw', detail: 'Withdraw money', insertText: 'withdraw ${1:ACC101}, ${2:500};' },
  { label: 'balance', detail: 'Check a balance', insertText: 'balance ${1:ACC101};' },
];

// Colours: dark enough for good contrast on a white editor.
export const THEME = {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: '1D4ED8', fontStyle: 'bold' },
    { token: 'identifier.account', foreground: '0F766E' },
    { token: 'number', foreground: 'B45309' },
    { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
    { token: 'operator', foreground: '475569' },
    { token: 'delimiter', foreground: '475569' },
    { token: 'invalid', foreground: 'B91C1C', fontStyle: 'underline' },
  ],
  colors: {
    'editor.background': '#FFFFFF',
    'editor.foreground': '#142D4E',
    'editorLineNumber.foreground': '#94A3B8',
    'editorLineNumber.activeForeground': '#142D4E',
    'editor.lineHighlightBackground': '#F1F5F9',
    'editor.selectionBackground': '#BFDBFE',
    'editorCursor.foreground': '#2563EB',
    'editorIndentGuide.background1': '#E2E8F0',
    'editorWidget.border': '#E2E8F0',
  },
};
