import { z } from "zod";
import { decodeBody, type HttpClient } from "./http.ts";
import type { WebCache } from "./ports.ts";

// RFC 9309: the longest matching rule wins, Allow beats Disallow on a tie, `*` and `$` are the only wildcards

export interface RobotsRule {
  allow: boolean;
  pattern: string;
}

const RulesSchema = z.object({
  rules: z.array(z.object({ allow: z.boolean(), pattern: z.string() })),
  /** the file could not be read: everything is refused for a short while */
  denyAll: z.boolean(),
});
type RobotsRules = z.output<typeof RulesSchema>;

const MAX_ROBOTS_BYTES = 500 * 1024;
const OK_TTL = 24 * 60 * 60;
const FAILURE_TTL = 10 * 60;

/** The rules of the group that names `agent`, else of `*`; no group means everything is allowed */
export function parseRobots(text: string, agent: string): RobotsRule[] {
  const groups: Array<{ agents: string[]; rules: RobotsRule[] }> = [];
  let current: { agents: string[]; rules: RobotsRule[] } | undefined;
  let collectingAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (field === "user-agent") {
      if (!collectingAgents || !current) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      collectingAgents = true;
      continue;
    }
    collectingAgents = false;
    if ((field === "allow" || field === "disallow") && current) {
      // an empty Disallow means "nothing is disallowed"; an empty Allow says nothing
      if (value !== "") current.rules.push({ allow: field === "allow", pattern: value });
    }
  }
  const name = agent.toLowerCase();
  const own = groups.filter((group) => group.agents.some((a) => a !== "*" && name.includes(a)));
  const chosen = own.length > 0 ? own : groups.filter((group) => group.agents.includes("*"));
  return chosen.flatMap((group) => group.rules);
}

function matches(pattern: string, path: string): number {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const source = body
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(path)
    ? body.replace(/\*/g, "").length
    : -1;
}

export function isAllowedBy(rules: RobotsRule[], pathAndQuery: string): boolean {
  let best: { length: number; allow: boolean } | undefined;
  for (const rule of rules) {
    const length = matches(rule.pattern, pathAndQuery);
    if (length < 0) continue;
    if (!best || length > best.length || (length === best.length && rule.allow)) {
      best = { length, allow: rule.allow };
    }
  }
  return best?.allow ?? true;
}

export interface RobotsChecker {
  allowed(url: URL, signal?: AbortSignal): Promise<boolean>;
}

/** robots.txt of each origin, cached a day; 4xx means "no rules", an unreadable file means "not now" */
export function createRobotsChecker(options: {
  http: HttpClient;
  cache: WebCache;
  agent: string;
}): RobotsChecker {
  async function load(origin: string, signal?: AbortSignal): Promise<RobotsRules> {
    const key = `web:robots:${origin}`;
    const cached = await options.cache.get(key);
    if (cached) {
      const parsed = RulesSchema.safeParse(JSON.parse(cached));
      if (parsed.success) return parsed.data;
    }
    let rules: RobotsRules;
    let ttl = OK_TTL;
    try {
      const response = await options.http.get(`${origin}/robots.txt`, {
        accept: "text/plain",
        maxBytes: MAX_ROBOTS_BYTES,
        truncate: true,
        signal,
      });
      if (response.status >= 200 && response.status < 300) {
        rules = {
          rules: parseRobots(decodeBody(response.body, response.contentType), options.agent),
          denyAll: false,
        };
      } else if (response.status >= 500) {
        rules = { rules: [], denyAll: true };
        ttl = FAILURE_TTL;
      } else {
        rules = { rules: [], denyAll: false };
      }
    } catch (error: unknown) {
      if (signal?.aborted) throw error;
      rules = { rules: [], denyAll: true };
      ttl = FAILURE_TTL;
    }
    await options.cache.set(key, JSON.stringify(rules), ttl);
    return rules;
  }

  return {
    async allowed(url, signal) {
      const rules = await load(url.origin, signal);
      if (rules.denyAll) return false;
      return isAllowedBy(rules.rules, `${url.pathname}${url.search}`);
    },
  };
}
