import { toLocale } from "@mosaic/i18n";
import { aiUnavailableReason } from "@mosaic/agent/ai-state";
import {
  type AskPayload,
  AskPayloadSchema,
  type CardItem,
  intakesFor,
  type IntakeInfo,
  readAskSettings,
} from "@mosaic/agent/asks";
import { type Database, InjectPrisma, RequestContext } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { dictionaryOf, type Localized } from "@mosaic/sdk";
import { Injectable } from "@nestjs/common";
import { intakeFields, requiredInputs } from "./ask-forms.ts";
import type { AskView } from "./asks.schemas.ts";
import type { AgentAsk } from "@mosaic/db";

export type AskRow = AgentAsk;

export interface Reader {
  userId: string;
  language: "ru" | "en";
  timeZone: string;
}

export const intakeRef = (target: IntakeInfo): string => `${target.slug}.${target.intake.id}`;

/** Whether the record a follow-up offers has all its tool needs, so "yes" is enough */
export const isAcceptable = (payload: AskPayload, targets: readonly IntakeInfo[]): boolean => {
  const [target] = targets;
  if (payload.kind !== "follow_up" || !target) return false;
  return requiredInputs(target.tool.inputSchema).every((name) => name in payload.values);
};

@Injectable()
export class AskViewsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  async reader(): Promise<Reader> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
      select: { id: true, language: true, timezone: true },
    });
    return {
      userId: user.id,
      language: toLocale(user.language),
      timeZone: user.timezone,
    };
  }

  async targets(payload: AskPayload, userId: string): Promise<IntakeInfo[]> {
    const settings = await readAskSettings(this.prisma, userId);
    return intakesFor(this.modules, settings, payload).filter((target) =>
      RequestContext.seesModule(target.slug),
    );
  }

  module(slug: string): { slug: string; name: Localized; tileColor: string } | null {
    const found = this.modules.contribution(slug);
    return found ? { slug, name: found.name, tileColor: found.tile.color } : null;
  }

  async view(row: AskRow, reader: Reader): Promise<AskView> {
    const payload = AskPayloadSchema.parse(row.payload);
    const targets = await this.targets(payload, reader.userId);
    const waits = row.status === "open" || row.status === "ready";
    const typed =
      waits &&
      (payload.kind === "evening" || payload.kind === "follow_up") &&
      targets.length > 0 &&
      (await aiUnavailableReason(this.prisma, reader.userId, reader.timeZone)) === null;
    return {
      id: row.id,
      kind: row.kind,
      status: row.status,
      title: row.title,
      body: row.body,
      module: row.moduleSlug === null ? null : this.module(row.moduleSlug),
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      error: row.error,
      link: payload.kind === "hint" ? payload.path : null,
      answer:
        payload.kind === "missing" ? { type: payload.answerType, choices: payload.choices } : null,
      forms: waits ? await this.forms(payload, targets, reader.language) : [],
      card:
        payload.kind === "evening" || payload.kind === "follow_up"
          ? await this.card(payload.card, reader.language)
          : [],
      filled: payload.kind === "evening" ? payload.filled : [],
      acceptable: row.status === "open" && isAcceptable(payload, targets),
      typed,
    };
  }

  private async forms(
    payload: AskPayload,
    targets: readonly IntakeInfo[],
    language: "ru" | "en",
  ): Promise<AskView["forms"]> {
    const wanted: Array<{ target: IntakeInfo; question: string | null }> =
      payload.kind === "follow_up"
        ? targets.map((target) => ({ target, question: null }))
        : payload.kind === "evening"
          ? payload.gaps.flatMap((gap) => {
              const target = targets.find(
                (item) => item.slug === gap.slug && item.intake.id === gap.intake,
              );
              return target ? [{ target, question: gap.question }] : [];
            })
          : [];
    return Promise.all(
      wanted.map(async ({ target, question }) => ({
        intake: intakeRef(target),
        title: target.intake.title[language],
        question,
        module: this.module(target.slug) ?? {
          slug: target.slug,
          name: target.name,
          tileColor: "core",
        },
        fields: intakeFields(
          target,
          payload.kind === "follow_up" ? payload.values : {},
          await this.dictionary(target.slug, language),
        ),
      })),
    );
  }

  private card(items: readonly CardItem[], language: "ru" | "en"): Promise<AskView["card"]> {
    return Promise.all(
      items.map(async (item) => {
        const target = this.modules.intakeTarget(item.slug, item.intake);
        return {
          key: item.key,
          title: target?.intake.title[language] ?? item.intake,
          module: this.module(item.slug),
          fields: target
            ? intakeFields(target, item.values, await this.dictionary(item.slug, language))
            : [],
          state: item.state,
          error: item.error,
          draftId: item.draftId,
        };
      }),
    );
  }

  private async dictionary(slug: string, language: string): Promise<Record<string, string>> {
    const path = await this.modules.packageFile(slug, `locales/${language}.json`);
    return path === null ? {} : { ...dictionaryOf(await Bun.file(path).json()) };
  }
}
