import { Router } from "express";
import { z } from "zod";
import validateRequest from "../middleware/validateRequest.js";
import { getMarketChart } from "../services/chart.service.js";
import { authenticateOptional } from "../middleware/authenticate.js";
const router = Router();
const schema = z.object({
  params: z.object({ slug: z.string().trim().min(1) }),
  query: z
    .object({
      start: z.string().optional(),
      end: z.string().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      range: z.enum(["7", "30", "90", "custom", "all"]).optional(),
      displayMode: z.enum(["jodi", "both"]).optional(),
      limit: z.coerce.number().int().min(1).max(1000).optional(),
    })
    .passthrough(),
  body: z.object({}).passthrough().optional(),
});
router.get("/:slug", authenticateOptional, validateRequest(schema), async (req, res, next) => {
  try {
    const query = {
      ...req.validated.query,
      startDate: req.validated.query.startDate || req.validated.query.start,
      endDate: req.validated.query.endDate || req.validated.query.end,
      displayMode: req.validated.query.displayMode || "both",
    };
    const chart = await getMarketChart(req.validated.params.slug, query);
    res.json({
      success: true,
      data: {
        market: chart.market,
        displayMode: chart.displayMode,
        rows: chart.rows,
      },
    });
  } catch (error) {
    next(error);
  }
});
export default router;
