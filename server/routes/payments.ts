// -------------------------------------------------
// Payment routes (Razorpay + Idempotent Webhook + Audit Logs)
// POST /api/payments/create-order  — create / retry Razorpay order
// POST /api/payments/verify        — verify signature + confirm order + grant/extend entitlements
// POST /api/payments/mark-failed   — record failed attempt for retry
// POST /api/payments/webhook       — Razorpay webhook (idempotent via WebhookEvent)
// -------------------------------------------------

import { Router, Request, Response } from "express";
import Razorpay from "razorpay";
import prisma from "../config/db.js";
import { requireStudent, AuthRequest } from "../middleware/auth.js";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "../utils/razorpayCrypto.js";
import {
  generateInvoiceNumber,
  grantOrderEntitlements,
  logAudit,
} from "../utils/entitlements.js";

const router = Router();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

// Helper to confirm order, assign invoice number, and grant/extend entitlements
async function confirmOrderAndGrantAccess(params: {
  orderId: number;
  razorpayPaymentId: string;
  razorpaySignature?: string | null;
  actorId?: number | null;
  source: "VERIFY" | "WEBHOOK";
}) {
  const { orderId, razorpayPaymentId, razorpaySignature, actorId, source } = params;
  const invoiceNumber = generateInvoiceNumber(orderId);

  await prisma.$transaction([
    prisma.payment.update({
      where: { orderId },
      data: {
        razorpayPaymentId,
        ...(razorpaySignature ? { razorpaySignature } : {}),
        status: "SUCCESS",
        failureReason: null,
      },
    }),
    prisma.order.update({
      where: { id: orderId },
      data: {
        status: "CONFIRMED",
        invoiceNumber,
      },
    }),
  ]);

  await grantOrderEntitlements(orderId);

  await logAudit({
    actorId: actorId ?? null,
    action: source === "WEBHOOK" ? "PAYMENT_CONFIRMED_WEBHOOK" : "PAYMENT_VERIFIED",
    targetType: "Order",
    targetId: orderId,
    metadata: { razorpayPaymentId, invoiceNumber },
  });
}

// 1. CREATE OR RETRY RAZORPAY ORDER
router.post(
  "/create-order",
  requireStudent,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.userId!;
      const { orderId } = req.body;

      if (!orderId || !Number.isInteger(Number(orderId))) {
        res.status(400).json({ message: "Valid order ID is required" });
        return;
      }

      const order = await prisma.order.findFirst({
        where: { id: Number(orderId), userId, status: "PENDING" },
        include: { payment: true },
      });

      if (!order) {
        res.status(404).json({ message: "Pending order not found" });
        return;
      }

      if (order.payment?.status === "SUCCESS") {
        res.status(400).json({ message: "Order is already paid" });
        return;
      }

      const amountInPaise = Math.round(Number(order.finalAmount) * 100);

      // Handle 100% discounted / zero-amount orders cleanly
      if (amountInPaise === 0) {
        await prisma.payment.upsert({
          where: { orderId: order.id },
          update: { amount: 0, status: "SUCCESS", razorpayPaymentId: `free_${order.id}_${Date.now()}` },
          create: { orderId: order.id, amount: 0, status: "SUCCESS", razorpayPaymentId: `free_${order.id}_${Date.now()}` },
        });
        await prisma.order.update({
          where: { id: order.id },
          data: { status: "CONFIRMED", invoiceNumber: generateInvoiceNumber(order.id) },
        });
        await grantOrderEntitlements(order.id);

        res.json({
          message: "Zero-amount order confirmed automatically",
          freeOrder: true,
          orderId: order.id,
        });
        return;
      }

      if (amountInPaise < 100) {
        res.status(400).json({ message: "Payable amount must be at least ₹1.00 for Razorpay" });
        return;
      }

      const isRetry = order.payment?.status === "FAILED" || Boolean(order.payment);

      const razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: `order_${order.id}_att_${(order.payment?.attempts ?? 0) + 1}`,
      });

      const payment = await prisma.payment.upsert({
        where: { orderId: order.id },
        update: {
          razorpayOrderId: razorpayOrder.id,
          amount: Number(order.finalAmount),
          status: "PENDING",
          failureReason: null,
          attempts: { increment: 1 },
        },
        create: {
          orderId: order.id,
          razorpayOrderId: razorpayOrder.id,
          amount: Number(order.finalAmount),
          status: "PENDING",
          attempts: 1,
        },
      });

      await logAudit({
        actorId: userId,
        action: isRetry ? "PAYMENT_RETRY_INITIATED" : "PAYMENT_ORDER_CREATED",
        targetType: "Payment",
        targetId: payment.id,
        metadata: {
          orderId: order.id,
          razorpayOrderId: razorpayOrder.id,
          amountInPaise,
          attempts: payment.attempts,
        },
      });

      res.json({
        message: "Razorpay order created",
        key: process.env.RAZORPAY_KEY_ID,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        orderId: order.id,
      });
    } catch (error) {
      console.error("Razorpay create order error:", error);
      res.status(500).json({ message: "Payment order creation failed" });
    }
  }
);

