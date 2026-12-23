import { Router } from 'express';
import validateRequest from '../middleware/validateRequest.js';
import authenticate, { authenticateOptional } from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import ForumPost from '../models/ForumPost.js';
import PostRevision from '../models/PostRevision.js';
import Comment from '../models/Comment.js';
import MarketResult from '../models/MarketResult.js';
import { getIndiaLocalDateKey, isDailyMarketPositionDuplicate, resolveForumPostContent } from '../utils/forumPostComposer.js';
import { createForumPostSchema } from '../validators/forum.validators.js';
import {
  createDeleteForumCommentHandler,
  createDeleteForumPostHandler,
  createGetForumPostHandler,
  createListForumPostsHandler,
} from '../controllers/forumPost.controller.js';
import { setForumPostLike } from '../utils/forumInteractions.js';

const router = Router();

router.get('/', authenticateOptional, createListForumPostsHandler('guessing'));

router.get('/:id', authenticateOptional, createGetForumPostHandler('guessing'));

router.post('/', authenticate, authorizeRole('user','expert','admin','superadmin'), validateRequest(createForumPostSchema), async (req,res,next) => {
  try {
    let content=req.validated.body.content;
    const composition=req.validated.body.composition;
    const isAdmin=['admin','superadmin'].includes(req.user.role);
    if(!composition&&!isAdmin)return next(Object.assign(new Error('Choose a market and position to create a post.'),{status:400,code:'VALIDATION_ERROR'}));
    let dailySlot={};
    if(composition){const result=await resolveForumPostContent(composition,'guessing');if(result.error)return next(Object.assign(new Error(result.error),{status:400,code:'VALIDATION_ERROR'}));content=result.content;if(!isAdmin){const composerDate=getIndiaLocalDateKey();const duplicate=await ForumPost.exists({authorId:req.user._id,composerMarketId:composition.marketId,composerDate,composerPosition:composition.position});if(duplicate)return next(Object.assign(new Error(`You have already posted for this market's ${composition.position} position today.`),{status:409,code:'DAILY_MARKET_POSITION_LIMIT'}));dailySlot={composerMarketId:composition.marketId,composerDate,composerPosition:composition.position};}}
    let post;
    try{post=await ForumPost.create({forumType:'guessing',postType:'user',authorId:req.user._id,authorType:'user',content,marketResultId:req.validated.body.marketResultId||undefined,...dailySlot});}
    catch(error){if(isDailyMarketPositionDuplicate(error))return next(Object.assign(new Error(`You have already posted for this market's ${req.validated.body.composition.position} position today.`),{status:409,code:'DAILY_MARKET_POSITION_LIMIT'}));throw error;}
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

router.delete('/:id', authenticate, authorizeRole('admin','superadmin'), createDeleteForumPostHandler('guessing'));

router.get('/:id/revisions', authenticate, async (req,res,next) => {
  try {
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'});
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    if(post.authorId.toString()!==req.user._id.toString()&&!['admin','superadmin'].includes(req.user.role))return next(Object.assign(new Error('Revision history is restricted'),{status:403,code:'FORBIDDEN'}));
    const revisions=await PostRevision.find({postId:post._id}).sort({editNumber:1}).lean();
    res.json({success:true,data:{revisions}});
  } catch(error){next(error)}
});

router.post('/:id/comments', authenticateOptional, async (req,res,next) => {
  try {
    const content=String(req.body.content||'').trim();
    if(!content)return next(Object.assign(new Error('Comment content is required'),{status:400,code:'VALIDATION_ERROR'}));
    if(content.length>2000)return next(Object.assign(new Error('Comment cannot exceed 2,000 characters'),{status:400,code:'VALIDATION_ERROR'}));
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'});
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    let parentCommentId=req.body.parentCommentId||null;
    if(parentCommentId){
      const parent=await Comment.findById(parentCommentId);
      if(!parent||parent.postId.toString()!==post._id.toString())return next(Object.assign(new Error('Invalid parent comment'),{status:400,code:'INVALID_PARENT'}));
    }
    const comment=await Comment.create({postId:post._id,userId:req.user?._id,displayName:req.user?undefined:'Visitor',parentCommentId,content});
    res.status(201).json({success:true,message:'Comment added',data:{comment}});
  } catch(error){next(error)}
});

router.delete('/:id/comments/:commentId', authenticate, authorizeRole('admin','superadmin'), createDeleteForumCommentHandler('guessing'));

router.put('/:id/likes', authenticateOptional, async (req,res,next) => {
  try {
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'}).select('_id');
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    const result=await setForumPostLike(post._id,req,true);
    res.json({success:true,data:result});
  } catch(error){next(error)}
});

router.delete('/:id/likes', authenticateOptional, async (req,res,next) => {
  try {
    const post=await ForumPost.findOne({_id:req.params.id,forumType:'guessing'}).select('_id');
    if(!post)return next(Object.assign(new Error('Post not found'),{status:404,code:'POST_NOT_FOUND'}));
    const result=await setForumPostLike(post._id,req,false);
    res.json({success:true,data:result});
  } catch(error){next(error)}
});

export default router;
