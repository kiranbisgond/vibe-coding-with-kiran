export const CASH_DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5, 1] as const;

export interface ChangeValidationResult {
  ok: boolean;
  expectedChange: number;
  diff: number;
  message: string;
}

/**
 * Generates a realistic Indian Rupee cash bill/note tender from a customer
 * that is always >= total, frequently requiring genuine change calculation.
 */
export function generateCashTender(total: number): number {
  const safeTotal = Math.max(1, Math.round(total));
  const candidates: number[] = [];

  // Next multiple of 50, 100, 200, 500
  const next50 = Math.ceil(safeTotal / 50) * 50;
  const next100 = Math.ceil(safeTotal / 100) * 100;
  const next200 = Math.ceil(safeTotal / 200) * 200;
  const next500 = Math.ceil(safeTotal / 500) * 500;

  if (next50 > safeTotal) candidates.push(next50);
  if (next100 > safeTotal && !candidates.includes(next100)) candidates.push(next100);
  if (next200 > safeTotal && next200 - safeTotal <= 250 && !candidates.includes(next200)) {
    candidates.push(next200);
  }
  if (next500 > safeTotal && next500 - safeTotal <= 400 && !candidates.includes(next500)) {
    candidates.push(next500);
  }

  // ~18% chance customer hands exact cash or next ₹10 note
  if (candidates.length === 0 || Math.random() < 0.18) {
    const next10 = Math.ceil(safeTotal / 10) * 10;
    return Math.random() < 0.5 ? safeTotal : Math.max(safeTotal, next10);
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function validateCashChange(
  total: number,
  cashTendered: number,
  changeGiven: number,
): ChangeValidationResult {
  const expectedChange = Math.max(0, Math.round(cashTendered - total));
  const roundedGiven = Math.round(changeGiven);
  const diff = roundedGiven - expectedChange;

  if (diff === 0) {
    return {
      ok: true,
      expectedChange,
      diff: 0,
      message: expectedChange === 0 ? 'Exact cash received!' : `Exact change ₹${expectedChange} ready.`,
    };
  }

  if (diff < 0) {
    return {
      ok: false,
      expectedChange,
      diff,
      message: `Short by ₹${Math.abs(diff)} — add ₹${Math.abs(diff)} more change.`,
    };
  }

  return {
    ok: false,
    expectedChange,
    diff,
    message: `Overpaid by ₹${diff} — reduce change by ₹${diff}.`,
  };
}
