import * as THREE from 'three';
import { JOB_TASKS_BY_ID, getShopItemsForStore } from '../shared/gameData';
import type { BuildingType, CityDefinition } from '../shared/types';
import { createFacadeTexture } from './models3d';
import type { CharacterActionPose } from './humanCharacter';

export interface VenueInteractable {
  id: string;
  kind:
    | 'shop_item'
    | 'pay_cashier'
    | 'work_clock_in'
    | 'work_task'
    | 'work_break'
    | 'work_complete'
    | 'airport_flights'
    | 'airport_jet_hangar'
    | 'stadium_penalty'
    | 'stadium_gym'
    | 'party_dance'
    | 'party_socialize'
    | 'party_celebrate'
    | 'party_sit'
    | 'exit';
  emoji: string;
  labelKey: string;
  x: number;
  z: number;
  itemId?: string;
  taskIndex?: number;
  pose?: CharacterActionPose;
}

export interface VenueNpcSpot {
  id: string;
  name: string;
  role: 'cashier' | 'shopper' | 'coworker' | 'dj' | 'dancer' | 'guest';
  x: number;
  z: number;
  yaw: number;
  pose: CharacterActionPose;
  outfitColor: string;
  skinTone: string;
}

export interface VenueSceneResult {
  group: THREE.Group;
  interactables: VenueInteractable[];
  npcs: VenueNpcSpot[];
  partyLights: THREE.PointLight[];
  halfWidth: number;
  halfDepth: number;
  spawnX: number;
  spawnZ: number;
}

function makeRoomShell(
  group: THREE.Group,
  halfW: number,
  halfD: number,
  height: number,
  wallHex: string,
  floorHex: string,
  accentHex: string,
  maxAnisotropy: number,
  darkMode = false,
): void {
  const floorTex = createFacadeTexture(maxAnisotropy, floorHex, 'brick');
  floorTex.repeat.set(6, 5);
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2, 0.24, halfD * 2),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: floorTex,
      roughness: darkMode ? 0.25 : 0.42,
      metalness: darkMode ? 0.2 : 0.08,
    }),
  );
  floor.position.y = -0.12;
  floor.receiveShadow = true;
  group.add(floor);

  const wallTex = createFacadeTexture(maxAnisotropy, wallHex, 'stucco');
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: wallTex,
    roughness: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45, metalness: 0.2 });

  // Back wall & left/right walls (solid), front wall translucent glass so 3rd-person camera never clips blindly
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, height, 0.28), wallMat);
  backWall.position.set(0, height / 2, -halfD);
  backWall.receiveShadow = true;

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, height, halfD * 2), wallMat);
  leftWall.position.set(-halfW, height / 2, 0);
  leftWall.receiveShadow = true;

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, height, halfD * 2), wallMat);
  rightWall.position.set(halfW, height / 2, 0);
  rightWall.receiveShadow = true;

  const frontGlass = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2, height * 0.42, 0.14),
    new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.2,
      roughness: 0.1,
    }),
  );
  frontGlass.position.set(0, height * 0.21, halfD);

  // Baseboards & ceiling beams
  const baseBack = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.18, 0.34), trimMat);
  baseBack.position.set(0, 0.09, -halfD + 0.02);
  const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, halfD * 2), trimMat);
  baseL.position.set(-halfW + 0.02, 0.09, 0);
  const baseR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, halfD * 2), trimMat);
  baseR.position.set(halfW - 0.02, 0.09, 0);

  group.add(backWall, leftWall, rightWall, frontGlass, baseBack, baseL, baseR);

  // Exit threshold mat & glowing sign at front center
  const exitMat = new THREE.MeshStandardMaterial({ color: '#16a34a', emissive: '#15803d', emissiveIntensity: 0.4 });
  const doorPad = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.9), exitMat);
  doorPad.position.set(0, 0.03, halfD - 0.55);
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.35, 0.2),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.3 }),
  );
  doorFrame.position.set(0, 1.18, halfD - 0.08);
  const doorSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.32, 0.14),
    new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 0.9 }),
  );
  doorSign.position.set(0, 2.52, halfD - 0.12);
  group.add(doorPad, doorFrame, doorSign);

  // Warm overhead interior lighting
  const mainLight = new THREE.PointLight(darkMode ? '#a855f7' : '#fffbeb', darkMode ? 1.8 : 2.2, 24);
  mainLight.position.set(0, height - 0.5, 0);
  group.add(mainLight);
}

