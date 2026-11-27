import jwt from 'jsonwebtoken';
import User from '../models/User.js';

async function authenticateUser(req,next,optional){
 try{
  const token=req.cookies?.authToken||req.headers.authorization?.replace(/^Bearer\s+/i,'');
  if(!token)return optional?next():next(Object.assign(new Error('Authentication required'),{status:401,code:'UNAUTHORIZED'}));
  const secret=req.app?.locals?.env?.JWT_SECRET||process.env.JWT_SECRET;
  if(!secret)return next(Object.assign(new Error('Server authentication is not configured'),{status:500,code:'AUTH_CONFIG_ERROR'}));
  const payload=jwt.verify(token,secret);
  const user=await User.findById(payload.sub);
  if(!user||user.status!=='active')return optional?next():next(Object.assign(new Error('Session is invalid or account is inactive'),{status:401,code:'UNAUTHORIZED'}));
  req.user=user;return next();
 }catch(error){if(error?.name==='JsonWebTokenError'||error?.name==='TokenExpiredError')return optional?next():next(Object.assign(new Error('Session has expired or is invalid'),{status:401,code:'UNAUTHORIZED'}));return next(error)}
}
export function authenticate(req,res,next){return authenticateUser(req,next,false)}
export function authenticateOptional(req,res,next){return authenticateUser(req,next,true)}
export default authenticate;
