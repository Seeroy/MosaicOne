import { type CounterProvider, defineBackend, todayIn } from "@mosaic/sdk";
import { z } from "zod";
import { taskAsks, taskExpectations } from "./asks.ts";
import { briefOf } from "./brief.ts";
import { dueLayer, planLayer } from "./calendar.ts";
import { carryOver } from "./carry-over.ts";
import { checklistTools } from "./checklist-tools.ts";
import { checklistRoutes } from "./checklist-routes.ts";
import { tasksExport } from "./export.ts";
import {
  focusAutomations,
  focusCommand,
  focusLayer,
  focusRoutes,
  focusTools,
} from "./focus-api.ts";
import { createFocus } from "./focus-service.ts";
import { goalRoutes, goalTools, goalView } from "./goal-api.ts";
import { linkableTasks } from "./linkable.ts";
import { createGoals } from "./goals-service.ts";
import { dayPlanEntity, planViews, weekPlanEntity } from "./plan-entities.ts";
import { planRoutes } from "./plan-routes.ts";
import { createPlanService } from "./plan-service.ts";
import { planTools } from "./plan-tools.ts";
import { reminderRoutes, reminderTools } from "./reminder-api.ts";
import { createReminding, remindingStore } from "./reminding.ts";
import { followSharedChanges } from "./shared-changes.ts";
import { createSharedEditing } from "./shared-edit.ts";
import { sharedEditRoutes } from "./shared-edit-routes.ts";
import { sharedEditTools } from "./shared-edit-tools.ts";
import { createSharedLists } from "./shared-lists.ts";
import { sharedRoutes } from "./shared-routes.ts";
import { sharedSearch } from "./shared-search.ts";
import { sharedTools } from "./shared-tools.ts";
import { sharedLists } from "./sharing.ts";
import { announcingStore, sourceAnnouncer } from "./source-events.ts";
import { sourceLinker } from "./source-link.ts";
import { sourceExports } from "./source-exports.ts";
import { sourcedStore } from "./sourced-store.ts";
import { summary } from "./present.ts";
import { taskRoutes } from "./routes.ts";
import { Day } from "./schemas.ts";
import { createChecklistStore } from "./checklist-store.ts";
import type { TasksDb } from "./tasks-db.ts";
import { createTasksStore } from "./tasks-store.ts";
import { taskTools } from "./tools.ts";
import { taskViews } from "./views.ts";

const TodayArgs = z.object({ date: Day.optional() });

export default defineBackend({
  activate(ctx) {
    const db = ctx.db<TasksDb>();
    const reminding = createReminding(ctx);
    const announce = sourceAnnouncer(ctx);
    const unannounced = remindingStore(createTasksStore(db), reminding);
    const store = announcingStore(unannounced, announce);
    const checklist = createChecklistStore(db);

    const goals = createGoals(ctx, db, store);
    const plan = createPlanService({
      ctx,
      db,
      store,
      announce,
      goals: async (userId, date, timeZone) =>
        (await goals.of(userId, date, timeZone)).map(({ task, pinned }) => ({
          id: task.id,
          pinned,
        })),
    });

    const focus = createFocus(ctx, db, store);
    const shared = createSharedLists(ctx.shares);
    const sharedEditing = createSharedEditing(ctx.shares);
    followSharedChanges(ctx, reminding);

    ctx.tools.register([
      ...taskTools(store, checklist),
      ...checklistTools(store, checklist),
      ...planTools(db, plan),
      ...goalTools(goals),
      ...focusTools(focus, store),
      ...reminderTools(ctx, store, reminding),
      ...sharedTools(shared),
      ...sharedEditTools(shared, sharedEditing),
    ]);
    ctx.links.register(linkableTasks(store));
    ctx.shares.register(sharedLists(db));
    ctx.search.register(sharedSearch(shared));
    ctx.entities.register(dayPlanEntity(plan));
    ctx.entities.register(weekPlanEntity());
    ctx.views.register([...taskViews(store, checklist), ...planViews(), goalView(goals)]);
    ctx.automations.register(carryOver(ctx, plan));
    for (const automation of focusAutomations(focus)) ctx.automations.register(automation);
    ctx.commands.register(focusCommand(store));
    ctx.calendar.registerLayer(focusLayer(focus));
    ctx.brief.register(briefOf({ ctx, store, goals, plan, focus }));
    ctx.asks.register(taskAsks);
    ctx.asks.expect(taskExpectations(store));
    const overdue: CounterProvider = ({ userId, date }) => store.overdue(userId, date);
    ctx.counter.register(overdue);
    // the same number again beside "Today", where the overdue ones are
    ctx.counter.register(overdue, { section: "today" });
    ctx.calendar.registerLayer(dueLayer(store));
    ctx.calendar.registerLayer(planLayer(store, db));
    ctx.export.register(tasksExport(store));
    ctx.http.routes([
      ...taskRoutes(store, checklist, reminding, sourceLinker(ctx)),
      ...reminderRoutes(store, reminding),
      ...checklistRoutes(checklist),
      ...planRoutes(store, plan),
      ...goalRoutes(goals),
      ...focusRoutes(focus),
      ...sharedRoutes(shared),
      ...sharedEditRoutes(sharedEditing),
    ]);
    ctx.exports.register({
      ...sourceExports({
        store: unannounced,
        sourced: sourcedStore(db),
        note: (userId, action, details) => ctx.audit.note(userId, action, details),
      }),
      getToday: async (args, { userId, timeZone }) => {
        const asked = TodayArgs.parse(args ?? {});
        const date = asked.date ?? todayIn(timeZone);
        const tasks = await store.list(userId, { view: "today", today: date, limit: 100 });
        return { date, tasks: tasks.map(summary) };
      },
    });
  },
});
