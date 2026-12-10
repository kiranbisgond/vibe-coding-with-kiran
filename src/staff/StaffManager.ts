import * as THREE from 'three';
import { CustomerNavigator } from '../customers/CustomerAI';
import { getProduct } from '../products/ProductDatabase';
import type { ProductModelFactory } from '../products/ProductModels';
import type { DeliveryBoxManager } from '../products/DeliveryBoxManager';
import type { ShelfStockingSystem } from '../products/ShelfStocking';
import type { CheckoutCounter } from '../checkout/CheckoutCounter';
import { STAFF_DAILY_WAGE } from '../products/InventorySystem';
import type { ProductId, StaffMemberHUD, StaffRole } from '../types/game';

interface StaffCharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  carryAnchor: THREE.Group;
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTexture: THREE.CanvasTexture;
  lastBadgeText: string;
}

type RestockerPhase =
  | 'idle'
  | 'walking_to_box'
  | 'walking_to_shelf'
  | 'stocking'
  | 'returning_remainder';

export interface StaffEvents {
  onSalesmanScannedItem: (allScanned: boolean, scannedTotal: number) => void;
  onSalesmanCollectPayment: () => void;
  onRestockerPlacedUnit: (productName: string, bayFullOrBoxEmpty: boolean) => void;
  onRestockerStateChanged: () => void;
}

const _step = new THREE.Vector3();
const CASHIER_POS = new THREE.Vector3(-4.82, 0, 2.66);
const RESTOCKER_HOME = new THREE.Vector3(-0.95, 0, -5.2);

