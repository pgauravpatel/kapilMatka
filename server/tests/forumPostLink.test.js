import { afterEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import createApp from '../src/app.js';
import Comment from '../src/models/Comment.js';
import Congratulation from '../src/models/Congratulation.js';
import ForumPost from '../src/models/ForumPost.js';
import GuestPostLike from '../src/models/GuestPostLike.js';
import PostLike from '../src/models/PostLike.js';
import User from '../src/models/User.js';

const jwtSecret = 'forum-test-secret';
const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173', JWT_SECRET: jwtSecret });

afterEach(() => vi.restoreAllMocks());

describe('shared forum post links', () => {
  it('loads a public post by ID when it is outside the current feed page', async () => {
    const postId = new mongoose.Types.ObjectId();
    const post = {
      _id: postId,
      forumType: 'guessing',
      content: '<p>Good luck</p>',
      authorId: { username: 'testUser', pointsBalance: 30 },
    };
    vi.spyOn(ForumPost, 'findOne').mockReturnValue({
      populate: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(post) }),
    });
    vi.spyOn(Comment, 'find').mockReturnValue({
      populate: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
      }),
    });
    vi.spyOn(Congratulation, 'findOne').mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });
    vi.spyOn(PostLike, 'countDocuments').mockResolvedValue(2);
    vi.spyOn(GuestPostLike, 'countDocuments').mockResolvedValue(0);
    vi.spyOn(GuestPostLike, 'exists').mockResolvedValue(false);

    const response = await request(app).get(`/api/guessing-forum/${postId}`);

    expect(response.status).toBe(200);
    expect(ForumPost.findOne).toHaveBeenCalledWith({ _id: postId.toString(), forumType: 'guessing' });
    expect(ForumPost.findOne().populate).toHaveBeenCalledWith('authorId', 'username role pointsBalance');
    expect(response.body.data.post).toMatchObject({
      _id: postId.toString(),
      content: '<p>Good luck</p>',
      authorId: { username: 'testUser', pointsBalance: 30 },
      comments: [],
      likesCount: 2,
      likedByMe: false,
    });
  });

  it('returns not found for malformed post IDs', async () => {
    const response = await request(app).get('/api/guessing-forum/not-an-id');

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('POST_NOT_FOUND');
  });
});

describe('forum author-only feeds', () => {
  it.each([
    ['/api/guessing-forum', 'guessing'],
    ['/api/experts-forum', 'experts'],
  ])('filters %s to the authenticated user', async (path, forumType) => {
    const userId = new mongoose.Types.ObjectId();
    const user = { _id: userId, status: 'active' };
    vi.spyOn(User, 'findById').mockResolvedValue(user);
    vi.spyOn(ForumPost, 'find').mockReturnValue({
      populate: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({ lean: vi.fn().mockResolvedValue([]) }),
          }),
        }),
      }),
    });
    vi.spyOn(ForumPost, 'countDocuments').mockResolvedValue(0);
    vi.spyOn(Comment, 'find').mockReturnValue({
      populate: () => ({ sort: () => ({ lean: vi.fn().mockResolvedValue([]) }) }),
    });
    vi.spyOn(Congratulation, 'find').mockReturnValue({ lean: vi.fn().mockResolvedValue([]) });
    vi.spyOn(PostLike, 'aggregate').mockResolvedValue([]);
    vi.spyOn(PostLike, 'distinct').mockResolvedValue([]);
    vi.spyOn(GuestPostLike, 'aggregate').mockResolvedValue([]);
    const token = jwt.sign({ sub: userId.toString() }, jwtSecret);

    const response = await request(app)
      .get(`${path}?mine=true&page=2&limit=20`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(ForumPost.find).toHaveBeenCalledWith({ forumType, authorId: userId, postType: 'user' });
    expect(response.body.data.pagination).toMatchObject({ page: 2, limit: 20 });
  });

  it.each(['/api/guessing-forum', '/api/experts-forum'])(
    'rejects an unauthenticated My Posts request to %s',
    async path => {
      const response = await request(app).get(`${path}?mine=true`);

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('UNAUTHORIZED');
    },
  );
});

describe('public forum author reward balances', () => {
  it.each([
    ['/api/guessing-forum', 'guessing'],
    ['/api/experts-forum', 'experts'],
  ])('includes reward balances in %s post authors', async (path, forumType) => {
    const post = {
      _id: new mongoose.Types.ObjectId(),
      forumType,
      content: '<p>Post</p>',
      authorId: { username: 'testUser', pointsBalance: 30 },
    };
    const listQuery = {
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([post]),
    };
    vi.spyOn(ForumPost, 'find').mockReturnValue(listQuery);
    vi.spyOn(ForumPost, 'countDocuments').mockResolvedValue(1);
    vi.spyOn(Comment, 'find').mockReturnValue({
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
    });
    vi.spyOn(Congratulation, 'find').mockReturnValue({ lean: vi.fn().mockResolvedValue([]) });
    vi.spyOn(PostLike, 'aggregate').mockResolvedValue([]);
    vi.spyOn(GuestPostLike, 'aggregate').mockResolvedValue([]);

    const response = await request(app).get(path);

    expect(response.status).toBe(200);
    expect(listQuery.populate).toHaveBeenCalledWith('authorId', 'username role pointsBalance');
    expect(response.body.data.posts[0].authorId).toMatchObject({ username: 'testUser', pointsBalance: 30 });
  });
});