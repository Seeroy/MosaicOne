import { availableParallelism } from "node:os";

// bun run --cwd apps/api test [filters and flags of bun test]

const requested = Number(process.env["MOSAIC_TEST_WORKERS"]);
// half of the cores and never more than four, the machine is also used for work
const workers =
  Number.isInteger(requested) && requested > 0
    ? requested
    : Math.min(4, Math.max(2, Math.floor(availableParallelism() / 2)));

const child = Bun.spawn(
  [
    process.execPath,
    "test",
    `--parallel=${workers}`,
    "--timeout=30000",
    // durations of the last run, so the slowest files start first
    "--timings=.turbo/test-timings.json",
    "--update-timings",
    ...Bun.argv.slice(2),
  ],
  { cwd: new URL("../", import.meta.url).pathname, stdio: ["inherit", "inherit", "inherit"] },
);
process.exit(await child.exited);
