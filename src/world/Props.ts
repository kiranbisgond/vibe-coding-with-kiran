import * as THREE from 'three';
import type { TextureFactory } from '../core/TextureFactory';
import type { AABBCollider, InteractableTarget } from '../types/game';

export class SupermarketProps {
  public readonly group = new THREE.Group();
  private scannerBeam: THREE.Mesh;
  private scannerFlashTimer = 0;

  // Live updatable 3D POS Register LCD screen + Dual-Sided Pole Price Display
  private posCanvas: HTMLCanvasElement;
  private posTexture: THREE.CanvasTexture;
  private poleCanvas: HTMLCanvasElement;
  private poleTexture: THREE.CanvasTexture;
  private pcCanvas: HTMLCanvasElement;
  private pcTexture: THREE.CanvasTexture;
  private baggingBagMesh: THREE.Group;

  private shopName = 'FRESH MART';
  private lastLines: { name: string; price: number }[] = [];
  private lastTotal = 0;
  private lastStatus = 'IDLE · READY TO SCAN';
  private lastHighlight = false;

  constructor(
    _textures: TextureFactory,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
  ) {
    this.group.name = 'SupermarketProps';

    this.posCanvas = document.createElement('canvas');
    this.posCanvas.width = 512;
    this.posCanvas.height = 320;
    this.posTexture = new THREE.CanvasTexture(this.posCanvas);
    this.posTexture.colorSpace = THREE.SRGBColorSpace;

    this.poleCanvas = document.createElement('canvas');
    this.poleCanvas.width = 384;
    this.poleCanvas.height = 144;
    this.poleTexture = new THREE.CanvasTexture(this.poleCanvas);
    this.poleTexture.colorSpace = THREE.SRGBColorSpace;

    this.pcCanvas = document.createElement('canvas');
    this.pcCanvas.width = 512;
    this.pcCanvas.height = 320;
    this.pcTexture = new THREE.CanvasTexture(this.pcCanvas);
    this.pcTexture.colorSpace = THREE.SRGBColorSpace;

    this.baggingBagMesh = new THREE.Group();

    // 1. Checkout Counter (Front-left area near entrance/exit)
    this.scannerBeam = this.buildCheckoutCounter(-4.4, 3.6, colliders, interactables);
    this.updateRegisterScreen([], 0, 'IDLE · READY TO SCAN', false);

    // 2. Supplier Computer Desk (Back-left corner near warehouse doorway)
    this.buildSupplierComputerDesk(-6.2, -4.6, colliders, interactables);
    this.updateComputerScreen(5000, 1);

    // 3. Nested Shopping Carts + Shopping Basket Stack (Front-right entry vestibule)
    this.buildShoppingCartsRow(5.6, 4.6, colliders);
    this.buildShoppingBasketStack(3.5, 4.85, colliders, interactables);
  }

  public setShopName(name: string): void {
    this.shopName = (name.trim() || 'FRESH MART').toUpperCase().slice(0, 22);
    this.updateRegisterScreen(
      this.lastLines,
      this.lastTotal,
      this.lastStatus,
      this.lastHighlight,
    );
  }

  public updateComputerScreen(balance: number, level: number): void {
    const ctx = this.pcCanvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 512, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${this.shopName} · MANAGEMENT PC`, 20, 29, 472);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(22, 78, 224, 108);
    ctx.fillRect(266, 78, 224, 108);
    ctx.fillRect(22, 204, 468, 92);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('STORE BALANCE', 38, 108);
    ctx.fillText('STORE LEVEL', 282, 108);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 32px "JetBrains Mono", monospace';
    ctx.fillText(`₹${balance.toLocaleString('en-IN')}`, 38, 152, 195);
    ctx.fillStyle = '#facc15';
    ctx.fillText(`LVL ${level}`, 282, 152);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Order Stock · Set Prices · Buy 2nd Floor & Racks', 34, 250, 444);

    this.pcTexture.needsUpdate = true;
  }

  public updateRegisterScreen(
    lines: { name: string; price: number }[],
    total: number,
    statusText: string,
    highlightReady = false,
  ): void {
    this.lastLines = lines;
    this.lastTotal = total;
    this.lastStatus = statusText;
    this.lastHighlight = highlightReady;

    // 1. Main Cashier POS Touchscreen LCD
    const ctx = this.posCanvas.getContext('2d')!;
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, 512, 320);

    // Bright high-contrast header bar
    ctx.fillStyle = highlightReady ? '#d97706' : '#15803d';
    ctx.fillRect(0, 0, 512, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${this.shopName.slice(0, 12)} · POS`, 18, 29);

    ctx.textAlign = 'right';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(statusText, 494, 29);

