import {
  type HttpRequest,
  type HttpResponse,
  type HttpRoute,
  invalidRequest,
  NOT_FOUND,
} from "@mosaic/sdk";
import { z } from "zod";
import { ChecklistFull, type ChecklistStore } from "./checklist-store.ts";
import { Id, ItemTitle, ItemTitles } from "./schemas.ts";

const TaskQuery = z.object({ task: Id });
const ItemQuery = z.object({ task: Id, id: Id });
const AddBody = z.object({ titles: ItemTitles });
const ChangeBody = z.object({ done: z.boolean().optional(), title: ItemTitle.optional() });
const OrderBody = z.object({ ids: z.array(Id).max(200) });

const full = { status: 409, body: { error: "checklist_full" } } as const;

export function checklistRoutes(checklist: ChecklistStore): HttpRoute[] {
  /** Every change answers with the checklist as it is now */
  const answer = async (request: HttpRequest, task: string): Promise<HttpResponse> => ({
    status: 200,
    body: { items: await checklist.items(request.userId, task) },
  });

  const onItem = (
    method: "PATCH" | "POST" | "DELETE",
    path: string,
    work: (userId: string, task: string, id: string, body: unknown) => Promise<boolean>,
  ): HttpRoute => ({
    method,
    path,
    handler: async (request) => {
      const query = ItemQuery.safeParse(request.query);
      if (!query.success) return invalidRequest(query.error);
      const done = await work(request.userId, query.data.task, query.data.id, request.body);
      return done ? answer(request, query.data.task) : NOT_FOUND;
    },
  });

  return [
    {
      method: "POST",
      path: "/items",
      handler: async (request) => {
        const query = TaskQuery.safeParse(request.query);
        const body = AddBody.safeParse(request.body);
        if (!query.success) return invalidRequest(query.error);
        if (!body.success) return invalidRequest(body.error);
        try {
          const added = await checklist.add(request.userId, query.data.task, body.data.titles);
          return added ? answer(request, query.data.task) : NOT_FOUND;
        } catch (error: unknown) {
          if (error instanceof ChecklistFull) return full;
          throw error;
        }
      },
    },
    {
      method: "PUT",
      path: "/items/order",
      handler: async (request) => {
        const query = TaskQuery.safeParse(request.query);
        const body = OrderBody.safeParse(request.body);
        if (!query.success) return invalidRequest(query.error);
        if (!body.success) return invalidRequest(body.error);
        const done = await checklist.reorder(request.userId, query.data.task, body.data.ids);
        return done ? answer(request, query.data.task) : NOT_FOUND;
      },
    },
    {
      method: "PATCH",
      path: "/item",
      handler: async (request) => {
        const query = ItemQuery.safeParse(request.query);
        const body = ChangeBody.safeParse(request.body);
        if (!query.success) return invalidRequest(query.error);
        if (!body.success) return invalidRequest(body.error);
        const { task, id } = query.data;
        const done = await checklist.change(request.userId, task, id, body.data);
        return done ? answer(request, task) : NOT_FOUND;
      },
    },
    onItem("DELETE", "/item", (userId, task, id) => checklist.remove(userId, task, id)),
    onItem(
      "POST",
      "/item/promote",
      async (userId, task, id) => (await checklist.promote(userId, task, id)) !== null,
    ),
    onItem("DELETE", "/item/promote", (userId, task, id) => checklist.demote(userId, task, id)),
  ];
}
