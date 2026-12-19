import { Router } from 'express';
import mongoose from 'mongoose';
import authenticate from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import ForumPost from '../models/ForumPost.js';
import User from '../models/User.js';
import Congratulation from '../models/Congratulation.js';
import RewardTransaction from '../models/RewardTransaction.js';
import AuditLog from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEKLY_TOP_MIN_POINTS = 100;
export const WEEKLY_TOP_LIMIT = 5;

export function getWeeklyLeaderboardWindow(now = new Date()) {
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const daysSinceMonday = (istNow.getUTCDay() + 6) % 7;
  const currentMondayIstAsUtc = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate() - daysSinceMonday,
  );
  const weekStart = new Date(currentMondayIstAsUtc - 7 * DAY_MS - IST_OFFSET_MS);
  const weekEnd = new Date(currentMondayIstAsUtc - IST_OFFSET_MS);
  return {
    weekStart,
    weekEnd,
    weekEndDisplay: new Date(weekEnd.getTime() - 1),
    announcedAt: weekEnd,
  };
}

const router=Router();
router.get('/weekly-top',async(req,res,next)=>{
 try{
  const forumType=req.query.forumType==='guessing'?'guessing':'experts';
  if(req.query.forumType&&!['experts','guessing'].includes(req.query.forumType)){
   return next(Object.assign(new Error('forumType must be experts or guessing'),{status:400,code:'VALIDATION_ERROR'}));
  }
  const {weekStart,weekEnd,weekEndDisplay,announcedAt}=getWeeklyLeaderboardWindow();
  const rows=await Congratulation.aggregate([
   {$match:{forumType,createdAt:{$gte:weekStart,$lt:weekEnd}}},
   {$group:{_id:'$recipientUserId',points:{$sum:'$points'},lastAwardedAt:{$max:'$createdAt'}}},
   {$match:{points:{$gte:WEEKLY_TOP_MIN_POINTS}}},
   {$sort:{points:-1,lastAwardedAt:1,_id:1}},
   {$limit:WEEKLY_TOP_LIMIT},
  ]);
  const userIds=rows.map(row=>row._id);
  const users=userIds.length?await User.find({_id:{$in:userIds}}).select('username').lean():[];
  const usernameById=new Map(users.map(user=>[user._id.toString(),user.username]));
  const leaders=rows
   .filter(row=>usernameById.has(row._id.toString()))
   .map((row,index)=>({
    rank:index+1,
    userId:row._id,
    username:usernameById.get(row._id.toString()),
    points:row.points,
   }));
  res.json({
   success:true,
   data:{
    forumType,
    minPoints:WEEKLY_TOP_MIN_POINTS,
    reward:'500rs Game Play',
    weekStart,
    weekEnd,
    weekEndDisplay,
    announcedAt,
    leaders,
   },
  });
 }catch(e){next(e)}
});
router.get('/history',authenticate,async(req,res,next)=>{try{const transactions=await RewardTransaction.find({userId:req.user._id}).populate('originalPostId','forumType content').sort({createdAt:-1}).lean();res.json({success:true,data:{pointsBalance:req.user.pointsBalance,transactions}})}catch(e){next(e)}});
router.post('/congratulate',authenticate,authorizeRole('admin','superadmin'),async(req,res,next)=>{
 const {postId,message,points}=req.body||{};
 if(!mongoose.isValidObjectId(postId))return next(Object.assign(new Error('Invalid post ID'),{status:400,code:'INVALID_OBJECT_ID'}));
 if(typeof message!=='string'||!message.trim()||message.trim().length>1000)return next(Object.assign(new Error('Enter a message of 1,000 characters or fewer'),{status:400,code:'VALIDATION_ERROR'}));
 if(!Number.isInteger(points)||points<=0)return next(Object.assign(new Error('Points must be a positive integer'),{status:400,code:'VALIDATION_ERROR'}));
 let congratulation;
 let transaction;
 let pointsAwarded=false;
 let auditCreated=false;
 try{
  const post=await ForumPost.findById(postId);
  if(!post||!post.authorId)throw Object.assign(new Error('Post or post owner not found'),{status:404,code:'POST_NOT_FOUND'});
  const existing=await Congratulation.findOne({originalPostId:post._id});
  if(existing)throw Object.assign(new Error('This post has already received a reward'),{status:409,code:'DUPLICATE_REWARD'});
  congratulation=await Congratulation.create({originalPostId:post._id,forumType:post.forumType,recipientUserId:post.authorId,awardedByUserId:req.user._id,message:message.trim(),points});
  transaction=await RewardTransaction.create({userId:post.authorId,originalPostId:post._id,congratulationId:congratulation._id,type:'congratulation',points,createdBy:req.user._id});
  const pointsResult=await User.updateOne({_id:post.authorId},{$inc:{pointsBalance:points}});
  if(pointsResult.matchedCount!==1)throw Object.assign(new Error('Post owner was not found while awarding points'),{status:404,code:'USER_NOT_FOUND'});
  pointsAwarded=true;
  await AuditLog.create({actorUserId:req.user._id,targetUserId:post.authorId,action:'CONGRATULATE_POST',metadata:{postId:post._id.toString(),congratulationId:congratulation._id.toString(),points,message:message.trim()}});
  auditCreated=true;
  res.status(201).json({success:true,message:'Congratulation added and reward granted',data:{congratulation,transaction}});
 }catch(e){
  const rollback=[];
  if(auditCreated)rollback.push(AuditLog.deleteOne({'metadata.congratulationId':congratulation._id.toString(),action:'CONGRATULATE_POST'}));
  if(pointsAwarded)rollback.push(User.updateOne({_id:congratulation.recipientUserId},{$inc:{pointsBalance:-points}}));
  if(transaction)rollback.push(RewardTransaction.deleteOne({_id:transaction._id}));
  if(congratulation)rollback.push(Congratulation.deleteOne({_id:congratulation._id}));
  const rollbackResults=await Promise.allSettled(rollback);
  const rollbackFailures=rollbackResults.filter(result=>result.status==='rejected');
  if(rollbackFailures.length)logger.error('Congratulation reward rollback failed',{postId,failures:rollbackFailures.map(result=>result.reason?.message||String(result.reason))});
  if(e?.code===11000)return next(Object.assign(new Error('This post has already received a reward'),{status:409,code:'DUPLICATE_REWARD'}));
  next(e);
 }
});
export default router;
