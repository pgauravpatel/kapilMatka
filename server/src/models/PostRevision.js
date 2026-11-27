import mongoose from 'mongoose';
const schema=new mongoose.Schema({postId:{type:mongoose.Schema.Types.ObjectId,ref:'ForumPost',required:true,index:true},previousContent:{type:String,required:true},newContent:{type:String,required:true},editedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},editNumber:{type:Number,required:true,min:1},editedAt:{type:Date,default:Date.now}},{timestamps:false,versionKey:false});schema.index({postId:1,editedAt:-1});
export default mongoose.models.PostRevision||mongoose.model('PostRevision',schema);
