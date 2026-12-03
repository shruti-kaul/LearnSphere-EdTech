// -------------------------------------------------
// Shared Entitlement, Expiry Extension, Access Check
// and Audit Logging helpers
// -------------------------------------------------

import prisma from "../config/db.js";
import { calculateExtendedEndDate } from "./pricing.js";

export async function logAudit(params: {
  actorId?: number | null;
  action: string;
  targetType: string;
  targetId?: number | null;
  reason?: string | null;
  metadata?: any;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        reason: params.reason ?? null,
        metadata: params.metadata ?? undefined,
      },
    });
  } catch (err) {
    console.error("Audit log error:", err);
  }
}

export async function grantOrExtendEntitlement(params: {
  userId: number;
  classId?: number | null;
  subjectId?: number | null;
  chapterId?: number | null;
  validityDays: number;
  source?: "PURCHASE" | "MANUAL_GRANT";
  grantReason?: string | null;
  actorId?: number | null;
}) {
  const {
    userId,
    classId = null,
    subjectId = null,
    chapterId = null,
    validityDays,
    source = "PURCHASE",
    grantReason = null,
    actorId = null,
  } = params;

  const existing = await prisma.entitlement.findFirst({
    where: {
      userId,
      classId,
      subjectId,
      chapterId,
    },
  });

  const now = new Date();
  const { startDate, endDate } = calculateExtendedEndDate(
    existing?.endDate,
    existing?.isActive,
    validityDays,
    now
  );

  let entitlement;
  if (existing) {
    entitlement = await prisma.entitlement.update({
      where: { id: existing.id },
      data: {
        startDate: existing.isActive && existing.endDate > now ? existing.startDate : startDate,
        endDate,
        isActive: true,
        source,
        grantReason: grantReason ?? existing.grantReason,
        revokeReason: null,
      },
    });
  } else {
    entitlement = await prisma.entitlement.create({
      data: {
        userId,
        classId,
        subjectId,
        chapterId,
        startDate,
        endDate,
        isActive: true,
        source,
        grantReason,
      },
    });
  }

  await logAudit({
    actorId,
    action: source === "MANUAL_GRANT" ? "ENTITLEMENT_MANUAL_GRANT" : "ENTITLEMENT_GRANT",
    targetType: "Entitlement",
    targetId: entitlement.id,
    reason: grantReason ?? (existing ? "Extended existing entitlement" : "Granted via purchase"),
    metadata: {
      userId,
      classId,
      subjectId,
      chapterId,
      validityDays,
      previousEndDate: existing?.endDate ?? null,
      newEndDate: entitlement.endDate,
    },
  });

  return entitlement;
}

export async function grantOrderEntitlements(orderId: number) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          pass: true,
        },
      },
    },
  });

  if (!order) return;

  for (const item of order.items) {
    const pass = item.pass;

    if (pass.type === "CHAPTER" && pass.chapterId) {
      await grantOrExtendEntitlement({
        userId: order.userId,
        chapterId: pass.chapterId,
        validityDays: pass.validityDays,
        source: "PURCHASE",
        grantReason: `Order #${order.id} (${pass.name})`,
      });
    } else if (pass.type === "SUBJECT" && pass.subjectId) {
      await grantOrExtendEntitlement({
        userId: order.userId,
        subjectId: pass.subjectId,
        validityDays: pass.validityDays,
        source: "PURCHASE",
        grantReason: `Order #${order.id} (${pass.name})`,
      });
    } else {
      // MONTHLY or ANNUAL — either class-scoped (pass.classId) or global (null)
      await grantOrExtendEntitlement({
        userId: order.userId,
        classId: pass.classId ?? null,
        validityDays: pass.validityDays,
        source: "PURCHASE",
        grantReason: `Order #${order.id} (${pass.name})`,
      });
    }
  }
}

export async function userHasChapterAccess(
  userId: number,
  chapter: { id: number; subjectId: number; isFreeSample: boolean; subject: { classId: number | null } }
): Promise<boolean> {
  if (chapter.isFreeSample) {
    return true;
  }

  const now = new Date();
  const orConditions: any[] = [
    { chapterId: chapter.id },
    { subjectId: chapter.subjectId, chapterId: null },
    { classId: null, subjectId: null, chapterId: null }, // Global All-Access
  ];

  if (chapter.subject.classId !== null) {
    orConditions.push({
      classId: chapter.subject.classId,
      subjectId: null,
      chapterId: null,
    });
  }

  const entitlement = await prisma.entitlement.findFirst({
    where: {
      userId,
      isActive: true,
      endDate: { gt: now },
      OR: orConditions,
    },
  });

  return Boolean(entitlement);
}

export function generateInvoiceNumber(orderId: number): string {
  const year = new Date().getFullYear();
  return `INV-${year}-${String(orderId).padStart(6, "0")}`;
}
