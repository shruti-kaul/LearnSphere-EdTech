// -------------------------------------------------
// Public Catalogue routes (Board -> Class -> Subject -> Chapter)
// Note: Paid StudyMaterial pdfUrls are NOT returned here;
//       they are served only through gated /api/materials & /api/access.
// -------------------------------------------------

import { Router, Request, Response } from "express";
import prisma from "../config/db.js";

const router = Router();

// GET /api/subjects/boards — Full Board -> Class hierarchy
router.get("/boards", async (_req: Request, res: Response) => {
  try {
    const boards = await prisma.board.findMany({
      include: {
        classes: {
          orderBy: { name: "asc" },
          include: {
            _count: { select: { subjects: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    });

    res.json({ success: true, boards });
  } catch (error) {
    console.error("Fetch boards error:", error);
    res.status(500).json({ message: "Failed to fetch boards" });
  }
});

// GET /api/subjects — Browse & filter subjects by boardId, classId, category, search, freeSample
router.get("/", async (req: Request, res: Response) => {
  try {
    const { boardId, classId, category, search, freeSample } = req.query;

    const where: any = {};

    if (classId && Number.isInteger(Number(classId))) {
      where.classId = Number(classId);
    } else if (boardId && Number.isInteger(Number(boardId))) {
      where.classLevel = { boardId: Number(boardId) };
    }

    if (category && String(category) !== "All") {
      where.category = String(category);
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        {
          chapters: {
            some: { name: { contains: q, mode: "insensitive" } },
          },
        },
      ];
    }

    if (freeSample === "true") {
      where.chapters = { some: { isFreeSample: true } };
    }

    const subjects = await prisma.subject.findMany({
      where,
      include: {
        classLevel: { include: { board: true } },
        chapters: {
          orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
          select: {
            id: true,
            name: true,
            isFreeSample: true,
            orderIndex: true,
            studyMaterials: {
              select: { id: true, title: true, description: true },
            },
          },
        },
      },
      orderBy: { id: "asc" },
    });

    res.json(subjects);
  } catch (error) {
    console.error("Fetch subjects error:", error);
    res.status(500).json({ message: "Failed to fetch subjects" });
  }
});

// GET /api/subjects/:id — Subject details (without leaking paid pdfUrl)
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid subject ID" });
      return;
    }

    const subject = await prisma.subject.findUnique({
      where: { id },
      include: {
        classLevel: { include: { board: true } },
        chapters: {
          orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
          select: {
            id: true,
            name: true,
            subjectId: true,
            isFreeSample: true,
            orderIndex: true,
            studyMaterials: {
              select: { id: true, title: true, description: true },
            },
          },
        },
      },
    });

    if (!subject) {
      res.status(404).json({ message: "Subject not found" });
      return;
    }

    res.json(subject);
  } catch {
    res.status(500).json({ message: "Failed to fetch subject" });
  }
});

export default router;
