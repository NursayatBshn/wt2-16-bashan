import { Router } from "express";
import * as pagesController from "../controllers/pages.controller.js";

const router = Router();

router.get("/", pagesController.homePage);
router.get("/about", pagesController.aboutPage);

export default router;