function buildStaffRig(
  role: StaffRole,
  uniformColor: number,
  accentColor: number,
  skinColor: number,
  hairColor: number,
): StaffCharacterRig {
  const root = new THREE.Group();
  root.name = `Staff_${role}`;

  const shirtMat = new THREE.MeshStandardMaterial({
    color: uniformColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.62,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.03,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.48,
    metalness: 0.12,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const badgeGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.25,
    metalness: 0.7,
  });

  // Grounded contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 18),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const buildLeg = (x: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.8, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.38, 12), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.055, 0.36, 12), pantsMat);
    calf.position.y = -0.54;
    calf.castShadow = true;
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 6, 10), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.position.set(0, -0.745, 0.038);
    shoeUpper.scale.set(1.05, 1.0, 0.82);
    shoeUpper.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.026, 0.21), soleMat);
    sole.position.set(0, -0.785, 0.038);
    pivot.add(thigh, calf, shoeUpper, sole);
    return pivot;
  };

  const leftLegPivot = buildLeg(-0.105);
  const rightLegPivot = buildLeg(0.105);
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Pelvis & belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.182, 0.16, 14), pantsMat);
  pelvis.scale.set(1.08, 1, 0.72);
  pelvis.position.y = 0.86;
  pelvis.castShadow = true;

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.172, 0.048, 14),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4, metalness: 0.3 }),
  );
  belt.scale.set(1.09, 1, 0.74);
  belt.position.y = 0.935;
  bodyGroup.add(pelvis, belt);

  // Contoured torso
  const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.162, 0.24, 16), shirtMat);
  lowerTorso.scale.set(1.12, 1, 0.72);
  lowerTorso.position.y = 1.07;
  lowerTorso.castShadow = true;

  const upperChest = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.188, 0.24, 16), shirtMat);
  upperChest.scale.set(1.18, 1, 0.74);
  upperChest.position.y = 1.27;
  upperChest.castShadow = true;

  const shoulderGeo = new THREE.SphereGeometry(0.09, 12, 10);
  const shoulderL = new THREE.Mesh(shoulderGeo, shirtMat);
  shoulderL.position.set(-0.22, 1.345, 0);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 0.22;

  // Store apron (cashier) or high-vis utility vest (restocker)
  if (role === 'cashier') {
    const apronTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.03), accentMat);
    apronTop.position.set(0, 1.15, 0.142);
    const apronSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.025), accentMat);
    apronSkirt.position.set(0, 0.78, 0.135);
    bodyGroup.add(apronTop, apronSkirt);
  } else {
    // High-visibility safety vest panels + horizontal reflective band
    const vestL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.28), accentMat);
    vestL.position.set(-0.11, 1.17, 0.01);
    const vestR = vestL.clone();
    vestR.position.x = 0.11;
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.45,
      emissive: 0x334155,
      emissiveIntensity: 0.25,
    });
    const reflectBand = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.045, 0.295), stripeMat);
    reflectBand.position.set(0, 1.07, 0.01);
    bodyGroup.add(vestL, vestR, reflectBand);
  }

  // Brass name tag pinned to chest
  const nameTag = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.038, 0.012), badgeGoldMat);
  nameTag.position.set(-0.095, 1.29, 0.16);
  bodyGroup.add(lowerTorso, upperChest, shoulderL, shoulderR, nameTag);

  // Head + facial features + staff cap
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.42, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.1, 12), skinMat);
  neck.position.y = 0.03;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 14), skinMat);
  skull.scale.set(0.92, 1.08, 0.96);
  skull.position.y = 0.17;
  skull.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.042, 8), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, 0.165, 0.124);

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12 });
  const browGeo = new THREE.BoxGeometry(0.038, 0.01, 0.012);
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), scleraMat);
    sclera.position.set(side * 0.042, 0.188, 0.108);
    sclera.scale.set(1.15, 0.9, 0.55);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), pupilMat);
    pupil.position.set(side * 0.042, 0.188, 0.115);
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(side * 0.042, 0.214, 0.109);
    brow.rotation.z = side * -0.08;
    headGroup.add(sclera, pupil, brow);
  }

  // Hair & crisp store staff cap with visor
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hairBack.position.set(0, 0.17, -0.012);

  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    shirtMat,
  );
  capDome.position.set(0, 0.19, 0);
  const capVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.145, 0.018, 14, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
    accentMat,
  );
  capVisor.position.set(0, 0.228, 0.055);
  capVisor.rotation.x = 0.14;
  headGroup.add(neck, skull, nose, hairBack, capDome, capVisor);

  // Sculpted arms
  const buildArm = (x: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.33, 0);
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 10), shirtMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.22, 6, 10), skinMat);
    forearm.position.y = -0.39;
    forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.53;
    pivot.add(upperArm, forearm, hand);
    return pivot;
  };

  const leftArmPivot = buildArm(-0.245);
  const rightArmPivot = buildArm(0.245);
  bodyGroup.add(leftArmPivot, rightArmPivot);

  // Anchor in front of chest for carrying physical 3D delivery boxes
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 0.98, 0.38);
  bodyGroup.add(carryAnchor);

  // Floating status / role badge sprite
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 280;
  badgeCanvas.height = 76;
  const badgeTexture = new THREE.CanvasTexture(badgeCanvas);
  badgeTexture.colorSpace = THREE.SRGBColorSpace;
  const badgeSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: badgeTexture,
      transparent: true,
      depthTest: true,
    }),
  );
  badgeSprite.position.set(0, 2.08, 0);
  badgeSprite.scale.set(1.06, 0.29, 1);
  root.add(badgeSprite);

  return {
    root,
    bodyGroup,
    headGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    carryAnchor,
    badgeSprite,
    badgeCanvas,
    badgeTexture,
    lastBadgeText: '',
  };
}

function updateStaffBadge(
  rig: StaffCharacterRig,
  title: string,
  subtitle: string,
  accentHex: string,
): void {
  const sig = `${title}|${subtitle}`;
  if (sig === rig.lastBadgeText) return;
  rig.lastBadgeText = sig;

  const ctx = rig.badgeCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 280, 76);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
  ctx.beginPath();
  ctx.roundRect(6, 6, 268, 64, 12);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.font = '800 16px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 140, 26);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 140, 50, 248);

  rig.badgeTexture.needsUpdate = true;
}

export class StaffManager {
  public readonly group = new THREE.Group();

  private navigator = new CustomerNavigator();
  private modelFactory: ProductModelFactory;
  private deliveryBoxes: DeliveryBoxManager;
  private shelfStocking: ShelfStockingSystem;
  private checkoutCounter: CheckoutCounter;
  private events: StaffEvents;

