import { useRef, useState } from 'react';
import { Hand, Flashlight, Footprints, ArrowDownToLine } from 'lucide-react';

interface MobileControlsProps {
  hasTarget: boolean;
  targetActionLabel?: string;
  isCarryingBox: boolean;
  flashlightOn: boolean;
  onMove: (x: number, z: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onSprintChange: (active: boolean) => void;
  onInteract: () => void;
  onDropBox: () => void;
  onFlashlight: () => void;
}

const JOYSTICK_RADIUS = 46;

export function MobileControls({
  hasTarget,
  targetActionLabel,
  isCarryingBox,
  flashlightOn,
  onMove,
  onLookDelta,
  onSprintChange,
  onInteract,
  onDropBox,
  onFlashlight,
}: MobileControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerId.current !== null) return;
    stickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    stickCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerId.current) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerId.current) return;
    e.stopPropagation();
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const updateStick = (clientX: number, clientY: number) => {
    let dx = clientX - stickCenter.current.x;
    let dy = clientY - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOYSTICK_RADIUS) {
      dx = (dx / dist) * JOYSTICK_RADIUS;
      dy = (dy / dist) * JOYSTICK_RADIUS;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / JOYSTICK_RADIUS, -dy / JOYSTICK_RADIUS);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx * 1.8, dy * 1.8);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
  };

  const toggleSprint = () => {
    const next = !sprintLocked;
    setSprintLocked(next);
    onSprintChange(next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      {/* Right-half touch drag area for smooth camera look */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="pointer-events-auto fixed top-16 right-0 bottom-0 left-1/2 touch-none"
        aria-label="Camera look drag area"
      />

      {/* Left Virtual Movement Joystick */}
      <div
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        className="pointer-events-auto fixed bottom-6 left-5 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/25 bg-slate-950/55 sm:bottom-8 sm:left-8"
        aria-label="Movement joystick"
      >
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className="h-12 w-12 rounded-full border border-white/40 bg-white/85 shadow-md"
        />
      </div>

      {/* Right-Bottom Contextual Action Cluster */}
      <div className="pointer-events-auto fixed right-5 bottom-6 flex flex-col items-end gap-3 sm:right-8 sm:bottom-8">
        <div className="flex items-center gap-2.5">
          {isCarryingBox && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onDropBox();
              }}
              className="flex h-12 items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-600/85 px-4 text-xs font-bold text-white shadow-md active:scale-95 whitespace-nowrap cursor-pointer"
              aria-label="Set box down"
            >
              <ArrowDownToLine className="h-4 w-4" />
              <span>Drop</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              toggleSprint();
            }}
            className={`flex h-12 w-12 items-center justify-center rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
              sprintLocked
                ? 'border-sky-400 bg-sky-600/85 text-white'
                : 'border-white/20 bg-slate-950/75 text-slate-200'
            }`}
            aria-label="Toggle sprint"
          >
            <Footprints className="h-5 w-5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onFlashlight();
            }}
            className={`flex h-12 w-12 items-center justify-center rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
              flashlightOn
                ? 'border-amber-400 bg-amber-500/80 text-slate-950'
                : 'border-white/20 bg-slate-950/75 text-slate-200'
            }`}
            aria-label="Toggle flashlight"
          >
            <Flashlight className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onInteract();
          }}
          className={`flex h-16 min-w-16 items-center justify-center gap-2 rounded-full border-2 px-5 text-sm font-bold shadow-lg transition-transform active:scale-95 whitespace-nowrap cursor-pointer ${
            hasTarget
              ? 'border-emerald-300 bg-emerald-600 text-white'
              : 'border-white/20 bg-slate-950/75 text-slate-300'
          }`}
          aria-label="Interact"
        >
          <Hand className="h-5 w-5 shrink-0" />
          <span>{hasTarget ? (targetActionLabel ?? 'Interact') : 'Interact'}</span>
        </button>
      </div>
    </div>
  );
}
