import { Fragment,useEffect,useMemo,useRef,useState } from 'react';
import { Link,useParams,useSearchParams } from 'react-router-dom';
import api,{apiError} from '../services/api';
import ChartAnnotationToolbar, { ANNOTATION_COLORS, ChartConnectionOverlay } from '../components/market/ChartAnnotationTool';
import './MarketChartPage.css';

const DAY_LABELS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const OPPOSITE_DIGITS={0:'5',1:'6',2:'7',3:'8',4:'9',5:'0'};
const EMPTY_ROWS=[];

function isoDate(date){return new Date(date).toISOString().slice(0,10)}
function formatRangeDate(date){const d=new Date(date);const day=String(d.getUTCDate()).padStart(2,'0');const month=String(d.getUTCMonth()+1).padStart(2,'0');return `${day}/${month}/${d.getUTCFullYear()}`}
function mondayOf(date){const d=new Date(date);d.setUTCHours(0,0,0,0);const day=d.getUTCDay();d.setUTCDate(d.getUTCDate()-((day+6)%7));return d}
function addDays(date,count){const d=new Date(date);d.setUTCDate(d.getUTCDate()+count);return d}
function indiaToday(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const dateParts=Object.fromEntries(parts.map(({type,value})=>[type,value]));return `${dateParts.year}-${dateParts.month}-${dateParts.day}`}
function isHighlightedJodi(value){
  if(!/^\d{2}$/.test(value||''))return false;
  const [first,second]=value;
  return first===second||OPPOSITE_DIGITS[first]===second||OPPOSITE_DIGITS[second]===first;
}
function jodiClassName(record){
  return `daily-result jodi-cell${record?.jodi?'':' unknown-result'}${isHighlightedJodi(record?.jodi)?' opposite-jodi':''}`;
}

function splitPanel(panel){
  if(!panel)return ['*','*','*'];
  const clean=String(panel).padStart(3,'*');
  return [clean[0]||'*',clean[1]||'*',clean[2]||'*'];
}

function formatResult(record,mode){
  if(mode==='jodi')return record?.jodi||'**';
  if(!record)return '----**----';
  return `${record.openPanel||record.openResult||'---'}-${record.jodi||'--'}-${record.closePanel||record.closeResult||'---'}`;
}

