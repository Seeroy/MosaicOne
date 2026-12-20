import { timingSafeEqual } from "node:crypto";
import { runForWidget, widgetRun } from "@mosaic/core";
import { ZodError } from "zod";
import { type CoreLink, type CoreMethod, isCoreMethod } from "../capabilities.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { bindUser, boundTicket, unbound } from "../user-binding.ts";
import type { TicketedCall } from "./call-ticket.ts";
import { NO_IDLE_LIMIT } from "./no-idle-limit.ts";
import { type CoreReply, CoreReplySchema, CoreRequestSchema, CallMarkSchema } from "./protocol.ts";

const same = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

const reply = (body: CoreReply, status = 200): Response => Response.json(body, { status });

/** the socket and token say who calls, so another module's host cannot borrow them */
export function serveCoreRpc(options: {
  socket: string;
  token: string;
  gateway: CoreLink;
  /** whom a ticket of this module was signed for, undefined when it proves nothing */
  callOfTicket(ticket: string): TicketedCall | undefined;
}): {
  stop(): Promise<void>;
} {
  const server = Bun.serve({
    unix: options.socket,
    ...NO_IDLE_LIMIT,
    async fetch(request): Promise<Response> {
      const header = request.headers.get("authorization") ?? "";
      if (!same(header, `Bearer ${options.token}`)) {
        return reply({ ok: false, error: "Unauthorized", denied: true }, 401);
      }
      try {
        const body: unknown = await request.json();
        const { method, params } = CoreRequestSchema.parse(body);
        if (!isCoreMethod(method)) {
          return reply({ ok: false, error: `Unknown method ${method}`, denied: false });
        }
        const mark = CallMarkSchema.parse(body);
        const ticketed = mark.ticket === undefined ? undefined : options.callOfTicket(mark.ticket);
        // nothing is inherited from around the server: the ticket alone says whom the call is for
        const call = (): Promise<unknown> =>
          ticketed === undefined
            ? unbound(() => options.gateway.call(method, params))
            : bindUser(ticketed.userId, () => options.gateway.call(method, params), {
                share: ticketed.share,
              });
        const result = await (mark.widget ? runForWidget(request.signal, call) : call());
        return reply({ ok: true, result });
      } catch (error: unknown) {
        if (error instanceof PermissionDenied) {
          return reply({
            ok: false,
            error: error.message,
            denied: true,
            ...(error.refusal && { refusal: error.refusal }),
          });
        }
        const message =
          error instanceof ZodError
            ? `Invalid parameters: ${error.issues.map((issue) => issue.message).join("; ")}`
            : error instanceof Error
              ? error.message
              : String(error);
        return reply({ ok: false, error: message, denied: false });
      }
    },
  });
  return { stop: () => server.stop(true) };
}

/** What a module in a host calls instead of the gateway; a refusal comes back as the same `PermissionDenied` */
export class CoreRpcClient implements CoreLink {
  constructor(
    private readonly socket: string,
    private readonly token: string,
  ) {}

  async call(method: CoreMethod, params: unknown): Promise<unknown> {
    const widget = widgetRun();
    const ticket = boundTicket();
    const response = await fetch("http://core/rpc", {
      method: "POST",
      body: JSON.stringify({
        method,
        params,
        ...(widget && { widget: true }),
        ...(ticket !== undefined && { ticket }),
      }),
      ...(widget && { signal: widget.signal }),
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      unix: this.socket,
    });
    const result = CoreReplySchema.parse(await response.json());
    if (result.ok) return result.result;
    throw result.denied
      ? new PermissionDenied(result.error, result.refusal)
      : new Error(result.error);
  }
}
