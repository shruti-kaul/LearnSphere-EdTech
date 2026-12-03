// -------------------------------------------------
// Passes routes (CHAPTER, SUBJECT, MONTHLY, ANNUAL)
// Public listing + Admin CRUD
// -------------------------------------------------

import { Router, Request, Response } from "express";
import prisma from "../config/db.js";
import { requireAdmin, AuthRequest } from "../middleware/auth.js";

const router = Router();

// PUBLIC: Get all active passes (optionally filtered by classId, subjectId, type)
router.get("/", async (req: Request, res: Response) => {
  try {
    const { classId, subjectId, type } = req.query;
    const where: any = { isActive: true };

    if (classId && Number.isInteger(Number(classId))) {
      where.classId = Number(classId);
    }
    if (subjectId && Number.isInteger(Number(subjectId))) {
      where.subjectId = Number(subjectId);
    }
    if (type) {
      where.type = String(type).toUpperCase();
    }

    const passes = await prisma.pass.findMany({
      where,
      include: {
        classLevel: { include: { board: true } },
        subject: { include: { classLevel: { include: { board: true } } } },
        chapter: { include: { subject: true } },
      },
      orderBy: { price: "asc" },
    });

    res.json({ success: true, count: passes.length, passes });
  } catch {
    res.status(500).json({ message: "Failed to fetch passes" });
  }
});

// PUBLIC: Get pass by ID
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid pass ID" });
      return;
    }

    const pass = await prisma.pass.findFirst({
      where: { id, isActive: true },
      include: {
        classLevel: { include: { board: true } },
        subject: { include: { classLevel: { include: { board: true } } } },
        chapter: true,
      },
    });

    if (!pass) {
      res.status(404).json({ message: "Pass not found" });
      return;
    }

    res.json({ success: true, pass });
  } catch {
    res.status(500).json({ message: "Failed to fetch pass" });
  }
});

// ADMIN: Create pass
router.post("/", requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      type,
      price,
      validityDays,
      classId,
      subjectId,
      chapterId,
    } = req.body;

    const allowedTypes = ["CHAPTER", "SUBJECT", "MONTHLY", "ANNUAL"];

    if (!name?.trim() || !allowedTypes.includes(type)) {
      res.status(400).json({ message: "Valid name and pass type are required" });
      return;
    }

    const parsedPrice = Number(price);
    const parsedValidity = Number(validityDays);

    if (
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0 ||
      !Number.isInteger(parsedValidity) ||
      parsedValidity <= 0
    ) {
      res.status(400).json({ message: "Invalid price or validity days" });
      return;
    }

    if (type === "SUBJECT" && !subjectId) {
      res.status(400).json({ message: "Subject ID is required for SUBJECT pass" });
      return;
    }

    if (type === "CHAPTER" && !chapterId) {
      res.status(400).json({ message: "Chapter ID is required for CHAPTER pass" });
      return;
    }

    const pass = await prisma.pass.create({
      data: {
        name: name.trim(),
        type,
        price: parsedPrice,
        validityDays: parsedValidity,
        classId: classId ? Number(classId) : null,
        subjectId: subjectId ? Number(subjectId) : null,
        chapterId: chapterId ? Number(chapterId) : null,
      },
    });

    res.status(201).json({ message: "Pass created successfully", pass });
  } catch {
    res.status(500).json({ message: "Failed to create pass" });
  }
});

// ADMIN: Update pass
router.put("/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid pass ID" });
      return;
    }

    const { name, price, validityDays, isActive, classId, subjectId, chapterId } = req.body;
    const data: any = {};

    if (name !== undefined) data.name = String(name).trim();

    if (price !== undefined) {
      const parsedPrice = Number(price);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        res.status(400).json({ message: "Invalid price" });
        return;
      }
      data.price = parsedPrice;
    }

    if (validityDays !== undefined) {
      const days = Number(validityDays);
      if (!Number.isInteger(days) || days <= 0) {
        res.status(400).json({ message: "Invalid validity days" });
        return;
      }
      data.validityDays = days;
    }

    if (isActive !== undefined) data.isActive = Boolean(isActive);
    if (classId !== undefined) data.classId = classId ? Number(classId) : null;
    if (subjectId !== undefined) data.subjectId = subjectId ? Number(subjectId) : null;
    if (chapterId !== undefined) data.chapterId = chapterId ? Number(chapterId) : null;

    const pass = await prisma.pass.update({ where: { id }, data });

    res.json({ message: "Pass updated successfully", pass });
  } catch {
    res.status(500).json({ message: "Failed to update pass" });
  }
});

// ADMIN: Delete pass
router.delete("/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid pass ID" });
      return;
    }

    await prisma.pass.delete({ where: { id } });

    res.json({ message: "Pass deleted successfully" });
  } catch {
    res.status(500).json({
      message: "Failed to delete pass. It may already be used in an order.",
    });
  }
});

export default router;
