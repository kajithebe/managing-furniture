// Bulk item import from a CSV file (MF-26): reading the file and checking every row with the
// same rules as Add item (M6). Rows with errors are skipped and listed with Excel's row number,
// so the moderator can fix them in the file and import those rows again.
// No database here (like loanRules.js), so the tests need no mocks; importService.js loads the
// lists and saves the items.
import { AppError } from '../middleware/error.js';
import { parseCsv, toCsv } from '../utils/csv.js';

// The template's columns, in this order.
export const IMPORT_COLUMNS = [
  'Category',
  'Name',
  'Brand',
  'Colour',
  'Wheels',
  'Campus',
  'Building',
  'Home room',
  'Current room',
  'Status',
  'Quantity',
  'Notes',
];

export const MAX_IMPORT_ROWS = 1000;

// GET /api/items/import/template: the header line only, written by the app's CSV writer
// (UTF-8 with BOM, ;), so Excel opens it with one column per field. No example row: it would
// be imported as an item if the moderator forgot to delete it.
export function importTemplate() {
  return toCsv(
    IMPORT_COLUMNS.map((column) => ({ header: column, value: () => '' })),
    [],
  );
}

// Status column → Item.condition. "Available" is what the app shows for Good.
const STATUSES = {
  good: 'GOOD',
  available: 'GOOD',
  'needs repair': 'NEEDS_REPAIR',
  broken: 'BROKEN',
  'in repair': 'IN_REPAIR',
  disposed: 'DISPOSED',
};

// Same limits as POST /items (routes/items.js).
const NAME_MAX = 100;
const NOTES_MAX = 1000;
const QUANTITY_MAX = 200;
const WHEELS_MAX = 12;

const headerError = () =>
  new AppError(
    400,
    'IMPORT_HEADER',
    `The first line must be the template's header: ${IMPORT_COLUMNS.join(';')}`,
  );

// Reads the file and returns its data rows: [{ row, cells: { Category: 'Chair', … } }].
// `row` is the row number Excel shows (the header is row 1). Blank lines are skipped.
// The header must have every template column once (any order, capitals ignored) and no other.
export function readImportFile(text) {
  const [header, ...records] = parseCsv(text);
  if (!header || header.every((cell) => cell.trim() === '')) {
    throw new AppError(400, 'IMPORT_EMPTY', 'The file has no rows.');
  }

  const columns = header.map((cell) => {
    const name = IMPORT_COLUMNS.find(
      (column) => column.toLowerCase() === cell.trim().toLowerCase(),
    );
    if (!name) throw headerError();
    return name;
  });
  if (new Set(columns).size !== IMPORT_COLUMNS.length || columns.length !== IMPORT_COLUMNS.length) {
    throw headerError();
  }

  const rows = records
    .map((cells, index) => ({
      row: index + 2,
      cells: Object.fromEntries(columns.map((column, i) => [column, (cells[i] ?? '').trim()])),
    }))
    .filter(({ cells }) => Object.values(cells).some((value) => value !== ''));

  if (rows.length === 0) {
    throw new AppError(400, 'IMPORT_EMPTY', 'The file has no rows.');
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new AppError(
      400,
      'IMPORT_TOO_MANY_ROWS',
      `A file can have at most ${MAX_IMPORT_ROWS} rows.`,
    );
  }
  return rows;
}

// The entry of a list with this name, capitals ignored; undefined when there is none.
function byName(list, name) {
  const wanted = name.toLowerCase();
  return list.find((entry) => entry.name.toLowerCase() === wanted);
}

// A whole number written in the cell, or NaN.
function wholeNumber(text) {
  return /^\d+$/.test(text) ? Number(text) : NaN;
}

