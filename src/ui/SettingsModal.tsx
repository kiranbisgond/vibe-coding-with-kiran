import { X } from 'lucide-react';
import type { GameSettings, GraphicsQuality, TouchControlMode } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];
  const touchModes: TouchControlMode[] = ['auto', 'on', 'off'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Graphics Quality */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm font-medium text-slate-200">
              <span>Graphics Quality</span>
              <span className="text-xs capitalize text-slate-400">{settings.graphicsQuality}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-950 p-1">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ graphicsQuality: q })}
                  className={`rounded-md py-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Look Sensitivity */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-200">
              <span>Look Sensitivity</span>
              <span className="font-mono-num text-xs text-slate-300">
                {settings.mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => onChange({ mouseSensitivity: parseFloat(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          {/* Sound Effects Volume */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-200">
              <span>Sound Effects</span>
              <span className="font-mono-num text-xs text-slate-300">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ sfxVolume: parseFloat(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          {/* Background Music Volume */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-200">
              <span>Store Music</span>
              <span className="font-mono-num text-xs text-slate-300">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onChange({ musicVolume: parseFloat(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          {/* Mobile Touch Controls */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm font-medium text-slate-200">
              <span>Mobile Touch Controls</span>
              <span className="text-xs capitalize text-slate-400">{settings.touchControls}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-950 p-1">
              {touchModes.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChange({ touchControls: mode })}
                  className={`rounded-md py-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    settings.touchControls === mode
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