// ---------------------------------------------------------------------------
// 1. Realistic 3D Shop Interiors (Supermarkets, Boutiques, Electronics, Furniture, Market)
// ---------------------------------------------------------------------------
export function createShopInteriorScene(
  buildingType: BuildingType,
  city: CityDefinition,
  maxAnisotropy: number,
): VenueSceneResult {
  const group = new THREE.Group();
  const halfW = 8.4;
  const halfD = 6.8;
  const height = 4.0;

  const isFashion = buildingType === 'clothing_store' || buildingType === 'shop';
  const isElec = buildingType === 'electronics_shop';
  const isFurn = buildingType === 'furniture_shop';

  const wallHex = isElec ? '#1e293b' : isFashion ? '#fdf2f8' : isFurn ? '#f5f5f4' : '#f8fafc';
  const floorHex = isElec ? '#0f172a' : isFashion ? '#f1f5f9' : isFurn ? '#d6d3d1' : '#e2e8f0';
  const accentHex = isElec ? '#0284c7' : isFashion ? '#db2777' : city.palette.accent;

  makeRoomShell(group, halfW, halfD, height, wallHex, floorHex, accentHex, maxAnisotropy, isElec);

  const interactables: VenueInteractable[] = [
    { id: 'shop_exit', kind: 'exit', emoji: '🚪', labelKey: 'shop.leave_store', x: 0, z: halfD - 0.8 },
  ];

  // Cashier Counter on right-front quadrant with POS terminal & queue divider
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.55 });
  const counterMat = new THREE.MeshStandardMaterial({ color: isElec ? '#0f172a' : '#1e293b', roughness: 0.4, metalness: 0.25 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.95), counterMat);
  counter.position.set(4.5, 0.525, 3.2);
  counter.castShadow = true;
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.08, 1.05),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 }),
  );
  counterTop.position.set(4.5, 1.08, 3.2);
  const posMonitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.34, 0.08),
    new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: '#38bdf8', emissiveIntensity: 0.6 }),
  );
  posMonitor.position.set(4.1, 1.32, 3.2);
  const cardReader = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.24),
    new THREE.MeshStandardMaterial({ color: '#16a34a', emissive: '#15803d', emissiveIntensity: 0.45 }),
  );
  cardReader.position.set(5.1, 1.15, 3.38);
  group.add(counter, counterTop, posMonitor, cardReader);

  interactables.push({
    id: 'shop_cashier',
    kind: 'pay_cashier',
    emoji: '💳',
    labelKey: 'shop.pay_cashier',
    x: 4.5,
    z: 4.45,
  });

  // Display Aisles & Product Tables mapped directly to SHOP_ITEMS for this store type
  const items = getShopItemsForStore(buildingType).slice(0, 8);
  const shelfSpots = [
    { x: -5.4, z: -3.6 },
    { x: -1.8, z: -3.6 },
    { x: 1.8, z: -3.6 },
    { x: 5.4, z: -3.6 },
    { x: -5.4, z: 0.2 },
    { x: -1.8, z: 0.2 },
    { x: 1.8, z: 0.2 },
    { x: -5.4, z: 3.4 },
  ];

  const shelfMat = new THREE.MeshStandardMaterial({ color: isElec ? '#334155' : '#e2e8f0', roughness: 0.45 });
  const itemColors = ['#f59e0b', '#0ea5e9', '#ec4899', '#10b981', '#dc2626', '#8b5cf6', '#eab308', '#14b8a6'];

  items.forEach((item, idx) => {
    const sp = shelfSpots[idx];
    if (!sp) return;

    const unit = new THREE.Group();
    unit.position.set(sp.x, 0, sp.z);

    if (isFashion) {
      // Clothing display pedestal + hanging rail + mannequin bust
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.78, 0.45, 14), shelfMat);
      ped.position.y = 0.225;
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.2, 0.72, 10),
        new THREE.MeshStandardMaterial({ color: itemColors[idx % itemColors.length], roughness: 0.55 }),
      );
      torso.position.y = 1.05;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), counterMat);
      stand.position.y = 0.55;
      unit.add(ped, stand, torso);
    } else if (isElec) {
      // Glass showcase table with glowing screen item
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.92, 0.95), counterMat);
      table.position.y = 0.46;
      const glassTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.68, 0.06, 0.88),
        new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.45, roughness: 0.08 }),
      );
      glassTop.position.y = 0.95;
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.42, 0.08),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: itemColors[idx % itemColors.length],
          emissiveIntensity: 0.75,
        }),
      );
      screen.position.set(0, 1.24, 0);
      screen.rotation.x = -0.22;
      unit.add(table, glassTop, screen);
    } else if (isFurn) {
      // Showroom wooden plinth with scaled furniture preview piece
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.45), woodMat);
      plinth.position.y = 0.08;
      const piece = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.65, 0.85),
        new THREE.MeshStandardMaterial({ color: itemColors[idx % itemColors.length], roughness: 0.5 }),
      );
      piece.position.y = 0.48;
      unit.add(plinth, piece);
    } else {
      // Multi-tier supermarket / market gondola shelf with colorful products
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.45, 0.82), shelfMat);
      base.position.y = 0.725;
      base.castShadow = true;
      unit.add(base);
      for (const py of [0.55, 1.05, 1.52]) {
        for (const px of [-0.65, 0, 0.65]) {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.3, 0.36),
            new THREE.MeshStandardMaterial({ color: itemColors[(idx + Math.abs(Math.round(px * 3))) % itemColors.length], roughness: 0.5 }),
          );
          box.position.set(px, py, 0.28);
          unit.add(box);
        }
      }
    }

    group.add(unit);
    interactables.push({
      id: `pick_${item.id}`,
      kind: 'shop_item',
      emoji: item.emoji,
      labelKey: item.titleKey,
      x: sp.x,
      z: sp.z + 1.05,
      itemId: item.id,
    });
  });

  const npcs: VenueNpcSpot[] = [
    {
      id: 'shop_npc_cashier',
      name: 'Caissière Béatrice',
      role: 'cashier',
      x: 4.5,
      z: 2.35,
      yaw: 0,
      pose: 'work_service',
      outfitColor: accentHex,
      skinTone: '#7c4b32',
    },
    {
      id: 'shop_npc_shopper1',
      name: 'Maman Grâce',
      role: 'shopper',
      x: -2.4,
      z: -1.6,
      yaw: Math.PI * 0.35,
      pose: 'carry_bag',
      outfitColor: '#eab308',
      skinTone: '#5a3322',
    },
    {
      id: 'shop_npc_shopper2',
      name: 'Junior Kabila',
      role: 'shopper',
      x: 1.5,
      z: 2.1,
      yaw: -Math.PI * 0.4,
      pose: 'carry_bag',
      outfitColor: '#0284c7',
      skinTone: '#8d5524',
    },
  ];

  return {
    group,
    interactables,
    npcs,
    partyLights: [],
    halfWidth: halfW,
    halfDepth: halfD,
    spawnX: 0,
    spawnZ: halfD - 1.9,
  };
}

