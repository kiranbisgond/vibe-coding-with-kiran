import { useState } from 'react';
import {
  X,
  Monitor,
  ShoppingCart,
  Tag,
  Building2,
  Plus,
  Minus,
  Lock,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Layers,
  Sparkles,
  Users,
  UserCheck,
  UserMinus,
  Clock,
  Star,
  MessageSquare,
} from 'lucide-react';
import type {
  CustomerReview,
  ProductId,
  ProductInventorySummary,
  StaffMemberHUD,
  StaffRole,
  StoreUpgradeId,
  StoreUpgradeItem,
} from '../types/game';

interface SupplierUIProps {
  shopName: string;
  balance: number;
  day: number;
  timeString: string;
  storeLevel: number;
  levelName: string;
  xp: number;
  xpToNextLevel: number;
  secondFloorUnlocked: boolean;
  upgrades: StoreUpgradeItem[];
  staff: StaffMemberHUD[];
  dailyStaffCost: number;
  reputation: number;
  priceScore: number;
  availabilityScore: number;
  recentReviews: CustomerReview[];
  inventory: ProductInventorySummary[];
  onPlaceOrder: (cart: Partial<Record<ProductId, number>>) => {
    ok: boolean;
    message: string;
  };
  onSetSellingPrice: (productId: ProductId, nextPrice: number) => void;
  onSaveShopName: (name: string) => void;
  onPurchaseUpgrade: (upgradeId: StoreUpgradeId) => {
    ok: boolean;
    message: string;
  };
  onHireStaff: (role: StaffRole) => {
    ok: boolean;
    message: string;
  };
  onFireStaff: (role: StaffRole) => {
    ok: boolean;
    message: string;
  };
  onClose: () => void;
}

type TabMode = 'order' | 'pricing' | 'upgrades' | 'staff';

