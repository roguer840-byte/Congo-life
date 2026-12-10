import * as THREE from 'three';
import type { CityDefinition, GraphicsQuality } from '../shared/types';
import {
  createDetailedPalmTree,
  createFacadeTexture,
  createRiverResortComplex,
  createRoofTexture,
  createVehicleMesh,
} from './models3d';

export type StreetVendorVariant = 'produce' | 'grill' | 'cloth' | 'drinks';

export interface StreetVendorSpot {
  id: string;
  sellerName: string;
  variant: StreetVendorVariant;
  x: number;
  z: number;
  rotY: number;
  vendorX: number;
  vendorZ: number;
  vendorYaw: number;
}

export const STREET_VENDOR_SPOTS: StreetVendorSpot[] = [
  { id: 'sv_1', sellerName: 'Mama Bébé', variant: 'produce', x: -6.2, z: 6.7, rotY: Math.PI, vendorX: -6.2, vendorZ: 7.9, vendorYaw: Math.PI },
  { id: 'sv_2', sellerName: 'Tonton Freddy', variant: 'grill', x: 6.2, z: 6.7, rotY: Math.PI, vendorX: 6.2, vendorZ: 7.9, vendorYaw: Math.PI },
  { id: 'sv_3', sellerName: 'Mama Antoinette', variant: 'cloth', x: -26.0, z: -6.7, rotY: 0, vendorX: -26.0, vendorZ: -7.9, vendorYaw: 0 },
  { id: 'sv_4', sellerName: 'Petit Jean', variant: 'drinks', x: -6.2, z: -6.7, rotY: 0, vendorX: -6.2, vendorZ: -7.9, vendorYaw: 0 },
  { id: 'sv_5', sellerName: 'Mama Sylvie', variant: 'produce', x: 6.2, z: -6.7, rotY: 0, vendorX: 6.2, vendorZ: -7.9, vendorYaw: 0 },
  { id: 'sv_6', sellerName: 'Chef Tresor', variant: 'grill', x: 26.0, z: -6.7, rotY: 0, vendorX: 26.0, vendorZ: -7.9, vendorYaw: 0 },
  { id: 'sv_7', sellerName: 'Tantine Bijou', variant: 'cloth', x: -28.0, z: 6.7, rotY: Math.PI, vendorX: -28.0, vendorZ: 7.9, vendorYaw: Math.PI },
  { id: 'sv_8', sellerName: 'Papa Serge', variant: 'drinks', x: 28.0, z: 6.7, rotY: Math.PI, vendorX: 28.0, vendorZ: 7.9, vendorYaw: Math.PI },
  { id: 'sv_9', sellerName: 'Mama Clarisse', variant: 'produce', x: -9.7, z: 16.0, rotY: -Math.PI / 2, vendorX: -8.5, vendorZ: 16.0, vendorYaw: -Math.PI / 2 },
  { id: 'sv_10', sellerName: 'Frère Kevin', variant: 'drinks', x: 9.7, z: 16.0, rotY: Math.PI / 2, vendorX: 8.5, vendorZ: 16.0, vendorYaw: Math.PI / 2 },
  { id: 'sv_11', sellerName: 'Mama Micheline', variant: 'grill', x: -9.7, z: -15.0, rotY: -Math.PI / 2, vendorX: -8.5, vendorZ: -15.0, vendorYaw: -Math.PI / 2 },
  { id: 'sv_12', sellerName: 'Tata Hortense', variant: 'cloth', x: 9.7, z: -15.0, rotY: Math.PI / 2, vendorX: 8.5, vendorZ: -15.0, vendorYaw: Math.PI / 2 },
  { id: 'sv_13', sellerName: 'Mama Joséphine', variant: 'produce', x: -28.0, z: -35.2, rotY: Math.PI, vendorX: -28.0, vendorZ: -34.0, vendorYaw: Math.PI },
  { id: 'sv_14', sellerName: 'Papa Blaise', variant: 'grill', x: 28.0, z: 35.2, rotY: 0, vendorX: 28.0, vendorZ: 34.0, vendorYaw: 0 },
  // New West District, Stadium & Corniche Waterfront Stalls
  { id: 'sv_15', sellerName: 'Mama Bernadette', variant: 'produce', x: -88.2, z: -26.0, rotY: -Math.PI / 2, vendorX: -87.0, vendorZ: -26.0, vendorYaw: -Math.PI / 2 },
  { id: 'sv_16', sellerName: 'Papa Gaston', variant: 'grill', x: -88.2, z: 26.0, rotY: -Math.PI / 2, vendorX: -87.0, vendorZ: 26.0, vendorYaw: -Math.PI / 2 },
  { id: 'sv_17', sellerName: 'Tantine Solange', variant: 'drinks', x: -56.0, z: -15.0, rotY: Math.PI / 2, vendorX: -57.2, vendorZ: -15.0, vendorYaw: Math.PI / 2 },
  { id: 'sv_18', sellerName: 'Frère Christian', variant: 'cloth', x: -72.0, z: -6.7, rotY: 0, vendorX: -72.0, vendorZ: -7.9, vendorYaw: 0 },
  // New East District & Marina Stalls
  { id: 'sv_19', sellerName: 'Mama Monique', variant: 'cloth', x: 88.2, z: 26.0, rotY: Math.PI / 2, vendorX: 87.0, vendorZ: 26.0, vendorYaw: Math.PI / 2 },
  { id: 'sv_20', sellerName: 'Chef Laurent', variant: 'drinks', x: 88.2, z: -26.0, rotY: Math.PI / 2, vendorX: 87.0, vendorZ: -26.0, vendorYaw: Math.PI / 2 },
  { id: 'sv_21', sellerName: 'Mama Odette', variant: 'produce', x: 72.0, z: 6.7, rotY: Math.PI, vendorX: 72.0, vendorZ: 7.9, vendorYaw: Math.PI },
  { id: 'sv_22', sellerName: 'Papa Nestor', variant: 'grill', x: 10.0, z: -76.2, rotY: 0, vendorX: 10.0, vendorZ: -77.4, vendorYaw: 0 },
  { id: 'sv_23', sellerName: 'Tantine Nathalie', variant: 'drinks', x: -34.0, z: -76.2, rotY: 0, vendorX: -34.0, vendorZ: -77.4, vendorYaw: 0 },
  { id: 'sv_24', sellerName: 'Petit Emmanuel', variant: 'produce', x: 56.0, z: -76.2, rotY: 0, vendorX: 56.0, vendorZ: -77.4, vendorYaw: 0 },
];

