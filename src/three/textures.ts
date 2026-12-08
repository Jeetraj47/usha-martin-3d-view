import * as THREE from 'three';
import {
  CAMPUS_BOUND,
  CAMPUS_POND,
  CAMPUS_ROADS,
  HIGHWAY_PATH,
  SEASON_CONFIGS,
  Season,
} from '../data/campusData';

export type FacadeStyle =
  | 'dassam'
  | 'cream'
  | 'green'
  | 'blue'
  | 'koel'
  | 'doors'
  | 'hostel'
  | 'amanat';

export interface FacadeTextureBundle {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

const BLUE_GLASS: [string, string] = ['#5C9BB8', '#1F4E6B'];
const DARK_GLASS: [string, string] = ['#7B93A3', '#2E3F4B'];
const GREEN_GLASS: [string, string] = ['#63B091', '#1B5642'];
const TEAL_GLASS: [string, string] = ['#5CA8B0', '#1B4F5A'];

function makeCanvasTexture(
  w: number,
  h: number,
  anisotropy: number,
  isColor: boolean,
  draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(16, Math.round(w));
  canvas.height = Math.max(16, Math.round(h));
  const ctx = canvas.getContext('2d')!;
  draw(ctx, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawPane(
  albedoCtx: CanvasRenderingContext2D,
  emissiveCtx: CanvasRenderingContext2D,
  roughCtx: CanvasRenderingContext2D,
  l: number,
  t: number,
  w: number,
  h: number,
  glass: [string, string],
  frame = '#fbfaf6',
  litSeed = 0
) {
  // Frame on albedo
  albedoCtx.fillStyle = frame;
  albedoCtx.fillRect(l - 0.16, t - 0.16, w + 0.32, h + 0.32);

  // Glass gradient on albedo
  const g = albedoCtx.createLinearGradient(l, t, l + w, t + h);
  g.addColorStop(0, glass[0]);
  g.addColorStop(1, glass[1]);
  albedoCtx.fillStyle = g;
  albedoCtx.fillRect(l, t, w, h);

  // Center mullion
  albedoCtx.fillStyle = frame;
  albedoCtx.fillRect(l + w / 2 - 0.055, t, 0.11, h);

  // Glossy roughness for glass (low roughness = dark in roughnessMap)
  roughCtx.fillStyle = '#262626';
  roughCtx.fillRect(l, t, w, h);

  // Warm interior glow in emissive map (varied room occupancy for realism!)
  const hash = Math.abs(Math.sin(litSeed * 12.9898 + l * 78.233 + t * 37.719) * 43758.5453) % 1;
  if (hash > 0.18) {
    const warm =
      hash > 0.72
        ? '#FFE9B8'
        : hash > 0.42
        ? '#FFD384'
        : '#D6EBFF';
    const eg = emissiveCtx.createLinearGradient(l, t, l, t + h);
    eg.addColorStop(0, warm);
    eg.addColorStop(1, hash > 0.42 ? '#E8A54B' : '#9DC9EE');
    emissiveCtx.fillStyle = eg;
    emissiveCtx.fillRect(l + 0.04, t + 0.04, Math.max(0.05, w - 0.08), Math.max(0.05, h - 0.08));
    // Mullion stays dark in emissive
    emissiveCtx.fillStyle = '#000000';
    emissiveCtx.fillRect(l + w / 2 - 0.055, t, 0.11, h);
  }
}

function paintFacade(
  style: FacadeStyle,
  W: number,
  H: number,
  fh: number,
  ax: CanvasRenderingContext2D,
  ex: CanvasRenderingContext2D,
  rx: CanvasRenderingContext2D
) {
  ex.fillStyle = '#000000';
  ex.fillRect(0, 0, W, H);
  rx.fillStyle = '#D4D4D4'; // Matte plaster/concrete default (~0.83 roughness)
  rx.fillRect(0, 0, W, H);

  if (style === 'dassam') {
    ax.fillStyle = '#EEF1EF';
    ax.fillRect(0, 0, W, H);
    const n = Math.max(1, Math.round(W / 9));
    const bw = W / n;
    for (let i = 0; i < n; i++) {
      ax.fillStyle = i % 2 ? '#E4E8E6' : '#F5F7F4';
      ax.fillRect(i * bw, 0, bw, H);
      for (let f = 0; f < Math.round(H / fh); f++) {
        const t = H - (f + 1) * fh + 0.7;
        drawPane(ax, ex, rx, i * bw + 0.8, t + 0.3, 1.3, 1.8, DARK_GLASS, '#fbfaf6', i * 7 + f);
        drawPane(ax, ex, rx, i * bw + bw * 0.4, t, bw * 0.22, fh - 1, BLUE_GLASS, '#fbfaf6', i * 11 + f + 1);
        drawPane(ax, ex, rx, i * bw + bw * 0.7, t, bw * 0.22, fh - 1, BLUE_GLASS, '#fbfaf6', i * 13 + f + 2);
      }
    }
  } else if (style === 'cream') {
    ax.fillStyle = '#ECE0CE';
    ax.fillRect(0, 0, W, H);
    const n = Math.max(1, Math.round(W / 3.6));
    const bw = W / n;
    for (let f = 0; f < Math.round(H / fh); f++) {
      const t = H - (f + 1) * fh;
      ax.fillStyle = '#F7EFE1';
      ax.fillRect(0, t, W, 0.36);
      for (let i = 0; i < n; i++) {
        drawPane(ax, ex, rx, i * bw + bw * 0.28, t + 1, bw * 0.44, fh - 1.8, DARK_GLASS, '#fbfaf6', i * 5 + f);
      }
    }
  } else if (style === 'green') {
    ax.fillStyle = '#2A6F55';
    ax.fillRect(0, 0, W, H);
    rx.fillStyle = '#4A4A4A';
    rx.fillRect(0, 0, W, H);
    for (let l = 0.2; l < W; l += 1.6) {
      for (let t = 0.2; t < H; t += 1.9) {
        drawPane(ax, ex, rx, l, t, 1.2, 1.5, GREEN_GLASS, '#DCE8DF', l * 3 + t);
      }
    }
  } else if (style === 'blue') {
    ax.fillStyle = '#205B7C';
    ax.fillRect(0, 0, W, H);
    rx.fillStyle = '#444444';
    rx.fillRect(0, 0, W, H);
    for (let l = 0.2; l < W; l += 1.9) {
      for (let t = 0.2; t < H; t += 1.8) {
        drawPane(ax, ex, rx, l, t, 1.6, 1.5, BLUE_GLASS, '#B9D3DE', l * 2 + t);
      }
    }
  } else if (style === 'koel') {
    ax.fillStyle = '#EDE0C5';
    ax.fillRect(0, 0, W, H);
    ax.fillStyle = '#DDD0B2';
    for (let t = 0.9; t < H; t += 0.9) ax.fillRect(0, t, W, 0.07);
    const n = Math.max(1, Math.round(W / 4.5));
    const bw = W / n;
    for (let f = 0; f < Math.round(H / fh); f++) {
      for (let i = 0; i < n; i++) {
        const t = H - (f + 1) * fh + 1;
        ax.fillStyle = '#ffffff';
        ax.fillRect(i * bw + bw * 0.2, t - 0.5, bw * 0.6, 0.35);
        drawPane(ax, ex, rx, i * bw + bw * 0.28, t, bw * 0.44, fh - 1.7, DARK_GLASS, '#fbfaf6', i * 9 + f);
      }
    }
  } else if (style === 'doors') {
    ax.fillStyle = '#EDE0C5';
    ax.fillRect(0, 0, W, H);
    for (let l = 1; l < W - 2; l += 2.4) {
      drawPane(ax, ex, rx, l, 0.9, 2.0, H - 1.0, DARK_GLASS, '#F8F7F2', l * 4 + 3);
    }
  } else if (style === 'hostel') {
    ax.fillStyle = '#EEEBE4';
    ax.fillRect(0, 0, W, H);
    const n = Math.max(1, Math.round(W / 4));
    const bw = W / n;
    for (let f = 0; f < Math.round(H / fh); f++) {
      const t = H - (f + 1) * fh;
      ax.fillStyle = '#D9D3C7';
      ax.fillRect(0, t, W, 0.3);
      for (let i = 0; i < n; i++) {
        drawPane(ax, ex, rx, i * bw + bw * 0.25, t + 0.9, bw * 0.5, fh - 1.7, DARK_GLASS, '#fbfaf6', i * 17 + f);
      }
    }
  } else if (style === 'amanat') {
    ax.fillStyle = '#F2F5F4';
    ax.fillRect(0, 0, W, H);
    const n = Math.max(1, Math.round(W / 4.8));
    const bw = W / n;
    for (let f = 0; f < Math.round(H / fh); f++) {
      const t = H - (f + 1) * fh;
      ax.fillStyle = '#D5E5E4';
      ax.fillRect(0, t, W, 0.42);
      for (let i = 0; i < n; i++) {
        drawPane(ax, ex, rx, i * bw + bw * 0.2, t + 0.85, bw * 0.6, fh - 1.55, TEAL_GLASS, '#F8FAFA', i * 13 + f);
      }
    }
  }

  // Subtle ambient occlusion gradient near ground level for realistic grounding
  const ao = ax.createLinearGradient(0, Math.max(0, H - 5.5), 0, H);
  ao.addColorStop(0, 'rgba(42,35,28,0)');
  ao.addColorStop(1, 'rgba(42,35,28,0.22)');
  ax.fillStyle = ao;
  ax.fillRect(0, Math.max(0, H - 5.5), W, 5.5);
}

export class FacadeTextureLibrary {
  private cache = new Map<string, FacadeTextureBundle>();
  private anisotropy: number;
  private pxPerMeter: number;

  constructor(anisotropy: number, isSoftwareGl: boolean) {
    this.anisotropy = anisotropy;
    this.pxPerMeter = isSoftwareGl ? 8 : 11;
  }

  get(style: FacadeStyle, w: number, h: number, fh: number): FacadeTextureBundle {
    const key = `${style}_${Math.round(w)}_${Math.round(h)}_${fh}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const cw = Math.min(1024, Math.max(64, Math.round(w * this.pxPerMeter)));
    const ch = Math.min(512, Math.max(64, Math.round(h * this.pxPerMeter)));

    const ac = document.createElement('canvas');
    ac.width = cw;
    ac.height = ch;
    const ec = document.createElement('canvas');
    ec.width = cw;
    ec.height = ch;
    const rc = document.createElement('canvas');
    rc.width = cw;
    rc.height = ch;

    const ax = ac.getContext('2d')!;
    const ex = ec.getContext('2d')!;
    const rx = rc.getContext('2d')!;

    ax.scale(cw / w, ch / h);
    ex.scale(cw / w, ch / h);
    rx.scale(cw / w, ch / h);

    paintFacade(style, w, h, fh, ax, ex, rx);

    const albedo = new THREE.CanvasTexture(ac);
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.anisotropy = this.anisotropy;

    const emissive = new THREE.CanvasTexture(ec);
    emissive.colorSpace = THREE.SRGBColorSpace;
    emissive.anisotropy = this.anisotropy;

    const roughness = new THREE.CanvasTexture(rc);
    roughness.colorSpace = THREE.NoColorSpace;
    roughness.anisotropy = this.anisotropy;

    const bundle = { albedo, emissive, roughness };
    this.cache.set(key, bundle);
    return bundle;
  }

  dispose() {
    for (const bundle of this.cache.values()) {
      bundle.albedo.dispose();
      bundle.emissive.dispose();
      bundle.roughness.dispose();
    }
    this.cache.clear();
  }
}

export function createSignTexture(
  text: string,
  w: number,
  h: number,
  color: string,
  anisotropy: number,
  bg?: string
): THREE.CanvasTexture {
  return makeCanvasTexture(1024, Math.max(96, Math.round((1024 * h) / w)), anisotropy, true, (c, cw, ch) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, cw, ch);
    }
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${Math.round(ch * 0.72)}px "Plus Jakarta Sans", Arial, sans-serif`;
    c.fillText(text, cw / 2, ch * 0.53, cw * 0.94);
  });
}

export function createRadialGlowTexture(colorHex: string, anisotropy: number): THREE.CanvasTexture {
  return makeCanvasTexture(128, 128, anisotropy, true, (c, cw, ch) => {
    const g = c.createRadialGradient(cw / 2, ch / 2, 2, cw / 2, ch / 2, cw / 2);
    g.addColorStop(0, colorHex);
    g.addColorStop(0.45, colorHex + '88');
    g.addColorStop(1, colorHex + '00');
    c.fillStyle = g;
    c.fillRect(0, 0, cw, ch);
  });
}

export function createCampusGroundTexture(
  season: Season,
  anisotropy: number,
  isSoftwareGl: boolean
): THREE.CanvasTexture {
  const X0 = -180;
  const Y0 = -120;
  const GW = 1680;
  const GH = 1040;
  const K = isSoftwareGl ? 1.2 : 2.1;

  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const palettes: Record<
    Season,
    {
      surround: string;
      fields: string[];
      campusFill: string;
      speckle: string[];
      oval: string;
      roadEdge: string;
      roadFill: string;
      pond: string;
      boundary: string;
    }
  > = {
    spring: {
      surround: '#9DA074',
      fields: ['#B0A87B', '#929E6B', '#B8AA84', '#869761', '#A89B72'],
      campusFill: '#B6B083',
      speckle: ['rgba(115,155,70,0.24)', 'rgba(195,148,155,0.16)', 'rgba(85,125,60,0.2)'],
      oval: '#79A847',
      roadEdge: '#E8E2D4',
      roadFill: '#BFB9AC',
      pond: '#2B535D',
      boundary: '#E6B944',
    },
    summer: {
      surround: '#A49B72',
      fields: ['#B6A67B', '#999969', '#C0AA84', '#8D935E', '#AD956E'],
      campusFill: '#BCB084',
      speckle: ['rgba(122,144,68,0.22)', 'rgba(186,144,100,0.2)', 'rgba(92,118,58,0.18)'],
      oval: '#7FA64A',
      roadEdge: '#E8E1D2',
      roadFill: '#BDB7AA',
      pond: '#284B54',
      boundary: '#E8B93E',
    },
    monsoon: {
      surround: '#79855D',
      fields: ['#838C64', '#6E8357', '#898B6A', '#62794E', '#7B8461'],
      campusFill: '#8B966B',
      speckle: ['rgba(68,118,56,0.28)', 'rgba(92,115,72,0.22)', 'rgba(54,96,52,0.24)'],
      oval: '#588D40',
      roadEdge: '#BDC0B9',
      roadFill: '#787E82',
      pond: '#1E3C47',
      boundary: '#C9A43E',
    },
    winter: {
      surround: '#9E9B7D',
      fields: ['#B1A98A', '#969878', '#B9AE92', '#8B906E', '#A79B80'],
      campusFill: '#B5AE8F',
      speckle: ['rgba(155,142,88,0.22)', 'rgba(175,150,115,0.2)', 'rgba(110,122,78,0.18)'],
      oval: '#819858',
      roadEdge: '#E5E0D6',
      roadFill: '#C2BCB1',
      pond: '#33525E',
      boundary: '#D9B14A',
    },
  };

  const pal = palettes[season];
  const tracePath = (ctx: CanvasRenderingContext2D, pts: [number, number][], close = false) => {
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    if (close) ctx.closePath();
  };

  return makeCanvasTexture(GW * K, GH * K, anisotropy, true, (x) => {
    x.scale(K, K);
    x.translate(-X0, -Y0);
    x.fillStyle = pal.surround;
    x.fillRect(X0, Y0, GW, GH);

    // Surrounding agricultural fields of Angara, Ranchi
    for (let a = X0; a < X0 + GW; a += 46) {
      for (let b = Y0; b < Y0 + GH; b += 36) {
        x.fillStyle = pal.fields[(rnd() * 5) | 0];
        x.beginPath();
        x.moveTo(a + rnd() * 8, b + rnd() * 6);
        x.lineTo(a + 46, b + rnd() * 8);
        x.lineTo(a + 44 + rnd() * 6, b + 36);
        x.lineTo(a + rnd() * 8, b + 34);
        x.fill();
      }
    }

    // Campus perimeter fill + organic turf variation
    tracePath(x, CAMPUS_BOUND, true);
    x.fillStyle = pal.campusFill;
    x.fill();
    x.save();
    x.clip();
    for (let i = 0; i < 2400; i++) {
      x.fillStyle = pal.speckle[i % 3];
      x.beginPath();
      x.arc(X0 + rnd() * GW, Y0 + rnd() * GH, 2 + rnd() * 9, 0, Math.PI * 2);
      x.fill();
    }
    x.restore();

    // East warm sandstone plaza clearing
    x.fillStyle = season === 'monsoon' ? '#9B9279' : '#C7A984';
    x.beginPath();
    x.ellipse(1040, 485, 70, 46, 0.2, 0, Math.PI * 2);
    x.fill();

    // Campus perimeter wall trace
    tracePath(x, CAMPUS_BOUND, true);
    x.strokeStyle = pal.boundary;
    x.lineWidth = 3;
    x.stroke();

    // Manicured garden beside Amanat
    x.fillStyle = season === 'monsoon' ? '#3E6A3A' : '#5E7F4B';
    x.fillRect(826, 468, 46, 50);

    // Campus Pond basin
    tracePath(x, CAMPUS_POND, true);
    x.fillStyle = pal.pond;
    x.fill();
    x.strokeStyle = '#8C8A6C';
    x.lineWidth = 6;
    x.stroke();

    // Championship Cricket Oval with mowed stripes & turf pitch
    x.beginPath();
    x.arc(734, 575, 93, 0, Math.PI * 2);
    x.fillStyle = pal.oval;
    x.fill();
    x.save();
    x.clip();
    x.fillStyle = 'rgba(255,255,255,0.08)';
    for (let a = 640; a < 830; a += 20) x.fillRect(a, 480, 10, 190);
    x.restore();
    x.strokeStyle = '#F0EBD9';
    x.lineWidth = 2.2;
    x.stroke();
    // 30-yard inner circle
    x.beginPath();
    x.arc(734, 575, 44, 0, Math.PI * 2);
    x.strokeStyle = 'rgba(240,235,217,0.55)';
    x.lineWidth = 1.2;
    x.setLineDash([4, 4]);
    x.stroke();
    x.setLineDash([]);
    // Pitch strip
    x.fillStyle = '#C9AE7C';
    x.fillRect(728, 552, 12, 46);

    // Parking pads
    x.fillStyle = season === 'monsoon' ? '#6D7175' : '#8F8B84';
    x.fillRect(458, 374, 46, 48);
    x.fillStyle = season === 'monsoon' ? '#7D7F7B' : '#A9A397';
    x.beginPath();
    x.ellipse(196, 414, 38, 24, -0.3, 0, Math.PI * 2);
    x.fill();

    // Campus paved road network
    x.lineCap = 'round';
    x.lineJoin = 'round';
    CAMPUS_ROADS.forEach(([w, pts]) => {
      tracePath(x, pts);
      x.strokeStyle = pal.roadEdge;
      x.lineWidth = w + 4;
      x.stroke();
      x.strokeStyle = pal.roadFill;
      x.lineWidth = w;
      x.stroke();
      // Subtle center dashed walkway/lane marker on wide boulevard
      if (w >= 7) {
        x.strokeStyle = 'rgba(255,255,255,0.35)';
        x.lineWidth = 0.8;
        x.setLineDash([5, 6]);
        x.stroke();
        x.setLineDash([]);
      }
    });

    // Ranchi–Purulia National Highway
    tracePath(x, HIGHWAY_PATH);
    x.strokeStyle = season === 'monsoon' ? '#3B3F46' : '#52555B';
    x.lineWidth = 17;
    x.stroke();
    x.strokeStyle = '#F2EFE4';
    x.lineWidth = 1.1;
    x.setLineDash([8, 8]);
    x.stroke();
    x.setLineDash([]);

    // Seamless edge vignette blending ground canvas into the infinite surrounding plane
    const fadeTop = x.createLinearGradient(0, Y0, 0, Y0 + 130);
    fadeTop.addColorStop(0, pal.surround);
    fadeTop.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fadeTop;
    x.fillRect(X0, Y0, GW, 130);

    const fadeBottom = x.createLinearGradient(0, Y0 + GH - 130, 0, Y0 + GH);
    fadeBottom.addColorStop(0, 'rgba(0,0,0,0)');
    fadeBottom.addColorStop(1, pal.surround);
    x.fillStyle = fadeBottom;
    x.fillRect(X0, Y0 + GH - 130, GW, 130);

    const fadeLeft = x.createLinearGradient(X0, 0, X0 + 140, 0);
    fadeLeft.addColorStop(0, pal.surround);
    fadeLeft.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fadeLeft;
    x.fillRect(X0, Y0, 140, GH);

    const fadeRight = x.createLinearGradient(X0 + GW - 140, 0, X0 + GW, 0);
    fadeRight.addColorStop(0, 'rgba(0,0,0,0)');
    fadeRight.addColorStop(1, pal.surround);
    x.fillStyle = fadeRight;
    x.fillRect(X0 + GW - 140, Y0, 140, GH);
  });
}

const SURROUND_HEX: Record<Season, number> = {
  spring: 0x9da074,
  summer: 0xa49b72,
  monsoon: 0x79855d,
  winter: 0x9e9b7d,
};

export function getGroundSurroundColor(season: Season): number {
  return SURROUND_HEX[season] ?? SEASON_CONFIGS[season].groundTint;
}
