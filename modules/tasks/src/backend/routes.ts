import {
  describeRule,
  type HttpRequest,
  type HttpRoute,
  invalidRequest,
  NOT_FOUND,
  todayIn,
} from "@mosaic/sdk";
import type { ChecklistStore } from "./checklist-store.ts";
import type { Reminding } from "./reminding.ts";
import { CreateInput, Id, ListQuery, PatchBody } from "./schemas.ts";
import type { SourceLink } from "./source-link.ts";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

const idOf = (query: Record<string, string>) => Id.safeParse(query["id"]);

/** What the screen gets: the rule also spelled out in the owner's language */
const shown = (task: TaskRow, request: HttpRequest) => ({
  ...task,
  repeatText: task.repeat === null ? null : describeRule(task.repeat, request.locale),
});

// ids travel in the query because the module router matches exact paths
export function taskRoutes(
  store: TasksStore,
  checklist: ChecklistStore,
  reminding: Reminding,
  sourceLink: SourceLink,
): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/tasks",
      handler: async (request) => {
        const query = ListQuery.safeParse(request.query);
        if (!query.success) return invalidRequest(query.error);
        // the browser may know the owner's day better than the profile does, e.g. on a trip
        const today = query.data.today ?? todayIn(request.timeZone);
        const [tasks, counts, lists] = await Promise.all([
          store.list(request.userId, {
            view: query.data.view,
            today,
            listId: query.data.list,
            query: query.data.q,
            limit: 200,
          }),
          store.counts(request.userId, today),
          store.lists(request.userId),
        ]);
        return {
          status: 200,
          body: { tasks: tasks.map((task) => shown(task, request)), counts, lists },
        };
      },
    },
    {
      method: "GET",
      path: "/task",
      handler: async (request) => {
        const id = idOf(request.query);
        if (!id.success) return invalidRequest(id.error);
        const task = await store.get(request.userId, id.data);
        if (!task) return NOT_FOUND;
        const [items, reminders, source] = await Promise.all([
          checklist.items(request.userId, task.id),
          reminding.list(request.userId, task.id),
          sourceLink(task.source),
        ]);
        return { status: 200, body: { ...shown(task, request), items, reminders, source } };
      },
    },
    {
      method: "POST",
      path: "/tasks",
      records: "tasks.create",
      handler: async (request) => {
        const body = CreateInput.safeParse(request.body);
        if (!body.success) return invalidRequest(body.error);
        const listId = body.data.list
          ? await store.listIdByName(request.userId, body.data.list)
          : null;
        const dueOn = body.data.dueOn ?? (body.data.repeat ? todayIn(request.timeZone) : null);
        const task = await store.create(request.userId, { ...body.data, dueOn, listId });
        return { status: 201, body: shown(task, request) };
      },
    },
    {
      method: "PATCH",
      path: "/task",
      handler: async (request) => {
        const id = idOf(request.query);
        const body = PatchBody.safeParse(request.body);
        if (!id.success) return invalidRequest(id.error);
        if (!body.success) return invalidRequest(body.error);
        const { done, dueOn, listId, repeat, ...rest } = body.data;
        if (listId && !(await store.listExists(request.userId, listId))) return NOT_FOUND;
        let task: TaskRow | null = await store.get(request.userId, id.data);
        if (!task) return NOT_FOUND;
        if (dueOn !== undefined) task = await store.reschedule(request.userId, id.data, dueOn);
        const changes = {
          ...rest,
          ...(listId !== undefined && { listId }),
          ...(repeat !== undefined && {
            repeat: { rule: repeat, today: todayIn(request.timeZone) },
          }),
        };
        if (task && Object.keys(changes).length > 0)
          task = await store.update(request.userId, id.data, changes);
        if (task && done !== undefined)
          task = await store.setDone(request.userId, id.data, done, todayIn(request.timeZone));
        return task ? { status: 200, body: shown(task, request) } : NOT_FOUND;
      },
    },
    {
      method: "DELETE",
      path: "/task",
      handler: async (request) => {
        const id = idOf(request.query);
        if (!id.success) return invalidRequest(id.error);
        return (await store.remove(request.userId, id.data))
          ? { status: 200, body: { deleted: true } }
          : NOT_FOUND;
      },
    },
  ];
}