// Deterministic pseudo-random helper for consistent city neighborhoods
function hash2d(x: number, z: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function createStreetVendorStall(
  variant: StreetVendorVariant,
  awningTex: THREE.CanvasTexture,
  quality: GraphicsQuality,
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });

  // Stall table top & 4 legs
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.15), woodMat);
  top.position.y = 0.86;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const [lx, lz] of [
    [-0.98, -0.44],
    [0.98, -0.44],
    [-0.98, 0.44],
    [0.98, 0.44],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 0.08), woodMat);
    leg.position.set(lx, 0.42, lz);
    g.add(leg);
  }

  // Striped colorful wax apron cloth draped on street-facing front
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.56),
    new THREE.MeshStandardMaterial({ map: awningTex, side: THREE.DoubleSide, roughness: 0.72 }),
  );
  apron.position.set(0, 0.55, 0.59);
  g.add(apron);

  // Market parasol umbrella
  const umbrellaColors: Record<StreetVendorVariant, string> = {
    produce: '#16a34a',
    grill: '#dc2626',
    cloth: '#f59e0b',
    drinks: '#0284c7',
  };
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.45, 8), poleMat);
  mast.position.set(0, 1.25, -0.2);
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.58, 0.62, 8),
    new THREE.MeshStandardMaterial({
      color: umbrellaColors[variant],
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  canopy.position.set(0, 2.52, -0.2);
  canopy.castShadow = true;
  g.add(mast, canopy);

  // Variant-specific Congolese street goods on the stall
  if (variant === 'produce') {
    const goods = [
      { color: '#65a30d', x: -0.68, z: 0.12 }, // green makemba plantains
      { color: '#ea580c', x: -0.05, z: 0.15 }, // mangoes
      { color: '#dc2626', x: 0.58, z: 0.1 }, // tomatoes
    ];
    for (const item of goods) {
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.2, 0.24, 10),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.88 }),
      );
      basket.position.set(item.x, 1.02, item.z);
      const pile = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.6 }),
      );
      pile.scale.set(1, 0.65, 1);
      pile.position.set(item.x, 1.13, item.z);
      g.add(basket, pile);
    }
  } else if (variant === 'grill') {
    // Mbabula charcoal grill + glowing embers + grilled brochettes platter
    const mbabula = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.22, 0.36, 12),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.45 }),
    );
    mbabula.position.set(-0.55, 1.08, 0.08);
    const ember = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.9 }),
    );
    ember.position.set(-0.55, 1.25, 0.08);
    const platter = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.06, 0.48),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.4, roughness: 0.3 }),
    );
    platter.position.set(0.45, 0.94, 0.1);
    g.add(mbabula, ember, platter);
    if (quality !== 'low') {
      for (const sx of [0.22, 0.45, 0.68]) {
        const skewer = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.05, 0.22, 4, 6),
          new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.55 }),
        );
        skewer.rotation.x = Math.PI / 2;
        skewer.position.set(sx, 1.01, 0.1);
        g.add(skewer);
      }
    }
  } else if (variant === 'cloth') {
    const fabricColors = ['#eab308', '#1d4ed8', '#dc2626', '#10b981', '#9333ea'];
    fabricColors.forEach((col, idx) => {
      const bolt = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.16, 0.58),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }),
      );
      bolt.position.set(-0.78 + idx * 0.39, 0.99 + (idx % 2) * 0.06, 0.1);
      g.add(bolt);
    });
  } else {
    // Iced cooler chest + cold drink bottles
    const cooler = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.48, 0.52),
      new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.35 }),
    );
    cooler.position.set(-0.52, 1.15, 0.06);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.08, 0.55),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }),
    );
    lid.position.set(-0.52, 1.42, 0.06);
    g.add(cooler, lid);
    const bottleColors = ['#22c55e', '#f59e0b', '#ef4444', '#eab308'];
    bottleColors.forEach((col, idx) => {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.055, 0.28, 8),
        new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.15, clearcoat: 0.8 }),
      );
      bottle.position.set(0.2 + idx * 0.22, 1.05, 0.15);
      g.add(bottle);
    });
  }

  return g;
}

