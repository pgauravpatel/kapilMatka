import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import createApp from '../src/app.js';
import Comment from '../src/models/Comment.js';
import ForumPost from '../src/models/ForumPost.js';
import GuestPostLike from '../src/models/GuestPostLike.js';
import PostLike from '../src/models/PostLike.js';

const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173' });
const visitorId = '123e4567-e89b-42d3-a456-426614174000';

afterEach(() => vi.restoreAllMocks());

describe.each([
  ['/api/guessing-forum', 'guessing'],
  ['/api/experts-forum', 'experts'],
])('%s visitor interactions', (path, forumType) => {
  it('allows a visitor to like and unlike a post', async () => {
    const postId = new mongoose.Types.ObjectId();
    vi.spyOn(ForumPost, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue({ _id: postId }),
    });
    const createLike = vi.spyOn(GuestPostLike, 'create').mockResolvedValue({});
    vi.spyOn(GuestPostLike, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
    vi.spyOn(PostLike, 'countDocuments').mockResolvedValue(2);
    vi.spyOn(GuestPostLike, 'countDocuments').mockResolvedValue(3);

    const liked = await request(app)
      .put(`${path}/${postId}/likes`)
      .set('X-Forum-Visitor-Id', visitorId);
    const unliked = await request(app)
      .delete(`${path}/${postId}/likes`)
      .set('X-Forum-Visitor-Id', visitorId);

    expect(liked.status).toBe(200);
    expect(liked.body.data).toEqual({ liked: true, likesCount: 5 });
    expect(createLike).toHaveBeenCalledWith({ postId, visitorId });
    expect(unliked.status).toBe(200);
    expect(unliked.body.data).toEqual({ liked: false, likesCount: 5 });
    expect(GuestPostLike.deleteOne).toHaveBeenCalledWith({ postId, visitorId });
  });

  it('allows a visitor to comment with a Visitor label', async () => {
    const postId = new mongoose.Types.ObjectId();
    vi.spyOn(ForumPost, 'findOne').mockResolvedValue({ _id: postId, forumType });
    const comment = { _id: new mongoose.Types.ObjectId(), displayName: 'Visitor', content: 'Hello there' };
    const createComment = vi.spyOn(Comment, 'create').mockResolvedValue(comment);

    const response = await request(app)
      .post(`${path}/${postId}/comments`)
      .send({ content: '  Hello there  ' });

    expect(response.status).toBe(201);
    expect(createComment).toHaveBeenCalledWith({
      postId,
      userId: undefined,
      displayName: 'Visitor',
      parentCommentId: null,
      content: 'Hello there',
    });
    expect(response.body.data.comment.displayName).toBe('Visitor');
  });
    it('allows the visitor ID header in browser CORS preflight requests', async () => {
      const response = await request(app)
        .options('/api/guessing-forum')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'x-forum-visitor-id');

      expect(response.status).toBe(204);
      expect(response.headers['access-control-allow-headers']).toContain('X-Forum-Visitor-Id');
    });
});

it('rejects anonymous likes without a valid visitor ID', async () => {
  const postId = new mongoose.Types.ObjectId();
  vi.spyOn(ForumPost, 'findOne').mockReturnValue({
    select: vi.fn().mockResolvedValue({ _id: postId }),
  });

  const response = await request(app).put(`/api/guessing-forum/${postId}/likes`);

  expect(response.status).toBe(400);
  expect(response.body.code).toBe('VISITOR_ID_REQUIRED');
});

it('rejects anonymous comments over the content limit', async () => {
  const response = await request(app)
    .post(`/api/guessing-forum/${new mongoose.Types.ObjectId()}/comments`)
    .send({ content: 'x'.repeat(2001) });

  expect(response.status).toBe(400);
  expect(response.body.code).toBe('VALIDATION_ERROR');
});