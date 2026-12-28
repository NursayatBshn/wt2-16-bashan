import { Router } from "express";
import * as tracksController from "../controllers/tracks.controller.js";
import * as calculatorController from "../controllers/calculator.controller.js";
import { loadItem } from "../middlewares/load-item.js";
import { validate } from "../middlewares/validate.js";
import { trackSchema } from "../services/tracks.service.js";

const router = Router();

router.get("/tracks", tracksController.listJson);
router.post("/tracks", validate(trackSchema), tracksController.createJson);
router.get("/tracks/:id", loadItem, tracksController.showJson);
router.put("/tracks/:id", validate(trackSchema), tracksController.updateJson);
router.delete("/tracks/:id", tracksController.deleteJson);

router.get("/calculate", calculatorController.calculateJson);

export default router;