// GET / PUT /api/admin/settings (MF-25): Settings → Loan rules. Admins only; every change
// writes one AuditLog row. The database is mocked, so these tests run anywhere, including CI.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => {
  const user = { findUnique: vi.fn() };
  const setting = { findUniqueOrThrow: vi.fn(), update: vi.fn() };
  const auditLog = { create: vi.fn(), findFirst: vi.fn() };
  return {
    prisma: {
      user,
      setting,
      auditLog,
      // The service's transaction callback gets the same mocks as tx.
      $transaction: vi.fn((callback) => callback({ user, setting, auditLog })),
    },
  };
});

const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { startSession } = await import('../src/services/sessionService.js');

const ORIGIN = 'http://localhost:5173';
const SEBASTIAN = { id: 1, name: 'Sebastian Lindsten' };
const DEFAULTS = {
  maxLoanHours: 4,
  reminderMinutes: 30,
  repeatOverdueEmail: true,
  ccModeratorsOnOverdue: false,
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

function putRules(cookie, body) {
  return request(createApp())
    .put('/api/admin/settings')
    .set('Origin', ORIGIN)
    .set('Cookie', cookie)
    .send(body);
}

let stored;

beforeEach(() => {
  vi.clearAllMocks();
  stored = { ...DEFAULTS };
  prisma.setting.findUniqueOrThrow.mockImplementation(() => Promise.resolve({ ...stored }));
  prisma.setting.update.mockImplementation(({ data }) => {
    stored = { ...stored, ...data };
    return Promise.resolve({ ...stored });
  });
  prisma.auditLog.findFirst.mockResolvedValue(null);
});

describe('GET /api/admin/settings', () => {
  it('needs a session (401)', async () => {
    const res = await request(createApp()).get('/api/admin/settings');
    expect(res.status).toBe(401);
  });

  it('is for admins only (403 for a moderator)', async () => {
    const res = await request(createApp())
      .get('/api/admin/settings')
      .set('Cookie', loginAs('MODERATOR'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns the loan rules, without lastChanged before the first save', async () => {
    const res = await request(createApp())
      .get('/api/admin/settings')
      .set('Cookie', loginAs('ADMIN'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...DEFAULTS, lastChanged: null });
  });

  it('returns who changed the loan rules last', async () => {
    prisma.auditLog.findFirst.mockResolvedValue({
      createdAt: new Date('2026-11-05T10:00:00Z'),
      actorId: 1,
    });
    const cookie = loginAs('ADMIN');
    // The second findUnique reads the name of the admin who changed the rules.
    prisma.user.findUnique.mockResolvedValueOnce(SEBASTIAN);
    const res = await request(createApp()).get('/api/admin/settings').set('Cookie', cookie);
    expect(res.body.lastChanged).toEqual({ at: '2026-11-05T10:00:00.000Z', by: SEBASTIAN });
    expect(prisma.auditLog.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { entity: 'Setting', action: 'loan_rules_change' } }),
    );
  });
});

describe('PUT /api/admin/settings', () => {
  it('is for admins only (403 for a moderator)', async () => {
    const res = await putRules(loginAs('MODERATOR'), { ...DEFAULTS, maxLoanHours: 2 });
    expect(res.status).toBe(403);
    expect(prisma.setting.update).not.toHaveBeenCalled();
  });

  it('saves the rules and writes one AuditLog row with before and after', async () => {
    const changed = { ...DEFAULTS, maxLoanHours: 2, ccModeratorsOnOverdue: true };
    const res = await putRules(loginAs('ADMIN'), changed);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject(changed);
    expect(prisma.setting.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1 }, data: changed }),
    );
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 1,
        entity: 'Setting',
        entityId: 1,
        action: 'loan_rules_change',
        before: DEFAULTS,
        after: changed,
      },
    });
  });

  it('writes nothing when no value changed', async () => {
    const res = await putRules(loginAs('ADMIN'), DEFAULTS);
    expect(res.status).toBe(200);
    expect(prisma.setting.update).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('refuses a value the dropdown does not offer (5 hours)', async () => {
    const res = await putRules(loginAs('ADMIN'), { ...DEFAULTS, maxLoanHours: 5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe('maxLoanHours: must be one of 1, 2, 3, 4, 6, 8, 24');
    expect(prisma.setting.update).not.toHaveBeenCalled();
  });

  it('refuses a missing field', async () => {
    const { reminderMinutes, ...rest } = DEFAULTS;
    expect(reminderMinutes).toBe(30);
    const res = await putRules(loginAs('ADMIN'), rest);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('drops unknown fields, so other settings cannot be changed here', async () => {
    await putRules(loginAs('ADMIN'), { ...DEFAULTS, maxLoanHours: 8, nextNumber: 1 });
    expect(prisma.setting.update.mock.calls[0][0].data).toEqual({ ...DEFAULTS, maxLoanHours: 8 });
  });
});
