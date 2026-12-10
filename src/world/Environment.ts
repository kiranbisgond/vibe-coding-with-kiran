import * as THREE from 'three';
import type { TextureFactory } from '../core/TextureFactory';
import type { AABBCollider } from '../types/game';

export class ExteriorEnvironment {
  public readonly group = new THREE.Group();
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private lampLights: THREE.PointLight[] = [];
  private vehicleHeadlightMats: THREE.MeshStandardMaterial[] = [];

  constructor(textures: TextureFactory, colliders: AABBCollider[]) {
    this.group.name = 'ExteriorEnvironment';

    // Large landscaped grass terrain extending out into the horizon fog
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x628b48,
      roughness: 0.92,
      metalness: 0.0,
    });
    const terrain = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), grassMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.04;
    terrain.receiveShadow = true;
    this.group.add(terrain);

    // Concrete sidewalk apron extending smoothly in front of both the Supermarket AND Manager's House
    const sidewalkTex = textures.createSidewalkTexture(14, 3);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.84,
      metalness: 0.02,
    });
    const frontSidewalk = new THREE.Mesh(new THREE.BoxGeometry(30, 0.08, 4.6), sidewalkMat);
    frontSidewalk.position.set(3.5, -0.02, 8.3);
    frontSidewalk.receiveShadow = true;
    this.group.add(frontSidewalk);

    // Curb edge
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xb5b2aa, roughness: 0.88 });
    const curb = new THREE.Mesh(new THREE.BoxGeometry(30, 0.14, 0.22), curbMat);
    curb.position.set(3.5, 0.01, 10.65);
    curb.receiveShadow = true;
    this.group.add(curb);

    // Asphalt parking lot & street in front
    const asphaltTex = textures.createAsphaltTexture(14, 8);
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    const parkingLot = new THREE.Mesh(new THREE.PlaneGeometry(54, 22), asphaltMat);
    parkingLot.rotation.x = -Math.PI / 2;
    parkingLot.position.set(3, -0.015, 21.5);
    parkingLot.receiveShadow = true;
    this.group.add(parkingLot);

    // Crisp painted white parking lines
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const stripeGeo = new THREE.PlaneGeometry(0.14, 4.6);
    for (let x = -12; x <= 15; x += 3.0) {
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(x, 0.005, 13.4);
      this.group.add(stripe);
    }

    // Yellow road center dashes
    const yellowStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dashGeo = new THREE.PlaneGeometry(2.6, 0.18);
    for (let x = -20; x <= 24; x += 5.2) {
      const dash = new THREE.Mesh(dashGeo, yellowStripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.005, 21.5);
      this.group.add(dash);
    }

    // Composite modern exterior street lamps along sidewalk (turn warm bright amber at dusk/night!)
    this.addStreetLamp(-8.5, 10.1, true);
    this.addStreetLamp(8.8, 10.1, true);
    this.addStreetLamp(16.8, 10.1, true);
    this.addStreetLamp(-15.5, 16.5, false);

    // Concrete planter boxes flanking the storefront entrance
    this.addPlanter(-5.2, 7.1, colliders);
    this.addPlanter(5.2, 7.1, colliders);

    // Parked Supermarket Delivery Van & Neighborhood Sedan for street realism
    this.addDeliveryVan(-7.5, 13.8, colliders);
    this.addParkedSedan(7.5, 13.8, 0x1e40af, colliders);

    // Composite multi-part trees ringing the outdoor perimeter (clear of the East Manager's House!)
    const treePositions: [number, number, number][] = [
      [-13.5, 7.5, 1.08],
      [-15.0, 0.5, 0.96],
      [-14.2, -7.0, 1.12],
      [18.8, 7.2, 1.04],
      [19.6, -1.2, 1.14],
      [16.2, -7.8, 0.96],
      [-18.0, 26.0, 1.18],
      [-6.0, 27.5, 0.95],
      [7.0, 27.0, 1.1],
      [19.0, 25.5, 1.05],
    ];
    treePositions.forEach(([x, z, scale], idx) => {
      this.addCompositeTree(x, z, scale, idx);
    });

    // Perimeter boundary colliders (expanded East to include the cozy Manager's House yard!)
    colliders.push(
      { id: 'ext_bound_south', minX: -22, maxX: 24, minZ: 17.5, maxZ: 18.5 },
      { id: 'ext_bound_west', minX: -12.5, maxX: -11.5, minZ: -13, maxZ: 18.5 },
      { id: 'ext_bound_east', minX: 18.5, maxX: 19.5, minZ: -13, maxZ: 18.5 },
      { id: 'ext_bound_house_north', minX: 8.0, maxX: 19.0, minZ: -4.2, maxZ: -3.4 },
    );
  }

  public setNightFactor(night01: number): void {
    const clamped = THREE.MathUtils.clamp(night01, 0, 1);
    for (const mat of this.lampBulbMats) {
      mat.emissiveIntensity = 0.25 + clamped * 2.4;
    }
    for (const light of this.lampLights) {
      light.intensity = clamped * 11.5;
    }
    for (const hMat of this.vehicleHeadlightMats) {
      hMat.emissiveIntensity = 0.15 + clamped * 1.6;
    }
  }

  private addStreetLamp(x: number, z: number, addPointLight: boolean): void {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.72,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.35, 10), poleMat);
    base.position.y = 0.175;
    lamp.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 10), poleMat);
    pole.position.y = 2.2;
    pole.castShadow = true;
    lamp.add(pole);

    const armDir = x < 0 ? 1 : -1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), poleMat);
    arm.position.set(armDir * 0.42, 4.25, 0);
    lamp.add(arm);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.24), poleMat);
    head.position.set(armDir * 0.75, 4.21, 0);
    lamp.add(head);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e7,
      emissive: 0xffd28a,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    this.lampBulbMats.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.16), bulbMat);
    bulb.position.set(armDir * 0.75, 4.15, 0);
    lamp.add(bulb);

    if (addPointLight) {
      const pt = new THREE.PointLight(0xffcf7a, 0, 14, 1.7);
      pt.position.set(armDir * 0.75, 3.85, 0);
      lamp.add(pt);
      this.lampLights.push(pt);
    }

    this.group.add(lamp);
  }

  private addDeliveryVan(x: number, z: number, colliders: AABBCollider[]): void {
    const van = new THREE.Group();
    van.position.set(x, 0, z);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.18 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.55 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 0.2,
      roughness: 0.15,
    });
    this.vehicleHeadlightMats.push(headlightMat);

    // Cargo box + cab
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.65, 2.75), bodyMat);
    cargo.position.set(0, 1.25, 0.52);
    cargo.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.26, 2.77), stripeMat);
    stripe.position.set(0, 1.15, 0.52);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.32, 1.3), bodyMat);
    cab.position.set(0, 1.08, -1.48);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 0.08), glassMat);
    windshield.position.set(0, 1.32, -2.12);
    windshield.rotation.x = 0.22;
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 0.18), tireMat);
    bumper.position.set(0, 0.48, -2.14);

    for (const hx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), headlightMat);
      hl.position.set(hx, 0.78, -2.14);
      van.add(hl);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10);
    rimGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.92, -1.35], [0.92, -1.35], [-0.92, 1.2], [0.92, 1.2]]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.36, wz);
      const r = new THREE.Mesh(rimGeo, rimMat);
      r.position.set(wx, 0.36, wz);
      van.add(w, r);
    }

    van.add(cargo, stripe, cab, windshield, bumper);
    this.group.add(van);

    colliders.push({
      id: 'parked_delivery_van',
      minX: x - 1.1,
      maxX: x + 1.1,
      minZ: z - 2.3,
      maxZ: z + 2.0,
    });
  }

  private addParkedSedan(x: number, z: number, colorHex: number, colliders: AABBCollider[]): void {
    const car = new THREE.Group();
    car.position.set(x, 0, z);

    const paintMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.6 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 0.18,
      roughness: 0.15,
    });
    this.vehicleHeadlightMats.push(headlightMat);

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 3.85), paintMat);
    lowerBody.position.y = 0.58;
    lowerBody.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 1.95), paintMat);
    cabin.position.set(0, 1.08, 0.12);
    cabin.castShadow = true;
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 1.8), glassMat);
    glassBand.position.set(0, 1.08, 0.12);

    for (const hx of [-0.6, 0.6]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headlightMat);
      hl.position.set(hx, 0.62, -1.94);
      car.add(hl);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.84, -1.2], [0.84, -1.2], [-0.84, 1.2], [0.84, 1.2]]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.32, wz);
      car.add(w);
    }

    car.add(lowerBody, cabin, glassBand);
    this.group.add(car);

    colliders.push({
      id: `parked_car_${x}`,
      minX: x - 1.0,
      maxX: x + 1.0,
      minZ: z - 2.05,
      maxZ: z + 2.05,
    });
  }

  private addPlanter(x: number, z: number, colliders: AABBCollider[]): void {
    const planter = new THREE.Group();
    planter.position.set(x, 0, z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 0.65), stoneMat);
    box.position.y = 0.26;
    box.castShadow = true;
    box.receiveShadow = true;
    planter.add(box);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 });
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.75), rimMat);
    rim.position.y = 0.54;
    planter.add(rim);

    const soilMat = new THREE.MeshStandardMaterial({ color: 0x453224, roughness: 0.96 });
    const soil = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.52), soilMat);
    soil.position.y = 0.52;
    planter.add(soil);

    // Multi-part sculpted ornamental shrubs
    const leafColors = [0x2f6f3e, 0x3b8549, 0x4a9b56];
    for (let i = -1; i <= 1; i++) {
      const shrubMat = new THREE.MeshStandardMaterial({
        color: leafColors[(i + 1) % leafColors.length],
        roughness: 0.85,
      });
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), shrubMat);
      bush.position.set(i * 0.42, 0.76 + (i === 0 ? 0.08 : 0), 0);
      bush.scale.set(1.05, 0.88, 0.95);
      bush.castShadow = true;
      planter.add(bush);
    }

    this.group.add(planter);
    colliders.push({
      id: `planter_${x}`,
      minX: x - 0.85,
      maxX: x + 0.85,
      minZ: z - 0.42,
      maxZ: z + 0.42,
    });
  }

  private addCompositeTree(x: number, z: number, scale: number, seed: number): void {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4331, roughness: 0.94 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 8), barkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    tree.add(trunk);

    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.35, 7), barkMat);
    rootFlare.position.y = 0.175;
    tree.add(rootFlare);

    // Layered crown clusters with natural hue variation
    const foliagePalette = [0x3b7a42, 0x2f6b3a, 0x4c8c4a, 0x35733e];
    const crownMat1 = new THREE.MeshStandardMaterial({
      color: foliagePalette[seed % foliagePalette.length],
      roughness: 0.86,
    });
    const crownMat2 = new THREE.MeshStandardMaterial({
      color: foliagePalette[(seed + 2) % foliagePalette.length],
      roughness: 0.84,
    });

    const lowerCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), crownMat1);
    lowerCrown.position.set(0, 2.75, 0);
    lowerCrown.scale.set(1.15, 0.85, 1.1);
    lowerCrown.castShadow = true;
    tree.add(lowerCrown);

    const upperCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 1), crownMat2);
    upperCrown.position.set(0.35, 3.65, -0.2);
    upperCrown.castShadow = true;
    tree.add(upperCrown);

    const sideCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), crownMat1);
    sideCrown.position.set(-0.55, 3.1, 0.38);
    sideCrown.castShadow = true;
    tree.add(sideCrown);

    this.group.add(tree);
  }
}
