// PATCH /api/admin/buildings/:id · /rooms/:id (MF-30, Settings › Locations): rename, archive
// (building: only when all its rooms are archived; room: only when no item has it as home or
// current room and no open loan goes to it; else 409 LOCATION_IN_USE) and restore (not under an
// archived parent), each with one AuditLog row.
// Admins only. The database is mocked, so these tests run anywhere, including CI.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => {
  const model = () => ({
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  });
  const building = model();
  const room = model();
  const item = { count: vi.fn() };
  const loan = { count: vi.fn() };
  const auditLog = { create: vi.fn() };
  return {
    prisma: {
      user: { findUnique: vi.fn() },
      building,
      room,
      item,
      loan,
      auditLog,
      // The service's transaction callback gets the same mocks as tx.
      $transaction: vi.fn((callback) => callback({ building, room, item, loan, auditLog })),
    },
  };
});

const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { startSession } = await import('../src/services/sessionService.js');

const ORIGIN = 'http://localhost:5173';

function sessionCookie(userId) {
  const res = {
    cookie(name, value) {
      this.value = `${name}=${value}`;
    },
  };
  startSession(res, userId);
  return res.value;
}

function loginAs(role) {
  prisma.user.findUnique.mockResolvedValueOnce({
    id: 1,
    email: 'sebastian.lindsten@metropolia.fi',
    name: 'Sebastian Lindsten',
    role,
    active: true,
  });
  return sessionCookie(1);
}

function patch(path, body, role = 'ADMIN') {
  return request(createApp())
    .patch(`/api/admin/${path}`)
    .set('Origin', ORIGIN)
    .set('Cookie', loginAs(role))
    .send(body);
}

// The name lookup of the duplicate check: same parent, same name ignoring case, not itself.
function sameName(rows, parentKey, where) {
  const name = where.name.equals.toLowerCase();
  return rows.find(
    (row) =>
      row[parentKey] === where[parentKey] &&
      row.name.toLowerCase() === name &&
      row.id !== where.id?.not,
  );
}

// In-memory buildings: `rooms` is the number of rooms that are not archived.
function fakeBuildings(rows) {
  const byId = new Map(rows.map((row) => [row.id, { ...row }]));
  const view = ({ rooms, ...row }) => ({ ...row, _count: { rooms } });

  prisma.building.findUnique.mockImplementation(({ where }) => {
    const row = byId.get(where.id);
    return Promise.resolve(row ? view(row) : null);
  });
  prisma.building.findFirst.mockImplementation(({ where }) => {
    const row = sameName([...byId.values()], 'campusId', where);
    return Promise.resolve(row ? { id: row.id, name: row.name, campusId: row.campusId } : null);
  });
  prisma.building.update.mockImplementation(({ where, data }) => {
    Object.assign(byId.get(where.id), data);
    return Promise.resolve();
  });
  prisma.building.updateMany.mockImplementation(({ where, data }) => {
    const row = byId.get(where.id);
    if (row.rooms > 0) {
      return Promise.resolve({ count: 0 });
    }
    Object.assign(row, data);
    return Promise.resolve({ count: 1 });
  });
}

// In-memory rooms: `items` is the number of items with the room as home or current room,
// `loans` the number of open loans that go to it.
function fakeRooms(rows) {
  const byId = new Map(rows.map((row) => [row.id, { ...row }]));
  prisma.room.findUnique.mockImplementation(({ where }) => {
    const row = byId.get(where.id);
    return Promise.resolve(row ? { ...row } : null);
  });
  prisma.room.findFirst.mockImplementation(({ where }) => {
    const row = sameName([...byId.values()], 'buildingId', where);
    return Promise.resolve(row ? { id: row.id, name: row.name, buildingId: row.buildingId } : null);
  });
  prisma.room.update.mockImplementation(({ where, data }) => {
    Object.assign(byId.get(where.id), data);
    return Promise.resolve();
  });
  prisma.room.updateMany.mockImplementation(({ where, data }) => {
    const row = byId.get(where.id);
    if (row.items > 0) {
      return Promise.resolve({ count: 0 });
    }
    Object.assign(row, data);
    return Promise.resolve({ count: 1 });
  });
  prisma.item.count.mockImplementation(({ where }) =>
    Promise.resolve(byId.get(where.OR[0].homeRoomId)?.items ?? 0),
  );
  prisma.loan.count.mockImplementation(({ where }) =>
    Promise.resolve(where.status === 'OPEN' ? (byId.get(where.toRoomId)?.loans ?? 0) : 0),
  );
}

