// Bulk item import from a CSV file (MF-26), the part with the database: loads the lookup lists
// and the code format, checks the rows (importRules.js) and the 30-character limit of the asset
// codes, and gives the report.
import { env } from '../config/env.js';
import { prisma } from '../db.js';
import { AppError } from '../middleware/error.js';
import { buildCode, CODE_MAX_LENGTH, yearPart } from './codeService.js';
import { checkRows, readImportFile } from './importRules.js';
import { getLookups } from './lookupService.js';

// All rows together (quantities added up). The items of one import are saved in one
// transaction, and the Items list can print at most 200 labels at a time.
export const MAX_IMPORT_ITEMS = 2000;

// The short codes of an item's code from the lookup lists, without asking the database again:
// { campus, category, brand, colour, year }, like codeService.itemCodeParts.
function codeParts(item, lookups, year) {
  const codeOf = (list, id) => list.find((entry) => entry.id === id)?.code ?? null;
  const campus = lookups.campuses.find((entry) =>
    entry.buildings.some((building) => building.rooms.some((room) => room.id === item.homeRoomId)),
  );
  return {
    campus: campus?.code ?? null,
    category: codeOf(lookups.categories, item.categoryId),
    brand: codeOf(lookups.brands, item.brandId),
    colour: codeOf(lookups.colours, item.colourId),
    year,
  };
}

// Rows whose codes would be longer than 30 characters with the saved code format become row
// errors (the same limit as Add item; 02 › Asset codes). Every row's codes are built with the
// running numbers it would get, so a longer number later in the file is checked too.
function checkCodeLengths(valid, lookups, setting) {
  const year = yearPart(new Date(), env.TZ);
  const ready = [];
  const tooLong = [];
  let number = setting.nextNumber;
  for (const entry of valid) {
    const parts = codeParts(entry.item, lookups, year);
    const lastCode = buildCode(setting.codeScheme, number + entry.item.quantity - 1, parts);
    if (lastCode.length > CODE_MAX_LENGTH) {
      tooLong.push({
        row: entry.row,
        messages: [`Asset code ${lastCode} would be longer than ${CODE_MAX_LENGTH} characters`],
      });
    } else {
      ready.push({ ...entry, parts });
      number += entry.item.quantity;
    }
  }
  return { ready, tooLong };
}

// POST /api/items/import. Reads and checks the file; with dryRun nothing is saved and no
// running numbers are used up ("Check file").
// → { rows, validRows, items, errors: [{ row, messages }], created: [] }
// rows: data rows in the file; validRows: rows that can be imported; items: the items those
// rows would add (quantities added up); errors: the skipped rows, in file order.
export async function importItems(text, { dryRun }) {
  const rows = readImportFile(text);
  const [lookups, setting] = await Promise.all([
    getLookups(),
    prisma.setting.findUnique({ where: { id: 1 }, select: { nextNumber: true, codeScheme: true } }),
  ]);
  if (!setting) {
    throw new AppError(500, 'SETTINGS_MISSING', 'Settings are missing. Run the seed.');
  }

  const checked = checkRows(rows, lookups);
  const { ready, tooLong } = checkCodeLengths(checked.valid, lookups, setting);
  const errors = [...checked.errors, ...tooLong].sort((a, b) => a.row - b.row);
  const items = ready.reduce((sum, entry) => sum + entry.item.quantity, 0);

  if (items > MAX_IMPORT_ITEMS) {
    throw new AppError(
      400,
      'IMPORT_TOO_MANY_ITEMS',
      `One import can add at most ${MAX_IMPORT_ITEMS} items. Split the file.`,
    );
  }

  const report = { rows: rows.length, validRows: ready.length, items, errors, created: [] };
  if (dryRun) {
    return report;
  }
  // Creating the items comes in the next step; until then only the check is allowed.
  throw new AppError(400, 'VALIDATION_ERROR', 'dryRun: only the check is available');
}
