// PATCH /api/admin/campuses/:id (MF-30, Settings › Locations): rename, short code, archive
// (only when all its buildings are archived) and restore, each with one AuditLog row.
// Admins only. The database is mocked, so these tests run anywhere, including CI.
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
  const campus = list();
  const category = list();
  const brand = list();
  const colour = list();
  const auditLog = { create: vi.fn() };
  return {
    prisma: {
      user: { findUnique: vi.fn() },
      setting: { findUnique: vi.fn() },
      campus,
      category,
      brand,
      colour,
      auditLog,
      // The service's transaction callback gets the same mocks as tx.
      $transaction: vi.fn((callback) => callback({ campus, auditLog })),
    },
  };
});

const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { startSession } = await import('../src/services/sessionService.js');

const ORIGIN = 'http://localhost:5173';

// MP-00001: no short codes in it, so any campus code fits.
const DEFAULT_SCHEME = {
  segments: [{ type: 'text', value: 'MP' }, { type: 'number' }],
  separator: '-',
  numberLength: 5,
};

// METROPOLIA-KAR-CHR-ISK-000001: 10 + campus + 3 + 3 + 6 + 4 separators = 26 + campus.
// With a 4-letter campus code that is 30; a 5-letter one would make 31.
const LONG_SCHEME = {
  segments: [
    { type: 'text', value: 'METROPOLIA' },
    { type: 'campus' },
    { type: 'category' },
    { type: 'brand' },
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

// In-memory campuses behind the mocks, with the number of buildings that are not archived.
function fakeCampuses(rows) {
  const byId = new Map(rows.map((row) => [row.id, { ...row }]));
  const view = ({ buildings, ...row }) => ({ ...row, _count: { buildings } });
  const model = prisma.campus;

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
  model.findMany.mockImplementation(() =>
    Promise.resolve([...byId.values()].map((entry) => ({ code: entry.code }))),
  );
  model.update.mockImplementation(({ where, data }) => {
    Object.assign(byId.get(where.id), data);
    return Promise.resolve();
  });
  model.updateMany.mockImplementation(({ where, data }) => {
    const row = byId.get(where.id);
    if (row.buildings > 0) {
      return Promise.resolve({ count: 0 });
    }
    Object.assign(row, data);
    return Promise.resolve({ count: 1 });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  fakeCampuses([
    { id: 1, name: 'Karaportti', code: 'KAR', archived: false, buildings: 2 },
    { id: 2, name: 'Myllypuro', code: 'MYL', archived: false, buildings: 0 },
    { id: 3, name: 'Arabia', code: 'ARB', archived: true, buildings: 0 },
  ]);
  // The other lists' short codes, for the 30-character check of the code format.
  prisma.category.findMany.mockResolvedValue([{ code: 'CHR' }]);
  prisma.brand.findMany.mockResolvedValue([{ code: 'ISK' }]);
  prisma.colour.findMany.mockResolvedValue([{ code: 'GRY' }]);
  prisma.setting.findUnique.mockResolvedValue({ codeScheme: DEFAULT_SCHEME });
});

describe('PATCH /api/admin/campuses/:id', () => {
  it('needs a session (401)', async () => {
    const res = await request(createApp())
      .patch('/api/admin/campuses/2')
      .set('Origin', ORIGIN)
      .send({ name: 'Myllypuro campus' });
    expect(res.status).toBe(401);
    expect(prisma.campus.update).not.toHaveBeenCalled();
  });

  it('is for admins only (403 for a moderator)', async () => {
    const res = await patch('campuses/2', { name: 'Myllypuro campus' }, 'MODERATOR');
    expect(res.status).toBe(403);
    expect(prisma.campus.update).not.toHaveBeenCalled();
  });

  it('renames and changes the short code, with one AuditLog row', async () => {
    const res = await patch('campuses/2', { name: 'Myllypuro campus', code: 'myp' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 2,
      name: 'Myllypuro campus',
      code: 'MYP',
      archived: false,
      buildingCount: 0,
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 1,
        entity: 'Campus',
        entityId: 2,
        action: 'update',
        before: { name: 'Myllypuro', code: 'MYL' },
        after: { name: 'Myllypuro campus', code: 'MYP' },
      },
    });
  });

  it('renames a campus that has buildings', async () => {
    const res = await patch('campuses/1', { name: 'Karaportti 2' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Karaportti 2', buildingCount: 2 });
  });

  it('writes nothing when nothing changes', async () => {
    const res = await patch('campuses/2', { name: 'Myllypuro', code: 'MYL' });
    expect(res.status).toBe(200);
    expect(prisma.campus.update).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('refuses a name another campus has (DUPLICATE_NAME)', async () => {
    const res = await patch('campuses/2', { name: 'karaportti' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE_NAME',
      message: 'Karaportti already exists',
    });
    expect(prisma.campus.update).not.toHaveBeenCalled();
  });

  it('refuses a short code another campus has (DUPLICATE_CODE)', async () => {
    const res = await patch('campuses/2', { code: 'KAR' });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'DUPLICATE_CODE',
      message: 'KAR is already used by Karaportti',
    });
  });

  it('archives a campus whose buildings are all archived', async () => {
    const res = await patch('campuses/2', { archived: true });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(true);
    expect(prisma.campus.updateMany).toHaveBeenCalledWith({
      where: { id: 2, buildings: { none: { archived: false } } },
      data: { archived: true },
    });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      entity: 'Campus',
      action: 'archive',
      before: { archived: false },
      after: { archived: true },
    });
  });

  it('refuses to archive a campus with buildings (ENTRY_IN_USE)', async () => {
    const res = await patch('campuses/1', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'ENTRY_IN_USE',
      message: "Karaportti has 2 buildings, so it can't be archived. Archive its buildings first.",
    });
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('uses the singular for one building', async () => {
    fakeCampuses([{ id: 1, name: 'Karaportti', code: 'KAR', archived: false, buildings: 1 }]);
    const res = await patch('campuses/1', { archived: true });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe(
      "Karaportti has 1 building, so it can't be archived. Archive its buildings first.",
    );
  });

  it('restores an archived campus', async () => {
    const res = await patch('campuses/3', { archived: false });
    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(false);
    expect(prisma.auditLog.create.mock.calls[0][0].data.action).toBe('restore');
  });

  it('ignores autoApprove (nothing else sent → 400)', async () => {
    const res = await patch('campuses/2', { autoApprove: true });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Send at least one change');
  });

  it('needs archived on its own', async () => {
    const res = await patch('campuses/2', { archived: true, name: 'Old Myllypuro' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses a longer short code that could make new codes over 30 characters', async () => {
    prisma.setting.findUnique.mockResolvedValue({ codeScheme: LONG_SCHEME });
    const res = await patch('campuses/1', { code: 'KARAP' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'CODE_TOO_LONG',
      message:
        'With KARAP, new asset codes could be longer than 30 characters. Use a shorter short code.',
    });
    expect(prisma.campus.update).not.toHaveBeenCalled();
  });

  it('accepts a longer short code while new codes stay within 30 characters', async () => {
    prisma.setting.findUnique.mockResolvedValue({ codeScheme: LONG_SCHEME });
    const res = await patch('campuses/1', { code: 'KARA' });
    expect(res.status).toBe(200);
    expect(res.body.code).toBe('KARA');
  });

  it('gives 404 for an unknown campus', async () => {
    const res = await patch('campuses/99', { name: 'Leiritie' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
