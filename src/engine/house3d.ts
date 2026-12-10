import * as THREE from 'three';
import { FURNITURE_STYLE_META, createDefaultHouseDesign } from '../shared/gameData';
import type {
  CityDefinition,
  CustomHouseDesign,
  DesignCameraView,
  HousingState,
} from '../shared/types';
import { createFacadeTexture, createRoofTexture } from './models3d';
import {
  createDesignGhostMesh,
  createFurnitureMesh,
  createGardenElementMesh,
  createOpeningMesh,
} from './houseFurniture3d';
import {
  getCompoundLawnTexture,
  getFloorSurfaceTexture,
  getPaverPathTexture,
  getRoofSurfaceTexture,
  getWallSurfaceTexture,
} from './houseTextures';

export interface InteriorInteractable {
  id: string;
  type:
    | 'bed'
    | 'exit'
    | 'customize'
    | 'sit'
    | 'cook'
    | 'bathroom'
    | 'toggle_door'
    | 'toggle_gate'
    | 'toggle_lamp'
    | 'watch_tv';
  emoji: string;
  labelKey: string;
  x: number;
  z: number;
  targetId?: string;
  itemId?: string;
  rotY?: number;
  sleepX?: number;
  sleepY?: number;
  sleepZ?: number;
}

export interface InteriorSceneResult {
  group: THREE.Group;
  interactables: InteriorInteractable[];
  halfWidth: number;
  halfDepth: number;
  floorPlaneY: number;
}

export interface HouseDesignRenderOptions {
  isDesigning?: boolean;
  cameraView?: DesignCameraView;
  designOverride?: CustomHouseDesign | null;
  selectedId?: string | null;
}

// ---------------------------------------------------------------------------
// Cached Procedural Canvas Textures (zero external 404s, SRGBColorSpace)
// ---------------------------------------------------------------------------
const texCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  key: string,
  aniso = 4,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, aniso));
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  texCache.set(key, tex);
  return tex;
}

function getFloorTexture(theme: HousingState['interiorTheme'], aniso = 4): THREE.CanvasTexture {
  const key = `floor:${theme}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 512);

  if (theme === 'modern_kinshasa') {
    // Sleek polished porcelain marble tiles with subtle mineral veining & grout
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 512, 512);
    const tile = 128;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const shade = 232 + ((gx * 7 + gy * 13) % 12) - 6;
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
        ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);

        // Soft marble veins inside each tile
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const ox = gx * tile;
        const oy = gy * tile;
        ctx.moveTo(ox + 12, oy + ((gx + gy) % 2 ? 22 : 95));
        ctx.bezierCurveTo(
          ox + 48,
          oy + 45,
          ox + 85,
          oy + 70,
          ox + 118,
          oy + ((gx + gy) % 2 ? 105 : 30),
        );
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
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
    return finalizeTexture(c, key, aniso, 4, 4);
  }

  // Warm Terracotta (honey teak planks) or Royal Emerald (rich walnut herringbone)
  const isRoyal = theme === 'royal_emerald';
  const baseR = isRoyal ? 132 : 196;
  const baseG = isRoyal ? 88 : 144;
  const baseB = isRoyal ? 54 : 94;
  ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  const plankW = 256;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const px = col * plankW + offset;
      const py = row * plankH;
      const delta = ((row * 17 + col * 31) & 15) - 8;
      ctx.fillStyle = `rgb(${baseR + delta}, ${baseG + Math.round(delta * 0.7)}, ${baseB + Math.round(delta * 0.5)})`;
      ctx.fillRect(px + 1, py + 1, plankW - 2, plankH - 2);

      // Wood grain streaks
      ctx.strokeStyle = isRoyal ? 'rgba(65, 36, 18, 0.22)' : 'rgba(110, 68, 32, 0.2)';
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 6; g++) {
        const gy = py + 8 + g * 9;
        ctx.beginPath();
        ctx.moveTo(px + 2, gy);
        ctx.bezierCurveTo(px + 80, gy + ((g % 2) * 3 - 1.5), px + 170, gy - 1.5, px + plankW - 2, gy + 1);
        ctx.stroke();
      }
      // Joint line
      ctx.strokeStyle = 'rgba(45, 25, 10, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, plankW, plankH);
    }
  }
  return finalizeTexture(c, key, aniso, 3.5, 3.5);
}

function getRugTexture(theme: HousingState['interiorTheme'], aniso = 4): THREE.CanvasTexture {
  const key = `rug:${theme}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 384);
  const palette =
    theme === 'modern_kinshasa'
      ? { bg: '#0f2942', border: '#38bdf8', accent: '#f8fafc', gold: '#f59e0b' }
      : theme === 'royal_emerald'
        ? { bg: '#064e3b', border: '#d97706', accent: '#fef3c7', gold: '#10b981' }
        : { bg: '#7c2d12', border: '#f59e0b', accent: '#fef3c7', gold: '#ea580c' };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, 512, 384);

  // Outer Kuba-style woven geometric border
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 476, 348);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 34, 444, 316);

  // Kuba diamond triangles along border
  ctx.fillStyle = palette.accent;
  for (let x = 52; x < 460; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 42);
    ctx.lineTo(x + 12, 58);
    ctx.lineTo(x + 24, 42);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, 342);
    ctx.lineTo(x + 12, 326);
    ctx.lineTo(x + 24, 342);
    ctx.closePath();
    ctx.fill();
  }

  // Center diamond medallion
  ctx.fillStyle = palette.gold;
  ctx.beginPath();
  ctx.moveTo(256, 86);
  ctx.lineTo(396, 192);
  ctx.lineTo(256, 298);
  ctx.lineTo(116, 192);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.bg;
  ctx.beginPath();
  ctx.moveTo(256, 118);
  ctx.lineTo(352, 192);
  ctx.lineTo(256, 266);
  ctx.lineTo(160, 192);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(256, 148);
  ctx.lineTo(310, 192);
  ctx.lineTo(256, 236);
  ctx.lineTo(202, 192);
  ctx.closePath();
  ctx.fill();

  // Fine textile weave overlay
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 384; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 4) {
    ctx.fillRect(x, 0, 1, 384);
  }

  return finalizeTexture(c, key, aniso);
}

function getBathroomTileTexture(aniso = 4): THREE.CanvasTexture {
  const key = 'bath:mosaic';
  const cached = texCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = alt ? '#f8fafc' : '#bae6fd';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  return finalizeTexture(c, key, aniso, 2, 2);
}

function getKitchenBacksplashTexture(aniso = 4): THREE.CanvasTexture {
  const key = 'kitchen:backsplash';
  const cached = texCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 128);
  const w = 32;
  const h = 16;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (w / 2);
    for (let col = -1; col < 9; col++) {
      const shade = 242 + ((row * 5 + col * 7) % 10) - 5;
      ctx.fillStyle = row % 3 === 0 ? '#bae6fd' : `rgb(${shade},${shade + 2},${shade + 4})`;
      ctx.fillRect(col * w + offset + 1, row * h + 1, w - 2, h - 2);
    }
  }
  return finalizeTexture(c, key, aniso, 2.5, 1);
}

