import {
  Volume2,
  VolumeX,
  Pause,
  Flashlight,
  Smartphone,
  Check,
  Package,
  Store,
  Star,
  Moon,
  Coffee,
  DoorOpen,
  DoorClosed,
} from 'lucide-react';
import type { GameHUDState } from '../types/game';

interface HUDProps {
  hud: GameHUDState;
  muted: boolean;
  touchActive: boolean;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onToggleFlashlight: () => void;
  onToggleShopOpen: () => void;
  onOpenStorePC: () => void;
  onPause: () => void;
  onLockPointer: () => void;
}

export function HUD({
  hud,
  muted,
  touchActive,
  onToggleMute,
  onToggleTouch,
  onToggleFlashlight,
  onToggleShopOpen,
  onOpenStorePC,
  onPause,
  onLockPointer,
}: HUDProps) {
  const checklist = [
    { key: 'scan1', label: 'Scan an item on the conveyor belt', done: hud.stage4Progress.scannedFirstItem },
    { key: 'scanAll', label: 'Scan a full customer basket', done: hud.stage4Progress.scannedFullBasket },
    { key: 'cash', label: 'Complete a Cash payment with change', done: hud.stage4Progress.completedCashPayment },
    { key: 'card', label: 'Approve a Contactless Card payment', done: hud.stage4Progress.completedCardPayment },
    { key: 'served2', label: 'Serve 2 customers at Checkout Lane 01', done: hud.stage4Progress.servedTwoCustomers },
  ];
  const completedCount = checklist.filter((item) => item.done).length;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Strip */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Store & Live Customer Telemetry */}
        <div className="rounded-lg border border-white/12 bg-slate-950/82 px-3.5 py-2.5 text-slate-100">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-mono-num text-lg font-semibold text-emerald-400 sm:text-xl">
              ₹{hud.balance.toLocaleString('en-IN')}
            </span>
            <span className="font-display text-xs font-bold tracking-wide text-amber-300 uppercase">
              {hud.shopName}
            </span>
            <span
              className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-amber-300"
              title={`Customer Rating: Price Fairness ${hud.priceScore}% · Availability ${hud.availabilityScore}%`}
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>{hud.reputation.toFixed(1)}</span>
            </span>
            <span className="text-xs font-medium text-slate-300">
              Lvl {hud.level}
            </span>
            {hud.secondFloorUnlocked && (
              <span className="font-mono-num text-xs font-semibold text-sky-300">
                Floor {hud.currentFloor}
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span className={hud.canSleepNow ? 'font-semibold text-indigo-300' : 'text-slate-200'}>
              Day {hud.day} · {hud.timeString}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200">Shelf {hud.totalOnShelfUnits}</span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-300">Shoppers {hud.customersInStore}</span>
            <span aria-hidden="true">·</span>
            <span className={hud.checkoutQueueCount > 0 ? 'font-semibold text-amber-300' : 'text-slate-400'}>
              Queue {hud.checkoutQueueCount}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300">Served {hud.customersServed}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-white/8 pt-1 text-[11px] tabular-nums">
            <span className="text-slate-300">
              Price <strong className="text-emerald-300">{hud.priceScore}%</strong>
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-300">
              Stock <strong className="text-sky-300">{hud.availabilityScore}%</strong>
            </span>
            {hud.caffeineSecondsLeft > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                  <Coffee className="h-3 w-3" />
                  <span>+25% Speed ({hud.caffeineSecondsLeft}s)</span>
                </span>
              </>
            )}
            {hud.stamina < 95 && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span>Energy</span>
                  <span className="inline-block h-1.5 w-12 overflow-hidden rounded-full bg-slate-800">
                    <span
                      className={`block h-full rounded-full ${
                        hud.stamina > 35 ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${Math.max(4, hud.stamina)}%` }}
                    />
                  </span>
                </span>
              </>
            )}
          </div>
          {hud.dailyStaffCost > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-white/8 pt-1 text-[11px] tabular-nums">
              {hud.staff
                .filter((s) => s.hired)
                .map((s) => (
                  <span
                    key={s.role}
                    className={
                      s.role === 'cashier'
                        ? 'font-medium text-emerald-300'
                        : 'font-medium text-sky-300'
                    }
                  >
                    {s.role === 'cashier' ? 'Salesman' : 'Arranger'}: {s.statusText}
                  </span>
                ))}
              <span className="text-amber-300">· ₹{hud.dailyStaffCost}/day</span>
            </div>
          )}
        </div>

        {/* Top-Center Live Status Strip: 11:00 PM Sleep Alert or Active Checkout */}
        <div className="hidden flex-col items-center gap-2 md:flex">
          {hud.canSleepNow && (
            <div className="flex items-center gap-2.5 rounded-lg border border-indigo-400/50 bg-slate-950/92 px-4 py-2 text-xs text-indigo-100 shadow-lg">
              <Moon className="h-4 w-4 text-indigo-300" />
              <span className="font-semibold text-white">11:00 PM Night</span>
              <span className="text-slate-500" aria-hidden="true">|</span>
              <span className="text-indigo-200">
                Walk to your Cottage beside the store &amp; sleep in your Bed to start Day {hud.day + 1}
              </span>
            </div>
          )}

          {hud.activeCheckout && (
            <div
              className={`flex items-center gap-3 rounded-lg border px-4 py-2 text-xs shadow-lg ${
                hud.activeCheckout.allScanned
                  ? 'border-amber-400/50 bg-slate-950/90 text-amber-200'
                  : 'border-sky-400/40 bg-slate-950/88 text-slate-100'
              }`}
            >
              <div className="font-semibold text-white">
                Lane 01 · {hud.activeCheckout.customerName}
              </div>
              <span className="text-slate-500" aria-hidden="true">|</span>
              {hud.activeCheckout.allScanned ? (
                <span className="font-semibold text-amber-300">
                  All Scanned — Interact with POS Monitor ({hud.activeCheckout.paymentMethod === 'cash' ? 'Cash' : 'Card'})
                </span>
              ) : (
                <span className="font-mono-num text-sky-300">
                  Scanned {hud.activeCheckout.scannedCount}/{hud.activeCheckout.totalItems}
                </span>
              )}
              <span className="font-mono-num font-bold text-emerald-400">
                ₹{hud.activeCheckout.scannedTotal}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Affordances */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleShopOpen}
            title="Toggle Shop OPEN / CLOSED (or click the storefront hanging sign)"
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hud.shopOpen
                ? 'border-emerald-400/55 bg-emerald-600/25 text-emerald-100 hover:bg-emerald-600/40'
                : 'border-rose-400/55 bg-rose-600/25 text-rose-100 hover:bg-rose-600/40'
            }`}
            aria-label={hud.shopOpen ? 'Close shop' : 'Open shop'}
          >
            {hud.shopOpen ? (
              <DoorOpen className="h-4 w-4 text-emerald-300" />
            ) : (
              <DoorClosed className="h-4 w-4 text-rose-300" />
            )}
            <span>{hud.shopOpen ? 'OPEN' : 'CLOSED'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenStorePC}
            title="Open Store Management PC (Orders, Hire Staff ₹100/day, Prices, Reviews, Shop Name, 2nd Floor & Racks)"
            className="flex h-10 items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-600/25 px-3 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-600/40 whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Open store management"
          >
            <Store className="h-4 w-4 text-sky-300" />
            <span className="hidden sm:inline">Store &amp; Staff</span>
          </button>

          <button
            type="button"
            onClick={onToggleFlashlight}
            title="Toggle Flashlight (F)"
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              hud.flashlightOn
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                : 'border-white/12 bg-slate-950/82 text-slate-200 hover:bg-slate-900'
            }`}
            aria-label="Toggle flashlight"
          >
            <Flashlight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTouch}
            title="Toggle On-Screen Mobile Controls"
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              touchActive
                ? 'border-emerald-400/60 bg-emerald-600/25 text-emerald-200'
                : 'border-white/12 bg-slate-950/82 text-slate-200 hover:bg-slate-900'
            }`}
            aria-label="Toggle touch controls"
          >
            <Smartphone className="h-4 w-4" />
            <span className="hidden sm:inline">{touchActive ? 'Touch On' : 'Touch'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-slate-950/82 text-slate-200 transition-colors hover:bg-slate-900 cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-amber-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Pause Menu (Esc)"
            className="flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-slate-950/82 px-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Pause game"
          >
            <Pause className="h-4 w-4" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* Center Reticle & Contextual Interaction Prompt */}
      <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center">
        <div
          className={`rounded-full border transition-transform duration-150 ${
            hud.activePrompt
              ? hud.activePrompt.type === 'belt_item'
                ? 'h-4 w-4 scale-115 border-sky-400 bg-sky-400/30'
                : 'h-4 w-4 scale-110 border-emerald-400 bg-emerald-400/25'
              : 'h-2 w-2 border-slate-950/80 bg-white/95'
          }`}
        />

        {hud.activePrompt && (
          <div className="mt-4 rounded-lg border border-white/15 bg-slate-950/88 px-4 py-2 text-center shadow-lg">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-white">
              <span
                className={`rounded px-1.5 py-0.5 font-mono-num text-xs font-bold text-white ${
                  hud.activePrompt.type === 'belt_item' ? 'bg-sky-600' : 'bg-emerald-600'
                }`}
              >
                {touchActive ? 'TAP' : 'E'}
              </span>
              <span>{hud.activePrompt.actionText}</span>
            </div>
            <div className="mt-0.5 text-xs font-medium text-slate-300">
              {hud.activePrompt.label}
            </div>
            {hud.activePrompt.subText && (
              <div className="mt-0.5 text-[11px] text-slate-400">{hud.activePrompt.subText}</div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Area */}
      <div className="flex items-end justify-between gap-4">
        <div
          className={`max-w-xs space-y-2 ${touchActive ? 'hidden md:block md:mb-36' : 'block'}`}
        >
          {hud.notifications.map((n) => (
            <div
              key={n.id}
              className="rounded-lg border border-white/12 bg-slate-950/88 px-3.5 py-2 text-xs text-slate-100"
            >
              <div
                className={`font-semibold ${
                  n.tone === 'success'
                    ? 'text-emerald-400'
                    : n.tone === 'warning'
                      ? 'text-amber-300'
                      : n.tone === 'info'
                        ? 'text-sky-300'
                        : 'text-white'
                }`}
              >
                {n.text}
              </div>
              {n.detail && <div className="mt-0.5 text-slate-300">{n.detail}</div>}
            </div>
          ))}

          {completedCount < checklist.length && (
            <div className="rounded-lg border border-white/12 bg-slate-950/82 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-4 text-xs font-semibold text-slate-200">
                <span>Checkout Checklist</span>
                <span className="font-mono-num text-emerald-400">
                  {completedCount}/{checklist.length}
                </span>
              </div>
              <ul className="mt-1.5 space-y-1">
                {checklist.map((item) => (
                  <li
                    key={item.key}
                    className={`flex items-center gap-2 text-xs ${
                      item.done ? 'text-emerald-300 line-through opacity-80' : 'text-slate-300'
                    }`}
                  >
                    <span
                      className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                        item.done
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-600 bg-slate-900'
                      }`}
                    >
                      {item.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Bottom-Center Carried Box Bar */}
        {hud.carriedBox && (
          <div className="mx-auto mb-1 rounded-lg border border-white/15 bg-slate-950/88 px-4 py-2.5 text-slate-100 shadow-lg">
            <div className="flex items-center gap-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white"
                style={{ backgroundColor: hud.carriedBox.accentColor }}
              >
                <Package className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <span>Carrying {hud.carriedBox.productName}</span>
                  <span className="font-mono-num text-amber-300">
                    {hud.carriedBox.quantity}/{hud.carriedBox.maxQuantity}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {touchActive
                    ? 'Aim at shelf & tap Interact to stock · Tap Drop to set down'
                    : '[E / Click] Stock shelf or store on rack · [Q] Set box down'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Pointer Lock Prompt */}
        {!touchActive && !hud.pointerLocked && (
          <button
            type="button"
            onClick={onLockPointer}
            className="pointer-events-auto rounded-lg border border-white/15 bg-slate-950/85 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Click scene to lock mouse look · Drag also works
          </button>
        )}
      </div>
    </div>
  );
}
