import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import mongoose from 'mongoose';
import createApp from '../src/app.js';
import User from '../src/models/User.js';
import Market from '../src/models/Market.js';
import MarketChartData from '../src/models/MarketChartData.js';
import AuditLog from '../src/models/AuditLog.js';
import LiveResultSnapshot from '../src/models/LiveResultSnapshot.js';
import requireExpertPermission from '../src/middleware/requireExpertPermission.js';
import { publishMarketOwnerResult } from '../src/routes/marketOwner.routes.js';

vi.mock('../src/workers/liveResultWatcher.js', () => ({
  refreshLiveResults: vi.fn().mockResolvedValue({}),
  startLiveResultWatcher: vi.fn(),
}));

const secret = 'rbac-test-secret-that-is-long-enough-to-sign';
const app = createApp({
  NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: secret,
  LIVE_RESULT_POLL_INTERVAL_MS: 60000,
});

function tokenFor(role, id = new mongoose.Types.ObjectId().toString()) {
  const user = {
    _id: new mongoose.Types.ObjectId(id),
    role,
    status: 'active',
    marketId: null,
  };
  vi.spyOn(User, 'findById').mockResolvedValue(user);
  return jwt.sign({ sub: id }, secret);
}

afterEach(() => vi.restoreAllMocks());