function createNeighborhoodCompoundBlock(
  bx: number,
  bz: number,
  city: CityDefinition,
  windowMat: THREE.MeshStandardMaterial,
  maxAniso: number,
  quality: GraphicsQuality,
): THREE.Group {
  const g = new THREE.Group();
  const h = hash2d(bx, bz);
  const twoStory = h > 0.55;

  const wallColors = ['#f5ebe0', '#e7d8c5', '#e2e8f0', '#fae8d4', '#d9e2ec'];
  const roofColors = ['#9a3412', '#b45309', '#1e3a8a', '#334155', '#065f46'];
  const wallHex = wallColors[Math.floor(h * 10) % wallColors.length];
  const roofHex = roofColors[Math.floor(h * 17) % roofColors.length];

  const yardMat = new THREE.MeshStandardMaterial({
    color: h > 0.3 ? '#4a7c44' : '#a68b67',
    roughness: 0.92,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createFacadeTexture(maxAniso, wallHex, h > 0.65 ? 'brick' : 'stucco'),
    roughness: 0.8,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createRoofTexture(maxAniso, roofHex, !twoStory),
    roughness: 0.45,
    metalness: twoStory ? 0.15 : 0.38,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: city.palette.buildingSecondary, roughness: 0.5 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#d6c7b2', roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.35 });

  // Compound lot pad + paved driveway
  const lotW = 14.5;
  const lotD = 12.2;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.16, lotD), yardMat);
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  g.add(pad);

  const drive = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.19, lotD * 0.56),
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85 }),
  );
  drive.position.set(-3.4, 0.095, lotD * 0.22);
  drive.receiveShadow = true;
  g.add(drive);

  // Perimeter masonry wall + wrought iron gate
  const backW = new THREE.Mesh(new THREE.BoxGeometry(lotW, 1.45, 0.24), fenceMat);
  backW.position.set(0, 0.8, -lotD / 2 + 0.12);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.45, lotD), fenceMat);
  leftW.position.set(-lotW / 2 + 0.12, 0.8, 0);
  const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.45, lotD), fenceMat);
  rightW.position.set(lotW / 2 - 0.12, 0.8, 0);
  const frontR = new THREE.Mesh(new THREE.BoxGeometry(lotW * 0.48, 1.45, 0.24), fenceMat);
  frontR.position.set(lotW * 0.26, 0.8, lotD / 2 - 0.12);
  const gate = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 0.12), ironMat);
  gate.position.set(-3.4, 0.8, lotD / 2 - 0.12);
  g.add(backW, leftW, rightW, frontR, gate);

  // Main House Body + Overhanging Hip Roof
  const hw = twoStory ? 8.8 : 8.2;
  const hd = 5.6;
  const hh = twoStory ? 5.8 : 3.2;

  const house = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), wallMat);
  house.position.set(1.2, 0.16 + hh / 2, -1.6);
  house.castShadow = true;
  house.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.3, twoStory ? 2.0 : 1.75, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.08, 1, 0.82);
  roof.position.set(1.2, 0.16 + hh + (twoStory ? 0.95 : 0.82), -1.6);
  roof.castShadow = true;
  g.add(house, roof);

  // Windows & Front Door + Optional Balcony
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.15, 0.18),
    new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.4 }),
  );
  door.position.set(1.2, 1.24, -1.6 + hd / 2 + 0.04);
  g.add(door);

  const floors = twoStory ? 2 : 1;
  for (let f = 0; f < floors; f++) {
    const wy = 1.9 + f * 2.7;
    for (const wx of [-1.2, 3.6]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.05), windowMat);
      win.position.set(wx, wy, -1.6 + hd / 2 + 0.04);
      g.add(win);
    }
  }

  if (twoStory) {
    const balc = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.18, 1.25),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 }),
    );
    balc.position.set(1.2, 3.25, -1.6 + hd / 2 + 0.6);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 0.08), ironMat);
    rail.position.set(1.2, 3.65, -1.6 + hd / 2 + 1.18);
    g.add(balc, rail);
  }

  // Detail props (palm tree, water tank) skipped only on lowest quality far away
  if (quality !== 'low') {
    const palm = createDetailedPalmTree(0.78, city.palette.foliage);
    palm.position.set(5.2, 0.16, 3.2);
    g.add(palm);

    const tankStand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.9), trimMat);
    tankStand.position.set(-5.2, 1.0, -4.2);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 1.0, 10),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 }),
    );
    tank.position.set(-5.2, 2.4, -4.2);
    g.add(tankStand, tank);
  }

  // Park family car or moto in residential compound driveway
  if (h > 0.26) {
    const driveCars: [string, string][] = [
      ['sedan_gombe', '#e2e8f0'],
      ['suv_katanga', '#334155'],
      ['taxi_kinshasa', '#eab308'],
      ['sedan_gombe', '#1d4ed8'],
      ['moto_wewa', '#dc2626'],
    ];
    const [mId, col] = driveCars[Math.floor(h * 29) % driveCars.length];
    const car = createVehicleMesh(mId, col);
    car.group.position.set(-3.6, 0.19, 3.4);
    car.group.rotation.y = 0;
    g.add(car.group);
  }

  return g;
}

