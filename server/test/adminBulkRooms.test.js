// POST /api/admin/rooms/bulk (MF-30, A1 "Bulk add rooms"): many rooms in one building at once.
// Duplicates in the list are added once, names that already exist are skipped (with `archived`
// for an archived room, so the page can say "restore it instead"), every room gets
// its own qrToken and AuditLog row. Admins only. The database is mocked.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => {
  const building = { findUnique: vi.fn() };
  const room = { findMany: vi.fn(), create: vi.fn() };
  const auditLog = { create: vi.fn() };
  return {
    prisma: {
      user: { findUnique: vi.fn() },
      building,
      room,
      auditLog,
      $transaction: vi.fn((callback) => callback({ building, room, auditLog })),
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

function post(body, role = 'ADMIN') {
  return request(createApp())
    .post('/api/admin/rooms/bulk')
    .set('Origin', ORIGIN)
    .set('Cookie', loginAs(role))
    .send(body);
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.building.findUnique.mockImplementation(({ where }) =>
    Promise.resolve(
      { 1: { name: 'D', archived: false }, 2: { name: 'X', archived: true } }[where.id] ?? null,
    ),
  );
  // Building D already has D569 and the archived D512.
  prisma.room.findMany.mockResolvedValue([
    { name: 'D569', archived: false },
    { name: 'D512', archived: true },
  ]);
  let nextId = 10;
  prisma.room.create.mockImplementation(({ data }) =>
    Promise.resolve({ id: nextId++, name: data.name, buildingId: data.buildingId }),
  );
});

describe('POST /api/admin/rooms/bulk', () => {
  it('needs a session (401)', async () => {
    const res = await request(createApp())
      .post('/api/admin/rooms/bulk')
      .set('Origin', ORIGIN)
      .send({ buildingId: 1, names: ['D501'] });
    expect(res.status).toBe(401);
  });

  it('is for admins only (403 for a moderator)', async () => {
    const res = await post({ buildingId: 1, names: ['D501'] }, 'MODERATOR');
    expect(res.status).toBe(403);
    expect(prisma.room.create).not.toHaveBeenCalled();
  });

  it('adds every room with its own qrToken and AuditLog row', async () => {
    const res = await post({ buildingId: 1, names: ['D501', ' D502 ', 'D503'] });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      created: [
        { id: 10, name: 'D501', buildingId: 1 },
        { id: 11, name: 'D502', buildingId: 1 },
        { id: 12, name: 'D503', buildingId: 1 },
      ],
      skipped: [],
    });
    const tokens = prisma.room.create.mock.calls.map(([{ data }]) => data.qrToken);
    expect(new Set(tokens).size).toBe(3);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{16}$/);
      expect(token).not.toMatch(/D50/);
    }
    expect(prisma.auditLog.create).toHaveBeenCalledTimes(3);
    expect(prisma.auditLog.create.mock.calls[0][0].data).toEqual({
      actorId: 1,
      entity: 'Room',
      entityId: 10,
      action: 'create',
      after: { id: 10, name: 'D501', buildingId: 1 },
    });
  });

  it('skips names that already exist (archived rooms too), ignoring case', async () => {
    const res = await post({ buildingId: 1, names: ['d569', 'D570', 'd512'] });
    expect(res.status).toBe(201);
    expect(res.body.created.map((room) => room.name)).toEqual(['D570']);
    expect(res.body.skipped).toEqual([
      { name: 'D569', archived: false },
      { name: 'D512', archived: true },
    ]);
  });

  it('adds a name that appears twice in the list once', async () => {
    const res = await post({ buildingId: 1, names: ['D601', 'd601', 'D602'] });
    expect(res.body.created.map((room) => room.name)).toEqual(['D601', 'D602']);
    expect(prisma.room.create).toHaveBeenCalledTimes(2);
  });

  it('never sends the qrToken back', async () => {
    const res = await post({ buildingId: 1, names: ['D701'] });
    expect(JSON.stringify(res.body)).not.toContain('qrToken');
  });

  it('refuses an archived or unknown building (INVALID_PARENT)', async () => {
    for (const buildingId of [2, 99]) {
      const res = await post({ buildingId, names: ['X1'] });
      expect(res.status).toBe(400);
      expect(res.body.error).toEqual({ code: 'INVALID_PARENT', message: 'Building not found.' });
    }
    expect(prisma.room.create).not.toHaveBeenCalled();
  });

  it('needs 1–200 names, none empty', async () => {
    const tooMany = Array.from({ length: 201 }, (_, i) => `R${i}`);
    for (const names of [[], tooMany, ['D501', '  ']]) {
      const res = await post({ buildingId: 1, names });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect(prisma.room.create).not.toHaveBeenCalled();
  });

  it('gives DUPLICATE_NAME when a room is added by someone else at the same moment', async () => {
    prisma.room.create.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002' }));
    const res = await post({ buildingId: 1, names: ['D801'] });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_NAME');
  });
});