export function SupplierUI({
  shopName,
  balance,
  day,
  timeString,
  storeLevel,
  levelName,
  xp,
  xpToNextLevel,
  secondFloorUnlocked,
  upgrades,
  staff,
  dailyStaffCost,
  reputation,
  priceScore,
  availabilityScore,
  recentReviews,
  inventory,
  onPlaceOrder,
  onSetSellingPrice,
  onSaveShopName,
  onPurchaseUpgrade,
  onHireStaff,
  onFireStaff,
  onClose,
}: SupplierUIProps) {
  const [tab, setTab] = useState<TabMode>('order');
  const [cart, setCart] = useState<Partial<Record<ProductId, number>>>({});
  const [nameInput, setNameInput] = useState(shopName);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const updateCartQty = (id: ProductId, delta: number) => {
    setFeedback(null);
    setCart((prev) => {
      const next = Math.max(0, Math.min(10, (prev[id] ?? 0) + delta));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  let totalBoxes = 0;
  let totalUnits = 0;
  let totalCost = 0;
  for (const item of inventory) {
    const qty = cart[item.productId] ?? 0;
    if (qty > 0) {
      totalBoxes += qty;
      totalUnits += qty * item.unitsPerBox;
      totalCost += qty * item.boxPrice;
    }
  }

  const canAfford = totalCost <= balance;
  const xpPercent =
    xpToNextLevel > 0 ? Math.min(100, Math.round((xp / xpToNextLevel) * 100)) : 100;

  const handleCheckoutOrder = () => {
    const res = onPlaceOrder(cart);
    if (res.ok) {
      setCart({});
      setFeedback({ type: 'ok', text: res.message });
    } else {
      setFeedback({ type: 'err', text: res.message });
    }
  };

  const handleApplyShopName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFeedback({ type: 'err', text: 'Please enter a valid shop name.' });
      return;
    }
    onSaveShopName(trimmed);
    setNameInput(trimmed.slice(0, 22));
    setFeedback({
      type: 'ok',
      text: `Storefront sign, interior banner, and POS display updated to "${trimmed.slice(0, 22).toUpperCase()}".`,
    });
  };

  const handleBuyUpgrade = (id: StoreUpgradeId) => {
    const res = onPurchaseUpgrade(id);
    setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
  };

  const handleHire = (role: StaffRole) => {
    const res = onHireStaff(role);
    setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
  };

  const handleFire = (role: StaffRole) => {
    const res = onFireStaff(role);
    setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-950/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-600/20 text-sky-400">
              <Monitor className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {shopName} · Store Management PC
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                <span>
                  Balance:{' '}
                  <strong className="font-mono-num text-emerald-400">
                    ₹{balance.toLocaleString('en-IN')}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Level {storeLevel} ({levelName})
                </span>
                {secondFloorUnlocked && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-sky-300">2 Floors Open</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Segmented View Tabs */}
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('order');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'order'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>Order Stock</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('pricing');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'pricing'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>Pricing & Stock</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('upgrades');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'upgrades'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Shop & Upgrades</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('staff');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'staff'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Hire Staff</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
              aria-label="Close supplier terminal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center gap-2.5 border-b px-5 py-2.5 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-500/25 bg-emerald-950/65 text-emerald-200'
                : 'border-rose-500/25 bg-rose-950/65 text-rose-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'order' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {inventory.map((item) => {
                const qty = cart[item.productId] ?? 0;
                const profitPerUnit = item.sellingPrice - item.wholesalePrice;
                const profitPerBox = profitPerUnit * item.unitsPerBox;

                return (
                  <div
                    key={item.productId}
                    className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                      !item.unlocked
                        ? 'border-white/6 bg-slate-950/50 opacity-60'
                        : qty > 0
                          ? 'border-emerald-500/50 bg-slate-800/70'
                          : 'border-white/10 bg-slate-950/65'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-sm"
                            style={{ backgroundColor: item.accentColor }}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="text-sm font-bold text-white">{item.name}</div>
                            <div className="text-xs text-slate-400">
                              {item.department} · {item.unitsPerBox} units / box
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono-num text-sm font-bold text-amber-300">
                            ₹{item.boxPrice}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            ₹{item.wholesalePrice}/unit
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-xs text-slate-300 tabular-nums">
                        <span>
                          Retail: <strong className="text-white">₹{item.sellingPrice}</strong>{' '}
                          <span className="text-emerald-400">(+₹{profitPerBox}/box)</span>
                        </span>
                        <span className="text-slate-400">
                          Shelf {item.onShelfCount} · Boxes {item.inBoxesCount}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between">
                      {!item.unlocked ? (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                          <Lock className="h-3.5 w-3.5" />
                          <span>Unlocks at Level {item.unlockLevel}</span>
                        </div>
                      ) : (
                        <>
                          <span className="text-xs text-slate-400">
                            {qty > 0 ? `${qty} box (${qty * item.unitsPerBox} units)` : 'Select boxes'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, -1)}
                              disabled={qty === 0}
                              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/12 bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                              aria-label={`Remove ${item.name} box`}
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-7 text-center font-mono-num text-sm font-bold text-white">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, 1)}
                              className="flex h-9 w-9 items-center justify-center rounded-md border border-emerald-500/40 bg-emerald-600/25 text-emerald-200 hover:bg-emerald-600/45 cursor-pointer"
                              aria-label={`Add ${item.name} box`}
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'pricing' && (
            <div className="space-y-4">
              {/* Live Customer Rating & Reviews Summary */}
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-slate-950/75 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span>Customer Store Rating</span>
                    </div>
                    <span className="font-mono-num text-base font-bold text-amber-300">
                      {reputation.toFixed(1)} / 5.0
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-slate-300">
                        <span>Price Fairness</span>
                        <span className="font-mono-num font-semibold text-white">{priceScore}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            priceScore >= 75
                              ? 'bg-emerald-500'
                              : priceScore >= 50
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                          }`}
                          style={{ width: `${priceScore}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-slate-300">
                        <span>Availability</span>
                        <span className="font-mono-num font-semibold text-white">
                          {availabilityScore}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            availabilityScore >= 75
                              ? 'bg-sky-400'
                              : availabilityScore >= 50
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                          }`}
                          style={{ width: `${availabilityScore}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Higher ratings attract shoppers faster with bigger budgets. Keep prices fair and
                    shelves stocked!
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/75 p-4">
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-sky-300">
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Live Shopper Reviews</span>
                  </div>
                  {recentReviews.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No reviews yet today. Open your shop and serve customers to see live feedback
                      on pricing and product stock.
                    </p>
                  ) : (
                    <div className="max-h-24 space-y-1.5 overflow-y-auto pr-1 text-xs">
                      {recentReviews.slice(0, 4).map((rev) => (
                        <div
                          key={rev.id}
                          className="flex items-start justify-between gap-2 rounded-md border border-white/6 bg-slate-900/90 px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-white">{rev.customerName}: </span>
                            <span className="text-slate-300">{rev.comment}</span>
                          </div>
                          <span className="shrink-0 font-mono-num text-[11px] text-amber-300">
                            {rev.stars}★
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-xs text-slate-300">
                Adjust selling prices live. Price changes update every 3D shelf tag immediately and
                affect your Customer Rating and shopper demand.
              </div>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-3 py-3 text-right font-semibold">Stock</th>
                      <th className="px-3 py-3 text-right font-semibold">Cost</th>
                      <th className="px-3 py-3 text-center font-semibold">Selling Price</th>
                      <th className="px-3 py-3 text-right font-semibold">Profit / Unit</th>
                      <th className="px-4 py-3 text-right font-semibold">Demand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 bg-slate-900">
                    {inventory.map((item) => {
                      const profit = item.sellingPrice - item.wholesalePrice;
                      const ratio = item.sellingPrice / Math.max(1, item.wholesalePrice * 1.45);
                      const demandLabel =
                        ratio <= 0.92 ? 'High' : ratio <= 1.18 ? 'Fair' : 'Expensive';
                      const demandColor =
                        demandLabel === 'High'
                          ? 'text-emerald-400'
                          : demandLabel === 'Fair'
                            ? 'text-sky-300'
                            : 'text-amber-300';

                      return (
                        <tr key={item.productId} className={!item.unlocked ? 'opacity-50' : ''}>
                          <td className="px-4 py-3 font-semibold text-white">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                style={{ backgroundColor: item.accentColor }}
                              />
                              <span>{item.name}</span>
                              {!item.unlocked && (
                                <span className="text-[11px] font-normal text-slate-400">
                                  (Lvl {item.unlockLevel})
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-slate-200">
                            {item.onShelfCount} shelf · {item.inBoxesCount} box
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-slate-400">
                            ₹{item.wholesalePrice}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={!item.unlocked || item.sellingPrice <= item.wholesalePrice + 1}
                                onClick={() =>
                                  onSetSellingPrice(item.productId, item.sellingPrice - 2)
                                }
                                className="flex h-7 w-7 items-center justify-center rounded border border-white/12 bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-35 cursor-pointer"
                                aria-label={`Lower ${item.name} price`}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-12 text-center font-mono-num text-sm font-bold text-white">
                                ₹{item.sellingPrice}
                              </span>
                              <button
                                type="button"
                                disabled={!item.unlocked}
                                onClick={() =>
                                  onSetSellingPrice(item.productId, item.sellingPrice + 2)
                                }
                                className="flex h-7 w-7 items-center justify-center rounded border border-white/12 bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-35 cursor-pointer"
                                aria-label={`Raise ${item.name} price`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num font-bold text-emerald-400">
                            +₹{profit}
                          </td>
                          <td className={`px-4 py-3 text-right font-semibold ${demandColor}`}>
                            {demandLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="space-y-5">
              {/* Row 1: Editable Shop Name + Store Level Progression */}
              <div className="grid gap-4 md:grid-cols-2">
                <form
                  onSubmit={handleApplyShopName}
                  className="rounded-xl border border-white/12 bg-slate-950/75 p-4"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Pencil className="h-3.5 w-3.5" />
                    <span>CUSTOMIZE SHOP NAME</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Updates the exterior rooftop signboard, interior welcome banner, POS display,
                    and HUD immediately.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      maxLength={22}
                      placeholder="e.g. ROYAL MART"
                      className="h-10 flex-1 rounded-lg border border-white/15 bg-slate-900 px-3 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
                    >
                      Save Name
                    </button>
                  </div>
                </form>

                <div className="rounded-xl border border-white/12 bg-slate-950/75 p-4">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5 text-sky-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>STORE LEVEL {storeLevel} / 10</span>
                    </span>
                    <span className="font-mono-num text-slate-300">
                      {xpToNextLevel > 0 ? `${xp} / ${xpToNextLevel} XP` : 'MAX LEVEL'}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-white">{levelName}</div>
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${xpPercent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Serve customers, stock shelves, and buy store expansions to earn XP and unlock
                    Soda, Chips, Chocolate, Apples & Bananas.
                  </p>
                </div>
              </div>

              {/* Row 2: Buy 2nd Floor & Extra Merchandising Shelf Racks */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Layers className="h-4 w-4 text-emerald-400" />
                    <span>Expand Floors & Buy Additional Racks</span>
                  </div>
                  <span className="text-xs text-slate-400">
                    New racks & 2nd floor appear live in your 3D supermarket
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {upgrades.map((u) => {
                    const lockedByFloor = Boolean(u.requiresSecondFloor && !secondFloorUnlocked);
                    const affordable = balance >= u.cost;
                    return (
                      <div
                        key={u.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 ${
                          u.purchased
                            ? 'border-emerald-500/35 bg-emerald-950/25'
                            : u.category === 'floor'
                              ? 'border-sky-400/45 bg-slate-800/75'
                              : 'border-white/10 bg-slate-950/70'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-white">{u.name}</div>
                              <div className="mt-0.5 text-[11px] font-semibold text-sky-300">
                                Floor {u.floorNumber} · +{u.baysAdded} Stockable Bays
                              </div>
                            </div>
                            <div className="font-mono-num text-sm font-bold text-amber-300">
                              {u.purchased ? 'OWNED' : `₹${u.cost.toLocaleString('en-IN')}`}
                            </div>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-slate-300">
                            {u.description}
                          </p>
                        </div>

                        <div className="mt-3.5">
                          {u.purchased ? (
                            <div className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-600/20 text-xs font-bold text-emerald-300">
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Built & Ready to Stock</span>
                            </div>
                          ) : lockedByFloor ? (
                            <div className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-slate-900 text-xs font-semibold text-slate-400">
                              <Lock className="h-3.5 w-3.5" />
                              <span>Buy 2nd Floor First</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={() => handleBuyUpgrade(u.id)}
                              className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                affordable
                                  ? u.category === 'floor'
                                    ? 'bg-sky-600 text-white hover:bg-sky-500'
                                    : 'bg-emerald-600 text-white hover:bg-emerald-500'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              <Building2 className="h-4 w-4" />
                              <span>
                                {affordable
                                  ? `Buy Now · ₹${u.cost.toLocaleString('en-IN')}`
                                  : `Need ₹${(u.cost - balance).toLocaleString('en-IN')} More`}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'staff' && (
            <div className="space-y-5">
              {/* Payroll Overview Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 bg-slate-950/75 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600/20 text-emerald-400">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">Store Staff & Daily Payroll</div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                      <span className="flex items-center gap-1 text-sky-300">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          Day {day} · {timeString}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Wages are ₹100 / day per employee (paid at the start of each day)</span>
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Daily Payroll
                  </div>
                  <div className="font-mono-num text-base font-bold text-amber-300">
                    ₹{dailyStaffCost.toLocaleString('en-IN')} / day
                  </div>
                </div>
              </div>

              {/* Staff Hiring Cards */}
              <div className="grid gap-4 md:grid-cols-2">
                {staff.map((member) => {
                  const canAfford = balance >= member.dailyCost;
                  const isCashier = member.role === 'cashier';
                  return (
                    <div
                      key={member.role}
                      className={`flex flex-col justify-between rounded-xl border p-5 ${
                        member.hired
                          ? 'border-emerald-500/45 bg-emerald-950/25'
                          : 'border-white/12 bg-slate-950/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-base font-bold text-white">
                                {member.name} · {member.title}
                              </span>
                            </div>
                            <div
                              className={`mt-1 text-xs font-semibold ${
                                member.hired
                                  ? 'text-emerald-300'
                                  : isCashier
                                    ? 'text-sky-300'
                                    : 'text-amber-300'
                              }`}
                            >
                              {member.hired ? `On Duty · ${member.statusText}` : 'Available to Hire'}
                            </div>
                          </div>
                          <div className="rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-right font-mono-num">
                            <div className="text-sm font-bold text-amber-300">
                              ₹{member.dailyCost}
                            </div>
                            <div className="text-[10px] font-semibold text-amber-200/80">
                              PER DAY
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-slate-300">
                          {member.description}
                        </p>

                        <ul className="mt-3.5 space-y-1.5 border-t border-white/8 pt-3 text-xs text-slate-300">
                          {isCashier ? (
                            <>
                              <li>• Automatically scans every product on Checkout Lane 01</li>
                              <li>• Collects both Cash and Card payments automatically</li>
                              <li>• Credits store balance & XP without slowing the queue</li>
                            </>
                          ) : (
                            <>
                              <li>• Picks up delivery boxes from the Warehouse floor & racks</li>
                              <li>• Carries boxes through Floor 1 & 2nd Floor aisles</li>
                              <li>• Arranges items neatly into matching or open shelf bays</li>
                            </>
                          )}
                        </ul>
                      </div>

                      <div className="mt-5">
                        {member.hired ? (
                          <button
                            type="button"
                            onClick={() => handleFire(member.role)}
                            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-rose-400/35 bg-rose-600/20 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-600/35 cursor-pointer"
                          >
                            <UserMinus className="h-4 w-4" />
                            <span>Dismiss {member.name} (Save ₹{member.dailyCost}/day)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleHire(member.role)}
                            className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                              canAfford
                                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            <UserCheck className="h-4 w-4" />
                            <span>
                              {canAfford
                                ? `Hire ${member.name} · ₹${member.dailyCost} / day`
                                : `Need ₹${member.dailyCost} to Hire`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950/85 px-5 py-3.5">
          <div className="text-xs text-slate-300 tabular-nums">
            {tab === 'order' && totalBoxes > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-white">
                  {totalBoxes} {totalBoxes === 1 ? 'box' : 'boxes'} ({totalUnits} units)
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Order Total:{' '}
                  <strong
                    className={`font-mono-num text-sm ${
                      canAfford ? 'text-amber-300' : 'text-rose-400'
                    }`}
                  >
                    ₹{totalCost.toLocaleString('en-IN')}
                  </strong>
                </span>
                {!canAfford && (
                  <span className="font-semibold text-rose-400">— Exceeds balance</span>
                )}
              </div>
            ) : (
              <span className="text-slate-400">
                {tab === 'staff'
                  ? 'Hired staff start working immediately in 3D and cost ₹100/day each at the start of every day.'
                  : tab === 'upgrades'
                    ? 'All shop name changes, new racks, and 2nd floor expansions save automatically.'
                    : tab === 'pricing'
                      ? 'Tip: Fair prices keep shoppers happy while growing your daily profit.'
                      : 'Select wholesale boxes above. Orders arrive immediately in the back Warehouse.'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/12 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              Return to Store
            </button>
            {tab === 'order' && (
              <button
                type="button"
                onClick={handleCheckoutOrder}
                disabled={totalBoxes === 0 || !canAfford}
                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>Place Order</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
