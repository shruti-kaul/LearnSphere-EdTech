// -------------------------------------------------
// Admin routes (ADMIN only)
// Boards, Classes, Subjects, Chapters, Materials (incl. PDF upload),
// Coupons (PERCENTAGE/FLAT), Orders (date/status/search filters),
// Revenue Analytics & Top-selling Products,
// Manual Entitlement Grant/Revoke + Audit Logs
// -------------------------------------------------

import { Router, Response } from "express";
import prisma from "../config/db.js";
import { requireAdmin, AuthRequest } from "../middleware/auth.js";
import { uploadPdf } from "../middleware/upload.js";
import { grantOrExtendEntitlement, logAudit } from "../utils/entitlements.js";

const router = Router();
router.use(requireAdmin);

// ==================================
// BOARD CRUD
// ==================================

router.get("/boards", async (_req, res: Response) => {
  try {
    const boards = await prisma.board.findMany({
      include: { classes: { orderBy: { name: "asc" } } },
      orderBy: { name: "asc" },
    });
    res.json(boards);
  } catch {
    res.status(500).json({ message: "Failed to fetch boards" });
  }
});

router.post("/boards", async (req: AuthRequest, res: Response) => {
  try {
    const { name, description } = req.body;
    if (!name?.trim()) {
      res.status(400).json({ message: "Board name is required" });
      return;
    }
    const board = await prisma.board.create({
      data: { name: name.trim(), description },
    });
    res.status(201).json({ message: "Board created", board });
  } catch (error: any) {
    if (error.code === "P2002") res.status(409).json({ message: "Board already exists" });
    else res.status(500).json({ message: "Failed to create board" });
  }
});

router.delete("/boards/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid board ID" });
      return;
    }
    await prisma.board.delete({ where: { id } });
    res.json({ message: "Board deleted" });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Board not found" });
    else res.status(500).json({ message: "Failed to delete board" });
  }
});

// ==================================
// CLASS LEVEL CRUD
// ==================================

router.get("/classes", async (_req, res: Response) => {
  try {
    const classes = await prisma.classLevel.findMany({
      include: { board: true, _count: { select: { subjects: true } } },
      orderBy: [{ boardId: "asc" }, { name: "asc" }],
    });
    res.json(classes);
  } catch {
    res.status(500).json({ message: "Failed to fetch classes" });
  }
});

router.post("/classes", async (req: AuthRequest, res: Response) => {
  try {
    const { name, boardId } = req.body;
    if (!name?.trim() || !Number.isInteger(Number(boardId))) {
      res.status(400).json({ message: "Class name and boardId are required" });
      return;
    }
    const classLevel = await prisma.classLevel.create({
      data: { name: name.trim(), boardId: Number(boardId) },
      include: { board: true },
    });
    res.status(201).json({ message: "Class created", classLevel });
  } catch (error: any) {
    if (error.code === "P2002") res.status(409).json({ message: "Class already exists in this board" });
    else if (error.code === "P2003") res.status(404).json({ message: "Board not found" });
    else res.status(500).json({ message: "Failed to create class" });
  }
});

router.delete("/classes/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid class ID" });
      return;
    }
    await prisma.classLevel.delete({ where: { id } });
    res.json({ message: "Class deleted" });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Class not found" });
    else res.status(500).json({ message: "Failed to delete class" });
  }
});

// ==================================
// SUBJECT CRUD
// ==================================

router.post("/subjects", async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, classId, category, imageUrl } = req.body;
    if (!name?.trim()) {
      res.status(400).json({ message: "Subject name is required" });
      return;
    }
    const subject = await prisma.subject.create({
      data: {
        name: name.trim(),
        description,
        category: category?.trim() || "Science",
        imageUrl: imageUrl?.trim() || null,
        classId: classId ? Number(classId) : null,
      },
      include: { classLevel: { include: { board: true } } },
    });
    res.status(201).json({ message: "Subject created", subject });
  } catch (error: any) {
    if (error.code === "P2002") res.status(409).json({ message: "Subject already exists in this class" });
    else if (error.code === "P2003") res.status(404).json({ message: "Class not found" });
    else res.status(500).json({ message: "Failed to create subject" });
  }
});

