import { Router } from "express";
import * as calculatorController from "../controllers/calculator.controller.js";

const router = Router();

router.get("/", calculatorController.calculatorPage);

export default router;
