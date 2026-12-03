// -------------------------------------------------
// Student Learning & Progress routes
// GET  /api/learning                    — active entitlements + accessible chapters + progress
// POST /api/learning/progress/:id       — toggle/mark study material as completed
// -------------------------------------------------

import { Router, Response } from "express";
import prisma from "../config/db.js";
import { requireStudent, AuthRequest } from "../middleware/auth.js";

const router = Router();
router.use(requireStudent);

router.get("/", async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const now = new Date();

    const entitlements = await prisma.entitlement.findMany({
      where: {
        userId,
        isActive: true,
        endDate: { gt: now },
      },
      include: {
        classLevel: {
          include: {
            board: true,
            subjects: {
              include: {
                classLevel: { include: { board: true } },
                chapters: {
                  orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
                  include: { studyMaterials: true },
                },
              },
            },
          },
        },
        subject: {
          include: {
            classLevel: { include: { board: true } },
            chapters: {
              orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
              include: { studyMaterials: true },
            },
          },
        },
        chapter: {
          include: {
            subject: { include: { classLevel: { include: { board: true } } } },
            studyMaterials: true,
          },
        },
      },
      orderBy: { endDate: "asc" },
    });

    const hasGlobalAccess = entitlements.some(
      (e) => e.classId === null && e.subjectId === null && e.chapterId === null
    );

    const accessibleChapters = new Map<number, any>();

    if (hasGlobalAccess) {
      const allChapters = await prisma.chapter.findMany({
        orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
        include: {
          subject: { include: { classLevel: { include: { board: true } } } },
          studyMaterials: true,
        },
      });
      allChapters.forEach((chapter) => accessibleChapters.set(chapter.id, chapter));
    } else {
      entitlements.forEach((entitlement) => {
        // Full Class Pass
        if (entitlement.classLevel && !entitlement.subjectId && !entitlement.chapterId) {
          entitlement.classLevel.subjects.forEach((subject) => {
            subject.chapters.forEach((chapter) => {
              accessibleChapters.set(chapter.id, {
                ...chapter,
                subject,
              });
            });
          });
        }

        // Subject Pass
        if (entitlement.subject) {
          entitlement.subject.chapters.forEach((chapter) => {
            accessibleChapters.set(chapter.id, {
              ...chapter,
              subject: entitlement.subject,
            });
          });
        }

        // Chapter Pass
        if (entitlement.chapter) {
          accessibleChapters.set(entitlement.chapter.id, entitlement.chapter);
        }
      });
    }

    const progressRows = await prisma.studyProgress.findMany({
      where: { userId, completed: true },
      select: { materialId: true, completedAt: true },
    });

    res.json({
      success: true,
      totalChapters: accessibleChapters.size,
      chapters: Array.from(accessibleChapters.values()),
      entitlements: entitlements.map((e) => ({
        id: e.id,
        classId: e.classId,
        subjectId: e.subjectId,
        chapterId: e.chapterId,
        startDate: e.startDate,
        endDate: e.endDate,
        source: e.source,
        label: e.chapter
          ? `Chapter: ${e.chapter.name}`
          : e.subject
          ? `Subject: ${e.subject.name}`
          : e.classLevel
          ? `Full Class: ${e.classLevel.board?.name || ""} ${e.classLevel.name}`
          : "All-Access Pass",
      })),
      completedMaterialIds: progressRows.map((p) => p.materialId),
    });
  } catch (error) {
    console.error("My Learning error:", error);
    res.status(500).json({ message: "Failed to fetch learning content" });
  }
});

// TOGGLE / MARK STUDY MATERIAL COMPLETED
router.post("/progress/:materialId", async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const materialId = Number(req.params.materialId);

    if (!Number.isInteger(materialId) || materialId <= 0) {
      res.status(400).json({ message: "Invalid material ID" });
      return;
    }

    const material = await prisma.studyMaterial.findUnique({ where: { id: materialId } });
    if (!material) {
      res.status(404).json({ message: "Study material not found" });
      return;
    }

    const existing = await prisma.studyProgress.findUnique({
      where: { userId_materialId: { userId, materialId } },
    });

    if (existing) {
      const updated = await prisma.studyProgress.update({
        where: { id: existing.id },
        data: {
          completed: req.body?.completed !== undefined ? Boolean(req.body.completed) : !existing.completed,
          completedAt: new Date(),
        },
      });
      res.json({ success: true, progress: updated });
      return;
    }

    const created = await prisma.studyProgress.create({
      data: { userId, materialId, completed: true },
    });

    res.status(201).json({ success: true, progress: created });
  } catch {
    res.status(500).json({ message: "Failed to update study progress" });
  }
});

export default router;
