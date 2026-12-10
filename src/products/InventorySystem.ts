import {
  PRODUCT_DATABASE,
  PRODUCT_LIST,
  getBoxWholesaleCost,
} from './ProductDatabase';
import type {
  CustomerReview,
  DeliveryBoxState,
  ProductId,
  ProductInventorySummary,
  ShelfBaySummary,
  StaffRole,
  StoreUpgradeId,
  StoreUpgradeItem,
} from '../types/game';

export const STAFF_DAILY_WAGE = 100;

const LEVEL_NAMES = [
  'Small Grocery Shop',
  'Corner Convenience Mart',
  'Neighborhood Grocer',
  'Fresh Local Market',
  'City Minimart',
  'Metro Supermarket',
  'Premier Superstore',
  'Regional Hypermarket',
  'Grand Retail Plaza',
  'Supermarket Tycoon Flagship',
];

const UPGRADE_DEFINITIONS: Omit<StoreUpgradeItem, 'purchased'>[] = [
  {
    id: 'rack_gf_west',
    name: 'West Wall Grocery Rack',
    description: 'Adds a bright 4-tier wall shelving unit along the West wall (+2 stockable bays).',
    cost: 650,
    category: 'rack',
    baysAdded: 2,
    floorNumber: 1,
  },
  {
    id: 'rack_gf_east',
    name: 'Express Center Gondola',
    description: 'Adds a double-sided promotional gondola in the East aisle (+4 stockable bays).',
    cost: 950,
    category: 'rack',
    baysAdded: 4,
    floorNumber: 1,
  },
  {
    id: 'second_floor',
    name: '2nd Floor Mezzanine Expansion',
    description:
      'Builds a full walkable 2nd Floor with an 18-step staircase, panoramic windows, LED lighting, and a starter upstairs gondola (+4 bays).',
    cost: 1800,
    category: 'floor',
    baysAdded: 4,
    floorNumber: 2,
  },
  {
    id: 'rack_f2_center',
    name: 'Floor 2 · Center Snack Gondola',
    description: 'Adds a double-sided gondola in the center of the 2nd Floor (+4 stockable bays).',
    cost: 900,
    category: 'rack',
    baysAdded: 4,
    floorNumber: 2,
    requiresSecondFloor: true,
  },
  {
    id: 'rack_f2_west',
    name: 'Floor 2 · West Fresh Gondola',
    description: 'Adds a double-sided gondola on the west side of the 2nd Floor (+4 stockable bays).',
    cost: 900,
    category: 'rack',
    baysAdded: 4,
    floorNumber: 2,
    requiresSecondFloor: true,
  },
  {
    id: 'rack_f2_wall',
    name: 'Floor 2 · Panoramic Wall Rack',
    description: 'Adds a long wall-mounted display rack upstairs (+2 stockable bays).',
    cost: 700,
    category: 'rack',
    baysAdded: 2,
    floorNumber: 2,
    requiresSecondFloor: true,
  },
];

export interface PersistedEconomyState {
  shopName: string;
  balance: number;
  storeLevel: number;
  xp: number;
  day: number;
  dayMinutes: number;
  reputation: number;
  priceScore: number;
  availabilityScore: number;
  sellingPrices: Partial<Record<ProductId, number>>;
  purchasedUpgrades: StoreUpgradeId[];
  hiredStaff: StaffRole[];
}

export class InventorySystem {
  private shopName = 'FRESH MART';
  private balance = 5000;
  private storeLevel = 1;
  private xp = 0;
  private day = 1;
  private dayMinutes = 8 * 60; // 08:00 AM .. 11:00 PM
  private reputation = 4.3;
  private priceScore = 88;
  private availabilityScore = 84;
  private reviewCounter = 1;
  private recentReviews: CustomerReview[] = [
    {
      id: 0,
      customerName: 'Aarav',
      stars: 5,
      category: 'service',
      comment: 'Clean new neighborhood supermarket! Looking forward to fresh daily stock.',
    },
  ];
  private sellingPrices = new Map<ProductId, number>();
  private purchasedUpgrades = new Set<StoreUpgradeId>();
  private hiredStaff = new Set<StaffRole>();

