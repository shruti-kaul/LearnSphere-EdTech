// -------------------------------------------------
// Shared auth middleware — used across routes
// -------------------------------------------------

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma from "../config/db.js";

const JWT_SECRET: string = process.env.JWT_SECRET!;

// Extend Express Request to carry userId and role
export interface AuthRequest extends Request {
  userId?: number;
  userRole?: string;
}

// Any authenticated user (STUDENT or ADMIN)
export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const decoded = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload & {
      userId: number;
    };

    if (!decoded.userId) {
      res.status(401).json({ message: "Invalid token" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true },
    });

    if (!user) {
      res.status(401).json({ message: "User not found" });
      return;
    }

    req.userId = user.id;
    req.userRole = String(user.role);
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}

// ADMIN only
export async function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await requireAuth(req, res, async () => {
    if (req.userRole !== "ADMIN") {
      res.status(403).json({ message: "Admin access required" });
      return;
    }
    next();
  });
}

// STUDENT only
export async function requireStudent(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await requireAuth(req, res, async () => {
    if (req.userRole !== "STUDENT") {
      res.status(403).json({ message: "Student access required" });
      return;
    }
    next();
  });
}

