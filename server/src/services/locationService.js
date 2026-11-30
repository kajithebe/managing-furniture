// "+ Add new" for buildings and rooms (campuses use listService, because they have a short code),
// and Settings › Locations (MF-30): rename, archive and restore.
// A building name is unique within its campus, a room name within its building,
// ignoring upper and lower case. New entries can only be added under non-archived parents.
import { randomBytes } from 'node:crypto';
import { prisma } from '../db.js';
import { AppError } from '../middleware/error.js';
import { lastChange, logChange } from './auditService.js';

// 02 › Security: room QR tokens are random (16 characters), never the room name.
function newQrToken() {
  return randomBytes(12).toString('base64url');
}

// Returns the parent's name for the messages below.
async function checkParent(model, id, label) {
  const parent = await model.findUnique({ where: { id }, select: { archived: true, name: true } });
  if (!parent || parent.archived) {
    throw new AppError(400, 'INVALID_PARENT', `${label} not found.`);
  }
  return parent;
}

// P5: a building with this name in the campus. Returns the error, or null.
// `exceptId`: the building being renamed, so it never blocks itself ("d" → "D").
async function findDuplicateBuilding(campusId, name, campusName, exceptId) {
  const existing = await prisma.building.findFirst({
    where: {
      campusId,
      name: { equals: name, mode: 'insensitive' },
      ...(exceptId && { id: { not: exceptId } }),
    },
    select: { id: true, name: true, campusId: true },
  });
  return existing
    ? new AppError(409, 'DUPLICATE_NAME', `${existing.name} already exists in ${campusName}`, {
        existing,
      })
    : null;
}

// P6: "D575 already exists in building D", with the room for the "Use D575" button.
// `exceptId`: the room being renamed, so it never blocks itself.
async function findDuplicateRoom(buildingId, name, buildingName, exceptId) {
  const existing = await prisma.room.findFirst({
    where: {
      buildingId,
      name: { equals: name, mode: 'insensitive' },
      ...(exceptId && { id: { not: exceptId } }),
    },
    select: { id: true, name: true, buildingId: true },
  });
  return existing
    ? new AppError(
        409,
        'DUPLICATE_NAME',
        `${existing.name} already exists in building ${buildingName}`,
        { existing },
      )
    : null;
}

// `actorId` is the logged-in moderator or admin.
export async function createBuilding({ campusId, name }, actorId) {
  const campus = await checkParent(prisma.campus, campusId, 'Campus');

  const duplicate = await findDuplicateBuilding(campusId, name, campus.name);
  if (duplicate) {
    throw duplicate;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const building = await tx.building.create({
        data: { campusId, name },
        select: { id: true, name: true, campusId: true },
      });
      await logChange(tx, {
        actorId,
        entity: 'Building',
        entityId: building.id,
        action: 'create',
        after: building,
      });
      return building;
    });
  } catch (err) {
    // Saved by someone else at the same moment: look again for the right message.
    if (err.code === 'P2002') {
      throw (await findDuplicateBuilding(campusId, name, campus.name)) ?? err;
    }
    throw err;
  }
}

export async function createRoom({ buildingId, name }, actorId) {
  const building = await checkParent(prisma.building, buildingId, 'Building');

  const duplicate = await findDuplicateRoom(buildingId, name, building.name);
  if (duplicate) {
    throw duplicate;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      // qrToken is not returned or logged: door labels (MF-09) read it from the database.
      const room = await tx.room.create({
        data: { buildingId, name, qrToken: newQrToken() },
        select: { id: true, name: true, buildingId: true },
      });
      await logChange(tx, {
        actorId,
        entity: 'Room',
        entityId: room.id,
        action: 'create',
        after: room,
      });
      return room;
    });
  } catch (err) {
    if (err.code === 'P2002') {
      throw (await findDuplicateRoom(buildingId, name, building.name)) ?? err;
    }
    throw err;
  }
}

