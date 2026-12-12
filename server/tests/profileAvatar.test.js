import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import mongoose from 'mongoose';
import createApp from '../src/app.js';
import User from '../src/models/User.js';

const secret = 'profile-avatar-test-secret-long-enough-to-sign';
const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173', JWT_SECRET: secret });
const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZcAAAAASUVORK5CYII=';

afterEach(() => vi.restoreAllMocks());

describe('profile avatar', () => {
  it('lets an authenticated user save a valid photo and returns it in the profile', async () => {
    const id = new mongoose.Types.ObjectId();
    const user = {
      _id: id,
      username: 'kapiluser',
      email: 'user@example.com',
      mobile: '9876543210',
      role: 'user',
      status: 'active',
      pointsBalance: 0,
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(User, 'findById').mockResolvedValue(user);
    const token = jwt.sign({ sub: id.toString() }, secret);

    const response = await request(app)
      .patch('/api/auth/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .send({ avatar: validPng });

    expect(response.status).toBe(200);
    expect(user.avatar).toBe(validPng);
    expect(user.save).toHaveBeenCalledOnce();
    expect(response.body.data.user.avatar).toBe(validPng);
  });

  it('rejects non-raster images and unauthenticated uploads', async () => {
    const id = new mongoose.Types.ObjectId();
    vi.spyOn(User, 'findById').mockResolvedValue({ _id: id, role: 'user', status: 'active' });
    const token = jwt.sign({ sub: id.toString() }, secret);

    const invalid = await request(app)
      .patch('/api/auth/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .send({ avatar: 'data:image/svg+xml;base64,PHN2Zy8+' });
    expect(invalid.status).toBe(400);

    const unauthenticated = await request(app)
      .patch('/api/auth/me/avatar')
      .send({ avatar: validPng });
    expect(unauthenticated.status).toBe(401);
  });
});