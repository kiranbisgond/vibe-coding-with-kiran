import * as THREE from 'three';
import { SceneManager } from './SceneManager';
import { TextureFactory } from './TextureFactory';
import { AudioManager } from './AudioManager';
import { InputManager } from './InputManager';
import { crazyGamesSDK } from './CrazyGamesSDK';
import { LightingSystem } from '../world/Lighting';
import { ExteriorEnvironment } from '../world/Environment';
import { SECOND_FLOOR_Y, SupermarketBuilding } from '../world/Supermarket';
import { PlayerHouse } from '../world/PlayerHouse';
import { ShelvesSystem } from '../world/Shelves';
import { WarehouseRoom } from '../world/Warehouse';
import { SupermarketProps } from '../world/Props';
import { PlayerController } from '../player/PlayerController';
import { PlayerInteraction } from '../player/PlayerInteraction';
import { ProductModelFactory } from '../products/ProductModels';
import { InventorySystem, type PersistedEconomyState } from '../products/InventorySystem';
import { DeliveryBoxManager } from '../products/DeliveryBoxManager';
import { ShelfStockingSystem } from '../products/ShelfStocking';
import { CustomerManager } from '../customers/CustomerManager';
import { CheckoutCounter } from '../checkout/CheckoutCounter';
import { StaffManager } from '../staff/StaffManager';
import { getProduct } from '../products/ProductDatabase';
import {
  DEFAULT_SETTINGS,
  type AABBCollider,
  type DailySummaryReport,
  type GameHUDState,
  type GameScreen,
  type GameSettings,
  type HUDNotification,
  type InteractableTarget,
  type ProductId,
  type StaffRole,
  type StoreUpgradeId,
} from '../types/game';

const SETTINGS_STORAGE_KEY = 'supermarket_tycoon_3d_settings_v1';
const SAVE_STORAGE_KEY = 'supermarket_tycoon_3d_save_v1';
const _titleFarPos = new THREE.Vector3(0, 0, 20);

export class SupermarketGame {
  private sceneManager: SceneManager;
  private audioManager: AudioManager;
  private inputManager: InputManager;
  private lighting: LightingSystem;
  private exterior: ExteriorEnvironment;
  private building: SupermarketBuilding;
  private house: PlayerHouse;
  private shelves: ShelvesSystem;
  private warehouse: WarehouseRoom;
  private props: SupermarketProps;
  private player: PlayerController;
  private interaction: PlayerInteraction;

  // Stage 2 Product, Inventory, Delivery & Stocking Subsystems
  private modelFactory: ProductModelFactory;
  private inventory: InventorySystem;
  private deliveryBoxes: DeliveryBoxManager;
  private shelfStocking: ShelfStockingSystem;

  // Stage 3, 4 & Staff Subsystems
  private customerManager: CustomerManager;
  private checkoutCounter: CheckoutCounter;
  private staffManager: StaffManager;

  private colliders: AABBCollider[] = [];
  private interactables: InteractableTarget[] = [];

  private settings: GameSettings;
  private screen: GameScreen = 'title';
  private hudListener: (state: GameHUDState) => void;

  private clock = new THREE.Clock();
  private frameHandle = 0;
  private isDisposed = false;
  private titleTourTime = 0;
  private notifCounter = 1;
  private notifications: HUDNotification[] = [];
  private lastPromptSignature = '';
  private lastCustomerSnapshot = '';
  private lastFloor: 1 | 2 = 1;
  private currentDay = 1;
  private dayMinutes = 8 * 60; // 08:00 AM .. 11:00 PM (15 in-game hours = ~210s real time)
  private lastDisplayedQuarterHour = -1;
  private bedtimeNotified = false;
  private shopOpen = true;
  private caffeineSecondsLeft = 0;
  private lastStaminaBucket = 100;
  private dailyReport: DailySummaryReport | null = null;
  private dayStats = {
    salesRevenue: 0,
    stockExpenses: 0,
    customersServed: 0,
    itemsSold: 0,
    outOfStockEvents: 0,
    overpricedEvents: 0,
  };
  private hudDirty = true;

  private stage4Progress = {
    scannedFirstItem: false,
    scannedFullBasket: false,
    completedCashPayment: false,
    completedCardPayment: false,
    servedTwoCustomers: false,
  };

  private boundVisibilityChange: () => void;

