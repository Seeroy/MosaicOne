import type { Prices } from "../cost.ts";
import { isChinaHoliday } from "./china-holidays.ts";

// from the official price page, USD per 1M tokens at peak, half that off peak

export interface DeepSeekModel {
  id: string;
  version: string;
  vision: boolean;
  contextTokens: number;
  maxOutputTokens: number;
  concurrency: number;
  peak: { cacheHit: number; cacheMiss: number; output: number };
}

const DEEPSEEK_MODELS: readonly DeepSeekModel[] = [
  {
    id: "deepseek-flash",
    version: "DeepSeek-V4.1-Flash",
    vision: true,
    contextTokens: 1_000_000,
    maxOutputTokens: 384_000,
    concurrency: 2500,
    peak: { cacheHit: 0.006, cacheMiss: 0.3, output: 1.2 },
  },
  {
    id: "deepseek-v4-pro",
    version: "DeepSeek-V4-Pro-0813",
    vision: false,
    contextTokens: 1_000_000,
    maxOutputTokens: 384_000,
    concurrency: 500,
    peak: { cacheHit: 0.044, cacheMiss: 1.32, output: 3.96 },
  },
];

const OFF_PEAK_FACTOR = 0.5;

export const findDeepSeekModel = (id: string): DeepSeekModel | undefined =>
  DEEPSEEK_MODELS.find((model) => model.id === id.toLowerCase());

/** Peak: 01:00-04:00 and 06:00-10:00 UTC on weekdays, except Chinese public holidays */
function isDeepSeekPeak(date: Date): boolean {
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  const hour = date.getUTCHours();
  const inWindow = (hour >= 1 && hour < 4) || (hour >= 6 && hour < 10);
  return inWindow && !isChinaHoliday(date);
}

export function deepSeekPrices(model: DeepSeekModel, at: Date): Prices & { peak: boolean } {
  const peak = isDeepSeekPeak(at);
  const factor = peak ? 1 : OFF_PEAK_FACTOR;
  return {
    inputPerM: model.peak.cacheMiss * factor,
    cachedPerM: model.peak.cacheHit * factor,
    outputPerM: model.peak.output * factor,
    peak,
  };
}
