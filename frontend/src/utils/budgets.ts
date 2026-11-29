type B = { id: string; category_id?: string | null; start: string; end: string; target: number; value: number; saved: number };

/**
 * One honest picture of a set of budgets, counting every expense once.
 * The overall ("All expenses") budget, when there is one, IS the total: it already
 * includes every category's spending, so category budgets are limits inside it and are
 * never added on top. Without one, the category budgets are added up (each expense
 * belongs to one category, so nothing is counted twice).
 */
export function budgetPicture<T extends B>(budgets: T[]) {
  const overall = budgets.find(b => !b.category_id);
  const categories = budgets.filter(b => b.category_id);
  const catSpent = categories.reduce((s, b) => s + Number(b.value), 0);
  const catLimits = categories.reduce((s, b) => s + Number(b.target), 0);
  if (overall) {
    return {
      overall, categories,
      total: Number(overall.target), spent: Number(overall.value), saved: Number(overall.saved),
      // Spending in categories that have no budget of their own.
      otherSpent: Math.max(0, Number(overall.value) - catSpent),
      // Category limits that add up to more than the overall limit.
      overCommitted: catLimits > Number(overall.target) ? catLimits - Number(overall.target) : 0,
    };
  }
  return {
    overall: undefined, categories,
    total: catLimits, spent: catSpent, saved: categories.reduce((s, b) => s + Number(b.saved), 0),
    otherSpent: 0, overCommitted: 0,
  };
}

/** Savings from finished budgets, counting each period once (an overall budget covers its categories). */
export function finishedSavings<T extends B>(finished: T[]) {
  const overalls = finished.filter(b => !b.category_id);
  const covered = (b: T) => overalls.some(o => o.start <= b.end && o.end >= b.start);
  return overalls.reduce((s, b) => s + Number(b.saved), 0)
    + finished.filter(b => b.category_id && !covered(b)).reduce((s, b) => s + Number(b.saved), 0);
}
