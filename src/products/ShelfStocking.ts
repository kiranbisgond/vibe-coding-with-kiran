import * as THREE from 'three';
import { getProduct } from './ProductDatabase';
import type { ProductModelFactory } from './ProductModels';
import type { PlayerInteraction } from '../player/PlayerInteraction';
import type { ProductId, ShelfBaySummary } from '../types/game';

export interface ShelfBayDescriptor {
  bayId: string;
  aisleLabel: string;
  centerX: number;
  centerZ: number;
  baseY?: number;
  facingDirX: -1 | 1; // -1 faces West (-X), +1 faces East (+X)
  bayLengthZ: number;
  deckDepthX: number;
  tierHeights: number[];
  priceStripMeshes: THREE.Mesh[];
}

interface StockedUnitVisual {
  mesh: THREE.Group;
  scaleAnim: number;
}

interface ShelfBayRuntime {
  desc: ShelfBayDescriptor;
  productId: ProductId | null;
  units: StockedUnitVisual[];
  capacity: number;
  labelTexture: THREE.CanvasTexture | null;
}

export class ShelfStockingSystem {
  public readonly stockedGroup = new THREE.Group();

  private bays = new Map<string, ShelfBayRuntime>();
  private modelFactory: ProductModelFactory;
  private interaction: PlayerInteraction;
  private maxAnisotropy: number;
  private getSellingPrice: (id: ProductId) => number;

  constructor(
    scene: THREE.Scene,
    modelFactory: ProductModelFactory,
    interaction: PlayerInteraction,
    maxAnisotropy: number,
    getSellingPrice: (id: ProductId) => number,
  ) {
    this.stockedGroup.name = 'StockedShelfProducts';
    scene.add(this.stockedGroup);
    this.modelFactory = modelFactory;
    this.interaction = interaction;
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.getSellingPrice = getSellingPrice;
  }

  public registerBay(desc: ShelfBayDescriptor): void {
    const runtime: ShelfBayRuntime = {
      desc,
      productId: null,
      units: [],
      capacity: 12,
      labelTexture: null,
    };
    this.bays.set(desc.bayId, runtime);
    this.refreshBayPriceStrip(runtime);

    // Invisible Layer-1 raycast proxy strictly covering this bay's front-facing volume
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(desc.deckDepthX + 0.14, 1.95, desc.bayLengthZ - 0.06),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    const baseY = desc.baseY ?? 0;
    proxy.position.set(
      desc.centerX + desc.facingDirX * (desc.deckDepthX * 0.5 + 0.03),
      baseY + 1.02,
      desc.centerZ,
    );
    proxy.layers.set(1);
    this.stockedGroup.add(proxy);

    this.interaction.registerInteractable({
      id: desc.bayId,
      type: 'shelf_bay',
      label: `${desc.aisleLabel} · Empty Bay`,
      actionText: 'Stock Shelf Bay',
      subText: 'Carry a delivery box from the Warehouse to stock here',
      proxyMesh: proxy,
      maxDistance: 3.2,
      meta: { bayId: desc.bayId },
    });
  }

  public getBaySummaries(): ShelfBaySummary[] {
    return Array.from(this.bays.values()).map((bay) => ({
      bayId: bay.desc.bayId,
      aisleLabel: bay.desc.aisleLabel,
      productId: bay.productId,
      quantity: bay.units.length,
      capacity: bay.capacity,
    }));
  }

  public getTotalOnShelfUnits(): number {
    let total = 0;
    for (const bay of this.bays.values()) {
      total += bay.units.length;
    }
    return total;
  }

  public getDistinctStockedProductCount(): number {
    const types = new Set<ProductId>();
    for (const bay of this.bays.values()) {
      if (bay.productId && bay.units.length > 0) {
        types.add(bay.productId);
      }
    }
    return types.size;
  }

