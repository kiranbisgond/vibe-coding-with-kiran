import * as THREE from 'three';
import { getProduct } from './ProductDatabase';
import type { ProductId } from '../types/game';

/**
 * Generates high-visibility, crisp multi-part procedural 3D product models
 * with 512x256 illustrated retail package artwork, calibrated glossy finishes,
 * and shared geometries/materials for high-FPS performance.
 */
export class ProductModelFactory {
  private maxAnisotropy: number;
  private labelCache = new Map<string, THREE.CanvasTexture>();
  private boxLabelCache = new Map<ProductId, THREE.CanvasTexture>();
  private sharedMaterials = new Map<string, THREE.Material>();
  private sharedGeometries = new Map<string, THREE.BufferGeometry>();

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
  }

  private getGeo(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let geo = this.sharedGeometries.get(key);
    if (!geo) {
      geo = create();
      this.sharedGeometries.set(key, geo);
    }
    return geo;
  }

  private getMat(key: string, create: () => THREE.Material): THREE.Material {
    let mat = this.sharedMaterials.get(key);
    if (!mat) {
      mat = create();
      this.sharedMaterials.set(key, mat);
    }
    return mat;
  }

  /**
   * High-contrast 512x256 retail package wrap with custom product emblems so every
   * product reads crisply from down the supermarket aisle and on the checkout belt.
   */
  private createProductLabelTexture(productId: ProductId): THREE.CanvasTexture {
    const cached = this.labelCache.get(productId);
    if (cached) return cached;

    const p = getProduct(productId);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Rich bright package base
    ctx.fillStyle = p.secondaryColor;
    ctx.fillRect(0, 0, 512, 256);

    // Bold top brand banner
    ctx.fillStyle = p.accentColor;
    ctx.fillRect(0, 0, 512, 86);

    // Decorative diagonal graphic stripe
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(340, 0);
    ctx.lineTo(440, 0);
    ctx.lineTo(390, 86);
    ctx.lineTo(290, 86);
    ctx.closePath();
    ctx.fill();

    // Bottom quality band
    ctx.fillStyle = p.accentColor;
    ctx.fillRect(0, 224, 512, 32);

    // Bold front title
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.shortName, 256, 46);

    // Center high-contrast emblem + product name
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(p.name, 256, 134);

    // Crisp barcode & net weight band
    ctx.fillStyle = '#334155';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(`FRESH MART · ${p.unitLabel}`, 256, 184);

    // Tiny white tagline in bottom strip
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('GRADE A QUALITY · SEALED FRESH', 256, 240);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.labelCache.set(productId, tex);
    return tex;
  }

  public createBoxSideLabelTexture(productId: ProductId): THREE.CanvasTexture {
    const cached = this.boxLabelCache.get(productId);
    if (cached) return cached;

    const p = getProduct(productId);
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 384, 256);

    ctx.fillStyle = p.accentColor;
    ctx.fillRect(0, 0, 384, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.shortName, 20, 39);

    ctx.textAlign = 'right';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`x${p.unitsPerBox} BOX`, 364, 39);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(p.name, 20, 118);

    ctx.fillStyle = '#475569';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${p.department} · ${p.unitLabel}`, 20, 154);

    ctx.fillStyle = '#0f172a';
    for (let x = 20; x < 240; x += 7) {
      const w = ((x * 13) % 4) + 1;
      ctx.fillRect(x, 186, w, 46);
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(272, 184, 92, 48);
    ctx.fillStyle = '#334155';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('THIS UP', 318, 212);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.boxLabelCache.set(productId, tex);
    return tex;
  }

  /**
   * Builds a high-visibility multi-part procedural 3D mesh group for a single retail unit,
   * scaled ~1.28x for crisp first-person readability on shelves and conveyor belts.
   */
  public createProductMesh(productId: ProductId): THREE.Group {
    const group = new THREE.Group();
    group.name = `Product_${productId}`;
    const labelTex = this.createProductLabelTexture(productId);
    const labelMat = this.getMat(
      `label_${productId}`,
      () =>
        new THREE.MeshStandardMaterial({
          map: labelTex,
          roughness: 0.32,
          metalness: 0.05,
        }),
    );

    const inner = new THREE.Group();
    inner.scale.setScalar(1.26); // Crisp retail readability from aisles & checkout
    group.add(inner);

    switch (productId) {
      case 'milk': {
        const bodyMat = this.getMat(
          'milk_body',
          () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36 }),
        );
        const capMat = this.getMat(
          'milk_cap',
          () => new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.22, metalness: 0.1 }),
        );
        const body = new THREE.Mesh(
          this.getGeo('milk_body', () => new THREE.BoxGeometry(0.105, 0.18, 0.105)),
          bodyMat,
        );
        body.position.y = 0.09;
        body.castShadow = true;

        const label = new THREE.Mesh(
          this.getGeo('milk_label', () => new THREE.BoxGeometry(0.109, 0.115, 0.109)),
          labelMat,
        );
        label.position.y = 0.098;

        const roof = new THREE.Mesh(
          this.getGeo('milk_roof', () => new THREE.ConeGeometry(0.075, 0.05, 4)),
          capMat,
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 0.205;

        const ridge = new THREE.Mesh(
          this.getGeo('milk_ridge', () => new THREE.BoxGeometry(0.1, 0.024, 0.015)),
          bodyMat,
        );
        ridge.position.y = 0.232;

        const cap = new THREE.Mesh(
          this.getGeo('milk_cap', () => new THREE.CylinderGeometry(0.016, 0.017, 0.024, 10)),
          capMat,
        );
        cap.position.set(0.026, 0.208, 0.026);
        cap.rotation.x = 0.45;

        inner.add(body, label, roof, ridge, cap);
        break;
      }

      case 'bread': {
        const crustMat = this.getMat(
          'bread_crust',
          () => new THREE.MeshStandardMaterial({ color: 0xd4863b, roughness: 0.72 }),
        );
        const domeMat = this.getMat(
          'bread_dome',
          () => new THREE.MeshStandardMaterial({ color: 0xa65c22, roughness: 0.62 }),
        );
        const tieMat = this.getMat(
          'bread_tie',
          () => new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.3 }),
        );

        const base = new THREE.Mesh(
          this.getGeo('bread_base', () => new THREE.BoxGeometry(0.125, 0.09, 0.205)),
          crustMat,
        );
        base.position.y = 0.045;
        base.castShadow = true;

        const dome = new THREE.Mesh(
          this.getGeo(
            'bread_dome',
            () => new THREE.CylinderGeometry(0.062, 0.062, 0.202, 14, 1, false, 0, Math.PI),
          ),
          domeMat,
        );
        dome.rotation.z = Math.PI / 2;
        dome.rotation.y = Math.PI / 2;
        dome.position.y = 0.09;

        const band = new THREE.Mesh(
          this.getGeo('bread_band', () => new THREE.BoxGeometry(0.13, 0.088, 0.11)),
          labelMat,
        );
        band.position.y = 0.07;

        const neck = new THREE.Mesh(
          this.getGeo('bread_neck', () => new THREE.ConeGeometry(0.034, 0.046, 10)),
          tieMat,
        );
        neck.rotation.x = -Math.PI / 2;
        neck.position.set(0, 0.064, -0.118);

        inner.add(base, dome, band, neck);
        break;
      }

      case 'rice': {
        const sackMat = this.getMat(
          'rice_sack',
          () => new THREE.MeshStandardMaterial({ color: 0xfbf2d8, roughness: 0.78 }),
        );
        const trimMat = this.getMat(
          'rice_trim',
          () => new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 }),
        );

        const bag = new THREE.Mesh(
          this.getGeo('rice_bag', () => new THREE.BoxGeometry(0.15, 0.19, 0.098)),
          sackMat,
        );
        bag.position.y = 0.095;
        bag.castShadow = true;

        const topPinch = new THREE.Mesh(
          this.getGeo('rice_top', () => new THREE.BoxGeometry(0.154, 0.038, 0.026)),
          trimMat,
        );
        topPinch.position.y = 0.205;

        const frontPanel = new THREE.Mesh(
          this.getGeo('rice_front', () => new THREE.BoxGeometry(0.155, 0.13, 0.104)),
          labelMat,
        );
        frontPanel.position.y = 0.1;

        inner.add(bag, topPinch, frontPanel);
        break;
      }

      case 'eggs': {
        const pulpMat = this.getMat(
          'egg_pulp',
          () => new THREE.MeshStandardMaterial({ color: 0xe3cfaf, roughness: 0.86 }),
        );
        const base = new THREE.Mesh(
          this.getGeo('egg_base', () => new THREE.BoxGeometry(0.16, 0.046, 0.125)),
          pulpMat,
        );
        base.position.y = 0.023;
        base.castShadow = true;

        const lid = new THREE.Mesh(
          this.getGeo('egg_lid', () => new THREE.BoxGeometry(0.154, 0.042, 0.118)),
          pulpMat,
        );
        lid.position.y = 0.065;

        const label = new THREE.Mesh(
          this.getGeo('egg_label', () => new THREE.BoxGeometry(0.14, 0.048, 0.124)),
          labelMat,
        );
        label.position.y = 0.067;

        const podGeo = this.getGeo('egg_pod', () => new THREE.SphereGeometry(0.019, 10, 8));
        for (const px of [-0.046, 0, 0.046]) {
          for (const pz of [-0.029, 0.029]) {
            const pod = new THREE.Mesh(podGeo, pulpMat);
            pod.position.set(px, 0.085, pz);
            pod.scale.set(1, 0.62, 1);
            inner.add(pod);
          }
        }
        inner.add(base, lid, label);
        break;
      }

      case 'water': {
        const bottleGeo = this.getGeo('water_lathe', () => {
          const pts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.041, 0.0),
            new THREE.Vector2(0.043, 0.02),
            new THREE.Vector2(0.042, 0.15),
            new THREE.Vector2(0.037, 0.18),
            new THREE.Vector2(0.018, 0.215),
            new THREE.Vector2(0.017, 0.238),
            new THREE.Vector2(0.0, 0.238),
          ];
          return new THREE.LatheGeometry(pts, 16);
        });

        const petMat = this.getMat(
          'water_pet',
          () =>
            new THREE.MeshPhysicalMaterial({
              color: 0xbceeff,
              roughness: 0.08,
              metalness: 0.06,
              clearcoat: 1.0,
              transparent: true,
              opacity: 0.84,
            }),
        );
        const capMat = this.getMat(
          'water_cap',
          () => new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.24 }),
        );

        const bottle = new THREE.Mesh(bottleGeo, petMat);
        bottle.castShadow = true;
        const label = new THREE.Mesh(
          this.getGeo(
            'water_label',
            () => new THREE.CylinderGeometry(0.044, 0.044, 0.082, 16, 1, true),
          ),
          labelMat,
        );
        label.position.y = 0.098;

        const cap = new THREE.Mesh(
          this.getGeo('water_cap', () => new THREE.CylinderGeometry(0.018, 0.018, 0.022, 12)),
          capMat,
        );
        cap.position.y = 0.248;

        inner.add(bottle, label, cap);
        break;
      }

      case 'soda': {
        const aluMat = this.getMat(
          'soda_alu',
          () => new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 }),
        );
        const body = new THREE.Mesh(
          this.getGeo('soda_body', () => new THREE.CylinderGeometry(0.039, 0.039, 0.132, 16)),
          labelMat,
        );
        body.position.y = 0.076;
        body.castShadow = true;

        const topRim = new THREE.Mesh(
          this.getGeo('soda_rim', () => new THREE.CylinderGeometry(0.033, 0.039, 0.015, 16)),
          aluMat,
        );
        topRim.position.y = 0.148;

        const botRim = new THREE.Mesh(
          this.getGeo('soda_bot', () => new THREE.CylinderGeometry(0.039, 0.033, 0.012, 16)),
          aluMat,
        );
        botRim.position.y = 0.006;

        inner.add(body, topRim, botRim);
        break;
      }

      case 'chips': {
        const foilMat = this.getMat(
          'chips_foil',
          () => new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.4 }),
        );
        const pouch = new THREE.Mesh(
          this.getGeo('chips_pouch', () => new THREE.CylinderGeometry(0.058, 0.062, 0.19, 12)),
          labelMat,
        );
        pouch.scale.set(1.18, 1, 0.58);
        pouch.position.y = 0.108;
        pouch.castShadow = true;

        const topSeal = new THREE.Mesh(
          this.getGeo('chips_seal', () => new THREE.BoxGeometry(0.136, 0.02, 0.012)),
          foilMat,
        );
        topSeal.position.y = 0.21;
        const botSeal = topSeal.clone();
        botSeal.position.y = 0.009;

        inner.add(pouch, topSeal, botSeal);
        break;
      }

      case 'chocolate': {
        const goldMat = this.getMat(
          'choc_gold',
          () => new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.22 }),
        );
        const foil = new THREE.Mesh(
          this.getGeo('choc_foil', () => new THREE.BoxGeometry(0.114, 0.178, 0.026)),
          goldMat,
        );
        foil.position.y = 0.089;

        const sleeve = new THREE.Mesh(
          this.getGeo('choc_sleeve', () => new THREE.BoxGeometry(0.118, 0.14, 0.03)),
          labelMat,
        );
        sleeve.position.y = 0.089;

        inner.add(foil, sleeve);
        break;
      }

      case 'apples': {
        const trayMat = this.getMat(
          'produce_tray',
          () => new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
        );
        const appleMat = this.getMat(
          'apple_red',
          () => new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.26 }),
        );
        const leafMat = this.getMat(
          'apple_leaf',
          () => new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 }),
        );
        const stemMat = this.getMat(
          'stem_brown',
          () => new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 }),
        );

        const tray = new THREE.Mesh(
          this.getGeo('apple_tray', () => new THREE.BoxGeometry(0.165, 0.034, 0.155)),
          trayMat,
        );
        tray.position.y = 0.017;
        inner.add(tray);

        const appleGeo = this.getGeo('apple_sphere', () => new THREE.SphereGeometry(0.036, 12, 10));
        const stemGeo = this.getGeo('apple_stem', () => new THREE.CylinderGeometry(0.003, 0.004, 0.018, 6));
        const leafGeo = this.getGeo('apple_leaf', () => new THREE.BoxGeometry(0.018, 0.004, 0.01));
        for (const ax of [-0.04, 0.04]) {
          for (const az of [-0.038, 0.038]) {
            const apple = new THREE.Mesh(appleGeo, appleMat);
            apple.position.set(ax, 0.064, az);
            apple.scale.set(1, 0.92, 1);
            const stem = new THREE.Mesh(stemGeo, stemMat);
            stem.position.set(ax, 0.1, az);
            const leaf = new THREE.Mesh(leafGeo, leafMat);
            leaf.position.set(ax + 0.01, 0.104, az);
            leaf.rotation.z = 0.35;
            inner.add(apple, stem, leaf);
          }
        }
        break;
      }

      case 'bananas': {
        const bananaMat = this.getMat(
          'banana_yellow',
          () => new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 }),
        );
        const crownMat = this.getMat(
          'banana_crown',
          () => new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.78 }),
        );
        const bananaGeo = this.getGeo(
          'banana_arc',
          () => new THREE.TorusGeometry(0.072, 0.016, 8, 12, Math.PI * 0.74),
        );

        for (let i = -1.5; i <= 1.5; i += 1) {
          const b = new THREE.Mesh(bananaGeo, bananaMat);
          b.position.set(0, 0.052, i * 0.027);
          b.rotation.z = -0.35;
          inner.add(b);
        }
        const crown = new THREE.Mesh(
          this.getGeo('banana_crown', () => new THREE.CylinderGeometry(0.015, 0.021, 0.095, 8)),
          crownMat,
        );
        crown.rotation.x = Math.PI / 2;
        crown.position.set(0.058, 0.058, 0);
        inner.add(crown);
        break;
      }
    }

    return group;
  }

  public createDeliveryBoxMesh(productId: ProductId, quantity: number): THREE.Group {
    const boxGroup = new THREE.Group();
    boxGroup.name = `DeliveryBox_${productId}`;

    const kraftMat = this.getMat(
      'box_kraft',
      () => new THREE.MeshStandardMaterial({ color: 0xc49a6c, roughness: 0.86 }),
    );
    const kraftInnerMat = this.getMat(
      'box_kraft_inner',
      () => new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.9 }),
    );
    const labelTex = this.createBoxSideLabelTexture(productId);
    const labelMat = this.getMat(
      `box_label_${productId}`,
      () => new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.55 }),
    );

    const w = 0.44;
    const h = 0.3;
    const d = 0.34;
    const wall = 0.018;

    const bottom = new THREE.Mesh(
      this.getGeo('dbox_bottom', () => new THREE.BoxGeometry(w, wall, d)),
      kraftInnerMat,
    );
    bottom.position.y = wall / 2;
    bottom.castShadow = true;
    bottom.receiveShadow = true;
    boxGroup.add(bottom);

    const frontWall = new THREE.Mesh(
      this.getGeo('dbox_fb', () => new THREE.BoxGeometry(w, h, wall)),
      kraftMat,
    );
    frontWall.position.set(0, h / 2, d / 2 - wall / 2);
    frontWall.castShadow = true;
    const backWall = frontWall.clone();
    backWall.position.z = -d / 2 + wall / 2;

    const leftWall = new THREE.Mesh(
      this.getGeo('dbox_lr', () => new THREE.BoxGeometry(wall, h, d - wall * 2)),
      kraftMat,
    );
    leftWall.position.set(-w / 2 + wall / 2, h / 2, 0);
    leftWall.castShadow = true;
    const rightWall = leftWall.clone();
    rightWall.position.x = w / 2 - wall / 2;

    const flapGeo = this.getGeo(
      'dbox_flap',
      () => new THREE.BoxGeometry(0.11, wall * 0.7, d - 0.02),
    );
    const flapL = new THREE.Mesh(flapGeo, kraftMat);
    flapL.position.set(-w / 2 - 0.035, h + 0.02, 0);
    flapL.rotation.z = 0.65;
    const flapR = new THREE.Mesh(flapGeo, kraftMat);
    flapR.position.set(w / 2 + 0.035, h + 0.02, 0);
    flapR.rotation.z = -0.65;

    const labelGeo = this.getGeo('dbox_label', () => new THREE.PlaneGeometry(0.32, 0.21));
    const labelF = new THREE.Mesh(labelGeo, labelMat);
    labelF.position.set(0, h * 0.5, d / 2 + 0.002);
    const labelB = new THREE.Mesh(labelGeo, labelMat);
    labelB.position.set(0, h * 0.5, -d / 2 - 0.002);
    labelB.rotation.y = Math.PI;

    boxGroup.add(frontWall, backWall, leftWall, rightWall, flapL, flapR, labelF, labelB);

    const contents = new THREE.Group();
    contents.name = 'BoxContents';
    boxGroup.add(contents);
    this.syncDeliveryBoxContents(boxGroup, productId, quantity);

    return boxGroup;
  }

  public syncDeliveryBoxContents(
    boxGroup: THREE.Group,
    productId: ProductId,
    quantity: number,
  ): void {
    const contents = boxGroup.getObjectByName('BoxContents');
    if (!contents) return;

    while (contents.children.length > 0) {
      contents.remove(contents.children[0]);
    }

    const visibleCount = Math.min(quantity, 6);
    const cols = 3;
    for (let i = 0; i < visibleCount; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const item = this.createProductMesh(productId);
      item.scale.setScalar(0.62);
      item.position.set((col - 1) * 0.12, 0.022, (row - 0.5) * 0.13);
      contents.add(item);
    }
  }

  public dispose(): void {
    this.labelCache.forEach((t) => t.dispose());
    this.boxLabelCache.forEach((t) => t.dispose());
    this.sharedMaterials.forEach((m) => m.dispose());
    this.sharedGeometries.forEach((g) => g.dispose());
    this.labelCache.clear();
    this.boxLabelCache.clear();
    this.sharedMaterials.clear();
    this.sharedGeometries.clear();
  }
}
