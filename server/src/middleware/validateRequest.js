export function validateRequest(schema){return (req,_res,next)=>{const result=schema.safeParse({body:req.body,query:req.query,params:req.params});if(!result.success)return next(Object.assign(new Error('Invalid request data'),{status:400,code:'VALIDATION_ERROR',details:result.error.flatten()}));req.validated=result.data;return next()}};
export default validateRequest;
