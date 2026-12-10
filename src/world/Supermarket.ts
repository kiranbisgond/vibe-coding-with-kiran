import * as THREE from 'three';
import type { TextureFactory } from '../core/TextureFactory';
import type { LightingSystem } from './Lighting';
import type { AABBCollider, InteractableTarget } from '../types/game';

export const SECOND_FLOOR_Y = 3.8;

export class SupermarketBuilding {
  public readonly group = new THREE.Group();

  private textures: TextureFactory;
  private lighting: LightingSystem;
  private colliders: AABBCollider[];
  private isSoftwareGl: boolean;

  private leftDoor: THREE.Group;
  private rightDoor: THREE.Group;
  private doorCollider: AABBCollider;
  private doorOpenAmount = 0; // 0 closed, 1 open
  private doorLocked = false;
  private wasOpen = false;
  private doorSensorMat: THREE.MeshStandardMaterial;

  // Dynamic editable 3D signage + Hanging Storefront OPEN / CLOSED Sign
  private signTexture: THREE.CanvasTexture;
  private signMaterial: THREE.MeshStandardMaterial;
  private signBoard: THREE.Mesh;
  private openSignCanvas: HTMLCanvasElement;
  private openSignTexture: THREE.CanvasTexture;
  private openSignGroup: THREE.Group;
  private shopOpen = true;

  // 2nd Floor Expansion references
  private groundCeilingMesh: THREE.Mesh;
  private groundLedFixtures: THREE.Group[] = [];
  private roofCap: THREE.Mesh;
  private parapetBand: THREE.Mesh;
  private secondFloorGroup: THREE.Group | null = null;
  private secondFloorUnlocked = false;

