import { ROOT_RULES, KEYWORDS, SNIPPETS, THEME, LANGUAGE_ID } from './banklangLanguage';

// The same algorithm Monarch uses: at each position, the first rule that matches wins.
function highlight(line) {
  const spans = [];
  let pos = 0;
  while (pos < line.length) {
    let matched = false;
    for (const [pattern, action] of ROOT_RULES) {
      const rule = new RegExp(pattern.source, 'y');
      rule.lastIndex = pos;
      const hit = rule.exec(line);
      if (hit && hit[0].length > 0) {
        const token = typeof action === 'object' ? (KEYWORDS.includes(hit[0]) ? action.cases['@keywords'] : action.cases['@default']) : action;
        if (token !== 'white') spans.push([hit[0], token]);
        pos += hit[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) pos += 1;
  }
  return spans;
}

describe('BankLang highlighting', () => {
  test('a valid statement is coloured token by token', () => {
    expect(highlight('account ACC101 = 5000;')).toEqual([
      ['account', 'keyword'], ['ACC101', 'identifier.account'], ['=', 'operator'], ['5000', 'number'], [';', 'delimiter.semicolon'],
    ]);
    expect(highlight('deposit ACC101, 10.5;')).toEqual([
      ['deposit', 'keyword'], ['ACC101', 'identifier.account'], [',', 'delimiter.comma'], ['10.5', 'number'], [';', 'delimiter.semicolon'],
    ]);
  });

  test('all four keywords are recognized', () => {
    for (const word of ['account', 'deposit', 'withdraw', 'balance']) expect(highlight(word)).toEqual([[word, 'keyword']]);
  });

  test('anything the lexer would reject is shown as invalid', () => {
    for (const bad of ['acc101', 'AB', 'ABCDEFGHIJK', 'Deposit', 'deposite', '12.345', '5000ACC', '5000.', '1.2.3', '@', '#', '_ACC']) {
      const spans = highlight(bad);
      expect(spans.every(([, token]) => token === 'invalid')).toBe(true);
    }
  });

  test('a malformed word or number is one invalid span, not several', () => {
    expect(highlight('acc101')).toEqual([['acc101', 'invalid']]);
    expect(highlight('12.345')).toEqual([['12.345', 'invalid']]);
  });

  test('comments are recognized and hide what is inside them', () => {
    expect(highlight('// deposit ACC101, 5;')).toEqual([['// deposit ACC101, 5;', 'comment']]);
    expect(highlight('balance ACC101; // check')).toEqual([['balance', 'keyword'], ['ACC101', 'identifier.account'], [';', 'delimiter.semicolon'], ['// check', 'comment']]);
  });

  test('the identifier boundaries match the lexer (3 to 10 characters)', () => {
    expect(highlight('ABC')).toEqual([['ABC', 'identifier.account']]);
    expect(highlight('ABCDEFGHIJ')).toEqual([['ABCDEFGHIJ', 'identifier.account']]);
    expect(highlight('X9Z')).toEqual([['X9Z', 'identifier.account']]);
  });
});

describe('editor definitions', () => {
  test('snippets exist for every statement and use editable fields', () => {
    expect(SNIPPETS.map((s) => s.label)).toEqual(KEYWORDS);
    for (const snippet of SNIPPETS) expect(snippet.insertText).toMatch(/\$\{1:/);
  });

  test('the theme colours every token class the rules can produce', () => {
    const themed = THEME.rules.map((r) => r.token);
    for (const token of ['keyword', 'identifier.account', 'number', 'comment', 'operator', 'delimiter', 'invalid']) expect(themed).toContain(token);
    expect(LANGUAGE_ID).toBe('banklang');
  });
});