// ---------- Settings › Locations (A1, MF-30, admin only) ----------
// Archive rules (MF-30, agreed with Kaji 30 Nov 2026, to be confirmed at the daily): a building
// only when all its rooms are archived; a room only when no item has it as home room or current
// room AND it is not the target room of an open loan (a waiting item still has its old current
// room, and approving it later would move it into the archived room). Refused → 409
// LOCATION_IN_USE. Archived rooms keep their qrToken, so old door labels still work and they can
// still be printed (02 › Labels). Restore any time, but not under an archived parent (409
// PARENT_ARCHIVED): restore the campus or building first.

const activeRooms = { rooms: { where: { archived: false } } };

const buildingSelect = {
  id: true,
  name: true,
  campusId: true,
  archived: true,
  campus: { select: { name: true, archived: true } },
  _count: { select: activeRooms },
};

const roomSelect = {
  id: true,
  name: true,
  buildingId: true,
  archived: true,
  building: { select: { name: true, archived: true } },
};

// The row as the Locations tab shows it. Never the qrToken (02 › Security).
function buildingRow(building) {
  return {
    id: building.id,
    name: building.name,
    campusId: building.campusId,
    archived: building.archived,
    roomCount: building._count.rooms,
  };
}

async function roomRow(room, db = prisma) {
  return {
    id: room.id,
    name: room.name,
    buildingId: room.buildingId,
    archived: room.archived,
    itemCount: await roomItemCount(room.id, db),
  };
}

// Items that have the room as home room or current room (one item counts once).
function roomItemCount(roomId, db = prisma) {
  return db.item.count({ where: { OR: [{ homeRoomId: roomId }, { currentRoomId: roomId }] } });
}

function plural(count, word) {
  return count === 1 ? `1 ${word}` : `${count} ${word}s`;
}

function locationInUse(message) {
  return new AppError(409, 'LOCATION_IN_USE', message);
}

// Open loans that go to the room (Loan.toRoomId), waiting items included.
function openLoanCount(roomId, db = prisma) {
  return db.loan.count({ where: { toRoomId: roomId, status: 'OPEN' } });
}

// "D569 is still used by 12 items." or "D569 is still the room of 1 open loan."
async function checkRoomUnused(room, db = prisma) {
  const items = await roomItemCount(room.id, db);
  if (items > 0) {
    throw locationInUse(`${room.name} is still used by ${plural(items, 'item')}.`);
  }
  const loans = await openLoanCount(room.id, db);
  if (loans > 0) {
    throw locationInUse(`${room.name} is still the room of ${plural(loans, 'open loan')}.`);
  }
}

function parentArchived(name) {
  return new AppError(409, 'PARENT_ARCHIVED', `${name} is archived. Restore it first.`);
}

// The archive / restore / update action for the AuditLog, and the old values of what changes.
function auditParts(current, data) {
  let action = 'update';
  if (data.archived !== undefined) {
    action = data.archived ? 'archive' : 'restore';
  }
  const before = Object.fromEntries(Object.keys(data).map((key) => [key, current[key]]));
  return { action, before };
}

// Only the values that really change.
function changedValues(current, changes) {
  return Object.fromEntries(
    Object.entries(changes).filter(([key, value]) => value !== current[key]),
  );
}