describe('RBAC authorization', () => {
  it('returns global total and active user counts alongside a filtered page', async () => {
    const token = tokenFor('admin');
    vi.spyOn(User, 'find').mockReturnValue({
      select: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({ lean: vi.fn().mockResolvedValue([{ username: 'alice' }]) }),
          }),
        }),
      }),
    });
    vi.spyOn(User, 'countDocuments').mockImplementation(filter => {
      if (filter.status === 'active') return Promise.resolve(7);
      if (filter.$or) return Promise.resolve(1);
      return Promise.resolve(24);
    });

    const response = await request(app)
      .get('/api/admin/users?search=alice&page=2&limit=1')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.counts).toEqual({ total: 24, active: 7 });
    expect(response.body.data.pagination).toMatchObject({ page: 2, limit: 1, total: 1 });
  });

  it('allows Experts and admins to post in Experts Forum, but denies Normal Users and Market Owners', async () => {
    const authorize = requireExpertPermission();
    const check = role => new Promise(resolve => {
      authorize({ user: { role, expertsForumPostingEnabled: role === 'marketOwner' } }, {}, resolve);
    });

    expect(await check('expert')).toBeUndefined();
    expect(await check('admin')).toBeUndefined();
    expect((await check('user')).code).toBe('EXPERT_PERMISSION_REQUIRED');
    expect((await check('marketOwner')).code).toBe('EXPERT_PERMISSION_REQUIRED');
  });

  it('prevents Admin from creating another Admin account', async () => {
    const token = tokenFor('admin');
    const response = await request(app)
      .post('/api/admin/admins')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: 'staffer', email: 'staff@example.com', mobile: '9876543210', password: 'secure-pass' });

    expect(response.status).toBe(403);
  });

  it('prevents Market Owners from using the general result-sync API', async () => {
    const token = tokenFor('marketOwner');
    const response = await request(app)
      .post('/api/results/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ phase: 'open', marketId: new mongoose.Types.ObjectId().toString(), resultDate: '2026-11-24', openResult: '4' });

    expect(response.status).toBe(403);
  });

  it('allows Market Owners to load public market details outside their assignment', async () => {
    const assignedMarketId = new mongoose.Types.ObjectId();
    const ownerId = new mongoose.Types.ObjectId();
    const publicMarketId = new mongoose.Types.ObjectId();
    const owner = { _id: ownerId, role: 'marketOwner', status: 'active', marketId: assignedMarketId };
    vi.spyOn(User, 'findById').mockResolvedValue(owner);
    vi.spyOn(Market, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({
      _id: publicMarketId,
      ownerUserId: new mongoose.Types.ObjectId(),
      slug: 'other-market',
      isActive: true,
      }),
    });
    const token = jwt.sign({ sub: ownerId.toString() }, secret);

    const response = await request(app)
      .get('/api/markets/other-market')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.market.slug).toBe('other-market');
  });

  it('returns the same public market list to Market Owners', async () => {
    const assignedMarketId = new mongoose.Types.ObjectId();
    const ownerId = new mongoose.Types.ObjectId();
    vi.spyOn(User, 'findById').mockResolvedValue({ _id: ownerId, role: 'marketOwner', status: 'active', marketId: assignedMarketId });
    const publicMarkets = [
      { _id: assignedMarketId, name: 'Assigned Market', slug: 'assigned-market', isActive: true },
      { _id: new mongoose.Types.ObjectId(), name: 'Another Market', slug: 'another-market', isActive: true },
    ];
    vi.spyOn(Market, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(publicMarkets) }),
    });
    vi.spyOn(MarketChartData.collection, 'aggregate').mockReturnValue({
      toArray: vi.fn().mockResolvedValue([]),
    });
    const token = jwt.sign({ sub: ownerId.toString() }, secret);

    const response = await request(app)
      .get('/api/markets')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.markets).toHaveLength(2);
    expect(Market.find).toHaveBeenCalledWith({ isActive: true });
  });

  it('allows Market Owners to load charts for any publicly visible market', async () => {
    const ownerId = new mongoose.Types.ObjectId();
    vi.spyOn(User, 'findById').mockResolvedValue({ _id: ownerId, role: 'marketOwner', status: 'active', marketId: new mongoose.Types.ObjectId() });
    vi.spyOn(Market, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        ownerUserId: new mongoose.Types.ObjectId(),
        slug: 'another-market',
        isActive: true,
      }),
    });
    vi.spyOn(MarketChartData.collection, 'find').mockReturnValue({
      toArray: vi.fn().mockResolvedValue([]),
    });
    const token = jwt.sign({ sub: ownerId.toString() }, secret);

    const response = await request(app)
      .get('/api/charts/another-market?range=all')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.market.slug).toBe('another-market');
  });

  it('returns all public live results to Market Owners', async () => {
    const ownerId = new mongoose.Types.ObjectId();
    vi.spyOn(User, 'findById').mockResolvedValue({ _id: ownerId, role: 'marketOwner', status: 'active', marketId: new mongoose.Types.ObjectId() });
    const entries = [
      { key: 'assigned-market', name: 'Assigned Market', result: '123-4' },
      { key: 'another-market', name: 'Another Market', result: '456-7' },
    ];
    vi.spyOn(LiveResultSnapshot, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ entries, fetchedAt: new Date(), sourceUrl: 'https://source.example' }),
    });
    vi.spyOn(Market, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([
        { name: 'Assigned Market', slug: 'assigned-market' },
        { name: 'Another Market', slug: 'another-market' },
      ]) }),
    });
    const token = jwt.sign({ sub: ownerId.toString() }, secret);

    const response = await request(app)
      .get('/api/results/live')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.entries).toEqual(entries);
  });

  it('uses the saved admin Golden Ank in public live results', async () => {
    const entries = [
      { key: 'golden-ank', name: 'Golden Ank', result: '1-2-3-4' },
      { key: 'final-ank', name: 'Final Ank', result: 'Kalyan - 8\nUnconfigured Market - 9' },
    ];
    vi.spyOn(LiveResultSnapshot, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ entries, goldenAnkOverride: '2-7-0-5', fetchedAt: new Date(), sourceUrl: 'https://source.example' }),
    });
    vi.spyOn(Market, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { name: 'Kalyan', slug: 'kalyan' },
        ]),
      }),
    });

    const response = await request(app).get('/api/results/live');

    expect(response.status).toBe(200);
    expect(response.body.data.entries).toEqual([
      { key: 'golden-ank', name: 'Golden Ank', result: '2-7-0-5' },
      { key: 'final-ank', name: 'Final Ank', result: 'Kalyan - 8' },
    ]);
  });

  it('allows admins to set Golden Ank and denies other roles', async () => {
    const update = vi.spyOn(LiveResultSnapshot, 'findOneAndUpdate').mockResolvedValue({});
    const adminToken = tokenFor('admin');
    const saved = await request(app)
      .patch('/api/results/live/golden-ank')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ result: '2-7-0-5' });

    expect(saved.status).toBe(200);
    expect(saved.body.data.goldenAnk).toBe('2-7-0-5');
    expect(update).toHaveBeenCalledWith(
      { key: 'dpboss-live' },
      expect.objectContaining({ $set: { goldenAnkOverride: '2-7-0-5' } }),
      expect.objectContaining({ upsert: true }),
    );

    const ownerToken = tokenFor('marketOwner');
    const denied = await request(app)
      .patch('/api/results/live/golden-ank')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ result: '2-7-0-5' });

    expect(denied.status).toBe(403);
  });

  it('rejects Golden Ank values outside the four-digit format', async () => {
    const token = tokenFor('admin');
    const response = await request(app)
      .patch('/api/results/live/golden-ank')
      .set('Authorization', `Bearer ${token}`)
      .send({ result: '2705' });

    expect(response.status).toBe(400);
  });

  it('creates an Admin account for a Superadmin', async () => {
    const token = tokenFor('superadmin');
    const account = {
      _id: new mongoose.Types.ObjectId(),
      username: 'staffer',
      email: 'staff@example.com',
      mobile: '9876543210',
      role: 'admin',
      status: 'active',
      toJSON() {
        return { id: this._id.toString(), username: this.username, email: this.email, role: this.role };
      },
    };
    vi.spyOn(User, 'exists').mockResolvedValue(null);
    vi.spyOn(User, 'create').mockResolvedValue(account);
    vi.spyOn(AuditLog, 'create').mockResolvedValue({});

    const response = await request(app)
      .post('/api/admin/admins')
      .set('Authorization', `Bearer ${token}`)
      .send({ username: account.username, email: account.email, mobile: account.mobile, password: 'secure-pass' });

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ username: 'staffer', role: 'admin' });
    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({ role: 'admin', status: 'active' }));
  });

  it('ignores a Market Owner supplied market ID when publishing', async () => {
    const assignedMarketId = new mongoose.Types.ObjectId();
    const ownerId = new mongoose.Types.ObjectId();
    const market = { _id: assignedMarketId, ownerUserId: ownerId, isActive: true };
    vi.spyOn(Market, 'findOne').mockResolvedValue(market);
    vi.spyOn(Market, 'findById').mockResolvedValue(market);
    vi.spyOn(MarketChartData, 'findOne').mockImplementation(() => ({
      select: () => ({ lean: async () => null }),
    }));
    const savedRecord = { marketId: assignedMarketId, source: 'market-owner' };
    const update = vi.spyOn(MarketChartData, 'findOneAndUpdate').mockResolvedValue(savedRecord);

    const result = await publishMarketOwnerResult(
      { _id: ownerId, role: 'marketOwner', marketId: assignedMarketId },
      {
        phase: 'open',
        marketId: new mongoose.Types.ObjectId().toString(),
        marketSlug: 'another-market',
        resultDate: '2026-11-24',
        openResult: '4',
      },
    );

    expect(result).toBe(savedRecord);
    expect(Market.findOne).toHaveBeenCalledWith({
      _id: assignedMarketId,
      ownerUserId: ownerId,
      isActive: true,
    });
    expect(Market.findById).toHaveBeenCalledWith(assignedMarketId.toString());
    expect(update.mock.calls[0][0].marketId).toEqual(assignedMarketId);
    expect(update.mock.calls[0][1].$set).toMatchObject({ openResult: '4', source: 'market-owner' });
  });

  it('validates Market Owner result values before writing', async () => {
    const assignedMarketId = new mongoose.Types.ObjectId();
    const ownerId = new mongoose.Types.ObjectId();
    vi.spyOn(Market, 'findOne').mockResolvedValue({ _id: assignedMarketId, ownerUserId: ownerId, isActive: true });
    vi.spyOn(Market, 'findById').mockResolvedValue({ _id: assignedMarketId });
    const update = vi.spyOn(MarketChartData, 'findOneAndUpdate');

    await expect(publishMarketOwnerResult(
      { _id: ownerId, role: 'marketOwner', marketId: assignedMarketId },
      { phase: 'open', resultDate: '2026-11-24', openResult: '44' },
    )).rejects.toMatchObject({ code: 'INVALID_RESULT_FORMAT' });
    expect(update).not.toHaveBeenCalled();
  });
});
