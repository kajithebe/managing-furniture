// PATCH /api/admin/categories/:id · /brands/:id · /colours/:id (MF-25): rename, short code,
// auto-approve, archive (only when unused) and restore, each with one AuditLog row. Admins only.
// The database is mocked, so these tests run anywhere, including CI.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => {
  const list = () => ({
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  });
  const category = list();
  const brand = list();
  const colour = list();
  const campus = list();
  const auditLog = { create: vi.fn() };
  return {
    prisma: {
      user: { findUnique: vi.fn() },
      setting: { findUnique: vi.fn() },
      category,
      brand,
      colour,
      campus,
      auditLog,
      // The service's transaction callback gets the same mocks as tx.
      $transaction: vi.fn((callback) => callback({ category, brand, colour, campus, auditLog })),
    },
  };
});

const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { startSession } = await import('../src/services/sessionService.js');

const ORIGIN = 'http://localhost:5173';

// MP-00001: no short codes in it, so any short code fits.
const DEFAULT_SCHEME = {
  segments: [{ type: 'text', value: 'MP' }, { type: 'number' }],
  separator: '-',
  numberLength: 5,
};

// METROPOLIA-CHR-ISK-GRY-000001: 10 + category + 3 + 3 + 6 + 4 separators = 26 + category.
// With 3-letter category codes that is 29; a 5-letter category code would make 31.
const LONG_SCHEME = {
  segments: [
    { type: 'text', value: 'METROPOLIA' },
    { type: 'category' },
    { type: 'brand' },
    { type: 'colour' },
    { type: 'number' },
  ],
  separator: '-',
  numberLength: 6,
};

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

