import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function publicUser(user){return {id:user._id.toString(),username:user.username,email:user.email,mobile:user.mobile,role:user.role,expertsForumPostingEnabled:user.expertsForumPostingEnabled,marketId:user.marketId?.toString()||null,status:user.status,pointsBalance:user.pointsBalance}}
function issueToken(user,env){return jwt.sign({sub:user._id.toString(),role:user.role},env.JWT_SECRET,{expiresIn:env.JWT_EXPIRES_IN||'7d'})}

export async function registerUser(body,env){
 const username=body.username.trim();const email=body.email.trim().toLowerCase();const mobile=body.mobile.trim();
 if(await User.findOne({$or:[{username},{email},{mobile}]}))throw Object.assign(new Error('Username, mobile, or email is already registered'),{status:409,code:'DUPLICATE_ACCOUNT'});
 const passwordHash=await bcrypt.hash(body.password,12);
 const user=await User.create({username,email,mobile,passwordHash,role:'user',expertsForumPostingEnabled:false,status:'active'});
 return {user:publicUser(user),token:issueToken(user,env)};
}
export async function loginUser(body,env){
 const username=body.username.trim();const user=await User.findOne({username}).select('+passwordHash');
 if(!user||user.status!=='active'||!(await bcrypt.compare(body.password,user.passwordHash)))throw Object.assign(new Error('Invalid username or password'),{status:401,code:'INVALID_CREDENTIALS'});
 return {user:publicUser(user),token:issueToken(user,env)};
}
export async function getCurrentUser(user){return publicUser(user)}
export const authService={registerUser,loginUser,getCurrentUser};
