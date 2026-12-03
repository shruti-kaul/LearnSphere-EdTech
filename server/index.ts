// -------------------------------------------------
// Express API Server — entry point
// -------------------------------------------------

import "dotenv/config";
import express, { Request, Response } from "express";
import cors from "cors";
import healthRouter from "./routes/health.js";
import authRouter from "./routes/auth.js";
import subjectsRouter from "./routes/subjects.js";
import adminRouter from "./routes/admin.js";
import passesRouter from "./routes/passes.js";
import ordersRouter from "./routes/orders.js";
import paymentsRouter from "./routes/payments.js";
import accessRouter from "./routes/access.js";
import materialsRouter from "./routes/materials.js";
import learningRoutes from "./routes/learning.js";

// ---- Create the Express app ----
const app = express();

// ---- Middleware ----
// Allow requests from the Vite dev server (default port 5173)
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

// Parse incoming JSON request bodies
app.use(express.json({
  verify: (req: Request, res: Response, buf: Buffer) => {
    if (req.originalUrl === "/api/payments/webhook") {
      (req as any).rawBody = Buffer.from(buf);
    }
  },
}));

// ---- Routes ----
app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/subjects", subjectsRouter);
app.use("/api/passes", passesRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/access", accessRouter);
app.use("/api/materials", materialsRouter);
app.use("/api/learning", learningRoutes);

// Simple root route so you know the server is alive
app.get("/", (_req, res) => {
  res.json({ message: "EdTech API is running!" });
});

// ---- Start the server ----
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`\n🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📡 Health check at  http://localhost:${PORT}/api/health\n`);
});