// 2. VERIFY PAYMENT SIGNATURE
router.post(
  "/verify",
  requireStudent,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.userId!;
      const {
        orderId,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      } = req.body;

      if (
        !orderId ||
        !razorpay_order_id ||
        !razorpay_payment_id ||
        !razorpay_signature
      ) {
        res.status(400).json({ message: "Payment details are required" });
        return;
      }

      const order = await prisma.order.findFirst({
        where: { id: Number(orderId), userId },
        include: { payment: true },
      });

      if (!order || order.payment?.razorpayOrderId !== razorpay_order_id) {
        res.status(400).json({ message: "Invalid order details" });
        return;
      }

      if (order.payment?.status === "SUCCESS" && order.status === "CONFIRMED") {
        res.json({ message: "Payment already verified", success: true });
        return;
      }

      const valid = verifyRazorpayPaymentSignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        process.env.RAZORPAY_KEY_SECRET!
      );

      if (!valid) {
        await prisma.payment.update({
          where: { orderId: order.id },
          data: { status: "FAILED", failureReason: "Invalid payment signature" },
        });

        await logAudit({
          actorId: userId,
          action: "PAYMENT_SIGNATURE_INVALID",
          targetType: "Order",
          targetId: order.id,
          reason: "Signature mismatch",
        });

        res.status(400).json({ message: "Payment signature verification failed" });
        return;
      }

      const paymentDetails = await razorpay.payments.fetch(razorpay_payment_id);
      const expectedAmount = Math.round(Number(order.finalAmount) * 100);

      if (
        Number(paymentDetails.amount) !== expectedAmount ||
        paymentDetails.order_id !== razorpay_order_id ||
        paymentDetails.status !== "captured"
      ) {
        await logAudit({
          actorId: userId,
          action: "PAYMENT_VERIFICATION_MISMATCH",
          targetType: "Order",
          targetId: order.id,
          reason: `Status=${paymentDetails.status}, amount=${paymentDetails.amount}, expected=${expectedAmount}`,
        });

        res.status(400).json({
          message: "Payment amount or status verification failed",
        });
        return;
      }

      await confirmOrderAndGrantAccess({
        orderId: order.id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        actorId: userId,
        source: "VERIFY",
      });

      res.json({
        message: "Payment verified and access granted!",
        success: true,
        orderId: order.id,
      });
    } catch (error) {
      console.error("Payment verification error:", error);
      res.status(500).json({ message: "Payment verification failed" });
    }
  }
);

