import * as THREE from 'three';
import type { InputSnapshot } from '../core/InputManager';
import type { AABBCollider } from '../types/game';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _wishDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();

export class PlayerController {
  public readonly position = new THREE.Vector3(0, 1.65, 9.2);
  public yaw = 0; // 0 looks straight toward -Z (into the store)
  public pitch = -0.04;

  private readonly eyeHeight = 1.65;
  private readonly radius = 0.36;
  private readonly walkSpeed = 3.8;
  private readonly sprintSpeed = 6.2;

  private footY = 0;
  private velocity = new THREE.Vector3();
  private bobPhase = 0;
  private lastStepSin = 0;
  private flashlightOn = false;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private sprinting = false;
  private stamina = 100;
  private speedMultiplier = 1.0;

  constructor(scene: THREE.Scene) {
    this.flashlight = new THREE.SpotLight(0xfff6e5, 0, 18, Math.PI / 5.2, 0.42, 1.6);
    this.flashlight.castShadow = false;
    this.flashlightTarget = new THREE.Object3D();
    this.flashlight.target = this.flashlightTarget;
    scene.add(this.flashlight);
    scene.add(this.flashlightTarget);
  }

  public resetToEntrance(): void {
    this.footY = 0;
    this.position.set(0, this.eyeHeight, 9.2);
    this.yaw = 0;
    this.pitch = -0.04;
    this.velocity.set(0, 0, 0);
    this.bobPhase = 0;
    this.stamina = 100;
  }

  public teleportTo(pos: THREE.Vector3, yawRad = 0): void {
    this.footY = Math.max(0, pos.y - this.eyeHeight);
    this.position.set(pos.x, this.footY + this.eyeHeight, pos.z);
    this.yaw = yawRad;
    this.pitch = -0.03;
    this.velocity.set(0, 0, 0);
    this.bobPhase = 0;
  }

  public restoreStamina(): void {
    this.stamina = 100;
  }

  public getStamina(): number {
    return Math.round(this.stamina);
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = Math.max(0.8, Math.min(1.6, mult));
  }

  public getCurrentFloor(): 1 | 2 {
    return this.footY > 2.0 ? 2 : 1;
  }

  public isFlashlightOn(): boolean {
    return this.flashlightOn;
  }

  public isSprinting(): boolean {
    return this.sprinting;
  }

  public toggleFlashlight(): boolean {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.intensity = this.flashlightOn ? 22 : 0;
    return this.flashlightOn;
  }

  public update(
    dt: number,
    input: InputSnapshot,
    camera: THREE.PerspectiveCamera,
    colliders: AABBCollider[],
    sensitivity: number,
    onFootstep: (sprinting: boolean) => void,
    getFloorElevation?: (x: number, z: number, currentFootY: number) => number,
  ): void {
    // 1. Camera look rotation
    const sens = 0.0022 * sensitivity;
    this.yaw -= input.lookDeltaX * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - input.lookDeltaY * sens, -1.36, 1.36);

    // 2. Horizontal movement vectors from yaw
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    _wishDir.set(0, 0, 0);
    _wishDir.addScaledVector(_forward, input.moveZ);
    _wishDir.addScaledVector(_right, input.moveX);

    const moving = _wishDir.lengthSq() > 0.001;
    if (moving) {
      _wishDir.normalize();
    }

    const wantsSprint = moving && input.sprint && input.moveZ > 0.15;
    this.sprinting = wantsSprint && this.stamina > 2;
    if (this.sprinting) {
      const drainRate = this.speedMultiplier > 1.05 ? 10 : 18;
      this.stamina = Math.max(0, this.stamina - drainRate * dt);
    } else {
      const regenRate = moving ? 12 : 22;
      this.stamina = Math.min(100, this.stamina + regenRate * dt);
    }

    const baseSpeed = this.sprinting ? this.sprintSpeed : this.walkSpeed;
    const targetSpeed = baseSpeed * this.speedMultiplier;

    const targetVx = _wishDir.x * targetSpeed;
    const targetVz = _wishDir.z * targetSpeed;

    const accel = moving ? 14 : 16;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, accel, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, accel, dt);

    // 3. Sliding collision resolution (X then Z) filtered by current floor elevation
    const nextX = this.position.x + this.velocity.x * dt;
    if (!this.collidesAt(nextX, this.position.z, this.footY, colliders)) {
      this.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }

    const nextZ = this.position.z + this.velocity.z * dt;
    if (!this.collidesAt(this.position.x, nextZ, this.footY, colliders)) {
      this.position.z = nextZ;
    } else {
      this.velocity.z = 0;
    }

    // 4. Smooth multi-floor / staircase elevation tracking
    const targetFootY = getFloorElevation
      ? getFloorElevation(this.position.x, this.position.z, this.footY)
      : 0;
    this.footY = THREE.MathUtils.damp(this.footY, targetFootY, 20, dt);
    if (Math.abs(this.footY - targetFootY) < 0.002) {
      this.footY = targetFootY;
    }
    this.position.y = this.footY + this.eyeHeight;

    // 5. Subtle head bobbing & footstep sync
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    let bobOffsetY = 0;
    if (horizSpeed > 0.35) {
      const freq = this.sprinting ? 12.2 : 8.4;
      this.bobPhase += dt * freq;
      const sinVal = Math.sin(this.bobPhase);
      bobOffsetY = sinVal * (this.sprinting ? 0.045 : 0.028);

      // Trigger footstep at the bottom of the stride
      if (this.lastStepSin >= -0.7 && sinVal < -0.7) {
        onFootstep(this.sprinting);
      }
      this.lastStepSin = sinVal;
    } else {
      this.bobPhase = 0;
      this.lastStepSin = 0;
    }

    // 6. Apply smooth camera transform & sprint FOV kick
    camera.position.set(this.position.x, this.position.y + bobOffsetY, this.position.z);
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    const targetFov = this.sprinting ? 78 : 72;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8, dt);
      camera.updateProjectionMatrix();
    }

    // 7. Sync player-mounted flashlight
    if (this.flashlightOn) {
      camera.getWorldDirection(_camForward);
      this.flashlight.position.copy(camera.position);
      this.flashlight.position.y -= 0.12;
      this.flashlightTarget.position
        .copy(camera.position)
        .addScaledVector(_camForward, 6.0);
    }
  }

  private collidesAt(x: number, z: number, footY: number, colliders: AABBCollider[]): boolean {
    const r = this.radius;
    const playerMinY = footY + 0.15;
    const playerMaxY = footY + 1.75;

    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.enabled === false) continue;

      const boxMinY = box.minY ?? -10;
      const boxMaxY = box.maxY ?? 10;
      if (boxMaxY <= playerMinY || boxMinY >= playerMaxY) continue;

      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < r * r) {
        return true;
      }
    }
    return false;
  }
}
