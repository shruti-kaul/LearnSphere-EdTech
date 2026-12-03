// -------------------------------------------------
// Reusable Prisma Client connection (Prisma 7 + pg adapter)
// Import this wherever you need database access:
//   import { prisma } from "./config/db.js";
// -------------------------------------------------

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

// 1. Create the PostgreSQL adapter using the connection string from .env
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

// 2. Create a single PrismaClient instance and reuse it everywhere
//    (avoids opening too many database connections)
const prisma = new PrismaClient({ adapter });

export default prisma;
