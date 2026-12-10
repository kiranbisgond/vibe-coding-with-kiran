export interface InputSnapshot {
  moveX: number; // -1 left, +1 right
  moveZ: number; // -1 backward, +1 forward
  lookDeltaX: number;
  lookDeltaY: number;
  sprint: boolean;
  interactPressed: boolean;
  flashlightPressed: boolean;
  dropPressed: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private interactQueued = false;
  private flashlightQueued = false;
  private dropQueued = false;

  // Mobile / virtual input state
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualSprint = false;

  // Pointer lock & drag-look fallback
  private canvas: HTMLCanvasElement;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private enabled = false;

  private onPointerLockChangeCb: ((locked: boolean) => void) | null = null;
  private onPausePressedCb: (() => void) | null = null;
  private onUserGestureCb: (() => void) | null = null;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundPointerLockChange: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundBlur = () => this.clearHeldKeys();
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundMouseUp = () => {
      this.isDraggingLook = false;
    };
    this.boundPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.onPointerLockChangeCb?.(this.pointerLocked);
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.canvas.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
  }

  public setCallbacks(opts: {
    onPointerLockChange?: (locked: boolean) => void;
    onPausePressed?: () => void;
    onUserGesture?: () => void;
  }): void {
    this.onPointerLockChangeCb = opts.onPointerLockChange ?? null;
    this.onPausePressedCb = opts.onPausePressed ?? null;
    this.onUserGestureCb = opts.onUserGesture ?? null;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearHeldKeys();
      this.isDraggingLook = false;
      this.exitPointerLock();
    }
  }

  public requestPointerLock(): void {
    if (!this.enabled) return;
    if (document.pointerLockElement === this.canvas) return;
    try {
      const promise = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Pointer lock may be unavailable in some embedded/mobile browsers; drag-to-look fallback remains active.
        });
      }
    } catch {
      // Safe fallback to drag-look
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public clearHeldKeys(): void {
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.virtualSprint = false;
  }

  // Mobile virtual controls hooks
  public setVirtualMove(x: number, z: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveZ = Math.max(-1, Math.min(1, z));
  }

  public addVirtualLookDelta(dx: number, dy: number): void {
    if (!this.enabled) return;
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  public triggerInteract(): void {
    if (!this.enabled) return;
    this.onUserGestureCb?.();
    this.interactQueued = true;
  }

  public triggerFlashlight(): void {
    if (!this.enabled) return;
    this.onUserGestureCb?.();
    this.flashlightQueued = true;
  }

  public triggerDrop(): void {
    if (!this.enabled) return;
    this.onUserGestureCb?.();
    this.dropQueued = true;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Escape') {
      if (this.enabled) {
        this.onPausePressedCb?.();
      }
      return;
    }

    if (!this.enabled) return;
    this.onUserGestureCb?.();

    const wasHeld = this.keys.has(e.code);
    this.keys.add(e.code);

    if (!wasHeld) {
      if (e.code === 'KeyE') {
        this.interactQueued = true;
      } else if (e.code === 'KeyF') {
        this.flashlightQueued = true;
      } else if (e.code === 'KeyQ') {
        this.dropQueued = true;
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.enabled) return;
    this.onUserGestureCb?.();

    if (e.button === 0) {
      if (this.pointerLocked) {
        this.interactQueued = true;
      } else {
        // Attempt pointer lock AND allow immediate drag-to-look if lock is rejected/delayed
        this.isDraggingLook = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.requestPointerLock();
      }
    } else if (e.button === 2) {
      this.isDraggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.enabled) return;

    if (this.pointerLocked) {
      // Clamp sudden pointer-lock spike anomalies
      const dx = Math.max(-140, Math.min(140, e.movementX));
      const dy = Math.max(-140, Math.min(140, e.movementY));
      this.lookDeltaX += dx;
      this.lookDeltaY += dy;
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.lookDeltaX += dx * 1.4;
      this.lookDeltaY += dy * 1.4;
    }
  }

  public consumeSnapshot(): InputSnapshot {
    const kbX =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const kbZ =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);

    let moveX = kbX + this.virtualMoveX;
    let moveZ = kbZ + this.virtualMoveZ;
    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const snapshot: InputSnapshot = {
      moveX,
      moveZ,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint,
      interactPressed: this.interactQueued,
      flashlightPressed: this.flashlightQueued,
      dropPressed: this.dropQueued,
    };

    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.interactQueued = false;
    this.flashlightQueued = false;
    this.dropQueued = false;

    return snapshot;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.canvas.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
  }
}
