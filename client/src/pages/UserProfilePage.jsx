import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import api,{apiError} from '../services/api';

export default function UserProfilePage({rewards:viewRewards=false}){
 const {user}=useAuth();const [history,setHistory]=useState([]);const [balance,setBalance]=useState(user?.pointsBalance||0);const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{if(viewRewards){setLoading(true);api.get('/rewards/history').then(res=>{setHistory(res.data.data.transactions||[]);setBalance(res.data.data.pointsBalance||0)}).catch(e=>setError(apiError(e))).finally(()=>setLoading(false))}},[viewRewards]);
 if(viewRewards)return <div className="page-wrap"><h1>Reward History</h1>{loading&&<p>Loading reward history...</p>}{error&&<p className="error-text">{error}</p>}<p><b>Current points: {balance}</b></p><div className="chart-table-wrap"><table className="chart-table"><thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Points</th></tr></thead><tbody>{history.map(r=><tr key={r._id}><td>{new Date(r.createdAt).toLocaleString()}</td><td>{r.type}</td><td>{r.type==='congratulation'?'Forum post congratulation':'Reward adjustment'}</td><td>+{r.points}</td></tr>)}</tbody></table>{!loading&&!error&&history.length===0&&<p>No reward transactions yet.</p>}</div><Link className="secondary-btn" to="/account">← Profile</Link></div>;
 return <div className="page-wrap"><h1>My Account</h1><div className="panel"><h2>{user?.username}</h2><p>Email: {user?.email}</p><p>Mobile: {user?.mobile}</p><p>Role: {user?.role}</p><p><b>Total points: {user?.pointsBalance||0}</b></p><Link className="primary-btn" to="/account/rewards">View Reward History</Link></div></div>;
}