// A small in-memory list behind the mocks: rows by id, with the number of items using each.
function fakeList(model, rows) {
  const byId = new Map(rows.map((row) => [row.id, { ...row }]));
  const view = ({ items, ...row }) => ({ ...row, _count: { items } });

  model.findUnique.mockImplementation(({ where }) => {
    const row = where.id
      ? byId.get(where.id)
      : [...byId.values()].find((entry) => entry.code === where.code);
    return Promise.resolve(row ? view(row) : null);
  });
  model.findFirst.mockImplementation(({ where }) => {
    const name = where.name.equals.toLowerCase();
    const row = [...byId.values()].find(
      (entry) => entry.name.toLowerCase() === name && entry.id !== where.id?.not,
    );
    return Promise.resolve(row ? view(row) : null);
  });
  // The short codes of the list, for the 30-character check of the code format.
  model.findMany.mockImplementation(() =>
    Promise.resolve([...byId.values()].map((entry) => ({ code: entry.code }))),
  );
  model.update.mockImplementation(({ where, data }) => {
    Object.assign(byId.get(where.id), data);
    return Promise.resolve();
  });
  model.updateMany.mockImplementation(({ where, data }) => {
    const row = byId.get(where.id);
    if (row.items > 0) {
      return Promise.resolve({ count: 0 });
    }
    Object.assign(row, data);
    return Promise.resolve({ count: 1 });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  fakeList(prisma.category, [
    { id: 1, name: 'Chair', code: 'CHR', autoApprove: true, archived: false, items: 214 },
    { id: 2, name: 'Stool', code: 'STL', autoApprove: true, archived: false, items: 82 },
    { id: 5, name: 'Cabinet', code: 'CAB', autoApprove: false, archived: false, items: 0 },
    { id: 7, name: 'Bench', code: 'BNC', autoApprove: false, archived: true, items: 0 },
  ]);
  fakeList(prisma.brand, [{ id: 1, name: 'Isku', code: 'ISK', archived: false, items: 214 }]);
  fakeList(prisma.colour, [{ id: 2, name: 'Grey', code: 'GRY', archived: false, items: 0 }]);
  fakeList(prisma.campus, []);
  prisma.setting.findUnique.mockResolvedValue({ codeScheme: DEFAULT_SCHEME });
});

describe('PATCH /api/admin/categories/:id', () => {
  it('is for admins only (403 for a moderator)', async () => {
    const res = await patch('categories/5', { name: 'Cupboard' }, 'MODERATOR');
    expect(res.status).toBe(403);
    expect(prisma.category.update).not.toHaveBeenCalled();
  });

  it('renames and changes the short code, with one AuditLog row', async () => {
    const res = await patch('categories/5', { name: 'Cupboard', code: 'cpb' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 5,
      name: 'Cupboard',
      code: 'CPB',
      autoApprove: false,
      archived: false,
      itemCount: 0,
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 1,
        entity: 'Category',
        entityId: 5,
        action: 'update',
        before: { name: 'Cabinet', code: 'CAB' },
        after: { name: 'Cupboard', code: 'CPB' },
      },
    });
  });

  it('switches auto-approve, also for a category that is in use', async () => {
    const res = await patch('categories/1', { autoApprove: false });
    expect(res.status).toBe(200);
    expect(res.body.autoApprove).toBe(false);
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      action: 'update',
      before: { autoApprove: true },
      after: { autoApprove: false },
    });
  });

  it('writes nothing when nothing changes', async () => {
    const res = await patch('categories/5', { name: 'Cabinet', code: 'CAB' });
    expect(res.status).toBe(200);
    expect(prisma.category.update).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('lets an entry change only the case of its own name', async () => {
    const res = await patch('categories/5', { name: 'CABINET' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('CABINET');
  });

  it('refuses a name another category has (DUPLICATE_NAME)', async () => {
    const res = await patch('categories/5', { name: 'stool' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE_NAME',
      message: 'Stool already exists',
    });
    expect(prisma.category.update).not.toHaveBeenCalled();
  });

  it('refuses a short code another category has (DUPLICATE_CODE)', async () => {
    const res = await patch('categories/5', { code: 'STL' });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'DUPLICATE_CODE',
      message: 'STL is already used by Stool',
    });
  });

  it('archives an unused category', async () => {
    const res = await patch('categories/5', { archived: true });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(true);
    expect(prisma.category.updateMany).toHaveBeenCalledWith({
      where: { id: 5, items: { none: {} } },
      data: { archived: true },
    });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      action: 'archive',
      before: { archived: false },
      after: { archived: true },
    });
  });

  it('refuses to archive a category that items use (ENTRY_IN_USE)', async () => {
    const res = await patch('categories/1', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'ENTRY_IN_USE',
      message: "Chair is used by 214 items, so it can't be archived",
    });
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('restores an archived category', async () => {
    const res = await patch('categories/7', { archived: false });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(false);
    expect(prisma.auditLog.create.mock.calls[0][0].data.action).toBe('restore');
  });

  it('needs archived on its own', async () => {
    const res = await patch('categories/5', { archived: true, name: 'Old cabinet' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses an invalid short code', async () => {
    const res = await patch('categories/5', { code: 'C' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses a longer short code that could make new codes over 30 characters', async () => {
    prisma.setting.findUnique.mockResolvedValue({ codeScheme: LONG_SCHEME });
    const res = await patch('categories/5', { code: 'CABIN' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'CODE_TOO_LONG',
      message:
        'With CABIN, new asset codes could be longer than 30 characters. Use a shorter short code.',
    });
    expect(prisma.category.update).not.toHaveBeenCalled();
  });

  it('accepts a longer short code while new codes stay within 30 characters', async () => {
    prisma.setting.findUnique.mockResolvedValue({ codeScheme: LONG_SCHEME });
    const res = await patch('categories/5', { code: 'CABI' });
    expect(res.status).toBe(200);
    expect(res.body.code).toBe('CABI');
  });

  it('never checks the length when a short code gets shorter', async () => {
    prisma.setting.findUnique.mockResolvedValue({ codeScheme: LONG_SCHEME });
    const res = await patch('categories/5', { code: 'CB' });
    expect(res.status).toBe(200);
    expect(prisma.setting.findUnique).not.toHaveBeenCalled();
  });

  it('gives 404 for an unknown category', async () => {
    const res = await patch('categories/99', { name: 'Desk' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('PATCH /api/admin/brands/:id and /colours/:id', () => {
  it('renames a brand', async () => {
    const res = await patch('brands/1', { name: 'Isku Oy' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 1,
      name: 'Isku Oy',
      code: 'ISK',
      archived: false,
      itemCount: 214,
    });
    expect(prisma.auditLog.create.mock.calls[0][0].data.entity).toBe('Brand');
  });

  it('ignores autoApprove for a brand (nothing else sent → 400)', async () => {
    const res = await patch('brands/1', { autoApprove: true });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Send at least one change');
  });

  it('refuses to archive a brand in use, with the singular for one item', async () => {
    fakeList(prisma.brand, [{ id: 1, name: 'Isku', code: 'ISK', archived: false, items: 1 }]);
    const res = await patch('brands/1', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe("Isku is used by 1 item, so it can't be archived");
  });

  it('archives an unused colour', async () => {
    const res = await patch('colours/2', { archived: true });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(true);
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      entity: 'Colour',
      action: 'archive',
    });
  });
});