  public getBayInfo(bayId: string): ShelfBaySummary | null {
    const bay = this.bays.get(bayId);
    if (!bay) return null;
    return {
      bayId: bay.desc.bayId,
      aisleLabel: bay.desc.aisleLabel,
      productId: bay.productId,
      quantity: bay.units.length,
      capacity: bay.capacity,
    };
  }

  public canStockProduct(
    bayId: string,
    productId: ProductId,
  ): { ok: boolean; reason?: string } {
    const bay = this.bays.get(bayId);
    if (!bay) return { ok: false, reason: 'Invalid shelf bay.' };

    const def = getProduct(productId);
    if (bay.productId !== null && bay.productId !== productId) {
      const existing = getProduct(bay.productId);
      return {
        ok: false,
        reason: `Bay holds ${existing.name}. Use an empty bay or matching ${def.name} bay.`,
      };
    }

    const cap = bay.productId ? bay.capacity : def.shelfCapacity;
    if (bay.units.length >= cap) {
      return { ok: false, reason: `${def.name} bay is full (${cap}/${cap}).` };
    }

    return { ok: true };
  }

  /**
   * Places one physical 3D product unit onto the next aligned slot in the bay.
   */
  public stockOneUnit(
    bayId: string,
    productId: ProductId,
  ): { ok: boolean; quantity: number; capacity: number; message: string } {
    const check = this.canStockProduct(bayId, productId);
    if (!check.ok) {
      const b = this.bays.get(bayId);
      return {
        ok: false,
        quantity: b?.units.length ?? 0,
        capacity: b?.capacity ?? 12,
        message: check.reason ?? 'Cannot stock here.',
      };
    }

    const bay = this.bays.get(bayId)!;
    const def = getProduct(productId);
    const assignedNow = bay.productId === null;
    if (assignedNow) {
      bay.productId = productId;
      bay.capacity = def.shelfCapacity;
      this.refreshBayPriceStrip(bay);
    }

    const slotIdx = bay.units.length;
    const pos = this.computeSlotWorldPosition(bay.desc, slotIdx, bay.capacity);
    const mesh = this.modelFactory.createProductMesh(productId);
    mesh.position.copy(pos);
    // Face outward into the shopping aisle so labels are crisp and legible!
    mesh.rotation.y = bay.desc.facingDirX === 1 ? Math.PI / 2 : -Math.PI / 2;
    mesh.scale.setScalar(0.25);
    this.stockedGroup.add(mesh);

    bay.units.push({ mesh, scaleAnim: 0.25 });
    this.syncBayPrompt(bay);

    return {
      ok: true,
      quantity: bay.units.length,
      capacity: bay.capacity,
      message: `Stocked ${def.name} (${bay.units.length}/${bay.capacity})`,
    };
  }

  /**
   * Removes 1 product from a stocked bay (used by Stage 3 Customer AI picking).
   */
  public takeOneUnit(bayId: string): ProductId | null {
    const bay = this.bays.get(bayId);
    if (!bay || !bay.productId || bay.units.length === 0) return null;

    const removed = bay.units.pop()!;
    this.stockedGroup.remove(removed.mesh);
    const pid = bay.productId;
    if (bay.units.length === 0) {
      bay.productId = null;
      this.refreshBayPriceStrip(bay);
    }
    this.syncBayPrompt(bay);
    return pid;
  }

  /**
   * Returns a bay holding the requested product (with stock > 0) plus the safe aisle
   * standing coordinate facing the shelf for customer navigation.
   */
  public findStockedBayForProduct(productId: ProductId): {
    bayId: string;
    standX: number;
    standY: number;
    standZ: number;
    lookX: number;
    lookZ: number;
  } | null {
    const matches: ShelfBayRuntime[] = [];
    for (const bay of this.bays.values()) {
      if (bay.productId === productId && bay.units.length > 0) {
        matches.push(bay);
      }
    }
    if (matches.length === 0) return null;
    const chosen = matches[Math.floor(Math.random() * matches.length)];
    return this.buildBayStandTarget(chosen);
  }

