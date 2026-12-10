import { X } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export function HowToPlayModal({ onClose }: HowToPlayModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-white">How to Play</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
            aria-label="Close help"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold text-emerald-400">Desktop Controls</h3>
            <dl className="mt-2.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Move</dt>
                <dd className="font-mono-num font-semibold text-white">W A S D / Arrows</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Look Around</dt>
                <dd className="font-mono-num font-semibold text-white">Mouse / Drag</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Interact / Stock</dt>
                <dd className="font-mono-num font-semibold text-white">E or Left Click</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Set Box Down</dt>
                <dd className="font-mono-num font-semibold text-white">Q</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Sprint</dt>
                <dd className="font-mono-num font-semibold text-white">Left Shift</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Flashlight</dt>
                <dd className="font-mono-num font-semibold text-white">F</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Pause Menu</dt>
                <dd className="font-mono-num font-semibold text-white">Esc</dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-sm font-bold text-amber-400">Mobile & Touch</h3>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>Use the left virtual thumbstick to walk through aisles and the warehouse.</li>
              <li>Drag anywhere on the right half of the screen to look around smoothly.</li>
              <li>Tap Interact to pick up boxes, stock shelves, or open the Supplier PC.</li>
              <li>Tap the amber Drop button whenever carrying a box to set it down.</li>
            </ul>
          </div>
        </div>

        <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-300">
          <p>
            <span className="font-semibold text-white">Store Workflow:</span> Order wholesale boxes
            on the Store PC, stock shelves from the Warehouse, and keep prices fair to earn 5-star
            customer reviews. At Checkout Lane 01, press{' '}
            <span className="font-semibold text-emerald-300">E / Click</span> to scan items on the
            belt, then interact with the <span className="font-semibold text-amber-300">POS Monitor</span>{' '}
            for Cash or Card payments—or hire Raj (Cashier) &amp; Vikram (Shelf Arranger) for ₹100/day each.
          </p>
          <p>
            <span className="font-semibold text-white">Daily Life &amp; Cottage:</span> Flip the
            OPEN/CLOSED sign anytime. After <span className="font-semibold text-indigo-300">11:00 PM</span>,
            head to your house beside the store, sleep in your bed to view your Daily Business Report,
            and grab an Espresso each morning for a speed boost.
          </p>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
