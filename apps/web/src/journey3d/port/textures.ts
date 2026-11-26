import * as THREE from 'three';

/** Deterministic RNG (mulberry32) so a seed always gives the same stowage plan. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return { c, ctx };
}

function tex(c: HTMLCanvasElement, repeat: [number, number], color = false) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const cache = new Map<string, THREE.Texture>();
const memo = (key: string, make: () => THREE.Texture) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const t = make();
  cache.set(key, t);
  return t;
};

/**
 * Corrugated steel: trapezoidal ribs as a bump map, plus a roughness map with streaks of
 * wear. Applied to unit-UV boxes, so one repeat = one whole face.
 */
export function createCorrugatedTextures() {
  const bumpMap = memo('corr-bump', () => {
    const { c, ctx } = canvas(512, 64);
    for (let x = 0; x < 512; x++) {
      const p = (x % 24) / 24; // one rib = 24 px
      const v = p < 0.2 ? p / 0.2 : p < 0.5 ? 1 : p < 0.7 ? 1 - (p - 0.5) / 0.2 : 0;
      const g = Math.round(60 + v * 170);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, 0, 1, 64);
    }
    return tex(c, [1, 1]);
  });
  const roughnessMap = memo('corr-rough', () => {
    const { c, ctx } = canvas(256, 256);
    ctx.fillStyle = '#9a9a9a';
    ctx.fillRect(0, 0, 256, 256);
    const r = rng(7);
    for (let i = 0; i < 260; i++) {
      const g = Math.round(120 + r() * 120);
      ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
      ctx.fillRect(r() * 256, r() * 256, 1 + r() * 3, 8 + r() * 40);
    }
    return tex(c, [1, 1]);
  });
  return { bumpMap, roughnessMap };
}

/** Hardwood container floor planks. */
export function createWoodFloorTexture() {
  return memo('wood', () => {
    const { c, ctx } = canvas(256, 512);
    const r = rng(3);
    for (let i = 0; i < 8; i++) {
      const g = 90 + r() * 40;
      ctx.fillStyle = `rgb(${g + 40},${g + 10},${g - 30})`;
      ctx.fillRect(i * 32, 0, 31, 512);
      ctx.fillStyle = 'rgba(30,15,5,0.5)';
      ctx.fillRect(i * 32 + 31, 0, 1, 512);
      for (let k = 0; k < 6; k++) ctx.fillRect(i * 32, r() * 512, 31, 1);
    }
    return tex(c, [1, 2], true);
  });
}

/** Red/white diagonal safety chevrons (boom heads, outrigger beams, bumpers). */
export function createChevronTexture(a = '#d62828', b = '#f8fafc') {
  return memo(`chev-${a}-${b}`, () => {
    const { c, ctx } = canvas(128, 128);
    ctx.fillStyle = b;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = a;
    for (let i = -128; i < 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 32, 0);
      ctx.lineTo(i + 160, 128);
      ctx.lineTo(i + 128, 128);
      ctx.closePath();
      ctx.fill();
    }
    return tex(c, [4, 1], true);
  });
}

/** Weathered concrete apron with slab joints. */
export function createConcreteTexture(repeat: number) {
  return memo(`concrete-${repeat}`, () => {
    const { c, ctx } = canvas(512, 512);
    ctx.fillStyle = '#9aa1a9';
    ctx.fillRect(0, 0, 512, 512);
    const r = rng(11);
    for (let i = 0; i < 4000; i++) {
      const g = Math.round(130 + r() * 60);
      ctx.fillStyle = `rgba(${g},${g},${g + 4},0.25)`;
      ctx.fillRect(r() * 512, r() * 512, 2, 2);
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = `rgba(40,40,40,${0.02 + r() * 0.035})`;
      ctx.beginPath();
      ctx.ellipse(r() * 512, r() * 512, 10 + r() * 50, 6 + r() * 30, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(55,58,62,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    return tex(c, [repeat, repeat], true);
  });
}

/* ── ISO 6346 ── */
const LETTER: Record<string, number> = {};
{
  let v = 10;
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (v % 11 === 0) v++; // 11, 22, 33 are skipped by the standard
    LETTER[ch] = v++;
  }
}
/** Check digit for a 10-character owner code + category + serial, per ISO 6346. */
export function isoCheckDigit(code10: string) {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = code10[i] ?? '0';
    const v = /\d/.test(ch) ? Number(ch) : (LETTER[ch] ?? 0);
    sum += v * 2 ** i;
  }
  return (sum % 11) % 10;
}

/** ISO 40 ft container (m). */
export const C40 = { l: 12.192, w: 2.438, h: 2.591 };
