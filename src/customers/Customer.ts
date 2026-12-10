import * as THREE from 'three';
import type { ProductModelFactory } from '../products/ProductModels';
import type { PaymentMethod, ProductId } from '../types/game';

export type CustomerState =
  | 'entering'
  | 'walking_to_shelf'
  | 'browsing_shelf'
  | 'walking_to_queue'
  | 'queuing'
  | 'checking_out'
  | 'leaving';

export interface CustomerProfile {
  id: string;
  name: string;
  shoppingList: ProductId[];
  budget: number;
  walkSpeed: number;
  maxPatience: number;
  priceTolerance: number;
  paymentMethod: PaymentMethod;
  heightScale: number;
}

export interface CustomerBasketItem {
  productId: ProductId;
  price: number;
}

const SHIRT_COLORS = [
  0x1d4ed8, 0x047857, 0xc2410c, 0x6d28d9,
  0xbe185d, 0x0f766e, 0xb91c1c, 0x334155,
];
const ACCENT_SHIRTS = [0xf8fafc, 0xfef3c7, 0xe0f2fe, 0xf1f5f9];
const PANTS_COLORS = [0x1e293b, 0x273449, 0x3f3f46, 0x1e3a5f, 0x44403c];
const SKIN_TONES = [0xf2c591, 0xe2ae76, 0xc68a53, 0x996138, 0xf7d5b2];
const HAIR_COLORS = [0x171412, 0x382214, 0x57371f, 0x2b2420, 0x6e4726];
const SHOE_COLORS = [0x1f2937, 0x334155, 0x7c2d12, 0x1e3a5f];

export class CustomerNPC {
  public readonly profile: CustomerProfile;
  public readonly group = new THREE.Group();
  public state: CustomerState = 'entering';

  public waypoints: THREE.Vector3[] = [];
  public currentListIndex = 0;
  public targetBayId: string | null = null;
  public targetLookPos = new THREE.Vector3();
  public browseTimer = 0;
  public queueSlotIndex = -1;
  public patienceLeft: number;
  public basket: CustomerBasketItem[] = [];
  public basketTotal = 0;
  public beltPlaced = false;
  public unhappy = false;

  // Articulated anatomical limb pivots
  private leftLegPivot: THREE.Group;
  private rightLegPivot: THREE.Group;
  private leftArmPivot: THREE.Group;
  private rightArmPivot: THREE.Group;
  private headGroup: THREE.Group;
  private bodyGroup: THREE.Group;
  private basketGroup: THREE.Group;
  private basketContents: THREE.Group;
  private carryBagGroup: THREE.Group;

  // Floating reaction / patience sprite
  private badgeSprite: THREE.Sprite;
  private badgeCanvas: HTMLCanvasElement;
  private badgeTexture: THREE.CanvasTexture;
  private badgeTimer = 0;
  private lastPatiencePct = -1;

  private walkPhase = 0;
  private reachAnim = 0;
  private idleTime = Math.random() * 6;
  private modelFactory: ProductModelFactory;

