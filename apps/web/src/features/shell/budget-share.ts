export interface Budget {
  today: { rub: number };
  period: { rub: number };
  dailyLimitRub: number | null;
  periodLimitRub: number | null;
}

export interface BudgetShare {
  /** which limit is the closest to its end */
  limit: "day" | "period";
  share: number;
}

/** null without limits */
export function budgetShare(budget: Budget): BudgetShare | null {
  const found: BudgetShare[] = [];
  if (budget.dailyLimitRub)
    found.push({ limit: "day", share: budget.today.rub / budget.dailyLimitRub });
  if (budget.periodLimitRub)
    found.push({ limit: "period", share: budget.period.rub / budget.periodLimitRub });
  return found.toSorted((a, b) => b.share - a.share)[0] ?? null;
}
