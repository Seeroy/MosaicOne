/** a violation fails the build of a monorepo module */
const RULES: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  {
    name: "hard-coded colour",
    pattern: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|\b(?:rgba?|hsla?|oklch)\(/,
  },
  { name: "direct network call, use useModuleApi", pattern: /\bfetch\s*\(|\bXMLHttpRequest\b/ },
];

export const MAX_FRONTEND_BYTES = 1024 * 1024;

export interface RuleViolation {
  file: string;
  line: number;
  rule: string;
}

export function checkFrontendSource(file: string, source: string): RuleViolation[] {
  const violations: RuleViolation[] = [];
  source.split("\n").forEach((text, index) => {
    for (const rule of RULES) {
      if (rule.pattern.test(text)) violations.push({ file, line: index + 1, rule: rule.name });
    }
  });
  return violations;
}
