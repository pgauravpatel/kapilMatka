import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import createApp from '../src/app.js';
import Comment from '../src/models/Comment.js';
import Congratulation from '../src/models/Congratulation.js';
import ForumPost from '../src/models/ForumPost.js';
import PostLike from '../src/models/PostLike.js';

const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173' });

afterEach(() => vi.restoreAllMocks());

describe('shared forum post links', () => {
  it('loads a public post by ID when it is outside the current feed page', async () => {
    const postId = new mongoose.Types.ObjectId();
    const post = { _id: postId, forumType: 'guessing', content: '<p>Good luck</p>' };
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

    const response = await request(app).get(`/api/guessing-forum/${postId}`);

    expect(response.status).toBe(200);
    expect(ForumPost.findOne).toHaveBeenCalledWith({ _id: postId.toString(), forumType: 'guessing' });
    expect(response.body.data.post).toMatchObject({
      _id: postId.toString(),
      content: '<p>Good luck</p>',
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