import type { ApprovalOutcome, TrustRequest } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";

type Decide = (telegramId: bigint, requestId: string, approve: boolean) => Promise<ApprovalOutcome>;
type Send = (telegramId: bigint, request: TrustRequest) => Promise<void>;

/** keeps the bot and the features that need a Telegram confirmation independent of each other */
@Injectable()
export class OwnerApprovals {
  private sender: Send | null = null;
  private handler: Decide | null = null;

  attach(sender: Send): void {
    this.sender = sender;
  }

  detach(): void {
    this.sender = null;
  }

  handle(handler: Decide): void {
    this.handler = handler;
  }

  /** false without a bot: then nobody can be asked and the second factor on the web is all there is */
  get available(): boolean {
    return this.sender !== null;
  }

  async send(telegramId: bigint, request: TrustRequest): Promise<void> {
    await this.sender?.(telegramId, request);
  }

  async decide(telegramId: bigint, requestId: string, approve: boolean): Promise<ApprovalOutcome> {
    return (await this.handler?.(telegramId, requestId, approve)) ?? "expired";
  }
}
