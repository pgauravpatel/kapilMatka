import mongoose from 'mongoose';
const schema=new mongoose.Schema({actorUserId:{type:mongoose.Schema.Types.ObjectId,ref:'User'},targetUserId:{type:mongoose.Schema.Types.ObjectId,ref:'User'},action:{type:String,required:true,trim:true},metadata:{type:mongoose.Schema.Types.Mixed,default:{}}}, {timestamps:{createdAt:true,updatedAt:false},versionKey:false});schema.index({actorUserId:1,createdAt:-1});schema.index({targetUserId:1,createdAt:-1});
export default mongoose.models.AuditLog||mongoose.model('AuditLog',schema);
