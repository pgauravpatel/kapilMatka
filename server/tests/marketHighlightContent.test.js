import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import mongoose from 'mongoose';
import createApp from '../src/app.js';
import Market from '../src/models/Market.js';
import User from '../src/models/User.js';
import { sanitizeMarketHighlightContent } from '../src/utils/marketHighlightContent.js';

const secret = 'market-highlight-test-secret-that-is-long-enough';
const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173', JWT_SECRET: secret });

afterEach(() => vi.restoreAllMocks());

describe('market highlight details', () => {
  it('keeps safe emphasis and lists while stripping executable tags and attributes', () => {
    const result = sanitizeMarketHighlightContent(
      '<ul onclick="bad()"><li><strong>Special</strong> offer 🎉</li></ul><script>bad()</script><img src=x>'
    );

    expect(result.html).toBe('<ul><li><strong>Special</strong> offer 🎉</li></ul>');
    expect(result.text).toContain('Special offer 🎉');
  });

  it('allows admins to set highlight and formatted details without changing market identity', async () => {
    const id = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    vi.spyOn(User, 'findById').mockResolvedValue({ _id: userId, role: 'admin', status: 'active' });
    const market = {
      _id: id,
      name: 'Kalyan',
      slug: 'kalyan',
      isHighlighted: false,
      highlightDetails: '',
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(Market, 'findById').mockResolvedValue(market);
    const token = jwt.sign({ sub: userId.toString() }, secret);

    const response = await request(app)
      .patch(`/api/markets/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        isHighlighted: true,
        highlightDetails: '<ul><li><strong>Special</strong> game</li></ul><script>bad()</script>',
      });

    expect(response.status).toBe(200);
    expect(response.body.data.market).toMatchObject({
      name: 'Kalyan',
      slug: 'kalyan',
      isHighlighted: true,
      highlightDetails: '<ul><li><strong>Special</strong> game</li></ul>',
    });
  });
});