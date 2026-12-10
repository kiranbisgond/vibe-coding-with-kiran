import { useState } from 'react';
import {
  Banknote,
  CreditCard,
  X,
  RotateCcw,
  CheckCircle2,
  Receipt,
  Undo2,
} from 'lucide-react';
import { CASH_DENOMINATIONS, validateCashChange } from '../checkout/PaymentSystem';
import type { ActiveCheckoutHUD } from '../types/game';

interface CheckoutUIProps {
  checkout: ActiveCheckoutHUD;
  onCompletePayment: () => void;
  onInvalidChange: () => void;
  onClose: () => void;
}

export function CheckoutUI({
  checkout,
  onCompletePayment,
  onInvalidChange,
  onClose,
}: CheckoutUIProps) {
  const [changeHistory, setChangeHistory] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const changeGiven = changeHistory.reduce((sum, v) => sum + v, 0);
  const validation = validateCashChange(
    checkout.scannedTotal,
    checkout.cashTendered,
    changeGiven,
  );

  const handleAddDenomination = (value: number) => {
    setErrorMsg(null);
    setChangeHistory((prev) => [...prev, value]);
  };

  const handleUndo = () => {
    setErrorMsg(null);
    setChangeHistory((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorMsg(null);
    setChangeHistory([]);
  };

  const handleConfirmCash = () => {
    if (!validation.ok) {
      setErrorMsg(validation.message);
      onInvalidChange();
      return;
    }
    onCompletePayment();
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600/20 text-emerald-400">
              {checkout.paymentMethod === 'cash' ? (
                <Banknote className="h-5 w-5" />
              ) : (
                <CreditCard className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                POS Payment Terminal · Lane 01
              </h2>
              <p className="text-xs text-slate-400">
                Customer: <span className="font-semibold text-slate-200">{checkout.customerName}</span>{' '}
                ·{' '}
                <span className="font-semibold text-amber-300">
                  {checkout.paymentMethod === 'cash' ? 'Cash Payment' : 'Contactless Card'}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
            aria-label="Close payment terminal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body Grid */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-5">
          {/* Left: Itemized Receipt */}
          <div className="flex flex-col rounded-xl border border-white/10 bg-slate-950 p-4 md:col-span-2">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-xs font-semibold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-emerald-400" />
                Scanned Receipt
              </span>
              <span className="font-mono-num text-slate-400">
                {checkout.scannedCount} {checkout.scannedCount === 1 ? 'item' : 'items'}
              </span>
            </div>

            <ul className="mt-2.5 max-h-56 flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
              {checkout.scannedLines.map((line, i) => (
                <li
                  key={`${line.productId}-${i}`}
                  className="flex items-center justify-between gap-2 border-b border-white/5 pb-1.5"
                >
                  <span className="text-slate-200">{line.name}</span>
                  <span className="font-mono-num font-semibold text-sky-300">₹{line.price}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-3">
              <span className="text-xs font-bold tracking-wide text-slate-400">TOTAL DUE</span>
              <span className="font-mono-num text-2xl font-extrabold text-emerald-400">
                ₹{checkout.scannedTotal}
              </span>
            </div>
          </div>

          {/* Right: Interactive Payment Mode */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-slate-800/60 p-4 md:col-span-3">
            {checkout.paymentMethod === 'card' ? (
              <div className="flex flex-1 flex-col justify-between gap-5">
                <div>
                  <div className="text-xs font-semibold tracking-wide text-sky-300">
                    CONTACTLESS CARD READER
                  </div>
                  <div className="mt-3 rounded-xl border border-sky-400/30 bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 p-5 shadow-inner">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold tracking-widest text-sky-300">
                        FRESH PAY · TAP
                      </span>
                      <CreditCard className="h-6 w-6 text-sky-300" />
                    </div>
                    <div className="mt-5 font-mono-num text-sm tracking-widest text-slate-300">
                      •••• •••• •••• 4829
                    </div>
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <div className="text-[10px] text-slate-400">CARDHOLDER</div>
                        <div className="text-sm font-semibold text-white">
                          {checkout.customerName.toUpperCase()}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400">AMOUNT</div>
                        <div className="font-mono-num text-xl font-extrabold text-emerald-400">
                          ₹{checkout.scannedTotal}
                        </div>
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-300">
                    Customer tapped their debit card on the reader. Verify the receipt total above
                    and approve the transaction to complete checkout.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onCompletePayment}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99] cursor-pointer"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Approve Card Payment (₹{checkout.scannedTotal})</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-between gap-4">
                {/* Cash Summary Row */}
                <div>
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-2">
                      <div className="text-[11px] text-slate-400">Total Due</div>
                      <div className="font-mono-num text-lg font-bold text-white">
                        ₹{checkout.scannedTotal}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-2">
                      <div className="text-[11px] text-slate-400">Cash Given</div>
                      <div className="font-mono-num text-lg font-bold text-sky-300">
                        ₹{checkout.cashTendered}
                      </div>
                    </div>
                    <div className="rounded-lg border border-amber-400/35 bg-amber-950/40 px-2.5 py-2">
                      <div className="text-[11px] text-amber-200">Change Due</div>
                      <div className="font-mono-num text-lg font-bold text-amber-300">
                        ₹{validation.expectedChange}
                      </div>
                    </div>
                  </div>

                  {/* Selected Change Status Strip */}
                  <div className="mt-3 flex items-center justify-between rounded-lg border border-white/10 bg-slate-950 px-3.5 py-2.5">
                    <div>
                      <div className="text-[11px] text-slate-400">Your Cash Drawer Change</div>
                      <div
                        className={`text-xs font-semibold ${
                          validation.ok
                            ? 'text-emerald-400'
                            : errorMsg
                              ? 'text-rose-400'
                              : 'text-slate-300'
                        }`}
                      >
                        {errorMsg ?? validation.message}
                      </div>
                    </div>
                    <div
                      className={`font-mono-num text-xl font-extrabold ${
                        validation.ok ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      ₹{changeGiven}
                    </div>
                  </div>

                  {/* Indian Rupee Bills & Coins Keypad */}
                  <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                      <span>TAP NOTES & COINS TO GIVE CHANGE</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleUndo}
                          disabled={changeHistory.length === 0}
                          className="flex items-center gap-1 rounded border border-white/12 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                          <Undo2 className="h-3 w-3" />
                          Undo
                        </button>
                        <button
                          type="button"
                          onClick={handleClear}
                          disabled={changeHistory.length === 0}
                          className="flex items-center gap-1 rounded border border-white/12 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {CASH_DENOMINATIONS.map((denom) => {
                        const isCoin = denom <= 10;
                        return (
                          <button
                            key={denom}
                            type="button"
                            onClick={() => handleAddDenomination(denom)}
                            className={`flex h-11 items-center justify-center rounded-lg border font-mono-num text-sm font-bold transition-colors active:scale-95 cursor-pointer ${
                              isCoin
                                ? 'border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                                : 'border-emerald-400/35 bg-emerald-600/20 text-emerald-200 hover:bg-emerald-600/35'
                            }`}
                          >
                            +₹{denom}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmCash}
                  className={`flex h-12 w-full items-center justify-center gap-2 rounded-lg px-5 text-sm font-bold text-white transition-colors active:scale-[0.99] cursor-pointer ${
                    validation.ok
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-slate-700 hover:bg-slate-600'
                  }`}
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>
                    {validation.expectedChange === 0
                      ? `Complete Exact Cash Payment (₹${checkout.scannedTotal})`
                      : `Give ₹${changeGiven} Change & Complete`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
