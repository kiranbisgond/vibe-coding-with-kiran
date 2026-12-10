import * as THREE from 'three';
import { getProduct } from './ProductDatabase';
import type { ProductModelFactory } from './ProductModels';
import type { PlayerInteraction } from '../player/PlayerInteraction';
import type { CarriedBoxHUD, DeliveryBoxState, ProductId } from '../types/game';

interface WorldDeliveryBox {
  state: DeliveryBoxState;
  mesh: THREE.Group;
  proxy: THREE.Mesh;
  spawnAnim: number; // 0..1 drop-in animation
  targetY: number;
}

interface RackSlot {
  slotId: string;
  rackId: string;
  position: THREE.Vector3;
  rotationY: number;
  occupiedByBoxId: string | null;
}

const _forward = new THREE.Vector3();
const _dropPos = new THREE.Vector3();

export class DeliveryBoxManager {
  public readonly worldGroup = new THREE.Group();
  private carriedAnchor = new THREE.Group();

  private modelFactory: ProductModelFactory;
  private interaction: PlayerInteraction;
  private boxes = new Map<string, WorldDeliveryBox>();
  private rackSlots: RackSlot[] = [];
  private carriedBoxId: string | null = null;
  private boxCounter = 1;

  // Carry viewmodel animation state
  private carryPulse = 0;
  private carrySwayTime = 0;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    modelFactory: ProductModelFactory,
    interaction: PlayerInteraction,
  ) {
    this.modelFactory = modelFactory;
    this.interaction = interaction;
    this.worldGroup.name = 'DeliveryBoxesWorld';
    scene.add(this.worldGroup);

    // Attach carry anchor to camera so carried box glides naturally in first-person view
    this.carriedAnchor.name = 'CarriedBoxAnchor';
    this.carriedAnchor.position.set(0.0, -0.34, -0.62);
    camera.add(this.carriedAnchor);
    if (!scene.children.includes(camera)) {
      scene.add(camera);
    }

    this.initWarehouseRackSlots();
  }

  private initWarehouseRackSlots(): void {
    // Storage Rack A (center x=4.6, z=-10.6, length 4.2, levels y=0.40 & y=1.40)
    const rackAXs = [3.1, 3.85, 4.6, 5.35, 6.1];
    for (const y of [0.4, 1.4]) {
      rackAXs.forEach((x, idx) => {
        this.rackSlots.push({
          slotId: `rackA_${y}_${idx}`,
          rackId: 'warehouse_rack_1',
          position: new THREE.Vector3(x, y, -10.55),
          rotationY: 0,
          occupiedByBoxId: null,
        });
      });
    }

    // Storage Rack B (center x=7.0, z=-8.0, length 3.0 rotated 90deg, levels y=0.40 & y=1.40)
    const rackBZs = [-9.0, -8.3, -7.6, -6.9];
    for (const y of [0.4, 1.4]) {
      rackBZs.forEach((z, idx) => {
        this.rackSlots.push({
          slotId: `rackB_${y}_${idx}`,
          rackId: 'warehouse_rack_2',
          position: new THREE.Vector3(6.95, y, z),
          rotationY: -Math.PI / 2,
          occupiedByBoxId: null,
        });
      });
    }
  }

  public getAllBoxStates(): DeliveryBoxState[] {
    return Array.from(this.boxes.values()).map((b) => ({ ...b.state }));
  }

  public getWorldBoxCount(): number {
    return this.boxes.size;
  }

  public getCarriedBox(): CarriedBoxHUD | null {
    if (!this.carriedBoxId) return null;
    const box = this.boxes.get(this.carriedBoxId);
    if (!box) return null;
    const def = getProduct(box.state.productId);
    return {
      boxId: box.state.id,
      productId: box.state.productId,
      productName: def.name,
      quantity: box.state.quantity,
      maxQuantity: box.state.maxQuantity,
      accentColor: def.accentColor,
    };
  }

  public isCarrying(): boolean {
    return this.carriedBoxId !== null;
  }

  /**
   * Finds the nearest available non-carried delivery box whose product passes `predicate`.
   */
  public findAvailableBoxForStocking(
    predicate: (productId: ProductId) => boolean,
    fromPos: THREE.Vector3,
  ): {
    boxId: string;
    productId: ProductId;
    quantity: number;
    position: THREE.Vector3;
  } | null {
    let best: WorldDeliveryBox | null = null;
    let bestDistSq = Infinity;

    for (const record of this.boxes.values()) {
      if (record.state.location === 'carried' || record.state.quantity <= 0) continue;
      if (!predicate(record.state.productId)) continue;
      const dx = record.mesh.position.x - fromPos.x;
      const dz = record.mesh.position.z - fromPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = record;
      }
    }

    if (!best) return null;
    return {
      boxId: best.state.id,
      productId: best.state.productId,
      quantity: best.state.quantity,
      position: best.mesh.position.clone(),
    };
  }

  /**
   * Claims and removes a world delivery box when picked up by the hired Shelf Arranger NPC.
   */
  public staffClaimBox(boxId: string): {
    productId: ProductId;
    quantity: number;
    maxQuantity: number;
  } | null {
    const record = this.boxes.get(boxId);
    if (!record || record.state.location === 'carried' || record.state.quantity <= 0) {
      return null;
    }

    if (record.state.rackSlotId) {
      const slot = this.rackSlots.find((s) => s.slotId === record.state.rackSlotId);
      if (slot) slot.occupiedByBoxId = null;
      record.state.rackSlotId = undefined;
    }

    const result = {
      productId: record.state.productId,
      quantity: record.state.quantity,
      maxQuantity: record.state.maxQuantity,
    };

    this.interaction.unregisterInteractable(boxId);
    this.worldGroup.remove(record.mesh);
    this.worldGroup.remove(record.proxy);
    record.proxy.geometry.dispose();
    (record.proxy.material as THREE.Material).dispose();
    this.boxes.delete(boxId);

    return result;
  }

  /**
   * Returns leftover units from a partially-emptied box back to the warehouse receiving bay.
   */
  public spawnRemainderBox(productId: ProductId, quantity: number): void {
    if (quantity <= 0) return;
    const def = getProduct(productId);
    const qty = Math.min(quantity, def.unitsPerBox);
    const id = `dbox_${this.boxCounter++}`;
    const spot = this.findNextReceivingSpot();

    const mesh = this.modelFactory.createDeliveryBoxMesh(productId, qty);
    mesh.position.set(spot.x, spot.y, spot.z);
    mesh.rotation.y = (Math.random() - 0.5) * 0.14;
    this.worldGroup.add(mesh);

    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.42, 0.44),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.set(spot.x, spot.y + 0.18, spot.z);
    proxy.layers.set(1);
    this.worldGroup.add(proxy);

    const state: DeliveryBoxState = {
      id,
      productId,
      quantity: qty,
      maxQuantity: def.unitsPerBox,
      location: 'floor',
    };

    this.boxes.set(id, {
      state,
      mesh,
      proxy,
      spawnAnim: 1,
      targetY: spot.y,
    });

    this.interaction.registerInteractable({
      id,
      type: 'delivery_box',
      label: `${def.name} Box`,
      actionText: 'Pick Up Box',
      subText: `${state.quantity} / ${state.maxQuantity} units inside`,
      proxyMesh: proxy,
      highlightRoot: mesh,
      maxDistance: 3.1,
      meta: { boxId: id, productId },
    });
  }

  /**
   * Spawns ordered delivery boxes in neat rows/stacks inside the Warehouse Delivery Drop Zone.
   */
  public spawnDeliveryBatch(items: { productId: ProductId; boxes: number }[]): number {
    let spawned = 0;
    for (const entry of items) {
      for (let i = 0; i < entry.boxes; i++) {
        this.spawnBoxInReceivingBay(entry.productId);
        spawned++;
      }
    }
    return spawned;
  }

  private findNextReceivingSpot(): { x: number; y: number; z: number } {
    // Receiving bay marked on warehouse floor: X: -5.1 .. -2.1, Z: -9.8 .. -7.8
    const cols = 5;
    const rows = 4;
    const slotSpacingX = 0.62;
    const slotSpacingZ = 0.52;
    const originX = -4.85;
    const originZ = -9.6;

    for (let tier = 0; tier < 3; tier++) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = originX + c * slotSpacingX;
          const cy = 0.005 + tier * 0.32;
          const cz = originZ + r * slotSpacingZ;

          let occupied = false;
          for (const b of this.boxes.values()) {
            if (b.state.location !== 'floor') continue;
            const distXZ = Math.hypot(b.mesh.position.x - cx, b.mesh.position.z - cz);
            const distY = Math.abs(b.targetY - cy);
            if (distXZ < 0.42 && distY < 0.22) {
              occupied = true;
              break;
            }
          }
          if (!occupied) {
            return { x: cx, y: cy, z: cz };
          }
        }
      }
    }

    // Overflow spot neatly next to delivery zone
    const offset = (this.boxCounter % 6) * 0.56;
    return { x: -1.4 + offset, y: 0.005, z: -9.5 };
  }

  private spawnBoxInReceivingBay(productId: ProductId): void {
    const def = getProduct(productId);
    const id = `dbox_${this.boxCounter++}`;
    const spot = this.findNextReceivingSpot();

    const mesh = this.modelFactory.createDeliveryBoxMesh(productId, def.unitsPerBox);
    mesh.position.set(spot.x, spot.y + 0.55, spot.z);
    mesh.rotation.y = (Math.random() - 0.5) * 0.14;
    this.worldGroup.add(mesh);

    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.42, 0.44),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.set(spot.x, spot.y + 0.18, spot.z);
    proxy.layers.set(1);
    this.worldGroup.add(proxy);

    const state: DeliveryBoxState = {
      id,
      productId,
      quantity: def.unitsPerBox,
      maxQuantity: def.unitsPerBox,
      location: 'floor',
    };

    const record: WorldDeliveryBox = {
      state,
      mesh,
      proxy,
      spawnAnim: 0,
      targetY: spot.y,
    };
    this.boxes.set(id, record);

    this.interaction.registerInteractable({
      id,
      type: 'delivery_box',
      label: `${def.name} Box`,
      actionText: 'Pick Up Box',
      subText: `${state.quantity} / ${state.maxQuantity} units inside`,
      proxyMesh: proxy,
      highlightRoot: mesh,
      maxDistance: 3.1,
      meta: { boxId: id, productId },
    });
  }

  public pickUpBox(boxId: string): { ok: boolean; message?: string } {
    if (this.carriedBoxId) {
      return { ok: false, message: 'Already carrying a box. Press [Q] to set it down first.' };
    }
    const record = this.boxes.get(boxId);
    if (!record) return { ok: false };

    // Free rack slot if picked up from warehouse rack
    if (record.state.rackSlotId) {
      const slot = this.rackSlots.find((s) => s.slotId === record.state.rackSlotId);
      if (slot) slot.occupiedByBoxId = null;
      record.state.rackSlotId = undefined;
    }

    this.carriedBoxId = boxId;
    record.state.location = 'carried';
    record.spawnAnim = 1;

    // Detach from world & attach to first-person carry anchor
    this.worldGroup.remove(record.mesh);
    this.carriedAnchor.add(record.mesh);
    record.mesh.position.set(0, 0, 0);
    record.mesh.rotation.set(0.12, Math.PI, 0);
    record.mesh.scale.setScalar(0.84);

    // Disable world raycast proxy while carried
    record.proxy.visible = false;
    this.interaction.unregisterInteractable(boxId);
    this.carryPulse = 1.0;

    return { ok: true };
  }

  public consumeOneFromCarried(): {
    productId: ProductId;
    remaining: number;
    emptied: boolean;
  } | null {
    if (!this.carriedBoxId) return null;
    const record = this.boxes.get(this.carriedBoxId);
    if (!record || record.state.quantity <= 0) return null;

    record.state.quantity -= 1;
    this.carryPulse = 0.85;
    this.modelFactory.syncDeliveryBoxContents(
      record.mesh,
      record.state.productId,
      record.state.quantity,
    );

    const productId = record.state.productId;
    const remaining = record.state.quantity;

    if (remaining <= 0) {
      // Automatically recycle empty box so player's hands are free!
      this.carriedAnchor.remove(record.mesh);
      this.worldGroup.remove(record.proxy);
      record.proxy.geometry.dispose();
      (record.proxy.material as THREE.Material).dispose();
      this.boxes.delete(record.state.id);
      this.carriedBoxId = null;
      return { productId, remaining: 0, emptied: true };
    }

    return { productId, remaining, emptied: false };
  }

  public storeCarriedBoxOnRack(rackId: string): { ok: boolean; message: string } {
    if (!this.carriedBoxId) {
      return { ok: false, message: 'You are not carrying a box.' };
    }
    const record = this.boxes.get(this.carriedBoxId);
    if (!record) return { ok: false, message: 'Box not found.' };

    const freeSlot = this.rackSlots.find((s) => s.rackId === rackId && s.occupiedByBoxId === null);
    if (!freeSlot) {
      return { ok: false, message: 'This storage rack is full.' };
    }

    this.carriedAnchor.remove(record.mesh);
    this.worldGroup.add(record.mesh);
    record.mesh.scale.setScalar(1);
    record.mesh.position.copy(freeSlot.position);
    record.mesh.rotation.set(0, freeSlot.rotationY, 0);
    record.targetY = freeSlot.position.y;
    record.spawnAnim = 1;

    record.proxy.position.set(
      freeSlot.position.x,
      freeSlot.position.y + 0.18,
      freeSlot.position.z,
    );
    record.proxy.visible = true;
    freeSlot.occupiedByBoxId = record.state.id;
    record.state.location = 'rack';
    record.state.rackSlotId = freeSlot.slotId;
    this.carriedBoxId = null;

    const def = getProduct(record.state.productId);
    this.interaction.registerInteractable({
      id: record.state.id,
      type: 'delivery_box',
      label: `${def.name} Box (Stored)`,
      actionText: 'Pick Up Box',
      subText: `${record.state.quantity} / ${record.state.maxQuantity} units inside`,
      proxyMesh: record.proxy,
      highlightRoot: record.mesh,
      maxDistance: 3.2,
      meta: { boxId: record.state.id, productId: record.state.productId },
    });

    return { ok: true, message: `Stored ${def.name} box on warehouse rack.` };
  }

  public dropCarriedBox(camera: THREE.PerspectiveCamera, floorY = 0): boolean {
    if (!this.carriedBoxId) return false;
    const record = this.boxes.get(this.carriedBoxId);
    if (!record) return false;

    camera.getWorldDirection(_forward);
    _forward.y = 0;
    if (_forward.lengthSq() < 0.001) _forward.set(0, 0, -1);
    _forward.normalize();

    _dropPos.copy(camera.position).addScaledVector(_forward, 1.05);
    // Keep neatly clamped within store/warehouse/sidewalk interior bounds
    const dropX = THREE.MathUtils.clamp(_dropPos.x, -7.3, 7.3);
    const dropZ =
      floorY > 1.5
        ? THREE.MathUtils.clamp(_dropPos.z, -5.4, 5.4)
        : THREE.MathUtils.clamp(_dropPos.z, -10.9, 10.0);

    this.carriedAnchor.remove(record.mesh);
    this.worldGroup.add(record.mesh);
    record.mesh.scale.setScalar(1);
    record.mesh.position.set(dropX, floorY + 0.25, dropZ);
    record.mesh.rotation.set(0, Math.atan2(_forward.x, _forward.z), 0);
    record.targetY = floorY + 0.005;
    record.spawnAnim = 0.4;
    record.state.location = 'floor';

    record.proxy.position.set(dropX, floorY + 0.19, dropZ);
    record.proxy.visible = true;
    this.carriedBoxId = null;

    const def = getProduct(record.state.productId);
    this.interaction.registerInteractable({
      id: record.state.id,
      type: 'delivery_box',
      label: `${def.name} Box`,
      actionText: 'Pick Up Box',
      subText: `${record.state.quantity} / ${record.state.maxQuantity} units inside`,
      proxyMesh: record.proxy,
      highlightRoot: record.mesh,
      maxDistance: 3.1,
      meta: { boxId: record.state.id, productId: record.state.productId },
    });

    return true;
  }

  public update(dt: number, isMoving: boolean, isSprinting: boolean): void {
    // Animate newly spawned or dropped boxes settling smoothly onto floor
    for (const record of this.boxes.values()) {
      if (record.state.location === 'floor' && record.spawnAnim < 1) {
        record.spawnAnim = Math.min(1, record.spawnAnim + dt * 3.8);
        record.mesh.position.y = THREE.MathUtils.damp(
          record.mesh.position.y,
          record.targetY,
          14,
          dt,
        );
      }
    }

    // Smooth first-person carry sway & tactile stocking dip
    if (this.carriedBoxId) {
      if (isMoving) {
        this.carrySwayTime += dt * (isSprinting ? 11 : 7.5);
      }
      this.carryPulse = THREE.MathUtils.damp(this.carryPulse, 0, 12, dt);

      const bobX = isMoving ? Math.cos(this.carrySwayTime * 0.5) * 0.018 : 0;
      const bobY = isMoving ? Math.abs(Math.sin(this.carrySwayTime * 0.5)) * 0.016 : 0;

      this.carriedAnchor.position.x = THREE.MathUtils.damp(
        this.carriedAnchor.position.x,
        bobX,
        10,
        dt,
      );
      this.carriedAnchor.position.y = THREE.MathUtils.damp(
        this.carriedAnchor.position.y,
        -0.34 + bobY - this.carryPulse * 0.05,
        12,
        dt,
      );
      this.carriedAnchor.position.z = THREE.MathUtils.damp(
        this.carriedAnchor.position.z,
        -0.62 - this.carryPulse * 0.07,
        12,
        dt,
      );
    }
  }
}