// Checks one row against the lookup lists. Returns { item } with the fields of POST /items,
// or { messages } with every problem of the row (not only the first one).
function checkRow(cells, lookups) {
  const messages = [];
  const item = {};

  // Category (required), Name (defaults to the category name, like Add item)
  if (!cells.Category) {
    messages.push('Category is required');
  } else {
    const category = byName(lookups.categories, cells.Category);
    if (category) item.categoryId = category.id;
    else messages.push(`Category "${cells.Category}" not found`);
  }
  if (cells.Name.length > NAME_MAX) {
    messages.push(`Name can be at most ${NAME_MAX} characters`);
  } else if (cells.Name) {
    item.name = cells.Name;
  }

  // Brand, Colour (optional)
  for (const [column, list, field] of [
    ['Brand', lookups.brands, 'brandId'],
    ['Colour', lookups.colours, 'colourId'],
  ]) {
    if (!cells[column]) continue;
    const entry = byName(list, cells[column]);
    if (entry) item[field] = entry.id;
    else messages.push(`${column} "${cells[column]}" not found`);
  }

  // Wheels: empty or 0 = no wheels, 1–12 = the number of wheels
  const wheels = cells.Wheels === '' ? 0 : wholeNumber(cells.Wheels);
  if (Number.isNaN(wheels) || wheels > WHEELS_MAX) {
    messages.push(`Wheels must be empty or a number 1–${WHEELS_MAX}`);
  } else {
    item.hasWheels = wheels > 0;
    item.wheelCount = wheels > 0 ? wheels : null;
  }

  // Campus, Building, Home room (required); Current room (optional, same building)
  if (!cells['Home room']) {
    messages.push('Home room is required');
  } else if (!cells.Campus || !cells.Building) {
    messages.push('Campus and Building are required with the home room');
  } else {
    const campus = byName(lookups.campuses, cells.Campus);
    const building = campus && byName(campus.buildings, cells.Building);
    if (!campus) {
      messages.push(`Campus "${cells.Campus}" not found`);
    } else if (!building) {
      messages.push(`Building "${cells.Building}" not found in ${campus.name}`);
    } else {
      const homeRoom = byName(building.rooms, cells['Home room']);
      if (homeRoom) item.homeRoomId = homeRoom.id;
      else messages.push(`Room "${cells['Home room']}" not found in building ${building.name}`);

      if (cells['Current room']) {
        const currentRoom = byName(building.rooms, cells['Current room']);
        if (currentRoom) item.currentRoomId = currentRoom.id;
        else {
          messages.push(
            `Current room "${cells['Current room']}" not found in building ${building.name}`,
          );
        }
      }
    }
  }

  // Status (empty = Good)
  const condition = cells.Status === '' ? 'GOOD' : STATUSES[cells.Status.toLowerCase()];
  if (condition) item.condition = condition;
  else messages.push('Status must be Good, Needs repair, Broken, In repair or Disposed');

  // Quantity (empty = 1)
  const quantity = cells.Quantity === '' ? 1 : wholeNumber(cells.Quantity);
  if (Number.isNaN(quantity) || quantity < 1 || quantity > QUANTITY_MAX) {
    messages.push(`Quantity must be a number 1–${QUANTITY_MAX}`);
  } else {
    item.quantity = quantity;
  }

  // Notes
  if (cells.Notes.length > NOTES_MAX) {
    messages.push(`Notes can be at most ${NOTES_MAX} characters`);
  } else if (cells.Notes) {
    item.notes = cells.Notes;
  }

  return messages.length > 0 ? { messages } : { item };
}

// Checks every row. lookups: the lists of GET /api/lookups (archived entries left out, so an
// archived category or room counts as not found).
// → { valid: [{ row, item }], errors: [{ row, messages }] }, both in file order.
export function checkRows(rows, lookups) {
  const valid = [];
  const errors = [];
  for (const { row, cells } of rows) {
    const result = checkRow(cells, lookups);
    if (result.item) valid.push({ row, item: result.item });
    else errors.push({ row, messages: result.messages });
  }
  return { valid, errors };
}
