import * as THREE from 'three';

export class LightingSystem {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  private interiorLights: THREE.PointLight[] = [];
  private ceilingEmissiveMaterials: THREE.MeshStandardMaterial[] = [];
  private storeLightsBright = true;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    // Cool sky / warm tiled-floor bounce fill
    this.hemiLight = new THREE.HemisphereLight(0xdceeff, 0xb8a995, 0.72);
    this.hemiLight.position.set(0, 18, 0);
    scene.add(this.hemiLight);

    // Warm morning sun streaming into the glass storefront
    this.sunLight = new THREE.DirectionalLight(0xfff3dc, 1.45);
    this.sunLight.position.set(11, 16, 18);
    this.sunLight.target.position.set(0, 0, 1);
    scene.add(this.sunLight.target);

    if (!isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 52;
      this.sunLight.shadow.camera.left = -16;
      this.sunLight.shadow.camera.right = 16;
      this.sunLight.shadow.camera.top = 16;
      this.sunLight.shadow.camera.bottom = -16;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    scene.add(this.sunLight);

    // Subtle interior overhead LED fill lights (non-shadow casting for high FPS)
    const lightPositions: [number, number, number, number, number][] = [
      [-4.0, 3.8, 2.2, 0xfffaf0, 11],
      [3.2, 3.8, 2.2, 0xfffaf0, 11],
      [-2.5, 3.8, -2.5, 0xf8fbff, 11],
      [3.5, 3.8, -2.5, 0xf8fbff, 11],
      [0.0, 3.7, -8.8, 0xf1f5f9, 10], // Warehouse overhead
    ];

    for (const [x, y, z, color, intensity] of lightPositions) {
      const pt = new THREE.PointLight(color, intensity, 16, 1.7);
      pt.position.set(x, y, z);
      scene.add(pt);
      this.interiorLights.push(pt);
    }
  }

  private currentNightFactor = 0;
  private readonly colorMorningSky = new THREE.Color(0xcfe3f5);
  private readonly colorNoonSky = new THREE.Color(0x9bd0f7);
  private readonly colorSunsetSky = new THREE.Color(0xe68b5c);
  private readonly colorNightSky = new THREE.Color(0x0b1326);
  private readonly colorSunDay = new THREE.Color(0xfff4df);
  private readonly colorSunSunset = new THREE.Color(0xff9b54);
  private readonly colorMoon = new THREE.Color(0x7ca2d6);
  private readonly scratchSky = new THREE.Color();

  public registerCeilingPanelMaterial(mat: THREE.MeshStandardMaterial): void {
    this.ceilingEmissiveMaterials.push(mat);
  }

  public isBright(): boolean {
    return this.storeLightsBright;
  }

  public setStoreLights(bright: boolean): void {
    this.storeLightsBright = bright;
    const intensity = bright ? 11 : 1.4;
    const warehouseIntensity = bright ? 10 : 1.1;

    this.interiorLights.forEach((pt, idx) => {
      pt.intensity = idx === this.interiorLights.length - 1 ? warehouseIntensity : intensity;
    });

    this.ceilingEmissiveMaterials.forEach((mat) => {
      mat.emissiveIntensity = bright ? 1.35 : 0.12;
    });
  }

  public toggleStoreLights(): boolean {
    this.setStoreLights(!this.storeLightsBright);
    return this.storeLightsBright;
  }

  /**
   * Smoothly animates sky, fog, sun arc, sunset glow, and night moonlight from 08:00 AM to 11:00 PM.
   * Returns a 0..1 nightFactor used to activate streetlamps and home porch lanterns at dusk.
   */
  public updateTimeOfDay(dayMinutes: number, scene: THREE.Scene): number {
    const hour = dayMinutes / 60; // 8.0 .. 23.0

    // Compute sky color across Morning -> Noon -> Golden Sunset -> Night
    if (hour < 12) {
      const t = THREE.MathUtils.clamp((hour - 8) / 4, 0, 1);
      this.scratchSky.copy(this.colorMorningSky).lerp(this.colorNoonSky, t);
    } else if (hour < 17) {
      this.scratchSky.copy(this.colorNoonSky);
    } else if (hour < 19.2) {
      const t = THREE.MathUtils.clamp((hour - 17) / 2.2, 0, 1);
      this.scratchSky.copy(this.colorNoonSky).lerp(this.colorSunsetSky, t);
    } else if (hour < 20.8) {
      const t = THREE.MathUtils.clamp((hour - 19.2) / 1.6, 0, 1);
      this.scratchSky.copy(this.colorSunsetSky).lerp(this.colorNightSky, t);
    } else {
      this.scratchSky.copy(this.colorNightSky);
    }

    if (scene.background instanceof THREE.Color) {
      scene.background.copy(this.scratchSky);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(this.scratchSky);
    }

    // Night factor ramps smoothly from 18:15 (dusk) to 20:30 (full night)
    this.currentNightFactor = THREE.MathUtils.clamp((hour - 18.25) / 2.25, 0, 1);

    // Sun arcs East -> High Noon -> West -> Moonlight
    const sunT = THREE.MathUtils.clamp((hour - 8) / 12, 0, 1);
    const angle = sunT * Math.PI;
    this.sunLight.position.set(
      Math.cos(angle) * 20,
      Math.max(6, Math.sin(angle) * 22 + 4),
      15,
    );

    if (hour < 17.2) {
      this.sunLight.color.copy(this.colorSunDay);
      this.sunLight.intensity = this.storeLightsBright ? 1.45 : 0.85;
    } else if (hour < 19.8) {
      const t = THREE.MathUtils.clamp((hour - 17.2) / 2.6, 0, 1);
      this.sunLight.color.copy(this.colorSunDay).lerp(this.colorSunSunset, t);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.4, 0.55, t);
    } else {
      const t = THREE.MathUtils.clamp((hour - 19.8) / 1.2, 0, 1);
      this.sunLight.color.copy(this.colorSunSunset).lerp(this.colorMoon, t);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.55, 0.34, t);
    }

    this.hemiLight.color.copy(this.scratchSky);
    const baseHemi = THREE.MathUtils.lerp(0.74, 0.24, this.currentNightFactor);
    this.hemiLight.intensity = this.storeLightsBright ? baseHemi : baseHemi * 0.65;

    return this.currentNightFactor;
  }
}
