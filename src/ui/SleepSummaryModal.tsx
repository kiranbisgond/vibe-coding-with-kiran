import {
  Moon,
  Sun,
  Star,
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  Users,
  Zap,
  MessageSquare,
  AlertTriangle,
} from 'lucide-react';
import type { DailySummaryReport } from '../types/game';

interface SleepSummaryModalProps {
  report: DailySummaryReport;
  shopName: string;
  balance: number;
  onWakeUp: () => void;
}

export function SleepSummaryModal({
  report,
  shopName,
  balance,
  onWakeUp,
}: SleepSummaryModalProps) {
  const isProfit = report.netProfit >= 0;
  const savedPower = report.utilityBill <= 25;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/92 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-950/90 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                End of Day {report.completedDay} · Good Night
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                {shopName} — Daily Business Report
              </h2>
            </div>
          </div>

          <div className="text-right tabular-nums">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              New Balance
            </div>
            <div className="font-mono-num text-lg font-bold text-emerald-400">
              ₹{balance.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Top Metric Summary */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-slate-950/75 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Net Daily Profit</span>
                {isProfit ? (
                  <TrendingUp className="h-4 w-4 text-emerald-400" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-rose-400" />
                )}
              </div>
              <div
                className={`mt-1.5 font-mono-num text-2xl font-bold ${
                  isProfit ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isProfit ? '+' : '-'}₹{Math.abs(report.netProfit).toLocaleString('en-IN')}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {report.customersServed} shoppers · {report.itemsSold} items sold
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/75 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Customer Rating</span>
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              </div>
              <div className="mt-1.5 font-mono-num text-2xl font-bold text-amber-300">
                {report.reputation.toFixed(1)} <span className="text-sm text-slate-400">/ 5.0</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Price {report.priceScore}% · Stock {report.availabilityScore}%
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/75 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Electricity Bill</span>
                <Zap className="h-4 w-4 text-sky-300" />
              </div>
              <div className="mt-1.5 font-mono-num text-2xl font-bold text-sky-300">
                ₹{report.utilityBill}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {savedPower
                  ? 'Store lights switched off — ₹25 saved!'
                  : 'Tip: Dim store lights before sleep to pay ₹25'}
              </div>
            </div>
          </div>

          {/* Financial Ledger + Rating Breakdown */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Ledger */}
            <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
                <ShoppingBag className="h-3.5 w-3.5 text-emerald-400" />
                <span>Day {report.completedDay} Ledger</span>
              </div>
              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex items-center justify-between text-slate-200">
                  <span>Customer Sales Revenue</span>
                  <span className="font-mono-num font-semibold text-emerald-400">
                    +₹{report.salesRevenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Supplier Stock Orders</span>
                  <span className="font-mono-num text-rose-300">
                    -₹{report.stockExpenses.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-sky-300" />
                    <span>Staff Daily Wages</span>
                  </span>
                  <span className="font-mono-num text-amber-300">
                    -₹{report.staffWagesPaid.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Store & House Electricity</span>
                  <span className="font-mono-num text-amber-300">-₹{report.utilityBill}</span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-sm font-bold text-white">
                  <span>Net Result</span>
                  <span
                    className={`font-mono-num ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}
                  >
                    {isProfit ? '+' : '-'}₹{Math.abs(report.netProfit).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            {/* Rating Breakdown */}
            <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
                <Star className="h-3.5 w-3.5 text-amber-400" />
                <span>Shopper Satisfaction</span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-slate-300">Price Fairness</span>
                    <span className="font-mono-num font-semibold text-white">
                      {report.priceScore}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        report.priceScore >= 75
                          ? 'bg-emerald-500'
                          : report.priceScore >= 50
                            ? 'bg-amber-400'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${report.priceScore}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-slate-300">Product Availability</span>
                    <span className="font-mono-num font-semibold text-white">
                      {report.availabilityScore}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        report.availabilityScore >= 75
                          ? 'bg-sky-400'
                          : report.availabilityScore >= 50
                            ? 'bg-amber-400'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${report.availabilityScore}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5 text-[11px] text-slate-400">
                  <div>
                    Out-of-stock misses:{' '}
                    <strong className="text-slate-200">{report.outOfStockEvents}</strong>
                  </div>
                  <div>
                    Overpriced walkouts:{' '}
                    <strong className="text-slate-200">{report.overpricedEvents}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Unpaid Staff Warning */}
          {report.unpaidDismissedStaff.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-950/40 px-4 py-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <div className="font-bold text-amber-300">Unpaid Staff Left Overnight</div>
                <div className="mt-0.5">
                  Could not pay ₹100/day wages for {report.unpaidDismissedStaff.join(' & ')}. Re-hire
                  them anytime from the Store Management PC once balance recovers.
                </div>
              </div>
            </div>
          )}

          {/* Customer Reviews */}
          {report.recentReviews.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
                <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
                <span>Latest Customer Reviews</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {report.recentReviews.slice(0, 4).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-lg border border-white/8 bg-slate-900/90 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{rev.customerName}</span>
                      <span className="font-mono-num text-amber-300">
                        {'★'.repeat(rev.stars)}
                        {'☆'.repeat(Math.max(0, 5 - rev.stars))}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-300">{rev.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Wake Up CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950/90 px-6 py-4">
          <div className="text-xs text-slate-400">
            You will wake up refreshed in your cottage beside the store at{' '}
            <strong className="text-slate-200">08:00 AM</strong>. Grab an Espresso before opening!
          </div>
          <button
            type="button"
            onClick={onWakeUp}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
          >
            <Sun className="h-4 w-4" />
            <span>Wake Up · Start Day {report.nextDay} (08:00 AM)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
