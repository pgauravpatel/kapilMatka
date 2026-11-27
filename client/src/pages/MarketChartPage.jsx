import { useEffect,useMemo,useState } from 'react';
import { Link,useParams,useSearchParams } from 'react-router-dom';
import api,{apiError} from '../services/api';

const DAY_LABELS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

function isoDate(date){return new Date(date).toISOString().slice(0,10)}
function formatRangeDate(date){const d=new Date(date);const day=String(d.getUTCDate()).padStart(2,'0');const month=String(d.getUTCMonth()+1).padStart(2,'0');return `${day}/${month}/${d.getUTCFullYear()}`}
function mondayOf(date){const d=new Date(date);d.setUTCHours(0,0,0,0);const day=d.getUTCDay();d.setUTCDate(d.getUTCDate()-((day+6)%7));return d}
function addDays(date,count){const d=new Date(date);d.setUTCDate(d.getUTCDate()+count);return d}

function splitPanel(panel){
  if(!panel)return ['*','*','*'];
  const clean=String(panel).padStart(3,'*');
  return [clean[0]||'*',clean[1]||'*',clean[2]||'*'];
}

export default function MarketChartPage(){
 const {marketSlug}=useParams();const [search]=useSearchParams();
 const [range,setRange]=useState('all');const [custom,setCustom]=useState({start:'',end:''});
 const [mode,setMode]=useState(search.get('mode')==='jodi'?'jodi':'both');
 const [market,setMarket]=useState(null);const [rows,setRows]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 const load=async()=>{setLoading(true);setError('');try{const params={range,displayMode:mode};if(range==='custom'){params.startDate=custom.start;params.endDate=custom.end}const res=await api.get(`/charts/${marketSlug}`,{params});setMarket(res.data.data.market);setRows(res.data.data.rows)}catch(e){setError(apiError(e));setMarket(null);setRows([])}finally{setLoading(false)}};
 useEffect(()=>{load()},[marketSlug,range,custom.start,custom.end,mode]);
 const applyCustom=e=>{e.preventDefault();if(!custom.start||!custom.end){setError('Select both custom start and end dates.');return}setRange('custom')};

 const weeklyRows=useMemo(()=>{
  const grouped=new Map();
  rows.forEach(record=>{
   const week=mondayOf(record.date).toISOString();
  if(!grouped.has(week))grouped.set(week,[null,null,null,null,null,null,null]);
   const recordDate=isoDate(record.date);
  for(let i=0;i<7;i+=1){if(isoDate(addDays(mondayOf(record.date),i))===recordDate){grouped.get(week)[i]=record;break}}
  });
  return [...grouped.entries()].sort((a,b)=>new Date(b[0])-new Date(a[0])).map(([week,days])=>{
  const monday=new Date(week);const sunday=addDays(monday,6);
  return {week:`${formatRangeDate(monday)}\nto\n${formatRangeDate(sunday)}`,days};
  });
 },[rows]);

 return <div className="page-wrap"><div className="panel"><Link to="/">← Back</Link>{loading?<p className="loading-text">Loading chart...</p>:error?<p className="error-text">{error} <button className="secondary-btn" onClick={load}>Retry</button></p>:<><h1 style={{textAlign:'center',margin:'8px',color:'#087cff'}}>{market?.name?.toUpperCase()}</h1><p style={{textAlign:'center'}}>Jodi and Panel chart</p></>}
 </div><div className="panel"><b>Chart Filters</b><div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}><button className={range==='all'?'primary-btn':'secondary-btn'} onClick={()=>setRange('all')}>All</button>{['7','30','90'].map(v=><button key={v} className={range===v?'primary-btn':'secondary-btn'} onClick={()=>setRange(v)}>Last {v} days</button>)}<form onSubmit={applyCustom} style={{display:'flex',gap:6,flexWrap:'wrap'}}><input className="input" type="date" aria-label="Start date" value={custom.start} onChange={e=>setCustom({...custom,start:e.target.value})}/><input className="input" type="date" aria-label="End date" value={custom.end} onChange={e=>setCustom({...custom,end:e.target.value})}/><button className="secondary-btn">Custom date range</button></form><button className={mode==='jodi'?'primary-btn':'secondary-btn'} onClick={()=>setMode('jodi')}>Jodi</button><button className={mode==='both'?'primary-btn':'secondary-btn'} onClick={()=>setMode('both')}>Panel</button></div></div>
 <div className="chart-table-wrap weekly-chart"><table className="chart-table"><thead><tr><th>Date range</th>{DAY_LABELS.map(day=><th key={day}>{day}</th>)}</tr></thead><tbody>{weeklyRows.map(row=><tr key={row.week}><td className="week-range">{row.week.split('\n').map((part,i)=><span key={i}>{part}</span>)}</td>{row.days.map((record,i)=>{if(mode==='jodi')return <td key={i} className="daily-result jodi-cell">{record?.jodi||'**'}</td>;const open=splitPanel(record?.openPanel||record?.openResult);const close=splitPanel(record?.closePanel||record?.closeResult);const jodi=record?.jodi||'**';return <td key={i} className="daily-result panel-cell"><div className="panel-three"><span>{open[0]}</span><span>{open[1]}</span><span>{open[2]}</span></div><strong className="panel-jodi">{jodi}</strong><div className="panel-three"><span>{close[0]}</span><span>{close[1]}</span><span>{close[2]}</span></div></td>})}</tr>)}</tbody></table>{!loading&&!error&&weeklyRows.length===0&&<p style={{padding:12}}>No chart data for this market and date range.</p>}</div></div>
}