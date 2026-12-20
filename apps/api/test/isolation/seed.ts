import {
  AccountLimitsSchema,
  type AccountRights,
  type Database,
  hashToken,
  LIMIT_BOUNDS,
  LIMIT_KEYS,
  runAsSystem,
} from "@mosaic/core";
import type { ModuleManager } from "@mosaic/module-runtime";
import type { Pool } from "pg";
import { z } from "zod";
import type { ApiHarness } from "../harness.ts";

/** every text of the first account carries it, so an answer that shows one shows this */
export const SECRET = "Quokka-owner-secret";

const NOBODY = "018f0000-0000-7000-8000-0000000000aa";
const Id = z.object({ id: z.string() });
const Row = z.object({ id: z.string() });

type Send = (method: string, path: string, body?: unknown) => Promise<Response>;

export interface Seeded {
  userId: string;
  noteId: string;
  runId: string;
  confirmWord: string;
  /** ids of rows of the first account */
  ids: string[];
  /** path parameters that point at a record of the first account, undefined for a path nothing is seeded for */
  targets(path: string): Record<string, string> | undefined;
  /** required query parameters that point at its records */
  queries: Record<string, Record<string, string>>;
  /** bodies of operations that need more than the smallest one */
  bodies: Record<string, unknown>;
  /** bodies that hand over a record of the first account: all have to be refused */
  borrowed: Record<string, unknown>;
  /** what an operation with parameters may answer besides "not found", with nothing of the first account in it */
  answers: Record<string, number[]>;
}

const WIDEST_LIMITS = AccountLimitsSchema.parse(
  Object.fromEntries(LIMIT_KEYS.map((key) => [key, LIMIT_BOUNDS[key].max])),
);

/** every right there is, so a refusal in a sweep is about whose record it is and not about rights */
export const EVERYTHING: AccountRights = {
  modules: { mode: "all" },
  ownAiKeys: true,
  remoteMcp: true,
  htmlWidgets: true,
  apiTokens: true,
  webSearch: true,
  imageGeneration: true,
  sharing: true,
  shared: { monthlyRub: 100, monthlyTokens: 1_000_000_000, models: [] },
  // as wide as they go: a sweep is about records, not about how many requests it takes
  limits: WIDEST_LIMITS,
};

export async function addUser(
  prisma: Database,
  telegramId: bigint,
  rights?: AccountRights,
): Promise<{ userId: string; cookie: string }> {
  const token = `second-${crypto.randomUUID()}`;
  return runAsSystem(async () => {
    const user = await prisma.user.create({ data: { telegramId } });
    if (rights) await prisma.accountRights.create({ data: { userId: user.id, rights } });
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        method: "telegram",
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });
    return { userId: user.id, cookie: `mosaic_session=${token}` };
  });
}

/** a fingerprint of everything one account owns, table by table, in the core and in the modules */
export async function rowsOf(admin: Pool, userId: string): Promise<Record<string, string>> {
  const tables = await admin.query<{ table_schema: string; table_name: string }>(
    `SELECT table_schema, table_name FROM information_schema.columns
     WHERE column_name = 'user_id' AND (table_schema = 'public' OR table_schema LIKE 'mod\\_%')
       AND table_name NOT IN ('session', 'app_log', 'outbox_event')
     ORDER BY 1, 2`,
  );
  const wanted = [
    ...tables.rows.map((row) => ({
      name: `${row.table_schema}.${row.table_name}`,
      from: `"${row.table_schema}"."${row.table_name}" t WHERE t.user_id = $1`,
      row: "t::text",
    })),
    { name: "user", from: `"user" t WHERE t.id = $1`, row: "t::text" },
    // given or received: another account may change neither side
    {
      name: "share_grant",
      from: "share_grant t WHERE t.owner_id = $1 OR t.recipient_id = $1",
      row: "t::text",
    },
    {
      name: "session",
      from: "session t WHERE t.user_id = $1",
      row: "t.id::text || coalesce(t.revoked_at::text, '')",
    },
  ];
  const found: Record<string, string> = {};
  for (const table of wanted) {
    const result = await admin.query<{ n: string; sum: string }>(
      `SELECT count(*)::text AS n, coalesce(md5(string_agg(${table.row}, ',' ORDER BY ${table.row})), '') AS sum
       FROM ${table.from}`,
      [userId],
    );
    found[table.name] = `${result.rows[0]?.n} ${result.rows[0]?.sum}`;
  }
  return found;
}