  constructor() {
    for (const p of PRODUCT_LIST) {
      this.sellingPrices.set(p.id, p.defaultSellingPrice);
    }
  }

  public getDay(): number {
    return this.day;
  }

  public getDayMinutes(): number {
    return this.dayMinutes;
  }

  public setDayClock(day: number, dayMinutes: number): void {
    this.day = Math.max(1, Math.floor(day));
    this.dayMinutes = Math.max(8 * 60, Math.min(23 * 60, dayMinutes));
  }

  public getReputation(): number {
    return Number(this.reputation.toFixed(1));
  }

  public getPriceScore(): number {
    return Math.round(this.priceScore);
  }

  public getAvailabilityScore(): number {
    return Math.round(this.availabilityScore);
  }

  public getRecentReviews(): CustomerReview[] {
    return this.recentReviews.map((r) => ({ ...r }));
  }

  private pushReview(
    customerName: string,
    stars: number,
    category: CustomerReview['category'],
    comment: string,
  ): void {
    this.recentReviews = [
      {
        id: this.reviewCounter++,
        customerName,
        stars: Math.max(1, Math.min(5, Math.round(stars))),
        category,
        comment,
      },
      ...this.recentReviews,
    ].slice(0, 8);
  }

  private recomputeReputation(): void {
    // Weighted blend of Price Fairness (45%), Shelf Availability (45%), and baseline store quality (10%)
    const combinedPct = this.priceScore * 0.48 + this.availabilityScore * 0.52;
    const targetStars = 1.2 + (combinedPct / 100) * 3.8;
    this.reputation = Math.max(1.0, Math.min(5.0, this.reputation * 0.65 + targetStars * 0.35));
  }

  public recordPriceReaction(
    customerName: string,
    productName: string,
    tier: 'great' | 'fair' | 'expensive',
  ): void {
    if (tier === 'great') {
      this.priceScore = Math.min(100, this.priceScore + 3.5);
      this.reputation = Math.min(5.0, this.reputation + 0.08);
      if (Math.random() < 0.55) {
        this.pushReview(customerName, 5, 'price', `Awesome price on ${productName}! Great value.`);
      }
    } else if (tier === 'fair') {
      this.priceScore = Math.min(100, this.priceScore + 1.2);
      this.recomputeReputation();
    } else {
      this.priceScore = Math.max(15, this.priceScore - 7.5);
      this.reputation = Math.max(1.0, this.reputation - 0.18);
      this.pushReview(
        customerName,
        2,
        'price',
        `${productName} is way too expensive here — please lower the price.`,
      );
    }
  }

  public recordAvailabilityReaction(
    customerName: string,
    productName: string,
    found: boolean,
  ): void {
    if (found) {
      this.availabilityScore = Math.min(100, this.availabilityScore + 2.0);
      this.recomputeReputation();
    } else {
      this.availabilityScore = Math.max(15, this.availabilityScore - 6.5);
      this.reputation = Math.max(1.0, this.reputation - 0.15);
      this.pushReview(
        customerName,
        2,
        'stock',
        `Couldn't find ${productName} on any shelf today.`,
      );
    }
  }

  public recordCheckoutService(customerName: string, happy: boolean, itemCount: number): void {
    if (happy) {
      this.reputation = Math.min(5.0, this.reputation + 0.07);
      if (itemCount >= 2 && Math.random() < 0.5) {
        const stars = this.reputation >= 4.4 ? 5 : 4;
        this.pushReview(
          customerName,
          stars,
          'service',
          `Found all ${itemCount} items easily and checkout was super smooth!`,
        );
      }
    } else {
      this.reputation = Math.max(1.0, this.reputation - 0.25);
      this.pushReview(customerName, 1, 'service', 'Checkout wait was too long — left without buying.');
    }
  }

  public deductUtilityBill(amount: number): number {
    const paid = Math.min(this.balance, Math.max(0, Math.round(amount)));
    this.balance -= paid;
    return paid;
  }

