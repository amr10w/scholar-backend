import { Router, type Request, type Response } from "express";
import asyncHandler from "../../lib/async.handler.js";
import statsService from "./stats.service.js";

const router = Router();

// GET / -> headline counts for the hub pages: { data: { research: {...}, industry: {...} } }
router.get(
	"/",
	asyncHandler(async (_: Request, res: Response) => {
		const data = await statsService.getHubStats();
		// Counts change slowly; let browsers and proxies reuse them for a few minutes.
		res.set("Cache-Control", "public, max-age=300");
		res.json({ data });
	}),
);

export default router;
