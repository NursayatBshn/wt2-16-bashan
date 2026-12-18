import { Router } from "express";
import * as tracksController from "../controllers/tracks.controller.js";
import { validate } from "../middlewares/validate.js";
import { loadItem } from "../middlewares/load-item.js";
import { TRACK_GENRES, trackSchema } from "../services/tracks.service.js";

const router = Router();

function withFormContext(mode) {
  return (req, res, next) => {
    const isEdit = mode === "edit";
    res.locals.formContext = {
      view: "tracks/form",
      title: isEdit && req.item ? `Edit: ${req.item.title}` : "Add New Track",
      isEdit,
      track: req.item || null,
      genres: TRACK_GENRES,
    };
    next();
  };
}

router.get("/", tracksController.listPage);
router.get("/new", tracksController.newForm);
router.post(
  "/",
  withFormContext("create"),
  validate(trackSchema),
  tracksController.createPage,
);

router.get("/:id", loadItem, tracksController.showPage);
router.get("/:id/edit", loadItem, tracksController.editForm);
router.post(
  "/:id",
  loadItem,
  withFormContext("edit"),
  validate(trackSchema),
  tracksController.updatePage,
);
router.post("/:id/delete", loadItem, tracksController.deletePage);

export default router;
