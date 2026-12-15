import mongoose from 'mongoose';
const schema=new mongoose.Schema({postId:{type:mongoose.Schema.Types.ObjectId,ref:'ForumPost',required:true,index:true},userId:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},displayName:{type:String,default:null,trim:true,maxlength:40},parentCommentId:{type:mongoose.Schema.Types.ObjectId,ref:'Comment',default:null,index:true},content:{type:String,required:true,trim:true,maxlength:2000}}, {timestamps:true,versionKey:false});schema.index({postId:1,createdAt:-1});
export default mongoose.models.Comment||mongoose.model('Comment',schema);
