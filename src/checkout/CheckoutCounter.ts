import * as THREE from 'three';
import { getProduct } from '../products/ProductDatabase';
import type { ProductModelFactory } from '../products/ProductModels';
import type { PlayerInteraction } from '../player/PlayerInteraction';
import type { SupermarketProps } from '../world/Props';
import type { CustomerNPC } from '../customers/Customer';
import { generateCashTender } from './PaymentSystem';
import type {
  ActiveCheckoutHUD,
  PaymentMethod,
  ProductId,
  ScannedReceiptLine,
} from '../types/game';

interface BeltItemRecord {
  id: string;
  productId: ProductId;
  name: string;
  price: number;
  mesh: THREE.Group;
  proxy: THREE.Mesh;
  scanned: boolean;
  animProgress: number; // 0 = sitting on belt, 0..1 = flying across scanner into bag, >= 1 = bagged
  startPos: THREE.Vector3;
  bagTargetPos: THREE.Vector3;
}

interface CheckoutSession {
  customerId: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  cashTendered: number;
  items: BeltItemRecord[];
  scannedLines: ScannedReceiptLine[];
  scannedTotal: number;
  allScanned: boolean;
}

export interface ScanItemResult {
  ok: boolean;
  itemName?: string;
  price?: number;
  scannedCount: number;
  totalItems: number;
  allScanned: boolean;
  scannedTotal: number;
}

// Reusable scratch vectors (zero per-frame GC allocations)
const _scannerPeak = new THREE.Vector3(-4.96, 1.24, 3.72);
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();

export class CheckoutCounter {
  public readonly group = new THREE.Group();
  private modelFactory: ProductModelFactory;
  private interaction: PlayerInteraction;
  private props: SupermarketProps;

  private session: CheckoutSession | null = null;
  private hoverRing: THREE.Mesh;
  private hoveredBeltItemId: string | null = null;
  private ringSpinTime = 0;

  constructor(
    scene: THREE.Scene,
    modelFactory: ProductModelFactory,
    interaction: PlayerInteraction,
    props: SupermarketProps,
  ) {
    this.group.name = 'CheckoutBeltController';
    this.modelFactory = modelFactory;
    this.interaction = interaction;
    this.props = props;

    // Crisp illuminated selection ring on conveyor belt beneath the aimed unscanned item
    this.hoverRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.014, 8, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.hoverRing.rotation.x = Math.PI / 2;
    this.hoverRing.visible = false;
    this.group.add(this.hoverRing);

    scene.add(this.group);
  }

  public isSessionActiveFor(customerId: string): boolean {
    return this.session?.customerId === customerId;
  }

  public hasActiveSession(): boolean {
    return this.session !== null;
  }

  public getSessionCustomerId(): string | null {
    return this.session?.customerId ?? null;
  }

  public isAllScanned(): boolean {
    return this.session?.allScanned ?? false;
  }

  public getRemainingUnscannedCount(): number {
    if (!this.session) return 0;
    return this.session.items.filter((i) => !i.scanned).length;
  }

  public getActiveCheckoutHUD(): ActiveCheckoutHUD | null {
    if (!this.session) return null;
    return {
      customerName: this.session.customerName,
      totalItems: this.session.items.length,
      scannedCount: this.session.scannedLines.length,
      scannedLines: this.session.scannedLines.map((l) => ({ ...l })),
      scannedTotal: this.session.scannedTotal,
      allScanned: this.session.allScanned,
      paymentMethod: this.session.paymentMethod,
      cashTendered: this.session.cashTendered,
    };
  }

  public startSession(customer: CustomerNPC): void {
    this.clearSession();

    customer.clearVisualBasketItems();
    customer.beltPlaced = true;

    const count = customer.basket.length;
    if (count === 0) return;

    const items: BeltItemRecord[] = [];
    // Belt spans X = -4.75 to -3.15, Y = 0.95, Z = 3.74
    const maxSpan = 1.18;
    const spacing = count > 1 ? Math.min(0.32, maxSpan / (count - 1)) : 0;
    const startX = -3.42;

    customer.basket.forEach((entry, idx) => {
      const def = getProduct(entry.productId);
      const itemId = `belt_item_${customer.profile.id}_${idx}`;
      const mesh = this.modelFactory.createProductMesh(entry.productId);

      const xPos = startX - idx * spacing;
      const zPos = 3.74 + (idx % 2 === 0 ? 0.04 : -0.04);
      const startPos = new THREE.Vector3(xPos, 0.95, zPos);

      mesh.position.copy(startPos);
      mesh.rotation.y = idx % 2 === 0 ? 0.22 : -0.25;
      this.group.add(mesh);

      // Generous Layer-1 hitbox centered on each belt product for effortless desktop & mobile aiming
      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.38, 0.32),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      proxy.position.set(xPos, 1.12, zPos);
      proxy.layers.set(1);
      this.group.add(proxy);

      this.interaction.registerInteractable({
        id: itemId,
        type: 'belt_item',
        label: `${def.name} · ₹${entry.price}`,
        actionText: 'Scan Barcode',
        subText: `Item ${idx + 1} of ${count} on conveyor belt`,
        proxyMesh: proxy,
        highlightRoot: mesh,
        maxDistance: 3.2,
        meta: { beltItemId: itemId },
      });

      const bagOffsetX = ((idx % 3) - 1) * 0.06;
      const bagOffsetZ = (idx % 2 === 0 ? 0.03 : -0.03);

      items.push({
        id: itemId,
        productId: entry.productId,
        name: def.name,
        price: entry.price,
        mesh,
        proxy,
        scanned: false,
        animProgress: 0,
        startPos,
        bagTargetPos: new THREE.Vector3(-5.52 + bagOffsetX, 1.06, 3.75 + bagOffsetZ),
      });
    });

