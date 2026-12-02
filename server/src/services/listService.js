// "+ Add new" for the lists with a short code: categories, brands, colours and campuses.
// Rules (01 › Adding and editing items): names are unique within a list, ignoring upper and
// lower case; short codes are suggested but editable, and unique within their list.
import { z } from 'zod';
import { prisma } from '../db.js';
import { AppError } from '../middleware/error.js';
import { lastChange, logChange } from './auditService.js';
import { shortCodeLengths } from './codeSchemeService.js';
import { CODE_MAX_LENGTH, longestCodeLength } from './codeService.js';
import { SHORT_CODE_PATTERN, suggest } from './shortCodeService.js';

export const LIST_NAMES = ['category', 'brand', 'colour', 'campus'];

// The name and short code of a list entry, checked the same way by "+ Add new"
// (routes/lookups.js) and the Settings edit routes (routes/admin.js).
export const nameSchema = z.string().trim().min(1, 'is required').max(60);

export const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(SHORT_CODE_PATTERN, 'must be 2–5 letters (A–Z) or digits');

const models = {
  category: prisma.category,
  brand: prisma.brand,
  colour: prisma.colour,
  campus: prisma.campus,
};

// Names used in the AuditLog.
const entities = { category: 'Category', brand: 'Brand', colour: 'Colour', campus: 'Campus' };

// The fields returned for a created entry (the same as in GET /api/lookups).
const fields = {
  category: { id: true, name: true, code: true, autoApprove: true },
  brand: { id: true, name: true, code: true },
  colour: { id: true, name: true, code: true },
  campus: { id: true, name: true, code: true },
};

// All codes of a list, archived ones included: a code stays taken after archiving.
async function takenCodes(list) {
  const rows = await models[list].findMany({ select: { code: true } });
  return rows.map((row) => row.code);
}

// GET /api/lookups/suggest-code: e.g. ("brand", "Isku") → "ISK", or "ISK2" if ISK is taken.
export async function suggestCode(list, name) {
  return suggest(name, await takenCodes(list));
}

// The entry that blocks a new name or short code, as an error with the pop-up text (P1–P4):
// "Chair already exists" (with the existing entry for the "Use Chair" button) or
// "CHR is already used by Chair". Returns null when nothing blocks.
// `exceptId`: the entry being edited, so it never blocks itself (e.g. "chair" → "Chair").
async function findDuplicate(list, name, code, exceptId) {
  const model = models[list];
  const notSelf = exceptId ? { id: { not: exceptId } } : {};

  if (name) {
    const sameName = await model.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...notSelf },
      select: fields[list],
    });
    if (sameName) {
      return new AppError(409, 'DUPLICATE_NAME', `${sameName.name} already exists`, {
        existing: sameName,
      });
    }
  }

  if (code) {
    const sameCode = await model.findUnique({ where: { code }, select: { id: true, name: true } });
    if (sameCode && sameCode.id !== exceptId) {
      return new AppError(409, 'DUPLICATE_CODE', `${code} is already used by ${sameCode.name}`);
    }
  }
  return null;
}

// Creates one entry. `data` is already validated: { name, code?, autoApprove? }.
// Without a code, the suggestion is used. `actorId` is the logged-in moderator or admin.
export async function createEntry(list, { name, code, ...extra }, actorId) {
  const duplicate = await findDuplicate(list, name, code);
  if (duplicate) {
    throw duplicate;
  }

  const finalCode = code ?? (await suggestCode(list, name));
  if (!finalCode) {
    throw new AppError(400, 'CODE_REQUIRED', 'Enter a short code.');
  }

  try {
    // The entry and its AuditLog row are saved together. tx[list] is e.g. tx.category.
    return await prisma.$transaction(async (tx) => {
      const entry = await tx[list].create({
        data: { name, code: finalCode, ...extra },
        select: fields[list],
      });
      await logChange(tx, {
        actorId,
        entity: entities[list],
        entityId: entry.id,
        action: 'create',
        after: entry,
      });
      return entry;
    });
  } catch (err) {
    // Someone saved the same name or code at the same moment and the database blocked it:
    // look again, so the pop-up still gets the right message.
    if (err.code === 'P2002') {
      throw (await findDuplicate(list, name, finalCode)) ?? err;
    }
    throw err;
  }
}

// ---------- Settings → Categories and Locations tabs (A1, admin only) ----------

// "Items using it": every item of the entry, Disposed included, because an entry can only be
// archived when no item uses it.
const itemCount = { _count: { select: { items: true } } };

function withItemCount({ _count, ...entry }) {
  return { ...entry, itemCount: _count.items };
}

// What keeps an entry from being archived. Categories, brands and colours: their items.
// A campus has no items of its own: it can be archived once all its buildings are archived
// (MF-30, needs team agreement).
const usage = {
  category: { count: itemCount, unused: { items: { none: {} } } },
  brand: { count: itemCount, unused: { items: { none: {} } } },
  colour: { count: itemCount, unused: { items: { none: {} } } },
  campus: {
    count: { _count: { select: { buildings: { where: { archived: false } } } } },
    unused: { buildings: { none: { archived: false } } },
  },
};

// How many things use the entry, read from the _count of `usage[list].count`.
function usedBy(list, { _count }) {
  return list === 'campus' ? _count.buildings : _count.items;
}

// The row as the Settings tabs show it: categories, brands and colours with itemCount,
// a campus with buildingCount (buildings that are not archived).
function withUsage(list, row) {
  if (list !== 'campus') {
    return withItemCount(row);
  }
  const { _count, ...entry } = row;
  return { ...entry, buildingCount: _count.buildings };
}

