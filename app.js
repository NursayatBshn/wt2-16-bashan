import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

import { logger } from "./middlewares/logger.js";
import { notFound } from "./middlewares/not-found.js";
import { errorHandler } from "./middlewares/error-handler.js";

import pagesRouter from "./routes/pages.routes.js";
import tracksRouter from "./routes/tracks.routes.js";
import calculatorRouter from "./routes/calculator.routes.js";
import apiRouter from "./routes/api.routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

app.locals.formatDuration = (totalSeconds) => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
};

// 1. Parsers and static assets
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// 2. Request logger
app.use(logger);

// 3. Mounted routers
app.use("/", pagesRouter);
app.use("/tracks", tracksRouter);
app.use("/calculator", calculatorRouter);
app.use("/api", apiRouter);

// 4. Not found handler
app.use(notFound);

// 5. Central error handler
app.use(errorHandler);

export default app;
