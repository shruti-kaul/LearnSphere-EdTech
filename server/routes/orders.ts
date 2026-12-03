// -------------------------------------------------
// Orders routes (STUDENT & Invoice access)
// POST /api/orders/preview      — compute live cart price, upgrade credit, coupon & GST
// POST /api/orders              — create order with server-side paise pricing
// GET  /api/orders              — list student's orders
// GET  /api/orders/:id          — get single order
// GET  /api/orders/:id/invoice  — get GST invoice breakdown
// -------------------------------------------------

import { Router, Response } from "express";
import prisma from "../config/db.js";
import { requireAuth, requireStudent, AuthRequest } from "../middleware/auth.js";
import {
  calculateOrderPricing,
  CouponInput,
  OwnedEntitlementInput,
  PricingPassInput,
} from "../utils/pricing.js";
import { logAudit } from "../utils/entitlements.js";

const router = Router();

async function preparePricingInputs(
  tx: any,
  userId: number,
  passIds: number[],
  couponCode?: string | null
) {
  const passesRaw = await tx.pass.findMany({
    where: { id: { in: passIds }, isActive: true },
    include: {
      subject: true,
      chapter: { include: { subject: true } },
    },
  });

  if (passesRaw.length !== passIds.length) {
    throw new Error("One or more passes are unavailable");
  }

  const passes: PricingPassInput[] = passesRaw.map((p: any) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    price: Number(p.price),
    validityDays: p.validityDays,
    classId: p.classId,
    subjectId: p.subjectId,
    chapterId: p.chapterId,
    chapterSubjectId: p.chapter?.subjectId ?? null,
    chapterClassId: p.chapter?.subject?.classId ?? null,
    subjectClassId: p.subject?.classId ?? null,
  }));

  // Load user's active entitlements + chapter pass prices for upgrade credit
  const entitlementsRaw = await tx.entitlement.findMany({
    where: {
      userId,
      isActive: true,
      endDate: { gt: new Date() },
    },
    include: {
      chapter: {
        include: {
          passes: { where: { type: "CHAPTER", isActive: true }, take: 1 },
        },
      },
    },
  });

  const ownedEntitlements: OwnedEntitlementInput[] = entitlementsRaw.map((e: any) => ({
    id: e.id,
    classId: e.classId,
    subjectId: e.subjectId,
    chapterId: e.chapterId,
    isActive: e.isActive,
    endDate: e.endDate,
    chapterSubjectId: e.chapter?.subjectId ?? null,
    chapterPassPrice: e.chapter?.passes?.[0] ? Number(e.chapter.passes[0].price) : 0,
  }));

  let coupon: CouponInput | null = null;
  if (couponCode && String(couponCode).trim()) {
    const code = String(couponCode).trim().toUpperCase();
    const couponRaw = await tx.coupon.findUnique({ where: { code } });
    if (!couponRaw) {
      throw new Error("Invalid coupon code");
    }
    coupon = {
      id: couponRaw.id,
      code: couponRaw.code,
      discountType: couponRaw.discountType,
      discountValue: Number(couponRaw.discountValue),
      maxDiscount: couponRaw.maxDiscount !== null ? Number(couponRaw.maxDiscount) : null,
      minOrderAmount: couponRaw.minOrderAmount !== null ? Number(couponRaw.minOrderAmount) : null,
      validFrom: couponRaw.validFrom,
      validUntil: couponRaw.validUntil,
      isActive: couponRaw.isActive,
      usageLimit: couponRaw.usageLimit,
      usedCount: couponRaw.usedCount,
    };
  }

  const pricing = calculateOrderPricing({
    passes,
    ownedEntitlements,
    coupon,
  });

  return { passesRaw, pricing };
}

function parsePassIds(passIds: unknown): number[] {
  if (!Array.isArray(passIds) || passIds.length === 0) {
    throw new Error("Please select at least one pass");
  }
  const ids = passIds.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new Error("Invalid pass IDs");
  }
  if (new Set(ids).size !== ids.length) {
    throw new Error("Duplicate pass IDs in request");
  }
  return ids;
}