// ---------------------------------------------------------------------------
// 2. Interactive Daily Workplace Interiors (School, Hospital, Garage, Office, Bank, etc.)
// ---------------------------------------------------------------------------
export function createWorkplaceInteriorScene(
  jobId: string,
  buildingType: BuildingType,
  city: CityDefinition,
  maxAnisotropy: number,
): VenueSceneResult {
  const group = new THREE.Group();
  const isAirport = buildingType === 'airport';
  const halfW = isAirport ? 10.2 : 8.6;
  const halfD = isAirport ? 7.6 : 7.0;
  const height = isAirport ? 4.6 : 4.1;

  const isHospital = buildingType === 'hospital';
  const isSchool = buildingType === 'school' || buildingType === 'university';
  const isGarage = buildingType === 'mechanic_garage';
  const isRestaurant = buildingType === 'restaurant';
  const isBank = buildingType === 'bank';
  const isPolice = buildingType === 'police';
  const isTransit = buildingType === 'bus_station' || isAirport;
  const isCommerce =
    buildingType === 'market' || buildingType === 'shopping_center' || buildingType === 'supermarket';
  const isConstruction = buildingType === 'housing' || buildingType === 'residential_house';
  const isMine = buildingType === 'mine_hub';

  const wallHex = isAirport
    ? '#f8fafc'
    : isHospital
      ? '#f8fafc'
      : isGarage || isMine
        ? '#cbd5e1'
        : isRestaurant
          ? '#fff7ed'
          : isPolice
            ? '#e2e8f0'
            : isBank
              ? '#f8fafc'
              : '#f1f5f9';
  const floorHex = isAirport
    ? '#cbd5e1'
    : isGarage || isConstruction
      ? '#64748b'
      : isHospital
        ? '#e0f2fe'
        : isBank
          ? '#d1fae5'
          : '#e2e8f0';
  const accentHex = isAirport
    ? '#0284c7'
    : isHospital
      ? '#ef4444'
      : isSchool
        ? '#eab308'
        : isPolice
          ? '#2563eb'
          : isBank
            ? '#059669'
            : isMine
              ? '#d97706'
              : city.palette.accent;

  makeRoomShell(group, halfW, halfD, height, wallHex, floorHex, accentHex, maxAnisotropy, false);

  const interactables: VenueInteractable[] = [
    {
      id: 'work_exit',
      kind: 'exit',
      emoji: '🚪',
      labelKey: isAirport ? 'house.go_outside_city' : 'jobs.leave_workplace',
      x: 0,
      z: halfD - 0.8,
    },
  ];

  const deskMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.35 });

  // Timeclock / Reception Punch Terminal near entrance left
  const clockX = isAirport ? -7.4 : -5.6;
  const clockZ = isAirport ? 4.5 : 3.6;
  const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.7), steelMat);
  kiosk.position.set(clockX, 0.675, clockZ);
  const badgeReader = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.3, 0.1),
    new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 0.8 }),
  );
  badgeReader.position.set(clockX, 1.45, clockZ + 0.1);
  group.add(kiosk, badgeReader);

  interactables.push({
    id: 'work_clock_in',
    kind: 'work_clock_in',
    emoji: '⏱️',
    labelKey: 'jobs.clock_in',
    x: clockX,
    z: clockZ + 1.05,
  });

  // Venue-specific atmospheric centerpiece on back wall
  if (isAirport) {
    // Illuminated Flight Departures LED Board on Back Wall
    const boardFrame = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 2.0, 0.2),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.35 }),
    );
    boardFrame.position.set(0, 2.95, -halfD + 0.24);
    const boardScreen = new THREE.Mesh(
      new THREE.BoxGeometry(6.3, 1.55, 0.08),
      new THREE.MeshStandardMaterial({ color: '#082f49', emissive: '#0284c7', emissiveIntensity: 0.5 }),
    );
    boardScreen.position.set(0, 2.95, -halfD + 0.34);
    group.add(boardFrame, boardScreen);

    for (let r = 0; r < 4; r++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.12, 0.05),
        new THREE.MeshStandardMaterial({
          color: r === 0 ? '#fde047' : '#38bdf8',
          emissive: r === 0 ? '#eab308' : '#0ea5e9',
          emissiveIntensity: 0.85,
        }),
      );
      strip.position.set(0, 3.45 - r * 0.34, -halfD + 0.39);
      group.add(strip);
    }

    // Check-In & Commercial Flights Counter (Center-Left)
    const checkInDesk = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.02, 1.15),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32 }),
    );
    checkInDesk.position.set(-4.2, 0.51, 0.35);
    const checkInTrim = new THREE.Mesh(
      new THREE.BoxGeometry(3.46, 0.16, 1.2),
      new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: '#0369a1', emissiveIntensity: 0.35 }),
    );
    checkInTrim.position.set(-4.2, 1.04, 0.35);
    const checkInScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.65 }),
    );
    checkInScreen.position.set(-4.2, 1.4, 0.15);
    group.add(checkInDesk, checkInTrim, checkInScreen);

    interactables.push({
      id: 'airport_check_in',
      kind: 'airport_flights',
      emoji: '🛫',
      labelKey: 'airport.check_in_flights',
      x: -4.2,
      z: 1.75,
    });

    // Executive Private Jet Hangar Desk + 3D Display Model (Center-Right)
    const jetDesk = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.02, 1.15),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.45, roughness: 0.3 }),
    );
    jetDesk.position.set(4.2, 0.51, 0.35);
    const jetTrim = new THREE.Mesh(
      new THREE.BoxGeometry(3.46, 0.14, 1.2),
      new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#ca8a04', emissiveIntensity: 0.45 }),
    );
    jetTrim.position.set(4.2, 1.04, 0.35);

    // Miniature 3D Executive Private Jet Display on Illuminated Pedestal
    const miniJetGroup = new THREE.Group();
    miniJetGroup.position.set(4.2, 1.45, 0.35);
    miniJetGroup.rotation.y = -0.55;
    const miniMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.45, roughness: 0.22 });
    const miniGold = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.7, roughness: 0.25 });
    const miniFuse = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.15, 12), miniMat);
    miniFuse.rotation.z = Math.PI / 2;
    const miniNose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 12), miniGold);
    miniNose.rotation.z = -Math.PI / 2;
    miniNose.position.x = 0.72;
    const miniWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 1.35), miniMat);
    miniWing.position.set(0.05, -0.02, 0);
    const miniTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.05), miniGold);
    miniTail.position.set(-0.48, 0.2, 0);
    const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.34, 10), steelMat);
    standPost.position.y = -0.22;
    miniJetGroup.add(miniFuse, miniNose, miniWing, miniTail, standPost);
    group.add(jetDesk, jetTrim, miniJetGroup);

    interactables.push({
      id: 'airport_private_jet_desk',
      kind: 'airport_jet_hangar',
      emoji: '🛩️',
      labelKey: 'airport.private_jet_desk',
      x: 4.2,
      z: 1.75,
    });

    // Security Scanner Archway near Center Walk-through
    const secMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.55, roughness: 0.35 });
    const secL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.4, 0.7), secMat);
    secL.position.set(-1.1, 1.2, 3.6);
    const secR = secL.clone();
    secR.position.x = 1.1;
    const secTop = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.32, 0.72), secMat);
    secTop.position.set(0, 2.42, 3.6);
    const secLed = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.08, 0.76),
      new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 0.85 }),
    );
    secLed.position.set(0, 2.45, 3.6);
    group.add(secL, secR, secTop, secLed);

    // Baggage Claim Carousel & Suitcases on Far Left
    const carousel = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.52, 4.6),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 }),
    );
    carousel.position.set(-8.1, 0.26, -0.6);
    group.add(carousel);
    const bagColors = ['#dc2626', '#0284c7', '#eab308', '#059669'];
    for (let bi = 0; bi < 4; bi++) {
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.38, 0.72),
        new THREE.MeshStandardMaterial({ color: bagColors[bi], roughness: 0.55 }),
      );
      bag.position.set(-8.1, 0.71, -2.1 + bi * 1.1);
      group.add(bag);
    }

    // Departure Gate Lounge Seating Row on Far Right
    for (let si = 0; si < 3; si++) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.58, 1.35),
        new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.6 }),
      );
      bench.position.set(8.4, 0.29, -2.0 + si * 1.65);
      group.add(bench);
    }
  } else if (isBank) {
    const vaultFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 0.35), steelMat);
    vaultFrame.position.set(0, 1.35, -halfD + 0.35);
    const vaultWheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.75, roughness: 0.25 }),
    );
    vaultWheel.rotation.x = Math.PI / 2;
    vaultWheel.position.set(0, 1.35, -halfD + 0.58);
    group.add(vaultFrame, vaultWheel);
  } else if (isTransit) {
    const boardFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.5, 0.18),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }),
    );
    boardFrame.position.set(0, 2.6, -halfD + 0.24);
    const boardScreen = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 1.15, 0.06),
      new THREE.MeshStandardMaterial({ color: '#022c22', emissive: '#10b981', emissiveIntensity: 0.45 }),
    );
    boardScreen.position.set(0, 2.6, -halfD + 0.33);
    group.add(boardFrame, boardScreen);
  } else if (isPolice) {
    const badgeBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.3, 0.16),
      new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 }),
    );
    badgeBoard.position.set(0, 2.5, -halfD + 0.24);
    group.add(badgeBoard);
  }

  // Break Lounge Corner (Coffee bar & Sofa) on front-right
  const loungeX = isAirport ? 7.4 : 5.4;
  const loungeZ = isAirport ? 4.5 : 3.6;
  const sofa = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.75, 0.95),
    new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.7 }),
  );
  sofa.position.set(loungeX, 0.375, loungeZ);
  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.75), deskMat);
  coffeeTable.position.set(loungeX, 0.225, loungeZ - 1.3);
  group.add(sofa, coffeeTable);

  interactables.push({
    id: 'work_break_station',
    kind: 'work_break',
    emoji: '☕',
    labelKey: 'jobs.take_break',
    x: loungeX,
    z: loungeZ + 1.1,
    pose: 'rest',
  });

  // 3 Interactive Work Task Stations across back wall & center
  const tasks = JOB_TASKS_BY_ID[isAirport ? 'pilot' : jobId] || JOB_TASKS_BY_ID.office_worker;
  const stationPositions = isAirport
    ? [
        { x: -5.8, z: -4.1 },
        { x: 0, z: -4.5 },
        { x: 5.8, z: -4.1 },
      ]
    : [
        { x: -5.2, z: -3.2 },
        { x: 0, z: -3.6 },
        { x: 5.2, z: -3.2 },
      ];

  tasks.forEach((t, idx) => {
    const pos = stationPositions[idx];
    const station = new THREE.Group();
    station.position.set(pos.x, 0, pos.z);

    const baseDesk = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.9, 1.15),
      isHospital || isBank || isAirport
        ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })
        : isRestaurant
          ? steelMat
          : deskMat,
    );
    baseDesk.position.y = 0.45;
    baseDesk.castShadow = true;

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#f59e0b', emissiveIntensity: 0.8 }),
    );
    beacon.position.y = 1.45;

    if (isSchool && idx === 1) {
      // Classroom chalkboard
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.5, 0.14),
        new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.8 }),
      );
      board.position.set(0, 1.9, -1.6);
      station.add(board);
    } else if (isGarage && idx === 0) {
      // Hydraulic repair lift
      const lift = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.2, 3.2),
        new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.5, roughness: 0.4 }),
      );
      lift.position.set(0, 0.1, 0);
      station.add(lift);
    } else if (isRestaurant) {
      // Stainless grill / cooking pot
      const grill = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.18, 0.7),
        new THREE.MeshStandardMaterial({ color: '#1f2937', emissive: '#ea580c', emissiveIntensity: 0.35 }),
      );
      grill.position.set(0, 0.98, 0);
      station.add(grill);
    } else if (isCommerce) {
      // Market produce crate
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.38, 0.65),
        new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.7 }),
      );
      crate.position.set(0, 1.08, 0);
      station.add(crate);
    } else if (isConstruction || isMine) {
      // Blueprint / mineral crate
      const oreBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.4, 0.6),
        new THREE.MeshStandardMaterial({ color: isMine ? '#0284c7' : '#d97706', roughness: 0.6 }),
      );
      oreBox.position.set(0, 1.1, 0);
      station.add(oreBox);
    } else {
      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.48, 0.08),
        new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.45 }),
      );
      monitor.position.set(0, 1.15, -0.2);
      station.add(monitor);
    }

    station.add(baseDesk, beacon);
    group.add(station);

    interactables.push({
      id: `work_task_${idx}`,
      kind: 'work_task',
      emoji: t.emoji,
      labelKey: t.labelKey,
      x: pos.x,
      z: pos.z + 1.35,
      taskIndex: idx,
      pose: t.pose === 'work_drive' ? 'work_service' : t.pose,
    });
  });

  const npcs: VenueNpcSpot[] = isAirport
    ? [
        {
          id: 'airport_agent_1',
          name: 'Agent Nadine',
          role: 'cashier',
          x: -4.2,
          z: -0.65,
          yaw: 0,
          pose: 'work_service',
          outfitColor: '#0284c7',
          skinTone: '#6b4226',
        },
        {
          id: 'airport_jet_concierge',
          name: 'Capitaine Olivier',
          role: 'coworker',
          x: 4.2,
          z: -0.65,
          yaw: 0,
          pose: 'work_service',
          outfitColor: '#0f172a',
          skinTone: '#5a3322',
        },
        {
          id: 'airport_crew_1',
          name: 'First Officer Patrick',
          role: 'coworker',
          x: 0,
          z: -5.5,
          yaw: 0.15,
          pose: 'work_service',
          outfitColor: '#1e3a8a',
          skinTone: '#7c4b32',
        },
      ]
    : [
        {
          id: 'work_npc_1',
          name: 'Collègue Patient',
          role: 'coworker',
          x: -2.6,
          z: -1.8,
          yaw: 0.2,
          pose: 'work_service',
          outfitColor: accentHex,
          skinTone: '#6b4226',
        },
        {
          id: 'work_npc_2',
          name: 'Chef Équipe',
          role: 'coworker',
          x: 2.8,
          z: -1.5,
          yaw: -0.35,
          pose: 'work_service',
          outfitColor: '#1e293b',
          skinTone: '#5a3322',
        },
      ];

  return {
    group,
    interactables,
    npcs,
    partyLights: [],
    halfWidth: halfW,
    halfDepth: halfD,
    spawnX: 0,
    spawnZ: halfD - 1.9,
  };
}

