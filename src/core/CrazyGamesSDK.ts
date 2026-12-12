/**
 * Defensive CrazyGames HTML5 SDK v3 wrapper.
 * Safely no-ops outside the CrazyGames environment while reporting full
 * loading, gameplay, happytime, and portal mute events on CrazyGames.
 */

interface CrazyGamesGameSettings {
  muteAudio?: boolean;
}

interface CrazyGamesSDKv3 {
  init: () => Promise<void>;
  game: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    settings?: CrazyGamesGameSettings;
    addSettingsChangeListener?: (cb: (settings: CrazyGamesGameSettings) => void) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

class CrazyGamesBridge {
  private initialized = false;
  private initializing = false;
  private gameplayActive = false;
  private loadingStopped = false;
  private onMuteChange?: (muted: boolean) => void;

  public async init(onMuteChange?: (muted: boolean) => void): Promise<void> {
    this.onMuteChange = onMuteChange;
    const sdk = typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;
    if (!sdk || this.initialized || this.initializing) return;

    this.initializing = true;
    try {
      await sdk.init();
      this.initialized = true;
      sdk.game?.loadingStart?.();

      if (sdk.game?.settings?.muteAudio) {
        this.onMuteChange?.(true);
      }

      sdk.game?.addSettingsChangeListener?.((settings) => {
        if (typeof settings.muteAudio === 'boolean') {
          this.onMuteChange?.(settings.muteAudio);
        }
      });

      if (this.loadingStopped) {
        sdk.game?.loadingStop?.();
      }
      if (this.gameplayActive) {
        sdk.game?.gameplayStart?.();
      }
    } catch {
      // Running outside CrazyGames (local dev, standalone host, etc.) — safe no-op
    } finally {
      this.initializing = false;
    }
  }

  public loadingStop(): void {
    if (this.loadingStopped) return;
    this.loadingStopped = true;
    if (!this.initialized) return;
    try {
      window.CrazyGames?.SDK?.game?.loadingStop?.();
    } catch {
      // Ignore SDK errors
    }
  }

  public setGameplayActive(active: boolean): void {
    if (this.gameplayActive === active) return;
    this.gameplayActive = active;
    if (!this.initialized) return;
    try {
      if (active) {
        window.CrazyGames?.SDK?.game?.gameplayStart?.();
      } else {
        window.CrazyGames?.SDK?.game?.gameplayStop?.();
      }
    } catch {
      // Ignore SDK errors
    }
  }

  public happytime(): void {
    if (!this.initialized) return;
    try {
      window.CrazyGames?.SDK?.game?.happytime?.();
    } catch {
      // Ignore SDK errors
    }
  }
}

export const crazyGamesSDK = new CrazyGamesBridge();
