export function requireExpertPermission(){
 return (req,_res,next)=>{
  if(!req.user)return next(Object.assign(new Error('Authentication required'),{status:401,code:'UNAUTHORIZED'}));
  if(!['admin','superadmin','expert'].includes(req.user.role)&&!(req.user.role==='user'&&req.user.expertsForumPostingEnabled))return next(Object.assign(new Error('Experts Forum posting permission is required'),{status:403,code:'EXPERT_PERMISSION_REQUIRED'}));
  return next();
 };
}
export default requireExpertPermission;
