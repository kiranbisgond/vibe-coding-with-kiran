import * as THREE from 'three';
import { CustomerNPC, type CustomerProfile } from './Customer';
import { CustomerNavigator } from './CustomerAI';
import { PRODUCT_LIST, getProduct } from '../products/ProductDatabase';
import type { ProductModelFactory } from '../products/ProductModels';
import type { ShelfStockingSystem } from '../products/ShelfStocking';
import type { InventorySystem } from '../products/InventorySystem';
import type { ProductId } from '../types/game';

const CUSTOMER_NAMES = [
  'Aarav', 'Priya', 'Rohan', 'Ananya', 'Kabir', 'Meera',
  'Vikram', 'Neha', 'Arjun', 'Divya', 'Siddharth', 'Riya',
];

const _moveStep = new THREE.Vector3();

export interface CustomerEvents {
  onCustomerEntered?: (name: string) => void;
  onCustomerPickedItem?: (name: string, productName: string) => void;
  onCustomerOutOfStock?: (name: string, productName: string) => void;
  onCustomerOverpriced?: (name: string, productName: string) => void;
  onFrontCustomerReady?: (npc: CustomerNPC) => void;
  onCustomerLeftImpatient?: (npcId: string, name: string, wasFront: boolean) => void;
}

export class CustomerManager {
  public readonly group = new THREE.Group();

  private navigator = new CustomerNavigator();
  private customers: CustomerNPC[] = [];
  private checkoutQueue: CustomerNPC[] = [];

  private modelFactory: ProductModelFactory;
  private shelfStocking: ShelfStockingSystem;
  private inventory: InventorySystem;
  private events: CustomerEvents;

  private maxActiveCustomers = 5;
  private spawnTimer = 3.2;
  private customerCounter = 1;
  private customersServed = 0;

  constructor(
    scene: THREE.Scene,
    modelFactory: ProductModelFactory,
    shelfStocking: ShelfStockingSystem,
    inventory: InventorySystem,
    events: CustomerEvents = {},
  ) {
    this.group.name = 'CustomersRoot';
    scene.add(this.group);

    this.modelFactory = modelFactory;
    this.shelfStocking = shelfStocking;
    this.inventory = inventory;
    this.events = events;
  }

  public enableSecondFloor(): void {
    this.navigator.enableSecondFloor();
    this.maxActiveCustomers = Math.max(this.maxActiveCustomers, 7);
  }

  public setMaxActiveCustomers(limit: number): void {
    this.maxActiveCustomers = Math.max(5, Math.min(10, limit));
  }

  public getActiveCustomerCount(): number {
    return this.customers.length;
  }

  public getCheckoutQueueCount(): number {
    return this.checkoutQueue.length;
  }

  public getCustomersServed(): number {
    return this.customersServed;
  }

  public getFrontCheckoutCustomer(): CustomerNPC | null {
    const front = this.checkoutQueue[0];
    if (front && front.state === 'checking_out') {
      return front;
    }
    return null;
  }

  public getActivePositions(): THREE.Vector3[] {
    return this.customers.map((c) => c.group.position);
  }

  /**
   * Stage 4 payment completion: records revenue after all items have been manually
   * scanned & cash/card payment confirmed, hands customer their grocery bag, and advances queue.
   */
  public completeFrontCustomerPayment(npcId: string): {
    ok: boolean;
    customerName?: string;
    itemCount?: number;
    total?: number;
    paymentMethod?: 'cash' | 'card';
  } {
    const front = this.getFrontCheckoutCustomer();
    if (!front || front.profile.id !== npcId) return { ok: false };

    const total = front.basketTotal;
    const itemCount = front.basket.length;
    const customerName = front.profile.name;
    const paymentMethod = front.profile.paymentMethod;

    this.inventory.addRevenue(total);
    this.inventory.recordCheckoutService(customerName, true, itemCount);
    this.customersServed += 1;

    front.setCarryBagVisible(true);
    front.showReaction(`Thank you! ₹${total}`, 'rgba(21, 128, 61, 0.92)', 2.4);
    this.releaseFromQueue(front, false);

    return { ok: true, customerName, itemCount, total, paymentMethod };
  }

