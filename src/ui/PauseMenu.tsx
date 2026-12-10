import { Play, Settings, HelpCircle, LogOut } from 'lucide-react';

interface PauseMenuProps {
  onResume: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onReturnToTitle: () => void;
}

export function PauseMenu({
  onResume,
  onOpenSettings,
  onOpenHelp,
  onReturnToTitle,
}: PauseMenuProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-sm rounded-xl border border-white/15 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-white">Game Paused</h2>
        <p className="mt-1 text-xs text-slate-400">
          Supermarket Tycoon 3D · Day 1 · Fresh Mart
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/12 bg-slate-800 text-sm font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/12 bg-slate-800 text-sm font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer"
          >
            <HelpCircle className="h-4 w-4" />
            <span>How to Play</span>
          </button>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="mt-1 flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-slate-950 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