    const paymentMethod = customer.profile.paymentMethod;
    const cashTendered =
      paymentMethod === 'cash' ? generateCashTender(customer.basketTotal) : customer.basketTotal;

    this.session = {
      customerId: customer.profile.id,
      customerName: customer.profile.name,
      paymentMethod,
      cashTendered,
      items,
      scannedLines: [],
      scannedTotal: 0,
      allScanned: false,
    };

    this.props.setBaggingBagVisible(true);
    this.props.updateRegisterScreen([], 0, `SCAN 0/${count}`, false);
  }

  public scanBeltItem(beltItemId: string): ScanItemResult {
    if (!this.session) {
      return { ok: false, scannedCount: 0, totalItems: 0, allScanned: false, scannedTotal: 0 };
    }

    const item = this.session.items.find((i) => i.id === beltItemId && !i.scanned);
    if (!item) {
      return {
        ok: false,
        scannedCount: this.session.scannedLines.length,
        totalItems: this.session.items.length,
        allScanned: this.session.allScanned,
        scannedTotal: this.session.scannedTotal,
      };
    }

    item.scanned = true;
    item.animProgress = 0.001;
    item.proxy.visible = false;
    this.interaction.unregisterInteractable(item.id);

    this.session.scannedLines.push({
      productId: item.productId,
      name: item.name,
      price: item.price,
    });
    this.session.scannedTotal += item.price;

    const scannedCount = this.session.scannedLines.length;
    const totalItems = this.session.items.length;
    this.session.allScanned = scannedCount >= totalItems;

    this.props.triggerScannerFlash();

    const status = this.session.allScanned
      ? this.session.paymentMethod === 'cash'
        ? 'COLLECT CASH'
        : 'COLLECT CARD'
      : `SCAN ${scannedCount}/${totalItems}`;

    this.props.updateRegisterScreen(
      this.session.scannedLines,
      this.session.scannedTotal,
      status,
      this.session.allScanned,
    );

    if (this.hoveredBeltItemId === beltItemId) {
      this.hoveredBeltItemId = null;
      this.hoverRing.visible = false;
    }

    return {
      ok: true,
      itemName: item.name,
      price: item.price,
      scannedCount,
      totalItems,
      allScanned: this.session.allScanned,
      scannedTotal: this.session.scannedTotal,
    };
  }

  /**
   * Scans the next unscanned item on the conveyor belt (used by the hired Salesman / Cashier).
   */
  public scanNextUnscannedItem(): ScanItemResult {
    if (!this.session) {
      return { ok: false, scannedCount: 0, totalItems: 0, allScanned: false, scannedTotal: 0 };
    }
    const nextItem = this.session.items.find((i) => !i.scanned);
    if (!nextItem) {
      return {
        ok: false,
        scannedCount: this.session.scannedLines.length,
        totalItems: this.session.items.length,
        allScanned: this.session.allScanned,
        scannedTotal: this.session.scannedTotal,
      };
    }
    return this.scanBeltItem(nextItem.id);
  }

  public setHoveredBeltItemId(beltItemId: string | null): void {
    this.hoveredBeltItemId = beltItemId;
    if (!beltItemId || !this.session) {
      this.hoverRing.visible = false;
      return;
    }

    const item = this.session.items.find((i) => i.id === beltItemId && !i.scanned);
    if (!item) {
      this.hoverRing.visible = false;
      return;
    }

    this.hoverRing.position.set(item.startPos.x, 0.962, item.startPos.z);
    this.hoverRing.visible = true;
  }

  public update(dt: number): void {
    if (this.hoverRing.visible) {
      this.ringSpinTime += dt;
      this.hoverRing.rotation.z = this.ringSpinTime * 2.1;
      const scale = 1 + Math.sin(this.ringSpinTime * 5.0) * 0.06;
      this.hoverRing.scale.set(scale, scale, 1);
    }

    if (!this.session) return;

    for (const item of this.session.items) {
      if (item.scanned && item.animProgress > 0 && item.animProgress < 1) {
        item.animProgress = Math.min(1, item.animProgress + dt / 0.44);
        const t = item.animProgress;
        // Smooth ease-in-out quadratic Bezier: belt -> scanner peak -> grocery bag
        const u = 1 - t;
        _p0.copy(item.startPos).multiplyScalar(u * u);
        _p1.copy(_scannerPeak).multiplyScalar(2 * u * t);
        item.mesh.position.copy(_p0).add(_p1).addScaledVector(item.bagTargetPos, t * t);
        item.mesh.rotation.y += dt * 4.5;

        const shrink = t > 0.65 ? 1 - ((t - 0.65) / 0.35) * 0.35 : 1;
        item.mesh.scale.setScalar(shrink);

        if (item.animProgress >= 1) {
          // Neatly tucked inside the paper bag
          item.mesh.visible = false;
        }
      }
    }
  }

  public clearSession(): void {
    if (this.session) {
      for (const item of this.session.items) {
        this.interaction.unregisterInteractable(item.id);
        this.group.remove(item.mesh);
        this.group.remove(item.proxy);
      }
      this.session = null;
    }
    this.hoveredBeltItemId = null;
    this.hoverRing.visible = false;
    this.props.setBaggingBagVisible(false);
    this.props.updateRegisterScreen([], 0, 'IDLE · READY TO SCAN', false);
  }

  public dispose(): void {
    this.clearSession();
    this.hoverRing.geometry.dispose();
    (this.hoverRing.material as THREE.Material).dispose();
  }
}