function getPaintingTexture(variant: 'congo_river' | 'kuba_art' | 'kinshasa_sunset', aniso = 4): THREE.CanvasTexture {
  const key = `art:${variant}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(384, 256);

  if (variant === 'kuba_art') {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 384, 256);
    const colors = ['#b45309', '#065f46', '#9a3412', '#1e293b', '#d97706'];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        ctx.fillStyle = colors[(row * 3 + col) % colors.length];
        const x = col * 64;
        const y = row * 64;
        ctx.beginPath();
        if ((row + col) % 2 === 0) {
          ctx.moveTo(x + 8, y + 8);
          ctx.lineTo(x + 56, y + 32);
          ctx.lineTo(x + 8, y + 56);
        } else {
          ctx.arc(x + 32, y + 32, 22, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
    return finalizeTexture(c, key, aniso);
  }

  if (variant === 'kinshasa_sunset') {
    const grad = ctx.createLinearGradient(0, 0, 0, 175);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.55, '#db2777');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 384, 256);

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(285, 108, 34, 0, Math.PI * 2);
    ctx.fill();

    // Skyline silhouettes
    ctx.fillStyle = '#0f172a';
    const bldgs = [
      [18, 95, 36, 85],
      [60, 72, 42, 108],
      [110, 105, 34, 75],
      [154, 58, 48, 122],
      [212, 88, 38, 92],
      [260, 110, 32, 70],
      [304, 82, 46, 98],
    ];
    for (const [bx, by, bw, bh] of bldgs) {
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#fbbf24';
      for (let wy = by + 8; wy < 168; wy += 12) {
        for (let wx = bx + 6; wx < bx + bw - 8; wx += 10) {
          if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 4, 6);
        }
      }
      ctx.fillStyle = '#0f172a';
    }
    // River foreground
    const rGrad = ctx.createLinearGradient(0, 175, 0, 256);
    rGrad.addColorStop(0, '#0c4a6e');
    rGrad.addColorStop(1, '#020617');
    ctx.fillStyle = rGrad;
    ctx.fillRect(0, 175, 384, 81);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
    for (let y = 185; y < 245; y += 10) {
      ctx.fillRect(245 + (y % 7), y, 78 - (y - 180) * 0.5, 4);
    }
    return finalizeTexture(c, key, aniso);
  }

  // Default: Congo River Sunset & Pirogue
  const sky = ctx.createLinearGradient(0, 0, 0, 160);
  sky.addColorStop(0, '#7c2d12');
  sky.addColorStop(0.5, '#ea580c');
  sky.addColorStop(1, '#fbbf24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 384, 165);

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(192, 118, 38, 0, Math.PI * 2);
  ctx.fill();

  const river = ctx.createLinearGradient(0, 160, 0, 256);
  river.addColorStop(0, '#b45309');
  river.addColorStop(0.45, '#155e75');
  river.addColorStop(1, '#0f172a');
  ctx.fillStyle = river;
  ctx.fillRect(0, 160, 384, 96);

  // Reflections
  ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
  for (let y = 166; y < 245; y += 9) {
    ctx.fillRect(156, y, 72 - (y - 166) * 0.3, 4);
  }

  // Pirogue silhouette
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.moveTo(75, 192);
  ctx.quadraticCurveTo(135, 208, 200, 190);
  ctx.lineTo(185, 198);
  ctx.lineTo(88, 198);
  ctx.closePath();
  ctx.fill();

  // Palm silhouettes on shore
  for (const px of [24, 344]) {
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(px, 95, 7, 72);
    for (let a = 0; a < 5; a++) {
      const ang = -Math.PI + (a / 4) * Math.PI;
      ctx.beginPath();
      ctx.ellipse(px + Math.cos(ang) * 20, 95 + Math.sin(ang) * 12, 22, 5, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeTexture(c, key, aniso);
}

function getTvScreenTexture(aniso = 4): THREE.CanvasTexture {
  const key = 'tv:screen';
  const cached = texCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(512, 288);
  const bg = ctx.createLinearGradient(0, 0, 512, 288);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.45, '#0369a1');
  bg.addColorStop(1, '#0d9488');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 288);

  // Scenic Virunga mountains + glowing sunset horizon
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(360, 118, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, 220);
  ctx.lineTo(110, 130);
  ctx.lineTo(220, 190);
  ctx.lineTo(340, 110);
  ctx.lineTo(440, 175);
  ctx.lineTo(512, 138);
  ctx.lineTo(512, 288);
  ctx.lineTo(0, 288);
  ctx.closePath();
  ctx.fill();

  // Smart TV HUD bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(0, 232, 512, 56);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(18, 246, 8, 28);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('RTNC 4K · CONGO NATURE & KINSHASA LIVE', 36, 266);

  return finalizeTexture(c, key, aniso);
}

function getWallClockTexture(aniso = 4): THREE.CanvasTexture {
  const key = 'clock:face';
  const cached = texCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94);
    ctx.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
    ctx.stroke();
  }
  // Hour hand
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(175, 92);
  ctx.stroke();
  // Minute hand
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 44);
  ctx.stroke();
  // Center pin
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, key, aniso);
}

// ---------------------------------------------------------------------------
// Realistic Sculpted Helper Primitives (Lathe ceramics, multi-leaf plants)
// ---------------------------------------------------------------------------
function createLathePotGeometry(scale = 1): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.18 * scale, 0),
    new THREE.Vector2(0.24 * scale, 0.14 * scale),
    new THREE.Vector2(0.28 * scale, 0.34 * scale),
    new THREE.Vector2(0.25 * scale, 0.41 * scale),
    new THREE.Vector2(0.29 * scale, 0.44 * scale),
    new THREE.Vector2(0.24 * scale, 0.44 * scale),
    new THREE.Vector2(0.21 * scale, 0.36 * scale),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

function createLatheVaseGeometry(scale = 1): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.12 * scale, 0),
    new THREE.Vector2(0.18 * scale, 0.15 * scale),
    new THREE.Vector2(0.15 * scale, 0.32 * scale),
    new THREE.Vector2(0.07 * scale, 0.46 * scale),
    new THREE.Vector2(0.10 * scale, 0.54 * scale),
    new THREE.Vector2(0.08 * scale, 0.54 * scale),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

function addPottedPlant(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale = 1,
  blossomColor = '#f43f5e',
) {
  const plantGroup = new THREE.Group();
  plantGroup.position.set(x, y, z);

  const potMat = new THREE.MeshPhysicalMaterial({
    color: '#b45309',
    roughness: 0.48,
    clearcoat: 0.35,
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#3b2818', roughness: 0.96 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.58 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.62 });

  const pot = new THREE.Mesh(createLathePotGeometry(scale), potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.2 * scale, 0.05 * scale, 12), soilMat);
  soil.position.y = 0.38 * scale;
  plantGroup.add(soil);

  // 8 arched tropical broad leaves at varied pitches and yaws
  const leafGeo = new THREE.BoxGeometry(0.19 * scale, 0.025 * scale, 0.44 * scale);
  const stemGeo = new THREE.CylinderGeometry(0.018 * scale, 0.026 * scale, 0.42 * scale, 6);
  for (let i = 0; i < 8; i++) {
    const yaw = (i / 8) * Math.PI * 2 + (i % 2) * 0.22;
    const pitch = 0.42 + (i % 3) * 0.24;
    const holder = new THREE.Group();
    holder.position.set(0, 0.39 * scale, 0);
    holder.rotation.y = yaw;

    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(0, 0.18 * scale, 0.08 * scale);
    stem.rotation.x = pitch * 0.65;
    holder.add(stem);

    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat : leafLightMat);
    leaf.position.set(0, (0.36 + (i % 2) * 0.08) * scale, (0.26 + (i % 2) * 0.06) * scale);
    leaf.rotation.x = pitch;
    leaf.scale.set(1, 1, 0.95 + (i % 3) * 0.12);
    leaf.castShadow = true;
    holder.add(leaf);
    plantGroup.add(holder);
  }

  // Two tropical blooms tucked above foliage
  const bloomMat = new THREE.MeshStandardMaterial({ color: blossomColor, roughness: 0.42 });
  for (const [bx, by, bz] of [
    [0.09, 0.82, 0.07],
    [-0.08, 0.76, -0.06],
  ]) {
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.075 * scale, 8, 8), bloomMat);
    bloom.scale.set(1.1, 0.75, 1.1);
    bloom.position.set(bx * scale, by * scale, bz * scale);
    plantGroup.add(bloom);
  }

  parent.add(plantGroup);
}

function addGardenBed(parent: THREE.Group, x: number, z: number, w: number, d: number, flowerHex: string) {
  const border = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.16, 0.24, d + 0.16),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78 }),
  );
  border.position.set(x, 0.12, z);
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.25, d),
    new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.96 }),
  );
  soil.position.set(x, 0.13, z);
  parent.add(border, soil);

  const bushMat = new THREE.MeshStandardMaterial({ color: '#2e7d32', roughness: 0.8 });
  const fMat = new THREE.MeshStandardMaterial({ color: flowerHex, roughness: 0.45 });
  const count = Math.max(3, Math.floor(w / 0.85));
  for (let i = 0; i < count; i++) {
    const fx = x - w * 0.36 + (i / Math.max(1, count - 1)) * (w * 0.72);
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), bushMat);
    shrub.scale.set(1.1, 0.8, 1.0);
    shrub.position.set(fx, 0.35, z);
    parent.add(shrub);

    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), fMat);
    fl.position.set(fx + (i % 2 ? 0.08 : -0.08), 0.56, z + (i % 2 ? -0.06 : 0.06));
    parent.add(fl);
  }
}

function addFramedArtwork(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  variant: 'congo_river' | 'kuba_art' | 'kinshasa_sunset',
  frameMat: THREE.Material,
  aniso: number,
) {
  const artGroup = new THREE.Group();
  artGroup.position.set(x, y, z);
  artGroup.rotation.y = rotY;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.06), frameMat);
  const matBoard = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.07),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 }),
  );
  const canvas = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.08, h - 0.08),
    new THREE.MeshStandardMaterial({
      map: getPaintingTexture(variant, aniso),
      roughness: 0.65,
    }),
  );
  canvas.position.z = 0.038;
  artGroup.add(frame, matBoard, canvas);
  parent.add(artGroup);
}

function addWindowWithCurtains(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  trimMat: THREE.Material,
  brassMat: THREE.Material,
  curtainMat: THREE.Material,
  windowMat: THREE.Material,
) {
  const winGroup = new THREE.Group();
  winGroup.position.set(x, y, z);
  winGroup.rotation.y = rotY;

  // Outer trim frame & protruding sill
  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h + 0.22, 0.09), trimMat);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.07, 0.24), trimMat);
  sill.position.set(0, -h / 2 - 0.1, 0.08);

  // Glass pane + cross mullions
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowMat);
  pane.position.z = 0.05;
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.07), trimMat);
  mullionV.position.z = 0.06;
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.07), trimMat);
  mullionH.position.z = 0.06;

  // Brass curtain rod with finials
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w + 0.72, 10), brassMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, h / 2 + 0.18, 0.14);
  for (const fx of [-(w / 2 + 0.37), w / 2 + 0.37]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
    finial.position.set(fx, h / 2 + 0.18, 0.14);
    winGroup.add(finial);
  }

  // Pleated fabric curtain panels on left and right
  const pleatGeo = new THREE.CylinderGeometry(0.055, 0.065, h + 0.45, 8);
  for (const side of [-1, 1]) {
    for (let p = 0; p < 3; p++) {
      const pleat = new THREE.Mesh(pleatGeo, curtainMat);
      pleat.position.set(
        side * (w / 2 + 0.04 + p * 0.095),
        -0.06,
        0.13 + (p % 2) * 0.02,
      );
      pleat.castShadow = true;
      winGroup.add(pleat);
    }
  }

  winGroup.add(frameOuter, sill, pane, mullionV, mullionH, rod);
  parent.add(winGroup);
}

// ---------------------------------------------------------------------------
// Exterior Residential Compound & Park Builders
// ---------------------------------------------------------------------------
function addHouseWindowFramed(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  windowMat: THREE.Material,
  trimMat: THREE.Material,
  shutterMat: THREE.Material,
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.08), trimMat);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, 0.07, 0.18), trimMat);
  sill.position.set(0, -h / 2 - 0.08, 0.05);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowMat);
  pane.position.z = 0.05;
  const mulV = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.07), trimMat);
  mulV.position.z = 0.055;
  const mulH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.07), trimMat);
  mulH.position.z = 0.055;
  g.add(frame, sill, pane, mulV, mulH);
  for (const sx of [-1, 1]) {
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.06, 0.05), shutterMat);
    shutter.position.set(sx * (w / 2 + 0.2), 0, 0.04);
    g.add(shutter);
  }
  parent.add(g);
}

export function createResidentialHouseMesh(
  propertyId: string,
  city: CityDefinition,
  upgradeLevel: number,
  isOwnedOrRented: boolean,
  windowMat: THREE.MeshStandardMaterial,
  maxAnisotropy = 4,
  customDesign?: CustomHouseDesign | null,
): THREE.Group {
  const group = new THREE.Group();
  const lv = Math.max(1, Math.min(3, upgradeLevel || 1));

  const lotW = propertyId === 'mansion_fleuve' ? 16.5 : propertyId === 'luxury_villa_gombe' ? 15 : 13.2;
  const lotD = propertyId === 'mansion_fleuve' ? 14 : propertyId === 'luxury_villa_gombe' ? 13 : 11.8;

  // Upgraded textured compound yard ground pad + stone curb plinth
  const yardMat = new THREE.MeshStandardMaterial({
    map: propertyId === 'small_room_matonge' ? getPaverPathTexture('#c2a986', maxAnisotropy) : getCompoundLawnTexture(maxAnisotropy),
    roughness: 0.88,
  });
  const yard = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.18, lotD), yardMat);
  yard.position.y = 0.09;
  yard.receiveShadow = true;
  group.add(yard);

  // Paved walkway to front gate + stone curb edging
  const pathMat = new THREE.MeshStandardMaterial({
    map: getPaverPathTexture('#cbd5e1', maxAnisotropy),
    roughness: 0.78,
  });
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.21, lotD * 0.48), pathMat);
  walkway.position.set(0, 0.105, lotD * 0.25);
  walkway.receiveShadow = true;
  group.add(walkway);

  // Subtle architectural foundation plinth under house
  const plinthMat = new THREE.MeshStandardMaterial({
    map: getWallSurfaceTexture('concrete', '#64748b', maxAnisotropy),
    roughness: 0.85,
  });
  const housePlinth = new THREE.Mesh(new THREE.BoxGeometry(lotW * 0.76, 0.28, lotD * 0.56), plinthMat);
  housePlinth.position.set(0, 0.22, -1.5);
  housePlinth.receiveShadow = true;
  group.add(housePlinth);

  // Driveway apron for family house, villa, and mansion
  if (
    propertyId === 'family_house_ngaliema' ||
    propertyId === 'luxury_villa_gombe' ||
    propertyId === 'mansion_fleuve'
  ) {
    const driveMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 });
    const driveway = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, lotD * 0.52), driveMat);
    driveway.position.set(-lotW * 0.3, 0.1, lotD * 0.22);
    driveway.receiveShadow = true;
    group.add(driveway);

    // Timber carport pergola over driveway
    const postMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.5 });
    for (const [px, pz] of [
      [-lotW * 0.3 - 1.25, lotD * 0.04],
      [-lotW * 0.3 + 1.25, lotD * 0.04],
      [-lotW * 0.3 - 1.25, lotD * 0.38],
      [-lotW * 0.3 + 1.25, lotD * 0.38],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), postMat);
      post.position.set(px, 1.35, pz);
      post.castShadow = true;
      group.add(post);
    }
    const carRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.1, 4.2),
      new THREE.MeshStandardMaterial({
        map: createRoofTexture(maxAnisotropy, '#475569', true),
        metalness: 0.45,
        roughness: 0.42,
      }),
    );
    carRoof.position.set(-lotW * 0.3, 2.62, lotD * 0.21);
    carRoof.rotation.x = 0.06;
    carRoof.castShadow = true;
    group.add(carRoof);
  }

  // Perimeter compound wall (textured masonry + wrought-iron security bars + sliding gate)
  const wallH = propertyId === 'small_room_matonge' ? 1.35 : 1.75;
  const wallBaseHex =
    propertyId === 'luxury_villa_gombe' || propertyId === 'mansion_fleuve' ? '#e2e8f0' : '#d6c3a5';
  const compWallMat = new THREE.MeshStandardMaterial({
    map: createFacadeTexture(maxAnisotropy, wallBaseHex, 'stucco'),
    roughness: 0.82,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.38 });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(lotW, wallH, 0.28), compWallMat);
  backWall.position.set(0, wallH / 2 + 0.15, -lotD / 2 + 0.14);
  backWall.castShadow = true;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, lotD), compWallMat);
  leftWall.position.set(-lotW / 2 + 0.14, wallH / 2 + 0.15, 0);
  leftWall.castShadow = true;
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, lotD), compWallMat);
  rightWall.position.set(lotW / 2 - 0.14, wallH / 2 + 0.15, 0);
  rightWall.castShadow = true;

  // Front wall segments leaving open gate
  const segW = lotW * 0.34;
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, 0.28), compWallMat);
  frontLeft.position.set(-lotW / 2 + segW / 2, wallH / 2 + 0.15, lotD / 2 - 0.14);
  frontLeft.castShadow = true;
  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, 0.28), compWallMat);
  frontRight.position.set(lotW / 2 - segW / 2, wallH / 2 + 0.15, lotD / 2 - 0.14);
  frontRight.castShadow = true;
  group.add(backWall, leftWall, rightWall, frontLeft, frontRight);

  // Wrought-iron top fence rails on front compound walls
  for (const fx of [-lotW / 2 + segW / 2, lotW / 2 - segW / 2]) {
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(segW - 0.1, 0.06, 0.08), ironMat);
    topBar.position.set(fx, wallH + 0.52, lotD / 2 - 0.14);
    group.add(topBar);
    const barCount = 5;
    for (let b = 0; b < barCount; b++) {
      const bx = fx - (segW - 0.5) / 2 + (b / (barCount - 1)) * (segW - 0.5);
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), ironMat);
      picket.position.set(bx, wallH + 0.33, lotD / 2 - 0.14);
      group.add(picket);
    }
  }

  // Sliding half-open wrought-iron gate leaf
  const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, wallH * 0.85, 0.08), ironMat);
  gateFrame.position.set(-0.92, wallH * 0.45 + 0.15, lotD / 2 - 0.28);
  group.add(gateFrame);

  // Gate pillars
  const pillarMat = new THREE.MeshStandardMaterial({
    color: isOwnedOrRented ? '#eab308' : city.palette.buildingSecondary,
    roughness: 0.5,
  });
  for (const gx of [-1.7, 1.7]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, wallH + 0.55, 0.55), pillarMat);
    pillar.position.set(gx, (wallH + 0.55) / 2 + 0.15, lotD / 2 - 0.14);
    pillar.castShadow = true;
    group.add(pillar);
    if (lv >= 2 || isOwnedOrRented) {
      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.8 }),
      );
      lantern.position.set(gx, wallH + 0.85, lotD / 2 - 0.14);
      group.add(lantern);
    }
  }

  // Owned / Active resident nameplate mat
  if (isOwnedOrRented) {
    const welcomeMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.24, 1.1),
      new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#059669', emissiveIntensity: 0.25 }),
    );
    welcomeMat.position.set(0, 0.12, lotD / 2 - 0.8);
    group.add(welcomeMat);
  }

  const trimMat = new THREE.MeshStandardMaterial({ color: city.palette.buildingSecondary, roughness: 0.45 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.78 });
  const doorMat = new THREE.MeshPhysicalMaterial({ color: '#3b2314', roughness: 0.25, clearcoat: 0.4 });
  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 0.85,
  });

  if (propertyId === 'small_room_matonge') {
    const houseW = 7.4;
    const houseD = 5.4;
    const houseH = 3.2;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(houseW, houseH, houseD),
      new THREE.MeshStandardMaterial({
        map: createFacadeTexture(maxAnisotropy, '#e6c29f', 'brick'),
        roughness: 0.84,
      }),
    );
    wall.position.set(0, 0.18 + houseH / 2, -1.5);
    wall.castShadow = true;
    wall.receiveShadow = true;

    const roofBase = new THREE.Mesh(
      new THREE.ConeGeometry(5.8, 1.75, 4),
      new THREE.MeshStandardMaterial({
        map: createRoofTexture(maxAnisotropy, '#9a3412', true),
        roughness: 0.45,
        metalness: 0.35,
      }),
    );
    roofBase.rotation.y = Math.PI / 4;
    roofBase.scale.set(1.08, 1, 0.85);
    roofBase.position.set(0, 0.18 + houseH + 0.78, -1.5);
    roofBase.castShadow = true;

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 0.18), doorMat);
    door.position.set(0, 0.18 + 1.1, -1.5 + houseD / 2 + 0.05);
    const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), sconceGlowMat);
    sconce.position.set(0.85, 2.15, -1.5 + houseD / 2 + 0.12);

    addHouseWindowFramed(group, -2.1, 1.9, -1.5 + houseD / 2 + 0.04, 0, 1.2, 1.05, windowMat, trimMat, shutterMat);
    addHouseWindowFramed(group, 2.1, 1.9, -1.5 + houseD / 2 + 0.04, 0, 1.2, 1.05, windowMat, trimMat, shutterMat);
    addHouseWindowFramed(group, -houseW / 2 - 0.04, 1.9, -1.5, -Math.PI / 2, 1.3, 1.0, windowMat, trimMat, shutterMat);
    addHouseWindowFramed(group, houseW / 2 + 0.04, 1.9, -1.5, Math.PI / 2, 1.3, 1.0, windowMat, trimMat, shutterMat);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 0.7), woodMat);
    bench.position.set(-3.4, 0.42, 2.2);
    bench.castShadow = true;

    group.add(wall, roofBase, door, sconce, bench);
    addPottedPlant(group, 2.2, 0.18, 1.5, 1.05, '#f59e0b');
  } else if (propertyId === 'apartment_bandal') {
    const houseW = 9.4;
    const houseD = 6.4;
    const houseH = 8.4;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(houseW, houseH, houseD),
      new THREE.MeshStandardMaterial({
        map: createFacadeTexture(maxAnisotropy, '#f1e3ce', 'stucco'),
        roughness: 0.78,
      }),
    );
    body.position.set(0, 0.18 + houseH / 2, -1.2);
    body.castShadow = true;
    body.receiveShadow = true;

    const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(houseW + 0.45, 0.45, houseD + 0.45), trimMat);
    roofParapet.position.set(0, 0.18 + houseH + 0.22, -1.2);
    roofParapet.castShadow = true;

    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.4, 12),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 }),
    );
    tank.position.set(-2.8, 0.18 + houseH + 1.1, -1.5);

    for (let f = 0; f < 3; f++) {
      const fy = 1.6 + f * 2.65;
      for (const wx of [-2.7, 2.7]) {
        addHouseWindowFramed(
          group,
          wx,
          fy + 0.3,
          -1.2 + houseD / 2 + 0.04,
          0,
          1.5,
          1.2,
          windowMat,
          trimMat,
          shutterMat,
        );
      }
      addHouseWindowFramed(group, -houseW / 2 - 0.04, fy + 0.3, -1.2, -Math.PI / 2, 1.5, 1.15, windowMat, trimMat, shutterMat);
      addHouseWindowFramed(group, houseW / 2 + 0.04, fy + 0.3, -1.2, Math.PI / 2, 1.5, 1.15, windowMat, trimMat, shutterMat);

      if (f > 0) {
        const balc = new THREE.Mesh(
          new THREE.BoxGeometry(3.6, 0.2, 1.2),
          new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 }),
        );
        balc.position.set(0, fy - 0.65, -1.2 + houseD / 2 + 0.55);
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(3.6, 0.65, 0.1),
          new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6 }),
        );
        rail.position.set(0, fy - 0.25, -1.2 + houseD / 2 + 1.1);
        group.add(balc, rail);
      }
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.3, 0.2), doorMat);
    door.position.set(0, 0.18 + 1.15, -1.2 + houseD / 2 + 0.06);
    const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), sconceGlowMat);
    sconce.position.set(1.1, 2.25, -1.2 + houseD / 2 + 0.14);
    group.add(body, roofParapet, tank, door, sconce);
    addGardenBed(group, -3.5, 2.9, 3.2, 1.1, '#ec4899');
    addGardenBed(group, 3.5, 2.9, 3.2, 1.1, '#eab308');
  } else if (propertyId === 'family_house_ngaliema') {
    const houseW = 9.8;
    const houseD = 6.6;
    const houseH = 4.2;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(houseW, houseH, houseD),
      new THREE.MeshStandardMaterial({
        map: createFacadeTexture(maxAnisotropy, '#faf3e8', 'stucco'),
        roughness: 0.74,
      }),
    );
    body.position.set(0, 0.18 + houseH / 2, -1.5);
    body.castShadow = true;
    body.receiveShadow = true;

    const hipRoof = new THREE.Mesh(
      new THREE.ConeGeometry(7.35, 2.35, 4),
      new THREE.MeshStandardMaterial({
        map: createRoofTexture(maxAnisotropy, '#b45309', false),
        roughness: 0.52,
      }),
    );
    hipRoof.rotation.y = Math.PI / 4;
    hipRoof.scale.set(1.14, 1, 0.87);
    hipRoof.position.set(0, 0.18 + houseH + 1.1, -1.5);
    hipRoof.castShadow = true;

    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(houseW * 0.78, 0.35, 2.1),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 }),
    );
    porch.position.set(0, 0.35, -1.5 + houseD / 2 + 1.0);
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(houseW * 0.8, 0.24, 2.2), trimMat);
    porchRoof.position.set(0, 3.55, -1.5 + houseD / 2 + 1.0);
    for (const cx of [-3.3, -1.2, 1.2, 3.3]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.2, 3.2, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }),
      );
      col.position.set(cx, 1.95, -1.5 + houseD / 2 + 1.85);
      col.castShadow = true;
      group.add(col);
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.2), doorMat);
    door.position.set(0, 1.55, -1.5 + houseD / 2 + 0.05);
    for (const sx of [-1.05, 1.05]) {
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), sconceGlowMat);
      sc.position.set(sx, 2.35, -1.5 + houseD / 2 + 0.14);
      group.add(sc);
    }
    for (const wx of [-2.9, 2.9]) {
      addHouseWindowFramed(group, wx, 2.35, -1.5 + houseD / 2 + 0.04, 0, 1.8, 1.3, windowMat, trimMat, shutterMat);
    }
    addHouseWindowFramed(group, -houseW / 2 - 0.04, 2.35, -1.5, -Math.PI / 2, 1.8, 1.25, windowMat, trimMat, shutterMat);
    addHouseWindowFramed(group, houseW / 2 + 0.04, 2.35, -1.5, Math.PI / 2, 1.8, 1.25, windowMat, trimMat, shutterMat);

    group.add(body, hipRoof, porch, porchRoof, door);
    addGardenBed(group, 4.1, 3.5, 3.6, 1.3, '#f59e0b');
  } else {
    const isMansion = propertyId === 'mansion_fleuve';
    const houseW = isMansion ? 12.2 : 10.2;
    const houseD = isMansion ? 7.2 : 6.4;
    const houseH = isMansion ? 7.2 : 6.2;

    const mainMat = new THREE.MeshStandardMaterial({
      map: createFacadeTexture(maxAnisotropy, isMansion ? '#f8fafc' : '#e2e8f0', 'stucco'),
      roughness: 0.52,
      metalness: 0.05,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: isMansion ? '#0f172a' : '#334155',
      roughness: 0.4,
      metalness: 0.2,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(houseW, houseH, houseD), mainMat);
    body.position.set(0, 0.18 + houseH / 2, -1.8);
    body.castShadow = true;
    body.receiveShadow = true;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(houseW + 1.0, 0.35, houseD + 1.4), accentMat);
    slab.position.set(0, 0.18 + houseH + 0.15, -1.6);
    slab.castShadow = true;

    const terrace = new THREE.Mesh(new THREE.BoxGeometry(houseW * 0.65, 0.28, 2.4), mainMat);
    terrace.position.set(0, 3.4, -1.8 + houseD / 2 + 1.1);
    const glassRail = new THREE.Mesh(
      new THREE.BoxGeometry(houseW * 0.65, 0.75, 0.08),
      new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.6, roughness: 0.1 }),
    );
    glassRail.position.set(0, 3.9, -1.8 + houseD / 2 + 2.25);

    const poolFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.24, 2.8),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 }),
    );
    poolFrame.position.set(lotW * 0.24, 0.2, lotD * 0.22);
    const poolWater = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.26, 2.2),
      new THREE.MeshPhysicalMaterial({ color: '#06b6d4', roughness: 0.08, clearcoat: 1 }),
    );
    poolWater.position.set(lotW * 0.24, 0.21, lotD * 0.22);

    for (const fy of [2.0, 5.0]) {
      for (const wx of [-3.4, 0, 3.4]) {
        if (fy < 3 && wx === 0) continue;
        addHouseWindowFramed(
          group,
          wx,
          fy,
          -1.8 + houseD / 2 + 0.05,
          0,
          2.1,
          1.5,
          windowMat,
          accentMat,
          shutterMat,
        );
      }
      addHouseWindowFramed(group, -houseW / 2 - 0.05, fy, -1.8, -Math.PI / 2, 2.0, 1.4, windowMat, accentMat, shutterMat);
      addHouseWindowFramed(group, houseW / 2 + 0.05, fy, -1.8, Math.PI / 2, 2.0, 1.4, windowMat, accentMat, shutterMat);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.6, 0.2), doorMat);
    door.position.set(0, 1.48, -1.8 + houseD / 2 + 0.06);
    for (const sx of [-1.25, 1.25]) {
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), sconceGlowMat);
      sc.position.set(sx, 2.4, -1.8 + houseD / 2 + 0.16);
      group.add(sc);
    }

    group.add(body, slab, terrace, glassRail, poolFrame, poolWater, door);
    addGardenBed(group, -lotW * 0.28, lotD * 0.24, 3.6, 1.6, '#ec4899');
  }

  if (lv >= 3) {
    const solarMat = new THREE.MeshPhysicalMaterial({
      color: '#1e3a8a',
      metalness: 0.7,
      roughness: 0.2,
      clearcoat: 0.8,
    });
    for (const sx of [-1.4, 1.4]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.2), solarMat);
      panel.position.set(sx, propertyId === 'apartment_bandal' ? 9.1 : 6.7, -1.6);
      panel.rotation.x = 0.28;
      group.add(panel);
    }
    addPottedPlant(group, -3.0, 0.18, lotD / 2 - 1.2, 1.25, '#fbbf24');
    addPottedPlant(group, 3.0, 0.18, lotD / 2 - 1.2, 1.25, '#fbbf24');
  }

  // Apply player custom architectural exterior accent, porch/extensions & compound garden decorations
  if (customDesign) {
    const customWallTex = getWallSurfaceTexture(
      customDesign.exteriorWallMaterial,
      customDesign.exteriorWallColor,
      maxAnisotropy,
    );
    const customRoofTex = getRoofSurfaceTexture(
      customDesign.roofStyle,
      customDesign.roofColor,
      maxAnisotropy,
    );
    const extBadge = new THREE.Mesh(
      new THREE.BoxGeometry(lotW * 0.62, 0.42, lotD * 0.44),
      new THREE.MeshStandardMaterial({ map: customRoofTex, roughness: 0.45 }),
    );
    const topY = propertyId === 'apartment_bandal' ? 8.85 : propertyId === 'mansion_fleuve' ? 7.65 : propertyId === 'luxury_villa_gombe' ? 6.65 : 4.55;
    extBadge.position.set(0, topY, -1.5);
    group.add(extBadge);

    // Accent exterior trim strip matching player's custom facade choice
    const accentCladding = new THREE.Mesh(
      new THREE.BoxGeometry(lotW * 0.54, 1.6, 0.2),
      new THREE.MeshStandardMaterial({ map: customWallTex, roughness: 0.72 }),
    );
    accentCladding.position.set(0, 1.0, lotD * 0.08);
    group.add(accentCladding);

    for (const gItem of customDesign.garden.slice(0, 10)) {
      if (gItem.type === 'palm_tree' || gItem.type === 'fountain' || gItem.type === 'flower_bed') {
        const gMesh = createGardenElementMesh(gItem, maxAnisotropy, false);
        gMesh.scale.setScalar(0.65);
        gMesh.position.set(
          THREE.MathUtils.clamp(gItem.x * 0.65, -lotW * 0.42, lotW * 0.42),
          0.18,
          THREE.MathUtils.clamp(gItem.z * 0.42, -lotD * 0.4, lotD * 0.4),
        );
        group.add(gMesh);
      }
    }
  }

  return group;
}

export function createParkMesh(city: CityDefinition): THREE.Group {
  const group = new THREE.Group();

  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.22, 16),
    new THREE.MeshStandardMaterial({ color: '#3b7a42', roughness: 0.9 }),
  );
  lawn.position.y = 0.11;
  lawn.receiveShadow = true;
  group.add(lawn);

  const pathMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 });
  const pathNS = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 16), pathMat);
  pathNS.position.y = 0.125;
  const pathEW = new THREE.Mesh(new THREE.BoxGeometry(16, 0.24, 2.2), pathMat);
  pathEW.position.y = 0.125;
  group.add(pathNS, pathEW);

  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.7, 0.65, 20),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 }),
  );
  basin.position.y = 0.45;
  basin.castShadow = true;
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 0.58, 20),
    new THREE.MeshPhysicalMaterial({ color: city.palette.water, roughness: 0.08, clearcoat: 1 }),
  );
  water.position.y = 0.5;
  const spout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.48, 1.45, 12),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4 }),
  );
  spout.position.y = 1.1;
  const waterTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 12),
    new THREE.MeshPhysicalMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.85, clearcoat: 1 }),
  );
  waterTop.position.y = 1.9;
  group.add(basin, water, spout, waterTop);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 });
  const benchCoords: [number, number, number][] = [
    [-4.2, -4.2, Math.PI / 4],
    [4.2, -4.2, -Math.PI / 4],
    [-4.2, 4.2, (3 * Math.PI) / 4],
    [4.2, 4.2, -(3 * Math.PI) / 4],
  ];
  for (const [bx, bz, rot] of benchCoords) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.46, 0.7), benchMat);
    bench.position.set(bx, 0.44, bz);
    bench.rotation.y = rot;
    bench.castShadow = true;
    group.add(bench);
  }

  addGardenBed(group, -5.0, -2.0, 2.8, 1.2, '#f43f5e');
  addGardenBed(group, 5.0, -2.0, 2.8, 1.2, '#eab308');
  addGardenBed(group, -5.0, 2.0, 2.8, 1.2, '#a855f7');
  addGardenBed(group, 5.0, 2.0, 2.8, 1.2, '#fb923c');

  for (const [tx, tz] of [
    [-6.2, -6.2],
    [6.2, -6.2],
    [-6.2, 6.2],
    [6.2, 6.2],
  ]) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.32, 3.0, 8),
      new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.9 }),
    );
    trunk.position.set(tx, 1.6, tz);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.65, 1),
      new THREE.MeshStandardMaterial({ color: city.palette.foliage, roughness: 0.8 }),
    );
    crown.position.set(tx, 3.5, tz);
    crown.castShadow = true;
    group.add(trunk, crown);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Realistic Multi-Part 3D House Interior Scene
// ---------------------------------------------------------------------------
export function createHouseInteriorScene(
  propertyId: string,
  housing: HousingState,
  windowMat: THREE.MeshStandardMaterial,
  maxAnisotropy = 4,
  designOpts?: HouseDesignRenderOptions,
): InteriorSceneResult {
  const customDesign =
    designOpts?.designOverride || housing.customDesigns?.[propertyId] || createDefaultHouseDesign(propertyId, housing);
  const useUnifiedCustomBuilder = Boolean(customDesign);

  if (useUnifiedCustomBuilder && customDesign) {
    return buildUnifiedCustomHouseScene(propertyId, housing, customDesign, maxAnisotropy, designOpts);
  }

  const group = new THREE.Group();
  const lv = Math.max(1, Math.min(3, housing.houseUpgrades?.[propertyId] || 1));

  // Soft warm indoor ambient fill light (no shadow map cost)
  const warmFill = new THREE.PointLight('#ffedd5', 0.85, 26, 1.3);
  warmFill.position.set(0, 3.6, 0.5);
  group.add(warmFill);

  const sizeMap: Record<string, [number, number]> = {
    small_room_matonge: [11.6, 9.4],
    apartment_bandal: [13.2, 10.6],
    family_house_ngaliema: [15.2, 12.2],
    luxury_villa_gombe: [17.2, 13.6],
    mansion_fleuve: [19.2, 15.2],
  };
  const [baseW, baseD] = sizeMap[propertyId] || [12.4, 10.0];
  const width = baseW + (lv - 1) * 1.2;
  const depth = baseD + (lv - 1) * 1.0;
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const wallH = 4.35;

  const themeColors = {
    warm_terracotta: {
      wall: '#f5ebe0',
      accentWall: '#b45309',
      curtain: '#9a3412',
      sofa: '#c2410c',
      cushionAccent: '#fbbf24',
      trim: '#6d3b1a',
      wood: '#78350f',
      bedBlanket: '#b45309',
    },
    modern_kinshasa: {
      wall: '#f8fafc',
      accentWall: '#1e293b',
      curtain: '#334155',
      sofa: '#0f172a',
      cushionAccent: '#38bdf8',
      trim: '#334155',
      wood: '#475569',
      bedBlanket: '#0284c7',
    },
    royal_emerald: {
      wall: '#f1f5f9',
      accentWall: '#064e3b',
      curtain: '#065f46',
      sofa: '#047857',
      cushionAccent: '#fbbf24',
      trim: '#78350f',
      wood: '#5c2d12',
      bedBlanket: '#065f46',
    },
  }[housing.interiorTheme];

  // Shared calibrated PBR materials (varied roughness & metalness)
  const wallMat = new THREE.MeshStandardMaterial({ color: themeColors.wall, roughness: 0.85 });
  const accentMat = new THREE.MeshStandardMaterial({ color: themeColors.accentWall, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: themeColors.trim, roughness: 0.42 });
  const walnutMat = new THREE.MeshPhysicalMaterial({
    color: themeColors.wood,
    roughness: 0.34,
    clearcoat: 0.28,
    clearcoatRoughness: 0.25,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.88, roughness: 0.24 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.18 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: themeColors.curtain, roughness: 0.92 });
  const crispLinenMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.84 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 0.65,
    roughness: 0.72,
  });

  // 1. Textured Hardwood / Porcelain Floor + Concrete Sub-Slab
  const floorTex = getFloorTexture(housing.interiorTheme, maxAnisotropy);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: housing.interiorTheme === 'modern_kinshasa' ? 0.28 : 0.48,
    metalness: 0.04,
  });
  const subSlab = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.6, 0.34, depth + 0.6),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 }),
  );
  subSlab.position.y = -0.18;
  const floorSurface = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.02, depth + 0.2), floorMat);
  floorSurface.position.y = -0.008;
  floorSurface.receiveShadow = true;
  group.add(subSlab, floorSurface);

  // Woven Kuba-Geometric Area Rug + Fringe Trim
  const rugW = width * 0.44;
  const rugD = depth * 0.36;
  const rugZ = 0.55;
  const rugMesh = new THREE.Mesh(
    new THREE.BoxGeometry(rugW, 0.026, rugD),
    new THREE.MeshStandardMaterial({
      map: getRugTexture(housing.interiorTheme, maxAnisotropy),
      roughness: 0.94,
    }),
  );
  rugMesh.position.set(0, 0.013, rugZ);
  rugMesh.receiveShadow = true;
  group.add(rugMesh);

  // Delicate cream fringe ends on left/right of rug
  const fringeMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.95 });
  for (const side of [-1, 1]) {
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, rugD * 0.96), fringeMat);
    fringe.position.set(side * (rugW / 2 + 0.06), 0.008, rugZ);
    group.add(fringe);
  }

  // 2. Cutaway Walls + Architectural Baseboards & Top Crown Trim
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, wallH, 0.25), accentMat);
  backWall.position.set(0, wallH / 2, -halfDepth);
  backWall.receiveShadow = true;

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, wallH, depth), wallMat);
  leftWall.position.set(-halfWidth, wallH / 2, 0);
  leftWall.receiveShadow = true;

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, wallH, depth), wallMat);
  rightWall.position.set(halfWidth, wallH / 2, 0);
  rightWall.receiveShadow = true;

  const frontLeftCurb = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 0.4, 0.25), wallMat);
  frontLeftCurb.position.set(-width * 0.31, 0.2, halfDepth);
  const frontRightCurb = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 0.4, 0.25), wallMat);
  frontRightCurb.position.set(width * 0.31, 0.2, halfDepth);

  // Baseboards + Wainscoting Chair Rail & Wood Slat Wall Paneling
  const baseBack = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.14, 0.04), trimMat);
  baseBack.position.set(0, 0.07, -halfDepth + 0.14);
  const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, depth - 0.1), trimMat);
  baseLeft.position.set(-halfWidth + 0.14, 0.07, 0);
  const baseRight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, depth - 0.1), trimMat);
  baseRight.position.set(halfWidth - 0.14, 0.07, 0);

  const railBack = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.06, 0.045), trimMat);
  railBack.position.set(0, 1.05, -halfDepth + 0.14);
  const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, depth - 0.1), trimMat);
  railLeft.position.set(-halfWidth + 0.14, 1.05, 0);
  const railRight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, depth - 0.1), trimMat);
  railRight.position.set(halfWidth - 0.14, 1.05, 0);

  // Decorative architectural wood slat feature strips behind living zone
  for (let sx = -1.65; sx <= 1.65; sx += 0.22) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, wallH - 0.25, 0.03), walnutMat);
    slat.position.set(sx, wallH / 2, -halfDepth + 0.14);
    group.add(slat);
  }

  // Warm glowing brass wall sconces flanking center artwork
  for (const sx of [-1.25, 1.25]) {
    const sconcePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), brassMat);
    sconcePlate.rotation.x = Math.PI / 2;
    sconcePlate.position.set(sx, 2.75, -halfDepth + 0.14);
    const sconceArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.14), brassMat);
    sconceArm.position.set(sx, 2.75, -halfDepth + 0.21);
    const sconceShade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.18, 12), lampGlowMat);
    sconceShade.position.set(sx, 2.86, -halfDepth + 0.26);
    group.add(sconcePlate, sconceArm, sconceShade);
  }

  // Crown molding & warm recessed LED cove bar along upper back wall
  const crownBack = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.12, 0.32), trimMat);
  crownBack.position.set(0, wallH - 0.04, -halfDepth);
  const crownLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, depth + 0.08), trimMat);
  crownLeft.position.set(-halfWidth, wallH - 0.04, 0);
  const crownRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, depth + 0.08), trimMat);
  crownRight.position.set(halfWidth, wallH - 0.04, 0);
  const coveLed = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.6, 0.04, 0.05),
    new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.75 }),
  );
  coveLed.position.set(0, wallH - 0.14, -halfDepth + 0.16);

  group.add(
    backWall,
    leftWall,
    rightWall,
    frontLeftCurb,
    frontRightCurb,
    baseBack,
    baseLeft,
    baseRight,
    railBack,
    railLeft,
    railRight,
    crownBack,
    crownLeft,
    crownRight,
    coveLed,
  );

  // 3. Detailed Windows with Mullions, Sills, Brass Rods & Pleated Curtains
  addWindowWithCurtains(
    group,
    -width * 0.26,
    2.45,
    -halfDepth + 0.13,
    0,
    1.85,
    1.35,
    trimMat,
    brassMat,
    curtainMat,
    windowMat,
  );
  addWindowWithCurtains(
    group,
    width * 0.26,
    2.45,
    -halfDepth + 0.13,
    0,
    1.85,
    1.35,
    trimMat,
    brassMat,
    curtainMat,
    windowMat,
  );
  addWindowWithCurtains(
    group,
    -halfWidth + 0.13,
    2.45,
    0.45,
    Math.PI / 2,
    1.75,
    1.35,
    trimMat,
    brassMat,
    curtainMat,
    windowMat,
  );

  // 4. Framed Congolese Art & Brushed-Brass Wall Clock
  addFramedArtwork(
    group,
    0,
    2.78,
    -halfDepth + 0.14,
    0,
    1.65,
    1.05,
    'congo_river',
    brassMat,
    maxAnisotropy,
  );

  // Brushed brass round wall clock
  const clockGroup = new THREE.Group();
  clockGroup.position.set(width * 0.115, 2.95, -halfDepth + 0.15);
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 20), brassMat);
  clockRim.rotation.x = Math.PI / 2;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.26, 20),
    new THREE.MeshStandardMaterial({ map: getWallClockTexture(maxAnisotropy), roughness: 0.4 }),
  );
  clockFace.position.z = 0.032;
  clockGroup.add(clockRim, clockFace);
  group.add(clockGroup);

  // 5. Realistic Modern Kitchenette Corner (-x, -z)
  const kx = -halfWidth + 1.85;
  const kz = -halfDepth + 0.72;
  const kGroup = new THREE.Group();
  kGroup.position.set(kx, 0, kz);

  const cabMat = new THREE.MeshPhysicalMaterial({ color: '#e2e8f0', roughness: 0.35, clearcoat: 0.2 });
  const counterMat = new THREE.MeshPhysicalMaterial({
    color: '#1e293b',
    roughness: 0.18,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
  });
  const counterW = 2.85;

  // Toe-kick base + main cabinetry + 3 door/drawer panels with brass handles
  const toeKick = new THREE.Mesh(
    new THREE.BoxGeometry(counterW - 0.08, 0.1, 0.88),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 }),
  );
  toeKick.position.set(0, 0.05, -0.04);
  const baseCab = new THREE.Mesh(new THREE.BoxGeometry(counterW, 0.82, 0.98), cabMat);
  baseCab.position.set(0, 0.51, 0);
  baseCab.castShadow = true;
  baseCab.receiveShadow = true;
  kGroup.add(toeKick, baseCab);

  for (const dx of [-0.9, 0, 0.9]) {
    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.56, 0.03),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45 }),
    );
    doorPanel.position.set(dx, 0.46, 0.49);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), brassMat);
    handle.position.set(dx, 0.66, 0.52);
    kGroup.add(doorPanel, handle);
  }

  // Polished countertop + mosaic tiled backsplash
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(counterW + 0.08, 0.06, 1.06), counterMat);
  counterTop.position.set(0, 0.95, 0.02);
  const backsplash = new THREE.Mesh(
    new THREE.BoxGeometry(counterW, 0.62, 0.04),
    new THREE.MeshStandardMaterial({
      map: getKitchenBacksplashTexture(maxAnisotropy),
      roughness: 0.24,
    }),
  );
  backsplash.position.set(0, 1.28, -0.52);
  kGroup.add(counterTop, backsplash);

  // Countertop Microwave + Wooden Cutting Board + Kettle
  const microBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.32, 0.36),
    new THREE.MeshPhysicalMaterial({ color: '#1e293b', metalness: 0.55, roughness: 0.25 }),
  );
  microBody.position.set(-1.12, 1.14, -0.2);
  const microGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, 0.02),
    new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.15 }),
  );
  microGlass.position.set(-1.17, 1.14, -0.015);
  const microLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.04, 0.02),
    new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 0.9 }),
  );
  microLed.position.set(-0.92, 1.21, -0.015);
  const cuttingBoard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.26), walnutMat);
  cuttingBoard.position.set(-0.08, 0.995, 0.14);
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 12), chromeMat);
  kettle.position.set(1.18, 1.08, -0.18);
  kGroup.add(microBody, microGlass, microLed, cuttingBoard, kettle);

  // Stainless Steel Sink Basin + Curved Chrome Gooseneck Faucet
  const sinkRim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.54), chromeMat);
  sinkRim.position.set(-0.68, 0.985, 0.02);
  const sinkBasin = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.02, 0.44),
    new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.35 }),
  );
  sinkBasin.position.set(-0.68, 0.99, 0.02);
  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.68, 0.99, -0.21),
    new THREE.Vector3(-0.68, 1.24, -0.2),
    new THREE.Vector3(-0.68, 1.28, -0.07),
    new THREE.Vector3(-0.68, 1.18, -0.03),
  ]);
  const faucet = new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 12, 0.022, 8, false), chromeMat);
  const tapLever = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 8), chromeMat);
  tapLever.rotation.z = Math.PI / 2;
  tapLever.position.set(-0.56, 1.03, -0.21);
  kGroup.add(sinkRim, sinkBasin, faucet, tapLever);

  // 4-Burner Stove + Cast-Iron Grates + Stainless Cooking Pot
  const stovePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.03, 0.62),
    new THREE.MeshPhysicalMaterial({ color: '#0f172a', roughness: 0.15, clearcoat: 0.9 }),
  );
  stovePlate.position.set(0.55, 0.99, 0.02);
  kGroup.add(stovePlate);

  const grateMat = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.5, roughness: 0.6 });
  for (const [bx, bz] of [
    [0.34, -0.11],
    [0.76, -0.11],
    [0.34, 0.15],
    [0.76, 0.15],
  ]) {
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.025, 12), grateMat);
    burner.position.set(bx, 1.01, bz);
    kGroup.add(burner);
  }
  // Brushed stainless cooking pot on stove
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.16, 14), chromeMat);
  potBody.position.set(0.76, 1.1, 0.15);
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.025, 14), chromeMat);
  potLid.position.set(0.76, 1.19, 0.15);
  const lidKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), brassMat);
  lidKnob.position.set(0.76, 1.22, 0.15);
  kGroup.add(potBody, potLid, lidKnob);

  // Upper Wall Cabinets + Chimney Range Hood
  const upperCab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.44), walnutMat);
  upperCab.position.set(-0.68, 2.58, -0.28);
  const hoodFlue = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.0, 0.28), chromeMat);
  hoodFlue.position.set(0.55, 2.85, -0.35);
  const hoodCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.35, 4), chromeMat);
  hoodCanopy.rotation.y = Math.PI / 4;
  hoodCanopy.position.set(0.55, 2.28, -0.15);
  kGroup.add(upperCab, hoodFlue, hoodCanopy);

  group.add(kGroup);

  // Realistic Double-Door Stainless Refrigerator against Left Wall
  const fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(-halfWidth + 0.65, 0, kz + 1.25);
  const fridgeMat = new THREE.MeshPhysicalMaterial({
    color: '#cbd5e1',
    metalness: 0.62,
    roughness: 0.26,
    clearcoat: 0.25,
  });
  const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.08, 0.94), fridgeMat);
  fridgeBody.position.y = 1.04;
  fridgeBody.castShadow = true;
  // Door seam + freezer drawer + dispenser panel + 3 brushed handles
  const doorSeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 1.38, 0.02),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 }),
  );
  doorSeam.position.set(0.465, 1.35, 0);
  const freezerSeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.025, 0.92),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 }),
  );
  freezerSeam.position.set(0.465, 0.66, 0);
  const dispenser = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.34, 0.2),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3 }),
  );
  dispenser.position.set(0.465, 1.38, -0.24);
  for (const hz of [-0.07, 0.07]) {
    const fHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 8), chromeMat);
    fHandle.position.set(0.5, 1.35, hz);
    fridgeGroup.add(fHandle);
  }
  const lowerHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 8), chromeMat);
  lowerHandle.rotation.x = Math.PI / 2;
  lowerHandle.position.set(0.5, 0.52, 0);
  fridgeGroup.add(fridgeBody, doorSeam, freezerSeam, dispenser, lowerHandle);
  group.add(fridgeGroup);

  // 6. Welcome Coir Doormat at Front Center Exit
  const exitX = 0;
  const exitZ = halfDepth - 0.72;
  const doormatBorder = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.03, 1.12),
    new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.95 }),
  );
  doormatBorder.position.set(exitX, 0.015, exitZ);
  const doormatInner = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.04, 0.9),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.96 }),
  );
  doormatInner.position.set(exitX, 0.02, exitZ);
  group.add(doormatBorder, doormatInner);

  // 7. Entryway Decor Console & Ceramic Lamp (front center-right, beside exit mat)
  const decorX = 2.05;
  const decorZ = halfDepth - 0.72;
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(decorX, 0, decorZ);

  const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.56), walnutMat);
  consoleTop.position.y = 0.82;
  consoleTop.castShadow = true;
  const consoleShelf = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.46), walnutMat);
  consoleShelf.position.y = 0.24;
  for (const [lx, lz] of [
    [-0.6, -0.22],
    [0.6, -0.22],
    [-0.6, 0.22],
    [0.6, 0.22],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.82, 8), walnutMat);
    leg.position.set(lx, 0.41, lz);
    consoleGroup.add(leg);
  }
  // Ceramic vase lamp on console
  const lampBase = new THREE.Mesh(
    createLatheVaseGeometry(0.45),
    new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', roughness: 0.2, clearcoat: 0.85 }),
  );
  lampBase.position.set(0.32, 0.85, 0);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), brassMat);
  lampStem.position.set(0.32, 1.15, 0);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 14), lampGlowMat);
  lampShade.position.set(0.32, 1.32, 0);
  // Decorative brass framed round wall mirror + ceramic tray + wicker basket
  const mirrorFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), brassMat);
  mirrorFrame.rotation.x = Math.PI / 2;
  mirrorFrame.position.set(-0.18, 1.65, 0.22);
  const mirrorGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.37, 24),
    new THREE.MeshPhysicalMaterial({ color: '#e0f2fe', metalness: 0.82, roughness: 0.06 }),
  );
  mirrorGlass.rotation.y = Math.PI;
  mirrorGlass.position.set(-0.18, 1.65, 0.19);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.04, 14), brassMat);
  tray.position.set(-0.32, 0.87, 0.04);
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.24, 0.34),
    new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.9 }),
  );
  basket.position.set(0, 0.38, 0);
  consoleGroup.add(consoleTop, consoleShelf, lampBase, lampStem, lampShade, mirrorFrame, mirrorGlass, tray, basket);
  group.add(consoleGroup);

  // 8. Sleeping Area: Sculpted Queen Bed + Nightstands & Lamps OR Humble Wooden Daybed
  const bedX = halfWidth - 2.05;
  const bedZ = -halfDepth + 1.85;
  const hasBed = housing.furnitureIds.includes('furn_bed');
  const bedGroup = new THREE.Group();
  bedGroup.position.set(bedX, 0, bedZ);

  if (hasBed) {
    // Tapered wooden legs lifting platform frame
    for (const [lx, lz] of [
      [-1.02, -1.2],
      [1.02, -1.2],
      [-1.02, 1.2],
      [1.02, 1.2],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.032, 0.18, 8), walnutMat);
      leg.position.set(lx, 0.09, lz);
      bedGroup.add(leg);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.24, 2.66), walnutMat);
    frame.position.y = 0.28;
    frame.castShadow = true;

    // Upholstered tufted headboard inside wood border
    const hbFrame = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.34, 0.14), walnutMat);
    hbFrame.position.set(0, 0.72, -1.3);
    hbFrame.castShadow = true;
    const hbPad = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 1.06, 0.08),
      new THREE.MeshStandardMaterial({ color: themeColors.sofa, roughness: 0.88 }),
    );
    hbPad.position.set(0, 0.76, -1.23);

    // Plush mattress + rounded topper
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.28, 2.42), crispLinenMat);
    mattress.position.set(0, 0.52, 0.02);
    mattress.castShadow = true;

    // Turned-down patterned duvet blanket + cuff
    const duvet = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 0.3, 1.6),
      new THREE.MeshStandardMaterial({ color: themeColors.bedBlanket, roughness: 0.88 }),
    );
    duvet.position.set(0, 0.535, 0.44);
    const sheetCuff = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.31, 0.24), crispLinenMat);
    sheetCuff.position.set(0, 0.54, -0.32);

    // Two sculpted sleeping pillows + two decorative accent cushions
    for (const px of [-0.52, 0.52]) {
      const pillow = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.52, 4, 8), crispLinenMat);
      pillow.rotation.z = Math.PI / 2;
      pillow.rotation.x = -0.2;
      pillow.scale.set(0.68, 1, 1.25);
      pillow.position.set(px, 0.74, -0.92);
      bedGroup.add(pillow);

      const accentPillow = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.32, 4, 8),
        new THREE.MeshStandardMaterial({ color: themeColors.cushionAccent, roughness: 0.85 }),
      );
      accentPillow.rotation.z = Math.PI / 2;
      accentPillow.rotation.x = -0.35;
      accentPillow.position.set(px * 0.82, 0.76, -0.7);
      bedGroup.add(accentPillow);
    }

    // Matching Nightstands + Bedside Table Lamps
    for (const nx of [-1.42, 1.42]) {
      const ns = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.48), walnutMat);
      ns.position.set(nx, 0.29, -1.04);
      ns.castShadow = true;
      const nsHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), brassMat);
      nsHandle.position.set(nx, 0.44, -0.79);
      const bLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.14, 10), brassMat);
      bLampBase.position.set(nx, 0.65, -1.04);
      const bLampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.22, 12), lampGlowMat);
      bLampShade.position.set(nx, 0.82, -1.04);
      bedGroup.add(ns, nsHandle, bLampBase, bLampShade);
    }

    // Soft bedside runner rug & upholstered foot-of-bed bench
    const bedRunner = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.02, 0.85),
      new THREE.MeshStandardMaterial({ color: themeColors.cushionAccent, roughness: 0.94 }),
    );
    bedRunner.position.set(0, 0.01, 1.65);
    const benchSeat = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.16, 0.46),
      new THREE.MeshStandardMaterial({ color: themeColors.sofa, roughness: 0.85 }),
    );
    benchSeat.position.set(0, 0.36, 1.62);
    benchSeat.castShadow = true;
    for (const bx of [-0.66, 0.66]) {
      const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.28, 8), brassMat);
      bLeg.position.set(bx, 0.14, 1.62);
      bedGroup.add(bLeg);
    }

    bedGroup.add(frame, hbFrame, hbPad, mattress, duvet, sheetCuff, bedRunner, benchSeat);
  } else {
    // Starter cozy wooden single bed with blanket, pillow & bedside lamp stool
    const cotFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 2.2), walnutMat);
    cotFrame.position.y = 0.22;
    cotFrame.castShadow = true;
    const cotHead = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.78, 0.1), walnutMat);
    cotHead.position.set(0, 0.46, -1.08);
    const cotMat = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.18, 2.02), crispLinenMat);
    cotMat.position.y = 0.39;
    const cotBlanket = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.2, 1.25),
      new THREE.MeshStandardMaterial({ color: themeColors.bedBlanket, roughness: 0.9 }),
    );
    cotBlanket.position.set(0, 0.4, 0.35);
    const cotPillow = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 8), crispLinenMat);
    cotPillow.rotation.z = Math.PI / 2;
    cotPillow.scale.set(0.65, 1, 1.15);
    cotPillow.position.set(0, 0.54, -0.76);
    const sideStool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.52, 12), walnutMat);
    sideStool.position.set(-1.02, 0.26, -0.82);
    const sLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.22, 12), lampGlowMat);
    sLamp.position.set(-1.02, 0.65, -0.82);
    bedGroup.add(cotFrame, cotHead, cotMat, cotBlanket, cotPillow, sideStool, sLamp);
  }
  group.add(bedGroup);

  // Accent Lounge Armchair & Woven Pouf beside Coffee Table (starter friendly!)
  const armchair = new THREE.Group();
  armchair.position.set(-2.35, 0, 1.15);
  armchair.rotation.y = Math.PI / 3;
  const acFabric = new THREE.MeshStandardMaterial({ color: themeColors.sofa, roughness: 0.88 });
  const acBase = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.84), acFabric);
  acBase.position.y = 0.28;
  acBase.castShadow = true;
  const acBack = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.56, 0.2), acFabric);
  acBack.position.set(0, 0.58, -0.32);
  acBack.rotation.x = -0.12;
  for (const [lx, lz] of [
    [-0.36, -0.32],
    [0.36, -0.32],
    [-0.36, 0.32],
    [0.36, 0.32],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.18, 8), walnutMat);
    leg.position.set(lx, 0.09, lz);
    armchair.add(leg);
  }
  const acCushion = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.32, 0.14),
    new THREE.MeshStandardMaterial({ color: themeColors.cushionAccent, roughness: 0.85 }),
  );
  acCushion.position.set(0, 0.56, -0.14);
  armchair.add(acBase, acBack, acCushion);
  group.add(armchair);

  // Starter Congolese wall art on left wall (upgrades add extra gallery pieces)
  addFramedArtwork(
    group,
    -halfWidth + 0.15,
    2.55,
    2.6,
    Math.PI / 2,
    1.18,
    0.84,
    'kuba_art',
    brassMat,
    maxAnisotropy,
  );

  // 9. Realistic Living Room Sofa Set + Coffee Table with Mug & Books (`furn_sofa`)
  if (housing.furnitureIds.includes('furn_sofa')) {
    const sofaGroup = new THREE.Group();
    sofaGroup.position.set(0, 0, -0.15);

    const fabricMat = new THREE.MeshStandardMaterial({ color: themeColors.sofa, roughness: 0.88 });
    const throwMat = new THREE.MeshStandardMaterial({ color: themeColors.cushionAccent, roughness: 0.84 });

    // Tapered legs + wooden base apron
    for (const [lx, lz] of [
      [-1.45, -0.45],
      [1.45, -0.45],
      [-1.45, 0.45],
      [1.45, 0.45],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.028, 0.18, 8), walnutMat);
      leg.position.set(lx, 0.09, lz);
      sofaGroup.add(leg);
    }
    const apron = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.18, 1.06), walnutMat);
    apron.position.y = 0.24;
    apron.castShadow = true;
    sofaGroup.add(apron);

    // 3 Sculpted Seat Cushions + 3 Backrest Cushions
    for (const cx of [-0.94, 0, 0.94]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.91, 0.2, 0.88), fabricMat);
      seat.position.set(cx, 0.42, 0.05);
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.52, 0.24), fabricMat);
      back.position.set(cx, 0.72, -0.36);
      back.rotation.x = -0.12;
      back.castShadow = true;
      sofaGroup.add(seat, back);
    }
    // Rounded Armrests
    for (const ax of [-1.48, 1.48]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 1.06), fabricMat);
      arm.position.set(ax, 0.52, 0);
      arm.castShadow = true;
      const armCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.06, 10), fabricMat);
      armCap.rotation.x = Math.PI / 2;
      armCap.position.set(ax, 0.74, 0);
      sofaGroup.add(arm, armCap);
    }
    // Accent Throw Pillows
    for (const [px, rotZ] of [
      [-1.16, 0.28],
      [1.16, -0.28],
    ]) {
      const tp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), throwMat);
      tp.position.set(px, 0.68, -0.14);
      tp.rotation.set(-0.22, px < 0 ? 0.32 : -0.32, rotZ);
      sofaGroup.add(tp);
    }
    group.add(sofaGroup);

    // Multi-Part Walnut Coffee Table + Mug + Coaster + Stacked Books
    const tableGroup = new THREE.Group();
    tableGroup.position.set(0, 0, 1.35);
    for (const [lx, lz] of [
      [-0.72, -0.34],
      [0.72, -0.34],
      [-0.72, 0.34],
      [0.72, 0.34],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.38, 8), walnutMat);
      leg.position.set(lx, 0.19, lz);
      tableGroup.add(leg);
    }
    const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.03, 0.68), walnutMat);
    lowerShelf.position.y = 0.14;
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.055, 0.86), walnutMat);
    topSlab.position.y = 0.4;
    topSlab.castShadow = true;
    // Books & ceramic mug
    const book1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.04, 0.24),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.7 }),
    );
    book1.position.set(-0.35, 0.45, 0.05);
    book1.rotation.y = 0.14;
    const book2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.035, 0.21),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 }),
    );
    book2.position.set(-0.34, 0.488, 0.04);
    book2.rotation.y = -0.1;
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 12), brassMat);
    coaster.position.set(0.32, 0.435, -0.05);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.11, 12), crispLinenMat);
    mug.position.set(0.32, 0.495, -0.05);
    tableGroup.add(lowerShelf, topSlab, book1, book2, coaster, mug);
    group.add(tableGroup);
  }

  // 10. Smart 4K TV + Media Console + Soundbar + Hi-Fi Floor Speakers (`furn_tv`)
  if (housing.furnitureIds.includes('furn_tv')) {
    const tvGroup = new THREE.Group();
    tvGroup.position.set(0, 0, -halfDepth + 0.62);

    // Tapered legs & media cabinet
    for (const [lx, lz] of [
      [-1.08, -0.22],
      [1.08, -0.22],
      [-1.08, 0.22],
      [1.08, 0.22],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.16, 8), walnutMat);
      leg.position.set(lx, 0.08, lz);
      tvGroup.add(leg);
    }
    const consoleCab = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.42, 0.52), walnutMat);
    consoleCab.position.y = 0.37;
    consoleCab.castShadow = true;
    // Cabinet doors & brass pulls + center AV box
    for (const dx of [-0.74, 0.74]) {
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.34, 0.03),
        new THREE.MeshStandardMaterial({ color: themeColors.trim, roughness: 0.4 }),
      );
      door.position.set(dx, 0.37, 0.265);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), brassMat);
      knob.position.set(dx > 0 ? dx - 0.22 : dx + 0.22, 0.37, 0.29);
      tvGroup.add(door, knob);
    }
    const avBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.09, 0.36),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3 }),
    );
    avBox.position.set(0, 0.625, 0.02);

    // Brushed bezel + metallic neck + vivid 4K screen
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.24), chromeMat);
    standBase.position.set(0, 0.595, -0.05);
    const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.06), chromeMat);
    standNeck.position.set(0, 0.72, -0.08);
    const tvBezel = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 1.18, 0.06),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.25 }),
    );
    tvBezel.position.set(0, 1.32, -0.06);
    tvBezel.castShadow = true;

    const tvTex = getTvScreenTexture(maxAnisotropy);
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.04, 1.09),
      new THREE.MeshPhysicalMaterial({
        map: tvTex,
        emissiveMap: tvTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.42,
        roughness: 0.12,
        clearcoat: 0.9,
      }),
    );
    tvScreen.position.set(0, 1.32, -0.025);

    // Soundbar + Pair of Hi-Fi Tower Speakers
    const soundbar = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.08, 0.1),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45 }),
    );
    soundbar.position.set(0, 0.62, 0.18);

    for (const sx of [-1.42, 1.42]) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 0.32), walnutMat);
      spk.position.set(sx, 0.525, 0);
      spk.castShadow = true;
      for (const cy of [0.34, 0.64, 0.86]) {
        const cone = new THREE.Mesh(
          new THREE.CylinderGeometry(cy > 0.8 ? 0.05 : 0.09, cy > 0.8 ? 0.05 : 0.09, 0.02, 14),
          new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }),
        );
        cone.rotation.x = Math.PI / 2;
        cone.position.set(sx, cy, 0.165);
        tvGroup.add(cone);
      }
      tvGroup.add(spk);
    }

    tvGroup.add(consoleCab, avBox, standBase, standNeck, tvBezel, tvScreen, soundbar);
    group.add(tvGroup);
  }

  // 11. Solar Power Hybrid Inverter + Dual Lithium Battery Rack (`furn_solar`)
  if (housing.furnitureIds.includes('furn_solar')) {
    const solarGroup = new THREE.Group();
    solarGroup.position.set(-halfWidth + 0.25, 0, 2.1);

    const inverter = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.86, 0.62),
      new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.28, clearcoat: 0.35 }),
    );
    inverter.position.y = 1.85;
    const invScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.18, 0.28),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.6 }),
    );
    invScreen.position.set(0.125, 1.98, 0);
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.2 }),
    );
    led.position.set(0.13, 1.76, -0.14);

    // Conduit cable + floor-mounted battery bank
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), chromeMat);
    conduit.position.set(0.06, 1.15, 0);
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.72, 0.74),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.45 }),
    );
    rack.position.set(0.14, 0.36, 0);
    rack.castShadow = true;
    for (const by of [0.22, 0.52]) {
      const batt = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.22, 0.66),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35 }),
      );
      batt.position.set(0.16, by, 0);
      solarGroup.add(batt);
    }
    solarGroup.add(inverter, invScreen, led, conduit, rack);
    group.add(solarGroup);
  }

  // 12. Split Air Conditioner with Louver & Temp LED (`furn_ac`)
  if (housing.furnitureIds.includes('furn_ac')) {
    const acGroup = new THREE.Group();
    acGroup.position.set(width * 0.26, 3.68, -halfDepth + 0.26);
    const acBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.42, 0.3),
      new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.22, clearcoat: 0.45 }),
    );
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.08, 0.06),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 }),
    );
    louver.position.set(0, -0.12, 0.14);
    const tempLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.02),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.9 }),
    );
    tempLed.position.set(0.55, 0.04, 0.155);
    acGroup.add(acBody, louver, tempLed);
    group.add(acGroup);
  }

  // 13. Dining Table & 4 Cushioned Chairs (Unlocked via `furn_dining` OR Upgrade Level 3)
  if (housing.furnitureIds.includes('furn_dining') || lv >= 3) {
    const diningX = -halfWidth + 2.55;
    const diningZ = 1.9;
    const diningGroup = new THREE.Group();
    diningGroup.position.set(diningX, 0, diningZ);

    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.0, 0.065, 24), walnutMat);
    tableTop.position.y = 0.78;
    tableTop.castShadow = true;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.76, 12), walnutMat);
    pedestal.position.y = 0.38;
    const baseDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.06, 16), walnutMat);
    baseDisk.position.y = 0.03;

    // Ceramic centerpiece bowl with tropical fruits
    const bowl = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.001, 0),
          new THREE.Vector2(0.1, 0),
          new THREE.Vector2(0.24, 0.09),
          new THREE.Vector2(0.22, 0.1),
          new THREE.Vector2(0.09, 0.02),
        ],
        16,
      ),
      new THREE.MeshPhysicalMaterial({ color: '#fef3c7', roughness: 0.2, clearcoat: 0.8 }),
    );
    bowl.position.y = 0.815;
    diningGroup.add(tableTop, pedestal, baseDisk, bowl);

    for (const [fx, fz, col] of [
      [-0.06, 0.03, '#f59e0b'],
      [0.06, 0.04, '#16a34a'],
      [0, -0.06, '#ef4444'],
    ] as const) {
      const fruit = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }),
      );
      fruit.position.set(fx, 0.87, fz);
      diningGroup.add(fruit);
    }

    // 4 Cushioned Dining Chairs
    const chairPadMat = new THREE.MeshStandardMaterial({ color: themeColors.sofa, roughness: 0.85 });
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const chair = new THREE.Group();
      chair.position.set(Math.cos(ang) * 1.18, 0, Math.sin(ang) * 1.18);
      chair.rotation.y = -ang - Math.PI / 2;

      for (const [lx, lz] of [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.44, 6), walnutMat);
        leg.position.set(lx, 0.22, lz);
        chair.add(leg);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), chairPadMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.05), walnutMat);
      back.position.set(0, 0.72, -0.2);
      chair.add(seat, back);
      diningGroup.add(chair);
    }
    group.add(diningGroup);
  }

  // 14. Hardwood Bookshelf with Colorful Books & Ceramic Vases (`furn_bookshelf`)
  if (housing.furnitureIds.includes('furn_bookshelf')) {
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(halfWidth - 0.42, 0, 0.65);
    shelfGroup.rotation.y = -Math.PI / 2;

    const shelfFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 0.44), walnutMat);
    shelfFrameL.position.set(-0.72, 1.075, 0);
    const shelfFrameR = shelfFrameL.clone();
    shelfFrameR.position.x = 0.72;
    const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.15, 0.04), walnutMat);
    shelfBack.position.set(0, 1.075, -0.2);
    shelfGroup.add(shelfFrameL, shelfFrameR, shelfBack);

    const bookColors = ['#dc2626', '#0284c7', '#16a34a', '#d97706', '#7c3aed', '#0f172a'];
    for (let s = 0; s < 4; s++) {
      const sy = 0.18 + s * 0.56;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.045, 0.44), walnutMat);
      plank.position.y = sy;
      plank.castShadow = true;
      shelfGroup.add(plank);

      if (s === 1 || s === 2) {
        // Row of colorful hardcover books
        for (let b = 0; b < 7; b++) {
          const bh = 0.24 + ((b * 7 + s * 3) % 5) * 0.03;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.075, bh, 0.24),
            new THREE.MeshStandardMaterial({ color: bookColors[(b + s) % bookColors.length], roughness: 0.75 }),
          );
          book.position.set(-0.52 + b * 0.095, sy + 0.022 + bh / 2, 0.04);
          shelfGroup.add(book);
        }
        // Glazed Ceramic Vase on shelf
        const vase = new THREE.Mesh(
          createLatheVaseGeometry(0.55),
          new THREE.MeshPhysicalMaterial({
            color: s === 1 ? '#0ea5e9' : '#f59e0b',
            roughness: 0.16,
            clearcoat: 0.9,
          }),
        );
        vase.position.set(0.42, sy + 0.022, 0.04);
        shelfGroup.add(vase);
      }
    }
    group.add(shelfGroup);
  }

  // 15. Luxury Decor Pack (`furn_decor_pack` or Upgrade Lv >= 2): Arched Brass Floor Lamp, Gallery Art, Brass Pendant Chandelier
  const hasDecorPack = housing.furnitureIds.includes('furn_decor_pack');
  if (hasDecorPack || lv >= 2) {
    // Gallery Wall Artworks on Left & Right Walls
    addFramedArtwork(
      group,
      -halfWidth + 0.15,
      2.6,
      -1.4,
      Math.PI / 2,
      1.35,
      0.92,
      'kuba_art',
      brassMat,
      maxAnisotropy,
    );
    addFramedArtwork(
      group,
      halfWidth - 0.15,
      2.6,
      0.65,
      -Math.PI / 2,
      1.45,
      0.95,
      'kinshasa_sunset',
      brassMat,
      maxAnisotropy,
    );

    // Overhead Modern Brass Chandelier (high at y=4.05, z=-0.6 so it never obstructs isometric player view)
    const chandGroup = new THREE.Group();
    chandGroup.position.set(0, wallH - 0.25, -0.6);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), brassMat);
    stem.position.y = 0.05;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.16;
    chandGroup.add(stem, ring);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), lampGlowMat);
      bulb.position.set(Math.cos(ang) * 0.55, -0.1, Math.sin(ang) * 0.55);
      chandGroup.add(bulb);
    }
    group.add(chandGroup);
  }

  if (hasDecorPack) {
    // Arched Standing Floor Lamp beside Sofa
    const fLamp = new THREE.Group();
    fLamp.position.set(-1.95, 0, -0.15);
    const marbleBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.08, 16),
      new THREE.MeshPhysicalMaterial({ color: '#1e293b', roughness: 0.2, clearcoat: 0.7 }),
    );
    marbleBase.position.y = 0.04;
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(-0.08, 1.25, 0),
      new THREE.Vector3(0.18, 2.02, 0.06),
      new THREE.Vector3(0.46, 1.88, 0.12),
    ]);
    const archStem = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 14, 0.022, 8, false), brassMat);
    const floorShade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.3, 14), lampGlowMat);
    floorShade.position.set(0.46, 1.72, 0.12);
    fLamp.add(marbleBase, archStem, floorShade);
    group.add(fLamp);
  }

  // 16. Realistic Tiled Bathroom Nook (front-right corner with cutaway partition)
  const bathGroup = new THREE.Group();
  const bathX = halfWidth - 1.45;
  const bathZ = halfDepth - 1.35;
  bathGroup.position.set(bathX, 0, bathZ);

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.14,
    clearcoat: 0.9,
  });
  const bathFloor = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.03, 2.35),
    new THREE.MeshStandardMaterial({
      map: getBathroomTileTexture(maxAnisotropy),
      roughness: 0.28,
    }),
  );
  bathFloor.position.y = 0.015;
  bathFloor.receiveShadow = true;
  bathGroup.add(bathFloor);

  // Low cutaway privacy partition walls (keeps isometric view open)
  const partBack = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.42, 0.12), wallMat);
  partBack.position.set(0, 0.71, -1.12);
  partBack.castShadow = true;
  const partTrim = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.07, 0.15), trimMat);
  partTrim.position.set(0, 1.44, -1.12);
  bathGroup.add(partBack, partTrim);

  // Porcelain Toilet + Tank + Chrome Flush Handle
  const toiletGroup = new THREE.Group();
  toiletGroup.position.set(-0.72, 0, -0.68);
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.36, 12), ceramicMat);
  tBase.position.y = 0.18;
  const tBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.12, 14), ceramicMat);
  tBowl.position.set(0, 0.38, 0.05);
  const tSeat = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 16), ceramicMat);
  tSeat.rotation.x = Math.PI / 2;
  tSeat.position.set(0, 0.45, 0.05);
  const tTank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.2), ceramicMat);
  tTank.position.set(0, 0.6, -0.2);
  const flush = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.04), chromeMat);
  flush.position.set(0.16, 0.76, -0.09);
  toiletGroup.add(tBase, tBowl, tSeat, tTank, flush);
  bathGroup.add(toiletGroup);

  // Vanity Cabinet + Porcelain Sink + Chrome Faucet + Mirror
  const vanity = new THREE.Group();
  vanity.position.set(0.25, 0, -0.74);
  const vCab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.76, 0.52), cabMat);
  vCab.position.y = 0.38;
  vCab.castShadow = true;
  const vTop = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.56), ceramicMat);
  vTop.position.y = 0.78;
  const vBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.14, 14), ceramicMat);
  vBasin.position.set(0, 0.84, 0.04);
  const vFaucet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), chromeMat);
  vFaucet.position.set(0, 0.9, -0.18);
  const vMirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.52, 0.03),
    new THREE.MeshPhysicalMaterial({ color: '#e0f2fe', metalness: 0.75, roughness: 0.08 }),
  );
  vMirror.position.set(0, 1.24, -0.32);
  const vMirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.6, 0.025), brassMat);
  vMirrorFrame.position.set(0, 1.24, -0.335);
  const vMirrorLight = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.06), lampGlowMat);
  vMirrorLight.position.set(0, 1.59, -0.31);
  const soapBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 0.14, 10),
    new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', roughness: 0.2, clearcoat: 0.8 }),
  );
  soapBottle.position.set(0.28, 0.88, 0.08);
  vanity.add(vCab, vTop, vBasin, vFaucet, vMirror, vMirrorFrame, vMirrorLight, soapBottle);
  bathGroup.add(vanity);

  // Glass-Screened Walk-In Shower + Chrome Showerhead, Valve, Bath Mat & Towel Bar
  const showerBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.98), ceramicMat);
  showerBase.position.set(0.75, 0.04, 0.48);
  const bathMat = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.02, 0.54),
    new THREE.MeshStandardMaterial({ color: themeColors.cushionAccent, roughness: 0.96 }),
  );
  bathMat.position.set(-0.22, 0.035, 0.48);
  const showerGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 1.32, 0.95),
    new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
    }),
  );
  showerGlass.position.set(0.28, 0.72, 0.48);
  const showerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.35, 8), chromeMat);
  showerPole.position.set(1.18, 0.72, 0.48);
  const showerHead = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 12), chromeMat);
  showerHead.position.set(1.04, 1.34, 0.48);
  showerHead.rotation.z = 0.4;
  const towelRack = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.46, 8), chromeMat);
  towelRack.rotation.z = Math.PI / 2;
  towelRack.position.set(-0.72, 1.0, -1.03);
  const towel = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.44, 0.04),
    new THREE.MeshStandardMaterial({ color: themeColors.cushionAccent, roughness: 0.9 }),
  );
  towel.position.set(-0.72, 0.8, -1.01);
  bathGroup.add(showerBase, bathMat, showerGlass, showerPole, showerHead, towelRack, towel);
  group.add(bathGroup);

  // 17. Lush Tropical Potted Plants in Room Corners
  addPottedPlant(group, -halfWidth + 0.8, 0, halfDepth - 1.1, 1.15, '#f43f5e');
  addPottedPlant(group, -halfWidth + 0.75, 0, -halfDepth + 1.9, 0.95, '#38bdf8');
  if (lv >= 2 || hasDecorPack) {
    addPottedPlant(group, halfWidth - 0.8, 0, -0.45, 1.15, '#eab308');
  }

  return {
    group,
    halfWidth,
    halfDepth,
    floorPlaneY: 0,
    interactables: [
      {
        id: 'int_bed',
        type: 'bed',
        emoji: '😴',
        labelKey: 'house.rest_btn',
        x: bedX,
        z: bedZ + 1.3,
        rotY: 0,
        sleepX: bedX,
        sleepY: 0.78,
        sleepZ: bedZ + 0.72,
      },
      { id: 'int_decor', type: 'customize', emoji: '🎨', labelKey: 'house.interior', x: decorX, z: decorZ - 0.75 },
      { id: 'int_exit', type: 'exit', emoji: '🚶', labelKey: 'house.exit_home', x: exitX, z: exitZ - 0.4 },
    ],
  };
}

function buildUnifiedCustomHouseScene(
  propertyId: string,
  housing: HousingState,
  design: CustomHouseDesign,
  maxAnisotropy: number,
  designOpts?: HouseDesignRenderOptions,
): InteriorSceneResult {
  const group = new THREE.Group();
  const interactables: InteriorInteractable[] = [];
  const isDesigning = Boolean(designOpts?.isDesigning);
  const camView = designOpts?.cameraView || 'interior';
  const selectedId = designOpts?.selectedId || null;
  const lv = Math.max(1, Math.min(3, housing.houseUpgrades?.[propertyId] || 1));

  // Warm indoor lighting + gentle natural compound light (max 2 local lights for mobile FPS)
  const warmFill = new THREE.PointLight('#ffedd5', 1.05, 32, 1.2);
  warmFill.position.set(0, 3.8, 0.5);
  group.add(warmFill);

  const hasActiveLamp = design.furniture.some((f) => f.itemId === 'furn_lamp' && f.isOn !== false);
  if (hasActiveLamp) {
    const lampItem = design.furniture.find((f) => f.itemId === 'furn_lamp' && f.isOn !== false)!;
    const lampPt = new THREE.PointLight('#fde68a', 0.85, 11, 1.6);
    lampPt.position.set(lampItem.x, 1.75, lampItem.z);
    group.add(lampPt);
  }

  // Compound yard base (lawn + stone border)
  const compoundW = 36;
  const compoundD = 36;
  const yardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(compoundW, 0.14, compoundD),
    new THREE.MeshStandardMaterial({
      map: getCompoundLawnTexture(maxAnisotropy),
      roughness: 0.9,
    }),
  );
  yardMesh.position.y = -0.08;
  yardMesh.receiveShadow = true;
  yardMesh.userData = { designFloorTarget: true };
  group.add(yardMesh);

  if (isDesigning) {
    const grid = new THREE.GridHelper(24, 48, '#f59e0b', '#475569');
    grid.position.y = 0.025;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.36;
    group.add(grid);
  }

  // Compute bounding box of rooms for perimeter shell walls
  let minX = -4.2;
  let maxX = 4.2;
  let minZ = -3.6;
  let maxZ = 3.6;
  let maxWallH = 3.3 + (lv - 1) * 0.25;

  for (const rm of design.rooms) {
    minX = Math.min(minX, rm.x - rm.width / 2);
    maxX = Math.max(maxX, rm.x + rm.width / 2);
    minZ = Math.min(minZ, rm.z - rm.depth / 2);
    maxZ = Math.max(maxZ, rm.z + rm.depth / 2);
    maxWallH = Math.max(maxWallH, rm.height || 3.3);
  }

  const houseW = maxX - minX;
  const houseD = maxZ - minZ;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const halfWidth = Math.max(5.5, houseW / 2 + 1.2);
  const halfDepth = Math.max(5.0, houseD / 2 + 1.5);

  // Concrete foundation plinth
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.5, 0.22, houseD + 0.5),
    new THREE.MeshStandardMaterial({
      map: getWallSurfaceTexture('concrete', '#64748b', maxAnisotropy),
      roughness: 0.85,
    }),
  );
  foundation.position.set(centerX, -0.06, centerZ);
  foundation.receiveShadow = true;
  group.add(foundation);

  // Render every custom room (floor slab + textured perimeter skirting)
  for (const rm of design.rooms) {
    const floorTex = getFloorSurfaceTexture(rm.floorMaterial, rm.floorColor, maxAnisotropy);
    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rm.width, 0.08, rm.depth),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: rm.floorMaterial === 'marble_tiles' ? 0.22 : rm.floorMaterial === 'wooden_floors' ? 0.45 : 0.35,
        metalness: 0.05,
      }),
    );
    floorMesh.position.set(rm.x, 0.01, rm.z);
    floorMesh.receiveShadow = true;
    floorMesh.userData = { designKind: 'room', roomId: rm.id, designFloorTarget: true };
    group.add(floorMesh);

    if (selectedId === rm.id) {
      const selEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(rm.width + 0.08, 0.14, rm.depth + 0.08)),
        new THREE.LineBasicMaterial({ color: '#f59e0b' }),
      );
      selEdges.position.set(rm.x, 0.06, rm.z);
      group.add(selEdges);
    }
  }

  // Outer shell walls (cutaway in isometric / top_down so Living Room, Bedroom, Kitchen & Bathroom are clearly visible!)
  const wallDisplayH =
    camView === 'top_down'
      ? 1.15
      : camView === 'isometric'
        ? maxWallH * 0.72
        : maxWallH;
  const extWallMat = new THREE.MeshStandardMaterial({
    map: getWallSurfaceTexture(design.exteriorWallMaterial, design.exteriorWallColor, maxAnisotropy),
    roughness: 0.78,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45 });

  // Build 4 outer perimeter walls (front wall splits neatly around main front door if present)
  const wallT = 0.22;
  const backW = new THREE.Mesh(new THREE.BoxGeometry(houseW + wallT, wallDisplayH, wallT), extWallMat);
  backW.position.set(centerX, wallDisplayH / 2, minZ);
  backW.castShadow = true;
  backW.receiveShadow = true;

  const leftW = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallDisplayH, houseD + wallT), extWallMat);
  leftW.position.set(minX, wallDisplayH / 2, centerZ);
  leftW.castShadow = true;
  leftW.receiveShadow = true;

  const rightW = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallDisplayH, houseD + wallT), extWallMat);
  rightW.position.set(maxX, wallDisplayH / 2, centerZ);
  rightW.castShadow = true;
  rightW.receiveShadow = true;

  // Front wall (lowered architectural cutaway in isometric / top-down views so rooms & furniture are never hidden)
  const frontH =
    camView === 'top_down'
      ? 0.55
      : camView === 'isometric'
        ? 0.78
        : !isDesigning || camView === 'exterior'
          ? wallDisplayH
          : Math.min(wallDisplayH, 1.35);
  const frontDoor = design.openings.find((o) => o.type === 'door' && Math.abs(o.z - maxZ) < 1.2);
  if (frontDoor) {
    const leftSpan = Math.max(0.4, frontDoor.x - 0.65 - minX);
    const rightSpan = Math.max(0.4, maxX - (frontDoor.x + 0.65));
    const fl = new THREE.Mesh(new THREE.BoxGeometry(leftSpan, frontH, wallT), extWallMat);
    fl.position.set(minX + leftSpan / 2, frontH / 2, maxZ);
    fl.castShadow = true;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(rightSpan, frontH, wallT), extWallMat);
    fr.position.set(maxX - rightSpan / 2, frontH / 2, maxZ);
    fr.castShadow = true;
    group.add(fl, fr);
  } else {
    const fw = new THREE.Mesh(new THREE.BoxGeometry(houseW + wallT, frontH, wallT), extWallMat);
    fw.position.set(centerX, frontH / 2, maxZ);
    fw.castShadow = true;
    group.add(fw);
  }
  group.add(backW, leftW, rightW);

  // Baseboard plinth molding along back/side walls
  const baseBack = new THREE.Mesh(new THREE.BoxGeometry(houseW, 0.14, 0.06), trimMat);
  baseBack.position.set(centerX, 0.07, minZ + 0.12);
  group.add(baseBack);

  // Custom interior/exterior partition walls
  for (const w of design.walls) {
    const dx = w.x2 - w.x1;
    const dz = w.z2 - w.z1;
    const len = Math.max(0.4, Math.hypot(dx, dz));
    const angle = Math.atan2(dx, dz);
    const h = isDesigning && camView === 'top_down' ? 1.05 : Math.min(wallDisplayH, w.height || maxWallH);
    const wMat = new THREE.MeshStandardMaterial({
      map: getWallSurfaceTexture(w.material, w.color, maxAnisotropy),
      roughness: 0.78,
    });
    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, len), wMat);
    wallMesh.position.set((w.x1 + w.x2) / 2, h / 2, (w.z1 + w.z2) / 2);
    wallMesh.rotation.y = angle;
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallMesh.userData = { designKind: 'wall', wallId: w.id };
    group.add(wallMesh);

    if (selectedId === w.id) {
      const sel = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.26, h + 0.08, len + 0.08)),
        new THREE.LineBasicMaterial({ color: '#f59e0b' }),
      );
      sel.position.copy(wallMesh.position);
      sel.rotation.y = angle;
      group.add(sel);
    }
  }

  // Extensions (porches, balconies, garages, patios, upper floors)
  for (const ex of design.extensions) {
    const exGroup = new THREE.Group();
    exGroup.position.set(ex.x, 0, ex.z);
    exGroup.rotation.y = ex.rotY || 0;
    const slabMat = new THREE.MeshStandardMaterial({
      map: getFloorSurfaceTexture('tiles', ex.color || '#cbd5e1', maxAnisotropy),
      roughness: 0.55,
    });
    if (ex.type === 'porch' || ex.type === 'patio') {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(ex.width, 0.24, ex.depth), slabMat);
      deck.position.y = 0.08;
      deck.receiveShadow = true;
      exGroup.add(deck);
      const step = new THREE.Mesh(new THREE.BoxGeometry(ex.width * 0.55, 0.14, 0.55), slabMat);
      step.position.set(0, 0.01, ex.depth / 2 + 0.28);
      exGroup.add(step);
      if (ex.type === 'porch') {
        for (const px of [-ex.width / 2 + 0.2, ex.width / 2 - 0.2]) {
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.13, 2.9, 10),
            new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }),
          );
          pillar.position.set(px, 1.55, ex.depth / 2 - 0.2);
          pillar.castShadow = true;
          exGroup.add(pillar);
        }
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(ex.width + 0.35, 0.18, ex.depth + 0.35),
          new THREE.MeshStandardMaterial({ color: design.roofColor, roughness: 0.5 }),
        );
        canopy.position.set(0, 3.05, 0);
        exGroup.add(canopy);
      }
    } else if (ex.type === 'garage') {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(ex.width, 0.14, ex.depth), slabMat);
      floor.position.y = 0.02;
      const gWalls = new THREE.Mesh(new THREE.BoxGeometry(ex.width, 2.8, ex.depth), extWallMat);
      gWalls.position.y = 1.4;
      const gDoor = new THREE.Mesh(
        new THREE.BoxGeometry(ex.width * 0.78, 2.2, 0.12),
        new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 }),
      );
      gDoor.position.set(0, 1.1, ex.depth / 2 + 0.04);
      exGroup.add(floor, gWalls, gDoor);
    } else if (ex.type === 'balcony' || ex.type === 'upper_floor') {
      const deckY = ex.type === 'balcony' ? 3.2 : 3.35;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(ex.width, 0.22, ex.depth), slabMat);
      deck.position.y = deckY;
      exGroup.add(deck);
      if (ex.type === 'upper_floor') {
        const upBox = new THREE.Mesh(new THREE.BoxGeometry(ex.width - 0.2, 2.6, ex.depth - 0.2), extWallMat);
        upBox.position.y = deckY + 1.35;
        exGroup.add(upBox);
      } else {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(ex.width, 0.85, 0.08),
          new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.55 }),
        );
        rail.position.set(0, deckY + 0.45, ex.depth / 2 - 0.06);
        exGroup.add(rail);
      }
    }
    exGroup.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData = { designKind: 'extension', extensionId: ex.id };
      }
    });
    group.add(exGroup);
  }

  // Modern Roofing (shown cleanly in Exterior view so Indoor/Isometric/Top-Down stay unobstructed!)
  if (camView === 'exterior') {
    const roofTex = getRoofSurfaceTexture(design.roofStyle, design.roofColor, maxAnisotropy);
    const roofMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      roughness: design.roofStyle === 'gable_metal' ? 0.36 : 0.58,
      metalness: design.roofStyle === 'gable_metal' ? 0.45 : 0.1,
    });
    if (design.roofStyle === 'modern_flat' || design.roofStyle === 'villa_terrace') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(houseW + 0.9, 0.36, houseD + 0.9), roofMat);
      slab.position.set(centerX, maxWallH + 0.18, centerZ);
      slab.castShadow = true;
      group.add(slab);
      if (design.roofStyle === 'villa_terrace') {
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(houseW + 0.96, 0.45, houseD + 0.96),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5, wireframe: false }),
        );
        parapet.position.set(centerX, maxWallH + 0.52, centerZ);
        group.add(parapet);
      }
    } else {
      const hip = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(houseW, houseD) * 0.78, 2.2, 4),
        roofMat,
      );
      hip.rotation.y = Math.PI / 4;
      hip.scale.set(houseW / Math.max(houseW, houseD), 1, houseD / Math.max(houseW, houseD));
      hip.position.set(centerX, maxWallH + 1.1, centerZ);
      hip.castShadow = true;
      group.add(hip);
    }
  }

  // Openings: Hinged Doors, Windows & Architectural Stairs
  for (const op of design.openings) {
    const opMesh = createOpeningMesh(op, selectedId === op.id);
    group.add(opMesh);

    if (op.type === 'door') {
      interactables.push({
        id: `int_door_${op.id}`,
        type: 'toggle_door',
        emoji: op.isOpen ? '🚪' : '🔑',
        labelKey: op.isOpen ? 'house.close_door' : 'house.open_door',
        x: op.x,
        z: op.z,
        targetId: op.id,
      });
    }
  }

  // Always provide a convenient front exit spot near front threshold
  interactables.push({
    id: 'int_exit',
    type: 'exit',
    emoji: '🚶',
    labelKey: 'house.exit_home',
    x: frontDoor ? frontDoor.x : centerX,
    z: maxZ - 0.85,
  });

  // Compound Garden, Fences, Gates, Pathways, Trees, Flowers
  for (const gItem of design.garden) {
    const gMesh = createGardenElementMesh(gItem, maxAnisotropy, selectedId === gItem.id);
    group.add(gMesh);
    if (gItem.type === 'gate') {
      interactables.push({
        id: `int_gate_${gItem.id}`,
        type: 'toggle_gate',
        emoji: '⛩️',
        labelKey: gItem.isOpen ? 'house.close_gate' : 'house.open_gate',
        x: gItem.x,
        z: gItem.z,
        targetId: gItem.id,
      });
    }
  }

  // Placed 3D Furniture (all 16+ realistic categories) with full gameplay interactions
  for (const item of design.furniture) {
    const fMesh = createFurnitureMesh(item, selectedId === item.id);
    group.add(fMesh);
    const meta = FURNITURE_STYLE_META[item.itemId];
    if (meta) {
      if (meta.interactType === 'sleep') {
        const bedRot = item.rotY || 0;
        const offsetFwd = 0.88;
        interactables.push({
          id: `int_${item.id}`,
          type: 'bed',
          emoji: '😴',
          labelKey: 'house.rest_btn',
          x: item.x,
          z: item.z,
          targetId: item.id,
          itemId: item.itemId,
          rotY: bedRot,
          sleepX: item.x + Math.sin(bedRot) * offsetFwd,
          sleepY: 0.72,
          sleepZ: item.z + Math.cos(bedRot) * offsetFwd,
        });
      } else if (meta.interactType === 'sit') {
        interactables.push({ id: `int_${item.id}`, type: 'sit', emoji: '🛋️', labelKey: 'house.sit_btn', x: item.x, z: item.z, targetId: item.id, itemId: item.itemId });
      } else if (meta.interactType === 'cook') {
        interactables.push({ id: `int_${item.id}`, type: 'cook', emoji: '🍲', labelKey: 'house.cook_btn', x: item.x, z: item.z, targetId: item.id, itemId: item.itemId });
      } else if (meta.interactType === 'bathroom') {
        interactables.push({ id: `int_${item.id}`, type: 'bathroom', emoji: '🚿', labelKey: 'house.bathroom_btn', x: item.x, z: item.z, targetId: item.id, itemId: item.itemId });
      } else if (meta.interactType === 'lamp') {
        interactables.push({ id: `int_${item.id}`, type: 'toggle_lamp', emoji: '💡', labelKey: 'house.toggle_lamp', x: item.x, z: item.z, targetId: item.id, itemId: item.itemId });
      } else if (meta.interactType === 'watch_tv') {
        interactables.push({ id: `int_${item.id}`, type: 'watch_tv', emoji: '📺', labelKey: 'house.toggle_tv', x: item.x, z: item.z, targetId: item.id, itemId: item.itemId });
      }
    }
  }

  return {
    group,
    interactables,
    halfWidth,
    halfDepth,
    floorPlaneY: 0.04,
  };
}

export { createDesignGhostMesh };

