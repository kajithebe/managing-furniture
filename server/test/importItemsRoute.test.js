// POST /api/items/import (MF-26): "Check file" (dryRun: true) gives the report without saving
// anything; "Import" (dryRun: false) creates the ready rows in one transaction and skips the
// rows with errors. Moderators and admins only.
// The database is mocked, so these tests run anywhere, including CI.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => {
  const setting = { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() };
  return {
    prisma: {
      user: { findUnique: vi.fn() },
      setting,
      category: { findMany: vi.fn() },
      brand: { findMany: vi.fn() },
      colour: { findMany: vi.fn() },
      campus: { findMany: vi.fn() },
      item: { createManyAndReturn: vi.fn(), findFirst: vi.fn() },
      itemEvent: { createMany: vi.fn() },
      $transaction: vi.fn(),
    },
  };
});

const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { startSession } = await import('../src/services/sessionService.js');
const { IMPORT_COLUMNS } = await import('../src/services/importRules.js');

const ORIGIN = 'http://localhost:5173';

// MP-00001 (the default format) and a long one: METROPOLIA-KAR-CHR-ISK-GRY-000124 is 33.
const DEFAULT_SCHEME = {
  segments: [{ type: 'text', value: 'MP' }, { type: 'number' }],
  separator: '-',
  numberLength: 5,
};
const LONG_SCHEME = {
  segments: [
    { type: 'text', value: 'METROPOLIA' },
    { type: 'campus' },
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
    id: 4,
    email: 'mikko.laine@metropolia.fi',
    name: 'Mikko Laine',
    role,
    active: true,
  });
  return sessionCookie(4);
}

// A CSV file with the template header; columns not given stay empty.
function csv(...rows) {
  const lines = rows.map((values) => IMPORT_COLUMNS.map((column) => values[column] ?? ''));
  return [IMPORT_COLUMNS, ...lines].map((cells) => cells.join(';')).join('\r\n');
}

const HOME = { Campus: 'Karaportti', Building: 'D', 'Home room': 'D569' };

function postImport(body, role = 'MODERATOR') {
  return request(createApp())
    .post('/api/items/import')
    .set('Origin', ORIGIN)
    .set('Cookie', loginAs(role))
    .send(body);
}

beforeEach(() => {
  vi.clearAllMocks();
  // GET /lookups lists (the mocks ignore where / select, so the rooms are given nested).
  prisma.category.findMany.mockResolvedValue([
    { id: 1, name: 'Chair', code: 'CHR', autoApprove: true },
    { id: 3, name: 'Table', code: 'TBL', autoApprove: false },
  ]);
  prisma.brand.findMany.mockResolvedValue([{ id: 1, name: 'Isku', code: 'ISK' }]);
  prisma.colour.findMany.mockResolvedValue([{ id: 2, name: 'Grey', code: 'GRY' }]);
  prisma.campus.findMany.mockResolvedValue([
    {
      id: 1,
      name: 'Karaportti',
      code: 'KAR',
      buildings: [{ id: 4, name: 'D', rooms: [{ id: 10, name: 'D569' }] }],
    },
  ]);
  prisma.setting.findUniqueOrThrow.mockResolvedValue({ maxLoanHours: 4 });
  prisma.setting.findUnique.mockResolvedValue({ nextNumber: 124, codeScheme: DEFAULT_SCHEME });
  // Import: the transaction gets the same mocks as tx; nextNumber was 124 before the update.
  prisma.$transaction.mockImplementation((callback) => callback(prisma));
  prisma.setting.update.mockImplementation(({ data }) =>
    Promise.resolve({
      nextNumber: 124 + data.nextNumber.increment,
      codeScheme: DEFAULT_SCHEME,
    }),
  );
  prisma.item.findFirst.mockResolvedValue(null);
  prisma.item.createManyAndReturn.mockImplementation(({ data }) =>
    Promise.resolve(data.map((item, i) => ({ id: 500 + i, ...item }))),
  );
});

