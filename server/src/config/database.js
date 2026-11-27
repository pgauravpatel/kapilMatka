import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';
import EmailConfiguration from '../models/EmailConfiguration.js';
import EmailOtp from '../models/EmailOtp.js';
import EmailOtpThrottle from '../models/EmailOtpThrottle.js';

export async function connectDatabase(uri){
  if(mongoose.connection.readyState===1)return mongoose.connection;
  try{await mongoose.connect(uri);await Promise.all([EmailConfiguration.init(),EmailOtp.init(),EmailOtpThrottle.init()]);logger.info('MongoDB connected',{database:mongoose.connection.name});return mongoose.connection}
  catch(error){logger.error('MongoDB connection failed',error);throw error}
}
export async function disconnectDatabase(){if(mongoose.connection.readyState!==0)await mongoose.disconnect();logger.info('MongoDB disconnected')}

mongoose.connection.on('disconnected',()=>logger.warn('MongoDB disconnected'));
mongoose.connection.on('error',error=>logger.error('MongoDB connection error',error));
