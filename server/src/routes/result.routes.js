import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import Market from '../models/Market.js';
import MarketChartData from '../models/MarketChartData.js';
import LiveResultSnapshot from '../models/LiveResultSnapshot.js';
import { syncResults } from '../integrations/dpboss/syncResults.js';
import { refreshLiveResults } from '../workers/liveResultWatcher.js';
import { logger } from '../utils/logger.js';
import { authenticateOptional } from '../middleware/authenticate.js';
import { filterConfiguredMarketEntries } from '../integrations/dpboss/filterConfiguredMarketEntries.js';

const router=Router();

router.get('/live',authenticateOptional,async(req,res,next)=>{
  try{
    res.set('Cache-Control','no-store');
    let refreshError=null;
    try{await refreshLiveResults()}catch(error){refreshError=error;logger.warn('Live result request refresh failed',{message:error.message})}
    const snapshot=await LiveResultSnapshot.findOne({key:'dpboss-live'}).lean();
    const configuredMarkets=await Market.find({isActive:true}).select('_id name slug').lean();
    const entries=filterConfiguredMarketEntries((snapshot?.entries||[]).map(entry=>({...entry})),configuredMarkets);
    if(snapshot?.goldenAnkOverride){
      const goldenAnk=entries.find(entry=>entry.key==='golden-ank');
      if(goldenAnk)goldenAnk.result=snapshot.goldenAnkOverride;
      else entries.push({name:'Golden Ank',key:'golden-ank',result:snapshot.goldenAnkOverride});
    }
    res.json({success:true,data:{entries,fetchedAt:snapshot?.fetchedAt||null,sourceUrl:snapshot?.sourceUrl||null,pollIntervalMs:req.app.locals.env?.LIVE_RESULT_POLL_INTERVAL_MS||60000,stale:!!refreshError,refreshError:refreshError?.message||null}});
  }catch(error){next(error)}
});

router.patch('/live/golden-ank',authenticate,authorizeRole('admin','superadmin'),async(req,res,next)=>{
  try{
    const result=String(req.body?.result||'').trim();
    if(!/^\d-\d-\d-\d$/.test(result)){
      return res.status(400).json({success:false,message:'Golden Ank must use the format 2-7-0-5'});
    }
    await LiveResultSnapshot.findOneAndUpdate(
      {key:'dpboss-live'},
      {$set:{goldenAnkOverride:result},$setOnInsert:{key:'dpboss-live',entries:[],sourceUrl:'admin',fetchedAt:new Date()}},
      {upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true},
    );
    return res.json({success:true,data:{goldenAnk:result}});
  }catch(error){return next(error)}
});

router.post('/sync',authenticate,authorizeRole('admin','superadmin'),async(req,res,next)=>{
  try {
    const record=await syncResults(req.body||{});
    res.status(200).json({success:true,message:`${String(req.body.phase||'Result').toLowerCase()} result synchronized`,data:{record}});
  } catch(error){next(error)}
});

router.get('/',authenticateOptional,async(req,res,next)=>{try{const limit=Math.min(100,Math.max(1,Number(req.query.limit)||50));const filter={};if(req.query.market)filter.marketId=req.query.market;const results=await MarketChartData.find(filter).populate('marketId','name slug').sort({resultDate:-1}).limit(limit).lean();res.json({success:true,data:{results}})}catch(e){next(e)}});
router.get('/latest',authenticateOptional,async(req,res,next)=>{try{const markets=await Market.find({isActive:true}).sort({displayOrder:1}).lean();const marketIds=markets.map(m=>m._id);const results=await MarketChartData.find({marketId:{$in:marketIds}}).sort({resultDate:-1}).lean();const latest=new Map();for(const result of results){const id=result.marketId.toString();if(!latest.has(id))latest.set(id,result)}res.json({success:true,data:{results:markets.map(m=>({market:m,result:latest.get(m._id.toString())||null}))}})}catch(e){next(e)}});
export default router;