const KARAPORTTI = { name: 'Karaportti', archived: false };
const OLD_CAMPUS = { name: 'Arabia', archived: true };
const BUILDING_D = { name: 'D', archived: false };
const OLD_BUILDING = { name: 'X', archived: true };

beforeEach(() => {
  vi.clearAllMocks();
  fakeBuildings([
    { id: 1, name: 'D', campusId: 1, archived: false, campus: KARAPORTTI, rooms: 4 },
    { id: 2, name: 'E', campusId: 1, archived: false, campus: KARAPORTTI, rooms: 0 },
    { id: 3, name: 'F', campusId: 1, archived: true, campus: KARAPORTTI, rooms: 0 },
    { id: 4, name: 'A', campusId: 2, archived: true, campus: OLD_CAMPUS, rooms: 0 },
  ]);
  fakeRooms([
    { id: 1, name: 'D569', buildingId: 1, archived: false, building: BUILDING_D, items: 12 },
    { id: 2, name: 'D751', buildingId: 1, archived: false, building: BUILDING_D, items: 1 },
    { id: 3, name: 'D575', buildingId: 1, archived: false, building: BUILDING_D, items: 0 },
    { id: 4, name: 'D512', buildingId: 1, archived: true, building: BUILDING_D, items: 0 },
    { id: 5, name: 'X101', buildingId: 9, archived: true, building: OLD_BUILDING, items: 0 },
    // A waiting request to D580: no item is in the room yet, but approving would move it there.
    {
      id: 6,
      name: 'D580',
      buildingId: 1,
      archived: false,
      building: BUILDING_D,
      items: 0,
      loans: 1,
    },
  ]);
});