  constructor(
    textures: TextureFactory,
    lighting: LightingSystem,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
    isSoftwareGl: boolean,
  ) {
    this.group.name = 'SupermarketBuilding';
    this.textures = textures;
    this.lighting = lighting;
    this.colliders = colliders;
    this.isSoftwareGl = isSoftwareGl;

    // 1. Ceramic Supermarket Sales Floor (16m x 12m, X: -8..8, Z: -6..6)
    const floorMaps = textures.createFloorTileMaps(10, 8);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      roughnessMap: floorMaps.roughnessMap,
      roughness: 0.52,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Welcome entry mat inside sliding doors
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.95,
    });
    const welcomeMat = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.018, 1.35), matMaterial);
    welcomeMat.position.set(0, 0.009, 5.15);
    welcomeMat.receiveShadow = true;
    this.group.add(welcomeMat);

    // 2. Suspended Acoustic Ceiling + Recessed LED Light Fixtures
    const ceilingTex = textures.createCeilingTileTexture(12, 9);
    const ceilingMat = new THREE.MeshStandardMaterial({
      map: ceilingTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.groundCeilingMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), ceilingMat);
    this.groundCeilingMesh.rotation.x = Math.PI / 2;
    this.groundCeilingMesh.position.set(0, 4.2, 0);
    this.group.add(this.groundCeilingMesh);

    // Recessed LED ceiling panels (3 rows x 3 cols)
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.35,
      metalness: 0.65,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffdf5,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    lighting.registerCeilingPanelMaterial(ledMat);

    for (const lx of [-4.6, 0, 4.6]) {
      for (const lz of [-3.4, 0, 3.4]) {
        const fixture = new THREE.Group();
        fixture.position.set(lx, 4.17, lz);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.56), trimMat);
        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.04, 0.44), ledMat);
        diffuser.position.y = -0.025;
        fixture.add(frame, diffuser);
        this.group.add(fixture);
        this.groundLedFixtures.push(fixture);
      }
    }

    // 3. Exterior Roof Slab & Architectural Parapet Fascia
    const facadeMat = new THREE.MeshStandardMaterial({
      color: 0xe6e1d8,
      roughness: 0.82,
      metalness: 0.04,
    });
    this.roofCap = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.85, 18.2), facadeMat);
    this.roofCap.position.set(0, 4.65, -2.6);
    this.roofCap.castShadow = true;
    this.roofCap.receiveShadow = true;
    this.group.add(this.roofCap);

    // Emerald green architectural roof trim band
    const greenTrimMat = new THREE.MeshStandardMaterial({
      color: 0x14533c,
      roughness: 0.52,
      metalness: 0.15,
    });
    this.parapetBand = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.24, 18.4), greenTrimMat);
    this.parapetBand.position.set(0, 5.12, -2.6);
    this.group.add(this.parapetBand);

    // Overhanging storefront entry awning canopy
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.45,
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.26, 2.2), canopyMat);
    canopy.position.set(0, 3.25, 7.1);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    this.group.add(canopy);

    // Illuminated Storefront Signboard (Exterior + Interior Welcome Sign share live custom shop name!)
    this.signTexture = textures.createStorefrontSignTexture('FRESH MART');
    this.signMaterial = new THREE.MeshStandardMaterial({
      map: this.signTexture,
      emissiveMap: this.signTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.08,
    });
    this.signBoard = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.55, 0.24), this.signMaterial);
    this.signBoard.position.set(0, 4.25, 6.52);
    this.group.add(this.signBoard);

    // Interior Welcome Banner mounted above the inside of the front entrance facing shoppers & cashier
    const interiorSign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.92), this.signMaterial);
    interiorSign.position.set(0, 3.35, 5.83);
    interiorSign.rotation.y = Math.PI;
    this.group.add(interiorSign);

    // 4. Interior Side Walls (West X = -8, East X = +8)
    const wallTex = textures.createWallTexture(4, 1);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.85,
      metalness: 0.02,
    });

    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 12.2), wallMat);
    westWall.position.set(-8.0, 2.1, 0);
    westWall.receiveShadow = true;
    this.group.add(westWall);

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 12.2), wallMat);
    eastWall.position.set(8.0, 2.1, 0);
    eastWall.receiveShadow = true;
    this.group.add(eastWall);

    // Decorative framed in-store promo posters on West Wall
    const poster1Tex = textures.createPromoPosterTexture(
      'FRESH DAIRY',
      'Farm Milk & Eggs',
      '#1e3a5f',
      '#0284c7',
    );
    const poster2Tex = textures.createPromoPosterTexture(
      'DAILY BAKERY',
      'Warm Bread & Buns',
      '#78350f',
      '#d97706',
    );
    this.addWallPoster(-7.83, 2.25, 0.8, Math.PI / 2, poster1Tex);
    this.addWallPoster(-7.83, 2.25, -2.4, Math.PI / 2, poster2Tex);

    // 5. Front Glass Storefront (Z = +6.0)
    const mullionMat = new THREE.MeshStandardMaterial({
      color: 0x263140,
      roughness: 0.32,
      metalness: 0.78,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.75,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.92,
      ior: 1.5,
      thickness: 0.1,
      depthWrite: false,
    });

    // Left & Right low bulkheads beneath storefront windows
    const leftBulkhead = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.5, 0.3), facadeMat);
    leftBulkhead.position.set(-4.9, 0.25, 6.0);
    leftBulkhead.receiveShadow = true;
    this.group.add(leftBulkhead);

    const rightBulkhead = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.5, 0.3), facadeMat);
    rightBulkhead.position.set(4.9, 0.25, 6.0);
    rightBulkhead.receiveShadow = true;
    this.group.add(rightBulkhead);

    // Storefront glass panes
    const leftGlass = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.65, 0.05), glassMat);
    leftGlass.position.set(-4.9, 1.82, 6.0);
    leftGlass.renderOrder = 2;
    this.group.add(leftGlass);

    const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.65, 0.05), glassMat);
    rightGlass.position.set(4.9, 1.82, 6.0);
    rightGlass.renderOrder = 2;
    this.group.add(rightGlass);

    // Header transom above storefront windows & door
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.05, 0.3), facadeMat);
    frontHeader.position.set(0, 3.68, 6.0);
    this.group.add(frontHeader);

    // Vertical aluminum mullions
    const mullionXs = [-7.88, -5.9, -3.9, -1.8, 1.8, 3.9, 5.9, 7.88];
    for (const mx of mullionXs) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.16, 0.16), mullionMat);
      mullion.position.set(mx, 1.58, 6.0);
      this.group.add(mullion);
    }

    // Door track housing bar
    const doorTrack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.24), mullionMat);
    doorTrack.position.set(0, 2.75, 6.0);
    this.group.add(doorTrack);

    // Motion sensor indicator bar above entrance
    this.doorSensorMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    const sensorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.16), mullionMat);
    sensorHousing.position.set(0, 2.9, 6.14);
    const sensorLens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), this.doorSensorMat);
    sensorLens.position.set(0, 2.88, 6.22);
    this.group.add(sensorHousing, sensorLens);

    // 6. Automatic Sliding Glass Doors (Left & Right leaves)
    this.leftDoor = this.buildSlidingDoorLeaf(mullionMat, glassMat, true);
    this.rightDoor = this.buildSlidingDoorLeaf(mullionMat, glassMat, false);
    this.leftDoor.position.set(-0.88, 0, 6.0);
    this.rightDoor.position.set(0.88, 0, 6.0);
    this.group.add(this.leftDoor, this.rightDoor);

    // Manual Door Control Panel mounted inside next to entrance (Interactable!)
    const panelGroup = new THREE.Group();
    panelGroup.position.set(2.05, 1.4, 5.82);
    const panelBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.32, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.2 }),
    );
    const panelBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.04),
      this.doorSensorMat,
    );
    panelBtn.position.set(0, 0.04, -0.02);
    panelGroup.add(panelBody, panelBtn);
    this.group.add(panelGroup);

    const doorPanelProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.55, 0.28),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    doorPanelProxy.position.set(2.05, 1.4, 5.78);
    doorPanelProxy.layers.set(1);
    this.group.add(doorPanelProxy);

    interactables.push({
      id: 'entrance_door_panel',
      type: 'door_panel',
      label: 'Automatic Entrance Doors',
      actionText: 'Toggle Door Auto/Lock Mode',
      subText: 'Mode: Auto-Open',
      proxyMesh: doorPanelProxy,
      highlightRoot: panelGroup,
      maxDistance: 3.0,
    });

    // Hanging LED OPEN / CLOSED Sign on front glass storefront (visible from both inside & outside!)
    this.openSignCanvas = document.createElement('canvas');
    this.openSignCanvas.width = 256;
    this.openSignCanvas.height = 128;
    this.openSignTexture = new THREE.CanvasTexture(this.openSignCanvas);
    this.openSignTexture.colorSpace = THREE.SRGBColorSpace;

    this.openSignGroup = new THREE.Group();
    this.openSignGroup.position.set(-2.35, 1.72, 6.06);

    const signFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.38, 0.06),
      mullionMat,
    );
    const signFaceMat = new THREE.MeshBasicMaterial({
      map: this.openSignTexture,
      toneMapped: false,
    });
    const signFront = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.32), signFaceMat);
    signFront.position.z = 0.035;
    const signBack = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.32), signFaceMat);
    signBack.position.z = -0.035;
    signBack.rotation.y = Math.PI;
    const cordL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.9, 6), mullionMat);
    cordL.position.set(-0.28, 0.62, 0);
    const cordR = cordL.clone();
    cordR.position.x = 0.28;
    this.openSignGroup.add(signFrame, signFront, signBack, cordL, cordR);
    this.group.add(this.openSignGroup);
    this.redrawOpenSign(true);

    const openSignProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.56, 0.5),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    openSignProxy.position.set(-2.35, 1.72, 6.06);
    openSignProxy.layers.set(1);
    this.group.add(openSignProxy);

    interactables.push({
      id: 'shop_open_sign',
      type: 'shop_sign',
      label: 'Storefront Sign · OPEN',
      actionText: 'Close Shop',
      subText: 'Flip sign to stop new customers from entering',
      proxyMesh: openSignProxy,
      highlightRoot: this.openSignGroup,
      maxDistance: 3.4,
    });

    // 7. Colliders for main supermarket walls (side walls span both stories cleanly)
    colliders.push(
      { id: 'wall_west', minX: -8.3, maxX: -7.7, minZ: -6.2, maxZ: 6.2, minY: 0, maxY: 8.5 },
      { id: 'wall_east', minX: 7.7, maxX: 8.3, minZ: -6.2, maxZ: 6.2, minY: 0, maxY: 8.5 },
      { id: 'wall_front_left', minX: -8.2, maxX: -1.72, minZ: 5.75, maxZ: 6.25, minY: 0, maxY: 3.5 },
      { id: 'wall_front_right', minX: 1.72, maxX: 8.2, minZ: 5.75, maxZ: 6.25, minY: 0, maxY: 3.5 },
    );

    // Dynamic door collider (ground floor only, disabled when open > 0.52)
    this.doorCollider = {
      id: 'entrance_sliding_doors',
      minX: -1.75,
      maxX: 1.75,
      minZ: 5.88,
      maxZ: 6.12,
      minY: 0,
      maxY: 3.5,
      enabled: true,
    };
    colliders.push(this.doorCollider);
  }

  public setShopName(name: string): void {
    const nextTex = this.textures.createStorefrontSignTexture(name);
    this.signTexture.dispose();
    this.signTexture = nextTex;
    this.signMaterial.map = nextTex;
    this.signMaterial.emissiveMap = nextTex;
    this.signMaterial.needsUpdate = true;
  }

  public setShopOpen(isOpen: boolean): void {
    this.shopOpen = isOpen;
    this.redrawOpenSign(isOpen);
    if (!this.doorLocked) {
      this.doorSensorMat.color.setHex(isOpen ? 0x22c55e : 0xf59e0b);
      this.doorSensorMat.emissive.setHex(isOpen ? 0x22c55e : 0xf59e0b);
    }
  }

  public isShopOpen(): boolean {
    return this.shopOpen;
  }

  private redrawOpenSign(isOpen: boolean): void {
    const ctx = this.openSignCanvas.getContext('2d')!;
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(0, 0, 256, 128);

    const glow = isOpen ? '#22c55e' : '#ef4444';
    ctx.strokeStyle = glow;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = glow;
    ctx.font = '900 50px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isOpen ? 'OPEN' : 'CLOSED', 128, 54);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(isOpen ? 'WELCOME SHOPPERS' : 'COME BACK SOON', 128, 96);

    this.openSignTexture.needsUpdate = true;
  }

  public isSecondFloorUnlocked(): boolean {
    return this.secondFloorUnlocked;
  }

  /**
   * Computes smooth walkable floor height at (x, z) including the 18-step staircase
   * when the 2nd floor expansion has been purchased.
   */
  public getFloorElevationAt(x: number, z: number, currentFootY: number): number {
    if (!this.secondFloorUnlocked) return 0;

    // Stairwell ramp zone along back-right wall (X: 2.0..6.75, Z: -5.88..-4.36)
    const inStairZ = z >= -5.92 && z <= -4.34;
    if (inStairZ && x >= 1.95 && x <= 6.82) {
      const t = THREE.MathUtils.clamp((x - 2.1) / (6.7 - 2.1), 0, 1);
      return t * SECOND_FLOOR_Y;
    }

    // Stay on 2nd floor everywhere inside the building once above mid-stair height
    if (currentFootY > 1.85 && x >= -8.0 && x <= 8.0 && z >= -6.0 && z <= 6.0) {
      return SECOND_FLOOR_Y;
    }

    return 0;
  }

  /**
   * Constructs the full walkable 2nd Floor Expansion: mezzanine slab, 18-step oak & steel
   * staircase, glass safety balustrades, panoramic upper windows, 2nd-floor LED ceiling,
   * and raised 2-story exterior roof fascia.
   */
  public unlockSecondFloor(): void {
    if (this.secondFloorUnlocked) return;
    this.secondFloorUnlocked = true;

    const f2 = new THREE.Group();
    f2.name = 'SecondFloorExpansion';

    // Hide ground ceiling & lower ground LED panels cleanly under new slab (Y = 3.56)
    this.groundCeilingMesh.visible = false;
    for (const fixture of this.groundLedFixtures) {
      fixture.position.y = 3.56;
    }

    // Adjust exterior roof & fascia to 2-story height over the sales floor
    this.roofCap.scale.set(1, 1, 12.6 / 18.2);
    this.roofCap.position.set(0, 8.22, 0);
    this.parapetBand.scale.set(1, 1, 12.8 / 18.4);
    this.parapetBand.position.set(0, 8.70, 0);
    this.signBoard.position.set(0, 7.65, 6.45);

    // Keep single-story roof over the back warehouse (Z: -11.6..-6.0)
    const facadeMat = new THREE.MeshStandardMaterial({
      color: 0xe6e1d8,
      roughness: 0.82,
      metalness: 0.04,
    });
    const whRoof = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.72, 5.8), facadeMat);
    whRoof.position.set(0, 4.58, -8.8);
    whRoof.receiveShadow = true;
    f2.add(whRoof);

    // 1. Structural Mezzanine Floor Slabs around stairwell cutout (X: 2.0..6.7, Z: -5.9..-4.35)
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
    const floorMaps = this.textures.createFloorTileMaps(10, 8);
    const f2FloorMat = new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      roughnessMap: floorMaps.roughnessMap,
      roughness: 0.48,
      metalness: 0.05,
    });

    const addSlabSection = (w: number, d: number, cx: number, cz: number) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), slabMat);
      slab.position.set(cx, SECOND_FLOOR_Y - 0.11, cz);
      slab.receiveShadow = true;
      f2.add(slab);

      const tileTop = new THREE.Mesh(new THREE.PlaneGeometry(w, d), f2FloorMat);
      tileTop.rotation.x = -Math.PI / 2;
      tileTop.position.set(cx, SECOND_FLOOR_Y + 0.004, cz);
      tileTop.receiveShadow = true;
      f2.add(tileTop);
    };

    // Front & center main gallery (Z: -4.35..+6.0)
    addSlabSection(16.0, 10.35, 0, 0.825);
    // Back-left gallery west of staircase (X: -8.0..+2.0, Z: -6.0..-4.35)
    addSlabSection(10.0, 1.65, -3.0, -5.175);
    // Top landing east of staircase (X: +6.7..+8.0, Z: -6.0..-4.35)
    addSlabSection(1.3, 1.65, 7.35, -5.175);

    // 2. Architectural 18-Step Oak & Steel Staircase (X: 2.1 -> 6.7, Y: 0 -> 3.80, Z: -5.12)
    const stepOakMat = new THREE.MeshStandardMaterial({ color: 0xc89b6e, roughness: 0.58 });
    const steelDark = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.75,
    });
    const chromeRail = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.88,
    });
    const stepLedMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
    });

    const stepCount = 18;
    const stairStartX = 2.1;
    const stairEndX = 6.7;
    const stairRun = stairEndX - stairStartX;
    const stepDepth = stairRun / stepCount;
    const stepRise = SECOND_FLOOR_Y / stepCount;

    for (let i = 0; i < stepCount; i++) {
      const sx = stairStartX + (i + 0.5) * stepDepth;
      const sy = (i + 1) * stepRise;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stepDepth + 0.04, 0.06, 1.36), stepOakMat);
      tread.position.set(sx, sy - 0.03, -5.14);
      tread.castShadow = true;
      tread.receiveShadow = true;
      f2.add(tread);

      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, stepRise, 1.32),
        steelDark,
      );
      riser.position.set(sx - stepDepth / 2, sy - stepRise / 2, -5.14);
      f2.add(riser);

      if (i % 3 === 1) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 1.18), stepLedMat);
        led.position.set(sx - stepDepth / 2 - 0.015, sy - 0.06, -5.14);
        f2.add(led);
      }
    }

    // Sloped steel stringer beam & brushed handrail along south edge of staircase (Z = -4.42)
    const stairHypot = Math.hypot(stairRun, SECOND_FLOOR_Y);
    const stairAngle = Math.atan2(SECOND_FLOOR_Y, stairRun);
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(stairHypot, 0.22, 0.08), steelDark);
    stringer.position.set((stairStartX + stairEndX) / 2, SECOND_FLOOR_Y / 2 - 0.12, -4.44);
    stringer.rotation.z = stairAngle;
    f2.add(stringer);

    const handrail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, stairHypot + 0.2, 8),
      chromeRail,
    );
    handrail.position.set((stairStartX + stairEndX) / 2, SECOND_FLOOR_Y / 2 + 0.92, -4.44);
    handrail.rotation.z = stairAngle - Math.PI / 2;
    f2.add(handrail);

    // Vertical handrail balusters along stairs
    for (let p = 0; p <= 5; p++) {
      const f = p / 5;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8), chromeRail);
      post.position.set(
        stairStartX + f * stairRun,
        f * SECOND_FLOOR_Y + 0.47,
        -4.44,
      );
      f2.add(post);
    }

    // "FLOOR 2 · UPSTAIRS MARKET" directional sign right next to staircase entry
    const f2SignTex = this.textures.createAisleSignTexture('F2', 'UPSTAIRS MARKET', '#0284c7');
    const f2Sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.42, 0.06),
      new THREE.MeshStandardMaterial({ map: f2SignTex, roughness: 0.35 }),
    );
    f2Sign.position.set(2.85, 2.72, -4.34);
    f2.add(f2Sign);

    // 3. Tempered Glass Safety Balustrades around 2nd-Floor Stairwell Opening
    const glassRailMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      roughness: 0.08,
      metalness: 0.05,
      transmission: this.isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.32 : 0.88,
      depthWrite: false,
    });

    const southGlass = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.96, 0.04), glassRailMat);
    southGlass.position.set(4.35, SECOND_FLOOR_Y + 0.5, -4.35);
    const southTopRail = new THREE.Mesh(new THREE.BoxGeometry(4.74, 0.05, 0.07), chromeRail);
    southTopRail.position.set(4.35, SECOND_FLOOR_Y + 1.0, -4.35);

    const westGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 1.65), glassRailMat);
    westGlass.position.set(2.0, SECOND_FLOOR_Y + 0.5, -5.175);
    const westTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 1.68), chromeRail);
    westTopRail.position.set(2.0, SECOND_FLOOR_Y + 1.0, -5.175);
    f2.add(southGlass, southTopRail, westGlass, westTopRail);

    // 4. 2nd-Floor Walls, Front Panoramic Windows & Bright LED Ceiling (Y: 3.80..7.80)
    const wallTex = this.textures.createWallTexture(4, 1);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 });

    const f2West = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.0, 12.2), wallMat);
    f2West.position.set(-8.0, SECOND_FLOOR_Y + 2.0, 0);
    const f2East = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.0, 12.2), wallMat);
    f2East.position.set(8.0, SECOND_FLOOR_Y + 2.0, 0);
    const f2Back = new THREE.Mesh(new THREE.BoxGeometry(16.2, 4.0, 0.3), wallMat);
    f2Back.position.set(0, SECOND_FLOOR_Y + 2.0, -6.0);
    f2.add(f2West, f2East, f2Back);

    // Front panoramic glass storefront overlooking the street
    const f2Bulkhead = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.92, 0.3), facadeMat);
    f2Bulkhead.position.set(0, SECOND_FLOOR_Y + 0.46, 6.0);
    const f2Header = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.82, 0.3), facadeMat);
    f2Header.position.set(0, SECOND_FLOOR_Y + 3.59, 6.0);
    const f2Window = new THREE.Mesh(new THREE.BoxGeometry(15.6, 2.35, 0.05), glassRailMat);
    f2Window.position.set(0, SECOND_FLOOR_Y + 2.08, 6.0);
    f2.add(f2Bulkhead, f2Header, f2Window);

    const mullionMat = new THREE.MeshStandardMaterial({
      color: 0x263140,
      roughness: 0.32,
      metalness: 0.78,
    });
    for (const mx of [-7.85, -5.2, -2.6, 0, 2.6, 5.2, 7.85]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.45, 0.16), mullionMat);
      m.position.set(mx, SECOND_FLOOR_Y + 2.08, 6.0);
      f2.add(m);
    }

    // 2nd Floor Acoustic Ceiling + 9 Bright LED Panels
    const ceilingTex = this.textures.createCeilingTileTexture(12, 9);
    const f2Ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 12),
      new THREE.MeshStandardMaterial({ map: ceilingTex, roughness: 0.88 }),
    );
    f2Ceiling.rotation.x = Math.PI / 2;
    f2Ceiling.position.set(0, SECOND_FLOOR_Y + 4.0, 0);
    f2.add(f2Ceiling);

    const trimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.65 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffdf5,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    this.lighting.registerCeilingPanelMaterial(ledMat);

    for (const lx of [-4.6, 0, 4.6]) {
      for (const lz of [-3.2, 0, 3.2]) {
        const fixture = new THREE.Group();
        fixture.position.set(lx, SECOND_FLOOR_Y + 3.97, lz);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.56), trimMat);
        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.04, 0.44), ledMat);
        diffuser.position.y = -0.025;
        fixture.add(frame, diffuser);
        f2.add(fixture);
      }
    }

    // 5. 2nd Floor Colliders & Stairwell Safety Guardrails
    this.colliders.push(
      { id: 'f2_wall_back', minX: -8.3, maxX: 8.3, minZ: -6.25, maxZ: -5.75, minY: 3.6, maxY: 8.2 },
      { id: 'f2_wall_front', minX: -8.3, maxX: 8.3, minZ: 5.75, maxZ: 6.25, minY: 3.6, maxY: 8.2 },
      { id: 'stair_south_guard', minX: 1.98, maxX: 6.62, minZ: -4.46, maxZ: -4.26, minY: 0, maxY: 7.5 },
      { id: 'stair_f2_west_guard', minX: 1.92, maxX: 2.08, minZ: -6.0, maxZ: -4.32, minY: 3.6, maxY: 7.5 },
    );

    this.secondFloorGroup = f2;
    this.group.add(this.secondFloorGroup);
  }

  private buildSlidingDoorLeaf(
    frameMat: THREE.Material,
    glassMat: THREE.Material,
    isLeft: boolean,
  ): THREE.Group {
    const leaf = new THREE.Group();
    const w = 1.74;
    const h = 2.66;

    const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, h - 0.2, 0.04), glassMat);
    glass.position.y = h / 2;
    glass.renderOrder = 3;
    leaf.add(glass);

    // Top & bottom rails
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.08), frameMat);
    topRail.position.y = h - 0.06;
    const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.08), frameMat);
    bottomRail.position.y = 0.08;
    // Left & right stiles
    const leftStile = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), frameMat);
    leftStile.position.set(-w / 2 + 0.04, h / 2, 0);
    const rightStile = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), frameMat);
    rightStile.position.set(w / 2 - 0.04, h / 2, 0);

    // Safety decal stripe across glass at eye-chest height
    const safetyStripe = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.16, 0.06, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }),
    );
    safetyStripe.position.y = 1.2;

    // Brushed steel vertical pull handle near center seam
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 }),
    );
    handle.position.set(isLeft ? w / 2 - 0.16 : -w / 2 + 0.16, 1.2, 0.07);

    leaf.add(topRail, bottomRail, leftStile, rightStile, safetyStripe, handle);
    return leaf;
  }

  private addWallPoster(
    x: number,
    y: number,
    z: number,
    rotY: number,
    texture: THREE.CanvasTexture,
  ): void {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 1.84, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }),
    );
    const print = new THREE.Mesh(
      new THREE.PlaneGeometry(1.26, 1.72),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.35 }),
    );
    print.position.z = 0.028;

    group.add(frame, print);
    this.group.add(group);
  }

  public toggleDoorLock(): boolean {
    this.doorLocked = !this.doorLocked;
    this.doorSensorMat.color.setHex(this.doorLocked ? 0xef4444 : 0x22c55e);
    this.doorSensorMat.emissive.setHex(this.doorLocked ? 0xef4444 : 0x22c55e);
    return this.doorLocked;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    onDoorOpenChime: () => void,
    extraPositions: THREE.Vector3[] = [],
  ): void {
    let minDist = Math.hypot(playerPos.x, playerPos.z - 6.0);
    for (let i = 0; i < extraPositions.length; i++) {
      const p = extraPositions[i];
      const d = Math.hypot(p.x, p.z - 6.0);
      if (d < minDist) minDist = d;
    }

    const shouldOpen = !this.doorLocked && minDist < 3.4;

    const target = shouldOpen ? 1 : 0;
    this.doorOpenAmount = THREE.MathUtils.damp(this.doorOpenAmount, target, 6.5, dt);

    if (shouldOpen && !this.wasOpen) {
      this.wasOpen = true;
      onDoorOpenChime();
    } else if (!shouldOpen && this.doorOpenAmount < 0.15) {
      this.wasOpen = false;
    }

    const slideOffset = this.doorOpenAmount * 1.48;
    this.leftDoor.position.x = -0.88 - slideOffset;
    this.rightDoor.position.x = 0.88 + slideOffset;

    this.doorCollider.enabled = this.doorOpenAmount < 0.52;
  }
}
