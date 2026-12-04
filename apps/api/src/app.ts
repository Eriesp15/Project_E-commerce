import path from "node:path";
import fs from "node:fs";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requireAuth } from "./middleware/auth.js";
import { authRouter } from "./routes/auth.js";
import { customersRouter } from "./routes/customers.js";
import { productsRouter } from "./routes/products.js";
import { opportunitiesRouter } from "./routes/opportunities.js";
import { activitiesRouter } from "./routes/activities.js";
import { quotesRouter } from "./routes/quotes.js";
import { analyticsRouter } from "./routes/analytics.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || origin === config.webOrigin) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 500,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => config.isTest,
  });
  app.use("/api", limiter);

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    skip: () => config.isTest,
    message: {
      error: { code: "TOO_MANY_ATTEMPTS", message: "Demasiados intentos. Espera unos minutos." },
    },
  });

  app.use("/uploads", express.static(path.resolve(process.cwd(), config.uploadDir)));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "business-hub-api" });
  });

  app.use("/api/auth/login", loginLimiter);
  app.use("/api/auth", authRouter);
  app.use("/api/customers", requireAuth, customersRouter);
  app.use("/api/products", requireAuth, productsRouter);
  app.use("/api/opportunities", requireAuth, opportunitiesRouter);
  app.use("/api/activities", requireAuth, activitiesRouter);
  app.use("/api/quotes", requireAuth, quotesRouter);
  app.use("/api/analytics", requireAuth, analyticsRouter);

  const webDist = path.resolve(process.cwd(), "../web/dist");
  if (config.nodeEnv === "production" && fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.use((_req, res) => res.sendFile(path.join(webDist, "index.html")));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