  /**
   * Returns any shelf bay standing point so shoppers can still browse aisles
   * and notice empty shelves when their desired product is out of stock.
   */
  public getRandomBrowseBay(): {
    bayId: string;
    standX: number;
    standY: number;
    standZ: number;
    lookX: number;
    lookZ: number;
  } {
    const all = Array.from(this.bays.values());
    const chosen = all[Math.floor(Math.random() * all.length)];
    return this.buildBayStandTarget(chosen);
  }

  /**
   * Returns true if at least one matching (non-full) bay or empty bay can accept `productId`.
   */
  public hasBaySpaceForProduct(productId: ProductId): boolean {
    for (const bay of this.bays.values()) {
      if (bay.productId === productId && bay.units.length < bay.capacity) {
        return true;
      }
      if (bay.productId === null) {
        return true;
      }
    }
    return false;
  }

  /**
   * Chooses the best shelf bay for the Shelf Arranger NPC to stock `productId`:
   * prioritizes partially-filled bays already holding `productId`, then falls back to empty bays.
   */
  public findBestStockTargetForProduct(productId: ProductId): {
    bayId: string;
    standX: number;
    standY: number;
    standZ: number;
    lookX: number;
    lookZ: number;
  } | null {
    let bestMatching: ShelfBayRuntime | null = null;
    let bestMatchingCount = Infinity;
    let firstEmpty: ShelfBayRuntime | null = null;

    for (const bay of this.bays.values()) {
      if (bay.productId === productId && bay.units.length < bay.capacity) {
        // Fill the lowest-stocked matching bay first for clean store presentation
        if (bay.units.length < bestMatchingCount) {
          bestMatching = bay;
          bestMatchingCount = bay.units.length;
        }
      } else if (bay.productId === null && !firstEmpty) {
        firstEmpty = bay;
      }
    }

    const chosen = bestMatching ?? firstEmpty;
    if (!chosen) return null;
    return this.buildBayStandTarget(chosen);
  }

  private buildBayStandTarget(bay: ShelfBayRuntime): {
    bayId: string;
    standX: number;
    standY: number;
    standZ: number;
    lookX: number;
    lookZ: number;
  } {
    // Stand comfortably in the aisle lane facing this bay's side
    const standOffset = bay.desc.deckDepthX + 0.58;
    const rawX = bay.desc.centerX + bay.desc.facingDirX * standOffset;
    const standX = THREE.MathUtils.clamp(rawX, -6.3, 6.2);
    return {
      bayId: bay.desc.bayId,
      standX,
      standY: bay.desc.baseY ?? 0,
      standZ: bay.desc.centerZ,
      lookX: bay.desc.centerX,
      lookZ: bay.desc.centerZ,
    };
  }

  private computeSlotWorldPosition(
    desc: ShelfBayDescriptor,
    slotIndex: number,
    capacity: number,
  ): THREE.Vector3 {
    // Distribute products evenly across the 4 shelf tiers
    const tiers = desc.tierHeights.length;
    const perTier = Math.ceil(capacity / tiers);
    // Fill upper-middle eye-level tiers first for better visual presentation!
    const tierOrder = [2, 1, 3, 0];
    const tierIdx = tierOrder[Math.floor(slotIndex / perTier) % tiers];
    const colIdx = slotIndex % perTier;

    const usableLen = desc.bayLengthZ - 0.36;
    const stepZ = perTier > 1 ? usableLen / (perTier - 1) : 0;
    const zOffset = perTier > 1 ? -usableLen / 2 + colIdx * stepZ : 0;

    // Front-face products cleanly near the illuminated front lip of each shelf tier
    const xPos = desc.centerX + desc.facingDirX * (desc.deckDepthX * 0.64);
    const yPos = (desc.baseY ?? 0) + desc.tierHeights[tierIdx] + 0.022;
    const zPos = desc.centerZ + zOffset;

    return new THREE.Vector3(xPos, yPos, zPos);
  }

