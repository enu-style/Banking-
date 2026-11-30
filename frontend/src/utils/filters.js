// Filters live in the URL (?type=DEPOSIT&page=2), so a filtered list can be bookmarked,
// shared and survives a reload. These helpers convert between the URL and a filters object.
// `defaults` lists every filter and its default value; its type (number or text) is used when parsing.

export function parseFilters(searchParams, defaults) {
  const filters = {};
  for (const [key, fallback] of Object.entries(defaults)) {
    const raw = searchParams.get(key);
    if (raw === null || raw === '') {
      filters[key] = fallback;
    } else if (typeof fallback === 'number') {
      const number = Number(raw);
      filters[key] = Number.isInteger(number) && number >= 0 ? number : fallback;
    } else {
      filters[key] = raw;
    }
  }
  return filters;
}

// Only values that differ from the default are written, which keeps URLs short.
export function buildSearchParams(filters, defaults) {
  const params = new URLSearchParams();
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = filters[key];
    if (value === undefined || value === null || value === '' || value === fallback) continue;
    params.set(key, String(value));
  }
  return params;
}

/** Removes empty values before sending a request. */
export function cleanParams(params) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined));
}

/** True when any filter (other than paging) differs from its default. */
export function hasActiveFilters(filters, defaults, ignore = ['page', 'limit']) {
  return Object.keys(defaults).some((key) => !ignore.includes(key) && filters[key] !== defaults[key]);
}
