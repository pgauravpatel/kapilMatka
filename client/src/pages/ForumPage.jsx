import { lazy,Suspense,useCallback,useEffect,useRef,useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import api,{apiError} from '../services/api';
import Modal from '../components/common/Modal';
import Pagination from '../components/common/Pagination';
import EditorLoadBoundary from '../components/common/EditorLoadBoundary';
import { getForumPostEditorContent, getForumPostText, getForumPostValidationError } from '../utils/forumPostValidation';
import ForumRulesPanel from './ForumRulesPanel';
import './ForumPage.css';

const RichTextEditor=lazy(()=>import('../components/common/RichTextEditor'));

function TrashIcon(){
 return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <path d="M3 6h18"/>
  <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
  <path d="M10 11v6"/>
  <path d="M14 11v6"/>
 </svg>;
}

function AddFieldIcon(){return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg>}
function RemoveFieldIcon(){return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M3 10h14"/></svg>}

function formatIndiaDate(value){
 if(!value)return '';
 return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(value));
}

export default function ForumPage({experts=false}){
 const {user}=useAuth();const endpoint=experts?'experts-forum':'guessing-forum';
 const [posts,setPosts]=useState([]);const [page,setPage]=useState(1);const [pages,setPages]=useState(1);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 const [myPosts,setMyPosts]=useState(false);
 const requestedSharedPost=useRef(null);const scrolledSharedPost=useRef(null);
 const [composer,setComposer]=useState(false);const [actionError,setActionError]=useState('');const [copiedPostId,setCopiedPostId]=useState(null);
 const [composerMarkets,setComposerMarkets]=useState([]);const [composerLimits,setComposerLimits]=useState({ankLimit:10,jodiLimit:10,panelLimit:10});
 const [composerForm,setComposerForm]=useState({marketId:'',position:'open',ank:[''],jodi:[''],panel:[''],details:'',detailsText:''});
 const [commentPost,setCommentPost]=useState(null);const [commentText,setCommentText]=useState('');const [commentError,setCommentError]=useState('');
 const [congrat,setCongrat]=useState(null);const [rewardMessage,setRewardMessage]=useState('');const [rewardPoints,setRewardPoints]=useState('10');
 const [likingPosts,setLikingPosts]=useState({});
 const [deleteTarget,setDeleteTarget]=useState(null);const [deleting,setDeleting]=useState(false);const [deleteError,setDeleteError]=useState('');
 const [weeklyTop,setWeeklyTop]=useState(null);
 useEffect(()=>{
  if(!experts)return undefined;
  let active=true;
  api.get('/rewards/weekly-top',{params:{forumType:'experts'}})
   .then(res=>{if(active)setWeeklyTop(res.data.data)})
   .catch(()=>{if(active)setWeeklyTop(null)});
  return()=>{active=false};
 },[experts]);
 const load=useCallback(async()=>{setLoading(true);setError('');try{const res=await api.get(`/${endpoint}`,{params:{page,limit:20,...(myPosts?{mine:'true'}:{})}});setPosts(res.data.data.posts||[]);setPages(res.data.data.pagination?.pages||1)}catch(e){setError(apiError(e))}finally{setLoading(false)}},[endpoint,myPosts,page]);
 useEffect(()=>{load()},[load]);
 useEffect(()=>{let active=true;Promise.all([api.get('/markets'),api.get(`/forum-composer-settings/${experts?'experts':'guessing'}`)]).then(([marketResponse,settingsResponse])=>{if(!active)return;const availableMarkets=marketResponse.data.data.markets||[];setComposerMarkets(availableMarkets);setComposerLimits(settingsResponse.data.data.settings)}).catch(e=>{if(active)setActionError(apiError(e))});return()=>{active=false}},[experts]);
 useEffect(()=>{
  if(loading)return;
  const fragment=window.location.hash.slice(1);
  if(!fragment.startsWith('post-'))return;
  let postId;
  try{postId=decodeURIComponent(fragment.slice(5))}catch{return}
  if(!/^[a-f\d]{24}$/i.test(postId))return;
  const postElement=document.getElementById(`post-${postId}`);
  if(postElement){
   if(scrolledSharedPost.current!==postId){postElement.scrollIntoView({behavior:'smooth',block:'start'});scrolledSharedPost.current=postId}
   return;
  }
  if(requestedSharedPost.current===postId)return;
  requestedSharedPost.current=postId;
  api.get(`/${endpoint}/${postId}`).then(response=>{
   const sharedPost=response.data.data.post;
   setPosts(current=>current.some(post=>post._id===sharedPost._id)?current:[sharedPost,...current]);
  }).catch(()=>{});
 },[endpoint,loading,posts]);
 const canPost=experts?(user&&(['admin','superadmin','expert'].includes(user.role)||(user.role==='user'&&user.expertsForumPostingEnabled))):!!user&&user.role!=='marketOwner';
 const canManagePosts=['admin','superadmin'].includes(user?.role);
 const submitPost=async()=>{setActionError('');const market=composerMarkets.find(item=>String(item.id||item._id)===String(composerForm.marketId));if(!market){setActionError('Choose a market.');return}const limits=[['ank',composerLimits.ankLimit,1],['jodi',composerLimits.jodiLimit,2],['panel',composerLimits.panelLimit,3]];const composition={marketId:composerForm.marketId,position:composerForm.position,ank:composerForm.ank.filter(Boolean),jodi:composerForm.position==='open'?composerForm.jodi.filter(Boolean):[],panel:composerForm.panel.filter(Boolean),details:composerForm.details};for(const[field,limit,digits]of limits){if(field==='jodi'&&composerForm.position!=='open')continue;const values=composition[field];if((limit>0&&values.length===0)||values.length>limit||values.some(value=>new RegExp(`^\\d{${digits}}$`).test(value)===false)){setActionError(`${field[0].toUpperCase()}${field.slice(1)} fields need ${digits} digit${digits===1?'':'s'} each, with no more than ${limit} field${limit===1?'':'s'}.`);return}}const completeText=[market.name,composerForm.position,composition.ank.join('---'),composition.jodi.join('---'),composition.panel.join('---'),composerForm.detailsText].filter(Boolean).join('\n');const validationError=getForumPostValidationError(completeText);if(validationError){setActionError(validationError);return}const escapeHtml=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[character]);const content=[`<p style="text-align:center"><strong>${escapeHtml(market.name)}</strong></p>`,`<p style="text-align:center">${composerForm.position==='open'?'Open':'Close'}</p>`,...limits.map(([field])=>composition[field].length?`<p style="text-align:center">${composition[field].join('---')}</p>`:'') ,composerForm.details].join('');try{await api.post(`/${endpoint}`,{content,composition});setComposer(false);await load()}catch(e){setActionError(apiError(e))}};
 const openComposer=()=>{setActionError('');setComposerForm({marketId:composerMarkets[0]?.id||'',position:'open',ank:[''],jodi:[''],panel:[''],details:'',detailsText:''});setComposer(true)};
 const updateNumberField=(field,index,value,digits)=>{if(value!==''&&!new RegExp(`^\\d{0,${digits}}$`).test(value))return;setComposerForm(current=>({...current,[field]:current[field].map((entry,itemIndex)=>itemIndex===index?value:entry)}))};
 const addNumberField=(field,limit)=>setComposerForm(current=>current[field].length>=limit?current:{...current,[field]:[...current[field],'']});
 const removeNumberField=(field,index)=>setComposerForm(current=>({...current,[field]:current[field].length===1?['']:current[field].filter((_,itemIndex)=>itemIndex!==index)}));
 const sharePost=async post=>{setActionError('');const postUrl=new URL('/',window.location.origin);postUrl.searchParams.set('forum',experts?'experts':'guessing');postUrl.searchParams.set('post',post._id);const postText=getForumPostText(post.content);if(navigator.share){try{await navigator.share({title:`Kapil Matka | ${experts?'Experts':'Guessing'} Forum`,text:postText,url:postUrl.toString()})}catch(error){if(error.name!=='AbortError')setActionError('Unable to share this post.')}return}try{await navigator.clipboard.writeText(`${postText}\n\n${postUrl.toString()}`);setCopiedPostId(post._id)}catch{setActionError('Sharing is unavailable in this browser.')}};
 const openComment=post=>{setCommentPost(post);setCommentText('');setCommentError('')};
 const submitComment=async()=>{setCommentError('');if(!commentText.trim()){setCommentError('Comment content is required.');return}try{await api.post(`/${endpoint}/${commentPost._id}/comments`,{content:commentText.trim()});setCommentText('');await load()}catch(e){setCommentError(apiError(e))}};
 const toggleLike=async post=>{setLikingPosts(current=>({...current,[post._id]:true}));try{const res=post.likedByMe?await api.delete(`/${endpoint}/${post._id}/likes`):await api.put(`/${endpoint}/${post._id}/likes`);setPosts(current=>current.map(item=>item._id===post._id?{...item,...res.data.data}:item))}catch(e){setActionError(apiError(e))}finally{setLikingPosts(current=>({...current,[post._id]:false}))}};
 const submitReward=async()=>{setActionError('');if(!rewardMessage.trim()||rewardMessage.trim().length>1000||!Number.isInteger(Number(rewardPoints))||Number(rewardPoints)<=0){setActionError('Enter a message of 1,000 characters or fewer and positive whole-number points.');return}try{await api.post('/rewards/congratulate',{postId:congrat._id,message:rewardMessage.trim(),points:Number(rewardPoints)});setCongrat(null);setRewardMessage('');await load()}catch(e){setActionError(apiError(e))}};
 const requestDeletePost=postId=>{setDeleteError('');setDeleteTarget({type:'post',postId})};
 const requestDeleteComment=(postId,commentId)=>{setDeleteError('');setDeleteTarget({type:'comment',postId,commentId})};
 const closeDeleteModal=()=>{if(!deleting){setDeleteTarget(null);setDeleteError('')}};
 const confirmDelete=async()=>{
  if(!deleteTarget||deleting)return;
  setDeleting(true);setDeleteError('');
  try{
   if(deleteTarget.type==='post'){
    await api.delete(`/${endpoint}/${deleteTarget.postId}`);
    if(commentPost?._id===deleteTarget.postId)setCommentPost(null);
    const shouldStepBack=posts.length===1&&page>1;
    setPosts(current=>current.filter(item=>item._id!==deleteTarget.postId));
    setDeleteTarget(null);
    if(shouldStepBack)setPage(current=>Math.max(1,current-1));
    else await load();
   }else{
    await api.delete(`/${endpoint}/${deleteTarget.postId}/comments/${deleteTarget.commentId}`);
    setPosts(current=>current.map(item=>item._id===deleteTarget.postId?{...item,comments:(item.comments||[]).filter(c=>c._id!==deleteTarget.commentId&&c.parentCommentId!==deleteTarget.commentId)}:item));
    setDeleteTarget(null);
   }
  }catch(e){setDeleteError(apiError(e))}finally{setDeleting(false)}
 };
 const scrollToTop=()=>window.scrollTo({top:0,behavior:'smooth'});
 const scrollToBottom=()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'smooth'});
 return <div className="page-wrap forum-page">
 <section className="forum-hero">
  <div className="forum-hero-copy">
   <span className="forum-brand-kicker">SATTA Guessing <span aria-hidden="true">•</span> KAPIL MATKA</span>
   <h1>{experts?'Experts Forum':'Guessing Forum'}</h1>
   <p className="forum-hero-tagline">Kalyan matka result satta matka guessing forum all satta bazar guessing</p>
   <p>{experts?'Share expert analysis and market discussions with the community.':'Join the community to share your guesses and discuss the markets.'}</p>
  </div>
  <div className="forum-hero-actions">
   {!user&&<div className="nav-auth-actions"><Link className="secondary-btn" to="/login">Login</Link><Link className="primary-btn" to="/register">Register</Link></div>}
   {canPost&&<button className="primary-btn forum-create-btn" onClick={openComposer}>Create Post</button>}
  </div>
 </section>
 {experts&&(
  <section className="expert-top5-card" aria-label="Weekly Top 5 Guessers">
   <div className="expert-top5-header">
    <div>
     <span className="expert-top5-kicker">Updated Every Monday • ₹500 Free Game Play</span>
     <h2>🏆 Weekly Top 5 Guessers</h2>
     {weeklyTop?.weekStart&&weeklyTop?.weekEndDisplay&&(
      <p className="expert-top5-dates">Week: {formatIndiaDate(weeklyTop.weekStart)} – {formatIndiaDate(weeklyTop.weekEndDisplay)} • Min {weeklyTop.minPoints??100} points required</p>
     )}
    </div>
    <span className="expert-top5-prize">₹500 Game Play</span>
   </div>
   <ol className="expert-top5-list">
    {[1,2,3,4,5].map(rank=>{
     const leader=weeklyTop?.leaders?.find(entry=>entry.rank===rank);
     return <li className={`expert-top5-row${leader?' has-winner':''}`} key={rank}>
      <span className="expert-top5-rank">{rank}</span>
      {leader
       ?<><b className="expert-top5-name">{leader.username}</b><span className="expert-top5-points">{leader.points} pts</span></>
       :<><span className="expert-top5-empty">Open slot (Min 100 pts required)</span></>}
     </li>;
    })}
   </ol>
  </section>
 )}
 <ForumRulesPanel experts={experts}/>
 <nav className="forum-feed-toolbar" aria-label="Forum feed controls">
  <Link className="forum-feed-home" to="/">← Go To Home</Link>
  <button type="button" className="forum-feed-refresh" onClick={load} disabled={loading}><span aria-hidden="true">↻</span> Refresh</button>
  {user&&<button type="button" className={`forum-my-posts${myPosts?' is-active':''}`} aria-pressed={myPosts} onClick={()=>{setPage(1);setMyPosts(value=>!value)}}>My Posts</button>}
 </nav>
 {error&&<div className="panel error-text">{error} <button className="secondary-btn" onClick={load}>Retry</button></div>}{actionError&&<div className="panel error-text">{actionError}</div>}
 {loading?<div className="panel">Loading posts...</div>:posts.map(p=>{
  const comments=p.comments||[];
  const latestComment=comments[comments.length-1];
  return <article className="forum-card" id={`post-${p._id}`} key={p._id}>
    <div className="forum-post-header"><h4>{p.authorId?.username||'System'}</h4><p>{p.authorId&&` Point: ${p.authorId.pointsBalance??0}`}</p><div className="forum-post-header-meta"><h5>{new Date(p.createdAt).toLocaleString()}</h5>{canManagePosts&&<button type="button" className="forum-delete-icon-btn" aria-label="Delete post" title="Delete post" onClick={()=>requestDeletePost(p._id)}><TrashIcon/></button>}</div></div>
   {p.postType==='system_result'&&<b style={{color:'#087cff'}}>System Result Post</b>}
   <div className="forum-post-content" dangerouslySetInnerHTML={{__html:p.content}}/>
   {p.congratulation&&<div className="protected-note forum-reward-note"><b>Congratulation</b><p>{p.congratulation.message}</p><b>Reward: {p.congratulation.points} points</b></div>}
   {latestComment&&<div className="forum-latest-comment"><div className="forum-latest-comment-body"><b>{latestComment.displayName||(latestComment.userId?`${latestComment.userId.username} (Reward Point: ${latestComment.userId.pointsBalance??0})`:'Visitor')}</b><span>{latestComment.content}</span></div>{canManagePosts&&<button type="button" className="forum-delete-icon-btn" aria-label="Delete comment" title="Delete comment" onClick={()=>requestDeleteComment(p._id,latestComment._id)}><TrashIcon/></button>}</div>}
   <footer className="forum-post-footer">
    <div className="forum-footer-group">
     <button
      type="button"
      aria-pressed={!!p.likedByMe}
      className={`forum-footer-btn forum-footer-like${p.likedByMe?' is-liked':''}`}
      disabled={likingPosts[p._id]}
      onClick={()=>toggleLike(p)}
     >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
       <path strokeLinecap="round" strokeLinejoin="round" d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14zM7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"/>
      </svg>
      <span>{p.likedByMe?'Liked':'Like'}</span>
      <span className="forum-num-chip">{p.likesCount||0}</span>
     </button>
     <button
      type="button"
      className="forum-footer-btn forum-footer-comment"
      onClick={()=>openComment(p)}
     >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
       <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
      </svg>
      <span>Comment</span>
      <span className="forum-num-chip">{comments.length}</span>
     </button>
     <button
      type="button"
      className="forum-footer-btn forum-footer-share"
      onClick={()=>sharePost(p)}
     >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
       <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/>
      </svg>
      <span>{copiedPostId===p._id?'Copied':'Share'}</span>
     </button>
     {user&&canManagePosts&&p.postType==='user'&&p.authorId&&String(p.authorId._id||p.authorId)!==String(user.id)&&(p.congratulation?<span className="forum-rewarded">Rewarded</span>:<button type="button" className="forum-footer-btn forum-congratulate-btn" onClick={()=>{setCongrat(p);setRewardMessage('');setRewardPoints('10');setActionError('')}}>Congratulate</button>)}
    </div>
    <div className="forum-footer-nav">
     <button type="button" className="forum-footer-nav-btn" title="Jump to Top" onClick={scrollToTop}>
      <span>Top</span>
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
       <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7"/>
      </svg>
     </button>
     <button type="button" className="forum-footer-nav-btn" title="Jump to Bottom" onClick={scrollToBottom}>
      <span>Bottom</span>
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
       <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
      </svg>
     </button>
    </div>
   </footer>
  </article>
 })}
 {!loading&&posts.length===0&&<div className="panel">{myPosts?'You have not posted in this forum yet.':'No posts yet.'}</div>}
 <nav className="forum-pagination" aria-label="Forum page navigation"><Pagination page={page} setPage={setPage} total={pages}/></nav>
 <Modal open={composer} title="Create Post" onClose={()=>setComposer(false)} variant="drawer"><div className="forum-post-composer">{!canManagePosts&&<p className="forum-composer-limit-note">You can post once per market for Open and once for Close each day.</p>}<div className="forum-structured-fields">
  <label>Market<select className="input" value={composerForm.marketId} onChange={event=>setComposerForm(current=>({...current,marketId:event.target.value}))}><option value="">Choose a market</option>{composerMarkets.map(market=><option key={market.id||market._id} value={market.id||market._id}>{market.name}</option>)}</select></label>
  <label>Position<select className="input" value={composerForm.position} onChange={event=>setComposerForm(current=>({...current,position:event.target.value,jodi:event.target.value==='open'?current.jodi:['']}))}><option value="open">Open</option><option value="close">Close</option></select></label>
  {[
   ['ank','Ank',1,composerLimits.ankLimit],['jodi','Jodi',2,composerLimits.jodiLimit],['panel','Panel',3,composerLimits.panelLimit],
  ].filter(([field,,,limit])=>limit>0&&(field!=='jodi'||composerForm.position==='open')).map(([field,label,digits,limit])=><fieldset className="forum-number-field-group" key={field}><legend>{label}</legend>{composerForm[field].map((value,index)=><div className="forum-number-input-row" key={`${field}-${index}`}><input className="input" aria-label={`${label} number ${index+1}`} type="text" inputMode="numeric" autoComplete="off" pattern={`[0-9]{${digits}}`} maxLength={digits} value={value} onChange={event=>updateNumberField(field,index,event.target.value,digits)} required/><div className="forum-number-field-actions">{index>0&&<button type="button" aria-label={`Remove ${label} field ${index+1}`} onClick={()=>removeNumberField(field,index)}><RemoveFieldIcon/></button>}{composerForm[field].length<limit&&<button type="button" aria-label={`Add ${label} field`} onClick={()=>addNumberField(field,limit)}><AddFieldIcon/></button>}</div></div>)}</fieldset>)}
 </div><label className="forum-extra-details-label">Extra description</label><EditorLoadBoundary><Suspense fallback={<div className="rich-text-editor-loading">Loading editor...</div>}><RichTextEditor content={getForumPostEditorContent(composerForm.details)} onChange={(html,plain)=>setComposerForm(current=>({...current,details:html,detailsText:plain}))} invalid={!!actionError}/></Suspense></EditorLoadBoundary><div className="forum-post-form-actions">{actionError&&<p className="error-text" role="alert">{actionError}</p>}<button className="primary-btn" onClick={submitPost} disabled={loading}>Publish Post</button></div></div></Modal>
 <Modal open={!!commentPost} title="Comments" className="forum-modal" onClose={()=>setCommentPost(null)}><div className="forum-comments-modal">
    <div className="forum-comments-list">{(posts.find(post=>post._id===commentPost?._id)?.comments||[]).slice().reverse().map(comment=><div className="forum-comment" key={comment._id}><div className="forum-comment-header"><b>{comment.displayName||(comment.userId?`${comment.userId.username} (Reward Point: ${comment.userId.pointsBalance??0})`:'Visitor')}</b>{canManagePosts&&<button type="button" className="forum-delete-icon-btn" aria-label="Delete comment" title="Delete comment" onClick={()=>requestDeleteComment(commentPost._id,comment._id)}><TrashIcon/></button>}</div><p>{comment.content}</p><small>{new Date(comment.createdAt).toLocaleString()}</small></div>)}{!(posts.find(post=>post._id===commentPost?._id)?.comments||[]).length&&<p className="forum-no-comments">No comments yet. Start the conversation.</p>}</div>
  <form className="forum-comment-form" onSubmit={event=>{event.preventDefault();submitComment()}}><textarea className="input" rows="3" maxLength="2000" value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Write a comment..." aria-label="Write a comment"/>{commentError&&<p className="error-text" role="alert">{commentError}</p>}<button className="primary-btn" type="submit">Comment</button></form>
 </div></Modal>
 <Modal open={!!deleteTarget} title={deleteTarget?.type==='post'?'Delete post':'Delete comment'} className="forum-modal forum-delete-modal" onClose={closeDeleteModal}><p className="forum-delete-copy">{deleteTarget?.type==='post'?'Are you sure you want to delete this post and all of its comments? This action cannot be undone.':'Are you sure you want to delete this comment? This action cannot be undone.'}</p>{deleteError&&<p className="error-text" role="alert">{deleteError}</p>}<div className="forum-delete-confirm-actions"><button type="button" className="secondary-btn" onClick={closeDeleteModal} disabled={deleting}>Cancel</button><button type="button" className="forum-delete-confirm-btn" onClick={confirmDelete} disabled={deleting}>{deleting?'Deleting...':'Delete'}</button></div></Modal>
 <Modal open={!!congrat} title="Congratulate user" className="forum-modal" onClose={()=>setCongrat(null)}>{congrat&&<form className="forum-congrat-modal" onSubmit={event=>{event.preventDefault();submitReward()}}><label>Recipient<input className="input" value={congrat.authorId?.username||'Forum user'} readOnly/></label><p className="forum-congrat-help">Your note and reward will be highlighted on this post, and the post will move to the top.</p><label>Message<textarea className="input" rows="4" maxLength="1000" value={rewardMessage} onChange={e=>setRewardMessage(e.target.value)} placeholder="Add a personal message..."/></label><label>Reward points<input className="input" type="number" min="1" step="1" value={rewardPoints} onChange={e=>setRewardPoints(e.target.value)} required/></label>{actionError&&<p className="error-text" role="alert">{actionError}</p>}<button className="primary-btn" type="submit">Congratulate &amp; award points</button></form>}</Modal>
 </div>
}