function createUrbanMixedApartmentBlock(
  bx: number,
  bz: number,
  city: CityDefinition,
  awningTex: THREE.CanvasTexture,
  windowMat: THREE.MeshStandardMaterial,
  maxAniso: number,
): THREE.Group {
  const g = new THREE.Group();
  const h = hash2d(bx, bz);
  const floors = h > 0.5 ? 4 : 3;
  const bw = 12.6;
  const bd = 10.0;
  const bh = floors * 2.85;

  const facadeColor = h > 0.65 ? '#e2e8f0' : h > 0.3 ? '#f3e5d0' : '#cbd5e1';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createFacadeTexture(maxAniso, facadeColor, h > 0.4 ? 'brick' : 'stucco'),
    roughness: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: city.palette.buildingSecondary, roughness: 0.45 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.35 });

  // Sidewalk plaza base
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 0.22, 13.0),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 }),
  );
  plaza.position.y = 0.11;
  plaza.receiveShadow = true;

  const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bodyMat);
  body.position.y = 0.22 + bh / 2;
  body.castShadow = true;
  body.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.45, bd + 0.5), trimMat);
  roof.position.y = 0.22 + bh + 0.22;
  g.add(plaza, body, roof);

  // Ground-floor striped storefront awnings
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(bw * 0.9, 0.18, 1.8),
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.65 }),
  );
  awning.position.set(0, 3.0, bd / 2 + 0.85);
  awning.rotation.x = 0.18;
  g.add(awning);

  // Balconies & illuminated windows per floor
  for (let f = 1; f < floors; f++) {
    const fy = 1.6 + f * 2.85;
    for (const wx of [-3.6, 0, 3.6]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.3), windowMat);
      win.position.set(wx, fy, bd / 2 + 0.04);
      const backWin = win.clone();
      backWin.position.z = -bd / 2 - 0.04;
      backWin.rotation.y = Math.PI;
      g.add(win, backWin);
    }
    const balc = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.16, 1.05),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 }),
    );
    balc.position.set(0, fy - 0.72, bd / 2 + 0.52);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.58, 0.08), ironMat);
    rail.position.set(0, fy - 0.35, bd / 2 + 1.0);
    g.add(balc, rail);
  }

  return g;
}

