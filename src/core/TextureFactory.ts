import * as THREE from 'three';

export class TextureFactory {
  private anisotropy: number;

  constructor(maxAnisotropy: number) {
    this.anisotropy = Math.max(1, maxAnisotropy);
  }

  private finalizeColorTexture(
    canvas: HTMLCanvasElement,
    repeatX = 1,
    repeatY = 1,
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.anisotropy;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.needsUpdate = true;
    return tex;
  }

  private finalizeDataTexture(
    canvas: HTMLCanvasElement,
    repeatX = 1,
    repeatY = 1,
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = this.anisotropy;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.needsUpdate = true;
    return tex;
  }

  public createFloorTileMaps(repeatX: number, repeatY: number): {
    map: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const size = 512;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const ctx = colorCanvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d')!;

    // Grout base
    ctx.fillStyle = '#c4bfb5';
    ctx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d8d8d8'; // Rough grout
    rCtx.fillRect(0, 0, size, size);

    const tiles = 2;
    const step = size / tiles;
    const grout = 5;

    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const tx = x * step + grout;
        const ty = y * step + grout;
        const tw = step - grout * 2;
        const th = step - grout * 2;

        // Subtle warm ceramic tone variation
        const isAlt = (x + y) % 2 === 0;
        ctx.fillStyle = isAlt ? '#ebe7de' : '#e4dfd5';
        ctx.fillRect(tx, ty, tw, th);

        // Subtle stone speckle
        for (let i = 0; i < 120; i++) {
          const sx = tx + Math.random() * tw;
          const sy = ty + Math.random() * th;
          const rad = 1 + Math.random() * 2.5;
          ctx.fillStyle =
            Math.random() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(150,142,128,0.12)';
          ctx.fillRect(sx, sy, rad, rad);
        }

        // Subtle inner bevel highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx + 1, ty + 1, tw - 2, th - 2);

        // Semi-polished tile surface roughness (low-medium = glossy reflections)
        rCtx.fillStyle = isAlt ? '#4a4a4a' : '#555555';
        rCtx.fillRect(tx, ty, tw, th);
      }
    }

    return {
      map: this.finalizeColorTexture(colorCanvas, repeatX, repeatY),
      roughnessMap: this.finalizeDataTexture(roughCanvas, repeatX, repeatY),
    };
  }

  public createCeilingTileTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#dde1e6';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#eef0f3';
    ctx.fillRect(4, 4, size - 8, size - 8);

    // Subtle acoustic perforations
    ctx.fillStyle = 'rgba(130, 140, 152, 0.16)';
    for (let i = 0; i < 180; i++) {
      ctx.fillRect(8 + Math.random() * (size - 16), 8 + Math.random() * (size - 16), 2, 2);
    }

    return this.finalizeColorTexture(canvas, repeatX, repeatY);
  }

  public createWallTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Upper crisp warm-white retail wall
    ctx.fillStyle = '#f3f1eb';
    ctx.fillRect(0, 0, size, size);

    // Subtle plaster micro-texture
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle =
        Math.random() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(180,175,165,0.08)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 3, 2);
    }

    // Modern supermarket green/slate lower wainscoting band
    ctx.fillStyle = '#dfe7e2';
    ctx.fillRect(0, size * 0.72, size, size * 0.28);

    // Crisp horizontal trim stripe
    ctx.fillStyle = '#2d6a4f';
    ctx.fillRect(0, size * 0.71, size, 10);

    // Dark rubber scuff baseboard
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, size * 0.95, size, size * 0.05);

    return this.finalizeColorTexture(canvas, repeatX, repeatY);
  }

  public createWarehouseFloorTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#8b9199';
    ctx.fillRect(0, 0, size, size);

    // Concrete troweling noise
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle =
        Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(40,45,52,0.1)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 4, 4);
    }

    // Expansion joint seams
    ctx.strokeStyle = 'rgba(45, 50, 58, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, size - 4, size - 4);

    return this.finalizeColorTexture(canvas, repeatX, repeatY);
  }

  public createHazardStripeTexture(repeatX = 4): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 256, 64);

    ctx.fillStyle = '#1e293b';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 56, 64);
      ctx.lineTo(x + 32, 64);
      ctx.closePath();
      ctx.fill();
    }

    return this.finalizeColorTexture(canvas, repeatX, 1);
  }

  public createAsphaltTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#3c424c';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1600; i++) {
      const shade = 45 + Math.floor(Math.random() * 45);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }

    return this.finalizeColorTexture(canvas, repeatX, repeatY);
  }

  public createSidewalkTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#c9c6be';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(90,85,78,0.1)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 3, 3);
    }

    ctx.strokeStyle = 'rgba(100,96,88,0.4)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();

    return this.finalizeColorTexture(canvas, repeatX, repeatY);
  }

  public createStorefrontSignTexture(shopName = 'FRESH MART'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;

    // Deep forest emerald sign fascia
    ctx.fillStyle = '#144533';
    ctx.fillRect(0, 0, 1024, 192);

    // Warm golden accent bottom strip
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 174, 1024, 18);

    // Subtle crisp inset border
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 1000, 152);

    // Emblem badge on left
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(48, 44, 92, 92, 16);
    ctx.fill();

    // Basket silhouette inside emblem
    ctx.strokeStyle = '#144533';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.strokeRect(68, 76, 52, 38);
    ctx.beginPath();
    ctx.moveTo(78, 76);
    ctx.lineTo(94, 54);
    ctx.lineTo(110, 76);
    ctx.stroke();

    // Brand typography (auto-fits longer custom store names cleanly)
    const displayTitle = (shopName.trim() || 'FRESH MART').toUpperCase().slice(0, 22);
    const fontSize = displayTitle.length > 15 ? 46 : displayTitle.length > 11 ? 54 : 62;
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${fontSize}px "Outfit", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayTitle, 172, 78, 810);

    ctx.fillStyle = '#d1fae5';
    ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('SUPERMARKET TYCOON · GROCERIES & DAILY ESSENTIALS', 174, 134);

    return this.finalizeColorTexture(canvas);
  }

  public createAisleSignTexture(
    aisleNum: string,
    category: string,
    accentColor: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 144;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 144);

    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 112, 144);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 52px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(aisleNum, 56, 76);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 34px "Outfit", system-ui, sans-serif';
    ctx.fillText(category, 136, 62);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('FRESH STOCK · BEST VALUE', 136, 106);

    return this.finalizeColorTexture(canvas);
  }

  public createPriceRailTexture(items: { name: string; price: string }[]): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 48;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 512, 48);

    const slotWidth = 512 / items.length;
    items.forEach((item, idx) => {
      const sx = idx * slotWidth + 8;
      const sw = slotWidth - 16;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, 5, sw, 38);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx, 5, 10, 38);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(item.name, sx + 16, 21);

      ctx.fillStyle = '#15803d';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText(item.price, sx + 16, 38);
    });

    return this.finalizeColorTexture(canvas);
  }

  public createPromoPosterTexture(
    headline: string,
    subline: string,
    bgColor: string,
    accentColor: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 384, 512);

    // Geometric motif block
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 384, 130);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DAILY SPECIAL', 192, 78);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Outfit", sans-serif';
    ctx.fillText(headline, 192, 245);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subline, 192, 305);

    // Crisp bottom bar
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.fillRect(36, 380, 312, 86);
    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText('OPEN DAILY 08:00', 192, 432);

    return this.finalizeColorTexture(canvas);
  }

  public createScreenTexture(mode: 'register' | 'computer'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d')!;

    if (mode === 'register') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 320);

      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 0, 512, 54);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Outfit", sans-serif';
      ctx.fillText('POS REGISTER #01 · READY', 24, 36);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(24, 76, 464, 130);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('CURRENT TOTAL', 44, 114);

      ctx.fillStyle = '#4ade80';
      ctx.font = '700 54px "JetBrains Mono", monospace';
      ctx.fillText('₹ 0.00', 44, 180);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Press [E] to test barcode scanner', 24, 260);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 320);

      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, 512, 56);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Outfit", sans-serif';
      ctx.fillText('FRESH MART · SUPPLIER TERMINAL', 22, 36);

      // Clean dashboard panels on the 3D monitor
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(22, 78, 224, 108);
      ctx.fillRect(266, 78, 224, 108);
      ctx.fillRect(22, 204, 468, 92);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('STORE BALANCE', 38, 108);
      ctx.fillText('STORE LEVEL', 282, 108);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText('₹5,000', 38, 158);
      ctx.fillStyle = '#facc15';
      ctx.fillText('LVL 1', 282, 158);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Press [E] to open Supplier Terminal', 38, 258);
    }

    return this.finalizeColorTexture(canvas);
  }
}
