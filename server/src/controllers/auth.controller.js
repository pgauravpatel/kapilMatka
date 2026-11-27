import { registerUser,loginUser,getCurrentUser } from '../services/auth.service.js';

function setAuthCookie(res,token,env){res.cookie('authToken',token,{httpOnly:true,sameSite:'lax',secure:env.NODE_ENV==='production',maxAge:7*24*60*60*1000,path:'/'})}
export async function register(req,res){const result=await registerUser(req.validated.body,req.app.locals.env);setAuthCookie(res,result.token,req.app.locals.env);res.status(201).json({success:true,message:'Registration successful',data:{user:result.user}})}
export async function login(req,res){const result=await loginUser(req.validated.body,req.app.locals.env);setAuthCookie(res,result.token,req.app.locals.env);res.status(200).json({success:true,message:'Login successful',data:{user:result.user}})}
export async function me(req,res){const user=await getCurrentUser(req.user);res.status(200).json({success:true,data:{user}})}
export async function logout(_req,res){res.clearCookie('authToken',{path:'/'});res.status(200).json({success:true,message:'Logged out successfully',data:{}})}
