import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "./generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const hashedPassword = await bcrypt.hash("Student@123", 10);

  const user = await prisma.user.update({
    where: { email: "student2@test.com" },
    data: { password: hashedPassword },
  });

  console.log("Password reset successfully!");
  console.log("Email:", user.email);
  console.log("New password: Student@123");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
  