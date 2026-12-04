// -------------------------------------------------
// LearnSphere Database Seed Script
// Seeds: Admin & Student users, Boards, Classes,
//        Subjects, Chapters (incl. Free Samples),
//        Study Materials (real local PDFs),
//        Passes (CHAPTER, SUBJECT, MONTHLY, ANNUAL),
//        Coupons (PERCENTAGE & FLAT).
// Usage: cd server && npm run seed
// -------------------------------------------------

import "dotenv/config";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import prisma from "../config/db.js";

function ensureSamplePdf(filename: string, title: string, lines: string[]): string {
  const dir = path.resolve(process.cwd(), "uploads", "pdfs");
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, filename);

  // Build a valid minimal single-page PDF document
  const textLines = [title, "", ...lines]
    .map((line, i) => {
      const safe = line.replace(/[()\\]/g, "");
      const y = 740 - i * 24;
      return `BT /F1 ${i === 0 ? 18 : 12} Tf 50 ${y} Td (${safe}) Tj ET`;
    })
    .join("\n");

  const streamContent = textLines;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, "utf8")} >> stream\n${streamContent}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj + "\n";
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  fs.writeFileSync(filePath, pdf, "utf8");
  return filePath;
}

async function main() {
  console.log("Seeding LearnSphere database...");

  // 1. Users
  const adminHash = await bcrypt.hash("admin123", 10);
  const studentHash = await bcrypt.hash("student123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@edtech.com" },
    update: {}, // Preserve an existing admin account and its password.
    create: {
      name: "LearnSphere Admin",
      email: "admin@edtech.com",
      password: adminHash,
      role: "ADMIN",
    },
  });

  const student = await prisma.user.upsert({
    where: { email: "student@edtech.com" },
    update: {}, // Preserve an existing student account and its password.
    create: {
      name: "Aarav Sharma",
      email: "student@edtech.com",
      password: studentHash,
      role: "STUDENT",
    },
  });

  // 2. Boards
  const cbse = await prisma.board.upsert({
    where: { name: "CBSE" },
    update: {},
    create: { name: "CBSE", description: "Central Board of Secondary Education" },
  });

  const icse = await prisma.board.upsert({
    where: { name: "ICSE" },
    update: {},
    create: { name: "ICSE", description: "Indian Certificate of Secondary Education" },
  });

  const mpBoard = await prisma.board.upsert({
    where: { name: "MP Board" },
    update: {},
    create: { name: "MP Board", description: "Madhya Pradesh Board of Secondary Education" },
  });

  // 3. Classes
  const class12Cbse = await prisma.classLevel.upsert({
    where: { boardId_name: { boardId: cbse.id, name: "Class 12" } },
    update: {},
    create: { name: "Class 12", boardId: cbse.id },
  });

  const class10Cbse = await prisma.classLevel.upsert({
    where: { boardId_name: { boardId: cbse.id, name: "Class 10" } },
    update: {},
    create: { name: "Class 10", boardId: cbse.id },
  });

  const class12Icse = await prisma.classLevel.upsert({
    where: { boardId_name: { boardId: icse.id, name: "Class 12" } },
    update: {},
    create: { name: "Class 12", boardId: icse.id },
  });

  const class10Mp = await prisma.classLevel.upsert({
    where: { boardId_name: { boardId: mpBoard.id, name: "Class 10" } },
    update: {},
    create: { name: "Class 10", boardId: mpBoard.id },
  });

  // Helper to seed subject + chapters + materials + passes
  async function seedSubjectWithChapters(cfg: {
    classId: number;
    name: string;
    category: string;
    description: string;
    subjectPrice: number;
    chapters: Array<{ name: string; price: number; isFreeSample?: boolean }>;
  }) {
    let subject = await prisma.subject.findFirst({
      where: { classId: cfg.classId, name: cfg.name },
    });

    if (!subject) {
      // Check if an unlinked subject with the same name exists from earlier testing
      const orphan = await prisma.subject.findFirst({
        where: { classId: null, name: cfg.name },
      });
      if (orphan) {
        subject = await prisma.subject.update({
          where: { id: orphan.id },
          data: {
            classId: cfg.classId,
            category: cfg.category,
            description: cfg.description,
          },
        });
      } else {
        subject = await prisma.subject.create({
          data: {
            name: cfg.name,
            classId: cfg.classId,
            category: cfg.category,
            description: cfg.description,
          },
        });
      }
    }

    // Subject Pack Pass
    const existingSubPass = await prisma.pass.findFirst({
      where: { type: "SUBJECT", subjectId: subject.id },
    });
    if (!existingSubPass) {
      await prisma.pass.create({
        data: {
          name: `${cfg.name} Complete Subject Pack`,
          type: "SUBJECT",
          price: cfg.subjectPrice,
          validityDays: 180,
          subjectId: subject.id,
        },
      });
    }

    // Chapters + Materials + Chapter Passes
    for (let i = 0; i < cfg.chapters.length; i++) {
      const chCfg = cfg.chapters[i];
      const chapter = await prisma.chapter.upsert({
        where: { subjectId_name: { subjectId: subject.id, name: chCfg.name } },
        update: { isFreeSample: Boolean(chCfg.isFreeSample), orderIndex: i + 1 },
        create: {
          name: chCfg.name,
          subjectId: subject.id,
          isFreeSample: Boolean(chCfg.isFreeSample),
          orderIndex: i + 1,
        },
      });

      const existingMat = await prisma.studyMaterial.findFirst({
        where: { chapterId: chapter.id },
      });
      if (!existingMat) {
        const pdfFilename = `sample-${subject.id}-${chapter.id}.pdf`;
        const filePath = ensureSamplePdf(pdfFilename, `${cfg.name} - ${chCfg.name}`, [
          "LearnSphere Study Notes & Formula Sheet",
          `Board / Class Subject: ${cfg.name}`,
          `Chapter ${i + 1}: ${chCfg.name}`,
          chCfg.isFreeSample ? "Status: Free Sample Chapter" : "Status: Premium Entitled Notes",
          "Key Concepts:",
          "1. Core definitions and foundational theorems.",
          "2. Solved step-by-step board exam examples.",
          "3. Practice problems with concise solutions.",
        ]);

        await prisma.studyMaterial.create({
          data: {
            title: `${chCfg.name} — Complete Notes & Practice PDF`,
            description: `Comprehensive study guide, solved examples, and revision sheet for ${chCfg.name}.`,
            pdfUrl: "local-protected",
            filePath,
            fileName: `${chCfg.name.replace(/[^a-zA-Z0-9]/g, "_")}_Notes.pdf`,
            chapterId: chapter.id,
          },
        });
      }

      const existingChPass = await prisma.pass.findFirst({
        where: { type: "CHAPTER", chapterId: chapter.id },
      });
      if (!existingChPass) {
        await prisma.pass.create({
          data: {
            name: `${chCfg.name} Chapter Pass`,
            type: "CHAPTER",
            price: chCfg.price,
            validityDays: 90,
            chapterId: chapter.id,
          },
        });
      }
    }
  }

  // Seed Subjects across Classes
  await seedSubjectWithChapters({
    classId: class12Cbse.id,
    name: "Mathematics",
    category: "Science",
    description: "Calculus, Linear Algebra, Vectors, and Probability for Class 12 CBSE Board Exams.",
    subjectPrice: 499,
    chapters: [
      { name: "Relations and Functions", price: 99, isFreeSample: true },
      { name: "Matrices and Determinants", price: 129 },
      { name: "Differential Calculus", price: 149 },
      { name: "Integral Calculus", price: 149 },
    ],
  });

  await seedSubjectWithChapters({
    classId: class12Cbse.id,
    name: "Physics",
    category: "Science",
    description: "Electrostatics, Current Electricity, Magnetism, and Optics with derivations.",
    subjectPrice: 499,
    chapters: [
      { name: "Electrostatics", price: 119, isFreeSample: true },
      { name: "Current Electricity", price: 129 },
      { name: "Ray & Wave Optics", price: 149 },
    ],
  });

  await seedSubjectWithChapters({
    classId: class12Cbse.id,
    name: "Chemistry",
    category: "Science",
    description: "Solutions, Electrochemistry, Chemical Kinetics, and Organic Reactions.",
    subjectPrice: 449,
    chapters: [
      { name: "Solutions & Colligative Properties", price: 109, isFreeSample: true },
      { name: "Electrochemistry", price: 129 },
      { name: "Coordination Compounds", price: 129 },
    ],
  });

  await seedSubjectWithChapters({
    classId: class12Cbse.id,
    name: "Computer Science",
    category: "Technology",
    description: "Python Data Structures, SQL Databases, and Computer Networks.",
    subjectPrice: 449,
    chapters: [
      { name: "Python Revision & File Handling", price: 99, isFreeSample: true },
      { name: "Stacks, Queues & SQL", price: 139 },
      { name: "Computer Networks", price: 119 },
    ],
  });

  await seedSubjectWithChapters({
    classId: class10Cbse.id,
    name: "Mathematics (Class 10)",
    category: "Science",
    description: "Quadratic Equations, Trigonometry, Triangles, and Statistics.",
    subjectPrice: 399,
    chapters: [
      { name: "Real Numbers & Polynomials", price: 89, isFreeSample: true },
      { name: "Quadratic Equations", price: 99 },
      { name: "Introduction to Trigonometry", price: 119 },
    ],
  });

  await seedSubjectWithChapters({
    classId: class12Icse.id,
    name: "Economics",
    category: "Humanities",
    description: "Microeconomics, Macroeconomics, National Income, and Money & Banking.",
    subjectPrice: 399,
    chapters: [
      { name: "Demand and Supply Analysis", price: 99, isFreeSample: true },
      { name: "National Income Accounting", price: 119 },
    ],
  });

  await seedSubjectWithChapters({
    classId: class10Mp.id,
    name: "Science",
    category: "Science",
    description: "Chemical Reactions, Life Processes, Light, and Electricity for MP Board.",
    subjectPrice: 349,
    chapters: [
      { name: "Chemical Reactions & Equations", price: 79, isFreeSample: true },
      { name: "Electricity & Magnetic Effects", price: 99 },
    ],
  });

  // 4. Full Class Passes (MONTHLY & ANNUAL)
  const classPasses = [
    {
      name: "CBSE Class 12 — Monthly Full Class Pass",
      type: "MONTHLY" as const,
      price: 799,
      validityDays: 30,
      classId: class12Cbse.id,
    },
    {
      name: "CBSE Class 12 — Annual Full Class Pass",
      type: "ANNUAL" as const,
      price: 2999,
      validityDays: 365,
      classId: class12Cbse.id,
    },
    {
      name: "CBSE Class 10 — Monthly Full Class Pass",
      type: "MONTHLY" as const,
      price: 599,
      validityDays: 30,
      classId: class10Cbse.id,
    },
    {
      name: "CBSE Class 10 — Annual Full Class Pass",
      type: "ANNUAL" as const,
      price: 2199,
      validityDays: 365,
      classId: class10Cbse.id,
    },
    {
      name: "ICSE Class 12 — Monthly Full Class Pass",
      type: "MONTHLY" as const,
      price: 699,
      validityDays: 30,
      classId: class12Icse.id,
    },
    {
      name: "MP Board Class 10 — Monthly Full Class Pass",
      type: "MONTHLY" as const,
      price: 499,
      validityDays: 30,
      classId: class10Mp.id,
    },
  ];

  for (const cp of classPasses) {
    const exists = await prisma.pass.findFirst({
      where: { type: cp.type, classId: cp.classId },
    });
    if (!exists) {
      await prisma.pass.create({ data: cp });
    }
  }

  // 5. Coupons (PERCENTAGE & FLAT)
  const validFrom = new Date(Date.now() - 86400000);
  const validUntil = new Date(Date.now() + 365 * 86400000);

  await prisma.coupon.upsert({
    where: { code: "LEARN10" },
    update: {
      discountType: "PERCENTAGE",
      discountValue: 10,
      maxDiscount: 300,
      isActive: true,
      validFrom,
      validUntil,
    },
    create: {
      code: "LEARN10",
      discountType: "PERCENTAGE",
      discountValue: 10,
      maxDiscount: 300,
      validFrom,
      validUntil,
      usageLimit: 500,
    },
  });

  await prisma.coupon.upsert({
    where: { code: "FLAT50" },
    update: {
      discountType: "FLAT",
      discountValue: 50,
      minOrderAmount: 99,
      isActive: true,
      validFrom,
      validUntil,
    },
    create: {
      code: "FLAT50",
      discountType: "FLAT",
      discountValue: 50,
      minOrderAmount: 99,
      validFrom,
      validUntil,
      usageLimit: 500,
    },
  });

  console.log("✅ Seed completed successfully!");
  console.log(`   Admin:   ${admin.email} / admin123`);
  console.log(`   Student: ${student.email} / student123`);
  console.log("   Coupons: LEARN10 (10% off up to ₹300), FLAT50 (₹50 off min ₹99)");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
