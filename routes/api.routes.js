import { Router } from "express";
import * as tracksController from "../controllers/tracks.controller.js";
import * as calculatorController from "../controllers/calculator.controller.js";
import { loadItem } from "../middlewares/load-item.js";

const router = Router();

router.get("/tracks", tracksController.listJson);
router.get("/tracks/:id", loadItem, tracksController.showJson);
router.get("/calculate", calculatorController.calculateJson);

export default router;
