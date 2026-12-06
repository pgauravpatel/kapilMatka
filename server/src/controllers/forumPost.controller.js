import mongoose from 'mongoose';
import Comment from '../models/Comment.js';
import Congratulation from '../models/Congratulation.js';
import ForumPost from '../models/ForumPost.js';
import PostLike from '../models/PostLike.js';
import { sanitizeForumPostContent } from '../utils/forumPostContent.js';

export function createGetForumPostHandler(forumType) {
  return async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));
      }
      const post = await ForumPost.findOne({ _id: req.params.id, forumType })
        .populate('authorId', 'username role')
        .lean();
      if (!post) return next(Object.assign(new Error('Post not found'), { status: 404, code: 'POST_NOT_FOUND' }));

      const [comments, congratulation, likesCount, likedByMe] = await Promise.all([
        Comment.find({ postId: post._id }).populate('userId', 'username').sort({ createdAt: 1 }).lean(),
        Congratulation.findOne({ originalPostId: post._id }).lean(),
        PostLike.countDocuments({ postId: post._id }),
        req.user ? PostLike.exists({ postId: post._id, userId: req.user._id }) : false,
      ]);
      res.json({
        success: true,
        data: {
          post: {
            ...post,
            content: sanitizeForumPostContent(post.content).html,
            comments,
            congratulation,
            likesCount,
            likedByMe: Boolean(likedByMe),
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };
}