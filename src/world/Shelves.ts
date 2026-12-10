import * as THREE from 'three';
import type { TextureFactory } from '../core/TextureFactory';
import type { ShelfBayDescriptor } from '../products/ShelfStocking';
import { SECOND_FLOOR_Y } from './Supermarket';
import type { AABBCollider, StoreUpgradeId } from '../types/game';

interface GondolaSpec {
  id: string;
  aisleNum: string;
  category: string;
  accentColor: string;
  x: number;
  z: number;
  baseY?: number;
  length: number;
  doubleSided: boolean;
  singleFacingDirX?: -1 | 1; // for single-sided wall racks (-1 faces West, +1 faces East)
  baysPerSide: number;
  posterHeadline?: string;
  posterSub?: string;
}

const EXPANSION_RACK_SPECS: Record<StoreUpgradeId, GondolaSpec> = {
  rack_gf_west: {
    id: 'rack_gf_west',
    aisleNum: '05',
    category: 'WEST GROCERY WALL',
    accentColor: '#7c3aed',
    x: -7.35,
    z: -1.1,
    baseY: 0,
    length: 4.4,
    doubleSided: false,
    singleFacingDirX: 1,
    baysPerSide: 2,
  },
  rack_gf_east: {
    id: 'rack_gf_east',
    aisleNum: '06',
    category: 'EXPRESS SPECIALS',
    accentColor: '#0ea5e9',
    x: 5.05,
    z: -1.2,
    baseY: 0,
    length: 4.0,
    doubleSided: true,
    baysPerSide: 2,
    posterHeadline: 'HOT DEALS',
    posterSub: 'Everyday Savings',
  },
  second_floor: {
    id: 'rack_f2_east',
    aisleNum: '2A',
    category: 'FLOOR 2 · BEVERAGES',
    accentColor: '#0284c7',
    x: 3.4,
    z: 0.6,
    baseY: SECOND_FLOOR_Y,
    length: 4.6,
    doubleSided: true,
    baysPerSide: 2,
    posterHeadline: 'UPPER FLOOR',
    posterSub: 'Chilled Drinks & More',
  },
  rack_f2_center: {
    id: 'rack_f2_center',
    aisleNum: '2B',
    category: 'FLOOR 2 · SNACKS',
    accentColor: '#ea580c',
    x: -0.4,
    z: 0.6,
    baseY: SECOND_FLOOR_Y,
    length: 4.6,
    doubleSided: true,
    baysPerSide: 2,
    posterHeadline: 'SNACK ZONE',
    posterSub: 'Chips & Chocolates',
  },
  rack_f2_west: {
    id: 'rack_f2_west',
    aisleNum: '2C',
    category: 'FLOOR 2 · FRESH',
    accentColor: '#16a34a',
    x: -4.2,
    z: 0.6,
    baseY: SECOND_FLOOR_Y,
    length: 4.6,
    doubleSided: true,
    baysPerSide: 2,
    posterHeadline: 'FRESH PRODUCE',
    posterSub: 'Orchard Picks',
  },
  rack_f2_wall: {
    id: 'rack_f2_wall',
    aisleNum: '2D',
    category: 'FLOOR 2 · PREMIUM',
    accentColor: '#db2777',
    x: -7.35,
    z: 0.6,
    baseY: SECOND_FLOOR_Y,
    length: 5.0,
    doubleSided: false,
    singleFacingDirX: 1,
    baysPerSide: 2,
  },
};

export class ShelvesSystem {
  public readonly group = new THREE.Group();
  public readonly bayDescriptors: ShelfBayDescriptor[] = [];

  private textures: TextureFactory;
  private colliders: AABBCollider[];
  private metalDark: THREE.MeshStandardMaterial;
  private shelfDeckMat: THREE.MeshStandardMaterial;
  private backPanelMat: THREE.MeshStandardMaterial;
  private builtExpansions = new Set<StoreUpgradeId>();