router.get("/subjects", async (_req, res: Response) => {
  try {
    const subjects = await prisma.subject.findMany({
      include: {
        classLevel: { include: { board: true } },
        chapters: { include: { studyMaterials: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(subjects);
  } catch {
    res.status(500).json({ message: "Failed to fetch subjects" });
  }
});

router.put("/subjects/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid subject ID" });
      return;
    }
    const { name, description, classId, category, imageUrl } = req.body;
    const subject = await prisma.subject.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(category !== undefined ? { category } : {}),
        ...(imageUrl !== undefined ? { imageUrl } : {}),
        ...(classId !== undefined ? { classId: classId ? Number(classId) : null } : {}),
      },
    });
    res.json({ message: "Subject updated", subject });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Subject not found" });
    else if (error.code === "P2002") res.status(409).json({ message: "Subject name already exists in this class" });
    else res.status(500).json({ message: "Failed to update subject" });
  }
});

router.delete("/subjects/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid subject ID" });
      return;
    }
    await prisma.subject.delete({ where: { id } });
    res.json({ message: "Subject deleted" });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Subject not found" });
    else res.status(500).json({ message: "Failed to delete subject" });
  }
});

// ==================================
// CHAPTER CRUD (supports isFreeSample & orderIndex)
// ==================================

router.post("/chapters", async (req: AuthRequest, res: Response) => {
  try {
    const { name, subjectId, isFreeSample, orderIndex } = req.body;
    if (!name?.trim() || !Number.isInteger(Number(subjectId))) {
      res.status(400).json({ message: "Valid chapter name and subjectId are required" });
      return;
    }
    const chapter = await prisma.chapter.create({
      data: {
        name: name.trim(),
        subjectId: Number(subjectId),
        isFreeSample: Boolean(isFreeSample),
        orderIndex: orderIndex !== undefined ? Number(orderIndex) : 0,
      },
    });
    res.status(201).json({ message: "Chapter created", chapter });
  } catch (error: any) {
    if (error.code === "P2003") res.status(404).json({ message: "Subject not found" });
    else if (error.code === "P2002") res.status(409).json({ message: "Chapter already exists in this subject" });
    else res.status(500).json({ message: "Failed to create chapter" });
  }
});

router.get("/chapters", async (_req, res: Response) => {
  try {
    const chapters = await prisma.chapter.findMany({
      include: {
        subject: { include: { classLevel: { include: { board: true } } } },
        studyMaterials: true,
      },
      orderBy: [{ subjectId: "asc" }, { orderIndex: "asc" }, { id: "asc" }],
    });
    res.json(chapters);
  } catch {
    res.status(500).json({ message: "Failed to fetch chapters" });
  }
});

router.put("/chapters/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid chapter ID" });
      return;
    }
    const { name, subjectId, isFreeSample, orderIndex } = req.body;
    const chapter = await prisma.chapter.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(subjectId !== undefined ? { subjectId: Number(subjectId) } : {}),
        ...(isFreeSample !== undefined ? { isFreeSample: Boolean(isFreeSample) } : {}),
        ...(orderIndex !== undefined ? { orderIndex: Number(orderIndex) } : {}),
      },
    });
    res.json({ message: "Chapter updated", chapter });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Chapter or subject not found" });
    else if (error.code === "P2002") res.status(409).json({ message: "Chapter already exists in this subject" });
    else res.status(500).json({ message: "Failed to update chapter" });
  }
});

router.delete("/chapters/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid chapter ID" });
      return;
    }
    await prisma.chapter.delete({ where: { id } });
    res.json({ message: "Chapter deleted" });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Chapter not found" });
    else res.status(500).json({ message: "Failed to delete chapter" });
  }
});

// ==================================
// STUDY MATERIAL CRUD (supports Multer PDF upload OR URL)
// ==================================

router.post(
  "/materials",
  uploadPdf.single("pdfFile"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { title, description, pdfUrl, chapterId } = req.body;
      const uploadedFile = req.file;

      if (!title?.trim() || !chapterId || (!pdfUrl?.trim() && !uploadedFile)) {
        res.status(400).json({
          message: "Title, chapterId, and either a PDF file upload or pdfUrl are required",
        });
        return;
      }

      const material = await prisma.studyMaterial.create({
        data: {
          title: title.trim(),
          description,
          pdfUrl: uploadedFile ? "local-protected" : pdfUrl.trim(),
          filePath: uploadedFile ? uploadedFile.path : null,
          fileName: uploadedFile ? uploadedFile.originalname : null,
          chapterId: Number(chapterId),
        },
      });

      res.status(201).json({ message: "Study material created", material });
    } catch (error: any) {
      if (error.code === "P2003") res.status(404).json({ message: "Chapter not found" });
      else res.status(500).json({ message: error.message || "Failed to create study material" });
    }
  }
);

