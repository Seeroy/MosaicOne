import { rm } from "node:fs/promises";
import { Logger } from "@nestjs/common";
import type { CoreLink } from "../capabilities.ts";
import { readCallTicket } from "./call-ticket.ts";
import { serveCoreRpc } from "./core-rpc.ts";
import { drain, limited, type OutputRecord } from "./host-output.ts";

export interface HostSpawnOptions {
  id: string;
  slug: string;
  version: string;
  /** absolute path of the module's unpacked backend entry */
  entry: string;
  databaseUrl: string;
  /** directory for unix sockets, one per host */
  socketDir: string;
  /** apps/module-host/src/main.ts */
  hostScript: string;
  startTimeoutMs?: number;
  /** talk to a host that another process (the worker) already supervises, spawn nothing */
  attach?: boolean;
  /** the manifest as stored, handed to the host so it can check its own calls before the core does */
  manifest: string;
  /** `locales/` of the unpacked package */
  localesDir?: string;
  /** answers the module's calls, only the supervisor serves it, an attached api does not */
  core?: CoreLink;
  /** signs whom each call works for; the same in api and worker, never handed to the host */
  ticketSecret: string;
  /** told when a supervised host dies on its own; without it the death is only written to stderr */
  onCrash?: ((crash: { slug: string; exitCode: number | null }) => void) | undefined;
}

export interface HostStats {
  pid: number;
  coldStartMs: number;
  restarts: number;
}

const READY_LINE = "module-host ready";
const MAX_BACKOFF_MS = 30_000;
// a host that stayed up this long starts its next backoff from the beginning
const STABLE_MS = 60_000;

/** the supervisor restarts a dead host with backoff, attached it only waits for the socket (ADR-0009) */
export class HostProcess {
  private proc: ReturnType<typeof Bun.spawn> | undefined;
  /** one redacted log line per record, warnings are kept for the journal */
  private readonly logger = new Logger("module-host");
  private readonly record = limited((record) => this.writeRecord(record));
  private stopping = false;
  private restarts = 0;
  private coldStartMs = 0;
  private backoffMs = 1_000;
  private startedAt = 0;
  private restartTimer: ReturnType<typeof setTimeout> | undefined;
  readonly socket: string;
  private readonly coreSocket: string;
  // keeps another process of the same user from calling the core as this module
  private readonly coreToken = crypto.randomUUID();
  private coreServer: ReturnType<typeof serveCoreRpc> | undefined;

  constructor(
    private readonly options: HostSpawnOptions,
    private readonly ping: () => Promise<void>,
  ) {
    this.socket = `${options.socketDir}/${options.slug}.sock`;
    this.coreSocket = `${options.socketDir}/${options.slug}.core.sock`;
  }

  async start(): Promise<HostStats> {
    if (this.options.attach) await this.waitForSocket();
    else {
      if (this.options.core) {
        await rm(this.coreSocket, { force: true });
        this.coreServer = serveCoreRpc({
          socket: this.coreSocket,
          token: this.coreToken,
          gateway: this.options.core,
          callOfTicket: (ticket) =>
            readCallTicket(this.options.ticketSecret, this.options.slug, ticket),
        });
      }
      await this.spawn();
    }
    return this.stats();
  }

  /** The worker may still be starting the host that the api was told about */
  private async waitForSocket(): Promise<void> {
    const deadline = Date.now() + (this.options.startTimeoutMs ?? 15_000);
    for (;;) {
      try {
        await this.ping();
        return;
      } catch (error: unknown) {
        if (Date.now() > deadline)
          throw new Error(`Host of ${this.options.slug} is not reachable`, { cause: error });
        await Bun.sleep(100);
      }
    }
  }

  stats(): HostStats {
    return { pid: this.proc?.pid ?? -1, coldStartMs: this.coldStartMs, restarts: this.restarts };
  }