  // Salesman / Cashier state
  private cashierHired = false;
  private cashierRig: StaffCharacterRig;
  private cashierActionTimer = 0.6;
  private cashierReachAnim = 0;
  private cashierIdleTime = 0;
  private cashierStatus = 'Not Hired';

  // Restocker / Shelf Arranger state
  private restockerHired = false;
  private restockerRig: StaffCharacterRig;
  private restockerPhase: RestockerPhase = 'idle';
  private restockerWaypoints: THREE.Vector3[] = [];
  private restockerLookTarget = new THREE.Vector3(0, 0, -4);
  private restockerWalkPhase = 0;
  private restockerReachAnim = 0;
  private restockerIdleTime = 0;
  private restockerTimer = 0.5;
  private restockerTargetBoxId: string | null = null;
  private restockerTargetBayId: string | null = null;
  private restockerCarried: {
    productId: ProductId;
    quantity: number;
    maxQuantity: number;
    mesh: THREE.Group;
  } | null = null;
  private restockerStatus = 'Not Hired';

  constructor(
    scene: THREE.Scene,
    modelFactory: ProductModelFactory,
    deliveryBoxes: DeliveryBoxManager,
    shelfStocking: ShelfStockingSystem,
    checkoutCounter: CheckoutCounter,
    events: StaffEvents,
  ) {
    this.group.name = 'SupermarketStaff';
    scene.add(this.group);

    this.modelFactory = modelFactory;
    this.deliveryBoxes = deliveryBoxes;
    this.shelfStocking = shelfStocking;
    this.checkoutCounter = checkoutCounter;
    this.events = events;

    // 1. Salesman / Cashier NPC (Emerald Polo + Dark Apron)
    this.cashierRig = buildStaffRig('cashier', 0x047857, 0x0f172a, 0xe2ae76, 0x171412);
    this.cashierRig.root.position.copy(CASHIER_POS);
    this.cashierRig.root.rotation.y = 0.08;
    this.cashierRig.root.visible = false;
    this.group.add(this.cashierRig.root);

    // 2. Shelf Arranger / Restocker NPC (Cobalt Shirt + Amber High-Vis Vest)
    this.restockerRig = buildStaffRig('restocker', 0x1d4ed8, 0xd97706, 0xc68a53, 0x2b2420);
    this.restockerRig.root.position.copy(RESTOCKER_HOME);
    this.restockerRig.root.rotation.y = 0;
    this.restockerRig.root.visible = false;
    this.group.add(this.restockerRig.root);
  }

  public enableSecondFloor(): void {
    this.navigator.enableSecondFloor();
  }

  public setStaffHired(role: StaffRole, hired: boolean): void {
    if (role === 'cashier') {
      this.cashierHired = hired;
      this.cashierRig.root.visible = hired;
      this.cashierActionTimer = 0.6;
      this.cashierStatus = hired ? 'Ready at Lane 01' : 'Not Hired';
      if (hired) {
        updateStaffBadge(this.cashierRig, 'RAJ · SALESMAN', 'READY AT LANE 01', '#34d399');
      }
    } else {
      if (!hired && this.restockerCarried) {
        // Return any carried items back to the warehouse so no inventory is ever lost
        this.deliveryBoxes.spawnRemainderBox(
          this.restockerCarried.productId,
          this.restockerCarried.quantity,
        );
        this.clearRestockerCarriedVisual();
      }
      this.restockerHired = hired;
      this.restockerRig.root.visible = hired;
      this.restockerPhase = 'idle';
      this.restockerWaypoints = [];
      this.restockerTargetBoxId = null;
      this.restockerTargetBayId = null;
      this.restockerTimer = 0.4;
      this.restockerStatus = hired ? 'Checking Warehouse' : 'Not Hired';
      if (hired) {
        this.restockerRig.root.position.copy(RESTOCKER_HOME);
        updateStaffBadge(this.restockerRig, 'VIKRAM · ARRANGER', 'CHECKING STOCK', '#38bdf8');
      }
    }
  }

  public isCashierHired(): boolean {
    return this.cashierHired;
  }

  public isRestockerHired(): boolean {
    return this.restockerHired;
  }

