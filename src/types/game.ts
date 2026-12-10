import type * as THREE from 'three';

export type GameScreen = 'title' | 'playing' | 'paused' | 'computer' | 'payment' | 'sleep_summary';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TouchControlMode = 'auto' | 'on' | 'off';

export type ProductId =
  | 'milk'
  | 'bread'
  | 'rice'
  | 'eggs'
  | 'water'
  | 'soda'
  | 'chips'
  | 'chocolate'
  | 'apples'
  | 'bananas';

export type ProductDepartment =
  | 'Dairy & Bakery'
  | 'Pantry & Grains'
  | 'Beverages'
  | 'Snacks & Sweets'
  | 'Fresh Produce';

export interface ProductDefinition {
  id: ProductId;
  name: string;
  shortName: string;
  department: ProductDepartment;
  unitLabel: string;
  wholesalePrice: number; // ₹ per single unit
  defaultSellingPrice: number; // ₹ per single unit
  unitsPerBox: number; // units packed inside 1 delivery box
  shelfCapacity: number; // max units per shelf bay
  baseDemand: number; // 0.5 - 1.5 demand score
  unlockLevel: number; // 1 = unlocked at start
  accentColor: string;
  secondaryColor: string;
  dimensions: { w: number; h: number; d: number };
}

export interface DeliveryBoxState {
  id: string;
  productId: ProductId;
  quantity: number;
  maxQuantity: number;
  location: 'floor' | 'carried' | 'rack';
  rackSlotId?: string;
}

export interface ShelfBaySummary {
  bayId: string;
  aisleLabel: string;
  productId: ProductId | null;
  quantity: number;
  capacity: number;
}

export interface ProductInventorySummary {
  productId: ProductId;
  name: string;
  department: ProductDepartment;
  unlocked: boolean;
  unlockLevel: number;
  wholesalePrice: number;
  sellingPrice: number;
  unitsPerBox: number;
  boxPrice: number;
  onShelfCount: number;
  inBoxesCount: number;
  totalStock: number;
  shelfCapacityTotal: number;
  baseDemand: number;
  accentColor: string;
}

export interface GameSettings {
  mouseSensitivity: number; // 0.4 - 2.0
  sfxVolume: number; // 0 - 1
  musicVolume: number; // 0 - 1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  touchControls: TouchControlMode;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  enabled?: boolean;
}

export type InteractableType =
  | 'shelf_bay'
  | 'delivery_box'
  | 'belt_item'
  | 'computer'
  | 'checkout'
  | 'light_switch'
  | 'warehouse_rack'
  | 'basket_stack'
  | 'door_panel'
  | 'shop_sign'
  | 'bed'
  | 'coffee_maker';

export interface InteractableTarget {
  id: string;
  type: InteractableType;
  label: string;
  actionText: string;
  subText?: string;
  proxyMesh: THREE.Mesh;
  highlightRoot?: THREE.Object3D;
  maxDistance?: number;
  meta?: Record<string, string | number | boolean>;
}

export interface HUDNotification {
  id: number;
  text: string;
  detail?: string;
  tone: 'neutral' | 'success' | 'info' | 'warning';
}

export interface CarriedBoxHUD {
  boxId: string;
  productId: ProductId;
  productName: string;
  quantity: number;
  maxQuantity: number;
  accentColor: string;
}

export type PaymentMethod = 'cash' | 'card';

export interface ScannedReceiptLine {
  productId: ProductId;
  name: string;
  price: number;
}

export interface ActiveCheckoutHUD {
  customerName: string;
  totalItems: number;
  scannedCount: number;
  scannedLines: ScannedReceiptLine[];
  scannedTotal: number;
  allScanned: boolean;
  paymentMethod: PaymentMethod;
  cashTendered: number;
}

export type StoreUpgradeId =
  | 'rack_gf_west'
  | 'rack_gf_east'
  | 'second_floor'
  | 'rack_f2_center'
  | 'rack_f2_west'
  | 'rack_f2_wall';

export interface StoreUpgradeItem {
  id: StoreUpgradeId;
  name: string;
  description: string;
  cost: number;
  category: 'floor' | 'rack';
  baysAdded: number;
  floorNumber: 1 | 2;
  purchased: boolean;
  requiresSecondFloor?: boolean;
}

export type StaffRole = 'cashier' | 'restocker';

export interface StaffMemberHUD {
  role: StaffRole;
  name: string;
  title: string;
  description: string;
  dailyCost: number;
  hired: boolean;
  statusText: string;
}

export interface CustomerReview {
  id: number;
  customerName: string;
  stars: number; // 1..5
  category: 'price' | 'stock' | 'service';
  comment: string;
}

export interface DailySummaryReport {
  completedDay: number;
  nextDay: number;
  salesRevenue: number;
  stockExpenses: number;
  staffWagesPaid: number;
  utilityBill: number;
  netProfit: number;
  customersServed: number;
  itemsSold: number;
  outOfStockEvents: number;
  overpricedEvents: number;
  reputation: number;
  priceScore: number; // 0..100
  availabilityScore: number; // 0..100
  unpaidDismissedStaff: string[];
  recentReviews: CustomerReview[];
}

export interface GameHUDState {
  screen: GameScreen;
  shopName: string;
  shopOpen: boolean;
  balance: number;
  level: number;
  levelName: string;
  xp: number;
  xpToNextLevel: number;
  reputation: number;
  priceScore: number;
  availabilityScore: number;
  recentReviews: CustomerReview[];
  day: number;
  timeString: string;
  canSleepNow: boolean;
  caffeineSecondsLeft: number;
  stamina: number; // 0..100
  currentFloor: 1 | 2;
  secondFloorUnlocked: boolean;
  purchasedRacks: StoreUpgradeId[];
  upgrades: StoreUpgradeItem[];
  staff: StaffMemberHUD[];
  dailyStaffCost: number;
  dailyReport: DailySummaryReport | null;
  pointerLocked: boolean;
  flashlightOn: boolean;
  storeLightsBright: boolean;
  isSprinting: boolean;
  carriedBox: CarriedBoxHUD | null;
  totalOnShelfUnits: number;
  totalWarehouseBoxes: number;
  customersInStore: number;
  checkoutQueueCount: number;
  customersServed: number;
  frontCustomerItems: number;
  activeCheckout: ActiveCheckoutHUD | null;
  activePrompt: {
    id: string;
    label: string;
    actionText: string;
    subText?: string;
    type: InteractableType;
  } | null;
  stage4Progress: {
    scannedFirstItem: boolean;
    scannedFullBasket: boolean;
    completedCashPayment: boolean;
    completedCardPayment: boolean;
    servedTwoCustomers: boolean;
  };
  inventorySummary: ProductInventorySummary[];
  notifications: HUDNotification[];
  webglContextLost: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.0,
  sfxVolume: 0.75,
  musicVolume: 0.3,
  muted: false,
  graphicsQuality: 'high',
  touchControls: 'auto',
};