  private async spawn(): Promise<void> {
    await rm(this.socket, { force: true });
    const begun = performance.now();
    // bun would otherwise load `.env` of the working directory into the host, keys of the core included
    const proc = Bun.spawn([process.execPath, "--no-env-file", this.options.hostScript], {
      // nothing from the parent environment reaches the module
      env: {
        MODULE_ID: this.options.id,
        MODULE_SLUG: this.options.slug,
        MODULE_VERSION: this.options.version,
        MODULE_ENTRY: this.options.entry,
        MODULE_DATABASE_URL: this.options.databaseUrl,
        MODULE_SOCKET: this.socket,
        MODULE_MANIFEST: this.options.manifest,
        ...(this.options.localesDir !== undefined && { MODULE_LOCALES: this.options.localesDir }),
        ...(this.options.core && {
          MODULE_CORE_SOCKET: this.coreSocket,
          MODULE_CORE_TOKEN: this.coreToken,
        }),
      },
      stdout: "pipe",
      stderr: "pipe",
    });
    this.proc = proc;
    // from the start: the reason of a host that dies on its way up is on stderr
    this.follow(proc.stderr, "warn");
    await this.waitReady(proc, this.options.startTimeoutMs ?? 15_000);
    this.coldStartMs = performance.now() - begun;
    this.startedAt = Date.now();
    void proc.exited.then(() => this.onExit(proc));
  }

  private async waitReady(proc: ReturnType<typeof Bun.spawn>, timeoutMs: number): Promise<void> {
    const stdout = proc.stdout;
    if (!(stdout instanceof ReadableStream)) throw new Error("host stdout is not piped");
    const reader = stdout.getReader();
    const decoder = new TextDecoder();
    const deadline = Date.now() + timeoutMs;
    let seen = "";
    while (!seen.includes(READY_LINE)) {
      if (Date.now() > deadline) {
        proc.kill();
        throw new Error(`Host of ${this.options.slug} did not become ready in ${timeoutMs} ms`);
      }
      const chunk = await Promise.race([
        reader.read(),
        Bun.sleep(Math.max(deadline - Date.now(), 1)).then(() => ({
          done: false,
          value: undefined,
        })),
      ]);
      if (chunk.done) {
        const reason = /module-host failed: (.*)/.exec(seen)?.[1];
        throw new Error(reason ?? `Host of ${this.options.slug} exited before it was ready`);
      }
      if (chunk.value) seen += decoder.decode(chunk.value);
    }
    const after = seen.slice(seen.indexOf(READY_LINE) + READY_LINE.length);
    void drain(reader, "info", this.record, after).catch(() => undefined);
  }

  private follow(stream: unknown, level: OutputRecord["level"]): void {
    if (!(stream instanceof ReadableStream)) return;
    // a pipe broken by a dying host ends the reading, there is nothing else to do about it
    void drain(stream.getReader(), level, this.record).catch(() => undefined);
  }

  private writeRecord({ level, message, fields }: OutputRecord): void {
    const entry = { ...fields, message, moduleId: this.options.slug };
    if (level === "error") this.logger.error(entry);
    else if (level === "warn") this.logger.warn(entry);
    else this.logger.log(entry);
  }

  private onExit(proc: ReturnType<typeof Bun.spawn>): void {
    if (this.stopping || this.proc !== proc) return;
    if (Date.now() - this.startedAt > STABLE_MS) this.backoffMs = 1_000;
    const delay = this.backoffMs;
    this.backoffMs = Math.min(this.backoffMs * 2, MAX_BACKOFF_MS);
    if (this.options.onCrash) {
      this.options.onCrash({ slug: this.options.slug, exitCode: proc.exitCode });
    } else {
      this.logger.error({ message: "host exited", moduleId: this.options.slug, delay });
    }
    this.restartTimer = setTimeout(() => {
      this.spawn()
        .then(() => ++this.restarts)
        .catch((error: unknown) => {
          this.logger.error({ message: String(error), moduleId: this.options.slug });
          if (!this.stopping) this.onExit(proc);
        });
    }, delay);
  }

  async stop(): Promise<void> {
    if (this.options.attach) return;
    this.stopping = true;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    const proc = this.proc;
    if (proc) {
      proc.kill("SIGTERM");
      await Promise.race([proc.exited, Bun.sleep(5_000)]);
      if (proc.exitCode === null) proc.kill("SIGKILL");
    }
    await rm(this.socket, { force: true });
    await this.coreServer?.stop();
    await rm(this.coreSocket, { force: true });
  }
}
