import { AppError, CommonErrors, type Database, InjectPrisma, RequestContext } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { Injectable } from "@nestjs/common";
import { z } from "zod";
import type { ModuleDraftView } from "../drafts/drafts.schemas.ts";
import { ModuleDraftsService } from "../drafts/drafts.service.ts";
import { Proposed } from "../drafts/proposed.ts";
import { SharingService } from "../sharing/sharing.service.ts";

const StoredButtons = z.array(
  z.object({
    label: z.string(),
    tool: z.string().optional(),
    input: z.record(z.string(), z.json()).optional(),
    navigate: z
      .string()
      .regex(/^\/(?!\/)/)
      .optional(),
  }),
);

/** the buttons of an offer of shared data: the core answers them itself, no module is asked */
const ANSWERS: ReadonlySet<string> = new Set(["share.accept", "share.decline"]);

/** a module notification runs only its own tools, a core one (brief) was built from buttons of each block's module */
function ownerOfButton(source: string, tool: string): string | null {
  if (source === "core" && ANSWERS.has(tool)) return "core";
  const named = tool.slice(0, tool.indexOf("."));
  if (source === "core") return named === "" ? null : named;
  return source === `mod:${named}` ? named : null;
}

export interface NotificationButton {
  /** the place of the button as it is stored: what a press names */
  index: number;
  label: string;
  /** the screen it opens; absent for a button that runs a tool */
  navigate?: string;
}

/** What the owner is shown of the buttons: never the input of a tool, which only the server reads */
export function buttonsOf(row: { source: string; actions: unknown }): NotificationButton[] {
  return (StoredButtons.safeParse(row.actions).data ?? []).flatMap((button, index) => {
    if (button.navigate !== undefined)
      return [{ index, label: button.label, navigate: button.navigate }];
    const runs = button.tool !== undefined && ownerOfButton(row.source, button.tool) !== null;
    return runs ? [{ index, label: button.label }] : [];
  });
}

export type Pressed =
  /** the tool ran; `draft` is the record "Undo" takes back, null when it only read */
  | { outcome: "done"; draft: ModuleDraftView | null }
  /** nothing is written yet: the draft waits for the owner */
  | { outcome: "confirm"; draft: ModuleDraftView }
  /** the module redrew its keyed notification while the tool ran */
  | { outcome: "rewritten"; title: string; body: string; actions: unknown; version: Date };

/** the press names a stored button, so the tool and input are what the module wrote */
@Injectable()
export class NotificationActionsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly drafts: ModuleDraftsService,
    private readonly sharing: SharingService,
  ) {}

  async press(notificationId: string, index: number): Promise<Pressed> {
    const row = await this.prisma.notification.findFirst({ where: { id: notificationId } });
    const button = StoredButtons.safeParse(row?.actions).data?.[index];
    if (!row || button?.tool === undefined) throw new AppError(CommonErrors.NOT_FOUND);
    const slug = ownerOfButton(row.source, button.tool);
    if (slug === null) throw new AppError(CommonErrors.NOT_FOUND);
    if (ANSWERS.has(button.tool)) return this.answerOffer(row.id, button.tool, button.input);
    const done = await this.drafts.run(slug, button.tool, button.input ?? {});
    const proposed = Proposed.safeParse(done.result).data?.draftId;
    const waiting =
      done.outcome === "confirm"
        ? done.draft
        : proposed === undefined
          ? null
          : await this.drafts.waitingView(proposed);
    if (waiting) return { outcome: "confirm", draft: waiting };
    // a keyed notification is redrawn by its module, which knows what it should say now
    const now = await this.prisma.notification.findFirst({ where: { id: row.id } });
    if (now && now.createdAt.getTime() !== row.createdAt.getTime())
      return {
        outcome: "rewritten",
        title: now.title,
        body: now.body,
        actions: now.actions,
        version: now.createdAt,
      };
    // after a write the question is answered; a button that only read stays
    if (done.draft)
      await this.prisma.notification.updateMany({
        where: { id: row.id, createdAt: row.createdAt },
        data: { actions: Prisma.DbNull },
      });
    return { outcome: "done", draft: done.draft };
  }

  /** the grant of the button is looked up for the account that presses it, so another one's id finds nothing */
  private async answerOffer(
    notificationId: string,
    tool: string,
    input: Record<string, unknown> | undefined,
  ): Promise<Pressed> {
    const grantId = z.uuid().safeParse(input?.["grantId"]);
    if (!grantId.success) throw new AppError(CommonErrors.NOT_FOUND);
    const userId = RequestContext.userId();
    if (tool === "share.accept") await this.sharing.accept(userId, grantId.data);
    else await this.sharing.decline(userId, grantId.data);
    await this.prisma.notification.updateMany({
      where: { id: notificationId },
      data: { actions: Prisma.DbNull, readAt: new Date() },
    });
    return { outcome: "done", draft: null };
  }
}