// 3. MARK PAYMENT FAILED (from frontend Razorpay payment.failed event for clean retry UX)
router.post(
  "/mark-failed",
  requireStudent,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.userId!;
      const { orderId, reason } = req.body;

      if (!orderId || !Number.isInteger(Number(orderId))) {
        res.status(400).json({ message: "Valid order ID is required" });
        return;
      }

      const order = await prisma.order.findFirst({
        where: { id: Number(orderId), userId, status: "PENDING" },
        include: { payment: true },
      });

      if (!order || !order.payment) {
        res.status(404).json({ message: "Pending payment not found" });
        return;
      }

      if (order.payment.status !== "SUCCESS") {
        await prisma.payment.update({
          where: { orderId: order.id },
          data: {
            status: "FAILED",
            failureReason: reason ? String(reason).slice(0, 250) : "Payment failed at gateway",
          },
        });

        await logAudit({
          actorId: userId,
          action: "PAYMENT_FAILED",
          targetType: "Payment",
          targetId: order.payment.id,
          reason: reason ? String(reason).slice(0, 250) : "Payment failed at gateway",
          metadata: { orderId: order.id },
        });
      }

      res.json({ success: true, message: "Failure recorded. You can retry payment." });
    } catch {
      res.status(500).json({ message: "Failed to record payment failure" });
    }
  }
);

// 4. RAZORPAY WEBHOOK (Idempotent + Audit Logged)
router.post("/webhook", async (req: Request, res: Response) => {
  try {
    const signature = req.headers["x-razorpay-signature"] as string;
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!signature || !secret) {
      res.status(400).json({ message: "Missing signature or secret" });
      return;
    }

    const rawBody = (req as any).rawBody as Buffer | undefined;
    if (!rawBody) {
      res.status(400).json({ message: "Raw body missing" });
      return;
    }

    if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
      await logAudit({
        action: "WEBHOOK_INVALID_SIGNATURE",
        targetType: "WebhookEvent",
        reason: "Invalid x-razorpay-signature",
      });
      res.status(400).json({ message: "Invalid webhook signature" });
      return;
    }

    const event = req.body;
    const eventId =
      (req.headers["x-razorpay-event-id"] as string) ||
      `${event.account_id || "rzp"}_${event.created_at || "0"}_${event.event}_${event.payload?.payment?.entity?.id || ""}`;

    // Idempotent insertion using unique constraint on eventId
    try {
      await prisma.webhookEvent.create({
        data: {
          eventId,
          eventType: event.event || "unknown",
          payload: event,
        },
      });
    } catch (err: any) {
      if (err.code === "P2002") {
        await logAudit({
          action: "WEBHOOK_DUPLICATE_SKIPPED",
          targetType: "WebhookEvent",
          reason: `Duplicate eventId: ${eventId}`,
        });
        res.json({ received: true, skipped: true });
        return;
      }
      throw err;
    }

    if (event.event === "payment.captured" || event.event === "order.paid") {
      const paymentEntity = event.payload?.payment?.entity;

      if (paymentEntity) {
        const payment = await prisma.payment.findFirst({
          where: { razorpayOrderId: paymentEntity.order_id },
        });

        if (payment) {
          const expectedAmount = Math.round(Number(payment.amount) * 100);

          if (Number(paymentEntity.amount) !== expectedAmount) {
            await logAudit({
              action: "WEBHOOK_AMOUNT_MISMATCH",
              targetType: "Order",
              targetId: payment.orderId,
              reason: `Expected ${expectedAmount}, got ${paymentEntity.amount}`,
            });
            res.status(400).json({ message: "Webhook payment amount mismatch" });
            return;
          }

          if (payment.status !== "SUCCESS") {
            await confirmOrderAndGrantAccess({
              orderId: payment.orderId,
              razorpayPaymentId: paymentEntity.id,
              source: "WEBHOOK",
            });
          }
        }
      }
    }

    if (event.event === "payment.failed") {
      const paymentEntity = event.payload?.payment?.entity;

      if (paymentEntity) {
        const payment = await prisma.payment.findFirst({
          where: { razorpayOrderId: paymentEntity.order_id },
        });

        if (payment && payment.status !== "SUCCESS") {
          const reason =
            paymentEntity.error_description ||
            paymentEntity.error_reason ||
            "Payment failed via webhook";

          await prisma.payment.update({
            where: { orderId: payment.orderId },
            data: { status: "FAILED", failureReason: reason },
          });

          await logAudit({
            action: "PAYMENT_FAILED_WEBHOOK",
            targetType: "Payment",
            targetId: payment.id,
            reason,
            metadata: { orderId: payment.orderId, eventId },
          });
        }
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    res.status(500).json({ message: "Webhook processing failed" });
  }
});

export default router;