// ---------------------------------------------------------------------------
// 3. Nightclubs, Celebration Halls & House Parties
// ---------------------------------------------------------------------------
export function createPartyVenueScene(
  buildingType: BuildingType,
  city: CityDefinition,
  maxAnisotropy: number,
  isHouseParty = false,
): VenueSceneResult {
  const group = new THREE.Group();
  const halfW = 8.8;
  const halfD = 7.2;
  const height = 4.3;

  const isClub = buildingType === 'nightclub';
  const wallHex = isClub ? '#1e1b4b' : isHouseParty ? '#fef3c7' : '#311042';
  const floorHex = isClub ? '#09090b' : '#1e293b';
  const accentHex = isClub ? '#ec4899' : '#eab308';

  makeRoomShell(group, halfW, halfD, height, wallHex, floorHex, accentHex, maxAnisotropy, true);

  // Illuminated Checkered Dance Floor Centerpiece
  const tileColors = ['#ec4899', '#8b5cf6', '#06b6d4', '#eab308'];
  for (let gx = -2; gx <= 2; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      const col = tileColors[Math.abs(gx * 3 + gz) % tileColors.length];
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.06, 1.12),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.45,
          roughness: 0.25,
        }),
      );
      tile.position.set(gx * 1.18, 0.03, gz * 1.18 - 0.5);
      group.add(tile);
    }
  }

  // DJ Booth & Rumba Speaker Towers along Back Wall
  const booth = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.2, 1.1),
    new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.45, roughness: 0.35 }),
  );
  booth.position.set(0, 0.6, -5.2);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.12, 0.6),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.8 }),
  );
  deck.position.set(0, 1.26, -5.2);
  group.add(booth, deck);

  const spkMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5 });
  const wooferMat = new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#db2777', emissiveIntensity: 0.35 });
  for (const sx of [-3.4, 3.4]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.5, 1.0), spkMat);
    tower.position.set(sx, 1.25, -5.2);
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 14), wooferMat);
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(sx, 1.0, -4.68);
    const woofer2 = woofer.clone();
    woofer2.position.y = 1.9;
    group.add(tower, woofer, woofer2);
  }

  // Celebration Cake Table / Champagne Bar on Left
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.0, 4.2),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.45 }),
  );
  bar.position.set(-6.4, 0.5, -0.8);
  const cakeBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.35, 16),
    new THREE.MeshStandardMaterial({ color: '#fbcfe8', roughness: 0.4 }),
  );
  cakeBase.position.set(-6.4, 1.18, -0.8);
  const cakeTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 0.25, 16),
    new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.4 }),
  );
  cakeTop.position.set(-6.4, 1.46, -0.8);
  group.add(bar, cakeBase, cakeTop);

  // VIP Lounge Sofas on Right
  const loungeSofa = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.78, 3.8),
    new THREE.MeshStandardMaterial({ color: '#9d174d', roughness: 0.65 }),
  );
  loungeSofa.position.set(6.5, 0.39, -0.5);
  group.add(loungeSofa);

  // Colored Party Spotlights that animate smoothly in CongoWorldCanvas
  const lightA = new THREE.PointLight('#ec4899', 2.6, 20);
  lightA.position.set(-3.2, 3.6, -2.2);
  const lightB = new THREE.PointLight('#38bdf8', 2.6, 20);
  lightB.position.set(3.2, 3.6, -2.2);
  const lightC = new THREE.PointLight('#facc15', 2.0, 18);
  lightC.position.set(0, 3.7, 1.5);
  group.add(lightA, lightB, lightC);

  const interactables: VenueInteractable[] = [
    { id: 'party_dance_floor', kind: 'party_dance', emoji: '💃', labelKey: 'party.dance', x: 0, z: -0.5, pose: 'dance' },
    { id: 'party_bar_celebrate', kind: 'party_celebrate', emoji: '🥂', labelKey: 'party.celebrate', x: -5.1, z: -0.8, pose: 'drink' },
    { id: 'party_vip_lounge', kind: 'party_sit', emoji: '🛋️', labelKey: 'party.sit_relax', x: 5.2, z: -0.5, pose: 'sit' },
    { id: 'party_social_spot', kind: 'party_socialize', emoji: '💬', labelKey: 'party.socialize', x: 2.2, z: 1.8, pose: 'wave' },
    { id: 'party_exit_door', kind: 'exit', emoji: '🚪', labelKey: 'party.exit_venue', x: 0, z: halfD - 0.8 },
  ];

  const npcs: VenueNpcSpot[] = [
    {
      id: 'party_dj',
      name: 'DJ Koffi',
      role: 'dj',
      x: 0,
      z: -6.0,
      yaw: 0,
      pose: 'dance',
      outfitColor: '#ec4899',
      skinTone: '#5a3322',
    },
    {
      id: 'party_dancer_1',
      name: 'Chouchou',
      role: 'dancer',
      x: -1.8,
      z: -1.8,
      yaw: 0.4,
      pose: 'dance',
      outfitColor: '#eab308',
      skinTone: '#7c4b32',
    },
    {
      id: 'party_dancer_2',
      name: 'Fally Jr',
      role: 'dancer',
      x: 1.9,
      z: -1.6,
      yaw: -0.5,
      pose: 'dance',
      outfitColor: '#06b6d4',
      skinTone: '#8d5524',
    },
    {
      id: 'party_guest_1',
      name: 'Tantine Sarah',
      role: 'guest',
      x: 2.5,
      z: 1.9,
      yaw: -Math.PI * 0.75,
      pose: 'celebrate',
      outfitColor: '#10b981',
      skinTone: '#6b4226',
    },
  ];

  return {
    group,
    interactables,
    npcs,
    partyLights: [lightA, lightB, lightC],
    halfWidth: halfW,
    halfDepth: halfD,
    spawnX: 0,
    spawnZ: halfD - 1.9,
  };
}

