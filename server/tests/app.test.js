import { describe,it,expect,beforeAll,afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import createApp from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { validateResult } from '../src/integrations/dpboss/validateResult.js';
import { parseLiveResults } from '../src/integrations/dpboss/parseLiveResults.js';
import { parseDeclaredResult } from '../src/workers/liveResultWatcher.js';

const env={NODE_ENV:'test',PORT:5000,MONGODB_URI:'mongodb://127.0.0.1:27017/Kapil-Matka_test',CLIENT_URL:'http://localhost:5173',LOG_LEVEL:'error'};
const app=createApp(env);

describe('Kapil-Matka backend foundation',()=>{
 it('serves the health endpoint',async()=>{const res=await request(app).get('/api/health');expect(res.status).toBe(200);expect(res.body.success).toBe(true);expect(res.body.data.status).toBe('healthy')});
 it('returns a standard 404 response',async()=>{const res=await request(app).get('/api/unknown');expect(res.status).toBe(404);expect(res.body.success).toBe(false);expect(res.body.code).toBe('ROUTE_NOT_FOUND')});
 it('handles invalid JSON request bodies',async()=>{const res=await request(app).post('/api/auth').set('Content-Type','application/json').send('{bad');expect(res.status).toBe(400)});
 it('loads all Mongoose models and verifies unique chart index',async()=>{await Promise.all(['User','Market','MarketResult','MarketChartData','ForumPost','PostRevision','Comment','PostLike','GuestPostLike','Congratulation','RewardTransaction','AuditLog'].map(async name=>{await import(`../src/models/${name}.js`)}));expect(mongoose.models.Congratulation.schema.indexes().some(([keys])=>keys.originalPostId===1)).toBe(true);expect(mongoose.models.MarketChartData.schema.indexes().some(([keys,options])=>keys.marketId===1&&keys.resultDate===1&&options.unique===true)).toBe(true)});
 it('validates required environment values',()=>{const previous=process.env.MONGODB_URI;delete process.env.MONGODB_URI;expect(()=>loadEnv()).toThrow();if(previous)process.env.MONGODB_URI=previous});
 it('accepts supplied string digits and preserves leading zeros',()=>{const validated=validateResult({openResult:'0',closeResult:'9',jodi:'09',openPanel:'001',closePanel:'750'});expect(validated).toEqual({openResult:'0',closeResult:'9',jodi:'09',openPanel:'001',closePanel:'750'})});
 it('rejects invalid calculated-looking result formats',()=>{expect(()=>validateResult({openPanel:'12'})).toThrow();expect(()=>validateResult({jodi:'123'})).toThrow();expect(()=>validateResult({openResult:'10'})).toThrow()});
 it('parses all paired market names and live values',()=>{const html='<div class="lv-mc"><span class="h8">SUNDAY BAZAR</span><span class="h9">147-2</span><span class="h8">MAIN SRIDEVI DAY</span><span class="h9">Loading...</span></div>';expect(parseLiveResults(html)).toEqual([{name:'SUNDAY BAZAR',key:'sunday-bazar',result:'147-2'},{name:'MAIN SRIDEVI DAY',key:'main-sridevi-day',result:'Loading...'}])});
 it('parses Golden Ank and Final Ank values with line breaks',()=>{const html='<div class="dflex"><div class="j52g4"><h4>Golden Ank</h4><p>4-9-2-7</p></div><div class="j52g4"><h4>Final Ank</h4><div><p>KALYAN MORNING - 8<br>MILAN MORNING - 6</p></div></div></div>';expect(parseLiveResults(html)).toEqual([{name:'Golden Ank',key:'golden-ank',result:'4-9-2-7'},{name:'Final Ank',key:'final-ank',result:'KALYAN MORNING - 8\nMILAN MORNING - 6'}])});
 it('maps open and complete live values to chart fields and ignores loading values',()=>{expect(parseDeclaredResult('735-5')).toEqual({openPanel:'735',openResult:'5',jodi:'5',closePanel:null,closeResult:null});expect(parseDeclaredResult('735-57-962')).toEqual({openPanel:'735',openResult:'5',jodi:'57',closePanel:'962',closeResult:'7'});expect(parseDeclaredResult('Loading...')).toBeNull()});
});
