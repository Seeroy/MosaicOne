import { createStrictEndpointGuard, type GuardOptions } from "@mosaic/ai";
import { type Database, SecretBox } from "@mosaic/core";
import { type PushTransport, pushReachableUsers, sendPush } from "@mosaic/instance";
import { claimUndelivered, markDelivered, type PendingNotification } from "@mosaic/scheduler";

export interface PushOptions {
  secretsKey: string;
  guard: GuardOptions;
  /** the public address of the hub; push services want to know whom to contact */
  publicUrl: string | undefined;
}

/** for critical and urgent notifications Telegram cannot deliver (spec 9.4) */
export class PushFallback {
  private readonly box: SecretBox;
  private readonly transport: PushTransport;

  constructor(
    private readonly prisma: Database,
    options: PushOptions,
    log: (message: string) => void,
  ) {
    this.box = new SecretBox(options.secretsKey);
    const guard = createStrictEndpointGuard(options.guard);
    this.transport = {
      fetch: (input, init) => guard.guardedFetch(input, init),
      subject: options.publicUrl?.startsWith("https://")
        ? options.publicUrl
        : "mailto:hub@mosaic.invalid",
      log,
    };
  }

  /** Marks the notification delivered when at least one browser's push service took it */
  async deliver(item: PendingNotification): Promise<boolean> {
    const reached = await sendPush(this.prisma, this.box, item.userId, item, this.transport);
    if (reached === 0) return false;
    await markDelivered(this.prisma, item.id);
    return true;
  }

  /** With the bot off only the critical and urgent ones are taken, the rest wait for Telegram */
  async withoutTelegram(): Promise<void> {
    // no attempt is spent while there is nowhere to send to
    const userIds = await pushReachableUsers(this.prisma);
    const filter = { pressingOnly: true, userIds };
    for (const item of await claimUndelivered(this.prisma, new Date(), filter))
      await this.deliver(item);
  }
}
