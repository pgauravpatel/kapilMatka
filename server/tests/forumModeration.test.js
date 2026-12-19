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
import PostRevision from '../src/models/PostRevision.js';
import User from '../src/models/User.js';

const secret = 'forum-moderation-test-secret-key-12345';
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

describe.each([
  ['/api/guessing-forum', 'guessing'],
  ['/api/experts-forum', 'experts'],
])('%s moderation deletion', (path, forumType) => {
  it.each(['admin', 'superadmin'])('allows %s to delete a post and related records', async (role) => {
    const { id: actorId, token } = tokenFor(role);
    const postId = new mongoose.Types.ObjectId();
    const authorId = new mongoose.Types.ObjectId();
    vi.spyOn(ForumPost, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue({ _id: postId, authorId }),
    });
    const deleteComments = vi.spyOn(Comment, 'deleteMany').mockResolvedValue({ deletedCount: 2 });
    const deleteRevisions = vi.spyOn(PostRevision, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    const deleteLikes = vi.spyOn(PostLike, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    const deleteGuestLikes = vi.spyOn(GuestPostLike, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    const deleteCongrats = vi.spyOn(Congratulation, 'deleteMany').mockResolvedValue({ deletedCount: 0 });
    const deletePost = vi.spyOn(ForumPost, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
    const audit = vi.spyOn(AuditLog, 'create').mockResolvedValue({});

    const response = await request(app)
      .delete(`${path}/${postId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ postId: postId.toString() });
    expect(deleteComments).toHaveBeenCalledWith({ postId });
    expect(deleteRevisions).toHaveBeenCalledWith({ postId });
    expect(deleteLikes).toHaveBeenCalledWith({ postId });
    expect(deleteGuestLikes).toHaveBeenCalledWith({ postId });
    expect(deleteCongrats).toHaveBeenCalledWith({ originalPostId: postId });
    expect(deletePost).toHaveBeenCalledWith({ _id: postId, forumType });
    expect(audit).toHaveBeenCalledWith({
      actorUserId: actorId,
      targetUserId: authorId,
      action: 'DELETE_FORUM_POST',
      metadata: { forumType, postId: postId.toString() },
    });
  });

  it.each(['admin', 'superadmin'])('allows %s to delete a comment and its replies', async (role) => {
    const { id: actorId, token } = tokenFor(role);
    const postId = new mongoose.Types.ObjectId();
    const commentId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    vi.spyOn(ForumPost, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue({ _id: postId }),
    });
    vi.spyOn(Comment, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue({ _id: commentId, userId }),
    });
    const deleteComments = vi.spyOn(Comment, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    const audit = vi.spyOn(AuditLog, 'create').mockResolvedValue({});

    const response = await request(app)
      .delete(`${path}/${postId}/comments/${commentId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ commentId: commentId.toString() });
    expect(deleteComments).toHaveBeenCalledWith({
      postId,
      $or: [{ _id: commentId }, { parentCommentId: commentId }],
    });
    expect(audit).toHaveBeenCalledWith({
      actorUserId: actorId,
      targetUserId: userId,
      action: 'DELETE_FORUM_COMMENT',
      metadata: { forumType, postId: postId.toString(), commentId: commentId.toString() },
    });
  });

  it.each(['user', 'expert', 'marketOwner'])('forbids %s from deleting posts or comments', async (role) => {
    const { token } = tokenFor(role);
    const postId = new mongoose.Types.ObjectId();
    const commentId = new mongoose.Types.ObjectId();
    const deletePost = vi.spyOn(ForumPost, 'deleteOne');
    const deleteComment = vi.spyOn(Comment, 'deleteMany');

    const postRes = await request(app)
      .delete(`${path}/${postId}`)
      .set('Authorization', `Bearer ${token}`);
    const commentRes = await request(app)
      .delete(`${path}/${postId}/comments/${commentId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(postRes.status).toBe(403);
    expect(commentRes.status).toBe(403);
    expect(deletePost).not.toHaveBeenCalled();
    expect(deleteComment).not.toHaveBeenCalled();
  });

  it('requires authentication to delete posts or comments', async () => {
    const postId = new mongoose.Types.ObjectId();
    const commentId = new mongoose.Types.ObjectId();

    const postRes = await request(app).delete(`${path}/${postId}`);
    const commentRes = await request(app).delete(`${path}/${postId}/comments/${commentId}`);

    expect(postRes.status).toBe(401);
    expect(commentRes.status).toBe(401);
  });

  it('returns 404 when deleting a missing comment', async () => {
    const { token } = tokenFor('admin');
    const postId = new mongoose.Types.ObjectId();
    const commentId = new mongoose.Types.ObjectId();
    vi.spyOn(ForumPost, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue({ _id: postId }),
    });
    vi.spyOn(Comment, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .delete(`${path}/${postId}/comments/${commentId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('COMMENT_NOT_FOUND');
  });
});
