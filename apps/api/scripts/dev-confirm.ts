// bun run auth:confirm: dev only sign-in without a bot, confirms the newest challenge in the database
import { createPrismaClient } from "@mosaic/db";

const databaseUrl = process.env["DATABASE_URL"];
if (!databaseUrl) throw new Error("DATABASE_URL is not set");
if (process.env["NODE_ENV"] === "production")
  throw new Error("auth:confirm is for development only");

const prisma = createPrismaClient(databaseUrl);
try {
  // without a bot there is nobody to open the link, so the request goes to the administrator
  const admin = await prisma.user.findFirst({
    where: { role: "administrator", blockedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const challenge = await prisma.loginChallenge.findFirst({
    where: { status: "pending", expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!admin) {
    console.error("No administrator yet, start the api first");
    process.exitCode = 1;
  } else if (!challenge) {
    console.error("No pending sign-in request, open the sign-in page first");
    process.exitCode = 1;
  } else {
    await prisma.loginChallenge.update({
      where: { id: challenge.id },
      data: { status: "confirmed", userId: admin.id },
    });
    console.log(`confirmed ${challenge.id} for the administrator`);
  }
} finally {
  await prisma.$disconnect();
}
