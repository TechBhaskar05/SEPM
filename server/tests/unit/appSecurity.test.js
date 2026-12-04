import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app.js';

const ID = '22222222-2222-2222-2222-222222222222';
const CATEGORY_ID = '33333333-3333-3333-3333-333333333333';

const PROTECTED_REQUESTS = [
  ['get', '/api/auth/me'],
  ['get', '/api/transactions'],
  ['post', '/api/transactions'],
  ['post', '/api/transactions/suggest-category'],
  ['get', `/api/transactions/${ID}`],
  ['patch', `/api/transactions/${ID}`],
  ['delete', `/api/transactions/${ID}`],
  ['get', '/api/budgets'],
  ['post', '/api/budgets'],
  ['get', `/api/budgets/${ID}`],
  ['patch', `/api/budgets/${ID}`],
  ['delete', `/api/budgets/${ID}`],
  ['get', '/api/categories'],
  ['get', '/api/dashboard'],
  ['get', '/api/savings-goals'],
  ['post', '/api/savings-goals'],
  ['get', `/api/savings-goals/${ID}`],
  ['patch', `/api/savings-goals/${ID}`],
  ['delete', `/api/savings-goals/${ID}`],
  ['get', '/api/subscriptions'],
  ['post', '/api/subscriptions'],
  ['get', `/api/subscriptions/${ID}`],
  ['patch', `/api/subscriptions/${ID}`],
  ['delete', `/api/subscriptions/${ID}`],
  ['get', '/api/rule-engine/rules'],
  ['post', '/api/rule-engine/rules'],
  ['patch', '/api/rule-engine/rules/reorder'],
  ['get', `/api/rule-engine/rules/${ID}`],
  ['patch', `/api/rule-engine/rules/${ID}`],
  ['delete', `/api/rule-engine/rules/${ID}`],
  ['get', '/api/reports'],
  ['get', `/api/reports/forecast?categoryId=${CATEGORY_ID}`],
];

describe('application security middleware', () => {
  it('sets Helmet security headers and hides Express', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toContain(
      "default-src 'self'",
    );
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it.each(PROTECTED_REQUESTS)(
    'requires a session for %s %s',
    async (method, path) => {
      const res = await request(app)[method](path);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    },
  );

  it('keeps login public and validates its body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns unknown routes in the standard error shape', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