// PREVIEW CART / ORDER PRICING (upgrade credit, coupon validation, 18% GST)
router.post("/preview", requireStudent, async (req: AuthRequest, res: Response) => {
  try {
    const ids = parsePassIds(req.body.passIds);
    const { pricing } = await preparePricingInputs(
      prisma,
      req.userId!,
      ids,
      req.body.couponCode
    );

    res.json({
      success: true,
      pricing,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Pricing preview failed";
    res.status(400).json({ message });
  }
});

// CREATE ORDER
router.post("/", requireStudent, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const ids = parsePassIds(req.body.passIds);
    const { couponCode } = req.body;

    const order = await prisma.$transaction(async (tx) => {
      const { passesRaw, pricing } = await preparePricingInputs(
        tx,
        userId,
        ids,
        couponCode
      );

      if (pricing.appliedCouponId) {
        await tx.coupon.update({
          where: { id: pricing.appliedCouponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      return tx.order.create({
        data: {
          userId,
          totalAmount: pricing.totalAmount,
          upgradeCredit: pricing.upgradeCredit,
          discount: pricing.discount,
          taxAmount: pricing.taxAmount,
          finalAmount: pricing.finalAmount,
          couponId: pricing.appliedCouponId,
          items: {
            create: passesRaw.map((p: any) => ({
              passId: p.id,
              price: p.price,
            })),
          },
        },
        include: {
          items: { include: { pass: true } },
          coupon: true,
        },
      });
    });

    await logAudit({
      actorId: userId,
      action: "ORDER_CREATED",
      targetType: "Order",
      targetId: order.id,
      metadata: {
        totalAmount: Number(order.totalAmount),
        upgradeCredit: Number(order.upgradeCredit),
        discount: Number(order.discount),
        taxAmount: Number(order.taxAmount),
        finalAmount: Number(order.finalAmount),
      },
    });

    res.status(201).json({
      message: "Order created. Proceed to payment.",
      order,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Order creation failed";
    res.status(400).json({ message });
  }
});

// LIST MY ORDERS
router.get("/", requireStudent, async (req: AuthRequest, res: Response) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.userId },
      include: {
        items: {
          include: {
            pass: {
              include: {
                classLevel: { include: { board: true } },
                subject: true,
                chapter: true,
              },
            },
          },
        },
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

// GET SINGLE ORDER
router.get("/:id", requireStudent, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid order ID" });
      return;
    }

    const order = await prisma.order.findFirst({
      where: { id, userId: req.userId },
      include: {
        items: { include: { pass: true } },
        payment: true,
        coupon: true,
      },
    });

    if (!order) {
      res.status(404).json({ message: "Order not found" });
      return;
    }

    res.json({ success: true, order });
  } catch {
    res.status(500).json({ message: "Failed to fetch order" });
  }
});

// GET GST INVOICE FOR CONFIRMED ORDER (Student owner or Admin)
router.get("/:id/invoice", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid order ID" });
      return;
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: {
          include: {
            pass: {
              include: {
                classLevel: { include: { board: true } },
                subject: true,
                chapter: true,
              },
            },
          },
        },
        payment: true,
        coupon: true,
      },
    });

    if (!order) {
      res.status(404).json({ message: "Order not found" });
      return;
    }

    if (req.userRole !== "ADMIN" && order.userId !== req.userId) {
      res.status(403).json({ message: "Access denied" });
      return;
    }

    if (order.status !== "CONFIRMED") {
      res.status(400).json({ message: "Invoice is available only for confirmed orders" });
      return;
    }

    const gross = Number(order.totalAmount);
    const upgradeCredit = Number(order.upgradeCredit);
    const discount = Number(order.discount);
    const taxableAmount = Number(Math.max(0, gross - upgradeCredit - discount).toFixed(2));
    const totalGst = Number(order.taxAmount);
    const cgst = Number((totalGst / 2).toFixed(2));
    const sgst = Number((totalGst - cgst).toFixed(2));

    res.json({
      success: true,
      invoice: {
        invoiceNumber: order.invoiceNumber || `INV-${new Date(order.createdAt).getFullYear()}-${String(order.id).padStart(6, "0")}`,
        orderId: order.id,
        issuedAt: order.payment?.updatedAt || order.updatedAt,
        seller: {
          name: "LearnSphere EdTech Pvt. Ltd.",
          gstin: "27AABCL1234M1Z5",
          address: "Bengaluru, Karnataka, India",
          supportEmail: "billing@learnsphere.in",
        },
        customer: order.user,
        items: order.items.map((item) => ({
          passId: item.passId,
          name: item.pass.name,
          type: item.pass.type,
          validityDays: item.pass.validityDays,
          amount: Number(item.price),
        })),
        summary: {
          subtotal: gross,
          upgradeCredit,
          couponCode: order.coupon?.code || null,
          discount,
          taxableAmount,
          cgstRate: 9,
          cgst,
          sgstRate: 9,
          sgst,
          totalGst,
          finalAmount: Number(order.finalAmount),
        },
        payment: {
          status: order.payment?.status || "SUCCESS",
          razorpayOrderId: order.payment?.razorpayOrderId || null,
          razorpayPaymentId: order.payment?.razorpayPaymentId || null,
        },
      },
    });
  } catch {
    res.status(500).json({ message: "Failed to generate invoice" });
  }
});

export default router;