function createMarketAndParkingBlock(
  bx: number,
  bz: number,
  city: CityDefinition,
  awningTex: THREE.CanvasTexture,
  quality: GraphicsQuality,
): THREE.Group {
  const g = new THREE.Group();
  const isParking = hash2d(bx, bz) > 0.42;

  if (isParking) {
    // Paved City Parking Lot with painted bays & full fleet of parked Congolese cars
    const lot = new THREE.Mesh(
      new THREE.BoxGeometry(15.0, 0.18, 12.6),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 }),
    );
    lot.position.y = 0.09;
    lot.receiveShadow = true;
    g.add(lot);

    const lineMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    for (const px of [-4.5, -1.5, 1.5, 4.5]) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 4.4), lineMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(px, 0.19, -2.5);
      const stripe2 = stripe.clone();
      stripe2.position.z = 2.5;
      g.add(stripe, stripe2);
    }

    const parkedSpecs: [string, string, number, number, number][] = [
      ['taxi_kinshasa', '#eab308', -3.0, -2.6, 0],
      ['sedan_gombe', '#e2e8f0', 0.0, -2.6, 0],
      ['suv_katanga', '#0f172a', 3.0, -2.6, 0],
      ['delivery_van', '#2563eb', -3.0, 2.6, Math.PI],
      ['sedan_gombe', '#dc2626', 0.0, 2.6, Math.PI],
      ['moto_wewa', '#16a34a', 3.0, 2.6, Math.PI],
    ];
    const limit = quality === 'low' ? 4 : 6;
    for (let i = 0; i < limit; i++) {
      const [mId, col, px, pz, rot] = parkedSpecs[i];
      const v = createVehicleMesh(mId, col);
      v.group.position.set(px, 0.18, pz);
      v.group.rotation.y = rot;
      g.add(v.group);
    }
    return g;
  }

  // Bustling Open-Air Congolese Market Bazaar Block
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 0.18, 12.8),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.9 }),
  );
  ground.position.y = 0.09;
  ground.receiveShadow = true;
  g.add(ground);

  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.88 });
  const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7 });
  const crateColors = ['#16a34a', '#f59e0b', '#dc2626', '#ea580c'];

  for (const [sx, sz] of [
    [-4.2, -3.2],
    [0, -3.2],
    [4.2, -3.2],
    [-4.2, 3.2],
    [0, 3.2],
    [4.2, 3.2],
  ]) {
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.85, 1.6), woodMat);
    table.position.set(sx, 0.6, sz);
    table.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 2.2), awningMat);
    canopy.position.set(sx, 2.45, sz);
    canopy.rotation.x = sz < 0 ? 0.14 : -0.14;
    canopy.castShadow = true;
    g.add(table, canopy);

    if (quality !== 'low') {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.35, 0.65),
        new THREE.MeshStandardMaterial({
          color: crateColors[Math.abs(Math.round(sx + sz)) % crateColors.length],
          roughness: 0.7,
        }),
      );
      crate.position.set(sx - 0.5, 1.18, sz);
      g.add(crate);
    }
  }

  const shadePalm = createDetailedPalmTree(0.85, city.palette.foliage);
  shadePalm.position.set(0, 0.18, 0);
  g.add(shadePalm);

  return g;
}