router.get("/materials", async (_req, res: Response) => {
  try {
    const materials = await prisma.studyMaterial.findMany({
      include: {
        chapter: { include: { subject: { include: { classLevel: { include: { board: true } } } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(materials);
  } catch {
    res.status(500).json({ message: "Failed to fetch materials" });
  }
});

router.put(
  "/materials/:id",
  uploadPdf.single("pdfFile"),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ message: "Invalid material ID" });
        return;
      }
      const { title, description, pdfUrl, chapterId } = req.body;
      const uploadedFile = req.file;

      const material = await prisma.studyMaterial.update({
        where: { id },
        data: {
          ...(title !== undefined ? { title: String(title).trim() } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(uploadedFile
            ? { pdfUrl: "local-protected", filePath: uploadedFile.path, fileName: uploadedFile.originalname }
            : pdfUrl !== undefined
            ? { pdfUrl: String(pdfUrl).trim(), filePath: null, fileName: null }
            : {}),
          ...(chapterId !== undefined ? { chapterId: Number(chapterId) } : {}),
        },
      });
      res.json({ message: "Study material updated", material });
    } catch (error: any) {
      if (error.code === "P2025") res.status(404).json({ message: "Material or chapter not found" });
      else res.status(500).json({ message: "Failed to update material" });
    }
  }
);

router.delete("/materials/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid material ID" });
      return;
    }
    await prisma.studyMaterial.delete({ where: { id } });
    res.json({ message: "Study material deleted" });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Material not found" });
    else res.status(500).json({ message: "Failed to delete material" });
  }
});

// ==================================
// COUPON CRUD (PERCENTAGE or FLAT)
// ==================================

router.post("/coupons", async (req: AuthRequest, res: Response) => {
  try {
    const {
      code,
      discountType = "PERCENTAGE",
      discountValue,
      discountPercent, // backward-compatible fallback
      maxDiscount,
      minOrderAmount,
      validFrom,
      validUntil,
      usageLimit,
    } = req.body;

    const value = discountValue ?? discountPercent;

    if (!code?.trim() || value === undefined || !validFrom || !validUntil) {
      res.status(400).json({ message: "code, discountValue, validFrom and validUntil are required" });
      return;
    }

    const type = String(discountType).toUpperCase();
    if (type !== "PERCENTAGE" && type !== "FLAT") {
      res.status(400).json({ message: "discountType must be PERCENTAGE or FLAT" });
      return;
    }

    const parsedVal = Number(value);
    if (!Number.isFinite(parsedVal) || parsedVal <= 0 || (type === "PERCENTAGE" && parsedVal > 100)) {
      res.status(400).json({
        message: type === "PERCENTAGE" ? "Percentage must be between 1 and 100" : "Flat discount must be > 0",
      });
      return;
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: code.trim().toUpperCase(),
        discountType: type as any,
        discountValue: parsedVal,
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        minOrderAmount: minOrderAmount ? Number(minOrderAmount) : null,
        validFrom: new Date(validFrom),
        validUntil: new Date(validUntil),
        usageLimit: usageLimit ? Number(usageLimit) : null,
      },
    });

    res.status(201).json({ message: "Coupon created", coupon });
  } catch (error: any) {
    if (error.code === "P2002") res.status(409).json({ message: "Coupon code already exists" });
    else res.status(500).json({ message: "Failed to create coupon" });
  }
});

router.get("/coupons", async (_req, res: Response) => {
  try {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
    res.json(coupons);
  } catch {
    res.status(500).json({ message: "Failed to fetch coupons" });
  }
});

