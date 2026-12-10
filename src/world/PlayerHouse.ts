import * as THREE from 'three';
import type { AABBCollider, InteractableTarget } from '../types/game';

/**
 * Cozy walkable 3D Manager's Cottage located directly beside the East side of the Supermarket.
 * Footprint: X = 10.4 .. 16.4 (width 6.0m), Z = -0.4 .. 5.2 (depth 5.6m).
 * Open front entrance doorway at X = 13.4, Z = 5.2 connected to the main storefront sidewalk.
 */
export class PlayerHouse {
  public readonly group = new THREE.Group();
  public readonly wakeSpawnPos = new THREE.Vector3(13.2, 1.65, 2.3);

  private porchLight: THREE.PointLight;
  private interiorLight: THREE.PointLight;
  private windowGlowMat: THREE.MeshStandardMaterial;
  private porchBulbMat: THREE.MeshStandardMaterial;
  private lampShadeMat: THREE.MeshStandardMaterial;

  constructor(colliders: AABBCollider[], interactables: InteractableTarget[]) {
    this.group.name = 'PlayerHouse';

    const cx = 13.4;
    const cz = 2.4;
    const w = 6.0;
    const d = 5.6;
    const h = 3.2;

    // Materials with clear PBR roughness variation
    const exteriorWallMat = new THREE.MeshStandardMaterial({
      color: 0xf4ece1,
      roughness: 0.86,
      metalness: 0.02,
    });
    const trimWoodMat = new THREE.MeshStandardMaterial({
      color: 0x5c3d28,
      roughness: 0.68,
      metalness: 0.05,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.78,
      metalness: 0.08,
    });
    const woodFloorMat = new THREE.MeshStandardMaterial({
      color: 0xb6895b,
      roughness: 0.62,
      metalness: 0.04,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.88,
    });
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.9,
    });

    this.windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0xffd28a,
      emissiveIntensity: 0.12,
      roughness: 0.14,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
    });

    this.porchBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff7ed,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.3,
      roughness: 0.2,
    });

    this.lampShadeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.55,
    });

    // 1. Foundation slab + Warm hardwood interior floor + Front porch & stepping stones
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.14, d + 0.35), stoneMat);
    foundation.position.set(cx, -0.02, cz);
    foundation.receiveShadow = true;
    this.group.add(foundation);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.18, 0.04, d - 0.18), woodFloorMat);
    floor.position.set(cx, 0.03, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.15, d - 0.15), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(cx, h - 0.04, cz);
    this.group.add(ceiling);

    // Front Porch deck + wooden steps leading to sidewalk
    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.35), trimWoodMat);
    porch.position.set(cx, 0.02, cz + d / 2 + 0.65);
    porch.receiveShadow = true;
    this.group.add(porch);

    // Stepping stone path to the front sidewalk
    for (let i = 0; i < 3; i++) {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.52), stoneMat);
      stone.position.set(cx, 0.015, 6.2 + i * 0.72);
      stone.receiveShadow = true;
      this.group.add(stone);
    }

    // Porch Roof Awning & Posts
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 1.5), roofMat);
    porchRoof.position.set(cx, 2.68, cz + d / 2 + 0.65);
    porchRoof.rotation.x = 0.14;
    porchRoof.castShadow = true;
    this.group.add(porchRoof);

    for (const px of [cx - 1.15, cx + 1.15]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), trimWoodMat);
      post.position.set(px, 1.35, cz + d / 2 + 1.2);
      post.castShadow = true;
      this.group.add(post);
    }

    // 2. Exterior & Interior Walls (with crisp front doorway opening at X: 12.75 .. 14.05, Z: 5.2)
    // Back wall (North, Z = -0.4)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.24), exteriorWallMat);
    backWall.position.set(cx, h / 2, cz - d / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.group.add(backWall);

    // West wall (facing Supermarket, X = 10.4)
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, d), exteriorWallMat);
    westWall.position.set(cx - w / 2, h / 2, cz);
    westWall.castShadow = true;
    westWall.receiveShadow = true;
    this.group.add(westWall);

    // East wall (X = 16.4)
    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, d), exteriorWallMat);
    eastWall.position.set(cx + w / 2, h / 2, cz);
    eastWall.castShadow = true;
    eastWall.receiveShadow = true;
    this.group.add(eastWall);

    // Front wall split around the 1.3m doorway (Z = 5.2)
    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(2.35, h, 0.24), exteriorWallMat);
    frontLeft.position.set(cx - 1.825, h / 2, cz + d / 2);
    frontLeft.castShadow = true;
    frontLeft.receiveShadow = true;

    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(2.35, h, 0.24), exteriorWallMat);
    frontRight.position.set(cx + 1.825, h / 2, cz + d / 2);
    frontRight.castShadow = true;
    frontRight.receiveShadow = true;

    const frontTransom = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.85, 0.24), exteriorWallMat);
    frontTransom.position.set(cx, h - 0.425, cz + d / 2);
    this.group.add(frontLeft, frontRight, frontTransom);

    // Door jamb & open wooden front door swung neatly inward
    const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.3), trimWoodMat);
    doorFrameTop.position.set(cx, 2.36, cz + d / 2);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.28, 0.08), trimWoodMat);
    doorLeaf.position.set(cx - 0.62, 1.18, cz + d / 2 - 0.56);
    doorLeaf.rotation.y = Math.PI / 2 - 0.18;
    const brassKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.85 }),
    );
    brassKnob.position.set(0.42, -0.05, 0.06);
    doorLeaf.add(brassKnob);
    this.group.add(doorFrameTop, doorLeaf);

    // Cozy "MANAGER'S HOME" Wooden Porch Plaque
    this.addHomePlaque(cx + 1.05, 1.88, cz + d / 2 + 0.14);

    // Framed Glass Windows (Front Left, Front Right, West side facing store)
    this.addFramedWindow(cx - 1.9, 1.65, cz + d / 2 + 0.02, 0, trimWoodMat);
    this.addFramedWindow(cx + 1.9, 1.65, cz + d / 2 + 0.02, 0, trimWoodMat);
    this.addFramedWindow(cx - w / 2 - 0.02, 1.65, cz + 0.2, Math.PI / 2, trimWoodMat);

    // 3. Pitched Gable Roof + Chimney
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-w / 2 - 0.45, 0);
    roofShape.lineTo(0, 1.65);
    roofShape.lineTo(w / 2 + 0.45, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: d + 0.8,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 0, -(d + 0.8) / 2);
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.position.set(cx, h - 0.02, cz);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    this.group.add(roofMesh);

    // Brick chimney
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.4, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.88 }),
    );
    chimney.position.set(cx + 1.7, h + 1.25, cz - 1.1);
    chimney.castShadow = true;
    this.group.add(chimney);

    // Warm Porch Lantern & Interior Ceiling Light
    const lanternHousing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), trimWoodMat);
    lanternHousing.position.set(cx - 0.92, 2.22, cz + d / 2 + 0.22);
    const lanternBulb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), this.porchBulbMat);
    lanternBulb.position.set(cx - 0.92, 2.22, cz + d / 2 + 0.22);
    this.group.add(lanternHousing, lanternBulb);

    this.porchLight = new THREE.PointLight(0xffcf77, 1.2, 11, 1.7);
    this.porchLight.position.set(cx, 2.45, cz + d / 2 + 0.85);
    this.group.add(this.porchLight);

    this.interiorLight = new THREE.PointLight(0xffe9c4, 6.5, 10, 1.7);
    this.interiorLight.position.set(cx, 2.85, cz);
    this.group.add(this.interiorLight);

    // 4. Cozy Interior Furnishings: Woven Rug, Bed (Interactable), Nightstand Lamp, Sofa & Coffee Bar
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.02, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.96 }),
    );
    rug.position.set(cx - 0.2, 0.06, cz + 0.7);
    this.group.add(rug);

    // Bed in back-right corner (X = 14.95, Z = 0.85)
    this.buildBedAndNightstand(cx + 1.5, cz - 1.45, trimWoodMat, colliders, interactables);

    // Kitchenette Counter with Espresso Coffee Machine (back-left corner, X = 11.55, Z = 0.2)
    this.buildCoffeeBar(cx - 1.85, cz - 2.05, trimWoodMat, colliders, interactables);

    // Cozy 2-seater Sofa against the West interior wall (X = 11.1, Z = 2.65)
    this.buildLoungeSofa(cx - 2.28, cz + 0.35, colliders);

    // 5. House Wall Colliders (cleanly open at the front doorway X: 12.75 .. 14.05)
    colliders.push(
      { id: 'house_back', minX: cx - w / 2 - 0.15, maxX: cx + w / 2 + 0.15, minZ: cz - d / 2 - 0.18, maxZ: cz - d / 2 + 0.18, minY: 0, maxY: 4.5 },
      { id: 'house_west', minX: cx - w / 2 - 0.18, maxX: cx - w / 2 + 0.18, minZ: cz - d / 2, maxZ: cz + d / 2, minY: 0, maxY: 4.5 },
      { id: 'house_east', minX: cx + w / 2 - 0.18, maxX: cx + w / 2 + 0.18, minZ: cz - d / 2, maxZ: cz + d / 2, minY: 0, maxY: 4.5 },
      { id: 'house_front_l', minX: cx - w / 2 - 0.15, maxX: cx - 0.64, minZ: cz + d / 2 - 0.18, maxZ: cz + d / 2 + 0.18, minY: 0, maxY: 4.5 },
      { id: 'house_front_r', minX: cx + 0.64, maxX: cx + w / 2 + 0.15, minZ: cz + d / 2 - 0.18, maxZ: cz + d / 2 + 0.18, minY: 0, maxY: 4.5 },
    );
  }

  private addHomePlaque(x: number, y: number, z: number): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 84);
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 30px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MY HOME', 128, 36);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SLEEP AFTER 11 PM', 128, 68);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.26, 0.04),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }),
    );
    plaque.position.set(x, y, z);
    this.group.add(plaque);
  }

  private addFramedWindow(
    x: number,
    y: number,
    z: number,
    rotY: number,
    frameMat: THREE.Material,
  ): void {
    const win = new THREE.Group();
    win.position.set(x, y, z);
    win.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.08, 0.14), frameMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.94, 0.16), this.windowGlowMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.18), frameMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.96, 0.18), frameMat);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.07, 0.24), frameMat);
    sill.position.y = -0.55;

    win.add(frame, pane, crossH, crossV, sill);
    this.group.add(win);
  }

  private buildBedAndNightstand(
    x: number,
    z: number,
    woodMat: THREE.Material,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
  ): void {
    const bedGroup = new THREE.Group();
    bedGroup.position.set(x, 0.05, z);

    const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
    const duvetMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 });

    // Wooden frame & headboard
    const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.34, 2.08), woodMat);
    baseFrame.position.y = 0.22;
    baseFrame.castShadow = true;

    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.05, 0.12), woodMat);
    headboard.position.set(0, 0.56, -0.98);

    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 1.96), mattressMat);
    mattress.position.y = 0.48;

    const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 1.38), duvetMat);
    duvet.position.set(0, 0.56, 0.28);

    const pillowL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.38), pillowMat);
    pillowL.position.set(-0.36, 0.64, -0.66);
    const pillowR = pillowL.clone();
    pillowR.position.x = 0.36;

    bedGroup.add(baseFrame, headboard, mattress, duvet, pillowL, pillowR);

    // Bedside Nightstand & Warm Lamp
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.46), woodMat);
    stand.position.set(-1.14, 0.28, -0.74);
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.6 }),
    );
    lampBase.position.set(-1.14, 0.65, -0.74);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.17, 0.2, 12),
      this.lampShadeMat,
    );
    lampShade.position.set(-1.14, 0.84, -0.74);
    bedGroup.add(stand, lampBase, lampShade);

    this.group.add(bedGroup);

    colliders.push({
      id: 'house_bed',
      minX: x - 1.42,
      maxX: x + 0.85,
      minZ: z - 1.08,
      maxZ: z + 1.08,
      minY: 0,
      maxY: 2.0,
    });

    const bedProxy = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.95, 2.2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    bedProxy.position.set(x, 0.6, z);
    bedProxy.layers.set(1);
    this.group.add(bedProxy);

    interactables.push({
      id: 'home_bed',
      type: 'bed',
      label: 'Cozy Bed · Manager Home',
      actionText: 'Sleep Until Morning (After 11:00 PM)',
      subText: 'Available after 11:00 PM to end the day & view your Daily Report',
      proxyMesh: bedProxy,
      highlightRoot: bedGroup,
      maxDistance: 3.1,
    });
  }

  private buildCoffeeBar(
    x: number,
    z: number,
    woodMat: THREE.Material,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
  ): void {
    const bar = new THREE.Group();
    bar.position.set(x, 0.05, z);

    const counterBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.86, 0.66),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
    );
    counterBody.position.y = 0.43;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.72), woodMat);
    counterTop.position.y = 0.89;

    // Espresso Coffee Machine
    const machineMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.25,
      metalness: 0.65,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.85,
    });
    const machineBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.28), machineMat);
    machineBody.position.set(0.24, 1.1, 0);
    const machineSpout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.14), steelMat);
    machineSpout.position.set(0.24, 1.2, 0.14);
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.042, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }),
    );
    mug.position.set(0.24, 0.97, 0.16);

    bar.add(counterBody, counterTop, machineBody, machineSpout, mug);
    this.group.add(bar);

    colliders.push({
      id: 'house_coffee_bar',
      minX: x - 0.84,
      maxX: x + 0.84,
      minZ: z - 0.4,
      maxZ: z + 0.4,
      minY: 0,
      maxY: 2.0,
    });

    const coffeeProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.65, 0.65),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    coffeeProxy.position.set(x + 0.22, 1.15, z + 0.05);
    coffeeProxy.layers.set(1);
    this.group.add(coffeeProxy);

    interactables.push({
      id: 'home_coffee_maker',
      type: 'coffee_maker',
      label: 'Espresso Coffee Maker',
      actionText: 'Drink Fresh Espresso',
      subText: 'Restores 100% Stamina & grants +25% Speed Boost for 60s',
      proxyMesh: coffeeProxy,
      highlightRoot: bar,
      maxDistance: 2.8,
    });
  }

  private buildLoungeSofa(x: number, z: number, colliders: AABBCollider[]): void {
    const sofa = new THREE.Group();
    sofa.position.set(x, 0.05, z);

    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.38, 1.65), fabricMat);
    base.position.y = 0.22;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 1.65), fabricMat);
    back.position.set(-0.28, 0.56, 0);
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.54, 0.16), fabricMat);
    arm1.position.set(0, 0.34, -0.76);
    const arm2 = arm1.clone();
    arm2.position.z = 0.76;

    sofa.add(base, back, arm1, arm2);
    this.group.add(sofa);

    colliders.push({
      id: 'house_sofa',
      minX: x - 0.44,
      maxX: x + 0.44,
      minZ: z - 0.88,
      maxZ: z + 0.88,
      minY: 0,
      maxY: 1.5,
    });
  }

  /**
   * Brightens the warm porch lantern & cozy window glow automatically at dusk and night.
   */
  public setNightFactor(night01: number): void {
    this.porchLight.intensity = 0.8 + night01 * 9.5;
    this.interiorLight.intensity = 4.5 + night01 * 5.0;
    this.windowGlowMat.emissiveIntensity = 0.1 + night01 * 1.15;
    this.porchBulbMat.emissiveIntensity = 0.3 + night01 * 2.1;
    this.lampShadeMat.emissiveIntensity = 0.35 + night01 * 1.25;
  }
}
