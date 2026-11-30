// GET /api/admin/locations (MF-30, A1 Locations tab): campuses → buildings → rooms, archived
// ones included, with itemCount and openLoanCount per room and lastChanged. Admins only.
// The database is mocked.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    campus: { findMany: vi.fn() },
    item: { groupBy: vi.fn() },
    loan: { groupBy: vi.fn() },
    auditLog: { findFirst: vi.fn() },
  },
}));

const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { startSession } = await import('../src/services/sessionService.js');

const ORIGIN = 'http://localhost:5173';
const SEBASTIAN = { id: 1, name: 'Sebastian Lindsten' };

function sessionCookie(userId) {
  const res = {
    cookie(name, value) {
      this.value = `${name}=${value}`;
    },
  };
  startSession(res, userId);
  return res.value;
}

function get(role = 'ADMIN') {
  prisma.user.findUnique.mockResolvedValueOnce({
    id: 1,
    email: 'sebastian.lindsten@metropolia.fi',
    name: 'Sebastian Lindsten',
    role,
    active: true,
  });
  return request(createApp())
    .get('/api/admin/locations')
    .set('Origin', ORIGIN)
    .set('Cookie', sessionCookie(1));
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.campus.findMany.mockResolvedValue([
    {
      id: 1,
      name: 'Karaportti',
      code: 'KAR',
      archived: false,
      buildings: [
        {
          id: 1,
          name: 'D',
          archived: false,
          rooms: [
            { id: 1, name: 'D569', archived: false },
            { id: 2, name: 'D751', archived: false },
            { id: 3, name: 'D512', archived: true },
          ],
        },
      ],
    },
  ]);
  prisma.item.groupBy.mockResolvedValue([
    { homeRoomId: 1, currentRoomId: 1, _count: { _all: 10 } }, // 10 items at home in D569
    { homeRoomId: 1, currentRoomId: 2, _count: { _all: 2 } }, // 2 items of D569 now in D751
  ]);
  // One open loan (a waiting request) goes to D751.
  prisma.loan.groupBy.mockResolvedValue([{ toRoomId: 2, _count: { _all: 1 } }]);
  prisma.auditLog.findFirst.mockResolvedValue({
    createdAt: new Date('2026-11-05T10:00:00Z'),
    actorId: 1,
  });
  // The second user lookup is the "Last changed by" name.
  prisma.user.findUnique.mockResolvedValue(SEBASTIAN);
});

describe('GET /api/admin/locations', () => {
  it('is for admins only (403 for a moderator)', async () => {
    const res = await get('MODERATOR');
    expect(res.status).toBe(403);
    expect(prisma.campus.findMany).not.toHaveBeenCalled();
  });

  it('gives the tree with archived entries, itemCount per room and lastChanged', async () => {
    const res = await get();

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      campuses: [
        {
          id: 1,
          name: 'Karaportti',
          code: 'KAR',
          archived: false,
          buildings: [
            {
              id: 1,
              name: 'D',
              archived: false,
              rooms: [
                { id: 1, name: 'D569', archived: false, itemCount: 12, openLoanCount: 0 },
                { id: 2, name: 'D751', archived: false, itemCount: 2, openLoanCount: 1 },
                { id: 3, name: 'D512', archived: true, itemCount: 0, openLoanCount: 0 },
              ],
            },
          ],
        },
      ],
      lastChanged: { at: '2026-11-05T10:00:00.000Z', by: SEBASTIAN },
    });
    expect(prisma.loan.groupBy.mock.calls[0][0].where).toEqual({ status: 'OPEN' });
    expect(prisma.auditLog.findFirst.mock.calls[0][0].where).toEqual({
      entity: { in: ['Campus', 'Building', 'Room'] },
    });
  });

  it('never selects or sends the qrToken', async () => {
    const res = await get();
    expect(JSON.stringify(res.body)).not.toContain('qrToken');
    expect(JSON.stringify(prisma.campus.findMany.mock.calls[0][0])).not.toContain('qrToken');
  });

  it('gives lastChanged null before the first change', async () => {
    prisma.auditLog.findFirst.mockResolvedValue(null);
    const res = await get();
    expect(res.body.lastChanged).toBeNull();
  });
});
