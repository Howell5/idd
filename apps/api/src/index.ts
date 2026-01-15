import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from apps/api directory
dotenv.config({ path: path.resolve(__dirname, "../.env") });

// Configure HTTP proxy for Node.js fetch
const proxyUrl =
  process.env.HTTPS_PROXY ||
  process.env.https_proxy ||
  process.env.HTTP_PROXY ||
  process.env.http_proxy ||
  process.env.ALL_PROXY ||
  process.env.all_proxy;

if (proxyUrl) {
  import("undici")
    .then(({ ProxyAgent, setGlobalDispatcher }) => {
      setGlobalDispatcher(new ProxyAgent(proxyUrl));
      console.log(`[Proxy] HTTP proxy configured: ${proxyUrl}`);
    })
    .catch(() => {
      console.warn("[Proxy] Failed to configure proxy: undici not available");
    });
}

import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import type { ServerType } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { validateEnv } from "./env";
import uploadRoute from "./routes/upload";
import segmentRoute from "./routes/segment";
import vectorizeRoute from "./routes/vectorize";
import downloadRoute from "./routes/download";
import { cleanExpiredSessions } from "./services/storage";

const env = validateEnv();

const getAllowedOrigins = () => {
  if (env.NODE_ENV === "production") {
    const frontendUrl = process.env.FRONTEND_URL;
    if (!frontendUrl) {
      console.warn("⚠️  FRONTEND_URL not set in production");
      return [];
    }
    return [frontendUrl];
  }
  return ["http://localhost:5173", "http://localhost:5174"];
};

const baseApp = new Hono();

baseApp.onError((err, c) => {
  console.error("[Error] Unhandled error:", err.message, err.stack);
  return c.json(
    {
      success: false,
      error: {
        message: env.NODE_ENV === "production" ? "Internal server error" : err.message,
        code: "INTERNAL_ERROR",
      },
    },
    500,
  );
});

baseApp.use("*", logger());
baseApp.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return origin;
      const allowedOrigins = getAllowedOrigins();
      return allowedOrigins.includes(origin) ? origin : null;
    },
    credentials: true,
  }),
);

// Serve static files from temp directory
baseApp.use("/temp/*", serveStatic({ root: "./" }));

const app = baseApp
  .get("/", (c) => {
    return c.json({
      message: "Image to Vectors API",
      version: "1.0.0",
    });
  })
  .get("/health", (c) => {
    return c.json({ status: "ok" });
  })
  .route("/api/upload", uploadRoute)
  .route("/api/segment", segmentRoute)
  .route("/api/vectorize", vectorizeRoute)
  .route("/api/download", downloadRoute);

export type AppType = typeof app;

let server: ServerType | null = null;

if (process.env.NODE_ENV !== "test") {
  // Clean expired sessions on startup
  cleanExpiredSessions().then((count) => {
    if (count > 0) {
      console.log(`[Cleanup] Removed ${count} expired sessions`);
    }
  });

  console.log(`🚀 Server running on http://localhost:${env.PORT}`);
  server = serve({
    fetch: app.fetch,
    port: env.PORT,
  });
}

async function gracefulShutdown(signal: string) {
  console.log(`\n[Shutdown] ${signal} received, starting graceful shutdown...`);

  if (server) {
    console.log("[Shutdown] Closing HTTP server...");
    await new Promise<void>((resolve, reject) => {
      server!.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  console.log("[Shutdown] Graceful shutdown complete");
  process.exit(0);
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

export default app;