describe('POST /api/items/import (check)', () => {
  it('needs a session (401)', async () => {
    const res = await request(createApp())
      .post('/api/items/import')
      .set('Origin', ORIGIN)
      .send({ csv: csv({ Category: 'Chair', ...HOME }), dryRun: true });
    expect(res.status).toBe(401);
  });

  it('is for moderators and admins (403 for a student)', async () => {
    const res = await postImport(
      { csv: csv({ Category: 'Chair', ...HOME }), dryRun: true },
      'USER',
    );
    expect(res.status).toBe(403);
  });

  it('gives the report and saves nothing', async () => {
    const res = await postImport({
      csv: csv(
        { Category: 'Chair', ...HOME, Quantity: '12' },
        { Category: 'Desk', ...HOME },
        { Category: 'Table', ...HOME },
      ),
      dryRun: true,
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      rows: 3,
      validRows: 2,
      items: 13,
      errors: [{ row: 3, messages: ['Category "Desk" not found'] }],
      created: [],
    });
    expect(prisma.setting.update).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.item.createManyAndReturn).not.toHaveBeenCalled();
  });

  it('works for admins too', async () => {
    const res = await postImport(
      { csv: csv({ Category: 'Chair', ...HOME }), dryRun: true },
      'ADMIN',
    );
    expect(res.status).toBe(200);
  });

  it('turns a row whose code would be over 30 characters into a row error', async () => {
    prisma.setting.findUnique.mockResolvedValue({ nextNumber: 124, codeScheme: LONG_SCHEME });
    const res = await postImport({
      csv: csv(
        { Category: 'Chair', ...HOME, Brand: 'Isku', Colour: 'Grey' },
        { Category: 'Chair', ...HOME },
      ),
      dryRun: true,
    });

    expect(res.body).toMatchObject({ rows: 2, validRows: 1, items: 1 });
    expect(res.body.errors).toEqual([
      {
        row: 2,
        messages: [
          'Asset code METROPOLIA-KAR-CHR-ISK-GRY-000124 would be longer than 30 characters',
        ],
      },
    ]);
  });

  it('refuses a file with a wrong header (IMPORT_HEADER)', async () => {
    const res = await postImport({ csv: 'Name;Price\nChair;10\n', dryRun: true });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('IMPORT_HEADER');
  });

  it('refuses more than 2000 items in one import (IMPORT_TOO_MANY_ITEMS)', async () => {
    const rows = Array.from({ length: 11 }, () => ({
      Category: 'Chair',
      ...HOME,
      Quantity: '200',
    }));
    const res = await postImport({ csv: csv(...rows), dryRun: true });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'IMPORT_TOO_MANY_ITEMS',
      message: 'One import can add at most 2000 items. Split the file.',
    });
  });

  it('needs the csv text (VALIDATION_ERROR)', async () => {
    const res = await postImport({ dryRun: true });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/items/import (import)', () => {
  it('creates the ready rows in one transaction and skips the rows with errors', async () => {
    const res = await postImport({
      csv: csv(
        { Category: 'Chair', ...HOME, Quantity: '2' },
        { Category: 'Desk', ...HOME },
        { Category: 'Table', Name: 'Meeting table', Brand: 'Isku', ...HOME, Status: 'Broken' },
      ),
      dryRun: false,
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      rows: 3,
      validRows: 2,
      items: 3,
      errors: [{ row: 3, messages: ['Category "Desk" not found'] }],
      created: ['MP-00124', 'MP-00125', 'MP-00126'],
    });

    // One reservation for all rows, one insert, one batch of events.
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.setting.update).toHaveBeenCalledTimes(1);
    expect(prisma.item.createManyAndReturn).toHaveBeenCalledTimes(1);
    const { data } = prisma.item.createManyAndReturn.mock.calls[0][0];
    expect(data).toEqual([
      {
        categoryId: 1,
        name: 'Chair', // the category name, like Add item
        hasWheels: false,
        wheelCount: null,
        homeRoomId: 10,
        currentRoomId: 10, // the home room, like Add item
        condition: 'GOOD',
        code: 'MP-00124',
        createdById: 4,
      },
      expect.objectContaining({ code: 'MP-00125', categoryId: 1 }),
      {
        categoryId: 3,
        name: 'Meeting table',
        brandId: 1,
        hasWheels: false,
        wheelCount: null,
        homeRoomId: 10,
        currentRoomId: 10,
        condition: 'BROKEN',
        code: 'MP-00126',
        createdById: 4,
      },
    ]);
    expect(prisma.itemEvent.createMany).toHaveBeenCalledWith({
      data: [500, 501, 502].map((itemId) => ({
        itemId,
        type: 'CREATED',
        userId: 4,
        toRoomId: 10,
        note: 'Imported from CSV',
      })),
    });
  });

  it('creates nothing when no row is ready', async () => {
    const res = await postImport({ csv: csv({ Category: 'Desk', ...HOME }), dryRun: false });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ validRows: 0, items: 0, created: [] });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('creates nothing when a code already exists (CODE_TAKEN, all or none)', async () => {
    prisma.item.findFirst.mockResolvedValue({ code: 'MP-00124' });
    const res = await postImport({ csv: csv({ Category: 'Chair', ...HOME }), dryRun: false });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CODE_TAKEN');
    expect(prisma.item.createManyAndReturn).not.toHaveBeenCalled();
  });

  it('needs dryRun, so a file is never imported by mistake (VALIDATION_ERROR)', async () => {
    const res = await postImport({ csv: csv({ Category: 'Chair', ...HOME }) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('GET /api/items/import/template', () => {
  it('downloads the template as a CSV file', async () => {
    const res = await request(createApp())
      .get('/api/items/import/template')
      .set('Cookie', loginAs('MODERATOR'));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="?item-import-template\.csv"?$/,
    );
    expect(res.text).toBe(`\uFEFF${IMPORT_COLUMNS.join(';')}\r\n`);
  });

  it('is for moderators and admins (403 for a student)', async () => {
    const res = await request(createApp())
      .get('/api/items/import/template')
      .set('Cookie', loginAs('USER'));
    expect(res.status).toBe(403);
  });
});