  public getStaffHUDList(): StaffMemberHUD[] {
    return [
      {
        role: 'cashier',
        name: 'Raj',
        title: 'Salesman & Cashier',
        description:
          'Stands behind Checkout Lane 01, automatically scans every item on the conveyor belt, and collects Cash & Card payments.',
        dailyCost: STAFF_DAILY_WAGE,
        hired: this.cashierHired,
        statusText: this.cashierStatus,
      },
      {
        role: 'restocker',
        name: 'Vikram',
        title: 'Shelf Arranger & Stocker',
        description:
          'Picks up delivery boxes from the Warehouse, walks through Floor 1 & Floor 2 aisles, and neatly arranges products onto shelves.',
        dailyCost: STAFF_DAILY_WAGE,
        hired: this.restockerHired,
        statusText: this.restockerStatus,
      },
    ];
  }

  public update(dt: number, activePlay: boolean, playerInPaymentModal: boolean): void {
    if (!activePlay) return;

    if (this.cashierHired) {
      this.updateCashier(dt, playerInPaymentModal);
    }

    if (this.restockerHired) {
      this.updateRestocker(dt);
    }
  }

  private updateCashier(dt: number, playerInPaymentModal: boolean): void {
    this.cashierIdleTime += dt;

    const hasSession = this.checkoutCounter.hasActiveSession();
    const active = this.checkoutCounter.getActiveCheckoutHUD();

    if (hasSession && active) {
      if (!active.allScanned) {
        const nextStatus = `Scanning ${active.scannedCount}/${active.totalItems}`;
        if (this.cashierStatus !== nextStatus) {
          this.cashierStatus = nextStatus;
          this.events.onRestockerStateChanged();
        }
        updateStaffBadge(
          this.cashierRig,
          'RAJ · SALESMAN',
          `SCANNING ${active.scannedCount}/${active.totalItems}`,
          '#38bdf8',
        );

        this.cashierActionTimer -= dt;
        if (this.cashierActionTimer <= 0) {
          const scan = this.checkoutCounter.scanNextUnscannedItem();
          if (scan.ok) {
            this.cashierReachAnim = 1.0;
            this.events.onSalesmanScannedItem(scan.allScanned, scan.scannedTotal);
            this.cashierActionTimer = scan.allScanned ? 0.9 : 0.72;
          } else {
            this.cashierActionTimer = 0.4;
          }
        }
      } else if (!playerInPaymentModal) {
        const methodLabel = active.paymentMethod === 'cash' ? 'CASH' : 'CARD';
        const nextStatus = `Collecting ${methodLabel} ₹${active.scannedTotal}`;
        if (this.cashierStatus !== nextStatus) {
          this.cashierStatus = nextStatus;
          this.events.onRestockerStateChanged();
        }
        updateStaffBadge(
          this.cashierRig,
          'RAJ · SALESMAN',
          `${methodLabel} · ₹${active.scannedTotal}`,
          '#fbbf24',
        );

        this.cashierActionTimer -= dt;
        if (this.cashierActionTimer <= 0) {
          this.cashierReachAnim = 1.0;
          this.events.onSalesmanCollectPayment();
          this.cashierActionTimer = 0.75;
        }
      }
    } else {
      if (this.cashierStatus !== 'Ready at Lane 01') {
        this.cashierStatus = 'Ready at Lane 01';
        this.events.onRestockerStateChanged();
      }
      updateStaffBadge(this.cashierRig, 'RAJ · SALESMAN', 'READY AT LANE 01', '#34d399');
      this.cashierActionTimer = 0.65;
    }

    // Smooth procedural cashier animation (sweeping arm over scanner / POS + subtle head glance)
    this.cashierReachAnim = THREE.MathUtils.damp(this.cashierReachAnim, 0, 7, dt);
    const breath = Math.sin(this.cashierIdleTime * 2.1) * 0.008;
    this.cashierRig.bodyGroup.position.y = breath;

    const targetYaw = hasSession ? 0.14 : 0.05;
    this.cashierRig.root.rotation.y = THREE.MathUtils.damp(
      this.cashierRig.root.rotation.y,
      targetYaw,
      6,
      dt,
    );

    const headLook = hasSession
      ? Math.sin(this.cashierIdleTime * 3.0) * 0.16
      : Math.sin(this.cashierIdleTime * 1.1) * 0.22;
    this.cashierRig.headGroup.rotation.y = THREE.MathUtils.damp(
      this.cashierRig.headGroup.rotation.y,
      headLook,
      5,
      dt,
    );

    this.cashierRig.rightArmPivot.rotation.x = -0.25 - this.cashierReachAnim * 0.95;
    this.cashierRig.rightArmPivot.rotation.z = -this.cashierReachAnim * 0.28;
    this.cashierRig.leftArmPivot.rotation.x = hasSession
      ? -0.35 - this.cashierReachAnim * 0.25
      : THREE.MathUtils.damp(this.cashierRig.leftArmPivot.rotation.x, -0.06, 6, dt);
  }