  constructor(textures: TextureFactory, colliders: AABBCollider[]) {
    this.group.name = 'SupermarketShelves';
    this.textures = textures;
    this.colliders = colliders;

    const specs: GondolaSpec[] = [
      {
        id: 'gondola_1',
        aisleNum: '01',
        category: 'DAIRY & BAKERY',
        accentColor: '#0284c7',
        x: -4.2,
        z: -1.3,
        length: 4.4,
        doubleSided: true,
        baysPerSide: 2,
        posterHeadline: 'FARM MILK',
        posterSub: 'Chilled Daily',
      },
      {
        id: 'gondola_2',
        aisleNum: '02',
        category: 'PANTRY & GRAINS',
        accentColor: '#d97706',
        x: -0.9,
        z: -1.3,
        length: 4.4,
        doubleSided: true,
        baysPerSide: 2,
        posterHeadline: 'BASMATI RICE',
        posterSub: 'Family Pack Value',
      },
      {
        id: 'gondola_3',
        aisleNum: '03',
        category: 'DRINKS & SNACKS',
        accentColor: '#16a34a',
        x: 2.4,
        z: -1.3,
        length: 4.4,
        doubleSided: true,
        baysPerSide: 2,
        posterHeadline: 'COOL DRINKS',
        posterSub: 'Grab & Refresh',
      },
      {
        id: 'wall_shelf_east',
        aisleNum: '04',
        category: 'PRODUCE & ESSENTIALS',
        accentColor: '#dc2626',
        x: 7.35,
        z: -1.2,
        length: 5.4,
        doubleSided: false,
        singleFacingDirX: -1,
        baysPerSide: 2,
      },
    ];

    this.metalDark = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.72,
    });
    this.shelfDeckMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.12,
    });
    this.backPanelMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.52,
      metalness: 0.08,
    });

    for (const spec of specs) {
      this.buildGondolaUnit(spec);
    }
  }

  public addExpansionRack(upgradeId: StoreUpgradeId): ShelfBayDescriptor[] {
    if (this.builtExpansions.has(upgradeId)) return [];
    const spec = EXPANSION_RACK_SPECS[upgradeId];
    if (!spec) return [];
    this.builtExpansions.add(upgradeId);
    return this.buildGondolaUnit(spec);
  }

  private buildGondolaUnit(spec: GondolaSpec): ShelfBayDescriptor[] {
    const newBays: ShelfBayDescriptor[] = [];
    const baseY = spec.baseY ?? 0;
    const unit = new THREE.Group();
    unit.position.set(spec.x, baseY, spec.z);

    const depth = spec.doubleSided ? 1.04 : 0.62;
    const height = 2.05;
    const len = spec.length;
    const shelfHeights = [0.22, 0.72, 1.22, 1.7];
    const sideWidth = spec.doubleSided ? depth / 2 - 0.04 : depth - 0.08;
    const singleDir = spec.singleFacingDirX ?? -1;

    // 1. Heavy steel base kickplate
    const base = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.16, len), this.metalDark);
    base.position.y = 0.08;
    base.castShadow = true;
    base.receiveShadow = true;
    unit.add(base);

    // 2. Central/Back perforated pegboard spine
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, height - 0.16, len - 0.06),
      this.backPanelMat,
    );
    const spineX = spec.doubleSided ? 0 : -singleDir * (depth / 2 - 0.05);
    spine.position.set(spineX, height / 2 + 0.08, 0);
    spine.castShadow = true;
    spine.receiveShadow = true;
    unit.add(spine);

    // 3. Structural steel uprights (front, middle divider, back)
    const uprightZs = [-len / 2 + 0.06, 0, len / 2 - 0.06];
    const postX = spec.doubleSided ? 0 : -singleDir * (depth / 2 - 0.06);
    for (const uz of uprightZs) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, height, 0.09), this.metalDark);
      post.position.set(postX, height / 2, uz);
      post.castShadow = true;
      unit.add(post);
    }

    // 4. Top header cap bar
    const topCap = new THREE.Mesh(
      new THREE.BoxGeometry(depth * 0.72, 0.07, len + 0.02),
      this.metalDark,
    );
    topCap.position.y = height + 0.02;
    unit.add(topCap);

    // 5. Four tiered shelf decks + crisp under-shelf warm LED light strips
    const ledStripMat = new THREE.MeshStandardMaterial({
      color: 0xfffef8,
      emissive: 0xfff7e6,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    for (let idx = 0; idx < shelfHeights.length; idx++) {
      const sy = shelfHeights[idx];
      const addLed = idx > 0;
      if (spec.doubleSided) {
        const deckW = new THREE.Mesh(
          new THREE.BoxGeometry(sideWidth, 0.04, len - 0.06),
          this.shelfDeckMat,
        );
        deckW.position.set(-sideWidth / 2 - 0.02, sy, 0);
        deckW.receiveShadow = true;
        unit.add(deckW);

        const deckE = new THREE.Mesh(
          new THREE.BoxGeometry(sideWidth, 0.04, len - 0.06),
          this.shelfDeckMat,
        );
        deckE.position.set(sideWidth / 2 + 0.02, sy, 0);
        deckE.receiveShadow = true;
        unit.add(deckE);

        if (addLed) {
          const ledW = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, len - 0.14), ledStripMat);
          ledW.position.set(-depth / 2 + 0.07, sy - 0.024, 0);
          const ledE = ledW.clone();
          ledE.position.x = depth / 2 - 0.07;
          unit.add(ledW, ledE);
        }
      } else {
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(sideWidth, 0.04, len - 0.06),
          this.shelfDeckMat,
        );
        deck.position.set(singleDir * 0.04, sy, 0);
        deck.receiveShadow = true;
        unit.add(deck);

        if (addLed) {
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, len - 0.14), ledStripMat);
          led.position.set(singleDir * (depth / 2 - 0.08), sy - 0.024, 0);
          unit.add(led);
        }
      }
    }

    // 6. Per-bay dynamic price-tag strips & ShelfBayDescriptors for physical stocking
    const bayLen = (len - 0.14) / spec.baysPerSide;
    const sides: (-1 | 1)[] = spec.doubleSided ? [-1, 1] : [singleDir];

    for (const facingDirX of sides) {
      const sideTag = facingDirX === -1 ? 'W' : 'E';
      for (let b = 0; b < spec.baysPerSide; b++) {
        const localBayZ = -len / 2 + 0.07 + bayLen * (b + 0.5);
        const bayId = `${spec.id}_${sideTag}_bay${b + 1}`;

        const bayStripMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.42,
        });
        const stripMeshes: THREE.Mesh[] = [];

        const stripX =
          facingDirX === -1
            ? spec.doubleSided
              ? -depth / 2 + 0.008
              : -depth / 2 + 0.018
            : spec.doubleSided
              ? depth / 2 - 0.008
              : depth / 2 - 0.018;

        for (const sy of shelfHeights) {
          const rail = new THREE.Mesh(
            new THREE.PlaneGeometry(bayLen - 0.12, 0.06),
            bayStripMat,
          );
          rail.position.set(stripX + facingDirX * 0.012, sy - 0.006, localBayZ);
          rail.rotation.y = facingDirX === 1 ? Math.PI / 2 : -Math.PI / 2;
          unit.add(rail);
          stripMeshes.push(rail);
        }

        const dividerZ = localBayZ + bayLen / 2;
        if (b < spec.baysPerSide - 1) {
          const divider = new THREE.Mesh(
            new THREE.BoxGeometry(sideWidth, 0.06, 0.025),
            this.metalDark,
          );
          divider.position.set(
            facingDirX * (sideWidth / 2 + 0.02),
            shelfHeights[2] + 0.04,
            dividerZ,
          );
          unit.add(divider);
        }

        const desc: ShelfBayDescriptor = {
          bayId,
          aisleLabel: `${baseY > 1 ? 'Floor 2 · ' : ''}Aisle ${spec.aisleNum} (${sideTag}${b + 1})`,
          centerX: spec.x + (spec.doubleSided ? 0 : -singleDir * 0.04),
          centerZ: spec.z + localBayZ,
          baseY,
          facingDirX,
          bayLengthZ: bayLen,
          deckDepthX: sideWidth,
          tierHeights: shelfHeights,
          priceStripMeshes: stripMeshes,
        };
        this.bayDescriptors.push(desc);
        newBays.push(desc);
      }
    }

    // 7. End-cap promotional display on front end (+Z) for double-sided gondolas
    if (spec.doubleSided && spec.posterHeadline && spec.posterSub) {
      const endCap = new THREE.Mesh(new THREE.BoxGeometry(depth, height, 0.08), this.metalDark);
      endCap.position.set(0, height / 2, len / 2 + 0.04);
      unit.add(endCap);

      const promoTex = this.textures.createPromoPosterTexture(
        spec.posterHeadline,
        spec.posterSub,
        '#1e293b',
        spec.accentColor,
      );
      const promoMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(depth - 0.14, 1.15),
        new THREE.MeshStandardMaterial({ map: promoTex, roughness: 0.35 }),
      );
      promoMesh.position.set(0, 1.32, len / 2 + 0.085);
      unit.add(promoMesh);

      const ledge = new THREE.Mesh(
        new THREE.BoxGeometry(depth - 0.06, 0.05, 0.34),
        this.shelfDeckMat,
      );
      ledge.position.set(0, 0.56, len / 2 + 0.22);
      unit.add(ledge);

      this.addSampleDisplayPack(unit, -0.24, 0.585, len / 2 + 0.22, spec.accentColor);
      this.addSampleDisplayPack(unit, 0.02, 0.585, len / 2 + 0.22, '#f59e0b');
      this.addSampleDisplayPack(unit, 0.26, 0.585, len / 2 + 0.22, spec.accentColor);
    }

    // 8. Overhead hanging aisle sign suspended from ceiling
    if (spec.doubleSided) {
      const signTex = this.textures.createAisleSignTexture(
        spec.aisleNum,
        spec.category,
        spec.accentColor,
      );
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 });
      const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 0.06), signMat);
      signBoard.position.set(0, 3.05, 0);
      unit.add(signBoard);

      const rodGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.52, 6);
      const rodL = new THREE.Mesh(rodGeo, this.metalDark);
      rodL.position.set(-0.55, 3.48, 0);
      const rodR = new THREE.Mesh(rodGeo, this.metalDark);
      rodR.position.set(0.55, 3.48, 0);
      unit.add(rodL, rodR);
    }

    this.group.add(unit);

    // 9. Floor-scoped AABB Collider
    this.colliders.push({
      id: `collider_${spec.id}`,
      minX: spec.x - depth / 2 - 0.04,
      maxX: spec.x + depth / 2 + 0.04,
      minZ: spec.z - len / 2 - 0.05,
      maxZ: spec.z + len / 2 + (spec.doubleSided ? 0.36 : 0.05),
      minY: baseY,
      maxY: baseY + 3.4,
    });

    return newBays;
  }

  private addSampleDisplayPack(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    accentHex: string,
  ): void {
    const pack = new THREE.Group();
    pack.position.set(x, y, z);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.24, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 }),
    );
    body.position.y = 0.12;
    body.castShadow = true;

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.164, 0.09, 0.124),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.38 }),
    );
    band.position.y = 0.14;

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.028, 0.035, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }),
    );
    cap.position.set(0.03, 0.255, 0);

    pack.add(body, band, cap);
    parent.add(pack);
  }
}
