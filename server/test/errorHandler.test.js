// A broken address (a "%" that is not valid URL encoding) is the client's mistake:
// it must give 400 INVALID_URL, not 500. The database is not used.
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/db.js', () => ({ prisma: {} }));

const { createApp } = await import('../src/app.js');

describe('error handler', () => {
  const app = createApp({ clientDist: '/no-client-build' });

  it('gives 400 INVALID_URL for an item address that cannot be decoded', async () => {
    const res = await request(app).get('/api/items/%E0');
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'INVALID_URL', message: 'The address is not valid.' });
  });

  it('also on deeper paths with a parameter', async () => {
    const res = await request(app).get('/api/items/%E0/history');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_URL');
  });

  it('keeps a normal unknown API path as 404', async () => {
    const res = await request(app).get('/api/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
