import { Router } from "express";
import * as tracksController from "../controllers/tracks.controller.js";
import * as playlistsController from "../controllers/playlists.controller.js";
import * as reportsController from "../controllers/reports.controller.js";
import * as externalController from "../controllers/external.controller.js";
import * as calculatorController from "../controllers/calculator.controller.js";
import { loadItem } from "../middlewares/load-item.js";
import { validate } from "../middlewares/validate.js";
import { trackSchema } from "../services/tracks.service.js";
import { addTrackToPlaylistSchema } from "../services/playlists.service.js";

const router = Router();

router.get("/tracks", tracksController.listJson);
router.post("/tracks", validate(trackSchema), tracksController.createJson);
router.get("/tracks/:id", loadItem, tracksController.showJson);
router.put("/tracks/:id", validate(trackSchema), tracksController.updateJson);
router.delete("/tracks/:id", tracksController.deleteJson);

router.get(
  "/tracks/:id/playlists",
  loadItem,
  playlistsController.listTrackPlaylistsJson,
);
router.post(
  "/tracks/:id/playlists",
  loadItem,
  validate(addTrackToPlaylistSchema),
  playlistsController.addTrackToPlaylistJson,
);

router.get("/playlists", playlistsController.listJson);
router.get("/reports/playlists", reportsController.playlistsSummaryJson);
router.get("/external/itunes", externalController.searchItunesJson);
router.get("/calculate", calculatorController.calculateJson);

export default router;
