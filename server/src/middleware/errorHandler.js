import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { logger } from '../utils/logger.js';
export function errorHandler(error,req,res,_next){let status=error.status||500;let code=error.code||'INTERNAL_SERVER_ERROR';let message=error.message||'Something went wrong';
 if(error instanceof ZodError||code==='VALIDATION_ERROR'){status=400;code='VALIDATION_ERROR';message='Invalid request data'}
 if(error instanceof mongoose.Error.ValidationError){status=400;code='MONGOOSE_VALIDATION_ERROR';message='Invalid model data'}
 if(error?.code===11000){status=409;code='DUPLICATE_KEY';message='A record with that value already exists'}
 if(error instanceof mongoose.Error.CastError&&error.kind==='ObjectId'){status=400;code='INVALID_OBJECT_ID';message='Invalid identifier'}
 if(status>=500)logger.error('Request failed',{method:req.method,path:req.originalUrl,status,code,message});
 const payload={success:false,message:status>=500&&process.env.NODE_ENV==='production'?'Something went wrong':message,code};if(process.env.NODE_ENV==='development'&&error?.details)payload.details=error.details;
 res.status(status).json(payload)
}
export default errorHandler;
