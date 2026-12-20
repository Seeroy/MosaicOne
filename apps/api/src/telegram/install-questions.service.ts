import type { Locale } from "@mosaic/i18n";
import type {
  InstallApprovalPort,
  InstallDecision,
  InstallOutcome,
  InstallQuestion,
} from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";

type Decide = InstallApprovalPort["decide"];

export interface InstallQuestionSender {
  send(telegramId: bigint, question: InstallQuestion): Promise<number>;
  close(
    telegramId: bigint,
    messageId: number,
    closed: { outcome: InstallOutcome; name: Record<Locale, string>; version: string },
  ): Promise<void>;
}

/** keeps the bot and the install requests independent of each other, the way OwnerApprovals does for trust */
@Injectable()
export class InstallQuestions implements InstallApprovalPort {
  private sender: InstallQuestionSender | null = null;
  private handler: Decide | null = null;

  attach(sender: InstallQuestionSender): void {
    this.sender = sender;
  }

  detach(): void {
    this.sender = null;
  }

  handle(handler: Decide): void {
    this.handler = handler;
  }

  /** null without a bot: the request then waits on the web only */
  get bot(): InstallQuestionSender | null {
    return this.sender;
  }

  async decide(
    telegramId: bigint,
    messageId: number,
    requestId: string,
    approve: boolean,
  ): Promise<InstallDecision> {
    return (await this.handler?.(telegramId, messageId, requestId, approve)) ?? { kind: "ignored" };
  }
}
