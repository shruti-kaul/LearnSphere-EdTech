// -------------------------------------------------
// Seed admin user (run once)
// Usage: cd server && tsx seed-admin.ts
// -------------------------------------------------

import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const email = "admin@edtech.com";
  const password = "admin123";

  const hashed = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { password: hashed, role: "ADMIN" },
    create: {
      name: "Admin",
      email,
      password: hashed,
      role: "ADMIN",
    },
  });

  console.log("✅ Admin user ready:", admin.email, "| role:", admin.role);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