  constructor(
    profile: CustomerProfile,
    spawnPos: THREE.Vector3,
    modelFactory: ProductModelFactory,
    seed: number,
  ) {
    this.profile = profile;
    this.patienceLeft = profile.maxPatience;
    this.modelFactory = modelFactory;

    this.group.name = `Customer_${profile.id}`;
    this.group.position.copy(spawnPos);

    const shirtMat = new THREE.MeshStandardMaterial({
      color: SHIRT_COLORS[seed % SHIRT_COLORS.length],
      roughness: 0.78,
      metalness: 0.04,
    });
    const innerShirtMat = new THREE.MeshStandardMaterial({
      color: ACCENT_SHIRTS[(seed * 2) % ACCENT_SHIRTS.length],
      roughness: 0.75,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: PANTS_COLORS[(seed * 3) % PANTS_COLORS.length],
      roughness: 0.85,
      metalness: 0.03,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.45,
      metalness: 0.25,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: SKIN_TONES[(seed * 5) % SKIN_TONES.length],
      roughness: 0.56,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: HAIR_COLORS[(seed * 7) % HAIR_COLORS.length],
      roughness: 0.72,
      metalness: 0.08,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: SHOE_COLORS[(seed * 4) % SHOE_COLORS.length],
      roughness: 0.52,
      metalness: 0.1,
    });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });

    // Soft grounded contact shadow
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.35, 18),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.012;
    this.group.add(shadowDisc);

    // Body container scaled naturally for human height variety
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.scale.setScalar(profile.heightScale);
    this.group.add(this.bodyGroup);

    // 1. Sculpted Anatomical Legs (Capsule thighs/calves + rounded sneakers with white soles)
    this.leftLegPivot = this.buildAnatomicalLeg(-0.105, pantsMat, shoeMat, soleMat);
    this.rightLegPivot = this.buildAnatomicalLeg(0.105, pantsMat, shoeMat, soleMat);
    this.bodyGroup.add(this.leftLegPivot, this.rightLegPivot);

    // 2. Sculpted Pelvis & Waist Belt
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.18, 0.16, 14), pantsMat);
    pelvis.scale.set(1.08, 1, 0.72);
    pelvis.position.y = 0.86;
    pelvis.castShadow = true;
    this.bodyGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.045, 14), beltMat);
    belt.scale.set(1.09, 1, 0.74);
    belt.position.y = 0.935;
    this.bodyGroup.add(belt);

    // 3. Contoured Human Torso (tapered chest + rounded shoulder yoke + open collar/shirt V)
    const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.16, 0.24, 16), shirtMat);
    lowerTorso.scale.set(1.12, 1, 0.72);
    lowerTorso.position.y = 1.07;
    lowerTorso.castShadow = true;

    const upperChest = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.185, 0.24, 16), shirtMat);
    upperChest.scale.set(1.18, 1, 0.74);
    upperChest.position.y = 1.27;
    upperChest.castShadow = true;

    // Rounded shoulder caps for organic silhouette
    const shoulderGeo = new THREE.SphereGeometry(0.088, 12, 10);
    const shoulderL = new THREE.Mesh(shoulderGeo, shirtMat);
    shoulderL.position.set(-0.215, 1.345, 0);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.215;

    // Inner V-neck collar shirt accent
    const shirtV = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.11, 12), innerShirtMat);
    shirtV.position.set(0, 1.375, 0.04);
    shirtV.scale.set(1.0, 1, 0.75);

    this.bodyGroup.add(lowerTorso, upperChest, shoulderL, shoulderR, shirtV);

    // 4. Sculpted Neck & Oval Head with Facial Features + Hair Styles
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.42, 0);
    this.bodyGroup.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.1, 12), skinMat);
    neck.position.y = 0.03;
    this.headGroup.add(neck);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 14), skinMat);
    skull.scale.set(0.92, 1.08, 0.96);
    skull.position.y = 0.17;
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Subtle nose & ears for authentic profile silhouette
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.042, 8), skinMat);
    nose.rotation.x = Math.PI / 2.2;
    nose.position.set(0, 0.165, 0.124);
    const earGeo = new THREE.SphereGeometry(0.024, 8, 8);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.55, 1.0, 0.75);
    earL.position.set(-0.118, 0.168, -0.005);
    const earR = earL.clone();
    earR.position.x = 0.118;
    this.headGroup.add(nose, earL, earR);

    // Expressive eyes (white sclera + dark iris + eyebrows)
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
      this.headGroup.add(sclera, pupil, brow);
    }

    // Multi-style sculpted hair crown (0: cropped fade, 1: wavy bob, 2: bun/ponytail)
    const hairStyle = seed % 3;
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairCrown.scale.set(0.95, 1.06, 1.0);
    hairCrown.position.set(0, 0.175, -0.006);
    this.headGroup.add(hairCrown);

    if (hairStyle === 1) {
      const sideHairL = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.12, 6, 8), hairMat);
      sideHairL.position.set(-0.105, 0.145, -0.025);
      const sideHairR = sideHairL.clone();
      sideHairR.position.x = 0.105;
      const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.15, 12), hairMat);
      backHair.position.set(0, 0.13, -0.045);
      this.headGroup.add(sideHairL, sideHairR, backHair);
    } else if (hairStyle === 2) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), hairMat);
      bun.position.set(0, 0.225, -0.135);
      this.headGroup.add(bun);
    } else {
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.05), hairMat);
      fringe.position.set(0, 0.258, 0.085);
      this.headGroup.add(fringe);
    }

    // 5. Smooth Sculpted Capsule Arms & Rounded Hands
    this.leftArmPivot = this.buildAnatomicalArm(-0.245, shirtMat, skinMat);
    this.rightArmPivot = this.buildAnatomicalArm(0.245, shirtMat, skinMat);
    this.bodyGroup.add(this.leftArmPivot, this.rightArmPivot);

    // 6. Detailed 3D Green Shopping Basket carried by right hand
    this.basketGroup = new THREE.Group();
    this.basketGroup.position.set(0.02, -0.58, 0.07);
    const basketGreen = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.42,
      metalness: 0.06,
    });
    const handleDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });

    const bBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.24), basketGreen);
    const bFront = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.022), basketGreen);
    bFront.position.set(0, 0.085, 0.115);
    const bBack = bFront.clone();
    bBack.position.z = -0.115;
    const bLeft = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 0.23), basketGreen);
    bLeft.position.set(-0.16, 0.085, 0);
    const bRight = bLeft.clone();
    bRight.position.x = 0.16;
    const bRim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.024, 0.26), handleDark);
    bRim.position.y = 0.175;
    const bHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), handleDark);
    bHandle.rotation.z = Math.PI / 2;
    bHandle.position.set(0, 0.23, 0);

    this.basketContents = new THREE.Group();
    this.basketGroup.add(bBase, bFront, bBack, bLeft, bRight, bRim, bHandle, this.basketContents);
    this.basketGroup.visible = false;
    this.rightArmPivot.add(this.basketGroup);

    // Paper grocery bag carried after completing checkout!
    this.carryBagGroup = new THREE.Group();
    this.carryBagGroup.position.set(0.02, -0.56, 0.05);
    const bagPaper = new THREE.MeshStandardMaterial({ color: 0xd2a679, roughness: 0.88 });
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.16), bagPaper);
    bagBody.position.y = 0.04;
    bagBody.castShadow = true;
    const bagHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.008, 6, 12, Math.PI),
      bagPaper,
    );
    bagHandle.position.y = 0.2;
    this.carryBagGroup.add(bagBody, bagHandle);
    this.carryBagGroup.visible = false;
    this.rightArmPivot.add(this.carryBagGroup);

    // 7. Floating reaction / patience indicator sprite
    this.badgeCanvas = document.createElement('canvas');
    this.badgeCanvas.width = 256;
    this.badgeCanvas.height = 80;
    this.badgeTexture = new THREE.CanvasTexture(this.badgeCanvas);
    this.badgeTexture.colorSpace = THREE.SRGBColorSpace;
    this.badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.badgeTexture,
        transparent: true,
        depthTest: true,
      }),
    );
    this.badgeSprite.position.set(0, 2.08 * profile.heightScale, 0);
    this.badgeSprite.scale.set(0.98, 0.31, 1);
    this.badgeSprite.visible = false;
    this.group.add(this.badgeSprite);
  }

  private buildAnatomicalLeg(
    x: number,
    pantsMat: THREE.Material,
    shoeMat: THREE.Material,
    soleMat: THREE.Material,
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.8, 0);

    // Tapered thigh & calf
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.38, 12), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.054, 0.36, 12), pantsMat);
    calf.position.y = -0.54;
    calf.castShadow = true;

    // Sculpted sneaker (rounded upper + crisp white rubber sole)
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 6, 10), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.position.set(0, -0.745, 0.038);
    shoeUpper.scale.set(1.05, 1.0, 0.82);
    shoeUpper.castShadow = true;

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.026, 0.21), soleMat);
    sole.position.set(0, -0.785, 0.038);

    pivot.add(thigh, calf, shoeUpper, sole);
    return pivot;
  }

  private buildAnatomicalArm(
    x: number,
    shirtMat: THREE.Material,
    skinMat: THREE.Material,
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.33, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 10), shirtMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.22, 6, 10), skinMat);
    forearm.position.y = -0.39;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.53;

    pivot.add(upperArm, forearm, hand);
    return pivot;
  }

  public setBasketVisible(visible: boolean): void {
    this.basketGroup.visible = visible;
    if (visible) this.carryBagGroup.visible = false;
  }

  public setCarryBagVisible(visible: boolean): void {
    this.carryBagGroup.visible = visible;
    if (visible) this.basketGroup.visible = false;
  }

  public addItemToBasket(productId: ProductId, price: number): void {
    this.basket.push({ productId, price });
    this.basketTotal += price;
    this.reachAnim = 1.0;

    const idx = this.basket.length - 1;
    if (idx < 6) {
      const mini = this.modelFactory.createProductMesh(productId);
      mini.scale.setScalar(0.54);
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      mini.position.set((col - 1) * 0.088, 0.025, (row - 0.5) * 0.088);
      this.basketContents.add(mini);
    }
  }

  public clearVisualBasketItems(): void {
    while (this.basketContents.children.length > 0) {
      this.basketContents.remove(this.basketContents.children[0]);
    }
  }

  public showReaction(text: string, bgColor: string, duration = 2.4): void {
    const ctx = this.badgeCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 80);

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(8, 12, 240, 56, 12);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 41);

    this.badgeTexture.needsUpdate = true;
    this.badgeSprite.visible = true;
    this.badgeTimer = duration;
    this.lastPatiencePct = -1;
  }

  public showQueuePatienceBar(ratio: number, isFront: boolean, subtitle?: string): void {
    const pct = Math.max(0, Math.min(100, Math.round(ratio * 20) * 5));
    const labelText =
      subtitle ?? (isFront ? `SCAN ITEMS · ₹${this.basketTotal}` : 'WAITING IN LINE');
    if (pct === this.lastPatiencePct && this.badgeSprite.visible && this.badgeTimer <= 0 && !subtitle) {
      return;
    }
    this.lastPatiencePct = pct;

    const ctx = this.badgeCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 80);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 60, 12);
    ctx.fill();

    ctx.fillStyle = isFront ? '#4ade80' : '#e2e8f0';
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 128, 28);

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(26, 46, 204, 12, 6);
    ctx.fill();

    const barColor = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(26, 46, Math.max(8, 204 * ratio), 12, 6);
    ctx.fill();

    this.badgeTexture.needsUpdate = true;
    this.badgeSprite.visible = true;
  }

  public hideBadge(): void {
    this.badgeSprite.visible = false;
    this.badgeTimer = 0;
  }

  public updateAnimation(dt: number, isMoving: boolean, lookTargetYaw: number | null): void {
    this.idleTime += dt;

    if (lookTargetYaw !== null) {
      let diff = lookTargetYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * (1 - Math.exp(-9 * dt));
    }

    if (isMoving) {
      this.walkPhase += dt * (this.profile.walkSpeed * 4.5);
      const swing = Math.sin(this.walkPhase) * 0.52;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.6;
      const holding = this.basketGroup.visible || this.carryBagGroup.visible;
      this.rightArmPivot.rotation.x = holding ? -0.24 + swing * 0.12 : swing * 0.6;
      this.bodyGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.036;
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 8, dt);
    } else {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 10, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 10, dt);
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, 0, 10, dt);

      // Subtle natural head glance while browsing shelves or waiting in queue
      const glance = Math.sin(this.idleTime * 1.4) * 0.14;
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, glance, 4, dt);

      if (this.reachAnim > 0.01) {
        this.reachAnim = THREE.MathUtils.damp(this.reachAnim, 0, 6, dt);
        this.leftArmPivot.rotation.x = -this.reachAnim * 1.15;
      } else {
        this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0, 8, dt);
      }
      const holding = this.basketGroup.visible || this.carryBagGroup.visible;
      const restRight = holding ? -0.2 : 0;
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        this.rightArmPivot.rotation.x,
        restRight,
        8,
        dt,
      );
    }

    if (this.badgeTimer > 0) {
      this.badgeTimer -= dt;
      if (this.badgeTimer <= 0 && this.state !== 'queuing' && this.state !== 'checking_out') {
        this.badgeSprite.visible = false;
      }
    }
  }

  public dispose(): void {
    this.badgeTexture.dispose();
    (this.badgeSprite.material as THREE.Material).dispose();
  }
}