  public clearAllCustomersForNewDay(): void {
    for (const c of this.customers) {
      this.group.remove(c.group);
      c.dispose();
    }
    this.customers = [];
    this.checkoutQueue = [];
    this.spawnTimer = 2.8;
  }

  private spawnCustomer(): void {
    const unlocked = PRODUCT_LIST.filter((p) => this.inventory.isProductUnlocked(p.id));
    if (unlocked.length === 0) return;

    // Prefer items currently stocked on shelves (80% weight) while occasionally asking for unstocked items
    const stockedTypes: ProductId[] = [];
    for (const bay of this.shelfStocking.getBaySummaries()) {
      if (bay.productId && bay.quantity > 0 && !stockedTypes.includes(bay.productId)) {
        stockedTypes.push(bay.productId);
      }
    }

    const desiredCount = 2 + Math.floor(Math.random() * 3); // 2 to 4 items
    const list: ProductId[] = [];
    for (let i = 0; i < desiredCount; i++) {
      if (stockedTypes.length > 0 && Math.random() < 0.8) {
        list.push(stockedTypes[Math.floor(Math.random() * stockedTypes.length)]);
      } else {
        list.push(unlocked[Math.floor(Math.random() * unlocked.length)].id);
      }
    }

    const seed = this.customerCounter++;
    // Guarantee the player experiences both Cash and Card right away in their first two checkouts
    const paymentMethod =
      seed === 1 ? 'cash' : seed === 2 ? 'card' : Math.random() < 0.5 ? 'cash' : 'card';

    const repBonus = Math.max(0, (this.inventory.getReputation() - 3.0) * 60);
    const profile: CustomerProfile = {
      id: `cust_${seed}`,
      name: CUSTOMER_NAMES[(seed - 1) % CUSTOMER_NAMES.length],
      shoppingList: list,
      budget: Math.round(240 + repBonus + Math.floor(Math.random() * 380)),
      walkSpeed: 1.55 + Math.random() * 0.48,
      maxPatience: 80 + Math.floor(Math.random() * 25),
      priceTolerance: 1.15 + Math.random() * 0.25,
      paymentMethod,
      heightScale: 0.93 + Math.random() * 0.13,
    };

    const spawnSide = seed % 2 === 0 ? 'left' : 'right';
    const spawnPos = this.navigator.getSpawnPoint(spawnSide);
    const npc = new CustomerNPC(profile, spawnPos, this.modelFactory, seed);

    // Path into the store vestibule
    npc.state = 'entering';
    npc.waypoints = [
      new THREE.Vector3(0, 0, 7.4),
      new THREE.Vector3(0, 0, 4.7),
      new THREE.Vector3(0.75, 0, 2.2),
    ];

    this.group.add(npc.group);
    this.customers.push(npc);
  }

  private assignNextShoppingGoal(npc: CustomerNPC): void {
    if (npc.currentListIndex >= npc.profile.shoppingList.length) {
      // Finished shopping list! Join checkout if they picked >= 1 item, else leave.
      if (npc.basket.length > 0 && this.checkoutQueue.length < this.navigator.queueSpots.length) {
        this.sendToCheckoutQueue(npc);
      } else {
        if (npc.basket.length === 0) {
          npc.unhappy = true;
          npc.showReaction('Nothing in stock', 'rgba(180, 83, 9, 0.9)', 2.4);
        }
        this.sendToExit(npc);
      }
      return;
    }

    const desiredId = npc.profile.shoppingList[npc.currentListIndex];
    const stockedTarget = this.shelfStocking.findStockedBayForProduct(desiredId);
    const target = stockedTarget ?? this.shelfStocking.getRandomBrowseBay();

    npc.targetBayId = stockedTarget ? stockedTarget.bayId : null;
    npc.targetLookPos.set(target.lookX, target.standY, target.lookZ);
    npc.waypoints = this.navigator.findPath(
      npc.group.position,
      new THREE.Vector3(target.standX, target.standY, target.standZ),
    );
    npc.state = 'walking_to_shelf';
  }

  private sendToCheckoutQueue(npc: CustomerNPC): void {
    const slotIdx = this.checkoutQueue.length;
    this.checkoutQueue.push(npc);
    npc.queueSlotIndex = slotIdx;
    const spot = this.navigator.queueSpots[slotIdx];
    npc.waypoints = this.navigator.findPath(npc.group.position, spot);
    npc.state = 'walking_to_queue';
  }