// GET /api/admin/lists → { categories, brands, colours, lastChanged }
// All three lists of the tab in one call, archived entries included (the "Show archived"
// switch filters them on the page). Categories in creation order (Chair, Stool, Table … as in
// A1 and on the dashboard), brands and colours by name. lastChanged: the newest change to any of
// the three lists, also one made with "+ Add new" on the Add item form.
export async function getAdminLists() {
  const [categories, brands, colours, lastChanged] = await Promise.all([
    prisma.category.findMany({
      orderBy: { id: 'asc' },
      select: { ...fields.category, archived: true, ...itemCount },
    }),
    prisma.brand.findMany({
      orderBy: { name: 'asc' },
      select: { ...fields.brand, archived: true, ...itemCount },
    }),
    prisma.colour.findMany({
      orderBy: { name: 'asc' },
      select: { ...fields.colour, archived: true, ...itemCount },
    }),
    lastChange({ entity: { in: ['Category', 'Brand', 'Colour'] } }),
  ]);

  return {
    categories: categories.map(withItemCount),
    brands: brands.map(withItemCount),
    colours: colours.map(withItemCount),
    lastChanged,
  };
}

// "Chair is used by 214 items, so it can't be archived" (no screen: A1 disables Archive then).
// A campus (MF-30, like the other locations): 409 LOCATION_IN_USE
// "Karaportti still has 2 buildings. Archive its buildings first."
function inUse(list, name, count) {
  if (list === 'campus') {
    const buildings = count === 1 ? '1 building' : `${count} buildings`;
    return new AppError(
      409,
      'LOCATION_IN_USE',
      `${name} still has ${buildings}. Archive its buildings first.`,
    );
  }
  const items = count === 1 ? '1 item' : `${count} items`;
  return new AppError(409, 'ENTRY_IN_USE', `${name} is used by ${items}, so it can't be archived`);
}

// A longer short code makes the asset codes of new items longer, and codes can be at most 30
// characters (02 › Asset codes). So a longer code is refused when the saved code format could
// then make a code over 30 characters: the same check as Settings › Asset codes, for one list.
// A code that gets shorter or keeps its length is never refused.
async function checkCodeLength(list, oldCode, newCode) {
  if (newCode.length <= oldCode.length) {
    return;
  }
  const [setting, lengths] = await Promise.all([
    prisma.setting.findUnique({ where: { id: 1 }, select: { codeScheme: true } }),
    shortCodeLengths(),
  ]);
  if (!setting) {
    return;
  }
  lengths[list] = Math.max(lengths[list], newCode.length);
  if (longestCodeLength(setting.codeScheme, lengths) > CODE_MAX_LENGTH) {
    throw new AppError(
      400,
      'CODE_TOO_LONG',
      `With ${newCode}, new asset codes could be longer than ${CODE_MAX_LENGTH} characters. Use a shorter short code.`,
    );
  }
}

// PATCH /api/admin/categories/:id · /brands/:id · /colours/:id · /campuses/:id
// → the row as the Settings tab shows it (itemCount, or buildingCount for a campus).
// `changes` is already validated: { name?, code?, autoApprove? } or { archived } on its own.
// - A new short code is used only for new items: asset codes never change (01 › Core rules).
//   A longer code that could make new codes over 30 characters → 400 CODE_TOO_LONG.
// - A new auto-approve value is used for new requests; items already waiting stay waiting.
// - Archive only while nothing uses the entry (see `usage`; Disposed items count too);
//   restore any time.
// Only the values that really change are saved, with one AuditLog row ("update", "archive"
// or "restore") that has the old and new values. No change → nothing is written.
export async function updateEntry(list, id, changes, actorId) {
  const select = { ...fields[list], archived: true, ...usage[list].count };
  const current = await models[list].findUnique({ where: { id }, select });
  if (!current) {
    throw new AppError(404, 'NOT_FOUND', 'Not found.');
  }

  const data = Object.fromEntries(
    Object.entries(changes).filter(([key, value]) => value !== current[key]),
  );
  if (Object.keys(data).length === 0) {
    return withUsage(list, current);
  }
  if (data.archived && usedBy(list, current) > 0) {
    throw inUse(list, current.name, usedBy(list, current));
  }

  const duplicate = await findDuplicate(list, data.name, data.code, id);
  if (duplicate) {
    throw duplicate;
  }
  if (data.code) {
    await checkCodeLength(list, current.code, data.code);
  }

  let action = 'update';
  if (data.archived !== undefined) {
    action = data.archived ? 'archive' : 'restore';
  }
  const before = Object.fromEntries(Object.keys(data).map((key) => [key, current[key]]));

  try {
    return await prisma.$transaction(async (tx) => {
      if (data.archived) {
        // The "unused" rule is part of the update itself, so an item or building added a
        // moment ago still blocks the archive.
        const { count } = await tx[list].updateMany({
          where: { id, ...usage[list].unused },
          data,
        });
        if (count === 0) {
          const again = await tx[list].findUnique({ where: { id }, select });
          throw inUse(list, again.name, usedBy(list, again));
        }
      } else {
        await tx[list].update({ where: { id }, data });
      }
      await logChange(tx, {
        actorId,
        entity: entities[list],
        entityId: id,
        action,
        before,
        after: data,
      });
      return withUsage(list, await tx[list].findUnique({ where: { id }, select }));
    });
  } catch (err) {
    // Someone saved the same name or code at the same moment: give the pop-up message.
    if (err.code === 'P2002') {
      throw (await findDuplicate(list, data.name, data.code, id)) ?? err;
    }
    throw err;
  }
}