  public isStaffHired(role: StaffRole): boolean {
    return this.hiredStaff.has(role);
  }

  public getHiredStaff(): StaffRole[] {
    return Array.from(this.hiredStaff);
  }

  public getDailyStaffCost(): number {
    return this.hiredStaff.size * STAFF_DAILY_WAGE;
  }

  public hireStaff(role: StaffRole): { ok: boolean; error?: string; wage: number } {
    if (this.hiredStaff.has(role)) {
      return { ok: false, error: 'This staff member is already hired.', wage: STAFF_DAILY_WAGE };
    }
    if (this.balance < STAFF_DAILY_WAGE) {
      return {
        ok: false,
        error: `Need ₹${STAFF_DAILY_WAGE} for today's wage (available: ₹${this.balance.toLocaleString('en-IN')}).`,
        wage: STAFF_DAILY_WAGE,
      };
    }
    this.balance -= STAFF_DAILY_WAGE;
    this.hiredStaff.add(role);
    return { ok: true, wage: STAFF_DAILY_WAGE };
  }

  public fireStaff(role: StaffRole): boolean {
    return this.hiredStaff.delete(role);
  }

  /**
   * Collects ₹100 daily wage for each hired staff member at the start of a new store day.
   * Any staff member whose wage cannot be covered is dismissed so balance never drops below ₹0.
   */
  public processDailyPayroll(): {
    paidRoles: StaffRole[];
    unpaidDismissedRoles: StaffRole[];
    totalPaid: number;
  } {
    const paidRoles: StaffRole[] = [];
    const unpaidDismissedRoles: StaffRole[] = [];
    let totalPaid = 0;

    for (const role of Array.from(this.hiredStaff)) {
      if (this.balance >= STAFF_DAILY_WAGE) {
        this.balance -= STAFF_DAILY_WAGE;
        totalPaid += STAFF_DAILY_WAGE;
        paidRoles.push(role);
      } else {
        this.hiredStaff.delete(role);
        unpaidDismissedRoles.push(role);
      }
    }

    return { paidRoles, unpaidDismissedRoles, totalPaid };
  }

  public getShopName(): string {
    return this.shopName;
  }

  public setShopName(name: string): string {
    const cleaned = name.trim().slice(0, 22);
    this.shopName = cleaned.length > 0 ? cleaned : 'FRESH MART';
    return this.shopName;
  }

  public getBalance(): number {
    return this.balance;
  }

  public getStoreLevel(): number {
    return this.storeLevel;
  }

