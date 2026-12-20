import { runHost } from "@mosaic/module-runtime/host";

// the worker supervisor starts it with an empty environment plus the MODULE_* variables
await runHost();