  constructor(container: HTMLElement, onHUDUpdate: (state: GameHUDState) => void) {
    this.hudListener = onHUDUpdate;
    this.settings = this.loadSettings();

    // 1. Core subsystems
    this.sceneManager = new SceneManager(container, this.settings.graphicsQuality);
    const textures = new TextureFactory(this.sceneManager.maxAnisotropy);
    this.audioManager = new AudioManager();
    this.audioManager.setVolumes(
      this.settings.sfxVolume,
      this.settings.musicVolume,
      this.settings.muted,
    );

    this.inputManager = new InputManager(this.sceneManager.renderer.domElement);
    this.inputManager.setCallbacks({
      onPointerLockChange: () => {
        this.hudDirty = true;
      },
      onPausePressed: () => {
        if (this.screen === 'playing') {
          this.setScreen('paused');
        } else if (this.screen === 'computer' || this.screen === 'payment') {
          this.setScreen('playing');
        }
      },
      onUserGesture: () => {
        this.audioManager.unlock();
      },
    });

    // 2. Lighting & World Geometry
    this.lighting = new LightingSystem(
      this.sceneManager.scene,
      this.sceneManager.isSoftwareGl,
    );

    this.exterior = new ExteriorEnvironment(textures, this.colliders);
    this.sceneManager.scene.add(this.exterior.group);

    this.building = new SupermarketBuilding(
      textures,
      this.lighting,
      this.colliders,
      this.interactables,
      this.sceneManager.isSoftwareGl,
    );
    this.sceneManager.scene.add(this.building.group);

    this.house = new PlayerHouse(this.colliders, this.interactables);
    this.sceneManager.scene.add(this.house.group);

    this.shelves = new ShelvesSystem(textures, this.colliders);
    this.sceneManager.scene.add(this.shelves.group);

    this.warehouse = new WarehouseRoom(textures, this.colliders, this.interactables);
    this.sceneManager.scene.add(this.warehouse.group);

    this.props = new SupermarketProps(textures, this.colliders, this.interactables);
    this.sceneManager.scene.add(this.props.group);

    // 3. Player & Interaction
    this.player = new PlayerController(this.sceneManager.scene);
    this.interaction = new PlayerInteraction(this.interactables);

    // 4. Stage 2 Product, Inventory, Delivery Box & Shelf Stocking Systems
    this.modelFactory = new ProductModelFactory(this.sceneManager.maxAnisotropy);
    this.inventory = new InventorySystem();
    this.deliveryBoxes = new DeliveryBoxManager(
      this.sceneManager.scene,
      this.sceneManager.camera,
      this.modelFactory,
      this.interaction,
    );
    this.shelfStocking = new ShelfStockingSystem(
      this.sceneManager.scene,
      this.modelFactory,
      this.interaction,
      this.sceneManager.maxAnisotropy,
      (id) => this.inventory.getSellingPrice(id),
    );

    for (const bayDesc of this.shelves.bayDescriptors) {
      this.shelfStocking.registerBay(bayDesc);
    }

    // Seed small starter display on Aisle 01 so shoppers arriving on Day 1 immediately find starter goods
    for (let i = 0; i < 6; i++) {
      this.shelfStocking.stockOneUnit('gondola_1_E_bay1', 'milk');
      this.shelfStocking.stockOneUnit('gondola_1_E_bay2', 'bread');
      this.shelfStocking.stockOneUnit('gondola_2_W_bay1', 'water');
    }

    // 5. Stage 4 Manual Checkout Belt & POS Controller
    this.checkoutCounter = new CheckoutCounter(
      this.sceneManager.scene,
      this.modelFactory,
      this.interaction,
      this.props,
    );

    // 6. Stage 3 Customer Simulation Manager
    this.customerManager = new CustomerManager(
      this.sceneManager.scene,
      this.modelFactory,
      this.shelfStocking,
      this.inventory,
      {
        onCustomerEntered: () => {
          this.hudDirty = true;
        },
        onCustomerPickedItem: () => {
          this.hudDirty = true;
        },
        onCustomerOutOfStock: (name, productName) => {
          this.dayStats.outOfStockEvents += 1;
          this.pushNotification(
            'Item Out of Stock (Rating ↓)',
            `${name} looked for ${productName} — restock to improve Availability Rating.`,
            'warning',
          );
          this.hudDirty = true;
        },
        onCustomerOverpriced: (name, productName) => {
          this.dayStats.overpricedEvents += 1;
          this.pushNotification(
            'Price Complaint (Rating ↓)',
            `${name} felt ${productName} was too expensive — adjust price in Store PC.`,
            'warning',
          );
          this.hudDirty = true;
        },
        onFrontCustomerReady: (npc) => {
          this.checkoutCounter.startSession(npc);
          this.syncCheckoutPrompt();
          const methodLabel = npc.profile.paymentMethod === 'cash' ? 'Cash' : 'Card';
          this.pushNotification(
            `${npc.profile.name} at Checkout Lane 01`,
            `Placed ${npc.basket.length} ${npc.basket.length === 1 ? 'item' : 'items'} on the belt (${methodLabel}). Aim & press [E] on each product to scan!`,
            'info',
          );
          this.hudDirty = true;
        },
        onCustomerLeftImpatient: (npcId, name, wasFront) => {
          if (wasFront && this.checkoutCounter.isSessionActiveFor(npcId)) {
            this.checkoutCounter.clearSession();
            if (this.screen === 'payment') {
              this.setScreen('playing');
            }
          }
          this.pushNotification(
            'Customer Left Queue',
            `${name} grew tired of waiting at Checkout Lane 01.`,
            'warning',
          );
          this.syncCheckoutPrompt();
          this.hudDirty = true;
        },
      },
    );

    // 7. Hireable Staff (Salesman / Cashier & Shelf Arranger / Restocker — ₹100/day each)
    this.staffManager = new StaffManager(
      this.sceneManager.scene,
      this.modelFactory,
      this.deliveryBoxes,
      this.shelfStocking,
      this.checkoutCounter,
      {
        onSalesmanScannedItem: (allScanned) => {
          this.audioManager.playScannerBeep();
          this.stage4Progress.scannedFirstItem = true;
          if (allScanned) {
            this.stage4Progress.scannedFullBasket = true;
          }
          this.syncCheckoutPrompt();
          this.hudDirty = true;
        },
        onSalesmanCollectPayment: () => {
          this.completeCheckoutPayment(true);
        },
        onRestockerPlacedUnit: (_productName, boxEmpty) => {
          if (boxEmpty) {
            this.audioManager.playBoxEmpty();
          } else {
            this.audioManager.playStockPlace();
          }
          this.awardXP(4);
          this.syncDynamicCarryPrompts();
          this.hudDirty = true;
        },
        onRestockerStateChanged: () => {
          this.hudDirty = true;
        },
      },
    );

    this.interaction.updateInteractable('supplier_computer', {
      actionText: 'Open Store Management PC',
      subText: 'Order stock, hire staff (₹100/day), edit shop name, buy 2nd floor & racks',
    });

    // Restore persisted shop name, upgrades (2nd floor + extra racks), hired staff, balance, prices & level
    this.loadSavedEconomy();
    this.syncCheckoutPrompt();

    // 6. Context loss handling & precompile
    this.sceneManager.setContextCallbacks(
      () => this.emitHUDState(true),
      () => this.emitHUDState(false),
    );
    this.sceneManager.precompileShaders();

    this.boundVisibilityChange = () => {
      if (document.hidden) {
        this.inputManager.clearHeldKeys();
        this.clock.stop();
      } else {
        this.clock.start();
      }
    };
    document.addEventListener('visibilitychange', this.boundVisibilityChange);

    this.emitHUDState(false);
    this.clock.start();
    this.scheduleNextTick();

    // Initialize CrazyGames HTML5 SDK v3 and signal scene load complete
    void crazyGamesSDK.init((muted) => {
      this.updateSettings({ muted });
    });
    crazyGamesSDK.loadingStop();
  }

