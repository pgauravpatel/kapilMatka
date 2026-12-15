import { Router } from "express";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import authenticate, { authenticateOptional } from "../middleware/authenticate.js";
import authorizeRole from "../middleware/authorizeRole.js";
import Market from "../models/Market.js";
import MarketChartData from "../models/MarketChartData.js";
import User from "../models/User.js";
import AuditLog from "../models/AuditLog.js";
import { sanitizeMarketHighlightContent } from "../utils/marketHighlightContent.js";
const router = Router();
const adminOnly = authorizeRole("admin", "superadmin");

function fail(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}

function validateOwner(owner) {
  const username = String(owner?.username || "").trim();
  const email = String(owner?.email || "").trim().toLowerCase();
  const mobile = String(owner?.mobile || "").trim();
  const password = owner?.password;
  if (username.length < 3 || username.length > 30) throw fail(400, "VALIDATION_ERROR", "Owner username must be 3 to 30 characters");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) throw fail(400, "VALIDATION_ERROR", "Enter a valid owner email");
  if (!/^\+?[0-9]{10,15}$/.test(mobile)) throw fail(400, "VALIDATION_ERROR", "Enter a valid owner mobile number");
  if (typeof password !== "string" || password.length < 8 || password.length > 72) throw fail(400, "VALIDATION_ERROR", "Owner password must be 8 to 72 characters");
  return { username, email, mobile, password };
}




router.get("/", authenticateOptional, async (req, res, next) => {
  try {
    const markets = await Market.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .lean();

    if (!markets.length) {
      return res.json({
        success: true,
        data: {
          markets: []
        }
      });
    }

    const ids = markets.flatMap((market) => [
      market._id,
      market._id.toString()
    ]);

    const pipeline = [
      {
        $match: {
          marketId: { $in: ids }
        }
      },
      {
        $sort: {
          marketId: 1,
          resultDate: -1
        }
      },
      {
        $group: {
          _id: { $toString: "$marketId" },
          result: { $first: "$$ROOT" }
        }
      },
      {
        $replaceRoot: {
          newRoot: "$result"
        }
      }
    ];

    const latestRecords = await MarketChartData
      .aggregate(pipeline)
      .hint({ marketId: 1, resultDate: -1 })
      .exec();

    console.log(
      `Markets: ${markets.length}, Latest records: ${latestRecords.length}`
    );

    const latest = new Map(
      latestRecords.map((record) => [
        record.marketId.toString(),
        record
      ])
    );

    res.json({
      success: true,
      data: {
        markets: markets.map((m) => ({
          id: m._id,
          slug: m.slug,
          name: m.name,
          openTime: m.openTime,
          closeTime: m.closeTime,
          resultDays: m.resultDays ?? 7,
          isActive: m.isActive,
          isHighlighted: m.isHighlighted || false,
          highlightDetails: sanitizeMarketHighlightContent(m.highlightDetails).html,
          result: latest.get(m._id.toString()) || null
        }))
      }
    });

  } catch (e) {
    console.error("========== GET /api/markets ERROR ==========");
    console.error("Name:", e.name);
    console.error("Message:", e.message);
    console.error("Code:", e.code);
    console.error(e.stack);
    console.error("============================================");

    next(e);
  }
});




