import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import mongoose from 'mongoose';
import createApp from '../src/app.js';
import NoticeBoardSettings, { DEFAULT_NOTICE_BOARD } from '../src/models/NoticeBoardSettings.js';
import User from '../src/models/User.js';

const secret = 'notice-board-test-secret-that-is-long-enough-to-sign';
const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173', JWT_SECRET: secret });

function tokenFor(role) {
  const id = new mongoose.Types.ObjectId();
  vi.spyOn(User, 'findById').mockResolvedValue({ _id: id, role, status: 'active' });
  return jwt.sign({ sub: id.toString() }, secret);
}

afterEach(() => vi.restoreAllMocks());

describe('Notice Board settings', () => {
  it('returns the default board content publicly when no settings are saved', async () => {
    vi.spyOn(NoticeBoardSettings, 'findById').mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });

    const response = await request(app).get('/api/notice-board');

    expect(response.status).toBe(200);
    expect(response.body.data.noticeBoard).toMatchObject(DEFAULT_NOTICE_BOARD);
  });

  it('allows admins to edit content and phone number without exposing a delete action', async () => {
    const token = tokenFor('admin');
    const savedSettings = {
      content: 'Updated notice\nSecond line',
      footerText: 'Footer copy',
      phoneNumber: '919876543210',
    };
    const update = vi.spyOn(NoticeBoardSettings, 'findByIdAndUpdate').mockResolvedValue(savedSettings);

    const response = await request(app)
      .put('/api/notice-board')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...savedSettings, phoneNumber: '+91 98765 43210' });

    expect(response.status).toBe(200);
    expect(response.body.data.noticeBoard).toMatchObject(savedSettings);
    expect(update).toHaveBeenCalledWith(
      'primary',
      { ...savedSettings },
      expect.objectContaining({ upsert: true }),
    );
  });

  it('denies non-admin updates and rejects invalid phone numbers', async () => {
    const userToken = tokenFor('user');
    const body = { ...DEFAULT_NOTICE_BOARD };
    const denied = await request(app)
      .put('/api/notice-board')
      .set('Authorization', `Bearer ${userToken}`)
      .send(body);
    expect(denied.status).toBe(403);

    const adminToken = tokenFor('admin');
    const invalid = await request(app)
      .put('/api/notice-board')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...body, phoneNumber: '123' });
    expect(invalid.status).toBe(400);
  });
});