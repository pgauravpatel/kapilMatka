import { Router } from 'express';
import { z } from 'zod';
import validateRequest from '../middleware/validateRequest.js';
import authenticate from '../middleware/authenticate.js';
import { register,login,me,logout } from '../controllers/auth.controller.js';

const router=Router();
const registerSchema=z.object({body:z.object({username:z.string().trim().min(3).max(30),mobile:z.string().trim().regex(/^\+?[0-9]{10,15}$/,'Enter a valid mobile number'),email:z.string().trim().email().max(150),password:z.string().min(8).max(72),retype:z.string().min(8).max(72)}).refine(v=>v.password===v.retype,{message:'Passwords do not match',path:['retype']}),query:z.object({}).passthrough(),params:z.object({}).passthrough()});
const loginSchema=z.object({body:z.object({username:z.string().trim().min(1),password:z.string().min(1)}),query:z.object({}).passthrough(),params:z.object({}).passthrough()});
router.post('/register',validateRequest(registerSchema),register);
router.post('/login',validateRequest(loginSchema),login);
router.get('/me',authenticate,me);
router.post('/logout',logout);
export default router;
