import { defineConfig } from "prisma/config";

export default defineConfig({
  // each module adds its own .prisma file, prisma merges the folder
  schema: "prisma/schema",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // generate runs in Docker and CI without a database
    url: process.env["DATABASE_URL"] ?? "",
  },
});
