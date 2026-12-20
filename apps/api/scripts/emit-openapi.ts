// run from the repo root through `bun run codegen`
import { createApiApp } from "../src/app.ts";
import { buildApiDocument } from "../src/openapi.ts";

const target = new URL("../../../packages/api-client/openapi.json", import.meta.url);

// preview mode never connects, the URLs only have to pass env validation
const app = await createApiApp(
  {
    NODE_ENV: "production",
    API_PORT: 0,
    PUBLIC_URL: "http://localhost:3000",
    OWNER_TELEGRAM_ID: 1n,
    TELEGRAM_MODE: "off",
    TELEGRAM_SWEEP_MS: 3000,
    ALLOW_PRIVATE_AI_ENDPOINTS: false,
    ALLOW_HTTP_AI_ENDPOINTS: false,
    AI_TIMEOUT_MS: 120_000,
    SECRETS_ENCRYPTION_KEY: Buffer.alloc(32).toString("base64"),
    MODULES_DATA_DIR: "/tmp/mosaic-preview",
    S3_ENDPOINT: "http://localhost:9000",
    S3_ACCESS_KEY: "preview",
    S3_SECRET_KEY: "preview",
    S3_BUCKET: "mosaic-artifacts",
    ARTIFACT_QUOTA_GB: 10,
    DATABASE_URL: "postgresql://preview@localhost/preview",
    REDIS_URL: "redis://localhost:6379",
  },
  { preview: true },
);
const document = buildApiDocument(app);
await Bun.write(target, `${JSON.stringify(document, null, 2)}\n`);
await app.close();
console.log(`openapi.json: ${Object.keys(document.paths).length} paths -> ${target.pathname}`);