router.get("/manage", authenticate, adminOnly, async (_req, res, next) => {
  try {
    const markets = await Market.find().sort({ displayOrder: 1, name: 1 }).lean();
    const ownerIds = markets.map(market => market.ownerUserId).filter(Boolean);
    const owners = await User.find({ _id: { $in: ownerIds } }).select("username email status").lean();
    const ownersById = new Map(owners.map(owner => [owner._id.toString(), owner]));
    res.json({
      success: true,
      data: {
        markets: markets.map(market => ({
          ...market,
          highlightDetails: sanitizeMarketHighlightContent(market.highlightDetails).html,
          owner: ownersById.get(market.ownerUserId?.toString()) || null,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:slug", authenticateOptional, async (req, res, next) => {
  try {
    const market = await Market.findOne({
      slug: req.params.slug,
      isActive: true,
    }).lean();
    if (!market)
      return next(
        Object.assign(new Error("Market not found"), {
          status: 404,
          code: "MARKET_NOT_FOUND",
        }),
      );
    res.json({ success: true, data: { market } });
  } catch (e) {
    next(e);
  }
});

router.post("/", authenticate, adminOnly, async (req, res, next) => {
  let market;
  let owner;
  try {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    const slug = String(body.slug || "").trim().toLowerCase();
    const resultDays = Number(body.resultDays ?? 7);
    const ownerFields = validateOwner(body.owner);
    if (name.length < 2 || name.length > 100) throw fail(400, "VALIDATION_ERROR", "Market name must be 2 to 100 characters");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) throw fail(400, "VALIDATION_ERROR", "Enter a valid market slug");
    if (![5, 6, 7].includes(resultDays)) throw fail(400, "VALIDATION_ERROR", "Result days must be 5, 6, or 7");
    if (await User.exists({ $or: [{ username: ownerFields.username }, { email: ownerFields.email }, { mobile: ownerFields.mobile }] })) {
      throw fail(409, "DUPLICATE_ACCOUNT", "Owner username, mobile, or email is already registered");
    }

    market = await Market.create({
      name,
      slug,
      openTime: body.openTime || undefined,
      closeTime: body.closeTime || undefined,
      resultDays,
      displayOrder: Number.isFinite(Number(body.displayOrder)) ? Number(body.displayOrder) : 0,
    });
    owner = await User.create({
      username: ownerFields.username,
      email: ownerFields.email,
      mobile: ownerFields.mobile,
      passwordHash: await bcrypt.hash(ownerFields.password, 12),
      role: "marketOwner",
      marketId: market._id,
      status: "active",
    });
    market.ownerUserId = owner._id;
    await market.save();
    await AuditLog.create({
      actorUserId: req.user._id,
      targetUserId: owner._id,
      action: "CREATE_MARKET_WITH_OWNER",
      metadata: { marketId: market._id.toString(), marketSlug: market.slug },
    });
    res.status(201).json({
      success: true,
      message: "Market and owner account created",
      data: { market: market.toJSON(), owner: owner.toJSON() },
    });
  } catch (error) {
    const cleanup = [];
    if (owner?._id) cleanup.push(User.deleteOne({ _id: owner._id }));
    if (market?._id) cleanup.push(Market.deleteOne({ _id: market._id }));
    const cleanupResults = await Promise.allSettled(cleanup);
    const cleanupErrors = cleanupResults.filter(result => result.status === "rejected");
    if (cleanupErrors.length) {
      return next(Object.assign(new Error("Market creation failed and cleanup was incomplete"), {
        status: 500,
        code: "MARKET_CREATION_ROLLBACK_FAILED",
        cause: error,
      }));
    }
    next(error);
  }
});

router.patch("/:id", authenticate, adminOnly, async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, "INVALID_OBJECT_ID", "Invalid market ID");
    const allowed = ["name", "openTime", "closeTime", "resultDays", "displayOrder", "isActive", "isHighlighted", "highlightDetails"];
    if (Object.keys(body).some(key => !allowed.includes(key))) throw fail(400, "VALIDATION_ERROR", "Unsupported market field");
    const market = await Market.findById(req.params.id);
    if (!market) throw fail(404, "MARKET_NOT_FOUND", "Market not found");
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2 || name.length > 100) throw fail(400, "VALIDATION_ERROR", "Market name must be 2 to 100 characters");
      market.name = name;
    }
    for (const field of ["openTime", "closeTime"]) {
      if (body[field] !== undefined) market[field] = String(body[field]).trim();
    }
    if (body.resultDays !== undefined) {
      const resultDays = Number(body.resultDays);
      if (![5, 6, 7].includes(resultDays)) throw fail(400, "VALIDATION_ERROR", "Result days must be 5, 6, or 7");
      market.resultDays = resultDays;
    }
    if (body.displayOrder !== undefined) {
      if (!Number.isFinite(Number(body.displayOrder))) throw fail(400, "VALIDATION_ERROR", "displayOrder must be numeric");
      market.displayOrder = Number(body.displayOrder);
    }
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") throw fail(400, "VALIDATION_ERROR", "isActive must be a boolean");
      market.isActive = body.isActive;
      if (market.ownerUserId) {
        await User.updateOne(
          { _id: market.ownerUserId, role: "marketOwner" },
          { $set: { status: market.isActive ? "active" : "disabled" } },
        );
      }
    }
    if (body.isHighlighted !== undefined) {
      if (typeof body.isHighlighted !== "boolean") throw fail(400, "VALIDATION_ERROR", "isHighlighted must be a boolean");
      market.isHighlighted = body.isHighlighted;
    }
    if (body.highlightDetails !== undefined) {
      if (typeof body.highlightDetails !== "string" || body.highlightDetails.length > 5000) {
        throw fail(400, "VALIDATION_ERROR", "Market details must be text under 5,000 characters");
      }
      const sanitized = sanitizeMarketHighlightContent(body.highlightDetails);
      if (sanitized.characterCount > 2000) throw fail(400, "VALIDATION_ERROR", "Market details cannot exceed 2,000 characters");
      market.highlightDetails = sanitized.html;
    }
    await market.save();
    res.json({ success: true, message: "Market updated", data: { market } });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", authenticate, adminOnly, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, "INVALID_OBJECT_ID", "Invalid market ID");
    const market = await Market.findById(req.params.id);
    if (!market) throw fail(404, "MARKET_NOT_FOUND", "Market not found");
    market.isActive = false;
    await market.save();
    if (market.ownerUserId) {
      await User.updateOne({ _id: market.ownerUserId, role: "marketOwner" }, { $set: { status: "disabled" } });
    }
    await AuditLog.create({
      actorUserId: req.user._id,
      targetUserId: market.ownerUserId || undefined,
      action: "DEACTIVATE_MARKET",
      metadata: { marketId: market._id.toString(), marketSlug: market.slug },
    });
    res.json({ success: true, message: "Market deactivated", data: {} });
  } catch (error) {
    next(error);
  }
});

export default router;
