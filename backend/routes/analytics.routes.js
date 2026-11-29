import { Router } from "express";
import { protect } from "../middleware/auth.middleware.js";
import { getOverview, databaseStatus } from "../controllers/analytics.controller.js";

const router = Router();
router.use(protect);
router.get("/overview", getOverview);
router.get("/database", databaseStatus);

export default router;