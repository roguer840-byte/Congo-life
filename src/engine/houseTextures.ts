import * as THREE from 'three';
import type { FloorMaterialId, RoofStyleId, WallMaterialId } from '../shared/types';

const pbrTexCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  key: string,
  aniso = 4,
  rx = 1,
  ry = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, aniso));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  pbrTexCache.set(key, tex);
  return tex;
}

function shadeHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : 'd6d3d1', 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `rgb(${r},${g},${b})`;
}

export function getWallSurfaceTexture(
  material: WallMaterialId,
  colorHex: string,
  aniso = 4,
): THREE.CanvasTexture {
  const key = `wall:${material}:${colorHex}`;
  const hit = pbrTexCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);

  if (material === 'bricks') {
    const bw = 64;
    const bh = 32;
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const bx = col * bw + off;
        const by = row * bh;
        const d = ((row * 19 + col * 37) % 24) - 12;
        ctx.fillStyle = shadeHex(colorHex, d);
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(bx + 2, by + 2, bw - 4, 3);
      }
    }
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 3;
    for (let y = 0; y <= 256; y += bh) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    return finalizeTex(c, key, aniso, 2, 1.5);
  }

  if (material === 'wood_panel') {
    for (let x = 0; x < 256; x += 32) {
      const d = ((x * 13) % 18) - 9;
      ctx.fillStyle = shadeHex(colorHex, d);
      ctx.fillRect(x + 1, 0, 30, 256);
      ctx.strokeStyle = 'rgba(40,20,10,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    return finalizeTex(c, key, aniso, 2, 1);
  }

  if (material === 'marble') {
    ctx.strokeStyle = 'rgba(148,163,184,0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (i * 29) % 256);
      ctx.bezierCurveTo(80, ((i * 53) % 256), 170, ((i * 89) % 256), 256, ((i * 41) % 256));
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(100,116,139,0.28)';
    ctx.strokeRect(2, 2, 252, 252);
    return finalizeTex(c, key, aniso, 2, 1.5);
  }

  // Concrete or Stucco with subtle trowel texture & architectural horizontal reveal lines
  for (let i = 0; i < 650; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    const d = (i % 2 === 0 ? 1 : -1) * (material === 'concrete' ? 10 : 6);
    ctx.fillStyle = shadeHex(colorHex, d);
    ctx.fillRect(px, py, 3, 3);
  }
  if (material === 'concrete') {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 64; y < 256; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  return finalizeTex(c, key, aniso, 2.5, 1.5);
}

export function getFloorSurfaceTexture(
  material: FloorMaterialId,
  colorHex: string,
  aniso = 4,
): THREE.CanvasTexture {
  const key = `floor_mat:${material}:${colorHex}`;
  const hit = pbrTexCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 512, 512);

  if (material === 'wooden_floors') {
    const plankH = 64;
    const plankW = 256;
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 128;
      for (let col = -1; col < 3; col++) {
        const x = col * plankW + off;
        const y = r * plankH;
        const d = ((r * 17 + col * 29) % 20) - 10;
        ctx.fillStyle = shadeHex(colorHex, d);
        ctx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);
        ctx.strokeStyle = 'rgba(45, 22, 8, 0.22)';
        ctx.lineWidth = 1.2;
        for (let g = 0; g < 5; g++) {
          ctx.beginPath();
          ctx.moveTo(x + 2, y + 10 + g * 11);
          ctx.lineTo(x + plankW - 2, y + 12 + g * 11);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(28, 15, 6, 0.38)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, plankW, plankH);
      }
    }
    return finalizeTex(c, key, aniso, 3.5, 3.5);
  }

  if (material === 'polished_concrete') {
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = shadeHex(colorHex, (i % 2 === 0 ? 7 : -7));
      ctx.fillRect((i * 97) % 512, (i * 53) % 512, 4, 4);
    }
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeRect(256, 256, 256, 256);
    return finalizeTex(c, key, aniso, 3, 3);
  }

  // Tiles, Marble Tiles, Terracotta Tiles
  const tile = material === 'terracotta_tiles' ? 85 : 128;
  const cols = Math.ceil(512 / tile);
  for (let gy = 0; gy < cols; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const d = ((gx * 11 + gy * 17) % 14) - 7;
      ctx.fillStyle = shadeHex(colorHex, d);
      ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
      if (material === 'marble_tiles') {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx * tile + 10, gy * tile + 20);
        ctx.bezierCurveTo(
          gx * tile + 50,
          gy * tile + 45,
          gx * tile + 90,
          gy * tile + 75,
          gx * tile + 115,
          gy * tile + 108,
        );
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = material === 'terracotta_tiles' ? 'rgba(120, 53, 15, 0.45)' : 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= 512; i += tile) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  return finalizeTex(c, key, aniso, 4, 4);
}

export function getRoofSurfaceTexture(
  roofStyle: RoofStyleId,
  colorHex: string,
  aniso = 4,
): THREE.CanvasTexture {
  const key = `roof_mat:${roofStyle}:${colorHex}`;
  const hit = pbrTexCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);

  if (roofStyle === 'gable_metal') {
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = shadeHex(colorHex, 14);
      ctx.fillRect(x, 0, 6, 256);
      ctx.fillStyle = shadeHex(colorHex, -16);
      ctx.fillRect(x + 8, 0, 6, 256);
    }
  } else if (roofStyle === 'hip_tile') {
    for (let y = 0; y < 256; y += 24) {
      for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = shadeHex(colorHex, ((x + y) % 16) - 8);
        ctx.fillRect(x + 1, y + 1, 30, 22);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y + 21, 32, 3);
      }
    }
  } else {
    // Modern flat / villa terrace gravel-slab grid
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        ctx.fillStyle = shadeHex(colorHex, ((x + y) % 12) - 6);
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
  }
  return finalizeTex(c, key, aniso, 3, 3);
}

export function getCompoundLawnTexture(aniso = 4): THREE.CanvasTexture {
  const key = 'compound_lawn';
  const hit = pbrTexCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3f7d32';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#4d923c' : i % 3 === 1 ? '#366f2a' : '#58a346';
    ctx.fillRect((i * 59) % 256, (i * 113) % 256, 3, 5);
  }
  return finalizeTex(c, key, aniso, 5, 5);
}

export function getPaverPathTexture(colorHex = '#cbd5e1', aniso = 4): THREE.CanvasTexture {
  const key = `paver:${colorHex}`;
  const hit = pbrTexCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const off = ((y / 32) % 2) * 24;
    for (let x = -32; x < 256; x += 48) {
      ctx.fillStyle = shadeHex(colorHex, ((x + y) % 18) - 9);
      ctx.fillRect(x + off + 2, y + 2, 44, 28);
    }
  }
  return finalizeTex(c, key, aniso, 2, 4);
}
