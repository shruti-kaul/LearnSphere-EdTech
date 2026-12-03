// -------------------------------------------------
// Secure Study Material / PDF Access routes
// GET /api/materials/:id/access — returns access metadata (supports free samples & entitled students)
// GET /api/materials/:id/file   — streams local PDF file ONLY after entitlement/sample check
// -------------------------------------------------

import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import path from "path";
import fs from "fs";
import prisma from "../config/db.js";
import { userHasChapterAccess } from "../utils/entitlements.js";

const router = Router();
const JWT_SECRET: string = process.env.JWT_SECRET!;

async function resolveOptionalStudent(req: Request): Promise<{ id: number; role: string } | null> {
  try {
    const headerToken = req.headers.authorization?.split(" ")[1];
    const queryToken = typeof req.query.token === "string" ? req.query.token : undefined;
    const token = headerToken || queryToken;
    if (!token) return null;

    const decoded = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload & { userId: number };
    if (!decoded.userId) return null;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true },
    });

    return user ? { id: user.id, role: String(user.role) } : null;
  } catch {
    return null;
  }
}

router.get("/:id/access", async (req: Request, res: Response) => {
  try {
    const materialId = Number(req.params.id);
    if (!Number.isInteger(materialId) || materialId <= 0) {
      res.status(400).json({ message: "Invalid material ID" });
      return;
    }

    const material = await prisma.studyMaterial.findUnique({
      where: { id: materialId },
      include: { chapter: { include: { subject: true } } },
    });

    if (!material) {
      res.status(404).json({ message: "Material not found" });
      return;
    }

    // Free sample chapters can be viewed cleanly
    if (material.chapter.isFreeSample) {
      res.json({
        success: true,
        isFreeSample: true,
        material: {
          id: material.id,
          title: material.title,
          description: material.description,
          pdfUrl: material.filePath ? `/api/materials/${material.id}/file` : material.pdfUrl,
          isLocalFile: Boolean(material.filePath),
        },
      });
      return;
    }

    const user = await resolveOptionalStudent(req);
    if (!user) {
      res.status(401).json({ message: "Login required to access this PDF" });
      return;
    }

    if (user.role !== "STUDENT" && user.role !== "ADMIN") {
      res.status(403).json({ message: "Access denied" });
      return;
    }

    const hasAccess =
      user.role === "ADMIN" || (await userHasChapterAccess(user.id, material.chapter));

    if (!hasAccess) {
      res.status(403).json({ message: "Purchase a pass to access this PDF" });
      return;
    }

    res.json({
      success: true,
      material: {
        id: material.id,
        title: material.title,
        description: material.description,
        pdfUrl: material.filePath ? `/api/materials/${material.id}/file` : material.pdfUrl,
        isLocalFile: Boolean(material.filePath),
      },
    });
  } catch {
    res.status(500).json({ message: "Failed to check material access" });
  }
});

// STREAM LOCAL PDF FILE SECURELY
router.get("/:id/file", async (req: Request, res: Response) => {
  try {
    const materialId = Number(req.params.id);
    if (!Number.isInteger(materialId) || materialId <= 0) {
      res.status(400).json({ message: "Invalid material ID" });
      return;
    }

    const material = await prisma.studyMaterial.findUnique({
      where: { id: materialId },
      include: { chapter: { include: { subject: true } } },
    });

    if (!material) {
      res.status(404).json({ message: "Material not found" });
      return;
    }

    if (!material.chapter.isFreeSample) {
      const user = await resolveOptionalStudent(req);
      if (!user) {
        res.status(401).json({ message: "Authentication required to view PDF" });
        return;
      }

      const hasAccess =
        user.role === "ADMIN" || (await userHasChapterAccess(user.id, material.chapter));

      if (!hasAccess) {
        res.status(403).json({ message: "Purchase a pass to access this PDF" });
        return;
      }
    }

    if (!material.filePath) {
      // Redirect external URLs only after authorization passed
      res.redirect(material.pdfUrl);
      return;
    }

    const absPath = path.resolve(material.filePath);
    if (!fs.existsSync(absPath)) {
      res.status(404).json({ message: "PDF file not found on server" });
      return;
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${material.fileName || "study-material.pdf"}"`
    );
    res.setHeader("Cache-Control", "private, no-store");
    fs.createReadStream(absPath).pipe(res);
  } catch {
    res.status(500).json({ message: "Failed to serve PDF" });
  }
});

export default router;
