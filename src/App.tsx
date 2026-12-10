import { useEffect, useRef, useState } from 'react';
import { SupermarketGame } from './core/Game';
import { DEFAULT_SETTINGS, type GameHUDState, type GameSettings } from './types/game';
import { TitleScreen } from './ui/TitleScreen';
import { HUD } from './ui/HUD';
import { MobileControls } from './ui/MobileControls';
import { PauseMenu } from './ui/PauseMenu';
import { SettingsModal } from './ui/SettingsModal';
import { HowToPlayModal } from './ui/HowToPlayModal';
import { SupplierUI } from './ui/SupplierUI';
import { CheckoutUI } from './ui/CheckoutUI';
import { SleepSummaryModal } from './ui/SleepSummaryModal';

const INITIAL_HUD: GameHUDState = {
  screen: 'title',
  shopName: 'FRESH MART',
  shopOpen: true,
  balance: 5000,
  level: 1,
  levelName: 'Small Grocery Shop',
  xp: 0,
  xpToNextLevel: 120,
  reputation: 4.5,
  priceScore: 88,
  availabilityScore: 84,
  recentReviews: [],
  day: 1,
  timeString: '08:00 AM',
  canSleepNow: false,
  caffeineSecondsLeft: 0,
  stamina: 100,
  currentFloor: 1,
  secondFloorUnlocked: false,
  purchasedRacks: [],
  upgrades: [],
  staff: [],
  dailyStaffCost: 0,
  dailyReport: null,
  pointerLocked: false,
  flashlightOn: false,
  storeLightsBright: true,
  isSprinting: false,
  carriedBox: null,
  totalOnShelfUnits: 0,
  totalWarehouseBoxes: 0,
  customersInStore: 0,
  checkoutQueueCount: 0,
  customersServed: 0,
  frontCustomerItems: 0,
  activeCheckout: null,
  activePrompt: null,
  stage4Progress: {
    scannedFirstItem: false,
    scannedFullBasket: false,
    completedCashPayment: false,
    completedCardPayment: false,
    servedTwoCustomers: false,
  },
  inventorySummary: [],
  notifications: [],
  webglContextLost: false,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<SupermarketGame | null>(null);

  const [hud, setHud] = useState<GameHUDState>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(detectTouchDevice);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = () => setIsTouchDevice(detectTouchDevice());
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const game = new SupermarketGame(host, (nextHud) => {
      setHud(nextHud);
    });
    gameRef.current = game;
    setSettings(game.getSettings());

    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const touchActive =
    settings.touchControls === 'on' || (settings.touchControls === 'auto' && isTouchDevice);

  const handleSettingsChange = (patch: Partial<GameSettings>) => {
    const updated = gameRef.current?.updateSettings(patch);
    if (updated) {
      setSettings(updated);
    }
  };

  const handleToggleMute = () => {
    handleSettingsChange({ muted: !settings.muted });
  };

  const handleToggleTouch = () => {
    handleSettingsChange({ touchControls: touchActive ? 'off' : 'on' });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={canvasHostRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Graceful WebGL Context Loss Fallback */}
      {hud.webglContextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-white/15 bg-slate-900 p-6">
            <h2 className="font-display text-xl font-bold text-white">3D Renderer Paused</h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL graphics context was interrupted. Waiting for browser recovery or reload the
              page to continue.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {hud.screen === 'title' && (
        <TitleScreen
          muted={settings.muted}
          onPlay={() => gameRef.current?.startGame()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHelp={() => setShowHelp(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD & Touch Controls */}
      {hud.screen === 'playing' && (
        <>
          <HUD
            hud={hud}
            muted={settings.muted}
            touchActive={touchActive}
            onToggleMute={handleToggleMute}
            onToggleTouch={handleToggleTouch}
            onToggleFlashlight={() => gameRef.current?.triggerFlashlight()}
            onToggleShopOpen={() => gameRef.current?.toggleShopOpen()}
            onOpenStorePC={() => gameRef.current?.setScreen('computer')}
            onPause={() => gameRef.current?.setScreen('paused')}
            onLockPointer={() => gameRef.current?.lockPointer()}
          />
          {touchActive && (
            <MobileControls
              hasTarget={Boolean(hud.activePrompt)}
              targetActionLabel={hud.activePrompt?.actionText}
              isCarryingBox={Boolean(hud.carriedBox)}
              flashlightOn={hud.flashlightOn}
              onMove={(x, z) => gameRef.current?.setVirtualMove(x, z)}
              onLookDelta={(dx, dy) => gameRef.current?.addVirtualLookDelta(dx, dy)}
              onSprintChange={(active) => gameRef.current?.setVirtualSprint(active)}
              onInteract={() => gameRef.current?.triggerInteract()}
              onDropBox={() => gameRef.current?.triggerDrop()}
              onFlashlight={() => gameRef.current?.triggerFlashlight()}
            />
          )}
        </>
      )}

      {/* Store Management PC: Orders, Pricing, Editable Shop Name, Buy 2nd Floor, Racks & Hire Staff */}
      {hud.screen === 'computer' && (
        <SupplierUI
          shopName={hud.shopName}
          balance={hud.balance}
          day={hud.day}
          timeString={hud.timeString}
          storeLevel={hud.level}
          levelName={hud.levelName}
          xp={hud.xp}
          xpToNextLevel={hud.xpToNextLevel}
          secondFloorUnlocked={hud.secondFloorUnlocked}
          upgrades={hud.upgrades}
          staff={hud.staff}
          dailyStaffCost={hud.dailyStaffCost}
          reputation={hud.reputation}
          priceScore={hud.priceScore}
          availabilityScore={hud.availabilityScore}
          recentReviews={hud.recentReviews}
          inventory={hud.inventorySummary}
          onPlaceOrder={(cart) =>
            gameRef.current?.placeSupplierOrder(cart) ?? {
              ok: false,
              message: 'Engine unavailable.',
            }
          }
          onSetSellingPrice={(productId, price) =>
            gameRef.current?.setSellingPrice(productId, price)
          }
          onSaveShopName={(name) => gameRef.current?.setShopName(name)}
          onPurchaseUpgrade={(upgradeId) =>
            gameRef.current?.purchaseUpgrade(upgradeId) ?? {
              ok: false,
              message: 'Engine unavailable.',
            }
          }
          onHireStaff={(role) =>
            gameRef.current?.hireStaff(role) ?? {
              ok: false,
              message: 'Engine unavailable.',
            }
          }
          onFireStaff={(role) =>
            gameRef.current?.fireStaff(role) ?? {
              ok: false,
              message: 'Engine unavailable.',
            }
          }
          onClose={() => gameRef.current?.resumeGame()}
        />
      )}

      {/* Stage 4 Manual Cash & Card Payment Terminal */}
      {hud.screen === 'payment' && hud.activeCheckout && (
        <CheckoutUI
          checkout={hud.activeCheckout}
          onCompletePayment={() => gameRef.current?.completeCheckoutPayment()}
          onInvalidChange={() => gameRef.current?.notifyInvalidChange()}
          onClose={() => gameRef.current?.resumeGame()}
        />
      )}

      {/* Night Sleep Daily Summary Report */}
      {hud.screen === 'sleep_summary' && hud.dailyReport && (
        <SleepSummaryModal
          report={hud.dailyReport}
          shopName={hud.shopName}
          balance={hud.balance}
          onWakeUp={() => gameRef.current?.wakeUpForNextDay()}
        />
      )}

      {/* Pause Menu */}
      {hud.screen === 'paused' && !showSettings && !showHelp && (
        <PauseMenu
          onResume={() => gameRef.current?.resumeGame()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHelp={() => setShowHelp(true)}
          onReturnToTitle={() => gameRef.current?.setScreen('title')}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* How To Play Modal */}
      {showHelp && <HowToPlayModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}