const Themes = z.object({ builtIn: z.unknown() });

async function builtInTokens(send: Send): Promise<unknown> {
  return Themes.parse(await (await send("GET", "/api/themes")).json()).builtIn;
}

export async function seedOwner(
  api: ApiHarness,
  prisma: Database,
  manager: ModuleManager,
  send: Send,
): Promise<Seeded> {
  const made = async (method: string, path: string, body?: unknown): Promise<string> => {
    const response = await send(method, path, body);
    if (!response.ok)
      throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    return Id.parse(await response.json()).id;
  };
  const userId = String(
    (await api.admin.query(`SELECT id FROM "user" WHERE role = 'administrator'`)).rows[0]?.id,
  );
  const conversationId = await made("GET", "/api/conversations/main");
  const projectId = await made("POST", "/api/projects", { title: SECRET });
  const artifactId = await made("POST", "/api/artifacts", {
    kind: "document",
    title: SECRET,
    content: SECRET,
  });
  const calendarId = await made("POST", "/api/calendar/calendars", { name: SECRET });
  const eventId = await made("POST", "/api/calendar/events", {
    calendarId,
    title: SECRET,
    start: "2030-01-02T10:00",
    end: "2030-01-02T11:00",
  });
  const memory = await send("PUT", "/api/memory/file", { path: "owner-only.md", content: SECRET });
  if (!memory.ok) throw new Error(`memory: ${memory.status} ${await memory.text()}`);
  const note = Row.loose().parse(
    await manager.callTool(
      "notes.create",
      { title: SECRET, body: SECRET },
      { userId, locale: "ru", timeZone: "Europe/Moscow" },
    ),
  );

  // a list of the first account, offered to a third one: a second account must neither see nor answer it
  await manager.callTool(
    "tasks.create",
    { title: SECRET, list: SECRET },
    { userId, locale: "ru", timeZone: "Europe/Moscow" },
  );
  const sharedList = z
    .object({ lists: z.array(z.object({ id: z.string(), name: z.string() })) })
    .parse(
      await manager.callTool(
        "tasks.lists",
        {},
        { userId, locale: "ru", timeZone: "Europe/Moscow" },
      ),
    )
    .lists.find((list) => list.name === SECRET);
  if (!sharedList) throw new Error("the list to share was not made");
  const third = await addUser(prisma, 616161n, EVERYTHING);

  const rows = await runAsSystem(async () => {
    const session = await prisma.session.findFirstOrThrow({ where: { userId } });
    const grant = await prisma.shareGrant.create({
      data: {
        ownerId: userId,
        recipientId: third.userId,
        space: "tasks",
        kind: "list",
        resourceId: sharedList.id,
      },
    });
    const soon = new Date(Date.now() + 86_400_000);
    const message = await prisma.message.create({
      data: { userId, conversationId, role: "user", channel: "web", text: SECRET },
    });
    const run = await prisma.agentRun.create({
      data: { userId, conversationId, triggerMessageId: message.id, status: "completed" },
    });
    const call = await prisma.toolCall.create({
      data: {
        userId,
        runId: run.id,
        callId: "c1",
        name: "notes.create",
        kind: "write",
        input: { title: SECRET },
        status: "pending",
      },
    });
    const part = await prisma.conversationPart.create({
      data: { userId, conversationId, reason: "manual", summary: SECRET },
    });
    const work = await prisma.conversation.create({
      data: { userId, kind: "chat", title: SECRET },
    });
    const task = await prisma.backgroundTask.create({
      data: {
        userId,
        conversationId,
        workConversationId: work.id,
        title: SECRET,
        goal: SECRET,
        doneWhen: SECRET,
        budgetRub: 10,
        timeLimitMinutes: 60,
        maxRuns: 3,
        reportEveryMinutes: 30,
        deadlineAt: soon,
        status: "paused",
      },
    });
    const job = await prisma.job.create({
      data: {
        userId,
        title: SECRET,
        instruction: SECRET,
        rrule: "FREQ=DAILY",
        time: "09:00",
        timeZone: "UTC",
        status: "paused",
      },
    });
    const jobRun = await prisma.jobRun.create({
      data: { userId, jobId: job.id, trigger: "manual", status: "completed" },
    });
    const fire = await prisma.scheduledFire.create({
      data: { userId, source: "mod:notes", key: "k", fireAt: soon, timeZone: "UTC", title: SECRET },
    });
    const notification = await prisma.notification.create({
      data: { userId, source: "core", title: SECRET, deliveredAt: new Date() },
    });
    const audit = await prisma.auditLog.create({
      data: {
        userId,
        action: "probe",
        category: "data",
        source: "web",
        actor: "owner",
        result: "success",
        resourceName: SECRET,
      },
    });
    const apiToken = await prisma.apiToken.create({
      data: { userId, name: SECRET, prefix: "mo_probe", tokenHash: hashToken("probe") },
    });
    const theme = await prisma.theme.create({ data: { userId, name: SECRET, tokens: {} } });
    const draft = await prisma.moduleDraft.create({
      data: {
        userId,
        moduleSlug: "notes",
        kind: "entity",
        name: "note",
        payload: { title: SECRET },
        origin: "agent",
        expiresAt: soon,
      },
    });
    const link = await prisma.recordLink.create({
      data: { userId, aType: "mosaic.notes/note", aId: note.id, bType: "core/event", bId: eventId },
    });
    const provider = await prisma.aiProvider.create({
      data: {
        userId,
        kind: "openai",
        name: SECRET,
        baseUrl: "https://acme.test/v1",
        apiKeyEnc: "x",
      },
    });
    const source = await prisma.webSource.create({
      data: { userId, slug: "quokka", title: SECRET, url: "https://acme.test/feed" },
    });
    const ask = await prisma.agentAsk.create({
      data: { userId, kind: "hint", key: "k", title: SECRET, payload: {}, expiresAt: soon },
    });
    const push = await prisma.pushSubscription.create({
      data: { userId, sessionId: session.id, endpointHash: "h", endpoint: "x", keys: "x" },
    });
    const mcpServer = await prisma.mcpServer.create({
      data: {
        userId,
        key: "quokka",
        title: SECRET,
        transport: "http",
        url: "https://acme.test/mcp",
        args: [],
        fields: [],
        tools: [],
      },
    });
    const exported = await prisma.dataExport.create({
      data: { userId, status: "failed" },
    });
    return {
      grant,
      session,
      message,
      run,
      call,
      part,
      work,
      task,
      job,
      jobRun,
      fire,
      notification,
      audit,
      apiToken,
      theme,
      draft,
      link,
      provider,
      source,
      ask,
      push,
      mcpServer,
      exported,
    };
  });

  const version = await api.admin.query<{ id: string }>(
    "SELECT id FROM artifact_version WHERE artifact_id = $1 LIMIT 1",
    [artifactId],
  );
  const versionId = version.rows[0]?.id ?? NOBODY;
  const ids = [
    userId,
    conversationId,
    projectId,
    artifactId,
    versionId,
    calendarId,
    eventId,
    note.id,
    sharedList.id,
    ...Object.values(rows).map((row) => row.id),
  ];

  const byPrefix: Array<[RegExp, Record<string, string>]> = [
    [/^\/api\/notifications\//, { id: rows.notification.id, index: "0" }],
    [/^\/api\/automations\/module\//, { slug: "notes", key: "k" }],
    [/^\/api\/automations\//, { id: rows.fire.id }],
    [/^\/api\/audit\//, { id: rows.audit.id }],
    [/^\/api\/tokens\//, { id: rows.apiToken.id }],
    [/^\/api\/artifacts\//, { id: artifactId, key: "k" }],
    [/^\/api\/data\/exports\//, { id: rows.exported.id }],
    [/^\/api\/memory\//, { toolCallId: rows.call.id }],
    [/^\/api\/jobs\//, { id: rows.job.id, runId: rows.jobRun.id }],
    [/^\/api\/background-tasks\//, { id: rows.task.id }],
    [/^\/api\/calendar\/calendars\//, { id: calendarId }],
    [/^\/api\/calendar\/events\//, { id: eventId }],
    [/^\/api\/calendar\/shared\//, { calendarId, id: eventId }],
    [/^\/api\/calendar\/layers\//, { layer: "tasks:due" }],
    // widgets and pages are named inside the layout of their owner
    [/^\/api\/home\/widgets\//, { id: `own.${rows.call.id}` }],
    [/^\/api\/home\/pages\//, { id: `own.${artifactId}` }],
    [/^\/api\/themes\/fonts\//, { slug: "acme", file: "1.woff2" }],
    [/^\/api\/themes\//, { id: rows.theme.id }],
    [/^\/api\/drafts\//, { id: rows.draft.id }],
    [/^\/api\/module-ui\//, { slug: "notes" }],
    [/^\/api\/links\//, { id: rows.link.id }],
    [/^\/api\/usage\/modules\//, { slug: "notes" }],
    [/^\/api\/modules\/packages\//, { slug: "notes" }],
    [/^\/api\/modules\/mine\//, { slug: "notes" }],
    [/^\/api\/mcp\/servers\//, { id: rows.mcpServer.id }],
    [/^\/api\/auth\/sessions\//, { id: rows.session.id }],
    [/^\/api\/conversations\//, { id: conversationId, partId: rows.part.id }],
    [/^\/api\/runs\//, { id: rows.run.id }],
    [/^\/api\/tool-calls\//, { id: rows.call.id }],
    [/^\/api\/projects\//, { id: projectId, artifactId }],
    [/^\/api\/ai\/providers\//, { id: rows.provider.id }],
    [/^\/api\/ai\/roles\//, { role: "chat" }],
    [/^\/api\/web\/sources\//, { id: rows.source.id }],
    [/^\/api\/search\/ask\//, { id: NOBODY }],
    [/^\/api\/asks\//, { id: rows.ask.id }],
    [/^\/api\/push\/subscriptions\//, { id: rows.push.id }],
    [/^\/api\/sharing\//, { id: rows.grant.id }],
    [/^\/api\/avatars\//, { userId }],
  ];

  const record = { type: "mosaic.notes/note", id: note.id };
  return {
    userId,
    noteId: note.id,
    runId: rows.run.id,
    confirmWord: "delete",
    ids,
    targets: (path) => byPrefix.find(([prefix]) => prefix.test(path))?.[1],
    queries: {
      getMemoryFile: { path: "owner-only.md" },
      deleteMemoryFile: { path: "owner-only.md" },
      listRecordLinks: record,
      findLinkCandidates: record,
      downloadArtifactArchive: { ids: artifactId },
      exportArtifact: { format: "docx" },
      readHomePageData: { versionId },
      listCalendarEvents: { from: "2030-01-01", to: "2030-01-05" },
      listSharedCalendarEvents: { from: "2030-01-01", to: "2030-01-05" },
      listCalendarLayerItems: { from: "2030-01-01", to: "2030-01-05" },
    },
    bodies: {
      sendMessage: { text: "hello" },
      activateTheme: { id: rows.theme.id },
      updateTheme: { name: "x", tokens: await builtInTokens(send) },
      updateAutomation: { paused: true },
      addArtifactVersion: { content: "x" },
      updateJob: { title: "x" },
      addJobFeedback: { kind: "less", note: "n" },
      changeCalendarLayerItem: {
        itemId: note.id,
        kind: "move",
        allDay: true,
        start: "2030-01-02",
        end: "2030-01-03",
      },
      createSharedCalendarEvent: {
        title: "x",
        start: "2030-01-02T10:00",
        end: "2030-01-02T11:00",
      },
      updateWebSource: { title: "x" },
      createBackgroundTask: {
        goal: "g",
        doneWhen: "d",
        budgetRub: 1,
        timeLimitMinutes: 10,
        conversationId,
      },
      setAiRole: { providerId: rows.provider.id, model: "m" },
      switchMyModule: { on: true },
      // a reserved name: adding it reaches no machine
      addOwnMcpServer: { source: { kind: "url", url: "https://acme.invalid/mcp" } },
      renderModuleView: { view: "notes.card", params: { id: note.id } },
    },
    borrowed: {
      createRecordLink: { from: record, to: { type: "core/event", id: eventId } },
      createConversation: { projectId },
      createCalendarEvent: {
        calendarId,
        title: "x",
        start: "2030-01-02T10:00",
        end: "2030-01-02T11:00",
      },
      pinHomeWidget: { toolCallId: rows.call.id },
      pinHomePage: { artifactId },
      restoreMemoryVersion: { path: "owner-only.md", versionId },
      uploadAttachment: { fileName: "a.txt", contentBase64: "aGk=", conversationId },
      // a list that is not the caller's cannot be offered, whoever it goes to
      offerShare: {
        recipientId: third.userId,
        space: "tasks",
        kind: "list",
        resourceId: sharedList.id,
      },
    },
    answers: {
      readPageStorage: [404],
      getModuleMessages: [200],
      renderModuleView: [200, 400, 404],
      getModuleCalls: [200],
      getModuleSettings: [200],
      saveModuleSettings: [200],
      setAiRole: [400, 404, 422],
      // a switch of the caller alone over a package everybody has
      switchMyModule: [200],
    },
  };
}
