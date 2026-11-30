import { parseFilters, buildSearchParams, cleanParams, hasActiveFilters } from './filters';

const DEFAULTS = { type: '', reference: '', page: 1, limit: 15 };

describe('URL filters', () => {
  test('missing or empty values fall back to the defaults', () => {
    expect(parseFilters(new URLSearchParams(''), DEFAULTS)).toEqual(DEFAULTS);
    expect(parseFilters(new URLSearchParams('type=&page='), DEFAULTS)).toEqual(DEFAULTS);
  });

  test('values are read and numbers are converted', () => {
    const f = parseFilters(new URLSearchParams('type=DEPOSIT&page=3&reference=ab12'), DEFAULTS);
    expect(f).toEqual({ type: 'DEPOSIT', reference: 'ab12', page: 3, limit: 15 });
  });

  test('a broken number falls back to the default', () => {
    expect(parseFilters(new URLSearchParams('page=abc'), DEFAULTS).page).toBe(1);
    expect(parseFilters(new URLSearchParams('page=-4'), DEFAULTS).page).toBe(1);
    expect(parseFilters(new URLSearchParams('page=2.5'), DEFAULTS).page).toBe(1);
  });

  test('unknown parameters are ignored', () => {
    expect(parseFilters(new URLSearchParams('evil=1&type=DEPOSIT'), DEFAULTS)).toEqual({ ...DEFAULTS, type: 'DEPOSIT' });
  });

  test('only non-default values are written to the URL', () => {
    expect(buildSearchParams(DEFAULTS, DEFAULTS).toString()).toBe('');
    expect(buildSearchParams({ ...DEFAULTS, type: 'WITHDRAWAL', page: 2 }, DEFAULTS).toString()).toBe('type=WITHDRAWAL&page=2');
    expect(buildSearchParams({ ...DEFAULTS, reference: 'a b' }, DEFAULTS).toString()).toBe('reference=a+b');
  });

  test('parse and build are inverses', () => {
    const filters = { type: 'DEPOSIT', reference: 'xyz', page: 4, limit: 15 };
    expect(parseFilters(buildSearchParams(filters, DEFAULTS), DEFAULTS)).toEqual(filters);
  });

  test('cleanParams drops empty values but keeps zero and false', () => {
    expect(cleanParams({ a: '', b: null, c: undefined, d: 'x', e: 0, f: false })).toEqual({ d: 'x', e: 0, f: false });
  });

  test('hasActiveFilters ignores paging', () => {
    expect(hasActiveFilters(DEFAULTS, DEFAULTS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULTS, page: 5 }, DEFAULTS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULTS, type: 'DEPOSIT' }, DEFAULTS)).toBe(true);
  });
});
