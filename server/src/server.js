import http from 'node:http';
import { loadEnv } from './config/env.js';
import { connectDatabase,disconnectDatabase } from './config/database.js';
import createApp from './app.js';
import { logger } from './utils/logger.js';
import { startLiveResultWatcher } from './workers/liveResultWatcher.js';
import { startWeeklyChartWatcher } from './workers/weeklyChartWatcher.js';
import { startMarketChartWatcher } from './workers/marketChartWatcher.js';
import User from './models/User.js';

async function start(){
 let env;
 try{
  env=loadEnv();
  await connectDatabase(env.MONGODB_URI);
  const migration=await User.updateMany({role:'user',expertsForumPostingEnabled:true},{$set:{role:'expert'}});
  if(migration.modifiedCount)logger.info('Existing expert permissions migrated to Expert role',{count:migration.modifiedCount});
 }catch(error){
  logger.error('Server startup failed',error);
  try{await disconnectDatabase()}catch(disconnectError){logger.error('Database disconnect after startup failure failed',disconnectError)}
  process.exitCode=1;
  return;
 }
 const stopLiveResultWatcher=startLiveResultWatcher({intervalMs:env.LIVE_RESULT_POLL_INTERVAL_MS});
 const stopWeeklyChartWatcher=startWeeklyChartWatcher();
 const stopMarketChartWatcher=startMarketChartWatcher();
 const app=createApp(env);const server=http.createServer(app);
 server.listen(env.PORT,()=>logger.info('Kapil-Matka server started',{port:env.PORT,environment:env.NODE_ENV}));
 server.on('error',error=>{logger.error('HTTP server error',error);process.exitCode=1});
 let shuttingDown=false;const shutdown=async(signal)=>{if(shuttingDown)return;shuttingDown=true;stopLiveResultWatcher();stopWeeklyChartWatcher();stopMarketChartWatcher();logger.info('Graceful shutdown started',{signal});server.close(async error=>{if(error)logger.error('HTTP server shutdown error',error);await disconnectDatabase();process.exit(error?1:0)});setTimeout(()=>process.exit(1),10000).unref()};
 process.once('SIGTERM',()=>shutdown('SIGTERM'));process.once('SIGINT',()=>shutdown('SIGINT'));
}
start();
