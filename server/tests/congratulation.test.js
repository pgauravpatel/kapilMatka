import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import createApp from '../src/app.js';
import AuditLog from '../src/models/AuditLog.js';
import Comment from '../src/models/Comment.js';
import Congratulation from '../src/models/Congratulation.js';
import ForumPost from '../src/models/ForumPost.js';
import GuestPostLike from '../src/models/GuestPostLike.js';
import PostLike from '../src/models/PostLike.js';
import RewardTransaction from '../src/models/RewardTransaction.js';
import User from '../src/models/User.js';
import { getWeeklyLeaderboardWindow, WEEKLY_TOP_MIN_POINTS } from '../src/routes/reward.routes.js';

const secret = 'congratulation-test-secret-key-12345';
const app = createApp({
  NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: secret,
});

function tokenFor(role) {
  const id = new mongoose.Types.ObjectId();
  vi.spyOn(User, 'findById').mockResolvedValue({
    _id: id,
    role,
    status: 'active',
    marketId: null,
  });
  return { id, token: jwt.sign({ sub: id.toString() }, secret) };
}

afterEach(() => vi.restoreAllMocks());

describe('POST /api/rewards/congratulate', () => {
  it.each(['admin', 'superadmin'])('awards points and records congratulation for %s without creating a new post', async (role) => {
    const { id: actorId, token } = tokenFor(role);
    const postId = new mongoose.Types.ObjectId();
    const authorId = new mongoose.Types.ObjectId();
    const congratId = new mongoose.Types.ObjectId();
    const txId = new mongoose.Types.ObjectId();

    vi.spyOn(ForumPost, 'findById').mockResolvedValue({
      _id: postId,
      forumType: 'guessing',
      authorId,
      content: '<p>Original guess</p>',
    });
    const createPost = vi.spyOn(ForumPost, 'create');
    vi.spyOn(Congratulation, 'findOne').mockResolvedValue(null);
    const createCongrat = vi.spyOn(Congratulation, 'create').mockResolvedValue({
      _id: congratId,
      originalPostId: postId,
      forumType: 'guessing',
      recipientUserId: authorId,
      awardedByUserId: actorId,
      message: 'Great call!',
      points: 25,
    });
    const createTx = vi.spyOn(RewardTransaction, 'create').mockResolvedValue({
      _id: txId,
      userId: authorId,
      originalPostId: postId,
      congratulationId: congratId,
      type: 'congratulation',
      points: 25,
    });
    const updateUser = vi.spyOn(User, 'updateOne').mockResolvedValue({ matchedCount: 1 });
    const createAudit = vi.spyOn(AuditLog, 'create').mockResolvedValue({});

    const response = await request(app)
      .post('/api/rewards/congratulate')
      .set('Authorization', `Bearer ${token}`)
      .send({ postId: postId.toString(), message: '  Great call!  ', points: 25 });

    expect(response.status).toBe(201);
    expect(createPost).not.toHaveBeenCalled();
    expect(createCongrat).toHaveBeenCalledWith({
      originalPostId: postId,
      forumType: 'guessing',
      recipientUserId: authorId,
      awardedByUserId: actorId,
      message: 'Great call!',
      points: 25,
    });
    expect(createTx).toHaveBeenCalledWith({
      userId: authorId,
      originalPostId: postId,
      congratulationId: congratId,
      type: 'congratulation',
      points: 25,
      createdBy: actorId,
    });
    expect(updateUser).toHaveBeenCalledWith({ _id: authorId }, { $inc: { pointsBalance: 25 } });
    expect(createAudit).toHaveBeenCalledWith({
      actorUserId: actorId,
      targetUserId: authorId,
      action: 'CONGRATULATE_POST',
      metadata: {
        postId: postId.toString(),
        congratulationId: congratId.toString(),
        points: 25,
        message: 'Great call!',
      },
    });
    expect(response.body.data).not.toHaveProperty('post');
    expect(response.body.data.congratulation.message).toBe('Great call!');
  });
});

