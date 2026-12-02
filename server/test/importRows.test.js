// Item import (MF-26): reading the CSV file and checking each row with the Add item rules.
// Pure functions, so no database is needed.
import { describe, expect, it } from 'vitest';
import {
  checkRows,
  IMPORT_COLUMNS,
  importTemplate,
  readImportFile,
} from '../src/services/importRules.js';

const HEADER = IMPORT_COLUMNS.join(';');

// One CSV line from the template's columns; columns not given stay empty.
function line(values) {
  return IMPORT_COLUMNS.map((column) => values[column] ?? '').join(';');
}

function file(...rows) {
  return [HEADER, ...rows.map(line)].join('\r\n');
}

// The lists of GET /api/lookups (archived entries are never in them).
const LOOKUPS = {
  categories: [
    { id: 1, name: 'Chair' },
    { id: 3, name: 'Table' },
  ],
  brands: [{ id: 1, name: 'Isku' }],
  colours: [{ id: 2, name: 'Grey' }],
  campuses: [
    {
      id: 1,
      name: 'Karaportti',
      buildings: [
        {
          id: 4,
          name: 'D',
          rooms: [
            { id: 10, name: 'D569' },
            { id: 11, name: 'D751' },
          ],
        },
      ],
    },
  ],
};

const HOME = { Campus: 'Karaportti', Building: 'D', 'Home room': 'D569' };

function check(values) {
  return checkRows(readImportFile(file(values)), LOOKUPS);
}

describe('readImportFile', () => {
  it('returns the data rows with the row number Excel shows', () => {
    const rows = readImportFile(file({ Category: 'Chair' }, { Category: 'Table' }));
    expect(rows.map((entry) => entry.row)).toEqual([2, 3]);
    expect(rows[0].cells).toMatchObject({ Category: 'Chair', Name: '', Quantity: '' });
  });

  it('accepts the columns in any order, with other capitals and spaces', () => {
    const header = [...IMPORT_COLUMNS].reverse().map((column) => ` ${column.toUpperCase()} `);
    const values = [...IMPORT_COLUMNS].reverse().map((column) => (column === 'Name' ? 'X' : ''));
    const rows = readImportFile(`${header.join(';')}\n${values.join(';')}\n`);
    expect(rows[0].cells.Name).toBe('X');
  });

  it('skips blank lines but keeps counting them', () => {
    const rows = readImportFile(`${HEADER}\n\n;;;;\n${line({ Category: 'Chair' })}\n`);
    expect(rows).toHaveLength(1);
    expect(rows[0].row).toBe(4);
  });

  it('trims the cells', () => {
    const rows = readImportFile(file({ Category: '  Chair ' }));
    expect(rows[0].cells.Category).toBe('Chair');
  });

  it.each([
    ['a missing column', IMPORT_COLUMNS.slice(1).join(';')],
    ['an unknown column', `${HEADER};Price`],
    ['a column twice', `${HEADER};Notes`],
  ])('refuses a header with %s (IMPORT_HEADER)', (_, header) => {
    expect(() => readImportFile(`${header}\nChair\n`)).toThrow(
      expect.objectContaining({ code: 'IMPORT_HEADER' }),
    );
  });

  it.each([
    ['an empty file', ''],
    ['only a header', `${HEADER}\r\n`],
    ['a header and blank lines', `${HEADER}\n\n;;\n`],
  ])('refuses %s (IMPORT_EMPTY)', (_, text) => {
    expect(() => readImportFile(text)).toThrow(
      expect.objectContaining({ code: 'IMPORT_EMPTY', message: 'The file has no rows.' }),
    );
  });

  it('refuses more than 1000 rows (IMPORT_TOO_MANY_ROWS)', () => {
    const rows = Array.from({ length: 1001 }, () => ({ Category: 'Chair' }));
    expect(() => readImportFile(file(...rows))).toThrow(
      expect.objectContaining({
        code: 'IMPORT_TOO_MANY_ROWS',
        message: 'A file can have at most 1000 rows.',
      }),
    );
  });
});

