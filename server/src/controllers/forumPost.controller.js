import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';
import Comment from '../models/Comment.js';
import Congratulation from '../models/Congratulation.js';
import ForumPost from '../models/ForumPost.js';
import GuestPostLike from '../models/GuestPostLike.js';
import PostLike from '../models/PostLike.js';
import PostRevision from '../models/PostRevision.js';
import { sanitizeForumPostContent } from '../utils/forumPostContent.js';
import { getForumPostLikeData, getForumPostLikeSummary } from '../utils/forumInteractions.js';

export function createListForumPostsHandler(forumType) {
  return async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const skip = (page - 1) * limit;
      const filter = { forumType };
      if (req.query.mine === 'true') {
        if (!req.user) {
          return next(Object.assign(new Error('Authentication required'), { status: 401, code: 'UNAUTHORIZED' }));
        }
        filter.authorId = req.user._id;
        filter.postType = 'user';
      }

      const [orderedPostIds, total] = await Promise.all([
        ForumPost.aggregate([
          { $match: filter },
          {
            $lookup: {
              from: Congratulation.collection.name,
              localField: '_id',
              foreignField: 'originalPostId',
              as: '_activity',
            },
          },
          {
            $addFields: {
              _postActivityAt: { $ifNull: ['$updatedAt', '$createdAt'] },
              _congratulationActivityAt: { $ifNull: [{ $arrayElemAt: ['$_activity.createdAt', 0] }, '$createdAt'] },
            },
          },
          {
            $addFields: {
              _lastActivityAt: {
                $cond: [
                  { $gt: ['$_congratulationActivityAt', '$_postActivityAt'] },
                  '$_congratulationActivityAt',
                  '$_postActivityAt',
                ],
              },
            },
          },
          { $sort: { _lastActivityAt: -1, createdAt: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          { $project: { _id: 1 } },
        ]),
        ForumPost.countDocuments(filter),
      ]);

      const orderedIds = orderedPostIds.map(post => post._id);
      const [loadedPosts, allCongrats] = await Promise.all([
        ForumPost.find({ _id: { $in: orderedIds } }).populate('authorId', 'username role pointsBalance').lean(),
        Congratulation.find({ forumType }).lean(),
      ]);
      const postById = new Map(loadedPosts.map(post => [post._id.toString(), post]));
      const posts = orderedIds.map(id => postById.get(id.toString())).filter(Boolean);
      const congratsByPost = new Map(allCongrats.map(congratulation => [congratulation.originalPostId.toString(), congratulation]));

      const ids = posts.map(p => p._id);
      const [comments, likeData] = await Promise.all([
        Comment.find({ postId: { $in: ids } }).populate('userId', 'username pointsBalance').sort({ createdAt: 1 }).lean(),
        getForumPostLikeData(ids, req),
      ]);

      res.json({
        success: true,
        data: {
          posts: posts.map(p => ({
            ...p,
            content: sanitizeForumPostContent(p.content).html,
            comments: comments.filter(c => c.postId.toString() === p._id.toString()),
            likesCount: likeData.countByPost.get(p._id.toString()) || 0,
            likedByMe: likeData.myPostIds.has(p._id.toString()),
            congratulation: congratsByPost.get(p._id.toString()) || null,
          })),
          pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        },
      });
    } catch (error) {
      next(error);
    }
  };
}

export function createGetForumPostHandler(forumType) {
  return async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));
      }
      const post = await ForumPost.findOne({ _id: req.params.id, forumType })
        .populate('authorId', 'username role pointsBalance')
        .lean();
      if (!post) return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));

      const [comments, congratulation, likeData] = await Promise.all([
        Comment.find({ postId: post._id }).populate('userId', 'username pointsBalance').sort({ createdAt: 1 }).lean(),
        Congratulation.findOne({ originalPostId: post._id }).lean(),
        getForumPostLikeSummary(post._id, req),
      ]);
      res.json({
        success: true,
        data: {
          post: {
            ...post,
            content: sanitizeForumPostContent(post.content).html,
            comments,
            congratulation,
            ...likeData,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };
}

export function createDeleteForumPostHandler(forumType) {
  return async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));
      }
      const post = await ForumPost.findOne({ _id: req.params.id, forumType }).select('_id authorId');
      if (!post) return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));

      await Promise.all([
        Comment.deleteMany({ postId: post._id }),
        PostRevision.deleteMany({ postId: post._id }),
        PostLike.deleteMany({ postId: post._id }),
        GuestPostLike.deleteMany({ postId: post._id }),
        Congratulation.deleteMany({ originalPostId: post._id }),
      ]);
      await ForumPost.deleteOne({ _id: post._id, forumType });
      await AuditLog.create({
        actorUserId: req.user._id,
        targetUserId: post.authorId || undefined,
        action: 'DELETE_FORUM_POST',
        metadata: { forumType, postId: post._id.toString() },
      });

      res.json({ success: true, message: 'Post deleted', data: { postId: post._id } });
    } catch (error) {
      next(error);
    }
  };
}

export function createDeleteForumCommentHandler(forumType) {
  return async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));
      }
      if (!mongoose.isValidObjectId(req.params.commentId)) {
        return next(Object.assign(new Error('Comment not found'), { status: 404, code: 'COMMENT_NOT_FOUND' }));
      }
      const post = await ForumPost.findOne({ _id: req.params.id, forumType }).select('_id');
      if (!post) return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));

      const comment = await Comment.findOne({ _id: req.params.commentId, postId: post._id }).select('_id userId');
      if (!comment) return next(Object.assign(new Error('Comment not found'), { status: 404, code: 'COMMENT_NOT_FOUND' }));

      await Comment.deleteMany({
        postId: post._id,
        $or: [{ _id: comment._id }, { parentCommentId: comment._id }],
      });
      await AuditLog.create({
        actorUserId: req.user._id,
        targetUserId: comment.userId || undefined,
        action: 'DELETE_FORUM_COMMENT',
        metadata: { forumType, postId: post._id.toString(), commentId: comment._id.toString() },
      });

      res.json({ success: true, message: 'Comment deleted', data: { commentId: comment._id } });
    } catch (error) {
      next(error);
    }
  };
}
