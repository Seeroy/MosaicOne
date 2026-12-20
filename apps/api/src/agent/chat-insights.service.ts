import {
  chatMarkdown,
  DEFAULT_CONTEXT_TOKENS,
  estimateTokens,
  type ModelChoice,
  modelChoiceOf,
  reserveFor,
  snippetAround,
} from "@mosaic/agent";
import { loadExchangeRates, PrismaRoleStore } from "@mosaic/agent/ai-stores";
import { createRoleClient, type EndpointGuard, type ProviderRegistry } from "@mosaic/ai";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  RequestContext,
  type SecretBox,
} from "@mosaic/core";
import { attachmentsOf } from "@mosaic/media";
import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { AI_GUARD, AI_RUNTIME_OPTIONS, PROVIDER_REGISTRY, SECRET_BOX } from "./agent.tokens.ts";
import type { AiRuntimeOptions } from "./ai-settings.service.ts";
import { PROJECT_OF_CONVERSATION, toConversationView } from "./conversation-view.ts";

const MAX_MESSAGE_HITS = 400;
const MAX_RESULTS = 30;
const EXPORT_LIMIT = 5000;

const BlocksSchema = z.object({
  core: z.number(),
  memory: z.number(),
  // runs measured before projects had no such block
  project: z.number().default(0),
  modules: z.number(),
  tools: z.number(),
  summary: z.number(),
  history: z.number(),
  message: z.number(),
});

const ReportSchema = z.object({
  limitTokens: z.number(),
  limitKnown: z.boolean(),
  reserveTokens: z.number(),
  usedTokens: z.number(),
  blocks: BlocksSchema,
});

const safeFileName = (title: string): string =>
  title
    .replaceAll(/[^\p{L}\p{N}._-]+/gu, "-")
    .replaceAll(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60) || "chat";

