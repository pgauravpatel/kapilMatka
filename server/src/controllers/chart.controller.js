import { getMarketChart } from '../services/chart.service.js';
export async function getChart(req,res,next){try {const chart=await getMarketChart(req.params.marketSlug||req.params.slug,req.validated?.query||req.query);res.json({success:true,data:{market:chart.market,displayMode:chart.displayMode,rows:chart.rows}});} catch(error){next(error)}}
export default getChart;