  private loadSettings(): GameSettings {
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
    } catch {
      // Ignore storage errors
    }
    return { ...DEFAULT_SETTINGS };
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.settings = { ...this.settings, ...patch };
    this.audioManager.setVolumes(
      this.settings.sfxVolume,
      this.settings.musicVolume,
      this.settings.muted,
    );
    if (patch.graphicsQuality) {
      this.sceneManager.applyQuality(this.settings.graphicsQuality);
    }
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors
    }
    this.hudDirty = true;
    return this.getSettings();
  }

  public startGame(): void {
    this.audioManager.unlock();
    this.audioManager.startMusic();
    this.player.resetToEntrance();
    this.setScreen('playing');
    this.pushNotification(
      `Welcome to ${this.inventory.getShopName()}!`,
      'Stock shelves, scan shoppers at Lane 01, hire staff on the Store PC, and rest in your cottage beside the store after 11:00 PM.',
      'info',
    );
  }

  public resumeGame(): void {
    this.audioManager.unlock();
    this.setScreen('playing');
  }

  public setScreen(next: GameScreen): void {
    this.screen = next;
    const activePlay = next === 'playing';
    this.inputManager.setEnabled(activePlay);
    crazyGamesSDK.setGameplayActive(activePlay);
    if (!activePlay) {
      this.interaction.clearTarget();
    }
    this.hudDirty = true;
    this.emitHUDState(false);
  }

  public lockPointer(): void {
    if (this.screen === 'playing') {
      this.audioManager.unlock();
      this.inputManager.requestPointerLock();
    }
  }

  private loadSavedEconomy(): void {
    try {
      const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedEconomyState>;
        this.inventory.hydrate(parsed);
      }
    } catch {
      // Ignore storage errors
    }

    this.currentDay = this.inventory.getDay();
    this.dayMinutes = this.inventory.getDayMinutes();

    const shopName = this.inventory.getShopName();
    this.building.setShopName(shopName);
    this.props.setShopName(shopName);
    this.props.updateComputerScreen(this.inventory.getBalance(), this.inventory.getStoreLevel());
    this.customerManager.setMaxActiveCustomers(4 + this.inventory.getStoreLevel());

    if (this.inventory.isSecondFloorUnlocked()) {
      this.building.unlockSecondFloor();
      this.customerManager.enableSecondFloor();
      this.staffManager.enableSecondFloor();
    }

    for (const upgradeId of this.inventory.getPurchasedUpgrades()) {
      const addedBays = this.shelves.addExpansionRack(upgradeId);
      for (const bayDesc of addedBays) {
        this.shelfStocking.registerBay(bayDesc);
      }
    }

    for (const role of this.inventory.getHiredStaff()) {
      this.staffManager.setStaffHired(role, true);
    }

    const night01 = this.lighting.updateTimeOfDay(this.dayMinutes, this.sceneManager.scene);
    this.exterior.setNightFactor(night01);
    this.house.setNightFactor(night01);
    this.syncBedPrompt();
    this.shelfStocking.refreshAllPriceStrips();
  }

  private saveEconomy(): void {
    this.inventory.setDayClock(this.currentDay, this.dayMinutes);
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.inventory.serialize()));
    } catch {
      // Ignore storage quota errors
    }
    this.props.updateComputerScreen(this.inventory.getBalance(), this.inventory.getStoreLevel());
  }

  private formatStoreTime(): string {
    const rounded = Math.floor(this.dayMinutes / 15) * 15;
    const totalHours = Math.floor(rounded / 60);
    const mins = rounded % 60;
    const suffix = totalHours >= 12 ? 'PM' : 'AM';
    const hour12 = totalHours % 12 === 0 ? 12 : totalHours % 12;
    return `${String(hour12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${suffix}`;
  }

  public isBedtime(): boolean {
    return this.dayMinutes >= 23 * 60; // 11:00 PM or later
  }

  private syncBedPrompt(): void {
    if (this.isBedtime()) {
      this.interaction.updateInteractable('home_bed', {
        label: `Cozy Bed · Day ${this.currentDay} Night`,
        actionText: `Sleep Until Morning (Day ${this.currentDay + 1})`,
        subText: 'View your Daily Profit & Customer Ratings, then wake up at 08:00 AM',
      });
    } else {
      this.interaction.updateInteractable('home_bed', {
        label: 'Cozy Bed · Manager Home',
        actionText: 'Sleep (Available after 11:00 PM)',
        subText: `Current time: ${this.formatStoreTime()} · Rest here after 11:00 PM`,
      });
    }
  }

  public toggleShopOpen(): void {
    this.shopOpen = !this.shopOpen;
    this.building.setShopOpen(this.shopOpen);
    this.audioManager.playSwitch(this.shopOpen);

    this.interaction.updateInteractable('shop_open_sign', {
      label: this.shopOpen ? 'Storefront Sign · OPEN' : 'Storefront Sign · CLOSED',
      actionText: this.shopOpen ? 'Close Shop' : 'Open Shop',
      subText: this.shopOpen
        ? 'Flip sign to stop new customers from entering'
        : 'Flip sign to welcome customers into your store',
    });

    this.pushNotification(
      this.shopOpen ? 'Shop is Now OPEN' : 'Shop is Now CLOSED',
      this.shopOpen
        ? 'Customers will now walk in and browse your aisles.'
        : 'No new shoppers will enter. Current shoppers will finish up and leave.',
      this.shopOpen ? 'success' : 'info',
    );
    this.hudDirty = true;
    this.emitHUDState(false);
  }

  private updateStoreClock(dt: number): void {
    // 15 store hours (08:00 AM to 11:00 PM = 900 in-game minutes) over ~210 real seconds
    if (this.dayMinutes < 23 * 60) {
      this.dayMinutes = Math.min(23 * 60, this.dayMinutes + dt * (900 / 210));
    }

    const night01 = this.lighting.updateTimeOfDay(this.dayMinutes, this.sceneManager.scene);
    this.exterior.setNightFactor(night01);
    this.house.setNightFactor(night01);

    if (this.isBedtime() && !this.bedtimeNotified) {
      this.bedtimeNotified = true;
      this.syncBedPrompt();
      this.audioManager.playDoorChime();
      this.pushNotification(
        '11:00 PM · Time to Go Home & Sleep!',
        'Close your store, walk into your house beside the shop, and press [E] on your bed to sleep.',
        'info',
      );
      this.hudDirty = true;
    }

    const q = Math.floor(this.dayMinutes / 15);
    if (q !== this.lastDisplayedQuarterHour) {
      this.lastDisplayedQuarterHour = q;
      this.syncBedPrompt();
      this.hudDirty = true;
    }
  }

  private beginNightSleep(): void {
    const completedDay = this.currentDay;
    const nextDay = completedDay + 1;

    // Daily Staff Payroll (₹100/day each) + Realistic Electricity Utility Bill (₹25 if lights turned off, ₹50 if left on!)
    const payroll = this.inventory.processDailyPayroll();
    for (const dismissed of payroll.unpaidDismissedRoles) {
      this.staffManager.setStaffHired(dismissed, false);
    }

    const utilityBase = this.lighting.isBright() ? 50 : 25;
    const utilityBill = this.inventory.deductUtilityBill(utilityBase);

    const netProfit =
      this.dayStats.salesRevenue -
      this.dayStats.stockExpenses -
      payroll.totalPaid -
      utilityBill;

    const unpaidNames = payroll.unpaidDismissedRoles.map((r) =>
      r === 'cashier' ? 'Raj (Salesman)' : 'Vikram (Shelf Arranger)',
    );

    this.dailyReport = {
      completedDay,
      nextDay,
      salesRevenue: this.dayStats.salesRevenue,
      stockExpenses: this.dayStats.stockExpenses,
      staffWagesPaid: payroll.totalPaid,
      utilityBill,
      netProfit,
      customersServed: this.dayStats.customersServed,
      itemsSold: this.dayStats.itemsSold,
      outOfStockEvents: this.dayStats.outOfStockEvents,
      overpricedEvents: this.dayStats.overpricedEvents,
      reputation: this.inventory.getReputation(),
      priceScore: this.inventory.getPriceScore(),
      availabilityScore: this.inventory.getAvailabilityScore(),
      unpaidDismissedStaff: unpaidNames,
      recentReviews: this.inventory.getRecentReviews(),
    };

    // Advance day clock to crisp 08:00 AM next morning
    this.currentDay = nextDay;
    this.dayMinutes = 8 * 60;
    this.bedtimeNotified = false;
    this.lastDisplayedQuarterHour = -1;
    this.dayStats = {
      salesRevenue: 0,
      stockExpenses: 0,
      customersServed: 0,
      itemsSold: 0,
      outOfStockEvents: 0,
      overpricedEvents: 0,
    };

    this.checkoutCounter.clearSession();
    this.customerManager.clearAllCustomersForNewDay();
    this.saveEconomy();
    this.audioManager.playOrderConfirm();
    this.setScreen('sleep_summary');
  }

  public wakeUpForNextDay(): void {
    this.dailyReport = null;
    this.player.teleportTo(this.house.wakeSpawnPos, Math.PI);
    this.player.restoreStamina();

    const night01 = this.lighting.updateTimeOfDay(this.dayMinutes, this.sceneManager.scene);
    this.exterior.setNightFactor(night01);
    this.house.setNightFactor(night01);
    this.syncBedPrompt();
    this.syncCheckoutPrompt();

    this.setScreen('playing');
    this.pushNotification(
      `Good Morning · Day ${this.currentDay} (08:00 AM)`,
      this.shopOpen
        ? 'Grab an espresso or head next door to your supermarket!'
        : 'Your shop is currently CLOSED — flip the front sign to OPEN when ready for customers!',
      'success',
    );
  }

  public hireStaff(role: StaffRole): { ok: boolean; message: string } {
    const res = this.inventory.hireStaff(role);
    if (!res.ok) {
      this.audioManager.playError();
      return { ok: false, message: res.error ?? 'Unable to hire staff.' };
    }

    this.staffManager.setStaffHired(role, true);
    this.audioManager.playOrderConfirm();
    this.saveEconomy();

    const label = role === 'cashier' ? 'Raj (Salesman & Cashier)' : 'Vikram (Shelf Arranger)';
    const msg =
      role === 'cashier'
        ? `${label} is now behind Checkout Lane 01 scanning items & collecting payments (₹${res.wage}/day).`
        : `${label} is now picking up warehouse boxes & arranging items onto your shelves (₹${res.wage}/day).`;

    this.pushNotification(`Hired: ${label}`, msg, 'success');
    this.hudDirty = true;
    this.emitHUDState(false);
    return { ok: true, message: msg };
  }

  public fireStaff(role: StaffRole): { ok: boolean; message: string } {
    if (!this.inventory.fireStaff(role)) {
      return { ok: false, message: 'Staff member is not currently hired.' };
    }
    this.staffManager.setStaffHired(role, false);
    this.audioManager.playInteract();
    this.saveEconomy();

    const label = role === 'cashier' ? 'Raj (Salesman)' : 'Vikram (Shelf Arranger)';
    const msg = `${label} dismissed. Daily wage savings: ₹100/day.`;
    this.pushNotification('Staff Dismissed', msg, 'neutral');
    this.hudDirty = true;
    this.emitHUDState(false);
    return { ok: true, message: msg };
  }

  private awardXP(amount: number): void {
    const res = this.inventory.addXP(amount);
    if (res.leveledUp) {
      this.audioManager.playOrderConfirm();
      crazyGamesSDK.happytime();
      this.customerManager.setMaxActiveCustomers(4 + res.newLevel);
      const unlockDetail =
        res.unlockedProducts.length > 0
          ? `New products unlocked: ${res.unlockedProducts.join(', ')}!`
          : `Store title upgraded to ${this.inventory.getLevelName()}!`;
      this.pushNotification(`Level ${res.newLevel} Reached!`, unlockDetail, 'success');
    }
    this.saveEconomy();
  }

  public setShopName(name: string): void {
    const clean = this.inventory.setShopName(name);
    this.building.setShopName(clean);
    this.props.setShopName(clean);
    this.audioManager.playInteract();
    this.saveEconomy();
    this.hudDirty = true;
    this.emitHUDState(false);
  }

  public setSellingPrice(productId: ProductId, nextPrice: number): void {
    this.inventory.setSellingPrice(productId, nextPrice);
    this.shelfStocking.refreshAllPriceStrips();
    this.saveEconomy();
    this.hudDirty = true;
    this.emitHUDState(false);
  }

  public purchaseUpgrade(upgradeId: StoreUpgradeId): { ok: boolean; message: string } {
    const res = this.inventory.purchaseUpgrade(upgradeId);
    if (!res.ok || !res.upgrade) {
      this.audioManager.playError();
      return { ok: false, message: res.error ?? 'Upgrade unavailable.' };
    }

    if (upgradeId === 'second_floor') {
      this.building.unlockSecondFloor();
      this.customerManager.enableSecondFloor();
      this.staffManager.enableSecondFloor();
    }

    const newBays = this.shelves.addExpansionRack(upgradeId);
    for (const bayDesc of newBays) {
      this.shelfStocking.registerBay(bayDesc);
    }

    this.audioManager.playOrderConfirm();
    this.awardXP(100);
    this.syncDynamicCarryPrompts();

    const detail =
      upgradeId === 'second_floor'
        ? 'Walk up the back-right staircase to explore your brand-new 2nd Floor!'
        : `Installed ${res.upgrade.name} (+${res.upgrade.baysAdded} bays) on Floor ${res.upgrade.floorNumber}!`;
    this.pushNotification(`Upgrade Built: ${res.upgrade.name}`, detail, 'success');
    this.hudDirty = true;
    this.emitHUDState(false);

    return { ok: true, message: detail };
  }

  public placeSupplierOrder(cart: Partial<Record<ProductId, number>>): {
    ok: boolean;
    message: string;
  } {
    const result = this.inventory.purchaseOrder(cart);
    if (!result.ok) {
      this.audioManager.playError();
      return { ok: false, message: result.error ?? 'Order failed.' };
    }

    const spawnedBoxes = this.deliveryBoxes.spawnDeliveryBatch(result.orderedBoxes);
    this.dayStats.stockExpenses += result.totalCost;
    this.audioManager.playOrderConfirm();
    this.saveEconomy();

    const msg = `Ordered ${spawnedBoxes} ${spawnedBoxes === 1 ? 'box' : 'boxes'} for ₹${result.totalCost.toLocaleString('en-IN')}. Delivered to Warehouse bay!`;
    this.pushNotification('Delivery Arrived', msg, 'success');
    this.hudDirty = true;
    this.emitHUDState(false);

    return { ok: true, message: msg };
  }

  // Mobile virtual input pass-throughs
  public setVirtualMove(x: number, z: number): void {
    this.inputManager.setVirtualMove(x, z);
  }

  public addVirtualLookDelta(dx: number, dy: number): void {
    this.inputManager.addVirtualLookDelta(dx, dy);
  }

  public setVirtualSprint(active: boolean): void {
    this.inputManager.setVirtualSprint(active);
  }

  public triggerInteract(): void {
    this.inputManager.triggerInteract();
  }

  public triggerFlashlight(): void {
    this.inputManager.triggerFlashlight();
  }

  public triggerDrop(): void {
    this.inputManager.triggerDrop();
  }

  private pushNotification(
    text: string,
    detail?: string,
    tone: HUDNotification['tone'] = 'neutral',
  ): void {
    const id = this.notifCounter++;
    this.notifications = [...this.notifications.slice(-2), { id, text, detail, tone }];
    this.hudDirty = true;

    window.setTimeout(() => {
      if (this.isDisposed) return;
      this.notifications = this.notifications.filter((n) => n.id !== id);
      this.hudDirty = true;
    }, 4200);
  }

  public notifyInvalidChange(): void {
    this.audioManager.playError();
  }

  public completeCheckoutPayment(byStaff = false): void {
    const custId = this.checkoutCounter.getSessionCustomerId();
    if (!custId || !this.checkoutCounter.isAllScanned()) return;

    const result = this.customerManager.completeFrontCustomerPayment(custId);
    if (!result.ok) {
      if (!byStaff) this.setScreen('playing');
      return;
    }

    this.checkoutCounter.clearSession();
    this.dayStats.salesRevenue += result.total ?? 0;
    this.dayStats.customersServed += 1;
    this.dayStats.itemsSold += result.itemCount ?? 0;
    this.audioManager.playCashRegister();
    this.awardXP(30);

    if (result.paymentMethod === 'cash') {
      this.stage4Progress.completedCashPayment = true;
    } else if (result.paymentMethod === 'card') {
      this.stage4Progress.completedCardPayment = true;
    }
    if (this.customerManager.getCustomersServed() >= 2) {
      this.stage4Progress.servedTwoCustomers = true;
    }

    this.syncCheckoutPrompt();
    if (!byStaff) {
      this.setScreen('playing');
    } else {
      this.hudDirty = true;
    }
    const prefix = byStaff ? 'Salesman Checkout' : 'Checkout Complete';
    this.pushNotification(
      `${prefix} (+₹${result.total})`,
      `Served ${result.customerName} via ${result.paymentMethod === 'cash' ? 'Cash' : 'Card'} (${result.itemCount} ${result.itemCount === 1 ? 'item' : 'items'}).`,
      'success',
    );
  }

  private syncCheckoutPrompt(): void {
    const active = this.checkoutCounter.getActiveCheckoutHUD();
    if (active && active.allScanned) {
      const method = active.paymentMethod === 'cash' ? 'Cash' : 'Card';
      this.interaction.updateInteractable('checkout_register_1', {
        label: `POS Register · ${active.customerName} Ready to Pay`,
        actionText: `Collect ${method} Payment (₹${active.scannedTotal})`,
        subText: `All ${active.totalItems} items scanned & bagged · Open Payment Terminal`,
      });
    } else if (active) {
      const remaining = active.totalItems - active.scannedCount;
      this.interaction.updateInteractable('checkout_register_1', {
        label: `POS Register · ${active.customerName} (${active.scannedCount}/${active.totalItems})`,
        actionText: `Scan ${remaining} Remaining ${remaining === 1 ? 'Item' : 'Items'} on Belt`,
        subText: 'Aim at products on the conveyor belt & press [E] before collecting payment',
      });
    } else {
      this.interaction.updateInteractable('checkout_register_1', {
        label: 'POS Register & Payment Terminal',
        actionText: 'Test Barcode Scanner',
        subText: 'Waiting for customers to place items on the conveyor belt',
      });
    }
  }

  private syncDynamicCarryPrompts(): void {
    const carried = this.deliveryBoxes.getCarriedBox();
    this.shelfStocking.refreshDynamicPrompts(carried?.productId ?? null);

    const rackText = carried
      ? `Store ${carried.productName} Box on Rack`
      : 'Inspect Storage Bay';
    const rackSub = carried
      ? `Press [E] to store box (${carried.quantity}/${carried.maxQuantity}) on steel rack`
      : 'Carry a delivery box here to organize backup stock';
    this.interaction.updateInteractable('warehouse_rack_1', {
      actionText: rackText,
      subText: rackSub,
    });
    this.interaction.updateInteractable('warehouse_rack_2', {
      actionText: rackText,
      subText: rackSub,
    });
  }

  private handleDropBox(): void {
    if (!this.deliveryBoxes.isCarrying()) return;
    const carried = this.deliveryBoxes.getCarriedBox();
    const floorY = this.player.getCurrentFloor() === 2 ? SECOND_FLOOR_Y : 0;
    if (this.deliveryBoxes.dropCarriedBox(this.sceneManager.camera, floorY)) {
      this.audioManager.playBoxDrop();
      this.syncDynamicCarryPrompts();
      this.pushNotification(
        'Box Placed Down',
        carried ? `Set down ${carried.productName} box (${carried.quantity} units left).` : undefined,
        'neutral',
      );
      this.hudDirty = true;
    }
  }

  private handleInteract(target: InteractableTarget): void {
    switch (target.type) {
      case 'delivery_box': {
        const boxId = String(target.meta?.boxId ?? target.id);
        const res = this.deliveryBoxes.pickUpBox(boxId);
        if (res.ok) {
          this.audioManager.playBoxPickup();
          this.syncDynamicCarryPrompts();
          const carried = this.deliveryBoxes.getCarriedBox();
          if (carried) {
            this.pushNotification(
              `Carrying ${carried.productName} Box`,
              `${carried.quantity}/${carried.maxQuantity} units · Aim at a shelf & press [E] to stock, or [Q] to set down.`,
              'info',
            );
          }
        } else {
          this.audioManager.playError();
          if (res.message) {
            this.pushNotification('Hands Full', res.message, 'warning');
          }
        }
        break;
      }

      case 'shelf_bay': {
        const bayId = String(target.meta?.bayId ?? target.id);
        const carried = this.deliveryBoxes.getCarriedBox();

        if (!carried) {
          this.audioManager.playInteract();
          const info = this.shelfStocking.getBayInfo(bayId);
          if (info?.productId) {
            const def = getProduct(info.productId);
            this.pushNotification(
              `${def.name} · ${info.aisleLabel}`,
              `Shelf stock: ${info.quantity}/${info.capacity} units. Bring a ${def.name} box to restock.`,
              'info',
            );
          } else {
            this.pushNotification(
              info?.aisleLabel ?? 'Empty Shelf Bay',
              'Carry a delivery box from the Warehouse and press [E] to stock products here.',
              'info',
            );
          }
          break;
        }

        const stockCheck = this.shelfStocking.canStockProduct(bayId, carried.productId);
        if (!stockCheck.ok) {
          this.audioManager.playError();
          this.pushNotification('Cannot Stock Bay', stockCheck.reason, 'warning');
          break;
        }

        const stocked = this.shelfStocking.stockOneUnit(bayId, carried.productId);
        if (stocked.ok) {
          const consumed = this.deliveryBoxes.consumeOneFromCarried();
          this.awardXP(5);

          if (consumed?.emptied) {
            this.audioManager.playBoxEmpty();
            this.pushNotification(
              'Box Emptied & Recycled',
              `${stocked.message} · All units stocked!`,
              'success',
            );
          } else {
            this.audioManager.playStockPlace();
          }
          this.syncDynamicCarryPrompts();
        }
        break;
      }

      case 'warehouse_rack': {
        if (this.deliveryBoxes.isCarrying()) {
          const res = this.deliveryBoxes.storeCarriedBoxOnRack(target.id);
          if (res.ok) {
            this.audioManager.playBoxDrop();
            this.syncDynamicCarryPrompts();
            this.pushNotification('Stored on Pallet Rack', res.message, 'success');
          } else {
            this.audioManager.playError();
            this.pushNotification('Rack Full', res.message, 'warning');
          }
        } else {
          this.audioManager.playInteract();
          this.pushNotification(
            target.label,
            'Carry a delivery box and press [E] here to neatly store it on the rack.',
            'info',
          );
        }
        break;
      }

      case 'belt_item': {
        const beltItemId = String(target.meta?.beltItemId ?? target.id);
        const scan = this.checkoutCounter.scanBeltItem(beltItemId);
        if (scan.ok) {
          this.audioManager.playScannerBeep();
          this.stage4Progress.scannedFirstItem = true;
          if (scan.allScanned) {
            this.stage4Progress.scannedFullBasket = true;
            const active = this.checkoutCounter.getActiveCheckoutHUD();
            const method = active?.paymentMethod === 'cash' ? 'Cash' : 'Card';
            this.pushNotification(
              'All Items Scanned!',
              `Interact with the POS Monitor to collect ${method} payment (₹${scan.scannedTotal}).`,
              'success',
            );
          }
          this.syncCheckoutPrompt();
        }
        break;
      }

      case 'checkout': {
        if (this.checkoutCounter.hasActiveSession()) {
          if (this.checkoutCounter.isAllScanned()) {
            this.audioManager.playInteract();
            this.setScreen('payment');
          } else {
            const remaining = this.checkoutCounter.getRemainingUnscannedCount();
            this.audioManager.playError();
            this.pushNotification(
              'Scan Belt Items First',
              `${remaining} unscanned ${remaining === 1 ? 'item' : 'items'} left on the conveyor belt.`,
              'warning',
            );
          }
        } else {
          this.audioManager.playScannerBeep();
          this.props.triggerScannerFlash();
          this.pushNotification(
            'Barcode Scanner Ready',
            'Wait for a customer to place items on the conveyor belt.',
            'info',
          );
        }
        break;
      }

      case 'computer': {
        this.audioManager.playInteract();
        this.setScreen('computer');
        break;
      }

      case 'light_switch': {
        const bright = this.lighting.toggleStoreLights();
        this.warehouse.syncSwitchVisual(bright);
        this.audioManager.playSwitch(bright);
        this.interaction.updateTargetSubText(
          'store_light_switch',
          bright
            ? 'Mode: Daylight Bright (Try [F] Flashlight in Dim mode)'
            : 'Mode: Evening Dim — Press [F] to toggle Flashlight',
        );
        this.pushNotification(
          bright ? 'Ceiling Lights: Bright' : 'Ceiling Lights: Dimmed',
          bright ? 'Store interior fully illuminated.' : 'Press [F] to toggle your flashlight.',
          'neutral',
        );
        break;
      }

      case 'basket_stack': {
        this.audioManager.playInteract();
        this.pushNotification(
          'Customer Baskets',
          'Shoppers automatically pick up baskets when entering Fresh Mart.',
          'neutral',
        );
        break;
      }

      case 'door_panel': {
        const locked = this.building.toggleDoorLock();
        this.audioManager.playSwitch(!locked);
        this.interaction.updateTargetSubText(
          'entrance_door_panel',
          locked ? 'Mode: Locked Closed' : 'Mode: Auto-Open',
        );
        this.pushNotification(
          locked ? 'Entrance Doors Locked' : 'Entrance Doors Auto-Open',
          locked
            ? 'Motion sensor bypassed.'
            : 'Doors will slide open automatically for you and customers.',
          'neutral',
        );
        break;
      }

      case 'shop_sign': {
        this.toggleShopOpen();
        break;
      }

      case 'bed': {
        if (!this.isBedtime()) {
          this.audioManager.playError();
          this.pushNotification(
            'Not Bedtime Yet',
            `It's ${this.formatStoreTime()} — come home and sleep after 11:00 PM!`,
            'info',
          );
          break;
        }
        this.beginNightSleep();
        break;
      }

      case 'coffee_maker': {
        this.caffeineSecondsLeft = 60;
        this.player.restoreStamina();
        this.player.setSpeedMultiplier(1.25);
        this.audioManager.playOrderConfirm();
        this.pushNotification(
          'Fresh Espresso Boost!',
          'Stamina restored to 100% and +25% movement speed for 60 seconds!',
          'success',
        );
        break;
      }
    }
    this.hudDirty = true;
  }

  private updateTitleCamera(dt: number): void {
    this.titleTourTime += dt * 0.22;
    const cam = this.sceneManager.camera;
    const radius = 5.4;
    const camX = Math.sin(this.titleTourTime) * radius;
    const camZ = 1.6 + Math.cos(this.titleTourTime) * 3.8;
    cam.position.set(camX, 2.35 + Math.sin(this.titleTourTime * 1.5) * 0.12, camZ);
    cam.lookAt(-0.4, 1.25, -1.6);
  }

  private tick = (): void => {
    if (this.isDisposed) return;

    if (!document.hidden) {
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (this.screen === 'title') {
        this.updateTitleCamera(dt);
        this.building.update(dt, _titleFarPos, () => {});
      } else if (this.screen === 'playing') {
        const input = this.inputManager.consumeSnapshot();

        if (input.flashlightPressed) {
          const isOn = this.player.toggleFlashlight();
          this.audioManager.playFlashlight(isOn);
          this.hudDirty = true;
        }

        if (input.dropPressed) {
          this.handleDropBox();
        }

        const isMoving = Math.abs(input.moveX) > 0.05 || Math.abs(input.moveZ) > 0.05;
        this.player.update(
          dt,
          input,
          this.sceneManager.camera,
          this.colliders,
          this.settings.mouseSensitivity,
          (sprinting) => this.audioManager.playFootstep(sprinting),
          (x, z, footY) => this.building.getFloorElevationAt(x, z, footY),
        );

        const curFloor = this.player.getCurrentFloor();
        if (curFloor !== this.lastFloor) {
          this.lastFloor = curFloor;
          this.hudDirty = true;
        }

        if (this.caffeineSecondsLeft > 0) {
          const prevSec = Math.ceil(this.caffeineSecondsLeft);
          this.caffeineSecondsLeft = Math.max(0, this.caffeineSecondsLeft - dt);
          if (this.caffeineSecondsLeft <= 0) {
            this.player.setSpeedMultiplier(1.0);
            this.pushNotification('Espresso Boost Ended', 'Stop by your home coffee bar anytime for a refill.', 'neutral');
            this.hudDirty = true;
          } else if (Math.ceil(this.caffeineSecondsLeft) !== prevSec) {
            this.hudDirty = true;
          }
        }

        const curStaminaBucket = Math.round(this.player.getStamina() / 5) * 5;
        if (curStaminaBucket !== this.lastStaminaBucket) {
          this.lastStaminaBucket = curStaminaBucket;
          this.hudDirty = true;
        }

        this.updateStoreClock(dt);
        this.deliveryBoxes.update(dt, isMoving, this.player.isSprinting());
        this.shelfStocking.update(dt);
        const allowNewShoppers = this.shopOpen && !this.isBedtime();
        this.customerManager.update(
          dt,
          true,
          this.checkoutCounter.hasActiveSession(),
          allowNewShoppers,
        );
        this.staffManager.update(dt, true, false);
        this.checkoutCounter.update(dt);

        // Doors open smoothly for both player AND approaching shoppers
        this.building.update(
          dt,
          this.player.position,
          () => this.audioManager.playDoorChime(),
          this.customerManager.getActivePositions(),
        );

        const custSnap = `${this.customerManager.getActiveCustomerCount()}|${this.customerManager.getCheckoutQueueCount()}|${this.customerManager.getFrontCheckoutCustomer()?.profile.id ?? ''}`;
        if (custSnap !== this.lastCustomerSnapshot) {
          this.lastCustomerSnapshot = custSnap;
          this.syncCheckoutPrompt();
          this.hudDirty = true;
        }

        const hovered = this.interaction.update(dt, this.sceneManager.camera);
        this.checkoutCounter.setHoveredBeltItemId(
          hovered?.type === 'belt_item' ? String(hovered.meta?.beltItemId ?? hovered.id) : null,
        );

        const sig = hovered
          ? `${hovered.id}|${hovered.actionText}|${hovered.subText ?? ''}`
          : '';
        if (sig !== this.lastPromptSignature) {
          this.lastPromptSignature = sig;
          this.hudDirty = true;
        }

        if (input.interactPressed && hovered) {
          this.handleInteract(hovered);
        }
      } else {
        this.shelfStocking.update(dt);
        this.checkoutCounter.update(dt);
      }

      this.props.update(dt);
      this.sceneManager.render();

      if (this.hudDirty) {
        this.hudDirty = false;
        this.emitHUDState(false);
      }
    }

    this.scheduleNextTick();
  };

  private scheduleNextTick(): void {
    if (this.isDisposed) return;
    if (this.sceneManager.isSoftwareGl) {
      this.frameHandle = this.sceneManager.afterDraw(this.tick);
    } else {
      this.frameHandle = window.requestAnimationFrame(this.tick);
    }
  }

  private emitHUDState(webglContextLost: boolean): void {
    const target = this.interaction.getCurrentTarget();
    const baySummaries = this.shelfStocking.getBaySummaries();
    const boxStates = this.deliveryBoxes.getAllBoxStates();
    const frontCustomer = this.customerManager.getFrontCheckoutCustomer();

    this.hudListener({
      screen: this.screen,
      shopName: this.inventory.getShopName(),
      shopOpen: this.shopOpen,
      balance: this.inventory.getBalance(),
      level: this.inventory.getStoreLevel(),
      levelName: this.inventory.getLevelName(),
      xp: this.inventory.getXP(),
      xpToNextLevel: this.inventory.getXPToNextLevel(),
      reputation: this.inventory.getReputation(),
      priceScore: this.inventory.getPriceScore(),
      availabilityScore: this.inventory.getAvailabilityScore(),
      recentReviews: this.inventory.getRecentReviews(),
      day: this.currentDay,
      timeString: this.formatStoreTime(),
      canSleepNow: this.isBedtime(),
      caffeineSecondsLeft: Math.ceil(this.caffeineSecondsLeft),
      stamina: this.player.getStamina(),
      currentFloor: this.player.getCurrentFloor(),
      secondFloorUnlocked: this.inventory.isSecondFloorUnlocked(),
      purchasedRacks: this.inventory.getPurchasedUpgrades(),
      upgrades: this.inventory.getUpgradesList(),
      staff: this.staffManager.getStaffHUDList(),
      dailyStaffCost: this.inventory.getDailyStaffCost(),
      dailyReport: this.dailyReport,
      pointerLocked: this.inputManager.isPointerLocked(),
      flashlightOn: this.player.isFlashlightOn(),
      storeLightsBright: this.lighting.isBright(),
      isSprinting: this.player.isSprinting(),
      carriedBox: this.deliveryBoxes.getCarriedBox(),
      totalOnShelfUnits: this.shelfStocking.getTotalOnShelfUnits(),
      totalWarehouseBoxes: this.deliveryBoxes.getWorldBoxCount(),
      customersInStore: this.customerManager.getActiveCustomerCount(),
      checkoutQueueCount: this.customerManager.getCheckoutQueueCount(),
      customersServed: this.customerManager.getCustomersServed(),
      frontCustomerItems: frontCustomer ? frontCustomer.basket.length : 0,
      activeCheckout: this.checkoutCounter.getActiveCheckoutHUD(),
      activePrompt: target
        ? {
            id: target.id,
            label: target.label,
            actionText: target.actionText,
            subText: target.subText,
            type: target.type,
          }
        : null,
      stage4Progress: { ...this.stage4Progress },
      inventorySummary: this.inventory.buildSummary(baySummaries, boxStates),
      notifications: [...this.notifications],
      webglContextLost,
    });
  }

  public dispose(): void {
    this.isDisposed = true;
    window.cancelAnimationFrame(this.frameHandle);
    window.clearTimeout(this.frameHandle);
    document.removeEventListener('visibilitychange', this.boundVisibilityChange);
    this.staffManager.dispose();
    this.checkoutCounter.dispose();
    this.customerManager.dispose();
    this.modelFactory.dispose();
    this.inputManager.dispose();
    this.audioManager.dispose();
    this.sceneManager.dispose();
  }
}
