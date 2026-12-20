import { addDays } from "@mosaic/sdk/frontend";
import { BUCKETS, bucketOf } from "../due-buckets.ts";
import type { Strings } from "./strings.ts";
import type { Tab } from "./tabs.ts";
import type { Task } from "./tasks-api.ts";

export interface Group {
  id: string;
  title: string | null;
  tasks: readonly Task[];
}

/** "All" reads by due day; today and the done ones are one flat list in the order the module gives */
export function groupsOf(tab: Tab, tasks: readonly Task[], today: string, t: Strings): Group[] {
  const weekEnd = addDays(today, 7);
  const bucket = (task: Task) => bucketOf(task.dueOn, today, weekEnd);
  // today shows what has slipped apart from what is due now
  const groups: Group[] =
    tab === "today"
      ? (["overdue", "today"] as const).map((id) => ({
          id,
          title: t[`bucket.${id}`],
          tasks: tasks.filter((task) => (bucket(task) === "overdue") === (id === "overdue")),
        }))
      : tab === "open"
        ? BUCKETS.map((id) => ({
            id,
            title: t[`bucket.${id}`],
            tasks: tasks.filter((task) => bucket(task) === id),
          }))
        : [{ id: tab, title: null, tasks }];
  return groups.filter((group) => group.tasks.length > 0);
}
