// -------------------------------------------------
// Unit Tests: Pricing (paise, GST, coupons, upgrades,
// overlaps, expiry extension) & Razorpay HMAC signatures
// Run: cd server && npm run test:unit
// -------------------------------------------------

import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  calculateExtendedEndDate,
  calculateOrderPricing,
  PricingPassInput,
  OwnedEntitlementInput,
  CouponInput,
} from "../utils/pricing.js";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "../utils/razorpayCrypto.js";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  [✅] ${name}`);
}

console.log("\n========================================");
console.log("  LearnSphere — Unit Test Suite         ");
console.log("========================================\n");

const now = new Date("2026-12-01T00:00:00.000Z");

const chapterPass: PricingPassInput = {
  id: 1,
  name: "Algebra Chapter Pass",
  type: "CHAPTER",
  price: 100,
  validityDays: 90,
  classId: null,
  subjectId: null,
  chapterId: 10,
  chapterSubjectId: 5,
  chapterClassId: 2,
};

const subjectPass: PricingPassInput = {
  id: 2,
  name: "Maths Subject Pack",
  type: "SUBJECT",
  price: 500,
  validityDays: 180,
  classId: null,
  subjectId: 5,
  chapterId: null,
  subjectClassId: 2,
};

const monthlyClassPass: PricingPassInput = {
  id: 3,
  name: "Class 12 Monthly Pass",
  type: "MONTHLY",
  price: 799,
  validityDays: 30,
  classId: 2,
  subjectId: null,
  chapterId: null,
};

console.log("1. Pricing & 18% GST (Integer Paise)");

test("Computes exact 18% GST in paise without float drift", () => {
  const res = calculateOrderPricing({
    passes: [chapterPass],
    ownedEntitlements: [],
    now,
  });
  assert.equal(res.grossPaise, 10000);
  assert.equal(res.taxPaise, 1800);
  assert.equal(res.cgstPaise, 900);
  assert.equal(res.sgstPaise, 900);
  assert.equal(res.finalPaise, 11800);
  assert.equal(res.finalAmount, 118);
});

test("Applies PERCENTAGE coupon with maxDiscount cap", () => {
  const coupon: CouponInput = {
    id: 1,
    code: "LEARN20",
    discountType: "PERCENTAGE",
    discountValue: 20,
    maxDiscount: 60,
    minOrderAmount: null,
    validFrom: new Date(now.getTime() - 10000),
    validUntil: new Date(now.getTime() + 86400000),
    isActive: true,
    usageLimit: 10,
    usedCount: 0,
  };
  const res = calculateOrderPricing({
    passes: [subjectPass], // 500 -> 20% is 100, capped at 60 -> taxable 440 -> GST 79.20 -> final 519.20
    ownedEntitlements: [],
    coupon,
    now,
  });
  assert.equal(res.discount, 60);
  assert.equal(res.taxablePaise, 44000);
  assert.equal(res.taxAmount, 79.2);
  assert.equal(res.finalAmount, 519.2);
});

test("Applies FLAT coupon and respects minOrderAmount", () => {
  const coupon: CouponInput = {
    id: 2,
    code: "FLAT50",
    discountType: "FLAT",
    discountValue: 50,
    maxDiscount: null,
    minOrderAmount: 99,
    validFrom: new Date(now.getTime() - 10000),
    validUntil: new Date(now.getTime() + 86400000),
    isActive: true,
    usageLimit: null,
    usedCount: 0,
  };
  const res = calculateOrderPricing({
    passes: [chapterPass], // 100 - 50 = 50 -> 18% GST = 9 -> final = 59
    ownedEntitlements: [],
    coupon,
    now,
  });
  assert.equal(res.discount, 50);
  assert.equal(res.taxAmount, 9);
  assert.equal(res.finalAmount, 59);
});

test("Rejects expired or exhausted coupon", () => {
  const expired: CouponInput = {
    id: 3,
    code: "OLD",
    discountType: "FLAT",
    discountValue: 50,
    maxDiscount: null,
    minOrderAmount: null,
    validFrom: new Date(now.getTime() - 86400000 * 10),
    validUntil: new Date(now.getTime() - 1000),
    isActive: true,
    usageLimit: 5,
    usedCount: 0,
  };
  assert.throws(
    () =>
      calculateOrderPricing({
        passes: [chapterPass],
        ownedEntitlements: [],
        coupon: expired,
        now,
      }),
    /Invalid, expired/
  );
});

console.log("\n2. Subject Upgrade Credit & Overlap Prevention");

test("Credits owned chapter price when upgrading to Subject Pack", () => {
  const owned: OwnedEntitlementInput[] = [
    {
      id: 101,
      classId: null,
      subjectId: null,
      chapterId: 10,
      isActive: true,
      endDate: new Date(now.getTime() + 86400000 * 30),
      chapterSubjectId: 5,
      chapterPassPrice: 100,
    },
  ];
  const res = calculateOrderPricing({
    passes: [subjectPass], // 500 - 100 upgrade credit = 400 taxable + 72 GST = 472
    ownedEntitlements: owned,
    now,
  });
  assert.equal(res.upgradeCredit, 100);
  assert.equal(res.taxablePaise, 40000);
  assert.equal(res.taxAmount, 72);
  assert.equal(res.finalAmount, 472);
});

test("Prevents buying Chapter pass when Subject Pack is already owned", () => {
  const owned: OwnedEntitlementInput[] = [
    {
      id: 102,
      classId: null,
      subjectId: 5,
      chapterId: null,
      isActive: true,
      endDate: new Date(now.getTime() + 86400000 * 30),
    },
  ];
  assert.throws(
    () =>
      calculateOrderPricing({
        passes: [chapterPass],
        ownedEntitlements: owned,
        now,
      }),
    /Subject Pack/
  );
});

test("Prevents buying Subject or Chapter pass when Full Class pass is owned", () => {
  const owned: OwnedEntitlementInput[] = [
    {
      id: 103,
      classId: 2,
      subjectId: null,
      chapterId: null,
      isActive: true,
      endDate: new Date(now.getTime() + 86400000 * 15),
    },
  ];
  assert.throws(
    () =>
      calculateOrderPricing({
        passes: [subjectPass],
        ownedEntitlements: owned,
        now,
      }),
    /Full Class pass/
  );
});

test("Prevents intra-cart overlap between Class Pass and Subject Pass", () => {
  assert.throws(
    () =>
      calculateOrderPricing({
        passes: [monthlyClassPass, subjectPass],
        ownedEntitlements: [],
        now,
      }),
    /Full Class pass in your cart/
  );
});

console.log("\n3. Repurchase Expiry Extension");

test("Extends from existing active endDate instead of overwriting with now", () => {
  const existingEnd = new Date(now.getTime() + 10 * 86400000);
  const { endDate } = calculateExtendedEndDate(existingEnd, true, 30, now);
  const expected = new Date(existingEnd.getTime() + 30 * 86400000);
  assert.equal(endDate.getTime(), expected.getTime());
});

test("Starts from now if previous entitlement is expired", () => {
  const expiredEnd = new Date(now.getTime() - 5 * 86400000);
  const { endDate } = calculateExtendedEndDate(expiredEnd, true, 30, now);
  const expected = new Date(now.getTime() + 30 * 86400000);
  assert.equal(endDate.getTime(), expected.getTime());
});

console.log("\n4. Razorpay Signature Verification");

test("Accepts valid Razorpay payment signature and rejects tampered one", () => {
  const secret = "test_secret_123";
  const orderId = "order_ABC";
  const paymentId = "pay_XYZ";
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, sig, secret), true);
  assert.equal(verifyRazorpayPaymentSignature(orderId, "pay_TAMPERED", sig, secret), false);
  assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, "bad_sig", secret), false);
});

test("Accepts valid Razorpay webhook signature and rejects tampered body", () => {
  const secret = "wh_secret_999";
  const rawBody = Buffer.from(JSON.stringify({ event: "payment.captured", id: "evt_1" }));
  const sig = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  assert.equal(verifyRazorpayWebhookSignature(rawBody, sig, secret), true);
  assert.equal(
    verifyRazorpayWebhookSignature(Buffer.from('{"event":"tampered"}'), sig, secret),
    false
  );
});

console.log(`\n========================================`);
console.log(`  🎉 ${passed}/${passed} UNIT TESTS PASSED`);
console.log(`========================================\n`);
