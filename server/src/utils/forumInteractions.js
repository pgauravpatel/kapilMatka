import GuestPostLike from '../models/GuestPostLike.js';
import PostLike from '../models/PostLike.js';

const visitorIdPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

export function getForumVisitorId(req) {
  const visitorId = req.get('X-Forum-Visitor-Id');
  return visitorIdPattern.test(visitorId || '') ? visitorId.toLowerCase() : null;
}

export async function getForumPostLikeData(postIds, req) {
  const visitorId = getForumVisitorId(req);
  const [userCounts, visitorCounts, myPostIds] = await Promise.all([
    PostLike.aggregate([
      { $match: { postId: { $in: postIds } } },
      { $group: { _id: '$postId', count: { $sum: 1 } } },
    ]),
    GuestPostLike.aggregate([
      { $match: { postId: { $in: postIds } } },
      { $group: { _id: '$postId', count: { $sum: 1 } } },
    ]),
    req.user
      ? PostLike.distinct('postId', { postId: { $in: postIds }, userId: req.user._id })
      : visitorId
        ? GuestPostLike.distinct('postId', { postId: { $in: postIds }, visitorId })
        : Promise.resolve([]),
  ]);
  const countByPost = new Map();
  for (const item of [...userCounts, ...visitorCounts]) {
    const postId = item._id.toString();
    countByPost.set(postId, (countByPost.get(postId) || 0) + item.count);
  }
  return {
    countByPost,
    myPostIds: new Set(myPostIds.map(id => id.toString())),
  };
}

export async function getForumPostLikeSummary(postId, req) {
  const visitorId = getForumVisitorId(req);
  const [userCount, visitorCount, likedByMe] = await Promise.all([
    PostLike.countDocuments({ postId }),
    GuestPostLike.countDocuments({ postId }),
    req.user
      ? PostLike.exists({ postId, userId: req.user._id })
      : visitorId
        ? GuestPostLike.exists({ postId, visitorId })
        : Promise.resolve(false),
  ]);
  return { likesCount: userCount + visitorCount, likedByMe: Boolean(likedByMe) };
}

export async function setForumPostLike(postId, req, liked) {
  const visitorId = getForumVisitorId(req);
  if (!req.user && !visitorId) {
    throw Object.assign(new Error('Unable to identify this visitor. Refresh the page and try again.'), {
      status: 400,
      code: 'VISITOR_ID_REQUIRED',
    });
  }

  const model = req.user ? PostLike : GuestPostLike;
  const identity = req.user ? { userId: req.user._id } : { visitorId };
  if (liked) {
    try {
      await model.create({ postId, ...identity });
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
  } else {
    await model.deleteOne({ postId, ...identity });
  }

  const [userCount, visitorCount] = await Promise.all([
    PostLike.countDocuments({ postId }),
    GuestPostLike.countDocuments({ postId }),
  ]);
  return { liked, likesCount: userCount + visitorCount };
}