describe('PATCH /api/admin/buildings/:id', () => {
  it('needs a session (401)', async () => {
    const res = await request(createApp())
      .patch('/api/admin/buildings/2')
      .set('Origin', ORIGIN)
      .send({ name: 'E2' });
    expect(res.status).toBe(401);
  });

  it('is for admins only (403 for a moderator)', async () => {
    const res = await patch('buildings/2', { name: 'E2' }, 'MODERATOR');
    expect(res.status).toBe(403);
    expect(prisma.building.update).not.toHaveBeenCalled();
  });

  it('renames a building, with one AuditLog row', async () => {
    const res = await patch('buildings/1', { name: 'D-wing' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 1, name: 'D-wing', campusId: 1, archived: false, roomCount: 4 });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 1,
        entity: 'Building',
        entityId: 1,
        action: 'update',
        before: { name: 'D' },
        after: { name: 'D-wing' },
      },
    });
  });

  it('writes nothing when nothing changes', async () => {
    const res = await patch('buildings/1', { name: 'D' });
    expect(res.status).toBe(200);
    expect(prisma.building.update).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('refuses a name another building in the campus has (DUPLICATE_NAME)', async () => {
    const res = await patch('buildings/2', { name: 'd' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE_NAME',
      message: 'D already exists in Karaportti',
    });
    expect(prisma.building.update).not.toHaveBeenCalled();
  });

  it('archives a building whose rooms are all archived', async () => {
    const res = await patch('buildings/2', { archived: true });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(true);
    expect(prisma.building.updateMany).toHaveBeenCalledWith({
      where: { id: 2, rooms: { none: { archived: false } } },
      data: { archived: true },
    });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      entity: 'Building',
      action: 'archive',
      before: { archived: false },
      after: { archived: true },
    });
  });

  it('refuses to archive a building with rooms (LOCATION_IN_USE)', async () => {
    const res = await patch('buildings/1', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'LOCATION_IN_USE',
      message: 'Building D still has 4 rooms. Archive its rooms first.',
    });
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('restores an archived building', async () => {
    const res = await patch('buildings/3', { archived: false });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(false);
    expect(prisma.auditLog.create.mock.calls[0][0].data.action).toBe('restore');
  });

  it('refuses to restore a building of an archived campus (PARENT_ARCHIVED)', async () => {
    const res = await patch('buildings/4', { archived: false });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'PARENT_ARCHIVED',
      message: 'Arabia is archived. Restore it first.',
    });
    expect(prisma.building.update).not.toHaveBeenCalled();
  });

  it('needs archived on its own', async () => {
    const res = await patch('buildings/2', { archived: true, name: 'Old E' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses an empty name', async () => {
    const res = await patch('buildings/2', { name: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('gives 404 for an unknown building', async () => {
    const res = await patch('buildings/99', { name: 'G' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('PATCH /api/admin/rooms/:id', () => {
  it('is for admins only (403 for a moderator)', async () => {
    const res = await patch('rooms/3', { name: 'D576' }, 'MODERATOR');
    expect(res.status).toBe(403);
    expect(prisma.room.update).not.toHaveBeenCalled();
  });

  it('renames a room that items use, never sending the qrToken', async () => {
    const res = await patch('rooms/1', { name: 'D569b' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 1,
      name: 'D569b',
      buildingId: 1,
      archived: false,
      itemCount: 12,
    });
    expect(res.body).not.toHaveProperty('qrToken');
    expect(prisma.room.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { name: 'D569b' } });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      entity: 'Room',
      entityId: 1,
      action: 'update',
      before: { name: 'D569' },
      after: { name: 'D569b' },
    });
  });

  it('refuses a name another room in the building has (DUPLICATE_NAME)', async () => {
    const res = await patch('rooms/3', { name: 'd751' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE_NAME',
      message: 'D751 already exists in building D',
    });
  });

  it('lets a room change only the case of its own name', async () => {
    const res = await patch('rooms/3', { name: 'd575' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('d575');
  });

  it('archives a room no item uses', async () => {
    const res = await patch('rooms/3', { archived: true });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(true);
    expect(prisma.room.updateMany).toHaveBeenCalledWith({
      where: { id: 3, homeItems: { none: {} }, currentItems: { none: {} } },
      data: { archived: true },
    });
    expect(prisma.auditLog.create.mock.calls[0][0].data.action).toBe('archive');
  });

  it('refuses to archive a room that items use (LOCATION_IN_USE)', async () => {
    const res = await patch('rooms/1', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'LOCATION_IN_USE',
      message: 'D569 is still used by 12 items.',
    });
    expect(prisma.room.updateMany).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('uses the singular for one item', async () => {
    const res = await patch('rooms/2', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('D751 is still used by 1 item.');
  });

  it('refuses to archive the target room of an open loan (LOCATION_IN_USE)', async () => {
    const res = await patch('rooms/6', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'LOCATION_IN_USE',
      message: 'D580 is still the room of 1 open loan.',
    });
    expect(prisma.loan.count).toHaveBeenCalledWith({ where: { toRoomId: 6, status: 'OPEN' } });
    expect(prisma.room.updateMany).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('restores an archived room', async () => {
    const res = await patch('rooms/4', { archived: false });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(false);
    expect(prisma.auditLog.create.mock.calls[0][0].data.action).toBe('restore');
  });

  it('refuses to restore a room of an archived building (PARENT_ARCHIVED)', async () => {
    const res = await patch('rooms/5', { archived: false });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'PARENT_ARCHIVED',
      message: 'Building X is archived. Restore it first.',
    });
  });

  it('gives 404 for an unknown room', async () => {
    const res = await patch('rooms/99', { name: 'D999' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
