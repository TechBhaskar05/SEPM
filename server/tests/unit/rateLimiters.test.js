import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import {
  aiLimiter,
  authLimiter,
  writeLimiter,
} from '../../src/middleware/rateLimiters.js';

function appWith(limiter, handler = (_req, res) => res.json({ ok: true })) {
  const app = express();
  app.use(limiter);
  app.all('/', handler);
  return app;
}

describe('writeLimiter', () => {
  it('allows 100 writes per window and rejects the 101st', async () => {
    const app = appWith(writeLimiter);

    for (let i = 0; i < 100; i += 1) {
      const res = await request(app).post('/');
      expect(res.status).toBe(200);
    }

    const limited = await request(app).post('/');

    expect(limited.status).toBe(429);
    expect(limited.body.error).toEqual({
      code: 'RATE_LIMITED',
      message: expect.stringContaining('Too many write requests'),
    });
  });

  it('does not count reads against the write limit', async () => {
    const app = appWith(writeLimiter);

    for (let i = 0; i < 150; i += 1) {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
    }
  });
});

describe('authLimiter', () => {
  it('allows 20 attempts per window and rejects the 21st', async () => {
    const app = appWith(authLimiter);

    for (let i = 0; i < 20; i += 1) {
      const res = await request(app).post('/');
      expect(res.status).toBe(200);
    }

    const limited = await request(app).post('/');

    expect(limited.status).toBe(429);
    expect(limited.body.error).toEqual({
      code: 'RATE_LIMITED',
      message: expect.stringContaining('Too many authentication attempts'),
    });
  });
});

describe('aiLimiter', () => {
  function aiApp() {
    const app = express();
    app.use((req, _res, next) => {
      req.user = { id: req.get('x-user-id') };
      next();
    });
    app.use(aiLimiter);
    app.get('/', (_req, res) => res.json({ ok: true }));
    return app;
  }

  it('is keyed per user, not per IP', async () => {
    const app = aiApp();

    for (let i = 0; i < 30; i += 1) {
      const res = await request(app).get('/').set('x-user-id', 'user-a');
      expect(res.status).toBe(200);
    }

    const limited = await request(app).get('/').set('x-user-id', 'user-a');
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');

    const otherUser = await request(app).get('/').set('x-user-id', 'user-b');
    expect(otherUser.status).toBe(200);
  });
});