router.put("/coupons/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid coupon ID" });
      return;
    }
    const { isActive, usageLimit, validUntil, maxDiscount, discountValue, discountType } = req.body;
    const coupon = await prisma.coupon.update({
      where: { id },
      data: {
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(usageLimit !== undefined ? { usageLimit: usageLimit ? Number(usageLimit) : null } : {}),
        ...(validUntil !== undefined ? { validUntil: new Date(validUntil) } : {}),
        ...(maxDiscount !== undefined ? { maxDiscount: maxDiscount ? Number(maxDiscount) : null } : {}),
        ...(discountValue !== undefined ? { discountValue: Number(discountValue) } : {}),
        ...(discountType !== undefined ? { discountType } : {}),
      },
    });
    res.json({ message: "Coupon updated", coupon });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Coupon not found" });
    else res.status(500).json({ message: "Failed to update coupon" });
  }
});

router.delete("/coupons/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid coupon ID" });
      return;
    }
    await prisma.coupon.delete({ where: { id } });
    res.json({ message: "Coupon deleted" });
  } catch (error: any) {
    if (error.code === "P2025") res.status(404).json({ message: "Coupon not found" });
    else res.status(500).json({ message: "Failed to delete coupon" });
  }
});

// ==================================
// ADMIN — ORDERS WITH DATE / STATUS / SEARCH FILTERS
// ==================================

