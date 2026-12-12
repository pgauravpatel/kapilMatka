import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import mongoose from 'mongoose';
import createApp from '../src/app.js';
import FreeGameSection from '../src/models/FreeGameSection.js';
import User from '../src/models/User.js';

const secret = 'free-game-test-secret-that-is-long-enough-to-sign';
const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173', JWT_SECRET: secret });

function tokenFor(role) {
  const id = new mongoose.Types.ObjectId();
  vi.spyOn(User, 'findById').mockResolvedValue({ _id: id, role, status: 'active' });
  return jwt.sign({ sub: id.toString() }, secret);
}

afterEach(() => vi.restoreAllMocks());

describe('Free Open Close game sections', () => {
  it('returns sections publicly in display order', async () => {
    const sections = [{ title: 'Milan Morning', displayOrder: 0 }];
    vi.spyOn(FreeGameSection, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(sections) }),
    });

    const response = await request(app).get('/api/free-games');

    expect(response.status).toBe(200);
    expect(response.body.data.sections).toEqual(sections);
  });

  it('lets admins create, update, and delete sections', async () => {
    const token = tokenFor('admin');
    const body = {
      date: '2026-12-12',
      title: 'Milan Morning',
      notice: '',
      label: 'OPEN TO CLOSE',
      rows: [['0', '5'], ['03', '08', '53', '58'], ['488', '456']],
    };
    vi.spyOn(FreeGameSection, 'findOne').mockReturnValue({
      sort: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }) }),
    });
    const created = { _id: new mongoose.Types.ObjectId(), ...body, displayOrder: 0 };
    vi.spyOn(FreeGameSection, 'create').mockResolvedValue(created);

    const response = await request(app)
      .post('/api/free-games')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

    expect(response.status).toBe(201);
    expect(response.body.data.section).toMatchObject({ title: body.title, rows: body.rows, displayOrder: 0 });

    const updated = { ...created, title: 'Milan Day' };
    vi.spyOn(FreeGameSection, 'findByIdAndUpdate').mockReturnValue({
      lean: vi.fn().mockResolvedValue(updated),
    });
    const updateResponse = await request(app)
      .patch(`/api/free-games/${created._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...body, title: 'Milan Day' });
    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data.section.title).toBe('Milan Day');

    vi.spyOn(FreeGameSection, 'findByIdAndDelete').mockResolvedValue(created);
    const deleteResponse = await request(app)
      .delete(`/api/free-games/${created._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteResponse.status).toBe(200);
  });

  it('rejects non-admin changes and invalid section data', async () => {
    const ownerToken = tokenFor('marketOwner');
    const forbidden = await request(app)
      .post('/api/free-games')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});
    expect(forbidden.status).toBe(403);

    const adminToken = tokenFor('admin');
    const invalid = await request(app)
      .post('/api/free-games')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ date: '2026-02-31', title: 'Invalid Date', label: 'OPEN TO CLOSE', rows: [['<script>']] });
    expect(invalid.status).toBe(400);
  });
});