  private clearRestockerCarriedVisual(): void {
    if (this.restockerCarried) {
      this.restockerRig.carryAnchor.remove(this.restockerCarried.mesh);
      this.restockerCarried = null;
    }
  }

  private setRestockerStatus(text: string): void {
    if (this.restockerStatus !== text) {
      this.restockerStatus = text;
      this.events.onRestockerStateChanged();
    }
  }

  private updateRestocker(dt: number): void {
    this.restockerIdleTime += dt;
    let isMoving = false;
    let lookTargetYaw: number | null = null;
    const walkSpeed = 2.55;

    // Move along active waypoints (supports Floor 1, Warehouse, Staircase & Floor 2!)
    if (this.restockerWaypoints.length > 0) {
      const nextWp = this.restockerWaypoints[0];
      _step.subVectors(nextWp, this.restockerRig.root.position);
      const dy = _step.y;
      _step.y = 0;
      const dist = _step.length();

      if (dist <= 0.16) {
        this.restockerRig.root.position.set(nextWp.x, nextWp.y, nextWp.z);
        this.restockerWaypoints.shift();
      } else {
        isMoving = true;
        const stepDist = Math.min(dist, walkSpeed * dt);
        const frac = stepDist / dist;
        _step.multiplyScalar(frac);
        this.restockerRig.root.position.x += _step.x;
        this.restockerRig.root.position.y += dy * frac;
        this.restockerRig.root.position.z += _step.z;
        lookTargetYaw = Math.atan2(_step.x, _step.z);
      }
    }

    // State machine once waypoint path completes
    if (this.restockerWaypoints.length === 0) {
      switch (this.restockerPhase) {
        case 'idle': {
          this.restockerTimer -= dt;
          if (this.restockerTimer <= 0) {
            const candidate = this.deliveryBoxes.findAvailableBoxForStocking(
              (pid) => this.shelfStocking.hasBaySpaceForProduct(pid),
              this.restockerRig.root.position,
            );
            if (candidate) {
              this.restockerTargetBoxId = candidate.boxId;
              const def = getProduct(candidate.productId);
              this.setRestockerStatus(`Fetching ${def.shortName}`);
              updateStaffBadge(
                this.restockerRig,
                'VIKRAM · ARRANGER',
                `FETCHING ${def.shortName.toUpperCase()}`,
                '#38bdf8',
              );
              const goal = new THREE.Vector3(
                THREE.MathUtils.clamp(candidate.position.x, -6.5, 6.5),
                candidate.position.y > 1.8 ? 3.8 : 0,
                THREE.MathUtils.clamp(candidate.position.z, -9.8, 5.2),
              );
              this.restockerWaypoints = this.navigator.findPath(
                this.restockerRig.root.position,
                goal,
              );
              this.restockerPhase = 'walking_to_box';
            } else {
              // No stockable boxes — wait quietly near the warehouse entrance
              this.setRestockerStatus('On Standby');
              updateStaffBadge(this.restockerRig, 'VIKRAM · ARRANGER', 'STANDBY · READY', '#94a3b8');
              if (this.restockerRig.root.position.distanceTo(RESTOCKER_HOME) > 0.7) {
                this.restockerWaypoints = this.navigator.findPath(
                  this.restockerRig.root.position,
                  RESTOCKER_HOME,
                );
              }
              this.restockerTimer = 1.25;
            }
          }
          break;
        }

        case 'walking_to_box': {
          const boxId = this.restockerTargetBoxId;
          this.restockerTargetBoxId = null;
          const claimed = boxId ? this.deliveryBoxes.staffClaimBox(boxId) : null;
          if (!claimed) {
            this.restockerPhase = 'idle';
            this.restockerTimer = 0.35;
            break;
          }

          const mesh = this.modelFactory.createDeliveryBoxMesh(claimed.productId, claimed.quantity);
          mesh.scale.setScalar(0.86);
          this.restockerRig.carryAnchor.add(mesh);
          this.restockerCarried = {
            productId: claimed.productId,
            quantity: claimed.quantity,
            maxQuantity: claimed.maxQuantity,
            mesh,
          };

          this.assignRestockerToShelf();
          break;
        }

        case 'walking_to_shelf': {
          this.restockerPhase = 'stocking';
          this.restockerTimer = 0.25;
          break;
        }

        case 'stocking': {
          lookTargetYaw = Math.atan2(
            this.restockerLookTarget.x - this.restockerRig.root.position.x,
            this.restockerLookTarget.z - this.restockerRig.root.position.z,
          );

          this.restockerTimer -= dt;
          if (this.restockerTimer <= 0) {
            if (!this.restockerCarried || !this.restockerTargetBayId) {
              this.restockerPhase = 'idle';
              this.restockerTimer = 0.4;
              break;
            }

            const def = getProduct(this.restockerCarried.productId);
            const stocked = this.shelfStocking.stockOneUnit(
              this.restockerTargetBayId,
              this.restockerCarried.productId,
            );

            if (stocked.ok) {
              this.restockerCarried.quantity -= 1;
              this.restockerReachAnim = 1.0;
              this.modelFactory.syncDeliveryBoxContents(
                this.restockerCarried.mesh,
                this.restockerCarried.productId,
                this.restockerCarried.quantity,
              );

              const boxEmpty = this.restockerCarried.quantity <= 0;
              this.events.onRestockerPlacedUnit(def.name, boxEmpty);

              if (boxEmpty) {
                this.clearRestockerCarriedVisual();
                this.restockerTargetBayId = null;
                this.restockerPhase = 'idle';
                this.restockerTimer = 0.45;
              } else {
                this.setRestockerStatus(
                  `Arranging ${def.shortName} (${this.restockerCarried.quantity} left)`,
                );
                updateStaffBadge(
                  this.restockerRig,
                  'VIKRAM · ARRANGER',
                  `STOCKING ${def.shortName.toUpperCase()} (${this.restockerCarried.quantity})`,
                  '#4ade80',
                );
                this.restockerTimer = 0.44;
              }
            } else {
              // This bay filled up (or changed) — automatically find the next open bay for leftover units
              this.assignRestockerToShelf();
            }
          }
          break;
        }

        case 'returning_remainder': {
          if (this.restockerCarried) {
            this.deliveryBoxes.spawnRemainderBox(
              this.restockerCarried.productId,
              this.restockerCarried.quantity,
            );
            this.clearRestockerCarriedVisual();
          }
          this.restockerPhase = 'idle';
          this.restockerTimer = 1.6;
          break;
        }
      }
    }

    // Smooth procedural walk, box carry & shelf placement animations
    if (lookTargetYaw !== null) {
      let diff = lookTargetYaw - this.restockerRig.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.restockerRig.root.rotation.y += diff * (1 - Math.exp(-10 * dt));
    }

    const carrying = this.restockerCarried !== null;
    this.restockerReachAnim = THREE.MathUtils.damp(this.restockerReachAnim, 0, 8, dt);

    if (isMoving) {
      this.restockerWalkPhase += dt * (walkSpeed * 4.4);
      const swing = Math.sin(this.restockerWalkPhase) * 0.54;
      this.restockerRig.leftLegPivot.rotation.x = swing;
      this.restockerRig.rightLegPivot.rotation.x = -swing;
      this.restockerRig.bodyGroup.position.y = Math.abs(Math.sin(this.restockerWalkPhase)) * 0.036;
      if (carrying) {
        this.restockerRig.leftArmPivot.rotation.x = -0.88 + Math.sin(this.restockerWalkPhase) * 0.04;
        this.restockerRig.rightArmPivot.rotation.x = -0.88 - Math.sin(this.restockerWalkPhase) * 0.04;
      } else {
        this.restockerRig.leftArmPivot.rotation.x = -swing * 0.6;
        this.restockerRig.rightArmPivot.rotation.x = swing * 0.6;
      }
      this.restockerRig.headGroup.rotation.y = THREE.MathUtils.damp(
        this.restockerRig.headGroup.rotation.y,
        0,
        8,
        dt,
      );
    } else {
      this.restockerRig.leftLegPivot.rotation.x = THREE.MathUtils.damp(
        this.restockerRig.leftLegPivot.rotation.x,
        0,
        10,
        dt,
      );
      this.restockerRig.rightLegPivot.rotation.x = THREE.MathUtils.damp(
        this.restockerRig.rightLegPivot.rotation.x,
        0,
        10,
        dt,
      );
      this.restockerRig.bodyGroup.position.y = THREE.MathUtils.damp(
        this.restockerRig.bodyGroup.position.y,
        0,
        10,
        dt,
      );
      const glance = Math.sin(this.restockerIdleTime * 1.3) * 0.14;
      this.restockerRig.headGroup.rotation.y = THREE.MathUtils.damp(
        this.restockerRig.headGroup.rotation.y,
        glance,
        4,
        dt,
      );

      if (carrying) {
        this.restockerRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
          this.restockerRig.leftArmPivot.rotation.x,
          -0.86,
          10,
          dt,
        );
        this.restockerRig.rightArmPivot.rotation.x = -0.86 - this.restockerReachAnim * 0.55;
      } else {
        this.restockerRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
          this.restockerRig.leftArmPivot.rotation.x,
          0,
          8,
          dt,
        );
        this.restockerRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
          this.restockerRig.rightArmPivot.rotation.x,
          0,
          8,
          dt,
        );
      }
    }
  }

  private assignRestockerToShelf(): void {
    if (!this.restockerCarried) {
      this.restockerPhase = 'idle';
      this.restockerTimer = 0.4;
      return;
    }

    const def = getProduct(this.restockerCarried.productId);
    const target = this.shelfStocking.findBestStockTargetForProduct(
      this.restockerCarried.productId,
    );

    if (!target) {
      // Every compatible shelf bay is full — return leftover box neatly to Warehouse!
      this.restockerTargetBayId = null;
      this.setRestockerStatus('Shelves Full · Returning Box');
      updateStaffBadge(this.restockerRig, 'VIKRAM · ARRANGER', 'RETURNING TO STORAGE', '#fbbf24');
      this.restockerWaypoints = this.navigator.findPath(
        this.restockerRig.root.position,
        new THREE.Vector3(-3.2, 0, -8.4),
      );
      this.restockerPhase = 'returning_remainder';
      return;
    }

    this.restockerTargetBayId = target.bayId;
    this.restockerLookTarget.set(target.lookX, target.standY, target.lookZ);
    this.setRestockerStatus(`Arranging ${def.shortName} (${this.restockerCarried.quantity})`);
    updateStaffBadge(
      this.restockerRig,
      'VIKRAM · ARRANGER',
      `CARRYING ${def.shortName.toUpperCase()} (${this.restockerCarried.quantity})`,
      '#4ade80',
    );
    this.restockerWaypoints = this.navigator.findPath(
      this.restockerRig.root.position,
      new THREE.Vector3(target.standX, target.standY, target.standZ),
    );
    this.restockerPhase = 'walking_to_shelf';
  }

  public dispose(): void {
    this.clearRestockerCarriedVisual();
    this.cashierRig.badgeTexture.dispose();
    (this.cashierRig.badgeSprite.material as THREE.Material).dispose();
    this.restockerRig.badgeTexture.dispose();
    (this.restockerRig.badgeSprite.material as THREE.Material).dispose();
  }
}
