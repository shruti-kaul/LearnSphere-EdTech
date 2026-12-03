// -------------------------------------------------
// Access routes
// GET /api/access/my-access         — student's active entitlements + owned IDs
// GET /api/access/chapter/:id       — verify entitlement (or free sample) for chapter
// GET /api/access/sample/:chapterId — public free sample materials
// -------------------------------------------------

import { Router, Request, Response } from "express";
import prisma from "../config/db.js";
import { requireStudent, AuthRequest } from "../middleware/auth.js";
import { userHasChapterAccess } from "../utils/entitlements.js";

const router = Router();

// PUBLIC: Access free sample chapter materials without purchase
router.get("/sample/:chapterId", async (req: Request, res: Response) => {
  try {
    const chapterId = Number(req.params.chapterId);
    if (!Number.isInteger(chapterId) || chapterId <= 0) {
      res.status(400).json({ message: "Invalid chapter ID" });
      return;
    }

    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: {
        subject: { include: { classLevel: { include: { board: true } } } },
        studyMaterials: true,
      },
    });

    if (!chapter) {
      res.status(404).json({ message: "Chapter not found" });
      return;
    }

    if (!chapter.isFreeSample) {
      res.status(403).json({ message: "This chapter is not a free sample. Purchase a pass to access." });
      return;
    }

    res.json({
      success: true,
      hasAccess: true,
      isFreeSample: true,
      chapter,
      materials: chapter.studyMaterials,
    });
  } catch {
    res.status(500).json({ message: "Failed to fetch sample chapter" });
  }
});

// STUDENT: Active entitlements & quick owned ID sets for UI badges
router.get("/my-access", requireStudent, async (req: AuthRequest, res: Response) => {
  try {
    const entitlements = await prisma.entitlement.findMany({
      where: {
        userId: req.userId,
        isActive: true,
        endDate: { gt: new Date() },
      },
      include: {
        classLevel: { include: { board: true } },
        subject: true,
        chapter: { include: { studyMaterials: true } },
      },
      orderBy: { endDate: "desc" },
    });

    const hasGlobalAccess = entitlements.some(
      (e) => e.classId === null && e.subjectId === null && e.chapterId === null
    );
    const ownedClassIds = entitlements
      .filter((e) => e.classId !== null && e.subjectId === null && e.chapterId === null)
      .map((e) => e.classId as number);
    const ownedSubjectIds = entitlements
      .filter((e) => e.subjectId !== null && e.chapterId === null)
      .map((e) => e.subjectId as number);
    const ownedChapterIds = entitlements
      .filter((e) => e.chapterId !== null)
      .map((e) => e.chapterId as number);

    res.json({
      success: true,
      count: entitlements.length,
      hasGlobalAccess,
      ownedClassIds,
      ownedSubjectIds,
      ownedChapterIds,
      entitlements,
    });
  } catch {
    res.status(500).json({ message: "Failed to fetch access" });
  }
});

// STUDENT: Access check for a chapter (supports chapter, subject, class, global, or free sample)
router.get("/chapter/:id", requireStudent, async (req: AuthRequest, res: Response) => {
  try {
    const chapterId = Number(req.params.id);
    const userId = req.userId!;

    if (!Number.isInteger(chapterId) || chapterId <= 0) {
      res.status(400).json({ message: "Invalid chapter ID" });
      return;
    }

    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: {
        subject: true,
        studyMaterials: true,
      },
    });

    if (!chapter) {
      res.status(404).json({ message: "Chapter not found" });
      return;
    }

    const hasAccess = await userHasChapterAccess(userId, chapter);

    if (!hasAccess) {
      res.status(403).json({
        message: "Purchase a valid pass to access this chapter",
        hasAccess: false,
      });
      return;
    }

    res.json({
      success: true,
      hasAccess: true,
      chapter,
      materials: chapter.studyMaterials,
    });
  } catch {
    res.status(500).json({ message: "Access check failed" });
  }
});

export default router;
