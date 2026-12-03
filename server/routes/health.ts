// -------------------------------------------------
// Health-check route — GET /api/health
// Tests both the server and database connectivity.
// -------------------------------------------------

import { Router, Request, Response } from "express";
import prisma from "../config/db.js";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  try {
    // Run a lightweight query to confirm the database is reachable
    const userCount = await prisma.user.count();

    res.status(200).json({
      status: "ok",
      message: "Server and database are running!",
      database: "connected",
      userCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check failed:", error);

    res.status(500).json({
      status: "error",
      message: "Server is running but database connection failed.",
      database: "disconnected",
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