// ---------------------------------------------------------------------------
// 4. Kinshasa Martyrs Stadium & Fitness Gym Complex
// ---------------------------------------------------------------------------
export function createStadiumVenueScene(
  city: CityDefinition,
  maxAnisotropy: number,
): VenueSceneResult {
  const group = new THREE.Group();
  const halfW = 10.5;
  const halfD = 8.5;
  const height = 4.6;

  makeRoomShell(group, halfW, halfD, height, '#e2e8f0', '#15803d', city.palette.accent, maxAnisotropy, false);

  const lineMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.45, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 });

  // Painted Football Pitch Markings
  const penBox = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.6), lineMat);
  penBox.rotation.x = -Math.PI / 2;
  penBox.position.set(0, 0.02, -4.4);
  const penTurf = new THREE.Mesh(
    new THREE.PlaneGeometry(6.9, 3.35),
    new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.85 }),
  );
  penTurf.rotation.x = -Math.PI / 2;
  penTurf.position.set(0, 0.03, -4.45);
  group.add(penBox, penTurf);

  // Full Football Goalposts & Netting on North Wall
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 10), steelMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 2.35, -6.2);
  for (const gx of [-2.2, 2.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.35, 10), steelMat);
    post.position.set(gx, 1.18, -6.2);
    group.add(post);
  }
  const goalNet = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 2.3, 1.1),
    new THREE.MeshPhysicalMaterial({ color: '#f8fafc', transparent: true, opacity: 0.25, roughness: 0.8 }),
  );
  goalNet.position.set(0, 1.15, -6.8);
  group.add(crossbar, goalNet);

  // Soccer Ball on Penalty Spot (z = -2.2)
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 14),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 }),
  );
  ball.position.set(0, 0.24, -2.2);
  ball.castShadow = true;
  group.add(ball);

  // Side Spectator Bleachers (Left Wall)
  for (let row = 0; row < 2; row++) {
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.45, 9.2),
      new THREE.MeshStandardMaterial({ color: row === 0 ? '#0284c7' : '#eab308', roughness: 0.6 }),
    );
    bench.position.set(-8.9 + row * 1.15, 0.35 + row * 0.42, -0.8);
    group.add(bench);
  }

  // Fitness Gym Zone (Right Side: Squat Rack, Dumbbell Bench & Treadmill)
  const gymMat = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.08, 7.2),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 }),
  );
  gymMat.position.set(7.6, 0.04, -0.5);
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.2), darkMat);
  rackBase.position.set(8.2, 1.1, -2.4);
  const barbell = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), steelMat);
  barbell.rotation.z = Math.PI / 2;
  barbell.position.set(7.6, 1.45, -2.4);
  const benchPress = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 1.9), darkMat);
  benchPress.position.set(7.4, 0.25, 0.6);
  const treadmill = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 2.0), darkMat);
  treadmill.position.set(8.2, 0.14, 3.0);
  const treadDash = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.2), darkMat);
  treadDash.position.set(8.2, 0.72, 2.15);
  group.add(gymMat, rackBase, barbell, benchPress, treadmill, treadDash);

  const interactables: VenueInteractable[] = [
    {
      id: 'stadium_penalty_spot',
      kind: 'stadium_penalty',
      emoji: '⚽',
      labelKey: 'stadium.play_penalty',
      x: 0,
      z: -1.35,
      pose: 'celebrate',
    },
    {
      id: 'stadium_gym_rack',
      kind: 'stadium_gym',
      emoji: '🏋️',
      labelKey: 'stadium.train_gym',
      x: 6.2,
      z: 0.6,
      pose: 'work_craft',
    },
    {
      id: 'stadium_exit_door',
      kind: 'exit',
      emoji: '🚪',
      labelKey: 'stadium.exit',
      x: 0,
      z: halfD - 0.8,
    },
  ];

  const npcs: VenueNpcSpot[] = [
    {
      id: 'stadium_keeper',
      name: 'Gardien Héritier',
      role: 'coworker',
      x: 0,
      z: -5.75,
      yaw: 0,
      pose: 'idle',
      outfitColor: '#f59e0b',
      skinTone: '#5a3322',
    },
    {
      id: 'stadium_coach',
      name: 'Coach Léopard',
      role: 'coworker',
      x: 5.5,
      z: -2.0,
      yaw: -Math.PI / 2,
      pose: 'work_service',
      outfitColor: '#0284c7',
      skinTone: '#7c4b32',
    },
  ];

  return {
    group,
    interactables,
    npcs,
    partyLights: [],
    halfWidth: halfW,
    halfDepth: halfD,
    spawnX: 0,
    spawnZ: halfD - 1.9,
  };
}