    // Scanned items receipt list
    ctx.fillStyle = '#172336';
    ctx.fillRect(16, 68, 480, 150);

    ctx.textAlign = 'left';
    if (lines.length === 0) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Aim at belt products & press [E]', 32, 128);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Items scan automatically into bag', 32, 162);
    } else {
      const visible = lines.slice(-4);
      visible.forEach((line, idx) => {
        const y = 93 + idx * 33;
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(line.name, 30, y, 335);

        ctx.fillStyle = '#38bdf8';
        ctx.font = '800 22px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`₹${line.price}`, 480, y);
      });
    }

    // Running Total Bar
    ctx.fillStyle = '#020617';
    ctx.fillRect(16, 228, 480, 78);
    ctx.strokeStyle = highlightReady ? '#fbbf24' : '#22c55e';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 230, 476, 74);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TOTAL DUE', 32, 268);

    ctx.textAlign = 'right';
    ctx.fillStyle = highlightReady ? '#fbbf24' : '#4ade80';
    ctx.font = '800 46px "JetBrains Mono", monospace';
    ctx.fillText(`₹${total.toFixed(0)}`, 480, 268);

    this.posTexture.needsUpdate = true;

    // 2. Raised Dual-Sided Counter Pole LED Display (visible from aisles & customer side!)
    const pCtx = this.poleCanvas.getContext('2d')!;
    pCtx.fillStyle = '#020617';
    pCtx.fillRect(0, 0, 384, 144);
    pCtx.strokeStyle = highlightReady ? '#f59e0b' : '#22c55e';
    pCtx.lineWidth = 6;
    pCtx.strokeRect(4, 4, 376, 136);

    pCtx.fillStyle = highlightReady ? '#fbbf24' : '#38bdf8';
    pCtx.font = '700 24px "JetBrains Mono", monospace';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.fillText(statusText, 192, 38, 356);

    pCtx.fillStyle = highlightReady ? '#fde68a' : '#4ade80';
    pCtx.font = '800 62px "JetBrains Mono", monospace';
    pCtx.fillText(`₹${total.toFixed(0)}`, 192, 98);

    this.poleTexture.needsUpdate = true;
  }

  public setBaggingBagVisible(visible: boolean): void {
    this.baggingBagMesh.visible = visible;
  }

  private buildCheckoutCounter(
    x: number,
    z: number,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
  ): THREE.Mesh {
    const counter = new THREE.Group();
    counter.position.set(x, 0, z);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.28,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.38,
      metalness: 0.15,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.22,
      metalness: 0.85,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
      metalness: 0.1,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.88, 1.05), bodyMat);
    base.position.y = 0.44;
    base.castShadow = true;
    base.receiveShadow = true;
    counter.add(base);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.14, 1.07), trimMat);
    stripe.position.y = 0.72;
    counter.add(stripe);

    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.05, 1.12), steelMat);
    topDeck.position.y = 0.905;
    topDeck.receiveShadow = true;
    counter.add(topDeck);

    // Conveyor belt + subtle metallic side guide rails
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.03, 0.58), beltMat);
    belt.position.set(0.45, 0.935, 0.14);
    counter.add(belt);

    // Flatbed barcode scanner glass window + glowing green ready border
    const scannerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.024, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.5 }),
    );
    scannerGlass.position.set(-0.56, 0.938, 0.12);
    counter.add(scannerGlass);

    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.5, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff1e38,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.rotation.x = Math.PI;
    beam.position.set(-0.56, 1.18, 0.12);
    counter.add(beam);

    // Open brown paper grocery bag in the bagging zone (left end of counter)
    const bagPaper = new THREE.MeshStandardMaterial({ color: 0xd2a679, roughness: 0.88 });
    const bagW = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.22), bagPaper);
    bagW.position.y = 0.17;
    bagW.castShadow = true;
    const bagRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.33, 0.04, 0.23),
      new THREE.MeshStandardMaterial({ color: 0xb88b5a, roughness: 0.9 }),
    );
    bagRim.position.y = 0.34;
    this.baggingBagMesh.add(bagW, bagRim);
    this.baggingBagMesh.position.set(-1.12, 0.93, 0.15);
    this.baggingBagMesh.visible = false;
    counter.add(this.baggingBagMesh);

    // POS Register Stand & Properly Oriented Self-Lit Monitor angled directly toward cashier
    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.42, 10), steelMat);
    standPole.position.set(-0.85, 1.12, -0.26);
    counter.add(standPole);

    const monitorGroup = new THREE.Group();
    monitorGroup.position.set(-0.85, 1.42, -0.26);
    // Face directly toward cashier standing behind conveyor belt (around local +X, -Z) and tilt slightly upward
    monitorGroup.rotation.order = 'YXZ';
    monitorGroup.rotation.y = Math.PI - 0.36;
    monitorGroup.rotation.x = -0.16;

    const monitorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.43, 0.048), bodyMat);
    monitorGroup.add(monitorHousing);

    // Self-lit LCD sits cleanly proud on local +Z face (never clipped by housing!)
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.60, 0.37),
      new THREE.MeshBasicMaterial({
        map: this.posTexture,
        toneMapped: false,
      }),
    );
    screenMesh.position.z = 0.026;
    monitorGroup.add(screenMesh);
    counter.add(monitorGroup);

    // Raised Dual-Sided Pole Price Display (visible from both cashier side AND customer side!)
    const polePost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 8), steelMat);
    polePost.position.set(-0.42, 1.24, -0.34);
    const poleHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.17, 0.055), bodyMat);
    poleHead.position.set(-0.42, 1.58, -0.34);
    const poleMat = new THREE.MeshBasicMaterial({ map: this.poleTexture, toneMapped: false });
    const poleFaceCashier = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.14), poleMat);
    poleFaceCashier.position.set(-0.42, 1.58, -0.372);
    poleFaceCashier.rotation.y = Math.PI;
    const poleFaceCustomer = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.14), poleMat);
    poleFaceCustomer.position.set(-0.42, 1.58, -0.308);
    counter.add(polePost, poleHead, poleFaceCashier, poleFaceCustomer);

    // Cash drawer
    const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.38), bodyMat);
    drawer.position.set(-0.85, 0.98, -0.28);
    counter.add(drawer);

    // Contactless Card Terminal on customer side
    const cardReader = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.09), bodyMat);
    cardReader.position.set(-0.32, 1.02, 0.44);
    cardReader.rotation.x = -0.45;
    counter.add(cardReader);

    const lanePole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 8), steelMat);
    lanePole.position.set(1.36, 1.72, -0.38);
    const laneCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x16a34a,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      }),
    );
    laneCube.position.set(1.36, 2.58, -0.38);
    counter.add(lanePole, laneCube);

    this.group.add(counter);

    colliders.push({
      id: 'checkout_counter_1',
      minX: x - 1.56,
      maxX: x + 1.56,
      minZ: z - 0.6,
      maxZ: z + 0.6,
      minY: 0,
      maxY: 3.4,
    });

    // Dedicated register/payment proxy positioned strictly over the POS Monitor & Cash Drawer
    // (X = -5.3, Z = 3.32) so it NEVER blocks raycasting against products sitting on the conveyor belt!
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.95, 0.72),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.set(x - 0.88, 1.2, z - 0.22);
    proxy.layers.set(1);
    this.group.add(proxy);

    interactables.push({
      id: 'checkout_register_1',
      type: 'checkout',
      label: 'POS Register & Payment Terminal',
      actionText: 'Collect Payment',
      subText: 'Scan belt items first, then interact here to take Cash/Card',
      proxyMesh: proxy,
      highlightRoot: counter,
      maxDistance: 3.1,
    });

    return beam;
  }

  private buildSupplierComputerDesk(
    x: number,
    z: number,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
  ): void {
    const desk = new THREE.Group();
    desk.position.set(x, 0, z);

    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb98d5e, roughness: 0.72 });
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.72,
    });
    const plasticDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 });

    // Tabletop
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.06, 0.82), oakMat);
    top.position.y = 0.78;
    top.castShadow = true;
    top.receiveShadow = true;
    desk.add(top);

    // 4 Steel legs + modesty panel
    for (const lx of [-0.74, 0.74]) {
      for (const lz of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.76, 0.055), legMat);
        leg.position.set(lx, 0.38, lz);
        leg.castShadow = true;
        desk.add(leg);
      }
    }

    // Widescreen Supplier Computer Monitor
    const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), legMat);
    monitorStand.position.set(0, 0.825, -0.18);
    const monitorNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.05), legMat);
    monitorNeck.position.set(0, 0.93, -0.22);
    const monitorCase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.46, 0.045), plasticDark);
    monitorCase.position.set(0, 1.14, -0.18);
    monitorCase.castShadow = true;

    const monitorScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.4),
      new THREE.MeshBasicMaterial({
        map: this.pcTexture,
        toneMapped: false,
      }),
    );
    monitorScreen.position.set(0, 1.14, -0.154);

    // Keyboard & Mouse
    const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.15), plasticDark);
    keyboard.position.set(-0.06, 0.825, 0.12);
    const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.025, 0.1), plasticDark);
    mouse.position.set(0.26, 0.825, 0.12);

    // Desktop PC tower underneath
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.44), plasticDark);
    tower.position.set(0.55, 0.24, -0.1);
    const powerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.025, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1 }),
    );
    powerLed.position.set(0.55, 0.4, 0.125);

    desk.add(monitorStand, monitorNeck, monitorCase, monitorScreen, keyboard, mouse, tower, powerLed);
    this.group.add(desk);

    colliders.push({
      id: 'supplier_desk_collider',
      minX: x - 0.88,
      maxX: x + 0.88,
      minZ: z - 0.48,
      maxZ: z + 0.48,
      minY: 0,
      maxY: 3.4,
    });

    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 1.45, 0.96),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.set(x, 0.78, z);
    proxy.layers.set(1);
    this.group.add(proxy);

    interactables.push({
      id: 'supplier_computer',
      type: 'computer',
      label: 'Supplier Management Terminal',
      actionText: 'Open Store Computer',
      subText: 'Order stock, set prices, hire staff, expand floors & view reviews',
      proxyMesh: proxy,
      highlightRoot: desk,
      maxDistance: 2.9,
    });
  }

  private buildShoppingCartsRow(x: number, z: number, colliders: AABBCollider[]): void {
    const row = new THREE.Group();
    row.position.set(x, 0, z);

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.22,
      metalness: 0.88,
    });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    // 3 Nested shopping carts
    for (let i = 0; i < 3; i++) {
      const cart = new THREE.Group();
      cart.position.set(i * 0.32, 0, 0);

      // Lower chassis
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.52), chromeMat);
      chassis.position.y = 0.16;
      cart.add(chassis);

      // 4 Castor wheels
      for (const wx of [-0.36, 0.36]) {
        for (const wz of [-0.22, 0.22]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10), wheelMat);
          wheel.rotation.x = Math.PI / 2;
          wheel.position.set(wx, 0.055, wz);
          cart.add(wheel);
        }
      }

      // Vertical push frame + red handle grip
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.86, 8), chromeMat);
      postL.position.set(-0.42, 0.56, -0.24);
      const postR = postL.clone();
      postR.position.z = 0.24;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 10), handleMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.set(-0.44, 0.96, 0);
      cart.add(postL, postR, grip);

      // Basket frame rails (open wire-frame silhouette)
      const basketBottom = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.48), chromeMat);
      basketBottom.position.set(0.04, 0.52, 0);
      const sideF = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.025), chromeMat);
      sideF.position.set(0.04, 0.69, 0.24);
      const sideB = sideF.clone();
      sideB.position.z = -0.24;
      const frontBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.34, 0.48), chromeMat);
      frontBar.position.set(0.42, 0.69, 0);
      cart.add(basketBottom, sideF, sideB, frontBar);

      row.add(cart);
    }

    this.group.add(row);
    colliders.push({
      id: 'shopping_carts_bay',
      minX: x - 0.55,
      maxX: x + 1.2,
      minZ: z - 0.36,
      maxZ: z + 0.36,
      minY: 0,
      maxY: 3.4,
    });
  }

  private buildShoppingBasketStack(
    x: number,
    z: number,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
  ): void {
    const stack = new THREE.Group();
    stack.position.set(x, 0, z);

    const caddyMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.7,
    });
    const basketGreen = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.48,
      metalness: 0.05,
    });
    const handleDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });

    const caddyBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.42), caddyMat);
    caddyBase.position.y = 0.06;
    stack.add(caddyBase);

    for (let i = 0; i < 6; i++) {
      const y = 0.18 + i * 0.095;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.34), basketGreen);
      b.position.y = y;
      b.castShadow = true;
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.025, 0.37), handleDark);
      rim.position.y = y + 0.065;
      stack.add(b, rim);
    }

    this.group.add(stack);

    colliders.push({
      id: 'basket_stack_collider',
      minX: x - 0.34,
      maxX: x + 0.34,
      minZ: z - 0.28,
      maxZ: z + 0.28,
      minY: 0,
      maxY: 3.4,
    });

    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.9, 0.5),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.set(x, 0.45, z);
    proxy.layers.set(1);
    this.group.add(proxy);

    interactables.push({
      id: 'shopping_baskets',
      type: 'basket_stack',
      label: 'Customer Shopping Baskets',
      actionText: 'Check Basket Stack',
      subText: '6 clean shopping baskets ready for incoming customers',
      proxyMesh: proxy,
      highlightRoot: stack,
      maxDistance: 2.6,
    });
  }

  public triggerScannerFlash(): void {
    this.scannerFlashTimer = 0.22;
  }

  public update(dt: number): void {
    if (this.scannerFlashTimer > 0) {
      this.scannerFlashTimer = Math.max(0, this.scannerFlashTimer - dt);
      const mat = this.scannerBeam.material as THREE.MeshBasicMaterial;
      mat.opacity = (this.scannerFlashTimer / 0.22) * 0.65;
    }
  }
}
