// core read tools a widget may declare, named in `pages.tools`
const CORE_TOOLS = ["search", "calendar_list", "calendar_find_free", "jobs_list"] as const;

export const coreToolOf = (tool: string): (typeof CORE_TOOLS)[number] | null =>
  CORE_TOOLS.find((candidate) => candidate === tool) ?? null;
