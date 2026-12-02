// The only CSV writer in the app (02 › Security, CSV export). Every report download uses it.
// It also has the CSV reader for the item import (parseCsv, at the end of this file).
// - UTF-8 with a BOM at the start, so Excel shows ä, ö and → correctly.
// - Semicolon between cells: Excel in Finnish settings uses ; because , is the decimal mark.
// - Formula injection guard: a text cell starting with = + - @ tab or carriage return gets a
//   leading ', so Excel shows it as text instead of running it as a formula.
// - Cells with the separator, quotes or line breaks are put in quotes (RFC 4180).
const BOM = '\uFEFF';
const SEPARATOR = ';';
const LINE_END = '\r\n';
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[";\r\n]/;

// One cell as safe CSV text.
// null and undefined become an empty cell. Numbers are written as they are: they cannot be
// formulas. Everything else is turned into text and guarded.
export function csvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'number') {
    return String(value);
  }
  let text = String(value);
  if (FORMULA_START.test(text)) {
    text = `'${text}`;
  }
  if (NEEDS_QUOTES.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

// Builds a whole CSV file.
// columns: [{ header: 'Code', value: (row) => row.code }, …], in the order they are shown.
// rows: the data rows. Returns the file as text, starting with the BOM.
export function toCsv(columns, rows) {
  const lines = [columns.map((column) => csvCell(column.header)).join(SEPARATOR)];
  for (const row of rows) {
    lines.push(columns.map((column) => csvCell(column.value(row))).join(SEPARATOR));
  }
  return `${BOM}${lines.join(LINE_END)}${LINE_END}`;
}

// ---------- Reading (item import, MF-26) ----------

// The separator of a file: the one that appears more often in the first line (outside quotes).
// Excel in Finnish settings saves with ;, other settings with , – both are accepted.
function detectSeparator(text) {
  let semicolons = 0;
  let commas = 0;
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && char === ';') semicolons += 1;
    else if (!quoted && char === ',') commas += 1;
  }
  return commas > semicolons ? ',' : SEPARATOR;
}

// Reads a CSV file into records (one array of cell texts per line), the header included.
// - A BOM at the start is ignored; ; or , is detected from the first line.
// - Quoted cells may hold the separator, "" (one quote) and line breaks (RFC 4180).
// - Lines end with \r\n, \n or \r; the line break at the very end adds no empty record.
// - Cells are returned as they are (not trimmed); a blank line becomes [''].
// The record number + 1 is the row number Excel shows, also with blank lines in between.
export function parseCsv(text) {
  const input = text.startsWith(BOM) ? text.slice(BOM.length) : text;
  const separator = detectSeparator(input);
  const records = [];
  let record = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === separator) {
      record.push(cell);
      cell = '';
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      record.push(cell);
      records.push(record);
      record = [];
      cell = '';
    } else {
      cell += char;
    }
  }

  // The last line, unless the file ended with a line break.
  if (cell !== '' || record.length > 0) {
    record.push(cell);
    records.push(record);
  }
  return records;
}
