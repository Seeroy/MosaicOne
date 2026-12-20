import type Anthropic from "@anthropic-ai/sdk";
import type { ThinkingLevel } from "@mosaic/sdk";
import type { ModelInfo } from "./models.ts";

type Effort = Extract<ThinkingLevel, "low" | "medium" | "high">;

export interface ThinkingParams {
  thinking?: Anthropic.ThinkingConfigParam;
  output_config?: { effort: Effort };
}

// for models that take a token budget in place of an effort
const BUDGETS = { on: 8192, low: 2048, medium: 8192, high: 16_384 } as const;
const MIN_BUDGET = 1024;

const adaptive: Anthropic.ThinkingConfigParam = { type: "adaptive" };

function budgeted(level: Effort | "on", maxTokens: number): ThinkingParams {
  const budget = Math.min(BUDGETS[level], maxTokens - MIN_BUDGET);
  return budget < MIN_BUDGET ? {} : { thinking: { type: "enabled", budget_tokens: budget } };
}

// models differ in how thinking is switched off, and some cannot do it at all
function switchedOff(info: ModelInfo | null): ThinkingParams {
  const types = info?.capabilities?.thinking?.types;
  if (!types || types.disabled) return { thinking: { type: "disabled" } };
  if (types.between_tools) return { thinking: { type: "between_tools" } };
  return info?.capabilities?.effort ? { output_config: { effort: "low" } } : {};
}

/** The thinking setting of the hub in the parameters of the model; null: nothing is sent, the model decides */
export function thinkingParams(
  level: ThinkingLevel | null,
  info: ModelInfo | null,
  maxTokens: number,
): ThinkingParams {
  const thinking = info?.capabilities?.thinking;
  if (level === null || thinking?.supported === false) return {};
  if (level === "off") return switchedOff(info);
  const types = thinking?.types;
  const effort =
    level !== "on" && (info?.capabilities?.effort ?? true)
      ? { output_config: { effort: level } }
      : {};
  if (!types || types.adaptive) return { thinking: adaptive, ...effort };
  if (types.enabled) return { ...budgeted(level, maxTokens), ...effort };
  return effort;
}