export default function MarketChartPage(){
 const {marketSlug}=useParams();
 const [searchParams]=useSearchParams();
 const mode=searchParams.get('mode')==='jodi'?'jodi':'both';
 const [showFullChart,setShowFullChart]=useState(false);
 const [reloadKey,setReloadKey]=useState(0);
 const requestKey=`${marketSlug}:${mode}:${showFullChart?'full':'latest'}:${reloadKey}`;
 const [chartState,setChartState]=useState({key:null,market:null,rows:[],error:''});
 const activeChart=chartState.key===requestKey?chartState:null;
 const market=activeChart?.market||null;const rows=activeChart?.rows||EMPTY_ROWS;const loading=!activeChart;const error=activeChart?.error||'';
 const resultDays=[5,6,7].includes(Number(market?.resultDays))?Number(market.resultDays):7;
 const visibleDays=DAY_LABELS.slice(0,resultDays);
 const dayColumnWidth=85/resultDays;
 const todayIndia=indiaToday();
 const bottomRef=useRef(null);
 const chartStageRef=useRef(null);
 const [toolOpen,setToolOpen]=useState(false),[toolMode,setToolMode]=useState('paint'),[toolColor,setToolColor]=useState(ANNOTATION_COLORS[0].value),[toolShape,setToolShape]=useState('square'),[lineStyle,setLineStyle]=useState('dashed'),[pendingStartId,setPendingStartId]=useState(null),[markings,setMarkings]=useState({}),[connections,setConnections]=useState([]),[history,setHistory]=useState([]);
 const pushHistory=()=>setHistory(items=>[...items.slice(-49),{markings,connections}]);
 const undo=()=>{if(!history.length)return;const previous=history[history.length-1];setMarkings(previous.markings);setConnections(previous.connections);setHistory(items=>items.slice(0,-1));setPendingStartId(null)};
 const onChartCellClick=event=>{const cell=event.target.closest('[data-cell-id]');if(!cell||!toolMode||toolMode==='paint')return;const id=cell.dataset.cellId;if(toolMode==='eraser'){if(markings[id]){pushHistory();setMarkings(current=>{const next={...current};delete next[id];return next})}}else if(toolMode==='connect'){if(!toolColor||!lineStyle)return;if(!pendingStartId){setPendingStartId(id);return}if(id===pendingStartId){setPendingStartId(null);return}pushHistory();setConnections(current=>[...current,{id:`line-${Date.now()}-${Math.random()}`,from:pendingStartId,to:id,color:toolColor,style:lineStyle}]);setPendingStartId(null)}};
 const onChartCellDoubleClick=event=>{const cell=event.target.closest('[data-cell-id]');if(!cell||toolMode!=='paint'||!toolColor||!toolShape)return;const id=cell.dataset.cellId;pushHistory();setMarkings(previous=>{const next={...previous};if(next[id])delete next[id];else next[id]={color:toolColor,shape:toolShape};return next})};
 const openPaintTools=()=>{setToolMode('paint');setToolOpen(true)};
 const retryLoad=()=>setReloadKey(current=>current+1);
 useEffect(()=>{
  let active=true;
  const params={range:'all',displayMode:mode};
  if(!showFullChart)params.limit=100;
  api.get(`/charts/${marketSlug}`,{params})
   .then(res=>{if(active)setChartState({key:requestKey,market:res.data.data.market,rows:res.data.data.rows,error:''})})
   .catch(e=>{if(active)setChartState({key:requestKey,market:null,rows:[],error:apiError(e)})});
  return()=>{active=false};
  },[marketSlug,showFullChart,reloadKey,mode,requestKey]);

 const weeklyRows=useMemo(()=>{
  const grouped=new Map();
  rows.forEach(record=>{
   const week=mondayOf(record.date).toISOString();
  if(!grouped.has(week))grouped.set(week,[null,null,null,null,null,null,null]);
   const recordDate=isoDate(record.date);
  for(let i=0;i<7;i+=1){if(isoDate(addDays(mondayOf(record.date),i))===recordDate){grouped.get(week)[i]=record;break}}
  });
  return [...grouped.entries()].sort((a,b)=>new Date(a[0])-new Date(b[0])).map(([week,days])=>{
  const monday=new Date(week);const lastScheduledDay=addDays(monday,resultDays-1);
  return {week:`${formatRangeDate(monday)}\nto\n${formatRangeDate(lastScheduledDay)}`,days:days.slice(0,resultDays).map((record,index)=>({record,date:addDays(monday,index)}))};
  });
 },[rows,resultDays]);
 const displayedWeeklyRows=showFullChart?weeklyRows:weeklyRows.slice(0,100);

 return <main className="page-wrap market-chart-page">
  <header className="market-chart-header">
   <Link className="market-chart-back" to="/">← Back to markets</Link>
   {loading?<p className="loading-text">Loading chart...</p>:error?<p className="error-text" role="alert">{error}</p>:<>
    <h1>{market?.name} {mode==='jodi'?'Jodi':'Panel'} Chart</h1>
    <div className="market-chart-description"><h2>{market?.name} {mode==='jodi'?'Jodi':'Panel'} Chart Record</h2><p>{mode==='jodi'?`View the available ${market?.name} Jodi results in a weekly chart.`:`View the available ${market?.name} market results in a weekly chart, with open panel, Jodi, and close panel records for each day.`}</p></div>
    <div className="market-chart-result"><strong>{market?.name?.toUpperCase()}</strong><span>{formatResult(rows[0],mode)}</span></div>
   </>}
  </header>
  <div className="market-chart-actions">
   <button className="secondary-btn" type="button" onClick={()=>bottomRef.current?.scrollIntoView({behavior:'smooth',block:'end'})}>Go to Bottom</button>
  <button className="primary-btn" type="button" disabled={loading||(showFullChart&&!error)} onClick={()=>{if(showFullChart)retryLoad();else setShowFullChart(true)}}>{loading&&showFullChart?'Loading Full Chart...':'View Full Chart'}</button>
  </div>
  <p className="market-chart-range-note">{showFullChart?'Showing all available chart history.':'Showing the latest 100 chart rows. Select View Full Chart to see all available history.'}</p>
  <div className={`chart-table-wrap weekly-chart market-chart-table-wrap chart-annotation-stage${toolMode?` mode-${toolMode}`:''}`} ref={chartStageRef} onClick={onChartCellClick} onDoubleClick={onChartCellDoubleClick}>
  <table className={`chart-table market-record-table${mode==='jodi'?' jodi-only-chart':''}`}>
   <colgroup><col className="market-date-column"/>{visibleDays.flatMap(day=>mode==='jodi'
    ? <col key={day} style={{width:`${dayColumnWidth}%`}}/>
    : [
      <col key={`${day}-open`} style={{width:`${dayColumnWidth*0.25}%`}}/>,
      <col key={`${day}-jodi`} style={{width:`${dayColumnWidth*0.5}%`}}/>,
      <col key={`${day}-close`} style={{width:`${dayColumnWidth*0.25}%`}}/>,
    ])}</colgroup>
   <thead><tr><th className="market-date-heading">Date</th>{visibleDays.map(day=><th key={day} colSpan={mode==='jodi'?1:3}>{day}</th>)}</tr></thead>
    <tbody aria-busy={loading}>{loading?Array.from({length:8},(_,rowIndex)=><tr className="market-chart-skeleton-row" key={`skeleton-${rowIndex}`} aria-hidden="true">
     <td className="week-range"><span className="market-chart-skeleton market-chart-skeleton-date"/></td>
     {visibleDays.flatMap((day,dayIndex)=>Array.from({length:mode==='jodi'?1:3},(_,cellIndex)=><td key={`${day}-${dayIndex}-${cellIndex}`}><span className="market-chart-skeleton"/></td>))}
    </tr>):displayedWeeklyRows.map(row=><tr key={row.week}>
     <td className="week-range">{row.week.split('\n').map((part,index)=><span key={index}>{part}</span>)}</td>
    {row.days.map(({record,date},index)=>{
      const future=isoDate(date)>todayIndia;
      const cellId=`${row.week}:${isoDate(date)}:${mode}`;
      if(mode==='jodi')return <td key={index} data-cell-id={cellId} data-cell-anchor="true" className={`chart-annotatable-cell${markings[cellId]?' has-marking':''}${pendingStartId===cellId?' is-connect-start':''} ${jodiClassName(record)}${future?' future-result':''}`}><span className="chart-cell-content">{record?.jodi||(future?'-':'**')}</span></td>;
      const open=splitPanel(record?.openPanel||record?.openResult);
      const close=splitPanel(record?.closePanel||record?.closeResult);
      return <Fragment key={index}>
       {[['open',open],['jodi',record?.jodi||'**'],['close',close]].map(([kind,value])=>{const id=`${row.week}:${isoDate(date)}:result`;return <td key={kind} data-cell-id={id} data-cell-anchor={kind==='open'?'true':undefined} data-cell-group={kind==='open'?'result':undefined} className={`chart-annotatable-cell${kind==='jodi'?' '+jodiClassName(record):' chart-panel-value'+(record?'':' unknown-result')}${markings[id]?' has-marking':''}${pendingStartId===id?' is-connect-start':''}${future?' future-result':''}`}><span className="chart-cell-content">{future?'-':kind==='jodi'?value:value.map((digit,digitIndex)=><span key={digitIndex}>{digit}</span>)}</span></td>})}
      </Fragment>;
    })}
    </tr>)}</tbody>
   </table>
   {!loading&&!error&&weeklyRows.length===0&&<p className="market-chart-empty">No chart data is available for this market.</p>}
   <ChartConnectionOverlay stageRef={chartStageRef} connections={connections} markings={markings} mode={toolMode} layoutVersion={`${rows.length}:${showFullChart}:${mode}`} onEraseConnection={id=>{pushHistory();setConnections(items=>items.filter(item=>item.id!==id))}} />
  </div>
  {!loading&&!error&&<div className="market-chart-footer-result"><strong>{market?.name?.toUpperCase()}</strong><span>{formatResult(rows[0],mode)}</span></div>}
  <nav className="market-chart-footer-actions" aria-label="Chart page actions">
   <button className="secondary-btn" type="button" onClick={retryLoad} disabled={loading}>↻ Refresh</button>
   <Link className="secondary-btn" to="/">⌂ Home</Link>
   <button className="secondary-btn" type="button" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>▲ Go to Top</button>
  </nav>
  <div ref={bottomRef} className="market-chart-bottom" aria-hidden="true"/>
  {!loading&&<ChartAnnotationToolbar isOpen={toolOpen} mode={toolMode} selectedColor={toolColor} selectedShape={toolShape} lineStyle={lineStyle} pendingStartId={pendingStartId} canUndo={history.length>0} canClear={Object.keys(markings).length>0||connections.length>0} onToggleOpen={()=>{if(toolOpen){setToolOpen(false)}else{openPaintTools()}}} onClosePopup={()=>setToolOpen(false)} onSelectMode={next=>{if(next!==toolMode){setToolShape(next==='paint'?'square':null);setLineStyle(next==='connect'?'dashed':null)}setToolMode(next);setPendingStartId(null)}} onSelectColor={setToolColor} onSelectShape={setToolShape} onSelectLineStyle={setLineStyle} onUndo={undo} onClearAll={()=>{setMarkings({});setConnections([]);setHistory([]);setPendingStartId(null);setToolColor(null);setToolShape(null);setLineStyle(null);setToolMode(null);setToolOpen(false)}} onCancelStatus={()=>{setPendingStartId(null);setToolMode(null);setToolOpen(false)}}/>}
 </main>
}
