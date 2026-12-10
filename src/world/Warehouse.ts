import * as THREE from 'three';
import type { TextureFactory } from '../core/TextureFactory';
import type { AABBCollider, InteractableTarget } from '../types/game';

export class WarehouseRoom {
  public readonly group = new THREE.Group();
  private switchLever: THREE.Mesh;
  private switchLedMat: THREE.MeshStandardMaterial;

  constructor(
    textures: TextureFactory,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
  ) {
    this.group.name = 'WarehouseRoom';

    // 1. Sealed industrial concrete floor (X: -8..8, Z: -11.5..-6.0)
    const floorTex = textures.createWarehouseFloorTexture(6, 3);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.84,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 5.5), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.002, -8.75);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Hazard safety stripe along doorway threshold & delivery bay
    const hazardTex = textures.createHazardStripeTexture(4);
    const hazardMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const doorwayStripe = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.26), hazardMat);
    doorwayStripe.rotation.x = -Math.PI / 2;
    doorwayStripe.position.set(0, 0.01, -6.0);
    this.group.add(doorwayStripe);

    // Delivery drop zone border in warehouse
    const deliveryMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const zoneW = 3.6;
    const zoneD = 2.4;
    const zoneCenter = { x: -3.6, z: -8.8 };
    const topBar = new THREE.Mesh(new THREE.PlaneGeometry(zoneW, 0.08), deliveryMat);
    topBar.rotation.x = -Math.PI / 2;
    topBar.position.set(zoneCenter.x, 0.012, zoneCenter.z - zoneD / 2);
    const botBar = topBar.clone();
    botBar.position.z = zoneCenter.z + zoneD / 2;
    const leftBar = new THREE.Mesh(new THREE.PlaneGeometry(0.08, zoneD), deliveryMat);
    leftBar.rotation.x = -Math.PI / 2;
    leftBar.position.set(zoneCenter.x - zoneW / 2, 0.012, zoneCenter.z);
    const rightBar = leftBar.clone();
    rightBar.position.x = zoneCenter.x + zoneW / 2;
    this.group.add(topBar, botBar, leftBar, rightBar);

    // 2. Ceiling & Warehouse Walls
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xd9dde2,
      roughness: 0.9,
    });
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 5.5),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.92 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 4.2, -8.75);
    this.group.add(ceiling);

    // Back wall (Z = -11.5)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16.3, 4.2, 0.3), wallMat);
    backWall.position.set(0, 2.1, -11.5);
    backWall.receiveShadow = true;
    this.group.add(backWall);

    // Side warehouse walls
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 5.6), wallMat);
    westWall.position.set(-8.0, 2.1, -8.75);
    this.group.add(westWall);

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 5.6), wallMat);
    eastWall.position.set(8.0, 2.1, -8.75);
    this.group.add(eastWall);

    // Partition wall between Sales Floor and Warehouse (Z = -6.0) with wide open doorway X: -1.5..+1.5
    const partWallTex = textures.createWallTexture(2, 1);
    const partMat = new THREE.MeshStandardMaterial({ map: partWallTex, roughness: 0.85 });

    const partLeft = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.2, 0.28), partMat);
    partLeft.position.set(-4.75, 2.1, -6.0);
    partLeft.receiveShadow = true;
    this.group.add(partLeft);

    const partRight = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.2, 0.28), partMat);
    partRight.position.set(4.75, 2.1, -6.0);
    partRight.receiveShadow = true;
    this.group.add(partRight);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.55, 0.28), partMat);
    lintel.position.set(0, 3.42, -6.0);
    this.group.add(lintel);

    // Steel doorway frame
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.65,
    });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.66, 0.34), frameMat);
    postL.position.set(-1.5, 1.33, -6.0);
    const postR = postL.clone();
    postR.position.x = 1.5;
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.12, 0.34), frameMat);
    headerBar.position.set(0, 2.66, -6.0);
    this.group.add(postL, postR, headerBar);

    // Overhead "STORAGE / WAREHOUSE" sign facing sales floor
    const storageSignTex = textures.createAisleSignTexture('WH', 'STORAGE & RECEIVING', '#ea580c');
    const storageSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.48, 0.06),
      new THREE.MeshStandardMaterial({ map: storageSignTex, roughness: 0.4 }),
    );
    storageSign.position.set(0, 3.05, -5.83);
    this.group.add(storageSign);

    // 3. Wall-mounted Store Lighting Control Switch (on sales floor side right next to doorway!)
    const switchGroup = new THREE.Group();
    switchGroup.position.set(1.95, 1.42, -5.84);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }),
    );
    this.switchLever = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.5 }),
    );
    this.switchLever.position.set(0, -0.02, 0.03);
    this.switchLever.rotation.x = -0.35;

    this.switchLedMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.0,
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), this.switchLedMat);
    led.position.set(0, 0.1, 0.025);

    switchGroup.add(plate, this.switchLever, led);
    this.group.add(switchGroup);

    const switchProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.55, 0.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    switchProxy.position.set(1.95, 1.42, -5.78);
    switchProxy.layers.set(1);
    this.group.add(switchProxy);

    interactables.push({
      id: 'store_light_switch',
      type: 'light_switch',
      label: 'Main Store Light Panel',
      actionText: 'Toggle Ceiling Lights',
      subText: 'Mode: Daylight Bright (Try [F] Flashlight in Dim mode)',
      proxyMesh: switchProxy,
      highlightRoot: switchGroup,
      maxDistance: 2.8,
    });

    // 4. Heavy-Duty Industrial Steel Pallet Racks
    this.buildPalletRack(4.6, -10.6, 4.2, colliders, interactables, 'warehouse_rack_1', 'Storage Rack A');
    this.buildPalletRack(7.0, -8.0, 3.0, colliders, interactables, 'warehouse_rack_2', 'Storage Rack B', Math.PI / 2);

    // Stacked wooden shipping pallets + starter sealed supply boxes in delivery bay
    this.addWoodenPallet(-6.4, -10.3);
    this.addWoodenPallet(-6.4, -8.9);

    // 5. Colliders for warehouse perimeter & partition wall (ground floor only)
    colliders.push(
      { id: 'wh_back', minX: -8.3, maxX: 8.3, minZ: -11.8, maxZ: -11.2, minY: 0, maxY: 3.6 },
      { id: 'wh_west', minX: -8.3, maxX: -7.7, minZ: -11.6, maxZ: -5.9, minY: 0, maxY: 3.6 },
      { id: 'wh_east', minX: 7.7, maxX: 8.3, minZ: -11.6, maxZ: -5.9, minY: 0, maxY: 3.6 },
      { id: 'wh_part_left', minX: -8.2, maxX: -1.45, minZ: -6.22, maxZ: -5.78, minY: 0, maxY: 3.6 },
      { id: 'wh_part_right', minX: 1.45, maxX: 8.2, minZ: -6.22, maxZ: -5.78, minY: 0, maxY: 3.6 },
    );
  }

  public syncSwitchVisual(bright: boolean): void {
    this.switchLever.rotation.x = bright ? -0.35 : 0.35;
    this.switchLedMat.color.setHex(bright ? 0x22c55e : 0xf59e0b);
    this.switchLedMat.emissive.setHex(bright ? 0x22c55e : 0xf59e0b);
  }

  private buildPalletRack(
    x: number,
    z: number,
    length: number,
    colliders: AABBCollider[],
    interactables: InteractableTarget[],
    id: string,
    label: string,
    rotY = 0,
  ): void {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = rotY;

    const steelBlue = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.42,
      metalness: 0.65,
    });
    const beamOrange = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.46,
      metalness: 0.4,
    });
    const deckWood = new THREE.MeshStandardMaterial({
      color: 0xb08968,
      roughness: 0.88,
    });

    const depth = 0.95;
    const height = 2.7;

    // 4 Vertical steel columns
    const xs = [-length / 2 + 0.06, length / 2 - 0.06];
    const zs = [-depth / 2 + 0.06, depth / 2 - 0.06];
    for (const px of xs) {
      for (const pz of zs) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.08), steelBlue);
        post.position.set(px, height / 2, pz);
        post.castShadow = true;
        rack.add(post);
      }
    }

    // 3 Levels of orange horizontal load beams + timber decking
    for (const sy of [0.35, 1.35, 2.35]) {
      const beamF = new THREE.Mesh(new THREE.BoxGeometry(length, 0.09, 0.06), beamOrange);
      beamF.position.set(0, sy, depth / 2 - 0.05);
      const beamB = beamF.clone();
      beamB.position.z = -depth / 2 + 0.05;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(length - 0.14, 0.04, depth - 0.14), deckWood);
      deck.position.set(0, sy + 0.05, 0);
      deck.receiveShadow = true;
      rack.add(beamF, beamB, deck);
    }

    // Add cardboard reserve crates on top tier for authentic storage atmosphere
    const cartonMat = new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.86 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0x7c5832, roughness: 0.65 });
    for (let i = -1; i <= 1; i++) {
      const crate = new THREE.Group();
      crate.position.set(i * 0.95, 2.39, 0);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.56), cartonMat);
      box.position.y = 0.21;
      const tape = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.04, 0.08), tapeMat);
      tape.position.y = 0.41;
      crate.add(box, tape);
      rack.add(crate);
    }

    this.group.add(rack);

    const halfW = rotY === 0 ? length / 2 + 0.06 : depth / 2 + 0.06;
    const halfD = rotY === 0 ? depth / 2 + 0.06 : length / 2 + 0.06;

    colliders.push({
      id: `collider_${id}`,
      minX: x - halfW,
      maxX: x + halfW,
      minZ: z - halfD,
      maxZ: z + halfD,
      minY: 0,
      maxY: 3.4,
    });

    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2, height, halfD * 2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.set(x, height / 2, z);
    proxy.layers.set(1);
    this.group.add(proxy);

    interactables.push({
      id,
      type: 'warehouse_rack',
      label,
      actionText: 'Inspect Storage Bay',
      subText: 'Capacity: 12 Delivery Boxes · Backroom Supply Storage',
      proxyMesh: proxy,
      highlightRoot: rack,
      maxDistance: 3.2,
    });
  }

  private addWoodenPallet(x: number, z: number): void {
    const pallet = new THREE.Group();
    pallet.position.set(x, 0, z);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.92 });

    for (let i = -2; i <= 2; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.14), woodMat);
      slat.position.set(0, 0.12, i * 0.22);
      pallet.add(slat);
    }
    for (let sx = -0.45; sx <= 0.45; sx += 0.45) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 1.05), woodMat);
      runner.position.set(sx, 0.055, 0);
      pallet.add(runner);
    }
    this.group.add(pallet);
  }
}
