import "dotenv/config";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.js";
import noteRoutes from "./routes/notes.js";
import quizRoutes from "./routes/quizzes.js";
import statsRoutes from "./routes/stats.js";
import codeRoutes from "./routes/code.js";
import { recoverStuckNotes } from "./services/longdoc.js";
import { notFound, errorHandler } from "./middleware/error.js";
import { rateLimit, byUser, byLogin } from "./middleware/rateLimit.js";

const app = express();
const isProd = process.env.NODE_ENV === "production";

// Behind Render's proxy: lets req.ip show the student's real IP
app.set("trust proxy", 1);
app.disable("x-powered-by");

// Basic security headers
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  if (isProd) res.set("Strict-Transport-Security", "max-age=15552000");
  next();
});

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "2mb" }));

// Log every request in the server window (helps while debugging and in demos)
app.use((req, res, next) => {
  if (req.originalUrl.endsWith("/status")) return next(); // progress polling: too noisy to log
  const start = Date.now();
  res.on("finish", () =>
    console.log(`${new Date().toLocaleTimeString()}  ${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - start} ms)`)
  );
  next();
});

app.get("/api/health", (req, res) => res.json({ status: "ok", time: new Date() }));

/* ---------- Rate limits: fair use for many students on the free AI quota ---------- */
const MIN = 60 * 1000;
// Every API call: generous, only stops bots
app.use("/api", rateLimit({ windowMs: 15 * MIN, max: 600, key: byUser, message: "Too many requests. Please slow down for a few minutes." }));
// Login / sign-up: stops password guessing
app.use(
  ["/api/auth/login", "/api/auth/register"],
  rateLimit({ windowMs: 15 * MIN, max: 10, key: byLogin, methods: ["POST"], message: "Too many login attempts. Try again in 15 minutes." })
);
// Anything that calls the AI (new notes, quizzes, questions, code explanations)
app.use(
  ["/api/notes", "/api/code"],
  rateLimit({
    windowMs: 60 * MIN,
    max: Number(process.env.AI_REQUESTS_PER_HOUR) || 40,
    key: byUser,
    methods: ["POST"],
    message: "You've used the AI a lot this hour. Please take a short break and try again later.",
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/code", codeRoutes);

// Unknown /api routes -> 404 JSON
app.use("/api", notFound);

/* ---------- The website itself (React build) ---------- */
// In production one server serves both the API and the website, so there is one link to share.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../client/dist");
if (fs.existsSync(path.join(clientDist, "index.html"))) {
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders: (res, file) => {
        // files in /assets have a content hash in their name, so they can be cached for a year
        if (file.includes(`${path.sep}assets${path.sep}`)) res.set("Cache-Control", "public, max-age=31536000, immutable");
      },
    })
  );
  // React Router: every other page is index.html
  app.get("*", (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use(notFound);
app.use(errorHandler);

// Safety net: log unexpected errors instead of letting the whole server crash
process.on("unhandledRejection", (reason) => console.error("⚠️  Unhandled promise rejection:", reason));
process.on("uncaughtException", (err) => console.error("⚠️  Uncaught exception:", err));

const PORT = process.env.PORT || 5000;

connectDB().then(async () => {
  await recoverStuckNotes();
  app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
});