  public getLevelName(): string {
    return LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, Math.max(0, this.storeLevel - 1))];
  }

  public getXP(): number {
    return this.xp;
  }

  public getXPToNextLevel(): number {
    return this.storeLevel >= 10 ? 0 : 120 + (this.storeLevel - 1) * 95;
  }

  public addXP(amount: number): {
    leveledUp: boolean;
    newLevel: number;
    unlockedProducts: string[];
  } {
    if (this.storeLevel >= 10) {
      return { leveledUp: false, newLevel: 10, unlockedProducts: [] };
    }

    this.xp += Math.max(0, Math.round(amount));
    let leveledUp = false;
    const unlockedProducts: string[] = [];

    while (this.storeLevel < 10 && this.xp >= this.getXPToNextLevel()) {
      this.xp -= this.getXPToNextLevel();
      this.storeLevel += 1;
      leveledUp = true;
      for (const p of PRODUCT_LIST) {
        if (p.unlockLevel === this.storeLevel) {
          unlockedProducts.push(p.name);
        }
      }
    }

    return { leveledUp, newLevel: this.storeLevel, unlockedProducts };
  }

  public isSecondFloorUnlocked(): boolean {
    return this.purchasedUpgrades.has('second_floor');
  }

  public getPurchasedUpgrades(): StoreUpgradeId[] {
    return Array.from(this.purchasedUpgrades);
  }

  public getUpgradesList(): StoreUpgradeItem[] {
    return UPGRADE_DEFINITIONS.map((u) => ({
      ...u,
      purchased: this.purchasedUpgrades.has(u.id),
    }));
  }

  public purchaseUpgrade(upgradeId: StoreUpgradeId): {
    ok: boolean;
    error?: string;
    upgrade?: StoreUpgradeItem;
  } {
    const def = UPGRADE_DEFINITIONS.find((u) => u.id === upgradeId);
    if (!def) return { ok: false, error: 'Unknown store upgrade.' };
    if (this.purchasedUpgrades.has(upgradeId)) {
      return { ok: false, error: `${def.name} is already owned.` };
    }
    if (def.requiresSecondFloor && !this.isSecondFloorUnlocked()) {
      return { ok: false, error: 'Buy the 2nd Floor Mezzanine Expansion first!' };
    }
    if (this.balance < def.cost) {
      return {
        ok: false,
        error: `Need ₹${def.cost.toLocaleString('en-IN')}, available ₹${this.balance.toLocaleString('en-IN')}.`,
      };
    }

    this.balance -= def.cost;
    this.purchasedUpgrades.add(upgradeId);
    return {
      ok: true,
      upgrade: { ...def, purchased: true },
    };
  }

  public isProductUnlocked(productId: ProductId): boolean {
    return PRODUCT_DATABASE[productId].unlockLevel <= this.storeLevel;
  }

  public getSellingPrice(productId: ProductId): number {
    return this.sellingPrices.get(productId) ?? PRODUCT_DATABASE[productId].defaultSellingPrice;
  }

  public setSellingPrice(productId: ProductId, price: number): number {
    const def = PRODUCT_DATABASE[productId];
    const clamped = Math.max(def.wholesalePrice + 1, Math.min(def.defaultSellingPrice * 2, Math.round(price)));
    this.sellingPrices.set(productId, clamped);
    return clamped;
  }

  public calculateOrderCost(cart: Partial<Record<ProductId, number>>): number {
    let total = 0;
    for (const [id, boxCount] of Object.entries(cart)) {
      const qty = boxCount ?? 0;
      if (qty > 0) {
        total += getBoxWholesaleCost(id as ProductId) * qty;
      }
    }
    return total;
  }

  public purchaseOrder(cart: Partial<Record<ProductId, number>>): {
    ok: boolean;
    error?: string;
    totalCost: number;
    orderedBoxes: { productId: ProductId; boxes: number }[];
  } {
    const orderedBoxes: { productId: ProductId; boxes: number }[] = [];
    let totalCost = 0;

    for (const [rawId, rawQty] of Object.entries(cart)) {
      const productId = rawId as ProductId;
      const qty = Math.floor(rawQty ?? 0);
      if (qty <= 0) continue;

      if (!this.isProductUnlocked(productId)) {
        return {
          ok: false,
          error: `${PRODUCT_DATABASE[productId].name} unlocks at Level ${PRODUCT_DATABASE[productId].unlockLevel}.`,
          totalCost: 0,
          orderedBoxes: [],
        };
      }
      totalCost += getBoxWholesaleCost(productId) * qty;
      orderedBoxes.push({ productId, boxes: qty });
    }

    if (orderedBoxes.length === 0) {
      return { ok: false, error: 'Select at least one box to order.', totalCost: 0, orderedBoxes: [] };
    }

    if (totalCost > this.balance) {
      return {
        ok: false,
        error: `Insufficient funds. Need ₹${totalCost.toLocaleString('en-IN')}, available ₹${this.balance.toLocaleString('en-IN')}.`,
        totalCost,
        orderedBoxes: [],
      };
    }

    this.balance -= totalCost;
    return { ok: true, totalCost, orderedBoxes };
  }

  public addRevenue(amount: number): void {
    this.balance += Math.max(0, amount);
  }

  public serialize(): PersistedEconomyState {
    const prices: Partial<Record<ProductId, number>> = {};
    for (const [id, price] of this.sellingPrices.entries()) {
      prices[id] = price;
    }
    return {
      shopName: this.shopName,
      balance: this.balance,
      storeLevel: this.storeLevel,
      xp: this.xp,
      day: this.day,
      dayMinutes: Math.floor(this.dayMinutes),
      reputation: this.getReputation(),
      priceScore: this.getPriceScore(),
      availabilityScore: this.getAvailabilityScore(),
      sellingPrices: prices,
      purchasedUpgrades: Array.from(this.purchasedUpgrades),
      hiredStaff: Array.from(this.hiredStaff),
    };
  }

  public hydrate(data: Partial<PersistedEconomyState>): void {
    if (typeof data.shopName === 'string' && data.shopName.trim().length > 0) {
      this.shopName = data.shopName.trim().slice(0, 22);
    }
    if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
      this.balance = Math.max(0, Math.round(data.balance));
    }
    if (typeof data.storeLevel === 'number' && Number.isFinite(data.storeLevel)) {
      this.storeLevel = Math.max(1, Math.min(10, Math.round(data.storeLevel)));
    }
    if (typeof data.xp === 'number' && Number.isFinite(data.xp)) {
      this.xp = Math.max(0, Math.round(data.xp));
    }
    if (typeof data.day === 'number' && Number.isFinite(data.day)) {
      this.day = Math.max(1, Math.floor(data.day));
    }
    if (typeof data.dayMinutes === 'number' && Number.isFinite(data.dayMinutes)) {
      this.dayMinutes = Math.max(8 * 60, Math.min(23 * 60, data.dayMinutes));
    }
    if (typeof data.reputation === 'number' && Number.isFinite(data.reputation)) {
      this.reputation = Math.max(1.0, Math.min(5.0, data.reputation));
    }
    if (typeof data.priceScore === 'number' && Number.isFinite(data.priceScore)) {
      this.priceScore = Math.max(15, Math.min(100, data.priceScore));
    }
    if (typeof data.availabilityScore === 'number' && Number.isFinite(data.availabilityScore)) {
      this.availabilityScore = Math.max(15, Math.min(100, data.availabilityScore));
    }
    if (data.sellingPrices && typeof data.sellingPrices === 'object') {
      for (const [id, price] of Object.entries(data.sellingPrices)) {
        if (id in PRODUCT_DATABASE && typeof price === 'number' && Number.isFinite(price)) {
          this.setSellingPrice(id as ProductId, price);
        }
      }
    }
    if (Array.isArray(data.purchasedUpgrades)) {
      for (const uid of data.purchasedUpgrades) {
        if (UPGRADE_DEFINITIONS.some((u) => u.id === uid)) {
          this.purchasedUpgrades.add(uid);
        }
      }
    }
    if (Array.isArray(data.hiredStaff)) {
      for (const role of data.hiredStaff) {
        if (role === 'cashier' || role === 'restocker') {
          this.hiredStaff.add(role);
        }
      }
    }
  }

  public buildSummary(
    shelfBays: ShelfBaySummary[],
    boxes: DeliveryBoxState[],
  ): ProductInventorySummary[] {
    return PRODUCT_LIST.map((p) => {
      let onShelfCount = 0;
      let shelfCapacityTotal = 0;
      for (const bay of shelfBays) {
        if (bay.productId === p.id) {
          onShelfCount += bay.quantity;
          shelfCapacityTotal += bay.capacity;
        }
      }

      let inBoxesCount = 0;
      for (const b of boxes) {
        if (b.productId === p.id) {
          inBoxesCount += b.quantity;
        }
      }

      const sellingPrice = this.getSellingPrice(p.id);
      return {
        productId: p.id,
        name: p.name,
        department: p.department,
        unlocked: this.isProductUnlocked(p.id),
        unlockLevel: p.unlockLevel,
        wholesalePrice: p.wholesalePrice,
        sellingPrice,
        unitsPerBox: p.unitsPerBox,
        boxPrice: p.wholesalePrice * p.unitsPerBox,
        onShelfCount,
        inBoxesCount,
        totalStock: onShelfCount + inBoxesCount,
        shelfCapacityTotal,
        baseDemand: p.baseDemand,
        accentColor: p.accentColor,
      };
    });
  }
}