describe('checkRows', () => {
  it('turns a full row into the fields of POST /items', () => {
    const result = check({
      Category: 'chair',
      Name: 'Office chair',
      Brand: 'ISKU',
      Colour: 'grey',
      Wheels: '5',
      ...HOME,
      'Current room': 'd751',
      Status: 'Needs repair',
      Quantity: '12',
      Notes: 'Group work seating',
    });
    expect(result).toEqual({
      valid: [
        {
          row: 2,
          item: {
            categoryId: 1,
            name: 'Office chair',
            brandId: 1,
            colourId: 2,
            hasWheels: true,
            wheelCount: 5,
            homeRoomId: 10,
            currentRoomId: 11,
            condition: 'NEEDS_REPAIR',
            quantity: 12,
            notes: 'Group work seating',
          },
        },
      ],
      errors: [],
    });
  });

  it('uses the Add item defaults for empty cells', () => {
    const { valid } = check({ Category: 'Table', ...HOME });
    expect(valid[0].item).toEqual({
      categoryId: 3,
      hasWheels: false,
      wheelCount: null,
      homeRoomId: 10,
      condition: 'GOOD',
      quantity: 1,
    });
  });

  it.each([
    ['Good', 'GOOD'],
    ['available', 'GOOD'],
    ['Broken', 'BROKEN'],
    ['IN REPAIR', 'IN_REPAIR'],
    ['Disposed', 'DISPOSED'],
  ])('reads the status %j', (status, condition) => {
    expect(check({ Category: 'Chair', ...HOME, Status: status }).valid[0].item.condition).toBe(
      condition,
    );
  });

  it('lists every problem of a row, with its row number', () => {
    const { valid, errors } = check({
      Category: 'Desk',
      Brand: 'Martela',
      Colour: 'Pink',
      Wheels: 'yes',
      Campus: 'Karaportti',
      Building: 'D',
      'Home room': 'D999',
      Status: 'Lost',
      Quantity: '0',
    });
    expect(valid).toEqual([]);
    expect(errors).toEqual([
      {
        row: 2,
        messages: [
          'Category "Desk" not found',
          'Brand "Martela" not found',
          'Colour "Pink" not found',
          'Wheels must be empty or a number 1–12',
          'Room "D999" not found in building D',
          'Status must be Good, Needs repair, Broken, In repair or Disposed',
          'Quantity must be a number 1–200',
        ],
      },
    ]);
  });

  it.each([
    [{ Category: '' }, 'Category is required'],
    [{ 'Home room': '' }, 'Home room is required'],
    [{ Campus: '' }, 'Campus and Building are required with the home room'],
    [{ Campus: 'Myllypuro' }, 'Campus "Myllypuro" not found'],
    [{ Building: 'Z' }, 'Building "Z" not found in Karaportti'],
    [{ 'Current room': 'D100' }, 'Current room "D100" not found in building D'],
    [{ Wheels: '13' }, 'Wheels must be empty or a number 1–12'],
    [{ Wheels: '2.5' }, 'Wheels must be empty or a number 1–12'],
    [{ Quantity: '201' }, 'Quantity must be a number 1–200'],
    [{ Name: 'x'.repeat(101) }, 'Name can be at most 100 characters'],
    [{ Notes: 'x'.repeat(1001) }, 'Notes can be at most 1000 characters'],
  ])('refuses %j', (change, message) => {
    const { errors } = check({ Category: 'Chair', ...HOME, ...change });
    expect(errors[0].messages).toEqual([message]);
  });

  it('accepts 0 wheels as no wheels', () => {
    const { item } = check({ Category: 'Chair', ...HOME, Wheels: '0' }).valid[0];
    expect(item).toMatchObject({ hasWheels: false, wheelCount: null });
  });

  it('keeps good rows when other rows have errors', () => {
    const rows = readImportFile(
      file(
        { Category: 'Chair', ...HOME },
        { Category: 'Desk', ...HOME },
        { Category: 'Table', ...HOME, Quantity: '3' },
      ),
    );
    const { valid, errors } = checkRows(rows, LOOKUPS);
    expect(valid.map((entry) => entry.row)).toEqual([2, 4]);
    expect(errors).toEqual([{ row: 3, messages: ['Category "Desk" not found'] }]);
  });
});

describe('importTemplate', () => {
  it('is the header line only, with a BOM and ; like the reports', () => {
    expect(importTemplate()).toBe(`\uFEFF${IMPORT_COLUMNS.join(';')}\r\n`);
  });

  it('can be filled in and read back', () => {
    const filled = `${importTemplate()}${line({ Category: 'Chair', ...HOME })}\r\n`;
    const { valid, errors } = checkRows(readImportFile(filled), LOOKUPS);
    expect(errors).toEqual([]);
    expect(valid[0].item.categoryId).toBe(1);
  });
});
