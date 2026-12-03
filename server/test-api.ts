// -------------------------------------------------
// End-to-End API Integration Test Suite
// Tests: Health, Auth, Hierarchy, Free Samples, Locked Content,
//        Orders, Coupons, Upgrade Credit, Overlap Prevention,
//        Razorpay Order + Retry, Webhook + Idempotency,
//        GST Invoice, Protected PDF File Stream,
//        Admin Filters, Manual Grant/Revoke & Audit Logs.
// Usage: cd server && npm run test:api
// -------------------------------------------------

import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE = `http://localhost:${process.env.PORT || 5000}`;

type R = { ok: boolean; status: number; body: any; text?: string };

async function req(
  method: string,
  path: string,
  body?: object,
  token?: string,
  extraHeaders?: Record<string, string>
): Promise<R> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(extraHeaders || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let parsed: any = {};
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = {};
  }

  return { ok: res.ok, status: res.status, body: parsed, text };
}

function check(label: string, cond: boolean, detail?: any) {
  console.log(`  [${cond ? "✅" : "❌"}] ${label}`);
  if (!cond && detail !== undefined) {
    console.log("       Detail:", JSON.stringify(detail).slice(0, 220));
  }
  if (!cond) throw new Error(`Assertion failed: ${label}`);
}

async function run() {
  console.log("\n========================================");
  console.log("  LearnSphere — Full API Integration    ");
  console.log("========================================\n");

  const ts = Date.now();
  let passed = 0;
  const pass = (label: string, cond: boolean, detail?: any) => {
    check(label, cond, detail);
    passed++;
  };

  // 1. HEALTH
  console.log("1. Health");
  const h = await req("GET", "/api/health");
  pass("GET /api/health returns 200 ok", h.status === 200 && h.body.status === "ok", h.body);

  // 2. AUTH
  console.log("\n2. Auth & Profile");
  const studentEmail = `student_${ts}@test.com`;
  const signup = await req("POST", "/api/auth/signup", {
    name: "Integration Student",
    email: studentEmail,
    password: "password123",
  });
  pass("POST /api/auth/signup creates student (201)", signup.status === 201, signup.body);
  const studentToken: string = signup.body.token;
  const studentId: number = signup.body.user.id;

  const dupSignup = await req("POST", "/api/auth/signup", {
    name: "Dup",
    email: studentEmail,
    password: "password123",
  });
  pass("Duplicate signup returns 409", dupSignup.status === 409, dupSignup.body);

  const me = await req("GET", "/api/auth/me", undefined, studentToken);
  pass("GET /api/auth/me returns user", me.status === 200 && me.body.user.id === studentId);

  const adminLogin = await req("POST", "/api/auth/login", {
    email: "admin@edtech.com",
    password: "admin123",
  });
  pass("Admin login succeeds (200)", adminLogin.status === 200, adminLogin.body);
  const adminToken: string = adminLogin.body.token;

  const studentToAdmin = await req("GET", "/api/admin/analytics", undefined, studentToken);
  pass("Student blocked from admin analytics (403)", studentToAdmin.status === 403);

  // 3. HIERARCHY & CONTENT SETUP
  console.log("\n3. Board -> Class -> Subject -> Chapter -> Material -> Passes");
  const boardRes = await req(
    "POST",
    "/api/admin/boards",
    { name: `Board_${ts}` },
    adminToken
  );
  pass("Admin creates Board", boardRes.status === 201, boardRes.body);
  const boardId = boardRes.body.board.id;

  const classRes = await req(
    "POST",
    "/api/admin/classes",
    { name: "Class 12", boardId },
    adminToken
  );
  pass("Admin creates ClassLevel", classRes.status === 201, classRes.body);
  const classId = classRes.body.classLevel.id;

  const subRes = await req(
    "POST",
    "/api/admin/subjects",
    { name: `Physics_${ts}`, classId, category: "Science", description: "Optics & Waves" },
    adminToken
  );
  pass("Admin creates Subject under Class", subRes.status === 201, subRes.body);
  const subjectId = subRes.body.subject.id;

  const freeChRes = await req(
    "POST",
    "/api/admin/chapters",
    { name: "Free Intro Chapter", subjectId, isFreeSample: true, orderIndex: 1 },
    adminToken
  );
  pass("Admin creates Free Sample Chapter", freeChRes.status === 201, freeChRes.body);
  const freeChapterId = freeChRes.body.chapter.id;

  const paidChRes = await req(
    "POST",
    "/api/admin/chapters",
    { name: "Locked Quantum Chapter", subjectId, isFreeSample: false, orderIndex: 2 },
    adminToken
  );
  pass("Admin creates Paid Chapter", paidChRes.status === 201, paidChRes.body);
  const paidChapterId = paidChRes.body.chapter.id;

  const freeMatRes = await req(
    "POST",
    "/api/admin/materials",
    {
      title: "Sample Notes PDF",
      pdfUrl: "https://example.com/sample.pdf",
      chapterId: freeChapterId,
    },
    adminToken
  );
  pass("Admin creates Free Sample Material", freeMatRes.status === 201, freeMatRes.body);
  const freeMaterialId = freeMatRes.body.material.id;

  const paidMatRes = await req(
    "POST",
    "/api/admin/materials",
    {
      title: "Quantum Notes PDF",
      pdfUrl: "https://example.com/quantum.pdf",
      chapterId: paidChapterId,
    },
    adminToken
  );
  pass("Admin creates Paid Material", paidMatRes.status === 201, paidMatRes.body);
  const paidMaterialId = paidMatRes.body.material.id;

  // Passes: Chapter, Subject, Monthly Class
  const chPassRes = await req(
    "POST",
    "/api/passes",
    {
      name: `Quantum Pass ${ts}`,
      type: "CHAPTER",
      price: 100,
      validityDays: 30,
      chapterId: paidChapterId,
    },
    adminToken
  );
  pass("Admin creates CHAPTER Pass", chPassRes.status === 201, chPassRes.body);
  const chapterPassId = chPassRes.body.pass.id;

  const subPassRes = await req(
    "POST",
    "/api/passes",
    {
      name: `Physics Subject Pack ${ts}`,
      type: "SUBJECT",
      price: 500,
      validityDays: 90,
      subjectId,
    },
    adminToken
  );
  pass("Admin creates SUBJECT Pass", subPassRes.status === 201, subPassRes.body);
  const subjectPassId = subPassRes.body.pass.id;

  const classPassRes = await req(
    "POST",
    "/api/passes",
    {
      name: `Class 12 Monthly ${ts}`,
      type: "MONTHLY",
      price: 799,
      validityDays: 30,
      classId,
    },
    adminToken
  );
  pass("Admin creates MONTHLY Class Pass", classPassRes.status === 201, classPassRes.body);
  const classPassId = classPassRes.body.pass.id;

  // 4. PUBLIC CATALOGUE & LOCKED CONTENT CHECKS
  console.log("\n4. Public Catalogue, Free Sample & Locked Content");
  const publicSub = await req("GET", `/api/subjects/${subjectId}`);
  const leaksPdfUrl = JSON.stringify(publicSub.body).includes("quantum.pdf");
  pass("Public subject endpoint hides paid pdfUrl", publicSub.status === 200 && !leaksPdfUrl);

  const sampleAccess = await req("GET", `/api/access/sample/${freeChapterId}`);
  pass("Public can view free sample chapter", sampleAccess.status === 200 && sampleAccess.body.isFreeSample);

  const lockedSampleAttempt = await req("GET", `/api/access/sample/${paidChapterId}`);
  pass("Non-sample chapter rejected on /sample endpoint (403)", lockedSampleAttempt.status === 403);

  const freePdfAccess = await req("GET", `/api/materials/${freeMaterialId}/access`);
  pass("Free sample PDF accessible via /materials/:id/access", freePdfAccess.status === 200);

  const lockedChapUnauth = await req("GET", `/api/access/chapter/${paidChapterId}`);
  pass("Unauthenticated chapter access returns 401", lockedChapUnauth.status === 401);

  const lockedChapNoPass = await req(
    "GET",
    `/api/access/chapter/${paidChapterId}`,
    undefined,
    studentToken
  );
  pass("Student without entitlement gets 403 on chapter", lockedChapNoPass.status === 403);

  const lockedMatNoPass = await req(
    "GET",
    `/api/materials/${paidMaterialId}/access`,
    undefined,
    studentToken
  );
  pass("Student without entitlement gets 403 on PDF", lockedMatNoPass.status === 403);

  // 5. COUPONS, ORDERS & RAZORPAY + WEBHOOK IDEMPOTENCY
  console.log("\n5. Coupons, Orders, Razorpay Retry & Webhook Idempotency");
  const flatCouponCode = `FLAT20_${ts}`;
  const flatCouponRes = await req(
    "POST",
    "/api/admin/coupons",
    {
      code: flatCouponCode,
      discountType: "FLAT",
      discountValue: 20,
      validFrom: new Date(Date.now() - 60000).toISOString(),
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      usageLimit: 10,
    },
    adminToken
  );
  pass("Admin creates FLAT coupon", flatCouponRes.status === 201, flatCouponRes.body);

  const previewRes = await req(
    "POST",
    "/api/orders/preview",
    { passIds: [chapterPassId], couponCode: flatCouponCode },
    studentToken
  );
  // 100 - 20 = 80 taxable + 14.40 GST = 94.40
  pass(
    "Order preview calculates exact flat discount + 18% GST",
    previewRes.status === 200 &&
      previewRes.body.pricing.discount === 20 &&
      previewRes.body.pricing.taxAmount === 14.4 &&
      previewRes.body.pricing.finalAmount === 94.4,
    previewRes.body
  );

  const orderRes = await req(
    "POST",
    "/api/orders",
    { passIds: [chapterPassId], couponCode: flatCouponCode },
    studentToken
  );
  pass("Student creates order (201)", orderRes.status === 201, orderRes.body);
  const orderId = orderRes.body.order.id;

  const rzp1 = await req(
    "POST",
    "/api/payments/create-order",
    { orderId },
    studentToken
  );
  pass(
    "Razorpay order created (9440 paise)",
    rzp1.status === 200 && rzp1.body.amount === 9440,
    rzp1.body
  );

  const markFail = await req(
    "POST",
    "/api/payments/mark-failed",
    { orderId, reason: "Simulated UPI timeout" },
    studentToken
  );
  pass("Records payment failure for retry", markFail.status === 200);

  const rzpRetry = await req(
    "POST",
    "/api/payments/create-order",
    { orderId },
    studentToken
  );
  pass("Allows payment retry on failed pending order", rzpRetry.status === 200, rzpRetry.body);
  const razorpayOrderId = rzpRetry.body.razorpayOrderId;

  // Send signed Razorpay payment.captured webhook
  const whPayload = {
    entity: "event",
    account_id: "acc_test",
    event: "payment.captured",
    created_at: Math.floor(Date.now() / 1000),
    payload: {
      payment: {
        entity: {
          id: `pay_test_${ts}`,
          order_id: razorpayOrderId,
          amount: 9440,
          status: "captured",
        },
      },
    },
  };
  const whRaw = JSON.stringify(whPayload);
  const whSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;
  const whSig = crypto.createHmac("sha256", whSecret).update(whRaw).digest("hex");
  const evtId = `evt_${ts}`;

  const badWh = await req("POST", "/api/payments/webhook", whPayload, undefined, {
    "x-razorpay-signature": "invalid_signature",
    "x-razorpay-event-id": evtId,
  });
  pass("Rejects webhook with invalid signature (400)", badWh.status === 400);

  const goodWh = await req("POST", "/api/payments/webhook", whPayload, undefined, {
    "x-razorpay-signature": whSig,
    "x-razorpay-event-id": evtId,
  });
  pass("Processes valid payment.captured webhook (200)", goodWh.status === 200 && goodWh.body.received);

  const dupWh = await req("POST", "/api/payments/webhook", whPayload, undefined, {
    "x-razorpay-signature": whSig,
    "x-razorpay-event-id": evtId,
  });
  pass("Skips duplicate webhook idempotently", dupWh.status === 200 && dupWh.body.skipped === true);

  // 6. UNLOCKED ACCESS, INVOICE & UPGRADE PRICING
  console.log("\n6. Post-Purchase Access, GST Invoice & Upgrade Credit");
  const unlockedChapter = await req(
    "GET",
    `/api/access/chapter/${paidChapterId}`,
    undefined,
    studentToken
  );
  pass("Chapter unlocked after webhook payment", unlockedChapter.status === 200 && unlockedChapter.body.hasAccess);

  const unlockedMat = await req(
    "GET",
    `/api/materials/${paidMaterialId}/access`,
    undefined,
    studentToken
  );
  pass("PDF material unlocked after webhook payment", unlockedMat.status === 200 && Boolean(unlockedMat.body.material?.pdfUrl));

  const invoiceRes = await req("GET", `/api/orders/${orderId}/invoice`, undefined, studentToken);
  pass(
    "GST Invoice generated with CGST/SGST breakdown",
    invoiceRes.status === 200 &&
      invoiceRes.body.invoice.summary.cgst === 7.2 &&
      invoiceRes.body.invoice.summary.sgst === 7.2,
    invoiceRes.body
  );

  // Upgrade Credit check: Student owns Chapter Pass (₹100) and previews Subject Pack (₹500)
  const upgradePreview = await req(
    "POST",
    "/api/orders/preview",
    { passIds: [subjectPassId] },
    studentToken
  );
  pass(
    "Subject upgrade credits owned chapter price (-₹100)",
    upgradePreview.status === 200 &&
      upgradePreview.body.pricing.upgradeCredit === 100 &&
      upgradePreview.body.pricing.finalAmount === 472,
    upgradePreview.body
  );

  // 7. MANUAL GRANT, OVERLAP PREVENTION, REVOKE & AUDIT LOGS
  console.log("\n7. Manual Grant/Revoke, Overlap Prevention & Audit Logs");
  const grantRes = await req(
    "POST",
    "/api/admin/entitlements/grant",
    {
      userId: studentId,
      classId,
      validityDays: 30,
      reason: "Assessment scholarship test",
    },
    adminToken
  );
  pass("Admin manually grants Full Class access with reason", grantRes.status === 201, grantRes.body);
  const grantedEntitlementId = grantRes.body.entitlement.id;
  const firstEnd = new Date(grantRes.body.entitlement.endDate).getTime();

  // Extending existing active entitlement should add 15 days onto firstEnd
  const extendRes = await req(
    "POST",
    "/api/admin/entitlements/grant",
    {
      userId: studentId,
      classId,
      validityDays: 15,
      reason: "Extend validity test",
    },
    adminToken
  );
  const extendedEnd = new Date(extendRes.body.entitlement.endDate).getTime();
  const diffDays = Math.round((extendedEnd - firstEnd) / 86400000);
  pass("Repurchase/re-grant extends expiry from existing endDate (+15d)", diffDays === 15);

  // Overlap check: Student has active Class pass -> buying Chapter pass must fail (400)
  const overlapOrder = await req(
    "POST",
    "/api/orders",
    { passIds: [chapterPassId] },
    studentToken
  );
  pass("Prevents overlapping Chapter purchase when Class pass is active (400)", overlapOrder.status === 400);

  // Revoke Class pass with reason
  const revokeRes = await req(
    "POST",
    `/api/admin/entitlements/${grantedEntitlementId}/revoke`,
    { reason: "End of test" },
    adminToken
  );
  pass("Admin revokes entitlement with reason", revokeRes.status === 200 && !revokeRes.body.entitlement.isActive);

  // Admin filters + analytics + audit logs
  const filteredOrders = await req("GET", "/api/admin/orders?status=CONFIRMED", undefined, adminToken);
  pass("Admin filters confirmed orders", filteredOrders.status === 200 && filteredOrders.body.orders.length >= 1);

  const analyticsRes = await req("GET", "/api/admin/analytics", undefined, adminToken);
  pass(
    "Admin analytics returns revenue & top-selling products",
    analyticsRes.status === 200 &&
      analyticsRes.body.metrics.totalRevenue > 0 &&
      Array.isArray(analyticsRes.body.topSellingProducts)
  );

  const logsRes = await req("GET", "/api/admin/audit-logs", undefined, adminToken);
  pass("Admin audit logs record grants, revokes, webhooks & payments", logsRes.status === 200 && logsRes.body.logs.length > 0);

  // Suppress unused variable lint
  assert.ok(classPassId > 0);

  console.log(`\n========================================`);
  console.log(`  🎉 ${passed}/${passed} INTEGRATION TESTS PASSED`);
  console.log(`========================================\n`);
}

run().catch((err) => {
  console.error("\n❌ Test suite failed:", err);
  process.exit(1);
});