describe.each([
  ['/api/guessing-forum', 'guessing'],
  ['/api/experts-forum', 'experts'],
])('%s congratulated post ordering', (path, forumType) => {
  it('places congratulated posts at the top across pagination', async () => {
    const oldPostId = new mongoose.Types.ObjectId();
    const newerCongratPostId = new mongoose.Types.ObjectId();
    const newestRegularPostId = new mongoose.Types.ObjectId();

    const congrats = [
      { originalPostId: oldPostId, message: 'First winner', points: 10, createdAt: new Date('2026-12-18T10:00:00Z') },
      { originalPostId: newerCongratPostId, message: 'Latest winner', points: 20, createdAt: new Date('2026-12-19T10:00:00Z') },
    ];
    const congratPosts = [
      { _id: oldPostId, forumType, content: '<p>Old win</p>', authorId: { username: 'a', pointsBalance: 10 }, createdAt: new Date('2026-12-01T10:00:00Z') },
      { _id: newerCongratPostId, forumType, content: '<p>New win</p>', authorId: { username: 'b', pointsBalance: 20 }, createdAt: new Date('2026-12-05T10:00:00Z') },
    ];
    const regularPosts = [
      { _id: newestRegularPostId, forumType, content: '<p>Regular</p>', authorId: { username: 'c', pointsBalance: 0 }, createdAt: new Date('2026-12-19T12:00:00Z') },
    ];

    vi.spyOn(Congratulation, 'find').mockReturnValue({ lean: vi.fn().mockResolvedValue(congrats) });
    vi.spyOn(ForumPost, 'countDocuments').mockResolvedValue(3);
    vi.spyOn(ForumPost, 'find').mockImplementation((filter) => {
      if (filter._id?.$in) {
        return { populate: () => ({ lean: vi.fn().mockResolvedValue(congratPosts) }) };
      }
      return {
        populate: () => ({
          sort: () => ({
            skip: vi.fn().mockImplementation((s) => ({
              limit: vi.fn().mockImplementation((l) => ({
                lean: vi.fn().mockResolvedValue(regularPosts.slice(s, s + l)),
              })),
            })),
          }),
        }),
      };
    });
    vi.spyOn(Comment, 'find').mockReturnValue({
      populate: () => ({ sort: () => ({ lean: vi.fn().mockResolvedValue([]) }) }),
    });
    vi.spyOn(PostLike, 'aggregate').mockResolvedValue([]);
    vi.spyOn(GuestPostLike, 'aggregate').mockResolvedValue([]);

    const page1 = await request(app).get(`${path}?page=1&limit=2`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.posts.map(p => p._id)).toEqual([
      newerCongratPostId.toString(),
      oldPostId.toString(),
    ]);
    expect(page1.body.data.posts[0].congratulation.message).toBe('Latest winner');
    expect(page1.body.data.pagination).toMatchObject({ page: 1, limit: 2, total: 3, pages: 2 });

    const page2 = await request(app).get(`${path}?page=2&limit=2`);
    expect(page2.status).toBe(200);
    expect(page2.body.data.posts.map(p => p._id)).toEqual([newestRegularPostId.toString()]);
    expect(page2.body.data.posts[0].congratulation).toBeNull();
  });
});

describe('GET /api/rewards/weekly-top', () => {
  it('computes the previous completed Monday-to-Sunday window in IST', () => {
    // Monday 2026-12-21 09:00:00 IST
    const mondayMorning = getWeeklyLeaderboardWindow(new Date('2026-12-21T03:30:00.000Z'));
    expect(mondayMorning.weekStart.toISOString()).toBe('2026-12-13T18:30:00.000Z');
    expect(mondayMorning.weekEnd.toISOString()).toBe('2026-12-20T18:30:00.000Z');

    // Sunday 2026-12-20 23:30:00 IST
    const sundayNight = getWeeklyLeaderboardWindow(new Date('2026-12-20T18:00:00.000Z'));
    expect(sundayNight.weekStart.toISOString()).toBe('2026-12-06T18:30:00.000Z');
    expect(sundayNight.weekEnd.toISOString()).toBe('2026-12-13T18:30:00.000Z');
  });

  it('returns up to 5 qualifying users with at least 100 weekly points in Experts Forum', async () => {
    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();
    const aggregate = vi.spyOn(Congratulation, 'aggregate').mockResolvedValue([
      { _id: userA, points: 250, lastAwardedAt: new Date('2026-12-16T10:00:00Z') },
      { _id: userB, points: 100, lastAwardedAt: new Date('2026-12-17T10:00:00Z') },
    ]);
    vi.spyOn(User, 'find').mockReturnValue({
      select: () => ({
        lean: vi.fn().mockResolvedValue([
          { _id: userA, username: 'topGuesser' },
          { _id: userB, username: 'secondGuesser' },
        ]),
      }),
    });

    const response = await request(app).get('/api/rewards/weekly-top?forumType=experts');

    expect(response.status).toBe(200);
    expect(WEEKLY_TOP_MIN_POINTS).toBe(100);
    expect(aggregate).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ $match: expect.objectContaining({ forumType: 'experts' }) }),
      { $match: { points: { $gte: 100 } } },
      { $limit: 5 },
    ]));
    expect(response.body.data.minPoints).toBe(100);
    expect(response.body.data.reward).toBe('500rs Game Play');
    expect(response.body.data.leaders).toEqual([
      { rank: 1, userId: userA.toString(), username: 'topGuesser', points: 250 },
      { rank: 2, userId: userB.toString(), username: 'secondGuesser', points: 100 },
    ]);
  });

  it('rejects unsupported forumType query values', async () => {
    const response = await request(app).get('/api/rewards/weekly-top?forumType=other');
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });
});
