'use strict';

// A cell starting with = + - @ (or tab / CR) can be run as a formula when the
// file is opened in Excel ("CSV injection"). Descriptions are typed by users,
// so such cells are neutralized with a leading apostrophe.
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/**
 * columns: [{ header, value: (row) => any }]
 * Output starts with a UTF-8 BOM so Excel shows non-Latin text (e.g. Amharic) correctly.
 */
function toCsv(columns, rows) {
  const header = columns.map((c) => csvCell(c.header)).join(',');
  const lines = rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(','));
  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

module.exports = { csvCell, toCsv };
