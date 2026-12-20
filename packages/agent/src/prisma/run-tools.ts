import { hasRight, isAdministrator, RateLimiter, takeAccountRate } from "@mosaic/core";
import type { MemoryFolder } from "@mosaic/artifacts";
import type { RoleClient, UsageMeter } from "@mosaic/ai";
import type { AttachmentService, LoadedAttachment } from "@mosaic/media";
import { createArtifactTools } from "../artifact-tools.ts";
import { controlToolHost } from "../control-tools.ts";
import { CORE_HELP } from "../core-help.ts";
import { compositeToolHost, type CoreTool, coreToolHost } from "../core-tools.ts";
import { createDraftEditTool } from "../draft-edit-tool.ts";
import { createHelpTool } from "../help-tool.ts";
import { createAttachmentTools, createImageTools } from "../media-tools.ts";
import { createMemoryTools } from "../memory-tools.ts";
import type { ToolHost } from "../ports.ts";
import { draftReplyOf } from "../reply-notes.ts";
import { createEarlierTalkTool } from "../talk-tool.ts";
import { viewToolHost } from "../views.ts";
import { createWebTools } from "../web-tools.ts";
import { PrismaArtifacts } from "./artifacts.ts";
import { quotesOutside } from "./confirmation.ts";
import { draftEditor } from "./draft-edit.ts";
import type { ExecutorDeps, UnattendedOptions } from "./executor.ts";
import { attachmentSource, type MediaRunContext, PrismaImages } from "./media.ts";
import { earlierTalk, hasEarlierTalk } from "./parts.ts";
import { providerSearchOf } from "./run-chain.ts";
import type { ProjectRecord, RunRecord, TriggerRecord } from "./run-record.ts";
import { hasRole } from "./shared-ai.ts";

export interface RunToolsInput {
  run: RunRecord;
  trigger: TriggerRecord;
  project: ProjectRecord | null;
  unattended: UnattendedOptions | undefined;
  /** the models the run talks to, whose providers may search the web */
  models: readonly RoleClient[];
  meter: UsageMeter;
  media: MediaRunContext;
  memory: MemoryFolder;
  attachments: AttachmentService;
  describe: ((attachment: LoadedAttachment) => Promise<string>) | undefined;
}

export interface RunTools {
  tools: ToolHost;
  /** what the skills and servers of the owner add to the prompt */
  extensionsPrompt: string | undefined;
}

interface OwnTools {
  media: CoreTool[];
  memory: CoreTool[];
  artifact: CoreTool[];
}

async function ownTools(deps: ExecutorDeps, input: RunToolsInput): Promise<OwnTools> {
  const { run, project, media, memory, attachments, describe } = input;
  const canDraw = await hasRole(deps.prisma, run.userId, "image");
  return {
    media: [
      ...createAttachmentTools(attachmentSource(attachments, describe)),
      ...(canDraw ? createImageTools(new PrismaImages(media, deps.artifacts)) : []),
    ],
    memory: createMemoryTools({ store: memory, runId: run.id }),
    artifact: createArtifactTools({
      store: new PrismaArtifacts(deps.artifacts, {
        runId: run.id,
        conversationId: run.conversationId,
        projectId: project?.id,
      }),
      inProject: project !== null,
    }),
  };
}

/** The tools only an answer to the owner gets from the conversation itself */
async function answerTools(
  deps: ExecutorDeps,
  { run, trigger }: RunToolsInput,
): Promise<{ talk: CoreTool[]; draftEdit: CoreTool[] }> {
  const { prisma } = deps;
  const { conversation } = run;
  // only the main conversation is split into parts, and only a talk with something outside can read it
  const talk =
    conversation.kind === "main" &&
    (await hasEarlierTalk(prisma, conversation.id, trigger.partId, trigger.id))
      ? [
          createEarlierTalkTool(earlierTalk(prisma, conversation.id, trigger.partId), {
            bringsContent: await quotesOutside(prisma, conversation.id, trigger.partId),
          }),
        ]
      : [];
  const replied = draftReplyOf(trigger.parts);
  const draftEdit =
    replied?.kind === "entity" && deps.checkDraft
      ? [createDraftEditTool(draftEditor(prisma, deps.checkDraft, replied, run.id))]
      : [];
  return { talk, draftEdit };
}

/** the web tools of an account with the right to the web, each call counted against its day */
async function webToolsOf(deps: ExecutorDeps, input: RunToolsInput): Promise<CoreTool[]> {
  const { userId } = input.run;
  if (!deps.web || !(await hasRight(deps.prisma, userId, "webSearch"))) return [];
  const gate = { prisma: deps.prisma, limiter: new RateLimiter(deps.redis) };
  return createWebTools(deps.web(providerSearchOf(input.models, input.meter))).map((tool) => ({
    ...tool,
    run: async (args, context) => {
      await takeAccountRate(gate, userId, "web");
      return tool.run(args, context);
    },
  }));
}

export async function runTools(deps: ExecutorDeps, input: RunToolsInput): Promise<RunTools> {
  const { unattended } = input;
  const webTools = await webToolsOf(deps, input);
  const own = await ownTools(deps, input);
  const shared = [
    coreToolHost(webTools),
    coreToolHost([createHelpTool(deps.tools, [...CORE_HELP, ...(deps.help ?? [])])]),
  ];
  const task = unattended?.task;
  const extensions = unattended && !task ? undefined : await deps.extensions?.();
  const { talk, draftEdit } = await answerTools(deps, input);
  const administration =
    !unattended && deps.administratorTools && (await isAdministrator(deps.prisma, input.run.userId))
      ? [deps.administratorTools]
      : [];
  // jobs get no plan or ask tools since nobody answers, background tasks never get tools that start work
  const ownHosts = (): ToolHost[] => {
    if (task)
      return [
        controlToolHost,
        coreToolHost(own.memory),
        coreToolHost(own.artifact),
        coreToolHost(own.media),
        coreToolHost([...(unattended?.extraTools ?? [])]),
        ...(deps.taskTools ? [deps.taskTools] : []),
        ...(extensions ? [extensions.tools] : []),
      ];
    if (unattended)
      return [
        coreToolHost(own.memory.filter((tool) => tool.kind === "read")),
        coreToolHost(own.artifact.filter((tool) => tool.kind === "read")),
        coreToolHost([...(unattended.extraTools ?? [])]),
      ];
    return [
      controlToolHost,
      coreToolHost(talk),
      coreToolHost(draftEdit),
      coreToolHost(own.memory),
      coreToolHost(own.artifact),
      coreToolHost(own.media),
      ...(deps.attendedTools ? [deps.attendedTools] : []),
      ...administration,
      ...(extensions ? [extensions.tools] : []),
      ...(deps.views ? [viewToolHost(deps.views)] : []),
    ];
  };
  return {
    tools: compositeToolHost([...ownHosts(), ...shared, deps.tools]),
    extensionsPrompt: extensions?.prompt,
  };
}
