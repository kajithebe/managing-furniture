// GET /api/admin/lists (MF-25): the Settings → Categories tab with categories, brands and
// colours, archived entries included, each with "Items using it". Admins only.
// The database is mocked, so these tests run anywhere, including CI.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    category: { findMany: vi.fn() },
    brand: { findMany: vi.fn() },
    colour: { findMany: vi.fn() },
    auditLog: { findFirst: vi.fn() },
  },
}));

const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { startSession } = await import('../src/services/sessionService.js');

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

// The first findUnique is requireAuth loading the logged-in user.
function loginAs(role) {
  prisma.user.findUnique.mockResolvedValueOnce({
    ...SEBASTIAN,
    email: 'sebastian.lindsten@metropolia.fi',
    role,
    active: true,
  });
  return sessionCookie(SEBASTIAN.id);
}

function getLists(cookie) {
  const req = request(createApp()).get('/api/admin/lists');
  return cookie ? req.set('Cookie', cookie) : req;
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.category.findMany.mockResolvedValue([
    {
      id: 1,
      name: 'Chair',
      code: 'CHR',
      autoApprove: true,
      archived: false,
      _count: { items: 214 },
    },
    {
      id: 5,
      name: 'Cabinet',
      code: 'CAB',
      autoApprove: false,
      archived: false,
      _count: { items: 0 },
    },
    { id: 7, name: 'Bench', code: 'BNC', autoApprove: false, archived: true, _count: { items: 0 } },
  ]);
  prisma.brand.findMany.mockResolvedValue([
    { id: 1, name: 'Isku', code: 'ISK', archived: false, _count: { items: 214 } },
  ]);
  prisma.colour.findMany.mockResolvedValue([
    { id: 2, name: 'Grey', code: 'GRY', archived: false, _count: { items: 98 } },
  ]);
  prisma.auditLog.findFirst.mockResolvedValue(null);
});

describe('GET /api/admin/lists', () => {
  it('needs a session (401)', async () => {
    const res = await getLists();
    expect(res.status).toBe(401);
  });

  it('is for admins only (403 for a moderator)', async () => {
    const res = await getLists(loginAs('MODERATOR'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(prisma.category.findMany).not.toHaveBeenCalled();
  });

  it('returns the three lists with itemCount, archived entries included', async () => {
    const res = await getLists(loginAs('ADMIN'));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      categories: [
        { id: 1, name: 'Chair', code: 'CHR', autoApprove: true, archived: false, itemCount: 214 },
        { id: 5, name: 'Cabinet', code: 'CAB', autoApprove: false, archived: false, itemCount: 0 },
        { id: 7, name: 'Bench', code: 'BNC', autoApprove: false, archived: true, itemCount: 0 },
      ],
      brands: [{ id: 1, name: 'Isku', code: 'ISK', archived: false, itemCount: 214 }],
      colours: [{ id: 2, name: 'Grey', code: 'GRY', archived: false, itemCount: 98 }],
      lastChanged: null,
    });
    // No archived filter; categories in creation order, brands and colours by name.
    const categoryQuery = prisma.category.findMany.mock.calls[0][0];
    expect(categoryQuery.where).toBeUndefined();
    expect(categoryQuery.orderBy).toEqual({ id: 'asc' });
    expect(prisma.brand.findMany.mock.calls[0][0].orderBy).toEqual({ name: 'asc' });
    expect(prisma.colour.findMany.mock.calls[0][0].orderBy).toEqual({ name: 'asc' });
  });

  it('returns the newest change to any of the three lists', async () => {
    prisma.auditLog.findFirst.mockResolvedValue({
      createdAt: new Date('2026-11-05T10:00:00Z'),
      actorId: 1,
    });
    const cookie = loginAs('ADMIN');
    // The second findUnique reads the name of the admin who made the change.
    prisma.user.findUnique.mockResolvedValueOnce(SEBASTIAN);

    const res = await getLists(cookie);

    expect(res.body.lastChanged).toEqual({ at: '2026-11-05T10:00:00.000Z', by: SEBASTIAN });
    expect(prisma.auditLog.findFirst.mock.calls[0][0].where).toEqual({
      entity: { in: ['Category', 'Brand', 'Colour'] },
    });
  });
});
