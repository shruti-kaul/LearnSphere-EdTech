// -------------------------------------------------
// Pure pricing, overlap validation, upgrade credit,
// coupon discount, 18% GST (paise) & expiry helpers
// -------------------------------------------------

export type PassTypeValue = "CHAPTER" | "SUBJECT" | "MONTHLY" | "ANNUAL";
export type CouponTypeValue = "PERCENTAGE" | "FLAT";

export interface PricingPassInput {
  id: number;
  name: string;
  type: PassTypeValue;
  price: number; // INR
  validityDays: number;
  classId: number | null;
  subjectId: number | null;
  chapterId: number | null;
  chapterSubjectId?: number | null; // Chapter's parent subjectId
  chapterClassId?: number | null;   // Chapter's grandparent classId
  subjectClassId?: number | null;   // Subject's parent classId
}

export interface OwnedEntitlementInput {
  id: number;
  classId: number | null;
  subjectId: number | null;
  chapterId: number | null;
  isActive: boolean;
  endDate: Date;
  // Optional price of the chapter pass owned by user for upgrade credit
  chapterSubjectId?: number | null;
  chapterPassPrice?: number | null;
}

export interface CouponInput {
  id: number;
  code: string;
  discountType: CouponTypeValue;
  discountValue: number;
  maxDiscount: number | null;
  minOrderAmount: number | null;
  validFrom: Date;
  validUntil: Date;
  isActive: boolean;
  usageLimit: number | null;
  usedCount: number;
}

export interface OrderPricingResult {
  grossPaise: number;
  upgradeCreditPaise: number;
  discountPaise: number;
  taxablePaise: number;
  taxPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  finalPaise: number;
  totalAmount: number;
  upgradeCredit: number;
  discount: number;
  taxAmount: number;
  finalAmount: number;
  appliedCouponId: number | null;
  appliedCouponCode: string | null;
}

export function toPaise(inr: number): number {
  return Math.round(Number(inr) * 100);
}