@Injectable()
export class ChatInsightsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(SECRET_BOX) private readonly secrets: SecretBox,
    @Inject(AI_GUARD) private readonly guard: EndpointGuard,
    @Inject(AI_RUNTIME_OPTIONS) private readonly options: AiRuntimeOptions,
    @Inject(PROVIDER_REGISTRY) private readonly registry: ProviderRegistry,
  ) {}

  /** archived chats are searched too */
  async search(query: string) {
    const contains = { contains: query, mode: "insensitive" } as const;
    const hits = await this.prisma.message.findMany({
      where: { text: contains, conversation: { kind: { in: ["main", "chat"] } } },
      orderBy: { id: "desc" },
      take: MAX_MESSAGE_HITS,
      select: { id: true, conversationId: true, text: true },
    });
    const newest = new Map<string, (typeof hits)[number]>();
    for (const hit of hits) {
      if (!newest.has(hit.conversationId)) newest.set(hit.conversationId, hit);
    }
    const conversations = await this.prisma.conversation.findMany({
      where: {
        kind: { in: ["main", "chat"] },
        OR: [{ title: contains }, { id: { in: [...newest.keys()] } }],
      },
      orderBy: { updatedAt: "desc" },
      take: MAX_RESULTS,
      include: PROJECT_OF_CONVERSATION,
    });
    return conversations.map((row) => {
      const hit = newest.get(row.id);
      return {
        conversation: toConversationView(row),
        messageId: hit?.id ?? null,
        snippet: hit ? snippetAround(hit.text, query) : null,
      };
    });
  }

  async export(conversationId: string): Promise<{ fileName: string; markdown: string }> {
    const conversation = await this.owned(conversationId);
    const [rows, user] = await Promise.all([
      this.prisma.message.findMany({
        where: { conversationId },
        orderBy: { id: "asc" },
        take: EXPORT_LIMIT,
      }),
      this.prisma.user.findUniqueOrThrow({ where: { id: RequestContext.userId() } }),
    ]);
    // of an answer made again only the newest variant goes into the file, as into the history of the model
    const newest = new Map<string, string>();
    for (const row of rows) {
      if (row.role === "assistant") newest.set(row.variantOf ?? row.id, row.id);
    }
    const title =
      conversation.title ??
      (conversation.kind === "main"
        ? user.language === "en"
          ? "Main conversation"
          : "Главный разговор"
        : user.language === "en"
          ? "Chat"
          : "Чат");
    const markdown = chatMarkdown({
      title,
      locale: user.language,
      timeZone: user.timezone,
      messages: rows
        .filter((row) => row.role !== "assistant" || newest.get(row.variantOf ?? row.id) === row.id)
        .map((row) => ({
          role: row.role,
          text: row.text,
          createdAt: row.createdAt,
          files: attachmentsOf(row.parts).map((part) => part.name),
        })),
    });
    return { fileName: `${safeFileName(title)}.md`, markdown };
  }

  /** the fixed part comes from the last run, what was said since is added on top (docs/spec.md 6.3) */
  async context(conversationId: string) {
    const conversation = await this.owned(conversationId);
    const last = await this.prisma.agentRun.findFirst({
      where: { conversationId, context: { not: { equals: null } } },
      orderBy: { id: "desc" },
      select: { context: true, triggerMessageId: true },
    });
    const parsed = ReportSchema.safeParse(last?.context);
    const report = parsed.success ? parsed.data : null;
    // in the main conversation only the current part is sent (ADR-0048)
    const partId = conversation.partId;
    const part =
      partId === null
        ? conversation
        : await this.prisma.conversationPart.findFirst({ where: { id: partId, conversationId } });
    // what the last run measured counts as history only while its part is still the current one
    const measuredHere =
      report !== null &&
      last !== null &&
      (await this.prisma.message.count({ where: { id: last.triggerMessageId, partId } })) > 0;
    const since = await this.prisma.message.findMany({
      where: {
        conversationId,
        partId,
        ...(measuredHere && last && { id: { gte: last.triggerMessageId } }),
        ...(!measuredHere && part?.summaryUpTo && { id: { gt: part.summaryUpTo } }),
      },
      orderBy: { id: "desc" },
      take: 400,
      select: { text: true },
    });
    const added = since.reduce((sum, row) => sum + estimateTokens(row.text), 0);
    const project = conversation.project?.deletedAt === null ? conversation.project : null;
    const price = await this.priceOf(
      modelChoiceOf(conversation) ?? (project && modelChoiceOf(project)),
    );
    const limitTokens = price.contextTokens ?? report?.limitTokens ?? DEFAULT_CONTEXT_TOKENS;
    const blocks = report
      ? {
          ...report.blocks,
          history: (measuredHere ? report.blocks.history : 0) + added,
          summary: measuredHere ? report.blocks.summary : 0,
          message: 0,
        }
      : {
          core: 0,
          memory: 0,
          project: 0,
          modules: 0,
          tools: 0,
          summary: 0,
          history: added,
          message: 0,
        };
    const total = Object.values(blocks).reduce((sum, value) => sum + value, 0);
    // past the window the older history is summarised or left out, so a request never sends more than this
    const usedTokens = Math.min(total, limitTokens - reserveFor(limitTokens));
    const rate = (await loadExchangeRates(this.prisma)).rubPerUsd();
    // a list price of a rouble provider is turned into the dollars the estimate is kept in
    let inputPerM = price.inputPerM;
    if (price.currency === "RUB") inputPerM = inputPerM === null || !rate ? null : inputPerM / rate;
    const costUsd = inputPerM === null ? null : (usedTokens * inputPerM) / 1_000_000;
    return {
      measured: report !== null,
      model: price.model,
      limitTokens,
      limitKnown: price.contextTokens !== null || (report?.limitKnown ?? false),
      usedTokens,
      blocks,
      summarized: part !== null && part.summary !== null,
      /** the owner's next message and the answer are not counted */
      nextCostUsd: costUsd,
      nextCostRub: costUsd === null || rate === null ? null : costUsd * rate,
      inputPerMUsd: inputPerM,
      rubPerUsd: rate,
    };
  }

  /** The input of a request with this text in roubles, null when the price or the rate is unknown */
  async requestCostRub(conversationId: string, text: string): Promise<number | null> {
    const next = await this.context(conversationId);
    if (next.nextCostRub === null || next.inputPerMUsd === null || next.rubPerUsd === null) {
      return null;
    }
    return (
      next.nextCostRub + ((estimateTokens(text) * next.inputPerMUsd) / 1_000_000) * next.rubPerUsd
    );
  }

  private async priceOf(own: ModelChoice | null): Promise<{
    model: string | null;
    inputPerM: number | null;
    currency?: "USD" | "RUB" | undefined;
    contextTokens: number | null;
  }> {
    const roles = new PrismaRoleStore(this.prisma, this.secrets);
    const chosen = own ? await roles.configFor("chat", own) : null;
    const config = chosen ?? (await roles.getRole("chat"));
    if (!config || !this.registry.has(config.kind)) {
      return { model: config?.model ?? null, inputPerM: null, contextTokens: null };
    }
    const client = createRoleClient(config, {
      providers: this.registry,
      guardedFetch: this.guard.guardedFetch,
      timeoutMs: this.options.timeoutMs,
    });
    return {
      model: config.model,
      inputPerM: client.pricesAt(new Date()).inputPerM,
      currency: client.pricesAt(new Date()).currency,
      contextTokens: client.contextTokens,
    };
  }

  private async owned(conversationId: string) {
    const found = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { project: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    return found;
  }
}
