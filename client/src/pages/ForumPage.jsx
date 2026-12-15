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

export default function ForumPage({experts=false}){
 const {user}=useAuth();const endpoint=experts?'experts-forum':'guessing-forum';
 const [posts,setPosts]=useState([]);const [page,setPage]=useState(1);const [pages,setPages]=useState(1);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 const [myPosts,setMyPosts]=useState(false);
 const requestedSharedPost=useRef(null);const scrolledSharedPost=useRef(null);
 const [composer,setComposer]=useState(false);const [text,setText]=useState('');const [plainText,setPlainText]=useState('');const [actionError,setActionError]=useState('');const [copiedPostId,setCopiedPostId]=useState(null);
 const [commentPost,setCommentPost]=useState(null);const [commentText,setCommentText]=useState('');const [commentError,setCommentError]=useState('');
 const [congrat,setCongrat]=useState(null);const [rewardMessage,setRewardMessage]=useState('');const [rewardPoints,setRewardPoints]=useState('10');
 const [likingPosts,setLikingPosts]=useState({});
 const load=useCallback(async()=>{setLoading(true);setError('');try{const res=await api.get(`/${endpoint}`,{params:{page,limit:20,...(myPosts?{mine:'true'}:{})}});setPosts(res.data.data.posts||[]);setPages(res.data.data.pagination?.pages||1)}catch(e){setError(apiError(e))}finally{setLoading(false)}},[endpoint,myPosts,page]);
 useEffect(()=>{load()},[load]);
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
 const submitPost=async()=>{setActionError('');const validationError=getForumPostValidationError(plainText);if(validationError){setActionError(validationError);return}try{await api.post(`/${endpoint}`,{content:text});setComposer(false);setText('');setPlainText('');await load()}catch(e){setActionError(apiError(e))}};
 const sharePost=async post=>{setActionError('');const postUrl=new URL('/',window.location.origin);postUrl.searchParams.set('forum',experts?'experts':'guessing');postUrl.searchParams.set('post',post._id);const postText=getForumPostText(post.content);if(navigator.share){try{await navigator.share({title:`Kapil Matka | ${experts?'Experts':'Guessing'} Forum`,text:postText,url:postUrl.toString()})}catch(error){if(error.name!=='AbortError')setActionError('Unable to share this post.')}return}try{await navigator.clipboard.writeText(`${postText}\n\n${postUrl.toString()}`);setCopiedPostId(post._id)}catch{setActionError('Sharing is unavailable in this browser.')}};
 const openComment=post=>{setCommentPost(post);setCommentText('');setCommentError('')};
 const submitComment=async()=>{setCommentError('');if(!commentText.trim()){setCommentError('Comment content is required.');return}try{await api.post(`/${endpoint}/${commentPost._id}/comments`,{content:commentText.trim()});setCommentText('');await load()}catch(e){setCommentError(apiError(e))}};
 const toggleLike=async post=>{setLikingPosts(current=>({...current,[post._id]:true}));try{const res=post.likedByMe?await api.delete(`/${endpoint}/${post._id}/likes`):await api.put(`/${endpoint}/${post._id}/likes`);setPosts(current=>current.map(item=>item._id===post._id?{...item,...res.data.data}:item))}catch(e){setActionError(apiError(e))}finally{setLikingPosts(current=>({...current,[post._id]:false}))}};
 const submitReward=async()=>{setActionError('');if(!rewardMessage.trim()||rewardMessage.trim().length>1000||!Number.isInteger(Number(rewardPoints))||Number(rewardPoints)<=0){setActionError('Enter a message of 1,000 characters or fewer and positive whole-number points.');return}try{await api.post('/rewards/congratulate',{postId:congrat._id,message:rewardMessage.trim(),points:Number(rewardPoints)});setCongrat(null);setRewardMessage('');await load()}catch(e){setActionError(apiError(e))}};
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
   {canPost&&<button className="primary-btn forum-create-btn" onClick={()=>{setText('');setPlainText('');setComposer(true);setActionError('')}}>Create Post</button>}
  </div>
 </section>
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
    <div className="forum-post-header"><b>{p.authorId?.username||'System'}{p.authorId&&` (Reward Point: ${p.authorId.pointsBalance??0})`}</b><small>{new Date(p.createdAt).toLocaleString()}</small></div>
   {p.postType==='system_result'&&<b style={{color:'#087cff'}}>System Result Post</b>}
   <div className="forum-post-content" dangerouslySetInnerHTML={{__html:p.content}}/>
   {p.congratulation&&<div className="protected-note forum-reward-note"><b>Congratulation</b><p>{p.congratulation.message}</p><b>Reward: {p.congratulation.points} points</b></div>}
   <div className="forum-post-stats"><span>{p.likesCount||0} likes</span><button type="button" onClick={()=>openComment(p)}>{comments.length} comments</button></div>
   <div className="forum-post-actions">
    <button type="button" aria-pressed={!!p.likedByMe} className={p.likedByMe?'is-liked':''} disabled={likingPosts[p._id]} onClick={()=>toggleLike(p)}><span aria-hidden="true">&#128077;</span> {p.likedByMe?'Liked':'Like'}</button>
    <button type="button" onClick={()=>openComment(p)}><span aria-hidden="true">&#128172;</span> Comment</button>
    <button type="button" onClick={()=>sharePost(p)}><span aria-hidden="true">&#8599;</span> {copiedPostId===p._id?'Copied':'Share'}</button>
    {user&&canManagePosts&&p.postType==='user'&&p.authorId&&String(p.authorId._id||p.authorId)!==String(user.id)&&(p.congratulation?<span className="forum-rewarded">Rewarded</span>:<button type="button" className="forum-congratulate-btn" onClick={()=>{setCongrat(p);setRewardMessage('');setRewardPoints('10');setActionError('')}}>Congratulate</button>)}
   </div>
    {latestComment&&<div className="forum-latest-comment"><b>{latestComment.displayName||(latestComment.userId?`${latestComment.userId.username} (Reward Point: ${latestComment.userId.pointsBalance??0})`:'Visitor')}</b><span>{latestComment.content}</span></div>}
   <div className="forum-post-scroll-actions"><button type="button" onClick={scrollToTop}><span aria-hidden="true">&#8593;</span> Go Top</button><button type="button" onClick={scrollToBottom}><span aria-hidden="true">&#8595;</span> Go Bottom</button></div>
  </article>
 })}
 {!loading&&posts.length===0&&<div className="panel">{myPosts?'You have not posted in this forum yet.':'No posts yet.'}</div>}
 <nav className="forum-pagination" aria-label="Forum page navigation"><Pagination page={page} setPage={setPage} total={pages}/></nav>
 <Modal open={composer} title="Create Post" onClose={()=>setComposer(false)} variant="drawer"><div className="forum-post-composer"><EditorLoadBoundary><Suspense fallback={<div className="rich-text-editor-loading">Loading editor...</div>}><RichTextEditor content={getForumPostEditorContent(text)} onChange={(html,plain)=>{setText(html);setPlainText(plain)}} invalid={!!actionError}/></Suspense></EditorLoadBoundary><div className="forum-post-form-actions">{actionError&&<p className="error-text" role="alert">{actionError}</p>}<button className="primary-btn" onClick={submitPost} disabled={loading}>Publish Post</button></div></div></Modal>
 <Modal open={!!commentPost} title="Comments" className="forum-modal" onClose={()=>setCommentPost(null)}><div className="forum-comments-modal">
    <div className="forum-comments-list">{(posts.find(post=>post._id===commentPost?._id)?.comments||[]).slice().reverse().map(comment=><div className="forum-comment" key={comment._id}><b>{comment.displayName||(comment.userId?`${comment.userId.username} (Reward Point: ${comment.userId.pointsBalance??0})`:'Visitor')}</b><p>{comment.content}</p><small>{new Date(comment.createdAt).toLocaleString()}</small></div>)}{!(posts.find(post=>post._id===commentPost?._id)?.comments||[]).length&&<p className="forum-no-comments">No comments yet. Start the conversation.</p>}</div>
  <form className="forum-comment-form" onSubmit={event=>{event.preventDefault();submitComment()}}><textarea className="input" rows="3" maxLength="2000" value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Write a comment..." aria-label="Write a comment"/>{commentError&&<p className="error-text" role="alert">{commentError}</p>}<button className="primary-btn" type="submit">Comment</button></form>
 </div></Modal>
 <Modal open={!!congrat} title="Congratulate user" className="forum-modal" onClose={()=>setCongrat(null)}>{congrat&&<form className="forum-congrat-modal" onSubmit={event=>{event.preventDefault();submitReward()}}><label>Recipient<input className="input" value={congrat.authorId?.username||'Forum user'} readOnly/></label><p className="forum-congrat-help">A new post will include the recipient's original message, your note, and a bold congratulations.</p><label>Message<textarea className="input" rows="4" maxLength="1000" value={rewardMessage} onChange={e=>setRewardMessage(e.target.value)} placeholder="Add a personal message..."/></label><label>Reward points<input className="input" type="number" min="1" step="1" value={rewardPoints} onChange={e=>setRewardPoints(e.target.value)} required/></label>{actionError&&<p className="error-text" role="alert">{actionError}</p>}<button className="primary-btn" type="submit">Create post &amp; award points</button></form>}</Modal>
 </div>
}