export function toInr(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

/**
 * Computes extended expiry date:
 * - If existing active entitlement has not yet expired, extend from existing.endDate.
 * - Otherwise start fresh from `now`.
 */
export function calculateExtendedEndDate(
  existingEndDate: Date | null | undefined,
  existingIsActive: boolean | undefined,
  validityDays: number,
  now: Date = new Date()
): { startDate: Date; endDate: Date } {
  const baseDate =
    existingEndDate && existingIsActive && existingEndDate.getTime() > now.getTime()
      ? new Date(existingEndDate.getTime())
      : new Date(now.getTime());

  const endDate = new Date(baseDate.getTime() + validityDays * 86400000);
  const startDate =
    existingEndDate && existingIsActive && existingEndDate.getTime() > now.getTime()
      ? now
      : now;

  return { startDate, endDate };
}

/**
 * Validates overlapping / duplicate lower-tier purchases and computes
 * integer-paise pricing with upgrade credit, coupons, and 18% GST.
 */
export function calculateOrderPricing(params: {
  passes: PricingPassInput[];
  ownedEntitlements: OwnedEntitlementInput[];
  coupon?: CouponInput | null;
  now?: Date;
}): OrderPricingResult {
  const { passes, ownedEntitlements, coupon, now = new Date() } = params;

  if (passes.length === 0) {
    throw new Error("Please select at least one pass");
  }

  const activeOwned = ownedEntitlements.filter(
    (e) => e.isActive && e.endDate.getTime() > now.getTime()
  );

  const hasGlobalPass = activeOwned.some(
    (e) => e.classId === null && e.subjectId === null && e.chapterId === null
  );

  const ownedClassIds = new Set(
    activeOwned
      .filter((e) => e.classId !== null && e.subjectId === null && e.chapterId === null)
      .map((e) => e.classId as number)
  );

  const ownedSubjectIds = new Set(
    activeOwned
      .filter((e) => e.subjectId !== null && e.chapterId === null)
      .map((e) => e.subjectId as number)
  );

  // Check intra-cart overlaps as well
  const cartHasGlobal = passes.some(
    (p) => (p.type === "MONTHLY" || p.type === "ANNUAL") && p.classId === null
  );
  const cartClassIds = new Set(
    passes
      .filter((p) => (p.type === "MONTHLY" || p.type === "ANNUAL") && p.classId !== null)
      .map((p) => p.classId as number)
  );
  const cartSubjectIds = new Set(
    passes.filter((p) => p.type === "SUBJECT" && p.subjectId !== null).map((p) => p.subjectId as number)
  );

  for (const pass of passes) {
    if (pass.type === "CHAPTER") {
      const parentSubjectId = pass.chapterSubjectId ?? pass.subjectId ?? null;
      const parentClassId = pass.chapterClassId ?? pass.classId ?? null;

      if (hasGlobalPass) {
        throw new Error(`You already have an active All-Access pass covering "${pass.name}".`);
      }
      if (parentClassId !== null && ownedClassIds.has(parentClassId)) {
        throw new Error(`Your active Full Class pass already unlocks "${pass.name}".`);
      }
      if (parentSubjectId !== null && ownedSubjectIds.has(parentSubjectId)) {
        throw new Error(`You already own the Subject Pack covering "${pass.name}".`);
      }
      if (cartHasGlobal || (parentClassId !== null && cartClassIds.has(parentClassId))) {
        throw new Error(`Remove "${pass.name}" — it is already included in the Full Class pass in your cart.`);
      }
      if (parentSubjectId !== null && cartSubjectIds.has(parentSubjectId)) {
        throw new Error(`Remove "${pass.name}" — it is already included in the Subject Pack in your cart.`);
      }
    }

    if (pass.type === "SUBJECT") {
      const parentClassId = pass.subjectClassId ?? pass.classId ?? null;

      if (hasGlobalPass) {
        throw new Error(`You already have an active All-Access pass covering "${pass.name}".`);
      }
      if (parentClassId !== null && ownedClassIds.has(parentClassId)) {
        throw new Error(`Your active Full Class pass already unlocks "${pass.name}".`);
      }
      if (cartHasGlobal || (parentClassId !== null && cartClassIds.has(parentClassId))) {
        throw new Error(`Remove "${pass.name}" — it is already included in the Full Class pass in your cart.`);
      }
    }
  }

  const grossPaise = passes.reduce((sum, p) => sum + toPaise(p.price), 0);

  // Subject Upgrade Credit:
  // If user already owns active CHAPTER entitlements inside a SUBJECT they are purchasing,
  // credit the sum of those owned chapter pass prices (capped per subject at the subject pass price).
  let upgradeCreditPaise = 0;

  for (const pass of passes) {
    if (pass.type === "SUBJECT" && pass.subjectId !== null) {
      // Only grant upgrade credit if user does not already own the subject pack itself
      if (!ownedSubjectIds.has(pass.subjectId)) {
        const chapterCreditPaise = activeOwned
          .filter(
            (e) =>
              e.chapterId !== null &&
              e.chapterSubjectId === pass.subjectId &&
              (e.chapterPassPrice ?? 0) > 0
          )
          .reduce((sum, e) => sum + toPaise(e.chapterPassPrice ?? 0), 0);

        const subjectPassPaise = toPaise(pass.price);
        upgradeCreditPaise += Math.min(chapterCreditPaise, subjectPassPaise);
      }
    }
  }

  const afterUpgradePaise = Math.max(0, grossPaise - upgradeCreditPaise);

  // Coupon discount calculation (PERCENTAGE or FLAT)
  let discountPaise = 0;
  let appliedCouponId: number | null = null;
  let appliedCouponCode: string | null = null;

  if (coupon) {
    if (
      !coupon.isActive ||
      now.getTime() < coupon.validFrom.getTime() ||
      now.getTime() > coupon.validUntil.getTime() ||
      (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit)
    ) {
      throw new Error("Invalid, expired or unavailable coupon");
    }

    if (coupon.minOrderAmount !== null && afterUpgradePaise < toPaise(coupon.minOrderAmount)) {
      throw new Error(
        `Minimum order amount of ₹${Number(coupon.minOrderAmount).toFixed(2)} required for coupon ${coupon.code}`
      );
    }

    if (coupon.discountType === "FLAT") {
      discountPaise = toPaise(coupon.discountValue);
    } else {
      discountPaise = Math.round((afterUpgradePaise * Number(coupon.discountValue)) / 100);
      if (coupon.maxDiscount !== null) {
        discountPaise = Math.min(discountPaise, toPaise(coupon.maxDiscount));
      }
    }

    discountPaise = Math.min(discountPaise, afterUpgradePaise);
    appliedCouponId = coupon.id;
    appliedCouponCode = coupon.code;
  }

  const taxablePaise = Math.max(0, afterUpgradePaise - discountPaise);
  const taxPaise = Math.round((taxablePaise * 18) / 100);
  const cgstPaise = Math.floor(taxPaise / 2);
  const sgstPaise = taxPaise - cgstPaise;
  const finalPaise = taxablePaise + taxPaise;

  return {
    grossPaise,
    upgradeCreditPaise,
    discountPaise,
    taxablePaise,
    taxPaise,
    cgstPaise,
    sgstPaise,
    finalPaise,
    totalAmount: toInr(grossPaise),
    upgradeCredit: toInr(upgradeCreditPaise),
    discount: toInr(discountPaise),
    taxAmount: toInr(taxPaise),
    finalAmount: toInr(finalPaise),
    appliedCouponId,
    appliedCouponCode,
  };
}