  private sendToExit(npc: CustomerNPC): void {
    npc.state = 'leaving';
    npc.setBasketVisible(false);
    const side = Math.random() > 0.5 ? 'left' : 'right';
    const exitTarget = this.navigator.getSpawnPoint(side);
    npc.waypoints = this.navigator.findPath(npc.group.position, exitTarget);
  }

  private releaseFromQueue(npc: CustomerNPC, impatient: boolean): void {
    const idx = this.checkoutQueue.indexOf(npc);
    const wasFront = idx === 0;
    if (idx !== -1) {
      this.checkoutQueue.splice(idx, 1);
    }

    npc.queueSlotIndex = -1;
    npc.setBasketVisible(false);
    npc.state = 'leaving';
    const side = Math.random() > 0.5 ? 'left' : 'right';
    npc.waypoints = this.navigator.buildCheckoutExitPath(side);

    if (impatient) {
      npc.unhappy = true;
      this.inventory.recordCheckoutService(npc.profile.name, false, 0);
      npc.showReaction('Too slow!', 'rgba(185, 28, 28, 0.92)', 2.6);
      this.events.onCustomerLeftImpatient?.(npc.profile.id, npc.profile.name, wasFront);
    }

    // Advance everyone remaining in the queue cleanly forward by 1 spot
    this.checkoutQueue.forEach((queuedNpc, newIdx) => {
      queuedNpc.queueSlotIndex = newIdx;
      const targetSpot = this.navigator.queueSpots[newIdx];
      queuedNpc.waypoints = [targetSpot.clone()];
      queuedNpc.state = 'walking_to_queue';
    });
  }

  public update(
    dt: number,
    activePlay: boolean,
    cashierActivelyScanning = false,
    allowNewShoppers = true,
  ): void {
    if (!activePlay) return;

    // Spawn logic: only when shop is OPEN and before 11 PM; store rating drives foot traffic!
    if (allowNewShoppers) {
      const shelfStock = this.shelfStocking.getTotalOnShelfUnits();
      const rep = this.inventory.getReputation();
      const ratingSpeedFactor = THREE.MathUtils.clamp(1.45 - (rep - 1.0) * 0.18, 0.72, 1.55);

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.customers.length < this.maxActiveCustomers) {
        if (shelfStock > 0 || this.customers.length < 2) {
          this.spawnCustomer();
        }
        const baseInterval = shelfStock > 0 ? 5.2 + Math.random() * 3.6 : 9.0 + Math.random() * 4.0;
        this.spawnTimer = baseInterval * ratingSpeedFactor;
      }
    }

    // Update every active customer NPC
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const npc = this.customers[i];
      let isMoving = false;
      let lookTargetYaw: number | null = null;

      if (npc.waypoints.length > 0) {
        const nextWp = npc.waypoints[0];
        _moveStep.subVectors(nextWp, npc.group.position);
        const dy = _moveStep.y;
        _moveStep.y = 0;
        const dist = _moveStep.length();

        if (dist <= 0.14) {
          npc.group.position.x = nextWp.x;
          npc.group.position.y = nextWp.y;
          npc.group.position.z = nextWp.z;
          npc.waypoints.shift();
        } else {
          isMoving = true;
          const stepDist = Math.min(dist, npc.profile.walkSpeed * dt);
          const frac = stepDist / dist;
          _moveStep.multiplyScalar(frac);
          npc.group.position.x += _moveStep.x;
          npc.group.position.y += dy * frac;
          npc.group.position.z += _moveStep.z;
          lookTargetYaw = Math.atan2(_moveStep.x, _moveStep.z);
        }
      }

