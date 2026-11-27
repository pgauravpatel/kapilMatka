import mongoose from 'mongoose';
const stringDigit={type:String,trim:true,default:''};
const schema=new mongoose.Schema({marketId:{type:mongoose.Schema.Types.ObjectId,ref:'Market',required:true,index:true},resultDate:{type:Date,required:true,index:true},sessionId:{type:String,trim:true,index:true},openPanel:stringDigit,jodi:stringDigit,closePanel:stringDigit,openDigit:stringDigit,closeDigit:stringDigit,status:{type:String,enum:['pending','open_declared','completed'],default:'pending',required:true},source:{type:String,trim:true,default:''},sourceUpdatedAt:Date,fetchedAt:Date},{timestamps:true,versionKey:false});
schema.index({marketId:1,resultDate:1,sessionId:1});
export default mongoose.models.MarketResult||mongoose.model('MarketResult',schema);
