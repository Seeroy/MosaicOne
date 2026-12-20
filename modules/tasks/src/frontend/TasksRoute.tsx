import type { ScreenProps } from "@mosaic/sdk/frontend";
import { SharedScreen } from "./SharedScreen.tsx";
import { tabOf } from "./tabs.ts";
import { TasksScreen } from "./TasksScreen.tsx";

/** One address of the manifest for every tab: the shared lists are a screen of their own beside the rest */
export function TasksRoute({ path = "/", params }: Partial<ScreenProps>) {
  if (tabOf(path) === "shared") return <SharedScreen id={params?.["id"]} />;
  return <TasksScreen path={path} {...(params !== undefined && { params })} />;
}
