import { ensureService, type Service } from "./docker.ts";

/** how many test files can have a Postgres cluster and a Redis of their own at once */
export const SLOTS = 12;
export const CONTROL_PORT = 6379;
export const redisPort = (slot: number): number => 6400 + slot;
/** slot 0 is the cluster of plain scratch databases, which nobody leases */
export const postgresPort = (slot: number): number => 5500 + slot;
export const POSTGRES_USER = "mosaic";
export const POSTGRES_PASSWORD = "mosaic";
export const S3_PORT = 9000;
export const S3_ACCESS_KEY = "mosaic";
export const S3_SECRET_KEY = "mosaic-test-secret";

const slots = Array.from({ length: SLOTS }, (_, index) => index + 1);

export const REDIS_FLAGS = [
  "--save",
  "",
  "--appendonly",
  "no",
  "--protected-mode",
  "no",
  "--dir",
  "/tmp",
  "--daemonize",
  "yes",
];

export const redisService = (): Promise<Service> =>
  ensureService({
    service: "redis",
    image: "redis:8-alpine",
    ports: [CONTROL_PORT, ...slots.map(redisPort)],
    flags: ["--tmpfs", "/data"],
    // the other servers of the slots start when first leased
    boot: `redis-server --port ${CONTROL_PORT} ${REDIS_FLAGS.map((flag) => `'${flag}'`).join(" ")}`,
  });

export const postgresService = (): Promise<Service> =>
  ensureService({
    service: "postgres",
    image: "pgvector/pgvector:pg18",
    ports: [postgresPort(0), ...slots.map(postgresPort)],
    // data lives in memory and goes with the container, no volume is ever made
    flags: ["--tmpfs", "/var/lib/postgresql:mode=1777", "--shm-size", "256m"],
    boot: "",
  });

// the same image as the compose files, so what passes here is what the hub runs
export const s3Service = (): Promise<Service> =>
  ensureService({
    service: "s3",
    image: "rustfs/rustfs:1.0.7",
    ports: [S3_PORT],
    flags: [
      "--env",
      `RUSTFS_ACCESS_KEY=${S3_ACCESS_KEY}`,
      "--env",
      `RUSTFS_SECRET_KEY=${S3_SECRET_KEY}`,
      "--tmpfs",
      "/data:mode=1777",
    ],
    boot: "/etc/rustfs/entrypoint.sh rustfs &",
  });
