import mongoose from 'mongoose';
import Comment from '../models/Comment.js';
import Congratulation from '../models/Congratulation.js';
import ForumPost from '../models/ForumPost.js';
import { sanitizeForumPostContent } from '../utils/forumPostContent.js';
import { getForumPostLikeSummary } from '../utils/forumInteractions.js';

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