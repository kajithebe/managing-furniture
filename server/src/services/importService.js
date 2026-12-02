// Bulk item import from a CSV file (MF-26), the part with the database: loads the lookup lists
// and the code format, checks the rows (importRules.js) and the 30-character limit of the asset
// codes, and gives the report.
import { env } from '../config/env.js';
import { prisma } from '../db.js';
import { AppError } from '../middleware/error.js';
import { buildCode, CODE_MAX_LENGTH, reserveCodeGroups, yearPart } from './codeService.js';
import { checkRows, readImportFile } from './importRules.js';
import { getLookups } from './lookupService.js';

// All rows together (quantities added up). The items of one import are saved in one
// transaction, and the Items list can print at most 200 labels at a time.
export const MAX_IMPORT_ITEMS = 2000;

// The note on the CREATED event of every imported item (item history).
export const IMPORT_EVENT_NOTE = 'Imported from CSV';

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

// Creates the items of the ready rows in one transaction: all of them or none. Codes come
// from the code format with one reservation for all rows (reserveCodeGroups), in file order;
// each item gets one CREATED event, like Add item. Returns the new codes in that order.
async function createImportedItems(ready, lookups, userId) {
  const categoryName = (id) => lookups.categories.find((category) => category.id === id).name;

  return prisma.$transaction(async (tx) => {
    const codeGroups = await reserveCodeGroups(
      tx,
      ready.map((entry) => ({ count: entry.item.quantity, parts: entry.parts })),
    );

    // The same fields as Add item (itemService.createItems): the name defaults to the category
    // name and the current room to the home room.
    const data = ready.flatMap(({ item }, index) => {
      const fields = { ...item };
      delete fields.quantity; // not an Item field: it is the number of codes in the group
      return codeGroups[index].map((code) => ({
        ...fields,
        code,
        name: fields.name || categoryName(fields.categoryId),
        currentRoomId: fields.currentRoomId ?? fields.homeRoomId,
        createdById: userId,
      }));
    });

    const items = await tx.item.createManyAndReturn({
      data,
      select: { id: true, code: true, currentRoomId: true },
    });

    // Item history: one CREATED event per item. The note tells these items apart from items
    // added with the Add item form ("Created · Imported from CSV" on the M7 History card).
    await tx.itemEvent.createMany({
      data: items.map((created) => ({
        itemId: created.id,
        type: 'CREATED',
        userId,
        toRoomId: created.currentRoomId,
        note: IMPORT_EVENT_NOTE,
      })),
    });

    return codeGroups.flat();
  });
}

// POST /api/items/import. Reads and checks the file; rows with errors are skipped.
// - dryRun true ("Check file"): nothing is saved and no running numbers are used up.
// - dryRun false ("Import"): the ready rows are created (all of them or none).
// → { rows, validRows, items, errors: [{ row, messages }], created: [codes] }
// rows: data rows in the file; validRows: rows that can be imported; items: the items those
// rows add (quantities added up); errors: the skipped rows, in file order; created: the codes
// of the new items, in file order (empty for the check).
// `userId`: the logged-in moderator, saved as the items' creator and in their CREATED events.
export async function importItems(text, { dryRun, userId }) {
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
  if (dryRun || ready.length === 0) {
    return report;
  }
  return { ...report, created: await createImportedItems(ready, lookups, userId) };
}