// PATCH /api/admin/buildings/:id → { id, name, campusId, archived, roomCount }
// `changes` is already validated: { name } or { archived } on its own. roomCount = rooms that
// are not archived. No change → nothing is written.
export async function updateBuilding(id, changes, actorId) {
  const current = await prisma.building.findUnique({ where: { id }, select: buildingSelect });
  if (!current) {
    throw new AppError(404, 'NOT_FOUND', 'Not found.');
  }

  const data = changedValues(current, changes);
  if (Object.keys(data).length === 0) {
    return buildingRow(current);
  }
  const inUse = () =>
    locationInUse(
      `Building ${current.name} still has ${plural(current._count.rooms, 'room')}. Archive its rooms first.`,
    );
  if (data.archived && current._count.rooms > 0) {
    throw inUse();
  }
  if (data.archived === false && current.campus.archived) {
    throw parentArchived(current.campus.name);
  }
  if (data.name) {
    const duplicate = await findDuplicateBuilding(
      current.campusId,
      data.name,
      current.campus.name,
      id,
    );
    if (duplicate) {
      throw duplicate;
    }
  }

  const { action, before } = auditParts(current, data);
  try {
    return await prisma.$transaction(async (tx) => {
      if (data.archived) {
        // The rule is part of the update, so a room added a moment ago still blocks it.
        const { count } = await tx.building.updateMany({
          where: { id, rooms: { none: { archived: false } } },
          data,
        });
        if (count === 0) {
          const again = await tx.building.findUnique({ where: { id }, select: buildingSelect });
          current._count = again._count;
          throw inUse();
        }
      } else {
        await tx.building.update({ where: { id }, data });
      }
      await logChange(tx, {
        actorId,
        entity: 'Building',
        entityId: id,
        action,
        before,
        after: data,
      });
      return buildingRow(await tx.building.findUnique({ where: { id }, select: buildingSelect }));
    });
  } catch (err) {
    if (err.code === 'P2002') {
      throw (
        (await findDuplicateBuilding(current.campusId, data.name, current.campus.name, id)) ?? err
      );
    }
    throw err;
  }
}

// PATCH /api/admin/rooms/:id → { id, name, buildingId, archived, itemCount }
// `changes` is already validated: { name } or { archived } on its own. A rename keeps the
// qrToken, so printed door labels stay valid. No change → nothing is written.
export async function updateRoom(id, changes, actorId) {
  const current = await prisma.room.findUnique({ where: { id }, select: roomSelect });
  if (!current) {
    throw new AppError(404, 'NOT_FOUND', 'Not found.');
  }

  const data = changedValues(current, changes);
  if (Object.keys(data).length === 0) {
    return roomRow(current);
  }
  if (data.archived) {
    await checkRoomUnused(current);
  }
  if (data.archived === false && current.building.archived) {
    throw parentArchived(`Building ${current.building.name}`);
  }
  if (data.name) {
    const duplicate = await findDuplicateRoom(
      current.buildingId,
      data.name,
      current.building.name,
      id,
    );
    if (duplicate) {
      throw duplicate;
    }
  }

  const { action, before } = auditParts(current, data);
  try {
    return await prisma.$transaction(async (tx) => {
      if (data.archived) {
        // Checked again inside the transaction; the item rule is also part of the update, so an
        // item added a moment ago still blocks it.
        await checkRoomUnused(current, tx);
        const { count } = await tx.room.updateMany({
          where: { id, homeItems: { none: {} }, currentItems: { none: {} } },
          data,
        });
        if (count === 0) {
          await checkRoomUnused(current, tx);
        }
      } else {
        await tx.room.update({ where: { id }, data });
      }
      await logChange(tx, { actorId, entity: 'Room', entityId: id, action, before, after: data });
      return roomRow(await tx.room.findUnique({ where: { id }, select: roomSelect }), tx);
    });
  } catch (err) {
    if (err.code === 'P2002') {
      throw (
        (await findDuplicateRoom(current.buildingId, data.name, current.building.name, id)) ?? err
      );
    }
    throw err;
  }
}

