import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import api,{apiError} from '../services/api';
import './LiveAnk.css';
import './SocialIcons.css';

const faq=[['WHAT IS SATTA MATKA?','Satta Matka is a number-based market results and chart information website.'],['WHAT IS MATKA OPEN & MATKA CLOSE?','Open shows the first declared panel and Close shows the final declared panel.'],['WHAT IS SATTA CHART ANALYSIS?','Charts help users view historical Jodi and Panel records.'],['WHAT ARE SATTA MATKA CHATS?','Community sections for member discussions and daily market information.'],['WHICH IS THE BEST WEBSITE TO VIEW SATTA MATTA RESULTS?','Kapil-Matka provides fast and easy-to-read daily market updates.']];
function normalizeMarketName(value){return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
export default function HomePage(){
 const [markets,setMarkets]=useState([]);const [liveResults,setLiveResults]=useState([]);const [fetchedAt,setFetchedAt]=useState(null);const [pollIntervalMs,setPollIntervalMs]=useState(60000);
 const [marketsLoading,setMarketsLoading]=useState(true);const [liveLoading,setLiveLoading]=useState(true);const [marketsError,setMarketsError]=useState('');const [liveError,setLiveError]=useState('');
 const loadMarkets=async()=>{setMarketsLoading(true);setMarketsError('');try{const res=await api.get('/markets');setMarkets(res.data.data.markets||[])}catch(e){setMarketsError(apiError(e))}finally{setMarketsLoading(false)}};
 const loadLiveResults=async({silent=false}={})=>{if(!silent)setLiveLoading(true);setLiveError('');try{const res=await api.get('/results/live');setLiveResults(res.data.data.entries||[]);setFetchedAt(res.data.data.fetchedAt);setPollIntervalMs(res.data.data.pollIntervalMs||60000)}catch(e){setLiveError(apiError(e))}finally{if(!silent)setLiveLoading(false)}};
 useEffect(()=>{loadMarkets();loadLiveResults()},[]);
 useEffect(()=>{const timer=window.setInterval(()=>loadLiveResults({silent:true}),pollIntervalMs);return()=>window.clearInterval(timer)},[pollIntervalMs]);
 const goldenAnk=liveResults.find(entry=>entry.key==='golden-ank');
 const finalAnk=liveResults.find(entry=>entry.key==='final-ank');
 const marketResults=liveResults.filter(entry=>entry.key!=='golden-ank'&&entry.key!=='final-ank');
 return <div>
  {/* <div className="brand-bar"><Link className="brand" to="/">Satta-<span>Matkaz</span>.com</Link></div>
  <div className="nav-band"><Link to="/">HOME</Link><Link to="/guessing-forum">CHART</Link><Link to="/account">TRACK</Link></div> */}
  <div className="green-strip">Kapil-Matka.Net is the top-rated Satta Matka platform in India.<br/>We offer latest satta results, charts and market insights.</div>
    <div className="ticker">
      <div className="ticker-top">Today Matka Lucky Number<br/>20/11/2026</div>
      <div className="live-ank-grid">
        <div className="ticker-card live-ank-card">
          <strong>Golden Ank</strong>
          <div className="result live-golden-ank">{goldenAnk?.result||'Loading...'}</div>
        </div>
        <div className="ticker-card live-ank-card">
          <strong>Final Ank</strong>
          <div className="live-final-ank-viewport">
            <div className="live-final-ank-track">
              {[0,1].map(copy=><div className="live-final-ank-content" key={copy} aria-hidden={copy===1||undefined}>
                {(finalAnk?.result||'Loading...').split('\n').map((line,index)=><div key={index}>{line}</div>)}
              </div>)}
            </div>
          </div>
        </div>
      </div>
      <div className="ticker-top">!! LIVE RESULT !!</div>
      {liveLoading&&liveResults.length===0?<div className="ticker-card featured"><strong>LIVE RESULT</strong><div className="result">Loading...</div></div>:liveError&&liveResults.length===0?<div className="ticker-card featured"><strong>LIVE RESULT</strong><div className="result">{liveError}</div><button className="secondary-btn" onClick={()=>loadLiveResults()}>Retry</button></div>:liveResults.length===0?<div className="ticker-card featured"><strong>LIVE RESULT</strong><div className="result">No live results are available.</div><button className="secondary-btn" onClick={()=>loadLiveResults()}>Refresh</button></div>:<>{marketResults.map((entry,index)=><div className="ticker-card featured" key={`${entry.key}-${index}`}><strong>{entry.name.toUpperCase()}</strong><div className="result">{entry.result||'Loading...'}</div></div>)}<div className="ticker-card featured"><div className="time">Source refresh: {fetchedAt?new Date(fetchedAt).toLocaleString():'waiting for first fetch'} · every {Math.max(1,Math.round(pollIntervalMs/1000))} seconds</div><button className="secondary-btn" onClick={()=>loadLiveResults()}>Refresh</button></div></>}
    </div>
  <div className="subnav-strip">TODAY LIVE MATKA RESULT</div>
  <section className="market-list">{marketsLoading&&<div className="market-row loading-text">Loading markets...</div>}{marketsError&&<div className="market-row error-text">{marketsError} <button className="secondary-btn" onClick={loadMarkets}>Retry</button></div>}{!marketsLoading&&!marketsError&&markets.length===0&&<div className="market-row">No markets available.</div>}{markets.map(m=>{const r=m.result;return <div className="market-row" key={m.slug}><div className="market-name-controls"><Link className="market-name" to={`/markets/${m.slug}/chart`}>{m.name.toUpperCase()}</Link><div className="market-chart-controls"><Link className="secondary-btn" to={`/markets/${m.slug}/chart?mode=jodi`}>Jodi</Link><Link className="secondary-btn" to={`/markets/${m.slug}/chart?mode=panel`}>Panel</Link></div></div><div className="result">{r?`${r.openPanel||'---'}-${r.jodi||'--'}-${r.closePanel||'---'}`:'---'}</div><div className="time">{m.openTime||''}{m.openTime&&m.closeTime?' - ':''}{m.closeTime||''}</div></div>})}</section>
  <div className="chart-section"><div className="chart-heading">DAILY GAMES ZONE</div></div>
  <div className="shortcut-grid"><Link to="/guessing-forum">Guessing Forum</Link><Link to="/experts-forum">Expert Forum</Link><Link to="/markets/kalyan/chart">Weekly Ank Jodi &amp; Patti Chart</Link><Link to="/markets/milan-day/chart">All Matka Charts</Link><Link to="/markets/rajdhani-night/chart">220 Patti Charts</Link></div>
  <div className="subnav-strip">Weekly Patti Or Panel Chart 16-11-2026 To 22-11-2026</div>
  <div className="chart-box" style={{textAlign:'center',border:'2px solid #78be71',margin:'6px'}}>1=&gt;578-345-679-590-344<br/>2=&gt;156-679-570-237-129<br/>3=&gt;670-247-238-346-580<br/>4=&gt;149-347-130-590-248<br/>5=&gt;780-159-690-168-280<br/>6=&gt;150-240-349-467-123<br/>7=&gt;890-179-458-368-160</div>
  <div className="subnav-strip">Weekly Line (Open-Close) Chart</div>
  <div className="info-block"><h3>The Kalyan Matka market</h3><p>India's leading source for educational Matka charts and daily market updates.</p></div>
  <div className="info-block"><h3>Fun Facts About Kalyan Satta Matka</h3><p>Charts and results are displayed for informational and educational purposes.</p></div>
  <div className="info-block"><h3>Funding source</h3><p>Explore market information while following local laws and regulations.</p></div>
  <div className="info-block"><h3>Accurate and quick results</h3><p>Fast, clear and reliable presentation of publicly available historical records.</p></div>
  <section>{faq.map(([q,a])=><details className="faq-item" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
  <div className="about-copy">Kapil-Matka.Net is the No. 1 informative Satta Matka platform. Our clean and easy-to-use layout makes results, charts and market information simple to explore.</div>
  <div className="disclaimer">** DISCLAIMER **<br/>This website is provided for informational and educational purposes only.</div>
  <div className="social-contact-icons" aria-label="Social contact platforms">
    <span className="social-contact-icon whatsapp-icon" role="img" aria-label="WhatsApp">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.2A12.6 12.6 0 0 0 5.2 22.3L3.5 28.5l6.3-1.6A12.6 12.6 0 1 0 16 3.2Zm0 22.9c-2 0-3.9-.5-5.6-1.6l-.4-.2-3.7 1 1-3.6-.3-.4a10.3 10.3 0 1 1 9 4.8Zm5.7-7.7c-.3-.1-1.8-.9-2.1-1s-.5-.1-.7.2-.8 1-1 1.2-.4.2-.7.1a8.4 8.4 0 0 1-2.5-1.5 9.2 9.2 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.6l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.8s1.2 3.2 1.4 3.4a11.5 11.5 0 0 0 4.4 4c.6.2 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4 0-.2-.2-.3-.5-.4Z"/></svg>
    </span>
    <span className="social-contact-icon telegram-icon" role="img" aria-label="Telegram">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M27.5 5.2 23.8 26c-.3 1.5-1.1 1.9-2.3 1.2l-6.4-4.7-3.1 3c-.3.3-.6.6-1.2.6l.5-6.5 11.8-10.7c.5-.5-.1-.7-.7-.3L7.8 17.8l-6.3-2c-1.4-.4-1.4-1.4.3-2L26.4 4c1.2-.4 2.2.3 1.1 1.2Z"/></svg>
    </span>
  </div>
  {/* <footer className="footer-main"><div className="footer-links"><Link to="/">TRICK</Link> <Link to="/markets/kalyan/chart">MATKA CHART</Link> <Link to="/">SITEMAP</Link></div><div><Link to="/">ABOUT US</Link> &nbsp; <Link to="/">TERMS &amp; CONDITIONS</Link> &nbsp; <Link to="/">PRIVACY POLICY</Link> &nbsp; <Link to="/account">CONTACT</Link></div><div className="footer-card"><b>Kapil-Matka.Net</b><span>ALL RIGHTS RESERVED (2026)</span><strong>SITE OWNER<br/>VIJAY SIR</strong></div></footer> */}
 </div>
}