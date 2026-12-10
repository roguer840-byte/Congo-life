import * as THREE from 'three';
import type { BuildingType, CityDefinition } from '../shared/types';
export {
  animateCharacterRig,
  createCharacterRig,
  type CharacterActionPose,
  type CharacterRig,
} from './humanCharacter';

// ---------------------------------------------------------------------------
// Module-Scoped Cached Procedural Canvas Textures (Zero External 404s)
// ---------------------------------------------------------------------------
const procTexCache = new Map<string, THREE.CanvasTexture>();

function makeTexCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTex(
  c: HTMLCanvasElement,
  key: string,
  aniso: number,
  repX = 1,
  repY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, aniso));
  if (repX !== 1 || repY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
  }
  procTexCache.set(key, tex);
  return tex;
}

export function createRoadTexture(maxAnisotropy: number, roadColor: string): THREE.CanvasTexture {
  const key = `road:${roadColor}`;
  if (procTexCache.has(key)) return procTexCache.get(key)!;

  const [canvas, ctx] = makeTexCanvas(512, 512);
  ctx.fillStyle = roadColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tire wear wheel paths
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(92, 0, 52, 512);
  ctx.fillRect(178, 0, 52, 512);
  ctx.fillRect(284, 0, 52, 512);
  ctx.fillRect(370, 0, 52, 512);

  // Realistic asphalt aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + ((i >> 4) * 31)) % 512;
    const v = 32 + ((i * 13) % 38);
    ctx.fillStyle = `rgb(${v},${v},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Yellow Congolese boulevard center dashes
  ctx.fillStyle = '#eab308';
  for (let y = 12; y < 512; y += 64) {
    ctx.fillRect(250, y, 12, 36);
  }

  // Crisp white edge lines
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.fillRect(16, 0, 7, 512);
  ctx.fillRect(489, 0, 7, 512);

  return finalizeTex(canvas, key, maxAnisotropy, 1, 14);
}

export function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const key = 'sidewalk:paver';
  if (procTexCache.has(key)) return procTexCache.get(key)!;

  const [c, ctx] = makeTexCanvas(256, 256);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const s = 148 + (((x * 7 + y * 13) >> 3) % 18) - 9;
      ctx.fillStyle = `rgb(${s},${s + 4},${s + 9})`;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return finalizeTex(c, key, maxAnisotropy, 3, 24);
}

export function createTerrainTexture(maxAnisotropy: number, baseHex: string): THREE.CanvasTexture {
  const key = `terrain:${baseHex}`;
  if (procTexCache.has(key)) return procTexCache.get(key)!;

  const [canvas, ctx] = makeTexCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Rich tropical grass patches & warm laterite earth flecks
  for (let i = 0; i < 3600; i++) {
    const x = (i * 97) % 256;
    const y = (i * 163 + (i >> 3) * 19) % 256;
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(139, 90, 43, 0.14)'
        : i % 2 === 0
          ? 'rgba(0, 0, 0, 0.09)'
          : 'rgba(255, 240, 200, 0.08)';
    ctx.fillRect(x, y, 3, 3);
  }

  return finalizeTex(canvas, key, maxAnisotropy, 44, 44);
}

export function createFacadeTexture(
  maxAnisotropy: number,
  baseHex: string,
  style: 'stucco' | 'brick' | 'curtain_glass' = 'stucco',
): THREE.CanvasTexture {
  const key = `facade:${style}:${baseHex}`;
  if (procTexCache.has(key)) return procTexCache.get(key)!;

  const [c, ctx] = makeTexCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (style === 'curtain_glass') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        const g = ctx.createLinearGradient(x, y, x + 28, y + 28);
        g.addColorStop(0, '#38bdf8');
        g.addColorStop(0.5, '#0284c7');
        g.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = g;
        ctx.fillRect(x + 2, y + 2, 28, 28);
      }
    }
  } else if (style === 'brick') {
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * 16;
      for (let col = -1; col < 9; col++) {
        ctx.fillStyle = (row + col) % 3 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(col * 32 + off + 1, row * 16 + 1, 30, 14);
      }
    }
  } else {
    // Stucco concrete panels & weathering lines
    for (let i = 0; i < 2000; i++) {
      const x = (i * 53) % 256;
      const y = (i * 131) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.045)';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    for (let y = 64; y < 256; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }

  return finalizeTex(c, key, maxAnisotropy, 2, 2);
}

export function createRoofTexture(
  maxAnisotropy: number,
  baseHex: string,
  ribbed = true,
): THREE.CanvasTexture {
  const key = `roof:${ribbed}:${baseHex}`;
  if (procTexCache.has(key)) return procTexCache.get(key)!;

  const [c, ctx] = makeTexCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += ribbed ? 12 : 24) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x + 3, 0, 2, 256);
  }
  if (!ribbed) {
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y, 256, 3);
    }
  }
  return finalizeTex(c, key, maxAnisotropy, 2, 2);
}

export function createWaxAwningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const key = 'awning:wax';
  if (procTexCache.has(key)) return procTexCache.get(key)!;

  const [canvas, ctx] = makeTexCanvas(256, 256);
  const colors = ['#eab308', '#dc2626', '#0284c7', '#16a34a', '#ea580c'];
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = colors[(x / 32) % colors.length];
    ctx.fillRect(x, 0, 32, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x + 16, 64, 10, 0, Math.PI * 2);
    ctx.arc(x + 16, 192, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTex(canvas, key, maxAnisotropy);
}

// ---------------------------------------------------------------------------
// Realistic Multi-Part Congolese Trees, Palms & Streetscape Props
// ---------------------------------------------------------------------------
export function createDetailedPalmTree(scale = 1, foliageHex = '#22c55e'): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78563a', roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.65 });

  // Segmented slightly curved palm trunk
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry((0.18 - i * 0.015) * scale, (0.21 - i * 0.015) * scale, 0.92 * scale, 7),
      trunkMat,
    );
    seg.position.set(i * 0.05 * scale, (0.45 + i * 0.88) * scale, 0);
    seg.rotation.z = -0.04 * i;
    seg.castShadow = true;
    g.add(seg);
  }

  // Crown of 8 arched palm fronds
  const topY = 4.55 * scale;
  const topX = 0.2 * scale;
  const frondGeo = new THREE.BoxGeometry(0.32 * scale, 0.04 * scale, 1.75 * scale);
  for (let f = 0; f < 8; f++) {
    const yaw = (f / 8) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(topX, topY, 0);
    holder.rotation.y = yaw;

    const frond = new THREE.Mesh(frondGeo, leafMat);
    frond.position.set(0, 0.12 * scale, 0.85 * scale);
    frond.rotation.x = 0.28 + (f % 2) * 0.14;
    frond.castShadow = true;
    holder.add(frond);
    g.add(holder);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Realistic Detailed Congolese City Landmark Buildings
// ---------------------------------------------------------------------------
export function createBuildingMesh(
  type: BuildingType,
  city: CityDefinition,
  awningTex: THREE.CanvasTexture,
  windowMat: THREE.MeshStandardMaterial,
  maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();

  if (type === 'stadium') {
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.35 });
    const teamBlue = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.45 });
    const teamGold = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35 });
    const pitchMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.85 });
    const lineMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    const floodMat = new THREE.MeshStandardMaterial({
      color: '#fef9c3',
      emissive: '#fef08a',
      emissiveIntensity: 1.5,
    });

    // Plinth & vibrant turf pitch visible inside the bowl
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.36, 10.6), concreteMat);
    plinth.position.y = 0.18;
    plinth.receiveShadow = true;
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 6.8), pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.38;
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 0.98, 20), lineMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.39;
    const midLine = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 6.6), lineMat);
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.y = 0.39;
    group.add(plinth, pitch, centerRing, midLine);

    // North/South & East/West tiered grandstands (with central entrance archway on South +z)
    const northStand = new THREE.Mesh(new THREE.BoxGeometry(14.8, 3.6, 1.8), concreteMat);
    northStand.position.set(0, 1.8, -4.3);
    northStand.castShadow = true;
    const northRoof = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.28, 2.5), teamBlue);
    northRoof.position.set(0, 3.75, -4.0);
    const northStripe = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.35, 1.9), teamGold);
    northStripe.position.set(0, 3.3, -4.3);

    for (const side of [-1, 1]) {
      const sideStand = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 7.6), concreteMat);
      sideStand.position.set(side * 6.6, 1.6, 0);
      sideStand.castShadow = true;
      const sideCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 8.0), teamBlue);
      sideCanopy.position.set(side * 6.3, 3.35, 0);
      group.add(sideStand, sideCanopy);

      // South wings flanking the central stadium gate
      const sWing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 1.7), concreteMat);
      sWing.position.set(side * 4.8, 1.4, 4.3);
      sWing.castShadow = true;
      const sTrim = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 1.8), teamGold);
      sTrim.position.set(side * 4.8, 2.75, 4.3);
      group.add(sWing, sTrim);
    }

    // Main South Entrance Arch + Scoreboard Header
    const archHeader = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.15, 1.6), teamBlue);
    archHeader.position.set(0, 3.25, 4.4);
    const archGlow = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.55, 0.18),
      new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#eab308', emissiveIntensity: 0.9 }),
    );
    archGlow.position.set(0, 3.25, 5.22);

    // 4 Corner Floodlight Towers
    for (const [fx, fz] of [
      [-7.1, -4.7],
      [7.1, -4.7],
      [-7.1, 4.7],
      [7.1, 4.7],
    ]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 8), darkMat);
      mast.position.set(fx, 3.6, fz);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.35), floodMat);
      rack.position.set(fx, 7.25, fz);
      group.add(mast, rack);
    }

    group.add(northStand, northRoof, northStripe, archHeader, archGlow);
    return group;
  }

  if (type === 'marina') {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.8 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#5c2d0c', roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.1,
    });

    // Harbor Master Welcome Kiosk on the boardwalk
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 4.2), woodMat);
    deck.position.set(0, 0.15, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 2.6), darkWoodMat);
    cabin.position.set(-1.1, 1.45, 0.2);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-1.1, 3.3, 0.2);

    // Long wooden Marina Pier extending north (-z) into the Congo River
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 13.5), woodMat);
    pier.position.set(0, 0.24, -8.5);
    pier.receiveShadow = true;

    for (const pz of [-4.0, -8.5, -13.5]) {
      for (const px of [-1.45, 1.45]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 8), darkWoodMat);
        piling.position.set(px, 0.2, pz);
        const capLight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lanternMat);
        capLight.position.set(px, 1.05, pz);
        group.add(piling, capLight);
      }
    }

    group.add(deck, cabin, roof, pier);
    return group;
  }

  const isBoulevardShop =
    type === 'nightclub' ||
    type === 'party_venue' ||
    type === 'clothing_store' ||
    type === 'furniture_shop' ||
    type === 'electronics_shop' ||
    type === 'school' ||
    type === 'shopping_center';
  const width =
    type === 'airport'
      ? 28.0
      : type === 'supermarket' || type === 'hotel'
        ? 14.5
        : type === 'hospital' || type === 'university' || type === 'office'
          ? 13.5
          : isBoulevardShop
            ? 10.6
            : 11.2;
  const depth =
    type === 'airport'
      ? 11.6
      : type === 'market' || type === 'bus_station'
        ? 12.2
        : isBoulevardShop
          ? 8.2
          : 9.8;
  const height =
    type === 'office' || type === 'hotel'
      ? 16.8
      : type === 'hospital' || type === 'university' || type === 'bank'
        ? 11.2
        : type === 'church'
          ? 11.6
          : type === 'airport'
            ? 8.4
            : type === 'supermarket' || type === 'shopping_center' || type === 'furniture_shop'
              ? 7.8
              : type === 'nightclub' || type === 'party_venue'
                ? 7.2
                : 6.6;

  const wallColors: Partial<Record<BuildingType, string>> = {
    hospital: '#f8fafc',
    bank: '#e2e8f0',
    police: '#bfdbfe',
    school: '#fef08a',
    university: '#e2e8f0',
    market: '#dfc196',
    restaurant: '#fed7aa',
    dealership: '#f1f5f9',
    gas_station: '#fecaca',
    mine_hub: '#78716c',
    hotel: '#f5ebe0',
    office: '#cbd5e1',
    airport: '#e2e8f0',
    nightclub: '#1e1b4b',
    party_venue: '#fdf4ff',
    clothing_store: '#fce7f3',
    furniture_shop: '#f5f5f4',
    electronics_shop: '#0f172a',
  };

  const wallColor = wallColors[type] || city.palette.buildingPrimary;
  const facadeStyle =
    type === 'office' || type === 'airport' || type === 'electronics_shop' || type === 'furniture_shop'
      ? 'curtain_glass'
      : type === 'school' || type === 'church' || type === 'restaurant'
        ? 'brick'
        : 'stucco';
  const facadeTex = createFacadeTexture(maxAnisotropy, wallColor, facadeStyle);

  const wallMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: facadeTex,
    roughness: type === 'office' ? 0.28 : 0.78,
    metalness: type === 'office' ? 0.35 : 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: city.palette.buildingSecondary,
    roughness: 0.45,
    metalness: 0.2,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: type === 'office' || type === 'bank' ? '#334155' : city.palette.buildingSecondary,
    roughness: 0.38,
    metalness: 0.48,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.35 });

  // 1. Concrete Foundation Plinth + Front Entry Steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.42, depth + 1.4), concreteMat);
  plinth.position.y = 0.21;
  plinth.receiveShadow = true;
  group.add(plinth);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.8), concreteMat);
  step1.position.set(0, 0.08, depth / 2 + 0.9);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 0.45), concreteMat);
  step2.position.set(0, 0.24, depth / 2 + 0.72);
  group.add(step1, step2);

  // 2. Main Architectural Core + Corner Pilasters
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = 0.42 + height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  for (const px of [-width / 2, width / 2]) {
    for (const pz of [-depth / 2, depth / 2]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.42, height + 0.1, 0.42), trimMat);
      pilaster.position.set(px, 0.42 + height / 2, pz);
      pilaster.castShadow = true;
      group.add(pilaster);
    }
  }

  // 3. Horizontal Floor Cornice Belts + Parapet Roof + Rooftop Mechanical Details
  const floorCount = height > 13 ? 4 : height > 9 ? 3 : height > 7 ? 2 : 1;
  for (let f = 1; f < floorCount; f++) {
    const cy = 0.42 + (f / floorCount) * height;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(width + 0.28, 0.2, depth + 0.28), trimMat);
    belt.position.y = cy;
    group.add(belt);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.75, 0.52, depth + 0.75), roofMat);
  roof.position.y = 0.42 + height + 0.24;
  roof.castShadow = true;
  group.add(roof);

  // Rooftop HVAC & water tank / comms dish
  const hvac = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.95, 1.5),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.45, roughness: 0.45 }),
  );
  hvac.position.set(-width * 0.22, 0.42 + height + 0.96, -depth * 0.15);
  hvac.castShadow = true;
  const roofTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 1.25, 12),
    new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 }),
  );
  roofTank.position.set(width * 0.25, 0.42 + height + 1.12, -depth * 0.2);
  group.add(hvac, roofTank);

  // 4. Front Architectural Columns & Glass Double-Door Entrance
  for (const dx of [-width * 0.36, width * 0.36]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, height * 0.88, 10), trimMat);
    col.position.set(dx, 0.42 + (height * 0.88) / 2, depth / 2 + 0.38);
    col.castShadow = true;
    group.add(col);
  }

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.05, 0.24), frameMat);
  doorFrame.position.set(0, 0.42 + 1.52, depth / 2 + 0.08);
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 2.8, 0.28),
    new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      roughness: 0.1,
      metalness: 0.25,
      clearcoat: 1,
    }),
  );
  doorGlass.position.set(0, 0.42 + 1.45, depth / 2 + 0.1);
  const doorDivider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.8, 0.32), trimMat);
  doorDivider.position.set(0, 0.42 + 1.45, depth / 2 + 0.1);
  group.add(doorFrame, doorGlass, doorDivider);

  // 5. Vibrant Awning + Fascia Signboard
  const awningMat =
    type === 'market' || type === 'shop' || type === 'restaurant' || type === 'shopping_center'
      ? new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.68 })
      : trimMat;
  const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.2, 2.1), awningMat);
  awning.position.set(0, 3.7, depth / 2 + 1.0);
  awning.rotation.x = 0.18;
  awning.castShadow = true;

  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.54, 0.72, 0.18),
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: city.palette.accent,
      emissiveIntensity: 0.28,
      roughness: 0.35,
    }),
  );
  signBoard.position.set(0, 4.35, depth / 2 + 0.16);
  group.add(awning, signBoard);

  // 6. Framed Window Grids on Front AND Side Walls
  for (let f = 0; f < floorCount; f++) {
    const wy = 2.6 + f * (height / floorCount);
    if (wy > height - 0.5) continue;

    for (const wx of [-width * 0.28, 0, width * 0.28]) {
      if (f === 0 && Math.abs(wx) < 1.5) continue; // front entrance space
      const wFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.48, 0.1), frameMat);
      wFrame.position.set(wx, wy, depth / 2 + 0.04);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 1.26), windowMat);
      win.position.set(wx, wy, depth / 2 + 0.1);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.1, 0.22), concreteMat);
      sill.position.set(wx, wy - 0.75, depth / 2 + 0.12);
      group.add(wFrame, win, sill);
    }

    // Side windows so buildings look rich from every angle
    for (const sx of [-width / 2 - 0.04, width / 2 + 0.04]) {
      for (const sz of [-depth * 0.24, depth * 0.24]) {
        const sWin = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), windowMat);
        sWin.position.set(sx, wy, sz);
        sWin.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
        group.add(sWin);
      }
    }
  }

  // 7. Front Landscaped Planter Boxes
  const planterMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });
  const bushMat = new THREE.MeshStandardMaterial({ color: city.palette.foliage, roughness: 0.75 });
  for (const bx of [-width * 0.34, width * 0.34]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 0.8), planterMat);
    box.position.set(bx, 0.62, depth / 2 + 0.95);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), bushMat);
    bush.scale.set(1.6, 0.75, 0.8);
    bush.position.set(bx, 0.95, depth / 2 + 0.95);
    group.add(box, bush);
  }

  // 8. Specialty Landmark Props
  if (type === 'hospital') {
    const crossMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 0.55,
    });
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.2, 0.26), crossMat);
    const h = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.58, 0.26), crossMat);
    v.position.set(0, height + 1.75, depth / 2);
    h.position.set(0, height + 1.75, depth / 2);
    group.add(v, h);
  } else if (type === 'church') {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.55, 5.2, 4), roofMat);
    spire.position.set(0, height + 3.0, 0);
    spire.rotation.y = Math.PI / 4;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 0.18), trimMat);
    crossV.position.set(0, height + 6.0, 0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.18), trimMat);
    crossH.position.set(0, height + 6.25, 0);
    group.add(spire, crossV, crossH);
  } else if (type === 'gas_station') {
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.92, 0.35, 5.2),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 }),
    );
    canopy.position.set(0, 4.4, depth / 2 + 3.0);
    canopy.castShadow = true;
    group.add(canopy);
    for (const px of [-3.2, 3.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.2, 8), concreteMat);
      col.position.set(px, 2.1, depth / 2 + 4.8);
      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 1.75, 0.62),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }),
      );
      pump.position.set(px * 0.72, 1.28, depth / 2 + 2.8);
      group.add(col, pump);
    }
  } else if (type === 'restaurant') {
    // Outdoor patio café tables & colorful umbrellas
    const umbMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.65 });
    for (const tx of [-3.2, 3.2]) {
      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 12), concreteMat);
      tbl.position.set(tx, 1.15, depth / 2 + 2.2);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.75, 8), frameMat);
      leg.position.set(tx, 0.78, depth / 2 + 2.2);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 6), frameMat);
      pole.position.set(tx, 1.7, depth / 2 + 2.2);
      const umb = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.5, 8), umbMat);
      umb.position.set(tx, 2.85, depth / 2 + 2.2);
      group.add(tbl, leg, pole, umb);
    }
  } else if (type === 'market' || type === 'shopping_center') {
    // Bustling outdoor vendor stalls with wooden crates
    const woodMat = new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.85 });
    for (const sx of [-4.2, 4.2]) {
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.2), woodMat);
      table.position.set(sx, 0.85, depth / 2 + 1.9);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.14, 1.6),
        new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7 }),
      );
      canopy.position.set(sx, 2.55, depth / 2 + 1.9);
      canopy.rotation.x = 0.15;
      group.add(table, canopy);
    }
  } else if (type === 'airport') {
    // Modern International Terminal: Sweeping Gull-Wing Roof Canopy, Glass Concourse Wings, Jetways & ATC Tower
    const aeroShellMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      metalness: 0.55,
      roughness: 0.24,
    });
    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.65,
      roughness: 0.32,
    });
    const cyanFasciaMat = new THREE.MeshStandardMaterial({
      color: '#0284c7',
      emissive: '#38bdf8',
      emissiveIntensity: 0.85,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#ca8a04',
      emissiveIntensity: 0.4,
      metalness: 0.7,
      roughness: 0.25,
    });
    const glassWingMat = new THREE.MeshPhysicalMaterial({
      color: '#7dd3fc',
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 1,
      transparent: true,
      opacity: 0.78,
    });

    // Sweeping aerodynamic canopy wings over departure drop-off curb
    const mainCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(width + 5.6, 0.42, depth + 5.2),
      aeroShellMat,
    );
    mainCanopy.position.set(0, height + 0.85, 0.85);
    mainCanopy.castShadow = true;

    const upperWingArch = new THREE.Mesh(
      new THREE.BoxGeometry(width + 2.2, 0.34, depth + 1.8),
      aeroShellMat,
    );
    upperWingArch.position.set(0, height + 1.38, 0.2);
    upperWingArch.castShadow = true;

    const skyStrip = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.84, 0.72, 0.24),
      cyanFasciaMat,
    );
    skyStrip.position.set(0, height + 0.22, depth / 2 + 2.85);
    const goldBand = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.86, 0.18, 0.28),
      goldTrimMat,
    );
    goldBand.position.set(0, height - 0.22, depth / 2 + 2.84);

    // Sculpted V-strut steel columns supporting cantilevered departure curb canopy
    for (const cx of [-width * 0.42, -width * 0.16, width * 0.16, width * 0.42]) {
      for (const tilt of [-0.18, 0.18]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, height + 0.9, 8), darkFrameMat);
        strut.position.set(cx + tilt * 1.4, (height + 0.8) / 2, depth / 2 + 2.35);
        strut.rotation.z = -tilt;
        strut.castShadow = true;
        group.add(strut);
      }
    }

    // Left & Right Panoramic Glass Concourse Extensions + Airside Boarding Jetways
    for (const side of [-1, 1]) {
      const concourse = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.4, 7.6), glassWingMat);
      concourse.position.set(side * (width / 2 + 4.1), 2.9, -0.8);
      concourse.castShadow = true;
      const cRoof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.36, 8.6), aeroShellMat);
      cRoof.position.set(side * (width / 2 + 4.1), 5.85, -0.8);
      cRoof.castShadow = true;
      const cTrim = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.2), cyanFasciaMat);
      cTrim.position.set(side * (width / 2 + 4.1), 5.55, 3.45);

      // Telescoping Passenger Boarding Bridge extending airside (-z)
      const bridgeTunnel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.1, 6.8), aeroShellMat);
      bridgeTunnel.position.set(side * 9.2, 3.1, -depth / 2 - 3.3);
      bridgeTunnel.castShadow = true;
      const bridgeStripe = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.26, 6.8), cyanFasciaMat);
      bridgeStripe.position.set(side * 9.2, 3.15, -depth / 2 - 3.3);
      const bridgeHead = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.3, 1.4), darkFrameMat);
      bridgeHead.position.set(side * 9.2, 3.1, -depth / 2 - 6.6);
      const bridgeLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.4, 8), darkFrameMat);
      bridgeLeg.position.set(side * 9.2, 1.2, -depth / 2 - 5.6);

      group.add(concourse, cRoof, cTrim, bridgeTunnel, bridgeStripe, bridgeHead, bridgeLeg);
    }

    // 22m Air Traffic Control (ATC) Tower with Observation Deck, Rotating Radar & Strobe Beacon
    const towerX = width / 2 + 6.4;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.7, 17.0, 12), concreteMat);
    shaft.position.set(towerX, 8.5, -1.6);
    shaft.castShadow = true;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 0.45, 12), darkFrameMat);
    deck.position.set(towerX, 16.9, -1.6);
    const cab = new THREE.Mesh(
      new THREE.CylinderGeometry(2.85, 2.05, 2.8, 12),
      new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', roughness: 0.1, metalness: 0.35, clearcoat: 1 }),
    );
    cab.position.set(towerX, 18.4, -1.6);
    const cabCap = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 2.95, 0.44, 12), aeroShellMat);
    cabCap.position.set(towerX, 20.0, -1.6);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.0, 6), frameMat);
    mast.position.set(towerX, 21.5, -1.6);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 1.6,
    });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconMat);
    beacon.position.set(towerX, 23.1, -1.6);
    beacon.userData.airportBeacon = true;

    const radarGroup = new THREE.Group();
    radarGroup.position.set(towerX, 20.8, -1.6);
    radarGroup.userData.airportRadar = true;
    const radarDish = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 0.24), aeroShellMat);
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 0.28), cyanFasciaMat);
    radarGroup.add(radarDish, radarBar);

    group.add(
      mainCanopy,
      upperWingArch,
      skyStrip,
      goldBand,
      shaft,
      deck,
      cab,
      cabCap,
      mast,
      beacon,
      radarGroup,
    );
  } else if (type === 'nightclub') {
    const neonPink = new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#ec4899', emissiveIntensity: 1.4 });
    const neonCyan = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 1.3 });
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85, 0.24, 0.24), neonPink);
    bar1.position.set(0, height + 0.1, depth / 2 + 0.18);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.6, 0.2, 0.24), neonCyan);
    bar2.position.set(0, 3.3, depth / 2 + 0.22);
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.06, 2.2),
      new THREE.MeshStandardMaterial({ color: '#be123c', roughness: 0.8 }),
    );
    carpet.position.set(0, 0.44, depth / 2 + 1.0);
    group.add(bar1, bar2, carpet);
  } else if (type === 'party_venue') {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.65 });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.52, 0.2), goldMat);
    banner.position.set(0, height - 0.6, depth / 2 + 0.18);
    for (const bx of [-2.8, 0, 2.8]) {
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        new THREE.MeshStandardMaterial({
          color: bx < 0 ? '#ec4899' : bx === 0 ? '#eab308' : '#06b6d4',
          emissive: bx < 0 ? '#db2777' : bx === 0 ? '#ca8a04' : '#0891b2',
          emissiveIntensity: 0.8,
        }),
      );
      globe.position.set(bx, 4.9, depth / 2 + 0.55);
      group.add(globe);
    }
    group.add(banner);
  } else if (type === 'clothing_store' || type === 'electronics_shop' || type === 'furniture_shop') {
    const badgeColor =
      type === 'clothing_store' ? '#ec4899' : type === 'electronics_shop' ? '#38bdf8' : '#f59e0b';
    const neonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.76, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: badgeColor, emissive: badgeColor, emissiveIntensity: 0.9 }),
    );
    neonTrim.position.set(0, 4.95, depth / 2 + 0.2);
    group.add(neonTrim);
  }

  return group;
}

export function createCommercialAirlinerMesh(accentHex = '#0284c7'): THREE.Group {
  const jet = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    metalness: 0.35,
    roughness: 0.24,
  });
  const liveryMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    metalness: 0.45,
    roughness: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    metalness: 0.65,
    roughness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.85,
    roughness: 0.18,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.1,
    metalness: 0.4,
    clearcoat: 1,
  });
  const navRedMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 1.4,
  });
  const navGreenMat = new THREE.MeshStandardMaterial({
    color: '#22c55e',
    emissive: '#22c55e',
    emissiveIntensity: 1.4,
  });

  // Main Cylindrical Fuselage (oriented forward along +z)
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 11.4, 16), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(0, 2.15, 0);
  fuselage.castShadow = true;

  const bellyLivery = new THREE.Mesh(new THREE.CylinderGeometry(1.13, 1.13, 10.6, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7), liveryMat);
  bellyLivery.rotation.x = Math.PI / 2;
  bellyLivery.position.set(0, 2.14, 0);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 1.12, 3.1, 16), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.02, 7.2);
  nose.castShadow = true;

  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), darkMat);
  radome.position.set(0, 2.0, 8.78);

  const cockpitGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.96, 1.3, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
    glassMat,
  );
  cockpitGlass.rotation.x = Math.PI / 2;
  cockpitGlass.position.set(0, 2.52, 6.2);

  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.34, 3.4, 14), bodyMat);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 2.22, -7.35);
  tailCone.castShadow = true;

  // Tailfin + Gold Congo Star Band + Horizontal Stabilizers
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 2.4), liveryMat);
  vFin.position.set(0, 4.15, -7.2);
  vFin.rotation.x = 0.28;
  vFin.castShadow = true;
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 2.2), goldMat);
  finStripe.position.set(0, 4.45, -7.25);
  finStripe.rotation.x = 0.28;
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 1.4), bodyMat);
  hStab.position.set(0, 2.52, -7.8);
  hStab.castShadow = true;

  // Passenger Cabin Window Rows & Gold Cheatline
  for (const side of [-1, 1]) {
    const cheatline = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 10.8), goldMat);
    cheatline.position.set(side * 1.12, 2.15, 0);
    jet.add(cheatline);
    for (let wz = -4.2; wz <= 4.4; wz += 0.78) {
      const win = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), darkMat);
      win.rotation.z = Math.PI / 2;
      win.position.set(side * 1.11, 2.46, wz);
      jet.add(win);
    }

    // Swept Main Wings, Winglets & Underwing Turbofan Jet Engines
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.2, 2.6), bodyMat);
    wing.position.set(side * 4.35, 1.76, -0.35);
    wing.rotation.y = side * 0.3;
    wing.rotation.z = side * 0.05;
    wing.castShadow = true;

    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.8), liveryMat);
    winglet.position.set(side * 7.85, 2.45, -1.45);
    winglet.rotation.z = -side * 0.18;

    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.54, 2.35, 14), chromeMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 3.1, 1.15, 0.55);
    nacelle.castShadow = true;
    const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 14), darkMat);
    fanRing.rotation.x = Math.PI / 2;
    fanRing.position.set(side * 3.1, 1.15, 1.72);

    const navBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      side < 0 ? navRedMat : navGreenMat,
    );
    navBulb.position.set(side * 7.92, 2.02, -1.42);

    jet.add(wing, winglet, nacelle, fanRing, navBulb);
  }

  // Tricycle Landing Gear
  const noseGear = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.05, 8), chromeMat);
  noseGear.position.set(0, 0.72, 5.4);
  const noseTire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10), darkMat);
  noseTire.rotation.z = Math.PI / 2;
  noseTire.position.set(0, 0.32, 5.4);
  jet.add(noseGear, noseTire);
  for (const gx of [-1.75, 1.75]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.2, 8), chromeMat);
    leg.position.set(gx, 0.85, -0.5);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12), darkMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(gx, 0.42, -0.5);
    jet.add(leg, tire);
  }

  jet.add(fuselage, bellyLivery, nose, radome, cockpitGlass, tailCone, vFin, finStripe, hStab);
  return jet;
}

export function createAirportRunwayComplex(city: CityDefinition): THREE.Group {
  const g = new THREE.Group();
  const tarmacMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
  const runwayMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const yellowMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const redSafetyMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.38 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.45 });
  const taxiBlueMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 1.25 });
  const runwayAmberMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#eab308', emissiveIntensity: 1.25 });
  const approachGreenMat = new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#22c55e', emissiveIntensity: 1.4 });

  // 1. Wide Concrete Tarmac Apron (z = 83..108) behind Airport Terminal
  const apron = new THREE.Mesh(new THREE.BoxGeometry(156, 0.1, 26), tarmacMat);
  apron.position.set(0, 0.04, 96);
  apron.receiveShadow = true;
  g.add(apron);

  // Yellow Taxiway Centerlines & Red Gate Safety Boxes
  for (const tx of [-38, -10, 12, 36]) {
    const leadLine = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 16), yellowMat);
    leadLine.rotation.x = -Math.PI / 2;
    leadLine.position.set(tx, 0.1, 100);
    g.add(leadLine);
  }
  for (const gx of [-10, 36]) {
    const gateBox = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.24), redSafetyMat);
    gateBox.rotation.x = -Math.PI / 2;
    gateBox.position.set(gx, 0.105, 88);
    g.add(gateBox);
  }
  const apronSpine = new THREE.Mesh(new THREE.PlaneGeometry(128, 0.34), yellowMat);
  apronSpine.rotation.x = -Math.PI / 2;
  apronSpine.position.set(0, 0.1, 105.5);
  g.add(apronSpine);

  // 2. Main Asphalt Runway 09/27 (172m x 17m at z = 118)
  const runway = new THREE.Mesh(new THREE.BoxGeometry(172, 0.12, 17), runwayMat);
  runway.position.set(0, 0.06, 118);
  runway.receiveShadow = true;
  g.add(runway);

  // Runway Centerline Dashes & Aiming Point Blocks
  for (let rx = -68; rx <= 68; rx += 9) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.44), whiteMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rx, 0.13, 118);
    g.add(dash);
  }
  for (const ax of [-48, 48]) {
    for (const az of [-3.6, 3.6]) {
      const aim = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 1.25), whiteMat);
      aim.rotation.x = -Math.PI / 2;
      aim.position.set(ax, 0.13, 118 + az);
      g.add(aim);
    }
  }

  // Runway Threshold Piano Keys (West & East ends)
  for (const endX of [-78, 78]) {
    for (let kz = -5.8; kz <= 5.8; kz += 2.3) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.9), whiteMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(endX, 0.13, 118 + kz);
      g.add(bar);
    }
  }

  // Runway Edge, Approach Green Threshold & Taxiway Blue Lights
  const bulbGeo = new THREE.SphereGeometry(0.18, 6, 6);
  for (let lx = -82; lx <= 82; lx += 12) {
    const lNorth = new THREE.Mesh(bulbGeo, runwayAmberMat);
    lNorth.position.set(lx, 0.24, 109.8);
    const lSouth = new THREE.Mesh(bulbGeo, runwayAmberMat);
    lSouth.position.set(lx, 0.24, 126.2);
    g.add(lNorth, lSouth);
  }
  for (const endX of [-85.5, 85.5]) {
    for (let gz = -5.5; gz <= 5.5; gz += 2.75) {
      const gBulb = new THREE.Mesh(bulbGeo, approachGreenMat);
      gBulb.position.set(endX, 0.24, 118 + gz);
      g.add(gBulb);
    }
  }
  for (let tx = -58; tx <= 58; tx += 13) {
    const tBulb = new THREE.Mesh(bulbGeo, taxiBlueMat);
    tBulb.position.set(tx, 0.22, 107.2);
    g.add(tBulb);
  }

  // 3. Executive Private Jet Hangar & Helipad (West Apron x = -42, z = 92)
  const hangar = new THREE.Group();
  hangar.position.set(-42, 0, 92);
  const hRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(7.8, 7.8, 14.5, 14, 1, false, 0, Math.PI),
    steelMat,
  );
  hRoof.rotation.z = Math.PI / 2;
  hRoof.rotation.y = Math.PI / 2;
  hRoof.position.y = 4.5;
  hRoof.castShadow = true;
  const hBack = new THREE.Mesh(new THREE.BoxGeometry(15.6, 5.5, 0.45), darkSteelMat);
  hBack.position.set(0, 2.75, -7.0);
  for (const sx of [-7.7, 7.7]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.7, 14.5), darkSteelMat);
    wall.position.set(sx, 2.35, 0);
    wall.castShadow = true;
    hangar.add(wall);
  }
  const hSign = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.72, 0.22),
    new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: city.palette.accent, emissiveIntensity: 0.65 }),
  );
  hSign.position.set(0, 8.2, 7.0);
  hangar.add(hRoof, hBack, hSign);
  g.add(hangar);

  // Marked Helipad H at West Apron (x = -62, z = 96)
  const heliRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.6, 24), yellowMat);
  heliRing.rotation.x = -Math.PI / 2;
  heliRing.position.set(-62, 0.11, 96);
  const hBarL = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 3.4), whiteMat);
  hBarL.rotation.x = -Math.PI / 2;
  hBarL.position.set(-63.1, 0.12, 96);
  const hBarR = hBarL.clone();
  hBarR.position.x = -60.9;
  const hMid = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), whiteMat);
  hMid.rotation.x = -Math.PI / 2;
  hMid.position.set(-62, 0.12, 96);
  g.add(heliRing, hBarL, hBarR, hMid);

  // 4. Parked Commercial Airliner at Gate 1 (x = -10, z = 96) + Baggage Tug & Fuel Truck
  const gateAirliner = createCommercialAirlinerMesh('#0284c7');
  gateAirliner.position.set(-10, 0.08, 96);
  gateAirliner.rotation.y = Math.PI;
  g.add(gateAirliner);

  const tug = createVehicleMesh('delivery_van', '#facc15');
  tug.group.scale.setScalar(0.85);
  tug.group.position.set(-16, 0.08, 93);
  tug.group.rotation.y = Math.PI * 0.35;
  const fuelTruck = createVehicleMesh('cargo_truck', '#e2e8f0');
  fuelTruck.group.scale.setScalar(0.92);
  fuelTruck.group.position.set(22, 0.08, 94);
  fuelTruck.group.rotation.y = -Math.PI * 0.4;
  g.add(tug.group, fuelTruck.group);

  // 5. Static Parked Executive Private Jet at East Gate 2 (x = 36, z = 95)
  const parkedJet = createVehicleMesh('private_jet', '#f8fafc');
  parkedJet.group.scale.setScalar(1.42);
  parkedJet.group.position.set(36, 0.08, 95);
  parkedJet.group.rotation.y = -Math.PI * 0.22;
  g.add(parkedJet.group);

  return g;
}

export function createRiverResortComplex(city: CityDefinition): THREE.Group {
  const g = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.92 });
  const grassMat = new THREE.MeshStandardMaterial({ color: city.palette.foliage, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.8 });
  const thatchMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.9 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 1.15,
  });

  // Sandy tropical island bank centered at (0, 0, 0) (placed at (-18, 0, -128))
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 14.5, 0.9, 20), sandMat);
  sand.scale.set(1.35, 1, 0.95);
  sand.position.y = 0.1;
  sand.receiveShadow = true;

  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 10.2, 0.35, 18), grassMat);
  lawn.scale.set(1.28, 1, 0.88);
  lawn.position.y = 0.55;
  lawn.receiveShadow = true;
  g.add(sand, lawn);

  // Wooden Arrival Dock Pier facing south (+z -> z = -114 in world)
  const dock = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 8.6), woodMat);
  dock.position.set(0, 0.42, 12.2);
  dock.receiveShadow = true;
  g.add(dock);
  for (const dz of [9.0, 12.5, 16.0]) {
    for (const dx of [-1.6, 1.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 8), woodMat);
      post.position.set(dx, 0.45, dz);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), lanternMat);
      glow.position.set(dx, 1.32, dz);
      g.add(post, glow);
    }
  }

  // Two Tropical Tiki Cabanas + Bar Lounge + Sunbeds
  for (const cx of [-6.2, 6.2]) {
    const cabDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.26, 4.6), woodMat);
    cabDeck.position.set(cx, 0.82, -1.6);
    for (const px of [-2.1, 2.1]) {
      for (const pz of [-1.8, 1.8]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.7, 8), woodMat);
        pillar.position.set(cx + px, 2.2, -1.6 + pz);
        g.add(pillar);
      }
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.0, 1.9, 6), thatchMat);
    roof.position.set(cx, 4.35, -1.6);
    roof.castShadow = true;
    const lounge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 1.2), whiteMat);
    lounge.position.set(cx, 1.15, -1.6);
    g.add(cabDeck, roof, lounge);
  }

  // Central Sunset Deck & Palm Trees
  const centerBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 1.6), woodMat);
  centerBar.position.set(0, 1.2, -4.5);
  const barGlow = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.25, 0.2), lanternMat);
  barGlow.position.set(0, 2.5, -4.5);
  g.add(centerBar, barGlow);

  for (const [px, pz] of [
    [-11.5, 4.2],
    [11.2, 3.8],
    [-10.2, -6.4],
    [10.4, -6.2],
    [0, -7.8],
  ]) {
    const palm = createDetailedPalmTree(1.05, city.palette.foliage);
    palm.position.set(px, 0.52, pz);
    g.add(palm);
  }

  return g;
}

// ---------------------------------------------------------------------------
// Realistic Multi-Part Congolese Vehicles (Taxis, Sedans, Motos, Buses, Trucks, Boats, Jet)
// ---------------------------------------------------------------------------
export interface VehicleRig {
  group: THREE.Group;
  leanGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlights: THREE.MeshStandardMaterial;
  tailLights: THREE.MeshStandardMaterial;
  seatPos: THREE.Vector3;
  passengerSeatPos: THREE.Vector3;
  isMotorcycle: boolean;
  isJet?: boolean;
  isBoat?: boolean;
  steeringWheel?: THREE.Object3D;
}

const vehicleBodyGeoCache = new Map<string, THREE.BufferGeometry>();

export function createVehicleMesh(modelId: string, paintHex: string): VehicleRig {
  const group = new THREE.Group();
  const leanGroup = new THREE.Group();
  group.add(leanGroup);
  const wheels: THREE.Object3D[] = [];

  const isBus = modelId === 'bus_transco';
  const isVan = modelId === 'delivery_van';
  const isTruck = modelId === 'truck_katanga' || modelId === 'cargo_truck';
  const isTaxi = modelId === 'taxi_kinshasa';
  const isSuv = modelId === 'suv_katanga';
  const isPickup = modelId === 'pickup_kasai';
  const isLimo = modelId === 'limo_gombe';
  const isSports = modelId === 'sport_kivu';
  const isSupercar = modelId === 'supercar_nyiragongo';
  const isLuxury = modelId === 'luxury_royale_congo';
  const isDiamondHyper = modelId === 'hypercar_diamond';
  const isSovereignHyper = modelId === 'hypercar_sovereign_1t';
  const isHypercar = isDiamondHyper || isSovereignHyper;
  const isExotic = isSports || isSupercar || isHypercar;

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: isBus || isTruck ? 0.45 : isExotic || isLuxury ? 0.88 : 0.78,
    roughness: isBus || isTruck ? 0.34 : isExotic || isLuxury ? 0.13 : 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: isExotic || isLuxury ? 0.04 : 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.62, metalness: 0.25 });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: '#14171f',
    roughness: 0.26,
    metalness: 0.42,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const claddingMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.76, metalness: 0.12 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85 });
  const seatMat = new THREE.MeshStandardMaterial({
    color: isSovereignHyper || isLuxury ? '#78350f' : isSupercar || isSports ? '#7f1d1d' : '#334155',
    roughness: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.12, metalness: 0.95 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.14, metalness: 0.96 });
  const twoToneSilverMat = new THREE.MeshPhysicalMaterial({
    color: paintHex === '#e2e8f0' ? '#1e293b' : '#e2e8f0',
    metalness: 0.88,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: isLimo ? '#1e293b' : isExotic ? '#7dd3fc' : '#bae6fd',
    roughness: 0.05,
    metalness: 0.16,
    clearcoat: 1.0,
    transparent: true,
    opacity: isLimo ? 0.56 : 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#0b0f17', roughness: 0.86, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isSovereignHyper || isLuxury ? '#fde047' : isHypercar || isSupercar ? '#e2e8f0' : '#cbd5e1',
    roughness: 0.14,
    metalness: 0.94,
  });
  const brakeMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.38, metalness: 0.82 });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: isSovereignHyper || isLuxury
      ? '#eab308'
      : isDiamondHyper
        ? '#0ea5e9'
        : isSports || isSupercar
          ? '#dc2626'
          : '#334155',
    roughness: 0.32,
    metalness: 0.55,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fefce8',
    emissive: isHypercar ? '#e0f2fe' : '#fef08a',
    emissiveIntensity: 0.55,
    roughness: 0.12,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: isSovereignHyper || isDiamondHyper ? '#e0f2fe' : '#ffffff',
    emissive: isSovereignHyper || isDiamondHyper ? '#38bdf8' : '#f8fafc',
    emissiveIntensity: isExotic || isLuxury ? 1.15 : 0.75,
    roughness: 0.1,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ef4444',
    emissiveIntensity: 0.65,
    roughness: 0.18,
  });
  const amberSignalMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });
  const plateMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });

  const addWheel = (
    x: number,
    y: number,
    z: number,
    radius = 0.38,
    width = 0.26,
    alloy = true,
    sportSpokes = false,
  ) => {
    const wGroup = new THREE.Group();
    const tread = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width * 0.84, 22),
      tireMat,
    );
    tread.rotation.z = Math.PI / 2;
    tread.castShadow = true;
    wGroup.add(tread);

    // Rounded rubber tire sidewall shoulder
    const sidewall = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.77, width * 0.45, 8, 22),
      tireMat,
    );
    sidewall.rotation.y = Math.PI / 2;
    wGroup.add(sidewall);

    // Outer & inner metallic rim lip + ventilated brake disc + caliper
    const rimRadius = radius * (sportSpokes ? 0.7 : 0.63);
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(rimRadius * 0.9, 0.025, 6, 20),
      rimMat,
    );
    rimRing.rotation.y = Math.PI / 2;
    const rimRingOut = rimRing.clone();
    rimRingOut.position.x = x < 0 ? -width * 0.43 : width * 0.43;
    const rimRingIn = rimRing.clone();
    rimRingIn.position.x = x < 0 ? width * 0.43 : -width * 0.43;

    const brakeDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(rimRadius * 0.76, rimRadius * 0.76, width * 0.5, 14),
      brakeMat,
    );
    brakeDisc.rotation.z = Math.PI / 2;

    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.56, rimRadius * 0.42, rimRadius * 0.28),
      caliperMat,
    );
    caliper.position.set(x < 0 ? -width * 0.14 : width * 0.14, rimRadius * 0.34, -rimRadius * 0.34);
    wGroup.add(rimRingOut, rimRingIn, brakeDisc, caliper);

    if (alloy) {
      const spokeCount = sportSpokes ? 5 : 4;
      const spokeGeo = new THREE.BoxGeometry(width * 0.92, rimRadius * 1.72, sportSpokes ? 0.032 : 0.044);
      for (let s = 0; s < spokeCount; s++) {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.rotation.x = (s * Math.PI) / spokeCount;
        wGroup.add(spoke);
      }
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.04, 12),
        isSovereignHyper || isLuxury ? goldMat : chromeMat,
      );
      hub.rotation.z = Math.PI / 2;
      wGroup.add(hub);
    } else {
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.01, 14),
        rimMat,
      );
      hub.rotation.z = Math.PI / 2;
      wGroup.add(hub);
    }

    wGroup.position.set(x, y, z);
    leanGroup.add(wGroup);
    wheels.push(wGroup);
  };

  if (modelId === 'moto_wewa') {
    addWheel(0, 0.36, 0.82, 0.36, 0.14, true, false);
    addWheel(0, 0.36, -0.82, 0.36, 0.14, true, false);

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.58), chromeMat);
    engine.position.set(0, 0.54, 0.08);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.48), trimMat);
    frame.position.set(0, 0.72, 0);
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.34, 4, 10), bodyMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.94, 0.22);
    tank.castShadow = true;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.78), trimMat);
    seat.position.set(0, 0.9, -0.26);
    seat.castShadow = true;

    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.52), bodyMat);
    rearFender.position.set(0, 0.78, -0.78);
    rearFender.rotation.x = 0.28;
    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.42), bodyMat);
    frontFender.position.set(0, 0.75, 0.82);
    frontFender.rotation.x = -0.22;

    for (const fx of [-0.26, 0.26]) {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 8), chromeMat);
      peg.rotation.z = Math.PI / 2;
      peg.position.set(fx, 0.34, -0.05);
      leanGroup.add(peg);
    }

    for (const fx of [-0.1, 0.1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.76, 8), chromeMat);
      fork.position.set(fx, 0.74, 0.68);
      fork.rotation.x = -0.26;
      leanGroup.add(fork);
    }
    const barCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 8), chromeMat);
    barCenter.rotation.z = Math.PI / 2;
    barCenter.position.set(0, 1.12, 0.46);
    leanGroup.add(barCenter);
    for (const gx of [-1, 1]) {
      const gripStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 8), trimMat);
      gripStem.rotation.x = Math.PI / 2;
      gripStem.rotation.z = gx * 0.35;
      gripStem.position.set(gx * 0.27, 1.11, 0.4);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.03), trimMat);
      mirror.position.set(gx * 0.3, 1.24, 0.44);
      leanGroup.add(gripStem, mirror);
    }

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.88, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.2, 0.44, -0.38);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), headlightMat);
    lamp.position.set(0, 0.98, 0.82);
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.06), tailMat);
    tailLamp.position.set(0, 0.82, -0.96);

    leanGroup.add(engine, frame, tank, seat, rearFender, frontFender, exhaust, lamp, tailLamp);
    return {
      group,
      leanGroup,
      wheels,
      headlights: headlightMat,
      tailLights: tailMat,
      seatPos: new THREE.Vector3(0, 0.12, -0.16),
      passengerSeatPos: new THREE.Vector3(0, 0.15, -0.48),
      isMotorcycle: true,
    };
  }

  if (modelId === 'private_jet') {
    const accentStripeMat = new THREE.MeshStandardMaterial({
      color: paintHex === '#eab308' ? '#1e293b' : '#eab308',
      metalness: 0.65,
      roughness: 0.25,
    });
    const jetCoreMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.35,
    });
    const navRedMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 1.2,
    });
    const navGreenMat = new THREE.MeshStandardMaterial({
      color: '#22c55e',
      emissive: '#22c55e',
      emissiveIntensity: 1.2,
    });

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 5.4, 16), bodyMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, 1.45, -0.1);
    fuselage.castShadow = true;

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.68, 1.85, 16), bodyMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.4, 3.5);
    nose.castShadow = true;
    const radome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), trimMat);
    radome.position.set(0, 1.4, 4.44);

    const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.16, 1.9, 14), bodyMat);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, 1.48, -3.72);
    tailCone.castShadow = true;

    for (const sx of [-0.68, 0.68]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 5.2), accentStripeMat);
      stripe.position.set(sx, 1.38, -0.1);
      leanGroup.add(stripe);
      for (const wz of [-1.4, -0.6, 0.2, 1.0]) {
        const win = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10), interiorMat);
        win.rotation.z = Math.PI / 2;
        win.position.set(sx * 0.99, 1.62, wz);
        leanGroup.add(win);
      }
    }

    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.62, 1.45, 14, 1, false, -Math.PI / 2, Math.PI),
      glassMat,
    );
    canopy.rotation.x = Math.PI / 2;
    canopy.position.set(0, 1.78, 2.05);

    const pilotSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.6, 0.12), seatMat);
    pilotSeat.position.set(0, 1.65, 1.36);
    const pilotCushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.42), seatMat);
    pilotCushion.position.set(0, 1.35, 1.56);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.34), interiorMat);
    dash.position.set(0, 1.68, 2.24);

    const yoke = new THREE.Group();
    yoke.position.set(0, 1.72, 2.02);
    yoke.rotation.x = -0.35;
    const yokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.03), trimMat);
    const yokeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.03), trimMat);
    yokeLeft.position.set(-0.15, 0.04, 0);
    const yokeRight = yokeLeft.clone();
    yokeRight.position.x = 0.15;
    yoke.add(yokeBar, yokeLeft, yokeRight);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.1, 1.45), bodyMat);
      wing.position.set(side * 2.05, 1.18, -0.35);
      wing.rotation.y = side * 0.34;
      wing.rotation.z = side * 0.05;
      wing.castShadow = true;

      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.48), accentStripeMat);
      winglet.position.set(side * 3.65, 1.52, -0.92);
      winglet.rotation.z = -side * 0.18;

      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 8),
        side < 0 ? navRedMat : navGreenMat,
      );
      navLight.position.set(side * 3.72, 1.32, -0.88);
      leanGroup.add(wing, winglet, navLight);
    }

    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 1.45, 12), chromeMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 0.96, 1.66, -2.35);
      pod.castShadow = true;
      const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), interiorMat);
      intake.rotation.x = Math.PI / 2;
      intake.position.set(side * 0.96, 1.66, -1.62);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.14, 10), jetCoreMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(side * 0.96, 1.66, -3.08);
      leanGroup.add(pod, intake, exhaust);
    }

    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 1.25), accentStripeMat);
    vFin.position.set(0, 2.38, -3.75);
    vFin.rotation.x = 0.28;
    vFin.castShadow = true;
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.08, 0.72), bodyMat);
    hStab.position.set(0, 3.05, -4.05);
    hStab.castShadow = true;

    const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.75, 8), chromeMat);
    noseStrut.position.set(0, 0.65, 2.55);
    addWheel(0, 0.24, 2.55, 0.24, 0.16, false, false);
    for (const gx of [-1.15, 1.15]) {
      const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.85, 8), chromeMat);
      mainStrut.position.set(gx, 0.72, -0.35);
      leanGroup.add(mainStrut);
      addWheel(gx, 0.28, -0.35, 0.28, 0.22, false, false);
    }
    const landingLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), headlightMat);
    landingLamp.position.set(0, 0.96, 2.66);

    leanGroup.add(
      fuselage,
      nose,
      radome,
      tailCone,
      canopy,
      pilotSeat,
      pilotCushion,
      dash,
      yoke,
      vFin,
      hStab,
      noseStrut,
      landingLamp,
    );

    return {
      group,
      leanGroup,
      wheels,
      headlights: headlightMat,
      tailLights: tailMat,
      seatPos: new THREE.Vector3(0, 0.58, 1.55),
      passengerSeatPos: new THREE.Vector3(0, 0.58, 0.75),
      isMotorcycle: false,
      isJet: true,
      steeringWheel: yoke,
    };
  }

  if (modelId === 'canoe_pirogue' || modelId === 'speedboat_congo' || modelId === 'yacht_fleuve') {
    const isPirogue = modelId === 'canoe_pirogue';
    const isYacht = modelId === 'yacht_fleuve';
    const hullLen = isYacht ? 8.2 : isPirogue ? 5.0 : 5.6;
    const hullW = isYacht ? 2.55 : isPirogue ? 1.05 : 1.95;

    const hullMat = new THREE.MeshPhysicalMaterial({
      color: paintHex,
      roughness: isPirogue ? 0.72 : 0.16,
      metalness: isPirogue ? 0.08 : 0.45,
      clearcoat: isPirogue ? 0.15 : 1.0,
    });
    const teakMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.68 });
    const deckWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28 });

    // Lower keel hull + pointed prow nose
    const mainHull = new THREE.Mesh(
      new THREE.BoxGeometry(hullW, isYacht ? 1.05 : isPirogue ? 0.48 : 0.72, hullLen * 0.72),
      hullMat,
    );
    mainHull.position.set(0, isYacht ? 0.45 : 0.28, -0.35);
    mainHull.castShadow = true;

    const prow = new THREE.Mesh(
      new THREE.ConeGeometry(hullW * 0.52, hullLen * 0.34, 4),
      hullMat,
    );
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.scale.set(1, 1, isYacht ? 0.56 : 0.44);
    prow.position.set(0, isYacht ? 0.48 : 0.3, hullLen * 0.38);
    prow.castShadow = true;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(hullW * 0.84, 0.1, hullLen * 0.65),
      isPirogue ? teakMat : isYacht ? teakMat : deckWhiteMat,
    );
    deck.position.set(0, isYacht ? 0.98 : isPirogue ? 0.48 : 0.64, -0.32);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), headlightMat);
    lantern.position.set(0, isYacht ? 1.25 : 0.72, hullLen * 0.45);
    const sternLight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), tailMat);
    sternLight.position.set(0, isYacht ? 0.95 : 0.58, -hullLen * 0.38);

    leanGroup.add(mainHull, prow, deck, lantern, sternLight);

    if (isPirogue) {
      for (const bz of [-1.0, 0.1, 1.1]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.86, 0.08, 0.3), teakMat);
        bench.position.set(0, 0.56, bz);
        leanGroup.add(bench);
      }
      const paddle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), teakMat);
      paddle.rotation.x = Math.PI / 2;
      paddle.rotation.z = 0.25;
      paddle.position.set(0.38, 0.62, 0.2);
      leanGroup.add(paddle);
    } else if (isYacht) {
      const salon = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.74, 1.15, 3.3), deckWhiteMat);
      salon.position.set(0, 1.56, -0.2);
      salon.castShadow = true;
      const salonGlass = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.77, 0.56, 2.7), glassMat);
      salonGlass.position.set(0, 1.66, -0.05);
      const flybridge = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.58, 0.45, 1.8), deckWhiteMat);
      flybridge.position.set(0, 2.34, -0.6);
      const radarArch = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.65, 0.75, 0.2), chromeMat);
      radarArch.position.set(0, 2.85, -1.35);
      const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), chromeMat);
      helmWheel.position.set(0, 1.55, 1.2);
      leanGroup.add(salon, salonGlass, flybridge, radarArch, helmWheel);
    } else {
      // Speedboat windshield, captain console & twin outboard engines
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.82, 0.46, 0.16), glassMat);
      windshield.position.set(0, 0.92, 0.95);
      windshield.rotation.x = -0.35;
      const helm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.45), trimMat);
      helm.position.set(0, 0.88, 0.62);
      const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 12), chromeMat);
      helmWheel.position.set(0, 1.05, 0.36);
      for (const ox of [-0.36, 0.36]) {
        const motor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.38), trimMat);
        motor.position.set(ox, 0.55, -hullLen * 0.38);
        leanGroup.add(motor);
      }
      leanGroup.add(windshield, helm, helmWheel);
    }

    return {
      group,
      leanGroup,
      wheels,
      headlights: headlightMat,
      tailLights: tailMat,
      seatPos: new THREE.Vector3(0, isYacht ? 0.55 : isPirogue ? 0.18 : 0.28, isYacht ? 0.5 : -0.15),
      passengerSeatPos: new THREE.Vector3(0, isYacht ? 0.55 : 0.22, -0.7),
      isMotorcycle: false,
      isBoat: true,
    };
  }

  // Sculpted 4-Wheel Vehicle Proportions across Everyday, Luxury & Hypercar Tiers
  const w = isBus || isTruck
    ? 2.38
    : isHypercar
      ? 2.26
      : isSupercar
        ? 2.18
        : isLuxury
          ? 2.16
          : isPickup || isSuv
            ? 2.1
            : isSports
              ? 2.08
              : isLimo
                ? 2.04
                : 1.98;
  const len = isLimo
    ? 6.75
    : isBus
      ? 6.65
      : isTruck
        ? 6.05
        : isLuxury
          ? 5.36
          : isPickup
            ? 5.15
            : isHypercar
              ? 4.92
              : isSupercar
                ? 4.74
                : isVan
                  ? 4.65
                  : isSports
                    ? 4.62
                    : isSuv
                      ? 4.55
                      : 4.44;
  const wheelR = isBus || isTruck
    ? 0.43
    : isPickup || isSuv
      ? 0.42
      : isLuxury
        ? 0.39
        : isExotic
          ? 0.38
          : 0.36;
  const wheelW = isBus || isTruck
    ? 0.3
    : isExotic
      ? 0.31
      : isPickup || isSuv || isLuxury
        ? 0.28
        : 0.25;
  const sillY = isBus || isTruck
    ? 0.38
    : isPickup || isSuv
      ? 0.34
      : isHypercar
        ? 0.16
        : isSupercar
          ? 0.18
          : isSports
            ? 0.2
            : 0.25;
  const beltY = isBus
    ? 1.56
    : isVan
      ? 1.38
      : isTruck
        ? 1.32
        : isPickup || isSuv
          ? 1.14
          : isLuxury
            ? 1.04
            : isLimo
              ? 0.96
              : isHypercar
                ? 0.79
                : isSupercar
                  ? 0.82
                  : isSports
                    ? 0.87
                    : 0.94;
  const roofY = isBus
    ? 2.78
    : isTruck
      ? 2.52
      : isVan
        ? 2.32
        : isPickup || isSuv
          ? 1.9
          : isLuxury
            ? 1.68
            : isLimo
              ? 1.62
              : isSports
                ? 1.46
                : isSupercar
                  ? 1.38
                  : isHypercar
                    ? 1.34
                    : 1.6;

  const wx = w / 2 - (isExotic ? 0.12 : 0.14);
  const wz = isTruck
    ? len * 0.31
    : isLimo
      ? len * 0.35
      : isExotic
        ? len * 0.315
        : len * 0.305;
  const useSportWheel = isExotic || isLuxury || isLimo;
  addWheel(-wx, wheelR, wz, wheelR, wheelW, !isBus && !isTruck, useSportWheel);
  addWheel(wx, wheelR, wz, wheelR, wheelW, !isBus && !isTruck, useSportWheel);
  addWheel(-wx, wheelR, -wz, wheelR, wheelW, !isBus && !isTruck, useSportWheel);
  addWheel(wx, wheelR, -wz, wheelR, wheelW, !isBus && !isTruck, useSportWheel);

  // Dark underside floorpan & wheel-well liners so arches stay solid
  const underPan = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.84, 0.16, len * 0.86),
    interiorMat,
  );
  underPan.position.set(0, sillY + 0.08, 0);
  leanGroup.add(underPan);

  const addAngledPart = (
    x: number,
    y1: number,
    z1: number,
    y2: number,
    z2: number,
    partW: number,
    partDepth: number,
    mat: THREE.Material,
    castShadow = false,
  ) => {
    const dy = y2 - y1;
    const dz = z2 - z1;
    const segLen = Math.hypot(dy, dz);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(partW, segLen, partDepth), mat);
    mesh.position.set(x, (y1 + y2) / 2, (z1 + z2) / 2);
    mesh.rotation.x = Math.atan2(dz, dy);
    mesh.castShadow = castShadow;
    leanGroup.add(mesh);
  };

  // Helper: cached beveled ExtrudeGeometry side profile extruded across width
  const buildSculptedShape = (
    cacheKey: string,
    drawShape: (s: THREE.Shape) => void,
    extrudeW: number,
    bevel: number,
    mat: THREE.Material,
    castShadow = true,
  ) => {
    let geo = vehicleBodyGeoCache.get(cacheKey);
    if (!geo) {
      const s = new THREE.Shape();
      drawShape(s);
      const innerW = Math.max(0.32, extrudeW - bevel * 2);
      geo = new THREE.ExtrudeGeometry(s, {
        depth: innerW,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 14,
      });
      geo.translate(0, 0, -innerW / 2);
      geo.rotateY(-Math.PI / 2);
      geo.computeVertexNormals();
      vehicleBodyGeoCache.set(cacheKey, geo);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    leanGroup.add(mesh);
  };

  const halfL = len / 2;
  const archR = wheelR + (isExotic ? 0.065 : 0.085);

  // Sculpted wheel-arch fender flares & aerodynamic carbon/painted side skirts
  for (const ax of [-w / 2 + 0.03, w / 2 - 0.03]) {
    for (const az of [wz, -wz]) {
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(archR, isSuv || isPickup ? 0.068 : 0.04, 8, 18, Math.PI),
        isSuv || isPickup ? claddingMat : isExotic ? carbonMat : trimMat,
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(ax, wheelR, az);
      leanGroup.add(flare);
    }
    const rockerMat = isExotic ? carbonMat : isSuv || isPickup ? claddingMat : trimMat;
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(isSuv || isPickup ? 0.14 : 0.1, isExotic ? 0.065 : 0.085, wz * 2 - archR * 2.02),
      rockerMat,
    );
    rocker.position.set(ax, sillY + 0.02, 0);
    leanGroup.add(rocker);
  }

  // Category-specific smooth curved automotive body profiles
  let cabFrontZ = 0.84;
  let cabBackZ = -1.36;
  let roofFrontZ = 0.34;
  let roofBackZ = -0.9;

  if (isBus) {
    buildSculptedShape('v2_bus', (s) => {
      s.moveTo(-halfL + 0.12, sillY + 0.1);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.12, sillY + 0.06);
      s.quadraticCurveTo(halfL + 0.04, sillY + 0.5, halfL - 0.06, beltY);
      s.lineTo(-halfL + 0.08, beltY);
      s.quadraticCurveTo(-halfL - 0.02, sillY + 0.55, -halfL + 0.12, sillY + 0.1);
      s.closePath();
    }, w, 0.065, bodyMat);
    cabFrontZ = halfL - 0.08;
    cabBackZ = -halfL + 0.08;
    roofFrontZ = halfL - 0.36;
    roofBackZ = -halfL + 0.16;
  } else if (isTruck) {
    const cabRearZ = len * 0.08;
    buildSculptedShape('v2_truck', (s) => {
      s.moveTo(-halfL + 0.1, sillY + 0.14);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.1, sillY + 0.06);
      s.quadraticCurveTo(halfL + 0.02, sillY + 0.45, halfL - 0.08, beltY - 0.04);
      s.quadraticCurveTo(halfL * 0.85, beltY + 0.03, halfL * 0.72, beltY);
      s.lineTo(cabRearZ, beltY);
      s.lineTo(cabRearZ, sillY + 0.36);
      s.lineTo(-halfL, sillY + 0.36);
      s.closePath();
    }, w, 0.06, bodyMat);
    cabFrontZ = halfL * 0.72;
    cabBackZ = cabRearZ + 0.05;
    roofFrontZ = cabFrontZ - 0.24;
    roofBackZ = cabBackZ + 0.05;
  } else if (isVan) {
    buildSculptedShape('v2_van', (s) => {
      s.moveTo(-halfL + 0.08, sillY + 0.1);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.1, sillY + 0.06);
      s.quadraticCurveTo(halfL + 0.04, sillY + 0.45, halfL - 0.16, beltY - 0.12);
      s.quadraticCurveTo(halfL * 0.82, beltY, halfL * 0.66, beltY);
      s.lineTo(-halfL + 0.1, beltY);
      s.quadraticCurveTo(-halfL - 0.02, sillY + 0.52, -halfL + 0.08, sillY + 0.1);
      s.closePath();
    }, w, 0.065, bodyMat);
    cabFrontZ = halfL * 0.66;
    cabBackZ = -halfL + 0.1;
    roofFrontZ = cabFrontZ - 0.48;
    roofBackZ = -halfL + 0.24;
  } else if (isPickup) {
    // Crew-Cab 4x4 Pickup with sculpted muscular fenders + rear bed rails
    const cabEndZ = -0.36;
    buildSculptedShape('v2_pickup', (s) => {
      s.moveTo(-halfL + 0.1, sillY + 0.12);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.1, sillY + 0.08);
      s.quadraticCurveTo(halfL + 0.04, sillY + 0.48, halfL - 0.08, beltY - 0.08);
      s.quadraticCurveTo(1.75, beltY + 0.05, 1.05, beltY);
      s.lineTo(cabEndZ, beltY);
      s.lineTo(cabEndZ - 0.05, beltY - 0.04);
      s.lineTo(-halfL + 0.06, beltY - 0.04);
      s.lineTo(-halfL, sillY + 0.42);
      s.closePath();
    }, w, 0.065, bodyMat);
    cabFrontZ = 1.04;
    cabBackZ = cabEndZ + 0.06;
    roofFrontZ = 0.56;
    roofBackZ = cabEndZ + 0.16;
  } else if (isSuv) {
    buildSculptedShape('v2_suv', (s) => {
      s.moveTo(-halfL + 0.1, sillY + 0.1);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.12, sillY + 0.08);
      s.quadraticCurveTo(halfL + 0.04, sillY + 0.48, halfL - 0.08, beltY - 0.1);
      s.quadraticCurveTo(1.65, beltY + 0.04, 0.96, beltY);
      s.lineTo(-halfL + 0.12, beltY);
      s.quadraticCurveTo(-halfL - 0.02, beltY - 0.34, -halfL + 0.1, sillY + 0.1);
      s.closePath();
    }, w, 0.07, bodyMat);
    cabFrontZ = 0.96;
    cabBackZ = -halfL + 0.16;
    roofFrontZ = 0.44;
    roofBackZ = -halfL + 0.44;
  } else if (isLimo) {
    buildSculptedShape('v2_limo', (s) => {
      s.moveTo(-halfL + 0.12, sillY + 0.1);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.12, sillY + 0.05);
      s.quadraticCurveTo(halfL + 0.04, sillY + 0.36, halfL - 0.1, beltY - 0.12);
      s.quadraticCurveTo(halfL - 0.72, beltY + 0.02, 1.56, beltY);
      s.lineTo(-2.12, beltY);
      s.quadraticCurveTo(-halfL + 0.45, beltY + 0.02, -halfL + 0.08, beltY - 0.06);
      s.lineTo(-halfL, sillY + 0.42);
      s.closePath();
    }, w, 0.07, bodyMat);
    cabFrontZ = 1.54;
    cabBackZ = -2.1;
    roofFrontZ = 1.04;
    roofBackZ = -1.66;
  } else if (isLuxury) {
    // Stately Coachbuilt Grand Saloon silhouette
    buildSculptedShape('v2_luxury', (s) => {
      s.moveTo(-halfL + 0.12, sillY + 0.09);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.1, sillY + 0.05);
      s.lineTo(halfL, sillY + 0.48);
      s.lineTo(halfL - 0.06, beltY - 0.04);
      s.quadraticCurveTo(1.85, beltY + 0.03, 0.92, beltY);
      s.lineTo(-1.58, beltY);
      s.quadraticCurveTo(-halfL + 0.45, beltY - 0.03, -halfL + 0.06, beltY - 0.14);
      s.lineTo(-halfL, sillY + 0.38);
      s.closePath();
    }, w, 0.075, bodyMat);
    cabFrontZ = 0.9;
    cabBackZ = -1.56;
    roofFrontZ = 0.38;
    roofBackZ = -1.1;
  } else if (isHypercar) {
    // Ground-hugging sculpted Le Mans / Hypercar aero silhouette
    buildSculptedShape('v2_hypercar', (s) => {
      s.moveTo(-halfL + 0.08, sillY + 0.06);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.06, sillY + 0.02);
      s.quadraticCurveTo(halfL + 0.06, sillY + 0.22, halfL - 0.26, beltY - 0.18);
      s.quadraticCurveTo(halfL * 0.56, beltY + 0.07, 0.92, beltY + 0.02);
      s.lineTo(-1.12, beltY + 0.05);
      s.quadraticCurveTo(-halfL + 0.52, beltY + 0.08, -halfL + 0.06, beltY - 0.04);
      s.lineTo(-halfL, sillY + 0.28);
      s.closePath();
    }, w, 0.08, bodyMat);
    cabFrontZ = 0.96;
    cabBackZ = -1.06;
    roofFrontZ = 0.24;
    roofBackZ = -0.62;
  } else if (isSupercar) {
    // Mid-engine wedge supercar silhouette with tall rear haunches
    buildSculptedShape('v2_supercar', (s) => {
      s.moveTo(-halfL + 0.1, sillY + 0.07);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.08, sillY + 0.02);
      s.quadraticCurveTo(halfL + 0.05, sillY + 0.24, halfL - 0.22, beltY - 0.16);
      s.quadraticCurveTo(1.55, beltY + 0.05, 0.92, beltY);
      s.lineTo(-1.12, beltY + 0.06);
      s.quadraticCurveTo(-halfL + 0.45, beltY + 0.05, -halfL + 0.06, beltY - 0.06);
      s.lineTo(-halfL, sillY + 0.3);
      s.closePath();
    }, w, 0.075, bodyMat);
    cabFrontZ = 0.92;
    cabBackZ = -1.08;
    roofFrontZ = 0.22;
    roofBackZ = -0.62;
  } else if (isSports) {
    // Sleek GT Sports Coupe silhouette
    buildSculptedShape('v2_sports', (s) => {
      s.moveTo(-halfL + 0.1, sillY + 0.08);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.1, sillY + 0.03);
      s.quadraticCurveTo(halfL + 0.05, sillY + 0.28, halfL - 0.16, beltY - 0.14);
      s.quadraticCurveTo(1.58, beltY + 0.05, 0.86, beltY);
      s.lineTo(-1.32, beltY + 0.02);
      s.quadraticCurveTo(-halfL + 0.42, beltY, -halfL + 0.06, beltY - 0.06);
      s.lineTo(-halfL, sillY + 0.34);
      s.closePath();
    }, w, 0.075, bodyMat);
    cabFrontZ = 0.84;
    cabBackZ = -1.3;
    roofFrontZ = 0.22;
    roofBackZ = -0.82;
  } else {
    // Curved Aerodynamic Sedan / Taxi silhouette
    buildSculptedShape('v2_sedan', (s) => {
      s.moveTo(-halfL + 0.12, sillY + 0.09);
      s.lineTo(-wz - archR, sillY);
      s.absarc(-wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(wz - archR, sillY);
      s.absarc(wz, wheelR, archR, Math.PI, 0, true);
      s.lineTo(halfL - 0.12, sillY + 0.04);
      s.quadraticCurveTo(halfL + 0.04, sillY + 0.34, halfL - 0.1, beltY - 0.13);
      s.quadraticCurveTo(1.52, beltY + 0.04, 0.86, beltY);
      s.lineTo(-1.36, beltY);
      s.quadraticCurveTo(-halfL + 0.38, beltY, -halfL + 0.08, beltY - 0.06);
      s.lineTo(-halfL, sillY + 0.4);
      s.closePath();
    }, w, 0.07, bodyMat);
    cabFrontZ = 0.84;
    cabBackZ = -1.36;
    roofFrontZ = 0.34;
    roofBackZ = -0.9;
  }

  // Wraparound Front/Rear Bumpers, Splitters, Diffusers, Grilles & Exhausts
  const bumperY = sillY + (isExotic ? 0.12 : 0.16);
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.04, isExotic ? 0.14 : 0.2, 0.18),
    isTruck ? chromeMat : isExotic ? carbonMat : trimMat,
  );
  frontBumper.position.set(0, bumperY, halfL + 0.02);
  const frontSplitter = new THREE.Mesh(
    new THREE.BoxGeometry(w * (isExotic ? 1.02 : 0.92), 0.055, isExotic ? 0.26 : 0.16),
    isSovereignHyper ? goldMat : isExotic ? carbonMat : claddingMat,
  );
  frontSplitter.position.set(0, sillY + 0.015, halfL + (isExotic ? 0.08 : 0.02));

  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.04, isExotic ? 0.16 : 0.22, 0.2),
    isExotic ? carbonMat : trimMat,
  );
  rearBumper.position.set(0, bumperY, -halfL - 0.02);
  leanGroup.add(frontBumper, frontSplitter, rearBumper);

  // Rear exhausts + aerodynamic diffuser fins
  if (isExotic || isLuxury) {
    const exhaustOffsets = isSupercar || isHypercar ? [-0.28, -0.1, 0.1, 0.28] : [-w * 0.34, w * 0.34];
    for (const ex of exhaustOffsets) {
      const tip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.054, 0.2, 10),
        isSovereignHyper ? goldMat : chromeMat,
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, sillY + 0.08, -halfL - 0.08);
      leanGroup.add(tip);
    }
    for (const dx of [-0.54, -0.18, 0.18, 0.54]) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.16, 0.22),
        isSovereignHyper ? goldMat : carbonMat,
      );
      fin.position.set(dx, sillY + 0.06, -halfL - 0.07);
      leanGroup.add(fin);
    }
  } else {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.24, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-w * 0.3, sillY + 0.04, -halfL - 0.06);
    leanGroup.add(exhaust);
  }

  // Front Radiator Grille + Badges
  const grilleY = isBus ? sillY + 0.38 : isTruck ? beltY - 0.26 : isExotic ? sillY + 0.18 : beltY - 0.22;
  const grilleW = isBus || isTruck ? w * 0.56 : isLuxury ? w * 0.38 : isExotic ? w * 0.62 : w * 0.46;
  const grilleH = isTruck ? 0.42 : isLuxury ? 0.44 : isExotic ? 0.16 : 0.21;
  const grilleBox = new THREE.Mesh(new THREE.BoxGeometry(grilleW, grilleH, 0.08), interiorMat);
  grilleBox.position.set(0, grilleY, halfL + 0.01);
  leanGroup.add(grilleBox);

  if (isLuxury) {
    // Iconic vertical chrome/gold Parthenon waterfall grille + two-tone silver bonnet + gold Spirit ornament
    for (let gx = -0.34; gx <= 0.341; gx += 0.085) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, grilleH * 0.94, 0.095), chromeMat);
      bar.position.set(gx, grilleY, halfL + 0.025);
      leanGroup.add(bar);
    }
    const grilleArch = new THREE.Mesh(new THREE.BoxGeometry(grilleW + 0.06, 0.05, 0.1), chromeMat);
    grilleArch.position.set(0, grilleY + grilleH / 2 + 0.02, halfL + 0.025);
    const hoodCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.04, halfL - cabFrontZ - 0.05), twoToneSilverMat);
    hoodCap.position.set(0, beltY + 0.01, (halfL + cabFrontZ) / 2);
    const spiritOrnament = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 8), goldMat);
    spiritOrnament.position.set(0, beltY + 0.06, halfL - 0.12);
    leanGroup.add(grilleArch, hoodCap, spiritOrnament);
  } else {
    for (const sy of [-grilleH * 0.26, 0, grilleH * 0.26]) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(grilleW * 0.94, 0.022, 0.09),
        isExotic ? (isSovereignHyper ? goldMat : carbonMat) : chromeMat,
      );
      slat.position.set(0, grilleY + sy, halfL + 0.02);
      leanGroup.add(slat);
    }
  }

  const frontEmblem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12),
    isSovereignHyper || isLuxury ? goldMat : chromeMat,
  );
  frontEmblem.rotation.x = Math.PI / 2;
  frontEmblem.position.set(0, isExotic ? beltY - 0.12 : grilleY + 0.02, halfL + 0.045);
  leanGroup.add(frontEmblem);

  // Front & rear Congolese license plates
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.03), plateMat);
  fPlate.position.set(0, bumperY + 0.02, halfL + 0.12);
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.03), plateMat);
  rPlate.position.set(0, isTruck ? bumperY + 0.02 : beltY - 0.2, -halfL - 0.11);
  leanGroup.add(fPlate, rPlate);

  // Side door handles, character creases & aero intakes
  if (!isBus) {
    for (const side of [-1, 1]) {
      const hX = side * (w / 2 + 0.018);
      const handleMat = isSovereignHyper || isLuxury ? goldMat : chromeMat;
      const handleFront = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.036, 0.16), handleMat);
      handleFront.position.set(hX, beltY - 0.09, 0.2);
      leanGroup.add(handleFront);
      if (!isTruck && !isVan && !isExotic) {
        const handleRear = handleFront.clone();
        handleRear.position.z = -0.68;
        leanGroup.add(handleRear);
      }
      if (isSupercar || isHypercar) {
        // Sculpted deep carbon/gold side air-intake scoop
        const intakePocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.72), interiorMat);
        intakePocket.position.set(side * (w / 2 - 0.01), sillY + 0.28, -0.28);
        const intakeBlade = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.28, 0.12),
          isSovereignHyper ? goldMat : carbonMat,
        );
        intakeBlade.position.set(side * (w / 2 + 0.025), sillY + 0.28, -0.04);
        intakeBlade.rotation.y = side * 0.24;
        leanGroup.add(intakePocket, intakeBlade);
      } else {
        const sideRub = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.045, len * 0.56),
          isLuxury || isLimo ? chromeMat : claddingMat,
        );
        sideRub.position.set(side * (w / 2 + 0.004), sillY + 0.24, -0.05);
        leanGroup.add(sideRub);
      }
    }
  }

  let seatPos = new THREE.Vector3(-0.42, -0.06, -0.06);
  let passengerSeatPos = new THREE.Vector3(0.42, -0.06, -0.22);
  let steeringWheel: THREE.Object3D | undefined;

  const addDriverCockpit = (sx: number, sy: number, sz: number) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.11), seatMat);
    seatBack.position.set(sx, sy + 0.3, sz - 0.2);
    seatBack.rotation.x = -0.18;
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.42), seatMat);
    seatCushion.position.set(sx, sy + 0.04, sz);
    const passBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.11), seatMat);
    passBack.position.set(-sx, sy + 0.3, sz - 0.32);
    passBack.rotation.x = -0.18;
    const passCushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.42), seatMat);
    passCushion.position.set(-sx, sy + 0.04, sz - 0.12);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.2, 0.28), interiorMat);
    dash.position.set(0, sy + 0.32, sz + 0.54);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(sx, sy + 0.42, sz + 0.36);
    wheelGroup.rotation.x = -0.55;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.022, 8, 16),
      isSovereignHyper ? goldMat : trimMat,
    );
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.026, 0.02), trimMat);
    wheelGroup.add(rim, spoke);
    leanGroup.add(seatBack, seatCushion, passBack, passCushion, dash, wheelGroup);
    steeringWheel = wheelGroup;
  };

  // Sculpted Curved Cabin Greenhouse Shell (tumblehome-beveled ExtrudeGeometry glass + curved roof cap)
  const cabTopW = isBus || isTruck ? w * 0.94 : isExotic ? w * 0.68 : w * 0.76;
  const cabBotW = isBus || isTruck ? w * 0.96 : isExotic ? w * 0.82 : w * 0.88;
  const cabH = roofY - beltY;
  const roofLen = roofFrontZ - roofBackZ;
  const roofCenterZ = (roofFrontZ + roofBackZ) / 2;
  const cabinCacheKey = `cab2_${isBus ? 'bus' : isTruck ? 'truck' : isVan ? 'van' : isPickup ? 'pickup' : isSuv ? 'suv' : isLimo ? 'limo' : isLuxury ? 'luxury' : isHypercar ? 'hyper' : isSupercar ? 'super' : isSports ? 'sports' : 'sedan'}`;

  buildSculptedShape(
    cabinCacheKey,
    (s) => {
      s.moveTo(cabBackZ, beltY + 0.01);
      s.lineTo(cabFrontZ, beltY + 0.01);
      s.quadraticCurveTo(
        (cabFrontZ + roofFrontZ) * 0.52,
        beltY + cabH * 0.68,
        roofFrontZ,
        roofY - 0.03,
      );
      s.quadraticCurveTo(roofCenterZ, roofY + 0.04, roofBackZ, roofY - 0.03);
      s.quadraticCurveTo(
        (cabBackZ + roofBackZ) * 0.52,
        beltY + cabH * 0.66,
        cabBackZ,
        beltY + 0.01,
      );
      s.closePath();
    },
    cabBotW,
    Math.min(0.14, (cabBotW - cabTopW) * 0.65 + 0.045),
    glassMat,
    false,
  );

  const roofMat = isLuxury ? twoToneSilverMat : isSovereignHyper ? carbonMat : bodyMat;
  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(cabTopW, 0.08, roofLen), roofMat);
  roofMesh.position.set(0, roofY, roofCenterZ);
  roofMesh.castShadow = true;
  leanGroup.add(roofMesh);

  if (isTruck) {
    const cabBackWall = new THREE.Mesh(new THREE.BoxGeometry(cabBotW, cabH, 0.1), bodyMat);
    cabBackWall.position.set(0, beltY + cabH / 2, cabBackZ);
    leanGroup.add(cabBackWall);
  }

  // Flush A/B/C Pillars & Aerodynamic Side Wing Mirrors
  for (const side of [-1, 1]) {
    const pxMid = side * ((cabTopW + cabBotW) * 0.25 - 0.04);
    const pillarMat = isExotic ? carbonMat : isLuxury ? chromeMat : bodyMat;
    addAngledPart(pxMid, beltY, cabFrontZ, roofY - 0.02, roofFrontZ, 0.08, 0.09, pillarMat, true);
    addAngledPart(pxMid, beltY, cabBackZ, roofY - 0.02, roofBackZ, 0.09, 0.11, pillarMat, true);
    if (isBus) {
      for (const bz of [-len * 0.22, 0, len * 0.22]) {
        addAngledPart(pxMid, beltY, bz, roofY - 0.02, bz, 0.09, 0.13, bodyMat, true);
      }
    } else if (isLimo) {
      for (const bz of [-0.95, 0.05, 0.8]) {
        addAngledPart(pxMid, beltY, bz, roofY - 0.02, bz, 0.09, 0.11, chromeMat, true);
      }
    } else if (!isTruck) {
      addAngledPart(pxMid, beltY, roofCenterZ + 0.05, roofY - 0.02, roofCenterZ + 0.05, 0.075, 0.09, trimMat, true);
    }

    const mirrorHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.095, 0.18),
      isExotic ? (isSovereignHyper ? goldMat : carbonMat) : isLuxury ? chromeMat : bodyMat,
    );
    mirrorHousing.position.set(side * (w / 2 + 0.09), beltY + 0.1, cabFrontZ - 0.16);
    leanGroup.add(mirrorHousing);
  }

  // Category-Specific Details, Cockpit Calibration & Aero Features
  if (isBus) {
    const destSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.22, 0.08),
      new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#f59e0b', emissiveIntensity: 0.75 }),
    );
    destSign.position.set(0, roofY - 0.14, roofFrontZ + 0.05);
    leanGroup.add(destSign);
    for (const bz of [-1.4, 1.4]) {
      const acPod = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.24, 1.4),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }),
      );
      acPod.position.set(0, roofY + 0.14, bz);
      leanGroup.add(acPod);
    }
    seatPos = new THREE.Vector3(-0.62, 0.62, len / 2 - 1.15);
    passengerSeatPos = new THREE.Vector3(0.62, 0.62, len / 2 - 1.35);
    addDriverCockpit(seatPos.x, beltY - 0.04, seatPos.z + 0.1);
  } else if (isTruck) {
    seatPos = new THREE.Vector3(-0.56, 0.52, len * 0.22);
    passengerSeatPos = new THREE.Vector3(0.56, 0.52, len * 0.22 - 0.14);
    addDriverCockpit(seatPos.x, beltY - 0.05, seatPos.z + 0.12);
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.98, 2.02, len * 0.58),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 }),
    );
    cargo.position.set(0, sillY + 1.36, -len * 0.2);
    cargo.castShadow = true;
    const rearSafety = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.12, 0.06), tailMat);
    rearSafety.position.set(0, sillY + 0.42, -halfL - 0.04);
    leanGroup.add(cargo, rearSafety);
    for (const sx of [-w * 0.46, w * 0.46]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 8), chromeMat);
      stack.position.set(sx, 1.95, len * 0.1);
      leanGroup.add(stack);
    }
  } else if (isVan) {
    for (const rz of [-1.2, 0.0, 0.9]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(cabTopW * 0.92, 0.05, 0.08), trimMat);
      bar.position.set(0, roofY + 0.07, rz);
      leanGroup.add(bar);
    }
    seatPos = new THREE.Vector3(-0.44, 0.44, 0.54);
    passengerSeatPos = new THREE.Vector3(0.44, 0.44, 0.42);
    addDriverCockpit(seatPos.x, beltY - 0.06, seatPos.z + 0.08);
  } else if (isPickup) {
    // Open rear cargo bed liner, chrome sport rollbar & side running boards
    const bedLiner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.12, 2.04), claddingMat);
    bedLiner.position.set(0, beltY - 0.2, -1.46);
    const rollBarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, w * 0.84, 8), chromeMat);
    rollBarTop.rotation.z = Math.PI / 2;
    rollBarTop.position.set(0, roofY - 0.05, -0.52);
    leanGroup.add(bedLiner, rollBarTop);
    for (const rx of [-w * 0.4, w * 0.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, roofY - beltY + 0.08, 8), chromeMat);
      post.position.set(rx, (roofY + beltY) / 2, -0.52);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 1.9), claddingMat);
      step.position.set(rx < 0 ? -w / 2 - 0.06 : w / 2 + 0.06, sillY - 0.04, 0.1);
      leanGroup.add(post, step);
    }
    seatPos = new THREE.Vector3(-0.44, 0.14, 0.24);
    passengerSeatPos = new THREE.Vector3(0.44, 0.14, 0.1);
    addDriverCockpit(seatPos.x, beltY - 0.22, seatPos.z + 0.08);
  } else if (isSuv) {
    for (const rx of [-cabTopW * 0.42, cabTopW * 0.42]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, roofLen * 0.88), chromeMat);
      rail.position.set(rx, roofY + 0.08, roofCenterZ);
      leanGroup.add(rail);
    }
    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), tireMat);
    spareTire.rotation.x = Math.PI / 2;
    spareTire.position.set(0, beltY - 0.2, -halfL - 0.1);
    const spareCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.24, 12), bodyMat);
    spareCap.rotation.x = Math.PI / 2;
    spareCap.position.set(0, beltY - 0.2, -halfL - 0.1);
    leanGroup.add(spareTire, spareCap);

    seatPos = new THREE.Vector3(-0.44, 0.14, -0.06);
    passengerSeatPos = new THREE.Vector3(0.44, 0.14, -0.2);
    addDriverCockpit(seatPos.x, beltY - 0.24, seatPos.z + 0.08);
  } else if (isLimo) {
    // Presidential DRC fender flag masts + rear passenger lounge seating
    for (const fx of [-w * 0.44, w * 0.44]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 6), chromeMat);
      mast.position.set(fx, beltY + 0.18, halfL - 0.32);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.14, 0.22),
        new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.25 }),
      );
      flag.position.set(fx, beltY + 0.31, halfL - 0.41);
      leanGroup.add(mast, flag);
    }
    const loungeSeat = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.44, 0.52), seatMat);
    loungeSeat.position.set(0, beltY - 0.22, -1.35);
    leanGroup.add(loungeSeat);
    seatPos = new THREE.Vector3(-0.42, -0.06, 0.85);
    passengerSeatPos = new THREE.Vector3(0.42, -0.06, -1.2);
    addDriverCockpit(seatPos.x, beltY - 0.24, seatPos.z + 0.08);
  } else if (isLuxury) {
    // Luxury VIP rear lounge bench + chrome window beltline
    const loungeSeat = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.46, 0.52), seatMat);
    loungeSeat.position.set(0, beltY - 0.24, -0.92);
    leanGroup.add(loungeSeat);
    seatPos = new THREE.Vector3(-0.45, -0.02, 0.04);
    passengerSeatPos = new THREE.Vector3(0.45, -0.02, -0.82);
    addDriverCockpit(seatPos.x, beltY - 0.24, seatPos.z + 0.08);
  } else if (isSports) {
    // Active Carbon Ducktail GT Wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.06, 0.28), carbonMat);
    wing.position.set(0, beltY + 0.12, -halfL + 0.24);
    for (const wxPos of [-0.52, 0.52]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), carbonMat);
      strut.position.set(wxPos, beltY + 0.06, -halfL + 0.24);
      leanGroup.add(strut);
    }
    leanGroup.add(wing);
    seatPos = new THREE.Vector3(-0.44, -0.22, -0.18);
    passengerSeatPos = new THREE.Vector3(0.44, -0.22, -0.28);
    addDriverCockpit(seatPos.x, beltY - 0.26, seatPos.z + 0.08);
  } else if (isSupercar || isHypercar) {
    // Visible Twin-Bank V10/V12 Mid-Engine under Clear Glass Louvers + Swan-Neck GT Wing + Dorsal Roof Scoop
    const engineBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.22, 0.92),
      isSovereignHyper ? goldMat : chromeMat,
    );
    engineBlock.position.set(0, beltY - 0.04, -1.52);
    for (const bx of [-0.24, 0.24]) {
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.09, 0.84),
        isSovereignHyper ? goldMat : isDiamondHyper ? drlMat : tailMat,
      );
      cover.position.set(bx, beltY + 0.08, -1.52);
      leanGroup.add(cover);
    }
    const engineGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 1.02), glassMat);
    engineGlass.position.set(0, beltY + 0.16, -1.52);
    leanGroup.add(engineBlock, engineGlass);

    if (isHypercar) {
      // Sculpted dorsal roof air-scoop + central fin
      const scoop = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.92),
        isSovereignHyper ? goldMat : carbonMat,
      );
      scoop.position.set(0, roofY + 0.08, -0.35);
      const sharkFin = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.22, 0.82),
        isSovereignHyper ? goldMat : bodyMat,
      );
      sharkFin.position.set(0, beltY + 0.26, -1.36);
      leanGroup.add(scoop, sharkFin);
    }

    // Swan-neck carbon/gold active rear aero wing + side endplates
    const wingBlade = new THREE.Mesh(
      new THREE.BoxGeometry(w * (isHypercar ? 1.04 : 0.96), 0.06, isHypercar ? 0.38 : 0.3),
      isSovereignHyper ? carbonMat : carbonMat,
    );
    wingBlade.position.set(0, beltY + (isHypercar ? 0.48 : 0.38), -halfL + 0.16);
    wingBlade.rotation.x = 0.08;
    wingBlade.castShadow = true;
    leanGroup.add(wingBlade);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, isHypercar ? 0.46 : 0.36, 0.2),
        isSovereignHyper ? goldMat : carbonMat,
      );
      pylon.position.set(side * 0.42, beltY + 0.24, -halfL + 0.22);
      const endplate = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.24, 0.44),
        isSovereignHyper ? goldMat : bodyMat,
      );
      endplate.position.set(side * w * (isHypercar ? 0.52 : 0.48), beltY + (isHypercar ? 0.46 : 0.36), -halfL + 0.16);
      leanGroup.add(pylon, endplate);

      if (isHypercar) {
        // Front fender aero dive-planes (canards) & Sovereign gold side aero blades
        const canard = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.035, 0.28),
          isSovereignHyper ? goldMat : carbonMat,
        );
        canard.position.set(side * (w / 2 + 0.03), sillY + 0.24, halfL - 0.32);
        canard.rotation.z = side * 0.18;
        leanGroup.add(canard);
      }
    }

    seatPos = new THREE.Vector3(-0.44, isHypercar ? -0.34 : -0.3, -0.14);
    passengerSeatPos = new THREE.Vector3(0.44, isHypercar ? -0.34 : -0.3, -0.24);
    addDriverCockpit(seatPos.x, beltY - 0.26, seatPos.z + 0.08);
  } else {
    // Sedan / Taxi subtle rear trunk lip spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.05, 0.16), isTaxi ? trimMat : bodyMat);
    spoiler.position.set(0, beltY + 0.02, -halfL + 0.18);
    leanGroup.add(spoiler);

    seatPos = new THREE.Vector3(-0.42, -0.06, -0.06);
    passengerSeatPos = new THREE.Vector3(0.42, -0.06, -0.2);
    addDriverCockpit(seatPos.x, beltY - 0.24, seatPos.z + 0.08);
  }

  // Taxi iconic blue waist stripe & aerodynamic TAXI roof light
  if (isTaxi) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.02, 0.13, len * 0.82),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4 }),
    );
    stripe.position.set(0, beltY - 0.16, -0.04);
    const taxiBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.34), trimMat);
    taxiBase.position.set(0, roofY + 0.06, 0.05);
    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.18, 0.26),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#eab308', emissiveIntensity: 0.85 }),
    );
    taxiSign.position.set(0, roofY + 0.17, 0.05);
    leanGroup.add(stripe, taxiBase, taxiSign);
  }

  // Dual-Projector LED Headlights, Glowing DRL Signatures & Full-Width Rear Light Bars
  const lightY = isBus ? sillY + 0.38 : isTruck ? beltY - 0.26 : isExotic ? sillY + 0.3 : beltY - 0.18;
  for (const side of [-1, 1]) {
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), interiorMat);
    hlHousing.position.set(side * w * 0.34, lightY, halfL - 0.01);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.085), headlightMat);
    hl.position.set(side * w * 0.34, lightY, halfL + 0.01);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.032, 0.095), drlMat);
    drl.position.set(side * w * 0.34, lightY + (isExotic ? -0.06 : 0.06), halfL + 0.018);
    const fTurn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.085), amberSignalMat);
    fTurn.position.set(side * (w * 0.44), lightY, halfL - 0.01);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), tailMat);
    tl.position.set(side * w * 0.34, lightY + 0.04, -halfL - 0.02);
    const rTurn = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.085), amberSignalMat);
    rTurn.position.set(side * w * 0.4, lightY - 0.05, -halfL - 0.02);

    leanGroup.add(hlHousing, hl, drl, fTurn, tl, rTurn);
  }

  if (isExotic || isLuxury) {
    // Sleek full-width signature LED rear light bar across the tail
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.045, 0.085), tailMat);
    lightBar.position.set(0, lightY + 0.05, -halfL - 0.022);
    leanGroup.add(lightBar);
  }

  return {
    group,
    leanGroup,
    wheels,
    headlights: headlightMat,
    tailLights: tailMat,
    seatPos,
    passengerSeatPos,
    isMotorcycle: false,
    steeringWheel,
  };
}
