import type { Plugin, Rule, UserConfig } from "@commitlint/types";

// git trailers are case-insensitive, built-in trailer-exists is not
const FORBIDDEN_ATTRIBUTION = [/^co-authored-by:/im, /generated with \[?claude code/i];

const noAssistantAttribution: Rule = (parsed) => {
  const hit = FORBIDDEN_ATTRIBUTION.some((pattern) => pattern.test(parsed.raw ?? ""));
  return [
    !hit,
    "authorship stays with the human committer: remove co-author and generated-with lines",
  ];
};

const localRules: Plugin = { rules: { "no-assistant-attribution": noAssistantAttribution } };

const config: UserConfig = {
  extends: ["@commitlint/config-conventional"],
  plugins: [localRules],
  rules: {
    // ref instead of refactor, security for hardening
    "type-enum": [2, "always", ["feat", "fix", "ref", "perf", "docs", "chore", "test", "security"]],
    "header-max-length": [2, "always", 100],
    "subject-case": [2, "always", "lower-case"],
    "no-assistant-attribution": [2, "always"],
  },
};

export default config;