      // State transitions once waypoint queue empties
      if (npc.waypoints.length === 0) {
        switch (npc.state) {
          case 'entering': {
            npc.setBasketVisible(true);
            this.events.onCustomerEntered?.(npc.profile.name);
            this.assignNextShoppingGoal(npc);
            break;
          }

          case 'walking_to_shelf': {
            npc.state = 'browsing_shelf';
            npc.browseTimer = 1.4 + Math.random() * 1.0;
            break;
          }

          case 'browsing_shelf': {
            lookTargetYaw = Math.atan2(
              npc.targetLookPos.x - npc.group.position.x,
              npc.targetLookPos.z - npc.group.position.z,
            );
            npc.browseTimer -= dt;
            if (npc.browseTimer <= 0) {
              this.resolveShelfPick(npc);
              npc.currentListIndex += 1;
              this.assignNextShoppingGoal(npc);
            }
            break;
          }

          case 'walking_to_queue': {
            if (npc.queueSlotIndex === 0) {
              npc.state = 'checking_out';
              if (!npc.beltPlaced) {
                this.events.onFrontCustomerReady?.(npc);
              }
            } else {
              npc.state = 'queuing';
            }
            break;
          }

          case 'queuing':
          case 'checking_out': {
            // Face the checkout counter (-Z)
            lookTargetYaw = Math.PI;
            const decayScale = npc.state === 'checking_out' && cashierActivelyScanning ? 0.55 : 1.0;
            npc.patienceLeft -= dt * decayScale;
            const ratio = Math.max(0, npc.patienceLeft / npc.profile.maxPatience);
            const subtitle =
              npc.state === 'checking_out'
                ? npc.profile.paymentMethod === 'cash'
                  ? 'Scan Belt · Cash'
                  : 'Scan Belt · Card'
                : undefined;
            npc.showQueuePatienceBar(ratio, npc.state === 'checking_out', subtitle);

            if (npc.patienceLeft <= 0) {
              this.releaseFromQueue(npc, true);
            }
            break;
          }

          case 'leaving': {
            // Reached sidewalk despawn point
            this.group.remove(npc.group);
            npc.dispose();
            this.customers.splice(i, 1);
            continue;
          }
        }
      } else if (npc.state === 'entering' && npc.group.position.z < 5.1) {
        // Grab basket smoothly as they cross inside the entrance
        npc.setBasketVisible(true);
      }

      npc.updateAnimation(dt, isMoving, lookTargetYaw);
    }
  }

  private resolveShelfPick(npc: CustomerNPC): void {
    const desiredId = npc.profile.shoppingList[npc.currentListIndex];
    const def = getProduct(desiredId);
    const currentPrice = this.inventory.getSellingPrice(desiredId);

    // Check price sensitivity & remaining budget (directly impacts store Price Rating!)
    const maxWilling = def.defaultSellingPrice * npc.profile.priceTolerance;
    if (currentPrice > maxWilling) {
      this.inventory.recordPriceReaction(npc.profile.name, def.name, 'expensive');
      npc.showReaction(`${def.shortName} too pricey!`, 'rgba(185, 28, 28, 0.9)', 2.2);
      this.events.onCustomerOverpriced?.(npc.profile.name, def.name);
      return;
    }
    if (npc.basketTotal + currentPrice > npc.profile.budget) {
      return;
    }

    // Attempt to physically pick 1 unit from the stocked shelf bay (directly impacts Availability Rating!)
    if (npc.targetBayId) {
      const taken = this.shelfStocking.takeOneUnit(npc.targetBayId);
      if (taken) {
        npc.addItemToBasket(taken, currentPrice);
        this.inventory.recordAvailabilityReaction(npc.profile.name, def.name, true);

        const isGreatDeal = currentPrice <= def.defaultSellingPrice * 0.94;
        this.inventory.recordPriceReaction(
          npc.profile.name,
          def.name,
          isGreatDeal ? 'great' : 'fair',
        );
        npc.showReaction(
          isGreatDeal ? `Great deal! ${def.shortName}` : `+ ${def.shortName}`,
          isGreatDeal ? 'rgba(21, 128, 61, 0.92)' : 'rgba(2, 132, 199, 0.88)',
          1.7,
        );
        this.events.onCustomerPickedItem?.(npc.profile.name, def.name);
        return;
      }
    }

    // Out of stock reaction -> impacts Availability Rating
    this.inventory.recordAvailabilityReaction(npc.profile.name, def.name, false);
    npc.showReaction(`No ${def.shortName}!`, 'rgba(180, 83, 9, 0.9)', 2.2);
    this.events.onCustomerOutOfStock?.(npc.profile.name, def.name);
  }

  public dispose(): void {
    for (const c of this.customers) {
      this.group.remove(c.group);
      c.dispose();
    }
    this.customers = [];
    this.checkoutQueue = [];
  }
}
