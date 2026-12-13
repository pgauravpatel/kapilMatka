import { Router } from 'express';
import validateRequest from '../middleware/validateRequest.js';
import authenticate, { authenticateOptional } from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import ForumPost from '../models/ForumPost.js';
import PostRevision from '../models/PostRevision.js';
import Comment from '../models/Comment.js';
import MarketResult from '../models/MarketResult.js';
import Congratulation from '../models/Congratulation.js';
import { createForumPostSchema } from '../validators/forum.validators.js';
import { sanitizeForumPostContent } from '../utils/forumPostContent.js';
import PostLike from '../models/PostLike.js';
import { createGetForumPostHandler } from '../controllers/forumPost.controller.js';

const router = Router();

router.get('/', authenticateOptional, async (req,res,next) => {
  try {
    const page=Math.max(1,Number(req.query.page)||1);
    const limit=Math.min(50,Math.max(1,Number(req.query.limit)||20));
    const filter={forumType:'guessing'};
    if(req.query.mine==='true'){
      if(!req.user)return next(Object.assign(new Error('Authentication required'),{status:401,code:'UNAUTHORIZED'}));
      filter.authorId=req.user._id;
      filter.postType='user';
    }
    const [posts,total]=await Promise.all([
      ForumPost.find(filter).populate('authorId','username role').sort({createdAt:-1}).skip((page-1)*limit).limit(limit).lean(),
      ForumPost.countDocuments(filter)
    ]);
    const ids=posts.map(p=>p._id);
    const [comments,congrats,likeCounts,myLikes]=await Promise.all([
      Comment.find({postId:{$in:ids}}).populate('userId','username').sort({createdAt:1}).lean(),
      Congratulation.find({originalPostId:{$in:ids}}).lean(),
      PostLike.aggregate([{$match:{postId:{$in:ids}}},{$group:{_id:'$postId',count:{$sum:1}}}]),
      req.user?PostLike.distinct('postId',{postId:{$in:ids},userId:req.user._id}):Promise.resolve([])
    ]);
    const likeCountsByPost=new Map(likeCounts.map(item=>[item._id.toString(),item.count]));
    const myLikedPostIds=new Set(myLikes.map(id=>id.toString()));
    res.json({success:true,data:{posts:posts.map(p=>({...p,content:sanitizeForumPostContent(p.content).html,comments:comments.filter(c=>c.postId.toString()===p._id.toString()),likesCount:likeCountsByPost.get(p._id.toString())||0,likedByMe:myLikedPostIds.has(p._id.toString()),congratulation:congrats.find(c=>c.originalPostId.toString()===p._id.toString())||null})),pagination:{page,limit,total,pages:Math.ceil(total/limit)}}});
  } catch(error){next(error)}
});

router.get('/:id', authenticateOptional, createGetForumPostHandler('guessing'));

router.post('/', authenticate, authorizeRole('user','expert','admin','superadmin'), validateRequest(createForumPostSchema), async (req,res,next) => {
  try {
    const post=await ForumPost.create({forumType:'guessing',postType:'user',authorId:req.user._id,authorType:'user',content:req.validated.body.content,marketResultId:req.validated.body.marketResultId||undefined});
    res.status(201).json({success:true,message:'Post created',data:{post}});
  } catch(error){next(error)}
});

router.patch('/:id', authenticate, validateRequest(createForumPostSchema), async (req,res,next) => {
  try {
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'});
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    if(post.authorId.toString()!==req.user._id.toString()&&!['admin','superadmin'].includes(req.user.role))return next(Object.assign(new Error('You can edit only your own post'),{status:403,code:'FORBIDDEN'}));
    if(post.editCount>=1)return next(Object.assign(new Error('A post can be edited only once'),{status:409,code:'EDIT_LIMIT_REACHED'}));
    if(post.marketResultId){const result=await MarketResult.findById(post.marketResultId);if(result&&result.status==='completed')return next(Object.assign(new Error('Editing is disabled after result declaration'),{status:409,code:'RESULT_DECLARED'}));}
    await PostRevision.create({postId:post._id,previousContent:post.content,newContent:req.validated.body.content,editedBy:req.user._id,editNumber:1});
    post.content=req.validated.body.content;post.editCount=1;await post.save();
    res.json({success:true,message:'Post updated',data:{post}});
  } catch(error){next(error)}
});

router.get('/:id/revisions', authenticate, async (req,res,next) => {
  try {
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'});
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    if(post.authorId.toString()!==req.user._id.toString()&&!['admin','superadmin'].includes(req.user.role))return next(Object.assign(new Error('Revision history is restricted'),{status:403,code:'FORBIDDEN'}));
    const revisions=await PostRevision.find({postId:post._id}).sort({editNumber:1}).lean();
    res.json({success:true,data:{revisions}});
  } catch(error){next(error)}
});

router.post('/:id/comments', authenticate, async (req,res,next) => {
  try {
    const content=String(req.body.content||'').trim();
    if(!content)return next(Object.assign(new Error('Comment content is required'),{status:400,code:'VALIDATION_ERROR'}));
    const post=await ForumPost.findById(req.params.id);
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    let parentCommentId=req.body.parentCommentId||null;
    if(parentCommentId){
      const parent=await Comment.findById(parentCommentId);
      if(!parent||parent.postId.toString()!==post._id.toString())return next(Object.assign(new Error('Invalid parent comment'),{status:400,code:'INVALID_PARENT'}));
    }
    const comment=await Comment.create({postId:post._id,userId:req.user._id,parentCommentId,content});
    res.status(201).json({success:true,message:'Comment added',data:{comment}});
  } catch(error){next(error)}
});

router.put('/:id/likes', authenticate, async (req,res,next) => {
  try {
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'}).select('_id');
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    try { await PostLike.create({postId:post._id,userId:req.user._id}); }
    catch(error) { if(error?.code!==11000)throw error; }
    const likesCount=await PostLike.countDocuments({postId:post._id});
    res.json({success:true,data:{liked:true,likesCount}});
  } catch(error){next(error)}
});

router.delete('/:id/likes', authenticate, async (req,res,next) => {
  try {
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'}).select('_id');
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    await PostLike.deleteOne({postId:post._id,userId:req.user._id});
    const likesCount=await PostLike.countDocuments({postId:post._id});
    res.json({success:true,data:{liked:false,likesCount}});
  } catch(error){next(error)}
});

export default router;
