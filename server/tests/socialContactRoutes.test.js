import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import createApp from '../src/app.js';
import User from '../src/models/User.js';
import SocialContactSettings from '../src/models/SocialContactSettings.js';

const secret = 'social-contact-test-secret-that-is-long-enough';
const app = createApp({
  NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: secret,
});

function tokenFor(role) {
  const id = new mongoose.Types.ObjectId();
  vi.spyOn(User, 'findById').mockResolvedValue({ _id: id, role, status: 'active' });
  return jwt.sign({ sub: id.toString() }, secret);
}

afterEach(() => vi.restoreAllMocks());

describe('social contact settings API', () => {
  it('exposes configured contacts without authentication', async () => {
    vi.spyOn(SocialContactSettings, 'findById').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ whatsappNumber: '919876543210', telegramChannelUrl: 'https://t.me/channelname' }),
    });

    const response = await request(app).get('/api/social-contacts');

    expect(response.status).toBe(200);
    expect(response.body.data.socialContacts).toEqual({
      whatsappNumber: '919876543210',
      telegramChannelUrl: 'https://t.me/channelname',
    });
  });

  it('requires superadmin access to update contacts', async () => {
    const response = await request(app)
      .put('/api/social-contacts')
      .send({ whatsappNumber: '+919876543210', telegramChannelUrl: 'https://t.me/channelname' });

    expect(response.status).toBe(401);
  });

  it('rejects regular admins from updating contacts', async () => {
    const token = tokenFor('admin');
    const response = await request(app)
      .put('/api/social-contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({ whatsappNumber: '+919876543210', telegramChannelUrl: 'https://t.me/channelname' });

    expect(response.status).toBe(403);
  });

  it('saves normalized WhatsApp numbers for superadmins', async () => {
    const token = tokenFor('superadmin');
    vi.spyOn(SocialContactSettings, 'findByIdAndUpdate').mockResolvedValue({
      whatsappNumber: '919876543210',
      telegramChannelUrl: 'https://t.me/channelname',
    });

    const response = await request(app)
      .put('/api/social-contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({ whatsappNumber: '+91 98765-43210', telegramChannelUrl: 'https://t.me/channelname' });

    expect(response.status).toBe(200);
    expect(SocialContactSettings.findByIdAndUpdate).toHaveBeenCalledWith('primary', {
      whatsappNumber: '919876543210',
      telegramChannelUrl: 'https://t.me/channelname',
    }, expect.any(Object));
    expect(response.body.data.socialContacts.whatsappNumber).toBe('919876543210');
  });

  it('rejects Telegram links outside the official Telegram domains', async () => {
    const token = tokenFor('superadmin');
    const response = await request(app)
      .put('/api/social-contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({ whatsappNumber: '', telegramChannelUrl: 'https://example.com/channel' });

    expect(response.status).toBe(400);
  });
});