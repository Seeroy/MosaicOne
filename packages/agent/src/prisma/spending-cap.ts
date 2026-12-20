import type { UsageRecord, UsageSink } from "@mosaic/ai";
import { budgetCostOf } from "../spending-queries.ts";

/** What all calls of one run cost together, whatever role made them, and the stop when that passes a cap */
export class SpendingCap {
  private spent = 0;
  constructor(
    private readonly capRub: number | null,
    private readonly onCap: () => void,
  ) {}

  wrap(inner: UsageSink): UsageSink {
    return {
      record: async (entry: UsageRecord): Promise<void> => {
        await inner.record(entry);
        this.spent += budgetCostOf(entry);
        if (this.capRub !== null && this.spent >= this.capRub) this.onCap();
      },
    };
  }
}