// ---------------------------------------------------------------------------
// Main Dense City Environment Populator (Zero Empty Grass Voids)
// ---------------------------------------------------------------------------
export function populateCityDistricts(
  cityGroup: THREE.Group,
  city: CityDefinition,
  awningTex: THREE.CanvasTexture,
  windowMat: THREE.MeshStandardMaterial,
  maxAnisotropy: number,
  quality: GraphicsQuality,
): void {
  // 1. Fill all unoccupied city grid blocks with authentic DRC neighborhoods, markets & apartments
  const blockXs = [-98, -66, -34, 0, 34, 64, 98];
  const blockZs = [-58, -26, 26, 58];

  for (const bx of blockXs) {
    for (const bz of blockZs) {
      const occupied = city.landmarks.some(
        (lm) => Math.hypot(lm.x - bx, lm.z - bz) < 14,
      );
      if (occupied) continue;

      let block: THREE.Group;
      if (bz <= -42) {
        block = createNeighborhoodCompoundBlock(bx, bz, city, windowMat, maxAnisotropy, quality);
      } else if (bz === -26 || bz === 26) {
        block = createMarketAndParkingBlock(bx, bz, city, awningTex, quality);
      } else {
        block = createUrbanMixedApartmentBlock(bx, bz, city, awningTex, windowMat, maxAnisotropy);
      }
      block.position.set(bx, 0, bz);
      if (bz > 0) block.rotation.y = Math.PI;
      cityGroup.add(block);
    }
  }

  // Outer East/West residential & garden suburbs framing the expanded avenues
  for (const bx of [-114, 114]) {
    for (const bz of [-58, -26, 26, 58]) {
      if (quality === 'low' && Math.abs(bz) > 30) continue;
      const block = createNeighborhoodCompoundBlock(bx, bz, city, windowMat, maxAnisotropy, quality);
      block.position.set(bx, 0, bz);
      block.rotation.y = bx < 0 ? Math.PI / 2 : -Math.PI / 2;
      cityGroup.add(block);
    }
  }

  // 2. Instanced Zebra Crosswalks at all Avenue Intersections (6 N-S x 3 E-W = 18 intersections)
  const roadXs = [-82, -50, -16, 16, 50, 82];
  const roadZs = [-42, 0, 42];
  const stripePositions: { x: number; z: number; rotY: number }[] = [];

  for (const rx of roadXs) {
    for (const rz of roadZs) {
      // 4 crosswalks around each intersection
      for (let s = -3; s <= 3; s += 1.5) {
        stripePositions.push({ x: rx + s, z: rz - 6.2, rotY: 0 });
        stripePositions.push({ x: rx + s, z: rz + 6.2, rotY: 0 });
        stripePositions.push({ x: rx - 6.2, z: rz + s, rotY: Math.PI / 2 });
        stripePositions.push({ x: rx + 6.2, z: rz + s, rotY: Math.PI / 2 });
      }
    }
  }

  const zebraGeo = new THREE.PlaneGeometry(0.65, 2.2);
  zebraGeo.rotateX(-Math.PI / 2);
  const zebraMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const zebraMesh = new THREE.InstancedMesh(zebraGeo, zebraMat, stripePositions.length);
  const dummy = new THREE.Object3D();
  stripePositions.forEach((sp, i) => {
    dummy.position.set(sp.x, 0.075, sp.z);
    dummy.rotation.set(0, sp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    zebraMesh.setMatrixAt(i, dummy.matrix);
  });
  zebraMesh.computeBoundingSphere();
  cityGroup.add(zebraMesh);

  // 3. Traffic Signals & Avenue Signs across Central & Expanded Boulevard Intersections
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.35 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.9 });
  const greenMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 0.9 });

  for (const [ix, iz] of [
    [-50, 0],
    [-16, 0],
    [16, 0],
    [50, 0],
    [-82, 0],
    [82, 0],
    [-16, -42],
    [16, -42],
    [-16, 42],
    [16, 42],
  ]) {
    const sig = new THREE.Group();
    sig.position.set(ix - 5.6, 0, iz - 5.6);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.6, 8), poleMat);
    mast.position.y = 2.3;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), poleMat);
    arm.position.set(1.0, 4.45, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.95, 0.34), poleMat);
    box.position.set(1.9, 4.1, 0);
    const rBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), redMat);
    rBulb.position.set(1.9, 4.32, 0.18);
    const gBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), greenMat);
    gBulb.position.set(1.9, 3.88, 0.18);
    sig.add(mast, arm, box, rBulb, gBulb);
    cityGroup.add(sig);
  }

  // 4. Expanded North Congo River / Lake Kivu Corniche Boardwalk & Moored Pirogues
  const boardwalk = new THREE.Mesh(
    new THREE.BoxGeometry(268, 0.25, 5.5),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 }),
  );
  boardwalk.position.set(0, 0.12, -79);
  boardwalk.receiveShadow = true;
  cityGroup.add(boardwalk);

  const railMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 });
  for (let x = -126; x <= 126; x += 12) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), railMat);
    post.position.set(x, 0.65, -81.5);
    cityGroup.add(post);

    if (quality !== 'low' && Math.abs(x) % 24 === 0) {
      const riverPalm = createDetailedPalmTree(1.05, city.palette.foliage);
      riverPalm.position.set(x + 4, 0.24, -77.5);
      cityGroup.add(riverPalm);
    }
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(264, 0.1, 0.14), railMat);
  topRail.position.set(0, 1.05, -81.5);
  cityGroup.add(topRail);

  // Wooden Pirogue boats moored along the wider Congo River & Tropical Island Resort
  const boatMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.82 });
  for (const px of [-96, -54, -2, 58, 96]) {
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 4.2, 4, 8), boatMat);
    hull.rotation.z = Math.PI / 2;
    hull.scale.set(0.65, 1, 0.85);
    hull.position.set(px, 0.08, -93);
    hull.rotation.y = (px % 7) * 0.08;
    cityGroup.add(hull);
  }
  const islandResort = createRiverResortComplex(city);
  islandResort.position.set(-18, 0, -128);
  cityGroup.add(islandResort);

  // 5. Far Riverbank Skyline & Rolling Tropical Congo Hills (Horizon Continuity)
  const hillMat = new THREE.MeshStandardMaterial({ color: city.palette.foliage, roughness: 0.9 });
  for (let hx = -190; hx <= 190; hx += 38) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(28 + (Math.abs(hx) % 14), 14 + (Math.abs(hx) % 9), 7), hillMat);
    hill.scale.set(1.4, 0.7, 1.0);
    hill.position.set(hx, 3.5, -182);
    cityGroup.add(hill);
  }
  const skylineMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.75 });
  for (let sx = -133; sx <= 133; sx += 19) {
    const bh = 12 + ((Math.abs(sx) * 13) % 24);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(8.5, bh, 7.5), skylineMat);
    tower.position.set(sx, bh / 2, -172);
    cityGroup.add(tower);
  }

  // 6. Bustling Congolese Roadside Street Vendor Stalls along Avenue Sidewalks
  const stallLimit = quality === 'low' ? 12 : STREET_VENDOR_SPOTS.length;
  for (const spot of STREET_VENDOR_SPOTS.slice(0, stallLimit)) {
    const stall = createStreetVendorStall(spot.variant, awningTex, quality);
    stall.position.set(spot.x, 0.04, spot.z);
    stall.rotation.y = spot.rotY;
    cityGroup.add(stall);
  }

  // 7. Commercial Hub, Dealership & Airport Parking Lots filled with Parked Cars
  const bayMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const parkedPalette: [string, string][] = [
    ['taxi_kinshasa', '#eab308'],
    ['sedan_gombe', '#1d4ed8'],
    ['suv_katanga', '#334155'],
    ['pickup_kasai', '#b45309'],
    ['sedan_gombe', '#e2e8f0'],
    ['delivery_van', '#f8fafc'],
    ['sport_kivu', '#dc2626'],
    ['taxi_kinshasa', '#f59e0b'],
    ['suv_katanga', '#0f172a'],
    ['limo_gombe', '#09090b'],
    ['moto_wewa', '#16a34a'],
    ['luxury_royale_congo', '#1e1b4b'],
    ['sedan_gombe', '#0f766e'],
  ];

  const spawnParkingStrip = (
    cx: number,
    cz: number,
    carCount: number,
    rotY: number,
    seedIdx: number,
  ) => {
    const padW = carCount * 3.1 + 1.2;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.14, 5.2), bayMat);
    pad.position.set(cx, 0.07, cz);
    pad.receiveShadow = true;
    cityGroup.add(pad);

    for (let s = 0; s <= carCount; s++) {
      const sx = cx - padW / 2 + 0.6 + s * 3.1;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 4.4), stripeMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(sx, 0.15, cz);
      cityGroup.add(line);
    }

    for (let c = 0; c < carCount; c++) {
      const px = cx - padW / 2 + 0.6 + (c + 0.5) * 3.1;
      const [mId, col] = parkedPalette[(seedIdx + c * 3) % parkedPalette.length];
      const car = createVehicleMesh(mId, col);
      car.group.position.set(px, 0.14, cz);
      car.group.rotation.y = rotY;
      cityGroup.add(car.group);
    }
  };

  // Airport West & East Terminal Passenger Parking Lots
  const airportSlots = quality === 'low' ? 3 : 4;
  spawnParkingStrip(-24, 73.5, airportSlots, 0, 1);
  spawnParkingStrip(24, 73.5, airportSlots, 0, 5);

  // Parking rows behind commercial city landmarks (clear of roads & door entrances)
  const commercialTypes = new Set([
    'dealership',
    'bank',
    'market',
    'supermarket',
    'restaurant',
    'bus_station',
    'gas_station',
    'hotel',
    'hospital',
    'university',
    'office',
    'police',
    'mechanic_garage',
  ]);
  city.landmarks.forEach((lm, lIdx) => {
    if (!commercialTypes.has(lm.type)) return;
    if (quality === 'low' && lIdx % 2 === 1) return;
    let parkZ: number | null = null;
    if (Math.abs(lm.z - -26) < 2) parkZ = -34.0;
    else if (Math.abs(lm.z - 26) < 2) parkZ = 34.0;
    else if (Math.abs(lm.z - -58) < 2) parkZ = -66.5;
    else if (Math.abs(lm.z - 58) < 2 && Math.abs(lm.x) > 10) parkZ = 66.5;
    if (parkZ === null) return;
    const count = lm.type === 'dealership' ? 4 : 3;
    spawnParkingStrip(lm.x, parkZ, count, lm.z < 0 ? 0 : Math.PI, lIdx * 2 + 3);
  });
}
