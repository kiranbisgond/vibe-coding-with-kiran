import { useEffect } from 'react';
import { Volume2, VolumeX, Settings, HelpCircle, Play } from 'lucide-react';

interface TitleScreenProps {
  muted: boolean;
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  muted,
  onPlay,
  onOpenSettings,
  onOpenHelp,
  onToggleMute,
}: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onPlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlay]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-slate-950/15 p-6 sm:p-10 md:p-14">
      {/* Top Bar: Quiet Sound Control */}
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium tracking-wide text-slate-300">
          Final Edition · Stock, Checkout, Hire Staff, Expand 2 Floors &amp; Day/Night Life
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-slate-900/85 px-3.5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        >
          {muted ? <VolumeX className="h-4 w-4 text-amber-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          <span>{muted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Main Title Lockup & Actions (Left-anchored, leaving sunlit 3D shop unobstructed on right) */}
      <div className="max-w-lg">
        {/* Bespoke inline SVG brand mark + wordmark */}
        <div className="mb-5 flex items-center gap-4">
          <svg
            width="56"
            height="56"
            viewBox="0 0 56 56"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="56" height="56" rx="14" fill="#15803D" />
            <rect x="3" y="3" width="50" height="50" rx="11" stroke="#F59E0B" strokeWidth="2.5" />
            <path
              d="M14 23H42L38.5 39H17.5L14 23Z"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M21 23L25.5 14M35 23L30.5 14"
              stroke="#FCD34D"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M23 29V34M28 29V34M33 29V34"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <div className="text-xs font-semibold tracking-wider text-amber-400">
              FIRST-PERSON RETAIL SIMULATOR
            </div>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl text-balance leading-[1.05]">
              Supermarket Tycoon 3D
            </h1>
          </div>
        </div>

        <p className="mb-8 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base">
          Build and run your own supermarket from sunrise to 11 PM. Stock aisles, set fair prices
          for 5-star reviews, scan Cash &amp; Card checkouts, hire staff, expand to a 2nd floor,
          and rest overnight in your cottage next door.
        </p>

        {/* Primary CTA + Secondary Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onPlay}
            className="flex h-12 items-center gap-2.5 rounded-lg bg-emerald-600 px-7 text-base font-semibold text-white transition-transform hover:bg-emerald-500 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            className="flex h-12 items-center gap-2 rounded-lg border border-white/15 bg-slate-900/85 px-5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="h-4 w-4 text-slate-300" />
            <span>How to Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-12 items-center gap-2 rounded-lg border border-white/15 bg-slate-900/85 px-5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-4 w-4 text-slate-300" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Flat Single-Line Control Hint */}
      <div className="text-xs font-medium text-slate-300 sm:text-sm">
        WASD Move · Mouse Look · E / Click Interact · Shift Sprint · F Flashlight · Esc Pause
      </div>
    </div>
  );
}