router.get("/orders", async (req: AuthRequest, res: Response) => {
  try {
    const { status, from, to, search } = req.query;
    const where: any = {};

    if (status && String(status) !== "ALL") {
      where.status = String(status).toUpperCase();
    }

    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(String(from));
      if (to) {
        const endDate = new Date(String(to));
        endDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = endDate;
      }
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      const maybeId = Number(q.replace(/^#/, ""));
      where.OR = [
        ...(Number.isInteger(maybeId) && maybeId > 0 ? [{ id: maybeId }] : []),
        { invoiceNumber: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: { include: { pass: true } },
        payment: true,
        coupon: true,
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, count: orders.length, orders });
  } catch {
    res.status(500).json({ message: "Failed to fetch orders" });
  }
});

// ==================================
// ADMIN — REVENUE ANALYTICS & TOP-SELLING PRODUCTS
// ==================================

router.get("/analytics", async (_req, res: Response) => {
  try {
    const [
      confirmedOrders,
      totalOrdersCount,
      pendingOrdersCount,
      failedPaymentsCount,
      activeEntitlementsCount,
      totalStudentsCount,
      orderItemsConfirmed,
    ] = await Promise.all([
      prisma.order.findMany({
        where: { status: "CONFIRMED" },
        select: {
          id: true,
          totalAmount: true,
          upgradeCredit: true,
          discount: true,
          taxAmount: true,
          finalAmount: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.payment.count({ where: { status: "FAILED" } }),
      prisma.entitlement.count({ where: { isActive: true, endDate: { gt: new Date() } } }),
      prisma.user.count({ where: { role: "STUDENT" } }),
      prisma.orderItem.findMany({
        where: { order: { status: "CONFIRMED" } },
        include: { pass: true },
      }),
    ]);

    const totalRevenue = Number(
      confirmedOrders.reduce((s, o) => s + Number(o.finalAmount), 0).toFixed(2)
    );
    const totalGstCollected = Number(
      confirmedOrders.reduce((s, o) => s + Number(o.taxAmount), 0).toFixed(2)
    );
    const totalDiscounts = Number(
      confirmedOrders.reduce((s, o) => s + Number(o.discount), 0).toFixed(2)
    );

    // Group top-selling passes
    const passSalesMap = new Map<
      number,
      { passId: number; name: string; type: string; unitsSold: number; revenue: number }
    >();

    for (const item of orderItemsConfirmed) {
      const existing = passSalesMap.get(item.passId) || {
        passId: item.passId,
        name: item.pass.name,
        type: item.pass.type,
        unitsSold: 0,
        revenue: 0,
      };
      existing.unitsSold += 1;
      existing.revenue = Number((existing.revenue + Number(item.price)).toFixed(2));
      passSalesMap.set(item.passId, existing);
    }

    const topSellingProducts = Array.from(passSalesMap.values())
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
      .slice(0, 10);

    // Group revenue by date (last 14 days)
    const dailyMap = new Map<string, number>();
    for (const o of confirmedOrders) {
      const day = o.createdAt.toISOString().slice(0, 10);
      dailyMap.set(day, Number(((dailyMap.get(day) || 0) + Number(o.finalAmount)).toFixed(2)));
    }
    const revenueByDay = Array.from(dailyMap.entries())
      .map(([date, revenue]) => ({ date, revenue }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    res.json({
      success: true,
      metrics: {
        totalRevenue,
        totalGstCollected,
        totalDiscounts,
        confirmedOrders: confirmedOrders.length,
        pendingOrders: pendingOrdersCount,
        totalOrders: totalOrdersCount,
        failedPayments: failedPaymentsCount,
        activeEntitlements: activeEntitlementsCount,
        totalStudents: totalStudentsCount,
      },
      topSellingProducts,
      revenueByDay,
    });
  } catch (error) {
    console.error("Analytics error:", error);
    res.status(500).json({ message: "Failed to load analytics" });
  }
});

// ==================================
// ADMIN — ENTITLEMENTS + MANUAL GRANT / REVOKE + AUDIT LOGS
// ==================================

router.get("/entitlements", async (_req, res: Response) => {
  try {
    const entitlements = await prisma.entitlement.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        classLevel: { include: { board: true } },
        subject: true,
        chapter: true,
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ success: true, count: entitlements.length, entitlements });
  } catch {
    res.status(500).json({ message: "Failed to fetch entitlements" });
  }
});

// MANUAL GRANT
router.post("/entitlements/grant", async (req: AuthRequest, res: Response) => {
  try {
    const { userId, classId, subjectId, chapterId, validityDays = 30, reason } = req.body;

    if (!userId || !Number.isInteger(Number(userId))) {
      res.status(400).json({ message: "Valid userId is required" });
      return;
    }

    if (!reason?.trim()) {
      res.status(400).json({ message: "A reason is required for manual entitlement grants" });
      return;
    }

    const days = Number(validityDays);
    if (!Number.isInteger(days) || days <= 0) {
      res.status(400).json({ message: "validityDays must be a positive integer" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!user) {
      res.status(404).json({ message: "Student not found" });
      return;
    }

    const entitlement = await grantOrExtendEntitlement({
      userId: Number(userId),
      classId: classId ? Number(classId) : null,
      subjectId: subjectId ? Number(subjectId) : null,
      chapterId: chapterId ? Number(chapterId) : null,
      validityDays: days,
      source: "MANUAL_GRANT",
      grantReason: reason.trim(),
      actorId: req.userId!,
    });

    res.status(201).json({ message: "Entitlement granted successfully", entitlement });
  } catch (error) {
    console.error("Manual grant error:", error);
    res.status(500).json({ message: "Failed to grant entitlement" });
  }
});

// MANUAL REVOKE
router.post("/entitlements/:id/revoke", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { reason } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid entitlement ID" });
      return;
    }

    if (!reason?.trim()) {
      res.status(400).json({ message: "A reason is required to revoke an entitlement" });
      return;
    }

    const existing = await prisma.entitlement.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: "Entitlement not found" });
      return;
    }

    const entitlement = await prisma.entitlement.update({
      where: { id },
      data: {
        isActive: false,
        revokeReason: reason.trim(),
      },
    });

    await logAudit({
      actorId: req.userId!,
      action: "ENTITLEMENT_REVOKE",
      targetType: "Entitlement",
      targetId: entitlement.id,
      reason: reason.trim(),
      metadata: {
        userId: entitlement.userId,
        classId: entitlement.classId,
        subjectId: entitlement.subjectId,
        chapterId: entitlement.chapterId,
      },
    });

    res.json({ message: "Entitlement revoked successfully", entitlement });
  } catch {
    res.status(500).json({ message: "Failed to revoke entitlement" });
  }
});

// AUDIT LOGS VIEW
router.get("/audit-logs", async (req: AuthRequest, res: Response) => {
  try {
    const { action, targetType } = req.query;
    const where: any = {};
    if (action) where.action = String(action);
    if (targetType) where.targetType = String(targetType);

    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        actor: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    res.json({ success: true, count: logs.length, logs });
  } catch {
    res.status(500).json({ message: "Failed to fetch audit logs" });
  }
});

// ==================================
// ADMIN — USERS LIST
// ==================================

router.get("/users", async (_req, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ success: true, count: users.length, users });
  } catch {
    res.status(500).json({ message: "Failed to fetch users" });
  }
});

export default router;