// POST /api/admin/rooms/bulk (A1 "Bulk add rooms"): `names` is already validated (1–200 names).
// - Names that appear twice in the list (ignoring case) are added once.
// - Names that already exist in the building, archived rooms included, are skipped, not an
//   error, so a list can be pasted again. `archived` tells the page to say "archived – restore
//   it instead" (MF-30, agreed with Kaji 30 Nov 2026).
// - Every new room gets its own random qrToken; one AuditLog row per room, as for "+ Add new".
// All rooms are saved in one transaction.
// → { created: [{ id, name, buildingId }], skipped: [{ name, archived }] }
export async function bulkAddRooms({ buildingId, names }, actorId) {
  await checkParent(prisma.building, buildingId, 'Building');

  const unique = [];
  const seen = new Set();
  for (const name of names) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(name);
    }
  }

  const existing = await prisma.room.findMany({
    where: { buildingId },
    select: { name: true, archived: true },
  });
  const existingByKey = new Map(existing.map((room) => [room.name.toLowerCase(), room]));
  const skipped = unique
    .filter((name) => existingByKey.has(name.toLowerCase()))
    .map((name) => existingByKey.get(name.toLowerCase()));
  const toCreate = unique.filter((name) => !existingByKey.has(name.toLowerCase()));

  try {
    const created = await prisma.$transaction(async (tx) => {
      const rooms = [];
      for (const name of toCreate) {
        // qrToken is not returned or logged: door labels (MF-09) read it from the database.
        const room = await tx.room.create({
          data: { buildingId, name, qrToken: newQrToken() },
          select: { id: true, name: true, buildingId: true },
        });
        await logChange(tx, {
          actorId,
          entity: 'Room',
          entityId: room.id,
          action: 'create',
          after: room,
        });
        rooms.push(room);
      }
      return rooms;
    });
    return { created, skipped };
  } catch (err) {
    // Someone added one of the rooms at the same moment: nothing was saved.
    if (err.code === 'P2002') {
      throw new AppError(
        409,
        'DUPLICATE_NAME',
        'One of these rooms was added at the same moment. Try again.',
      );
    }
    throw err;
  }
}

// GET /api/admin/locations (A1 Locations tab; MF-30, needs team agreement: not in 02 yet).
// All campuses → buildings → rooms, archived ones included (GET /lookups hides them), by name.
// Each room has itemCount: items with it as home or current room (one item counts once), and
// openLoanCount: open loans that go to it, so the tab can disable Archive (the same checks as
// the archive rule). lastChanged: the newest AuditLog change to a campus, building or room,
// also one made with "+ Add new" on the Add item form. Never the qrToken (02 › Security).
export async function getLocations() {
  const byName = { name: 'asc' };
  const [campuses, pairs, loansByRoom, lastChanged] = await Promise.all([
    prisma.campus.findMany({
      orderBy: byName,
      select: {
        id: true,
        name: true,
        code: true,
        archived: true,
        buildings: {
          orderBy: byName,
          select: {
            id: true,
            name: true,
            archived: true,
            rooms: { orderBy: byName, select: { id: true, name: true, archived: true } },
          },
        },
      },
    }),
    // One row per (home room, current room) pair with its number of items: one query for all
    // rooms. An item away from home counts for both rooms, an item at home counts once.
    prisma.item.groupBy({ by: ['homeRoomId', 'currentRoomId'], _count: { _all: true } }),
    prisma.loan.groupBy({ by: ['toRoomId'], where: { status: 'OPEN' }, _count: { _all: true } }),
    lastChange({ entity: { in: ['Campus', 'Building', 'Room'] } }),
  ]);

  const itemCounts = new Map();
  const add = (roomId, count) => itemCounts.set(roomId, (itemCounts.get(roomId) ?? 0) + count);
  for (const { homeRoomId, currentRoomId, _count } of pairs) {
    add(homeRoomId, _count._all);
    if (currentRoomId !== homeRoomId) {
      add(currentRoomId, _count._all);
    }
  }

  const loanCounts = new Map(loansByRoom.map((row) => [row.toRoomId, row._count._all]));

  return {
    campuses: campuses.map((campus) => ({
      ...campus,
      buildings: campus.buildings.map((building) => ({
        ...building,
        rooms: building.rooms.map((room) => ({
          ...room,
          itemCount: itemCounts.get(room.id) ?? 0,
          openLoanCount: loanCounts.get(room.id) ?? 0,
        })),
      })),
    })),
    lastChanged,
  };
}
