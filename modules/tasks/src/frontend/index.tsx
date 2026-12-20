import { FocusBadge } from "./FocusBadge.tsx";
import { FocusMini } from "./FocusMini.tsx";
import { FocusScreen } from "./FocusScreen.tsx";
import { HomeFocus } from "./HomeFocus.tsx";
import { HomeFocusMetric } from "./HomeFocusMetric.tsx";
import { HomeGoals } from "./HomeGoals.tsx";
import { TasksRoute } from "./TasksRoute.tsx";
import { TodayPlan } from "./TodayPlan.tsx";

export const components = {
  TasksScreen: TasksRoute,
  FocusScreen,
  TodayPlan,
  FocusBadge,
  FocusMini,
  HomeGoals,
  HomeFocus,
  HomeFocusMetric,
};
