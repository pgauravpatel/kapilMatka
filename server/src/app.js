import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.routes.js';
import marketRoutes from './routes/market.routes.js';
import resultRoutes from './routes/result.routes.js';
import chartRoutes from './routes/chart.routes.js';
import guessingForumRoutes from './routes/guessingForum.routes.js';
import expertsForumRoutes from './routes/expertsForum.routes.js';
import adminRoutes from './routes/admin.routes.js';
import emailConfigurationRoutes from './routes/emailConfiguration.routes.js';
import rewardRoutes from './routes/reward.routes.js';
import marketOwnerRoutes from './routes/marketOwner.routes.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

export function createApp(env){
 const app=express();
 app.disable('x-powered-by');
 app.use(helmet());
 app.use(cors({origin:env.CLIENT_URL==='*'?true:env.CLIENT_URL.split(',').map(v=>v.trim()),credentials:true}));
 app.use(express.json({limit:'1mb'}));
 app.use(express.urlencoded({extended:true,limit:'1mb'}));
 app.use(cookieParser());
 app.use(morgan(env.NODE_ENV==='production'?'combined':'dev'));
 app.locals.env=env;
 app.get('/api/health',(_req,res)=>res.status(200).json({success:true,message:'SATTA143 API is running',data:{status:'healthy',database:mongoose.connection.readyState===1?'connected':'disconnected'}}));
 app.use('/api/auth',authRoutes);app.use('/api/markets',marketRoutes);app.use('/api/market-owner',marketOwnerRoutes);app.use('/api/results',resultRoutes);app.use('/api/charts',chartRoutes);app.use('/api/guessing-forum',guessingForumRoutes);app.use('/api/experts-forum',expertsForumRoutes);app.use('/api/admin/email-configuration',emailConfigurationRoutes);app.use('/api/admin',adminRoutes);app.use('/api/rewards',rewardRoutes);
 app.use(notFound);app.use(errorHandler);return app;
}
export default createApp;