  public refreshAllPriceStrips(): void {
    for (const bay of this.bays.values()) {
      if (bay.productId) {
        this.refreshBayPriceStrip(bay);
        this.syncBayPrompt(bay);
      }
    }
  }

  private syncBayPrompt(bay: ShelfBayRuntime): void {
    if (!bay.productId) {
      this.interaction.updateInteractable(bay.desc.bayId, {
        label: `${bay.desc.aisleLabel} · Empty Bay`,
        actionText: 'Stock Shelf Bay',
        subText: 'Carry a delivery box to assign & stock this bay',
      });
      return;
    }

    const def = getProduct(bay.productId);
    const price = this.getSellingPrice(bay.productId);
    this.interaction.updateInteractable(bay.desc.bayId, {
      label: `${def.name} · ₹${price}`,
      actionText: bay.units.length >= bay.capacity ? 'Shelf Full' : `Stock ${def.name}`,
      subText: `Shelf Stock: ${bay.units.length} / ${bay.capacity} · ${bay.desc.aisleLabel}`,
    });
  }

  public refreshDynamicPrompts(carriedProductId: ProductId | null): void {
    for (const bay of this.bays.values()) {
      if (!carriedProductId) {
        this.syncBayPrompt(bay);
        continue;
      }

      const carriedDef = getProduct(carriedProductId);
      if (bay.productId === null) {
        this.interaction.updateInteractable(bay.desc.bayId, {
          label: `${bay.desc.aisleLabel} · Empty Bay`,
          actionText: `Stock ${carriedDef.name}`,
          subText: `0 / ${carriedDef.shelfCapacity} · Assign bay to ${carriedDef.name}`,
        });
      } else if (bay.productId === carriedProductId) {
        const full = bay.units.length >= bay.capacity;
        this.interaction.updateInteractable(bay.desc.bayId, {
          label: `${carriedDef.name} · ₹${this.getSellingPrice(carriedProductId)}`,
          actionText: full ? 'Shelf Bay Full' : `Place ${carriedDef.name}`,
          subText: `Shelf Stock: ${bay.units.length} / ${bay.capacity}`,
        });
      } else {
        const existingDef = getProduct(bay.productId);
        this.interaction.updateInteractable(bay.desc.bayId, {
          label: `${existingDef.name} Bay (${bay.units.length}/${bay.capacity})`,
          actionText: 'Different Product',
          subText: `Holds ${existingDef.name} — find an empty bay for ${carriedDef.name}`,
        });
      }
    }
  }

  private refreshBayPriceStrip(bay: ShelfBayRuntime): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    if (!bay.productId) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, 512, 64);
      ctx.fillStyle = '#64748b';
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OPEN SHELF BAY · READY FOR STOCK', 256, 33);
    } else {
      const def = getProduct(bay.productId);
      const price = this.getSellingPrice(bay.productId);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 512, 64);

      ctx.fillStyle = def.accentColor;
      ctx.fillRect(0, 0, 26, 64);

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 26px "Outfit", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.shortName, 44, 33);

      ctx.fillStyle = '#15803d';
      ctx.font = '800 32px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`₹${price}`, 484, 34);
    }

    bay.labelTexture?.dispose();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    bay.labelTexture = tex;

    for (const strip of bay.desc.priceStripMeshes) {
      const mat = strip.material as THREE.MeshStandardMaterial;
      mat.map = tex;
      mat.needsUpdate = true;
    }
  }

  public update(dt: number): void {
    // Animate newly placed products popping smoothly to full scale
    for (const bay of this.bays.values()) {
      for (let i = 0; i < bay.units.length; i++) {
        const u = bay.units[i];
        if (u.scaleAnim < 0.999) {
          u.scaleAnim = THREE.MathUtils.damp(u.scaleAnim, 1.0, 16, dt);
          if (u.scaleAnim > 0.995) u.scaleAnim = 1.0;
          u.mesh.scale.setScalar(u.scaleAnim);
        }
      }
    }
  }
}
