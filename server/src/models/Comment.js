import mongoose from 'mongoose';
const schema=new mongoose.Schema({postId:{type:mongoose.Schema.Types.ObjectId,ref:'ForumPost',required:true,index:true},userId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},parentCommentId:{type:mongoose.Schema.Types.ObjectId,ref:'Comment',default:null,index:true},content:{type:String,required:true,trim:true}}, {timestamps:true,versionKey:false});schema.index({postId:1,createdAt:-1});
export default mongoose.models.Comment||mongoose.model('Comment',schema);
