import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CITIES,
  FURNITURE_STYLE_META,
  VEHICLES,
  getLandmarkEntranceCoords,
} from '../shared/gameData';
import type {
  ActiveRideRequest,
  ActiveVenueState,
  BuildingType,
  CityId,
  CustomHouseDesign,
  DesignCameraView,
  DesignToolId,
  GraphicsQuality,
  PlayerProfile,
  PublicPlayerSummary,
  RideLookMode,
  RideTrafficState,
  WorldEnvironmentState,
} from '../shared/types';
import {
  animateCharacterRig,
  createAirportRunwayComplex,
  createBuildingMesh,
  createCharacterRig,
  createCommercialAirlinerMesh,
  createDetailedPalmTree,
  createRoadTexture,
  createSidewalkTexture,
  createTerrainTexture,
  createVehicleMesh,
  createWaxAwningTexture,
  type CharacterActionPose,
  type CharacterRig,
  type VehicleRig,
} from '../engine/models3d';
import {
  createDesignGhostMesh,
  createHouseInteriorScene,
  createParkMesh,
  createResidentialHouseMesh,
  type InteriorInteractable,
} from '../engine/house3d';
import {
  createPartyVenueScene,
  createShopInteriorScene,
  createStadiumVenueScene,
  createWorkplaceInteriorScene,
  type VenueInteractable,
} from '../engine/venues3d';
import { audioEngine } from '../engine/audioEngine';
import { STREET_VENDOR_SPOTS, populateCityDistricts } from '../engine/cityDistricts';

export interface DoorTransitionState {
  id: string;
  targetX: number;
  targetZ: number;
  targetYaw: number;
  kind: 'enter' | 'exit';
  startedAt: number;
}

export interface NearestInteractable {
  id: string;
  emoji: string;
  labelKey: string;
  type: BuildingType;
  propertyId?: string;
  interiorType?:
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
  venueInteract?: VenueInteractable;
  targetId?: string;
  itemId?: string;
  npcName?: string;
  npcRole?: string;
  distance: number;
  rotY?: number;
  sleepX?: number;
  sleepY?: number;
  sleepZ?: number;
}

export interface LivePlayerAction {
  id: string;
  pose: CharacterActionPose | 'work_drive';
  label: string;
  emoji: string;
  durationMs: number;
  startedAt: number;
  targetBuildingType?: BuildingType;
  targetInteriorType?: 'bed';
  driveVehicleModelId?: string;
  driveVehicleColor?: string;
  rewardText?: string;
}

export type CameraMode = 'house_isometric' | 'third_person' | 'first_person' | 'cinematic';

export interface HouseDesignCanvasConfig {
  active: boolean;
  cameraView: DesignCameraView;
  tool: DesignToolId;
  design: CustomHouseDesign | null;
  selectedId: string | null;
  selectedCatalogItemId: string;
  previewColor: string;
  previewStyle: string;
  previewRotation: number;
  onCanvasTap: (hit: {
    x: number;
    z: number;
    hitKind?: 'furniture' | 'wall' | 'room' | 'opening' | 'extension' | 'garden' | 'floor';
    hitId?: string;
  }) => void;
}

interface CongoWorldCanvasProps {
  player: PlayerProfile | null;
  world: WorldEnvironmentState;
  remotePlayers: PublicPlayerSummary[];
  drivingMode: boolean;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  insidePropertyId: string | null;
  insideVenue?: ActiveVenueState | null;
  carryingBags?: boolean;
  doorTransition?: DoorTransitionState | null;
  activeAction: LivePlayerAction | null;
  activeRide: ActiveRideRequest | null;
  rideLookMode: RideLookMode;
  designConfig?: HouseDesignCanvasConfig | null;
  runwayLaunch?: { seq: number; x: number; z: number; yaw: number } | null;
  boatLaunch?: { seq: number; x: number; z: number; yaw: number } | null;
  touchMoveRef: React.MutableRefObject<{ x: number; y: number }>;
  cameraZoomDeltaRef?: React.MutableRefObject<number>;
  onPositionBroadcast: (pos: { x: number; y: number; z: number; yaw: number }) => void;
  onNearestLandmark: (nearest: NearestInteractable | null) => void;
  onInteractLandmark: (landmark: NearestInteractable) => void;
  onDoorTransitionComplete?: () => void;
  onToggleDrive: () => void;
  onFuelTick: (deltaBurn: number) => void;
  onClearAction: () => void;
  onRideUpdate: (status: { trafficState: RideTrafficState; remainingMeters: number }) => void;
  onRideComplete: (arrived: boolean) => void;
  onSpeedTrap?: () => void;
  onRegisterCapturePhoto?: (captureFn: (() => string | null) | null) => void;
}

const VERT_ROADS = [-82, -50, -16, 16, 50, 82];
const HORIZ_ROADS = [-42, 0, 42];

function nearestCoord(val: number, options: number[]): number {
  let best = options[0];
  let bestD = Math.abs(val - best);
  for (let i = 1; i < options.length; i++) {
    const d = Math.abs(val - options[i]);
    if (d < bestD) {
      bestD = d;
      best = options[i];
    }
  }
  return best;
}

function buildCityRoadRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): { x: number; z: number }[] {
  const vx1 = nearestCoord(fromX, VERT_ROADS);
  const hz1 = nearestCoord(fromZ, HORIZ_ROADS);
  const vx2 = nearestCoord(toX, VERT_ROADS);
  const hz2 = nearestCoord(toZ, HORIZ_ROADS);

  const raw: { x: number; z: number }[] = [];
  const distToHoriz = Math.abs(fromZ - hz1);
  const distToVert = Math.abs(fromX - vx1);

  if (distToHoriz <= distToVert) {
    // Enter nearest East-West avenue -> travel toward destination vertical avenue -> turn to destination E-W avenue
    const laneZ1 = hz1 + (vx2 >= fromX ? 2.0 : -2.0);
    const laneX2 = vx2 + (hz2 >= hz1 ? -2.0 : 2.0);
    const laneZ2 = hz2 + (toX >= vx2 ? 2.0 : -2.0);
    raw.push(
      { x: fromX, z: laneZ1 },
      { x: laneX2, z: laneZ1 },
      { x: laneX2, z: laneZ2 },
      { x: toX, z: laneZ2 },
      { x: toX, z: toZ },
    );
  } else {
    // Enter nearest North-South avenue -> travel to destination East-West avenue -> turn to destination
    const laneX1 = vx1 + (hz2 >= fromZ ? -2.0 : 2.0);
    const laneZ2 = hz2 + (toX >= vx1 ? 2.0 : -2.0);
    raw.push(
      { x: laneX1, z: fromZ },
      { x: laneX1, z: laneZ2 },
      { x: toX, z: laneZ2 },
      { x: toX, z: toZ },
    );
  }

  // Deduplicate ultra-close consecutive waypoints
  const cleaned: { x: number; z: number }[] = [];
  let prevX = fromX;
  let prevZ = fromZ;
  for (const pt of raw) {
    if (Math.hypot(pt.x - prevX, pt.z - prevZ) > 2.2) {
      cleaned.push(pt);
      prevX = pt.x;
      prevZ = pt.z;
    }
  }
  if (cleaned.length === 0 || Math.hypot(toX - prevX, toZ - prevZ) > 0.5) {
    cleaned.push({ x: toX, z: toZ });
  }
  return cleaned;
}

// Module-scope reusable math objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _airlinerPos = new THREE.Vector3();
const _airlinerNext = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

function evalAirlinerFlight(tSec: number, out: THREE.Vector3): void {
  const period = 36;
  const u = ((tSec % period) + period) % period / period;

  if (u < 0.22) {
    // Runway 09/27 roll & rotation climbout eastbound along z = 118
    const s = u / 0.22;
    const x = THREE.MathUtils.lerp(-68, 72, s);
    const climb = s > 0.62 ? Math.pow((s - 0.62) / 0.38, 1.7) * 9.5 : 0;
    out.set(x, climb, 118);
  } else if (u < 0.44) {
    // Climbing sweeping turn north over the eastern skyline
    const s = (u - 0.22) / 0.22;
    const angle = THREE.MathUtils.lerp(Math.PI * 0.5, -Math.PI * 0.5, s);
    const x = 72 + Math.sin(angle) * 78;
    const z = 24 + Math.cos(angle) * 94;
    const y = THREE.MathUtils.lerp(9.5, 34, Math.sin(s * Math.PI * 0.5));
    out.set(x, y, z);
  } else if (u < 0.68) {
    // Scenic westbound pass above the Congo River & city center
    const s = (u - 0.44) / 0.24;
    const x = THREE.MathUtils.lerp(72, -72, s);
    const z = -70 - Math.sin(s * Math.PI) * 14;
    const y = 34 + Math.sin(s * Math.PI) * 4;
    out.set(x, y, z);
  } else if (u < 0.88) {
    // Base turn west of city lining back up with Runway 09/27
    const s = (u - 0.68) / 0.2;
    const angle = THREE.MathUtils.lerp(-Math.PI * 0.5, -Math.PI * 1.5, s);
    const x = -72 + Math.sin(angle) * 78;
    const z = 24 + Math.cos(angle) * 94;
    const y = THREE.MathUtils.lerp(34, 10.5, s);
    out.set(x, y, z);
  } else {
    // Final Eastbound approach & smooth flare to touchdown at x = -68, z = 118
    const s = (u - 0.88) / 0.12;
    const x = THREE.MathUtils.lerp(-150, -68, s);
    const y = 10.5 * Math.pow(1 - s, 1.35);
    out.set(x, y, 118);
  }
}

interface CamBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  cx: number;
  cz: number;
}

function rayAabbFraction(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  b: CamBox,
): number | null {
  // Ignore box if ray origin is already inside it
  if (
    ox >= b.minX &&
    ox <= b.maxX &&
    oy >= b.minY &&
    oy <= b.maxY &&
    oz >= b.minZ &&
    oz <= b.maxZ
  ) {
    return null;
  }
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ox < b.minX || ox > b.maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (b.minX - ox) * inv;
    let t2 = (b.maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-6) {
    if (oy < b.minY || oy > b.maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (b.minY - oy) * inv;
    let t2 = (b.maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < b.minZ || oz > b.maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (b.minZ - oz) * inv;
    let t2 = (b.maxZ - oz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= 1 ? tmin : null;
}

function collectCamColliders(
  root: THREE.Object3D,
  out: CamBox[],
  minSpan: number,
  maxSpan: number,
  minHeight: number,
) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (!obj.geometry) return;
    box.setFromObject(obj);
    if (box.isEmpty()) return;
    const sx = box.max.x - box.min.x;
    const sy = box.max.y - box.min.y;
    const sz = box.max.z - box.min.z;
    if (
      sx >= minSpan &&
      sz >= minSpan &&
      sy >= minHeight &&
      sx < maxSpan &&
      sz < maxSpan &&
      box.min.y < 4.8 &&
      box.max.y > minHeight
    ) {
      out.push({
        minX: box.min.x,
        maxX: box.max.x,
        minY: box.min.y,
        maxY: box.max.y,
        minZ: box.min.z,
        maxZ: box.max.z,
        cx: (box.min.x + box.max.x) * 0.5,
        cz: (box.min.z + box.max.z) * 0.5,
      });
    }
  });
}

interface PillarObstacle {
  x: number;
  z: number;
  r: number;
}

interface VehicleFootprint {
  halfW: number;
  halfL: number;
  radius: number;
}

function getVehicleFootprint(modelId?: string): VehicleFootprint {
  if (modelId === 'moto_wewa') return { halfW: 0.45, halfL: 1.05, radius: 0.85 };
  if (modelId === 'private_jet') return { halfW: 2.35, halfL: 3.4, radius: 2.45 };
  if (modelId === 'limo_gombe' || modelId === 'bus_transco') {
    return { halfW: 1.15, halfL: 3.35, radius: 1.95 };
  }
  if (modelId === 'truck_katanga' || modelId === 'cargo_truck') {
    return { halfW: 1.2, halfL: 3.05, radius: 1.88 };
  }
  if (modelId === 'luxury_royale_congo') {
    return { halfW: 1.1, halfL: 2.7, radius: 1.68 };
  }
  if (
    modelId === 'pickup_kasai' ||
    modelId === 'hypercar_diamond' ||
    modelId === 'hypercar_sovereign_1t'
  ) {
    return { halfW: 1.12, halfL: 2.52, radius: 1.62 };
  }
  return { halfW: 1.04, halfL: 2.32, radius: 1.48 };
}

function collectVehicleObstacles(root: THREE.Object3D, out: CamBox[]) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (!obj.geometry) return;
    box.setFromObject(obj);
    if (box.isEmpty()) return;
    const sx = box.max.x - box.min.x;
    const sy = box.max.y - box.min.y;
    const sz = box.max.z - box.min.z;
    // Catch buildings, houses, walls, fences, parked cars, stalls & fountain while ignoring roads, sidewalks, awnings & high tree crowns
    if (
      sx >= 0.32 &&
      sz >= 0.32 &&
      sx < 44 &&
      sz < 44 &&
      sy >= 0.48 &&
      box.min.y < 1.65 &&
      box.max.y > 0.48
    ) {
      out.push({
        minX: box.min.x,
        maxX: box.max.x,
        minY: box.min.y,
        maxY: box.max.y,
        minZ: box.min.z,
        maxZ: box.max.z,
        cx: (box.min.x + box.max.x) * 0.5,
        cz: (box.min.z + box.max.z) * 0.5,
      });
    }
  });
}

function pushCircleOutAabb(
  pos: { x: number; z: number },
  radius: number,
  b: CamBox,
): { nx: number; nz: number; hit: boolean } {
  const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
  const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return { nx: 0, nz: 0, hit: false };

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const push = radius - dist;
    pos.x += nx * push;
    pos.z += nz * push;
    return { nx, nz, hit: true };
  }

  // Center inside AABB: push out along nearest face
  const penLeft = pos.x - b.minX;
  const penRight = b.maxX - pos.x;
  const penTop = pos.z - b.minZ;
  const penBottom = b.maxZ - pos.z;
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);
  if (minPen === penLeft) {
    pos.x = b.minX - radius;
    return { nx: -1, nz: 0, hit: true };
  }
  if (minPen === penRight) {
    pos.x = b.maxX + radius;
    return { nx: 1, nz: 0, hit: true };
  }
  if (minPen === penTop) {
    pos.z = b.minZ - radius;
    return { nx: 0, nz: -1, hit: true };
  }
  pos.z = b.maxZ + radius;
  return { nx: 0, nz: 1, hit: true };
}

const NPC_NAMES = [
  'Mama Esperance',
  'Papa Kabongo',
  'Chantal M.',
  'Dieudonné K.',
  'Sapeur Olivier',
  'Amina N.',
  'Jean-Luc B.',
  'Grâce T.',
  'Trésor L.',
  'Mireille Z.',
  'Patrick M.',
  'Bénédicte K.',
  'Fiston P.',
  'Solange D.',
  'Cédric N.',
  'Clarisse W.',
  'Junior B.',
  'Nadine E.',
  'Aristote M.',
  'Yolande K.',
  'Hervé S.',
  'Rachelle O.',
  'Michel T.',
  'Béatrice L.',
  'Gaston V.',
  'Estelle P.',
  'Koffi D.',
  'Maman Jolie',
  'Serge Kalala',
  'Deborah Lukusa',
  'Bienvenu K.',
  'Dorcas M.',
  'Emmanuel Ilunga',
  'Prisca T.',
  'Jonathan N.',
  'Blandine K.',
  'Moïse Katumba',
  'Sandrine B.',
  'Thierry Mbala',
  'Christelle M.',
  'Arnold Tshisekedi',
  'Laetitia N.',
  'Fabrice Mukendi',
  'Sylvie Kasongo',
  'Patient N.',
  'Evelyne M.',
  'Rodrig B.',
  'Nathalie K.',
  'Samuel Mwamba',
  'Gloria T.',
  'Didier B.',
  'Espérance L.',
  'Christian Ngoy',
  'Francine K.',
  'Yves Bolasie',
  'Merveille M.',
  'Innocent K.',
  'Jocelyne D.',
  'Hervé Kabasele',
  'Divine N.',
];

const NPC_ROLES = [
  'vendor',
  'shopper',
  'neighbor',
  'worker',
  'commuter',
  'artisan',
  'student',
  'musician',
  'athlete',
];

export default function CongoWorldCanvas({
  player,
  world,
  remotePlayers,
  drivingMode,
  cameraMode,
  graphicsQuality,
  insidePropertyId,
  insideVenue = null,
  carryingBags = false,
  doorTransition = null,
  activeAction,
  activeRide,
  rideLookMode,
  designConfig = null,
  runwayLaunch = null,
  boatLaunch = null,
  touchMoveRef,
  cameraZoomDeltaRef,
  onPositionBroadcast,
  onNearestLandmark,
  onInteractLandmark,
  onDoorTransitionComplete,
  onToggleDrive,
  onFuelTick,
  onClearAction,
  onRideUpdate,
  onRideComplete,
  onSpeedTrap,
  onRegisterCapturePhoto,
}: CongoWorldCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  // Refs synced from React props so WebGL canvas never tears down
  const playerRef = useRef(player);
  const worldRef = useRef(world);
  const remoteRef = useRef(remotePlayers);
  const drivingRef = useRef(drivingMode);
  const camModeRef = useRef(cameraMode);
  const gfxRef = useRef<GraphicsQuality>(graphicsQuality);
  const insidePropRef = useRef(insidePropertyId);
  const insideVenueRef = useRef<ActiveVenueState | null>(insideVenue);
  const carryingBagsRef = useRef(carryingBags);
  const doorTransitionRef = useRef<DoorTransitionState | null>(doorTransition);
  const actionRef = useRef<LivePlayerAction | null>(activeAction);
  const rideRef = useRef<ActiveRideRequest | null>(activeRide);
  const rideLookRef = useRef<RideLookMode>(rideLookMode);
  const designConfigRef = useRef<HouseDesignCanvasConfig | null>(designConfig);
  const runwayLaunchRef = useRef(runwayLaunch);
  const boatLaunchRef = useRef(boatLaunch);
  const zoomDeltaRef = useRef(cameraZoomDeltaRef);
  const callbacksRef = useRef({
    onPositionBroadcast,
    onNearestLandmark,
    onInteractLandmark,
    onDoorTransitionComplete,
    onToggleDrive,
    onFuelTick,
    onClearAction,
    onRideUpdate,
    onRideComplete,
    onSpeedTrap,
    onRegisterCapturePhoto,
  });

  playerRef.current = player;
  worldRef.current = world;
  remoteRef.current = remotePlayers;
  drivingRef.current = drivingMode;
  camModeRef.current = cameraMode;
  gfxRef.current = graphicsQuality;
  insidePropRef.current = insidePropertyId;
  insideVenueRef.current = insideVenue;
  carryingBagsRef.current = carryingBags;
  doorTransitionRef.current = doorTransition;
  actionRef.current = activeAction;
  rideRef.current = activeRide;
  rideLookRef.current = rideLookMode;
  designConfigRef.current = designConfig;
  runwayLaunchRef.current = runwayLaunch;
  boatLaunchRef.current = boatLaunch;
  zoomDeltaRef.current = cameraZoomDeltaRef;
  callbacksRef.current = {
    onPositionBroadcast,
    onNearestLandmark,
    onInteractLandmark,
    onDoorTransitionComplete,
    onToggleDrive,
    onFuelTick,
    onClearAction,
    onRideUpdate,
    onRideComplete,
    onSpeedTrap,
    onRegisterCapturePhoto,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL probe
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#7dd3fc');
    scene.fog = new THREE.FogExp2('#93c5fd', 0.0042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      56,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.14,
      440,
    );
    camera.position.set(0, 3.2, 23.5);

    // Subtle Ultra-preset Post-Processing Pipeline (skipped cleanly on Software GL)
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, Math.max(1, container.clientHeight)),
      0.26,
      0.38,
      0.88,
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    callbacksRef.current.onRegisterCapturePhoto?.(() => {
      if (disposed) return null;
      try {
        const insideAny = Boolean(insidePropRef.current || insideVenueRef.current);
        if (gfxRef.current === 'ultra' && !isSoftwareGl && !insideAny) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
        const snapCanvas = document.createElement('canvas');
        snapCanvas.width = 360;
        snapCanvas.height = 220;
        const ctx = snapCanvas.getContext('2d');
        if (!ctx) return null;
        const src = renderer.domElement;
        const srcAspect = src.width / Math.max(1, src.height);
        const dstAspect = snapCanvas.width / snapCanvas.height;
        let sx = 0;
        let sy = 0;
        let sw = src.width;
        let sh = src.height;
        if (srcAspect > dstAspect) {
          sw = Math.floor(src.height * dstAspect);
          sx = Math.floor((src.width - sw) / 2);
        } else {
          sh = Math.floor(src.width / dstAspect);
          sy = Math.floor((src.height - sh) / 2);
        }
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, snapCanvas.width, snapCanvas.height);
        return snapCanvas.toDataURL('image/jpeg', 0.72);
      } catch {
        return null;
      }
    });

    // 3-Point Outdoor Daylight Rig (<= 3 shadow casters, tight player-centered frustum)
    const hemiLight = new THREE.HemisphereLight('#bfe4ff', '#6b4f35', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2d6', 1.78);
    sunLight.position.set(45, 70, 35);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -52;
    sunLight.shadow.camera.right = 52;
    sunLight.shadow.camera.top = 52;
    sunLight.shadow.camera.bottom = -52;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 190;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Shared dynamic materials
    const windowMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#fbbf24',
      emissiveIntensity: 0.1,
      roughness: 0.18,
      metalness: 0.55,
    });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.2,
    });

    const cityGroup = new THREE.Group();
    scene.add(cityGroup);

    const interiorGroup = new THREE.Group();
    interiorGroup.visible = false;
    scene.add(interiorGroup);

    const remoteGroup = new THREE.Group();
    scene.add(remoteGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const awningTex = createWaxAwningTexture(maxAniso);

    // Rain particle system
    const rainCount = 900;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 140;
      rainPositions[i * 3 + 1] = Math.random() * 40;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: '#cbd5e1',
      size: 0.35,
      transparent: true,
      opacity: 0.65,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);

    // Shower droplet particle system (visible during character shower animation)
    const showerCount = 72;
    const showerPos = new Float32Array(showerCount * 3);
    for (let i = 0; i < showerCount; i++) {
      showerPos[i * 3] = (Math.random() - 0.5) * 0.52;
      showerPos[i * 3 + 1] = Math.random() * 2.1;
      showerPos[i * 3 + 2] = (Math.random() - 0.5) * 0.52;
    }
    const showerGeo = new THREE.BufferGeometry();
    showerGeo.setAttribute('position', new THREE.BufferAttribute(showerPos, 3));
    const showerMat = new THREE.PointsMaterial({
      color: '#7dd3fc',
      size: 0.085,
      transparent: true,
      opacity: 0.82,
    });
    const showerPoints = new THREE.Points(showerGeo, showerMat);
    showerPoints.visible = false;
    scene.add(showerPoints);

    // Traffic & Pedestrians & District Props pools
    interface TrafficActor {
      mesh: THREE.Group;
      leanGroup: THREE.Group;
      wheels: THREE.Object3D[];
      headlights: THREE.MeshStandardMaterial;
      tailLights: THREE.MeshStandardMaterial;
      driverRig: CharacterRig | null;
      isMotorcycle: boolean;
      halfW: number;
      halfL: number;
      axis: 'x' | 'z';
      dir: 1 | -1;
      lane: number;
      speed: number;
      currentSpeed: number;
      phase: number;
    }
    interface PedestrianActor {
      id: string;
      name: string;
      role: string;
      rig: CharacterRig;
      stationary: boolean;
      seller: boolean;
      homeX: number;
      homeZ: number;
      axis: 'x' | 'z';
      dir: 1 | -1;
      lane: number;
      speed: number;
      phase: number;
    }

    let trafficActors: TrafficActor[] = [];
    let pedActors: PedestrianActor[] = [];
    let lodTrees: THREE.Group[] = [];
    let staticCamColliders: CamBox[] = [];
    let vehicleObstacles: CamBox[] = [];
    let pillarObstacles: PillarObstacle[] = [];
    let interiorCamColliders: CamBox[] = [];
    let landmarkMarkers: {
      id: string;
      emoji: string;
      labelKey: string;
      type: BuildingType;
      propertyId?: string;
      x: number;
      z: number;
      ring: THREE.Mesh;
    }[] = [];
    let builtCityId: CityId | null = null;
    let builtCityHousingSig = '';
    let builtQuality: GraphicsQuality | null = null;
    let airportRadarObj: THREE.Object3D | null = null;
    let airportBeaconMat: THREE.MeshStandardMaterial | null = null;
    let airlinerFlyover: THREE.Group | null = null;
    let handledRunwayLaunchSeq = 0;
    let handledBoatLaunchSeq = 0;
    let activeBedSleepY = 0.72;
    let lastBedStandPos: { x: number; z: number } | null = null;

    let policeCar: VehicleRig | null = null;
    let policeSirenRedMat: THREE.MeshStandardMaterial | null = null;
    let policeSirenBlueMat: THREE.MeshStandardMaterial | null = null;
    let policePatrolProgress = 0;
    let lastSpeedTrapAt = -30;

    let interiorInteractables: InteriorInteractable[] = [];
    let venueInteractables: VenueInteractable[] = [];
    let venueNpcActors: { rig: CharacterRig; pose: CharacterActionPose; phase: number }[] = [];
    let venuePartyLights: THREE.PointLight[] = [];
    let interiorHalfW = 6;
    let interiorHalfD = 5;
    let builtInsideSig = '';
    let wasInside = false;
    let wasPartyAudio = false;
    const savedOutdoorPos = { x: 0, z: 18, yaw: Math.PI };

    function clearGroup(grp: THREE.Group) {
      while (grp.children.length > 0) {
        grp.remove(grp.children[0]);
      }
    }

    const _trafficBox: CamBox = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, cx: 0, cz: 0 };

    function resolveCarPhysicalCollisions(
      pos: { x: number; z: number },
      fp: VehicleFootprint,
      includeTraffic = true,
    ): { hit: boolean; nx: number; nz: number } {
      let hit = false;
      let accNx = 0;
      let accNz = 0;

      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < vehicleObstacles.length; i++) {
          const b = vehicleObstacles[i];
          if (Math.abs(b.cx - pos.x) > 28 || Math.abs(b.cz - pos.z) > 28) continue;
          const res = pushCircleOutAabb(pos, fp.radius, b);
          if (res.hit) {
            hit = true;
            accNx += res.nx;
            accNz += res.nz;
          }
        }

        for (let i = 0; i < pillarObstacles.length; i++) {
          const p = pillarObstacles[i];
          const dx = pos.x - p.x;
          const dz = pos.z - p.z;
          const minDist = fp.radius + p.r;
          const dSq = dx * dx + dz * dz;
          if (dSq < minDist * minDist) {
            const dist = Math.sqrt(dSq) || 0.001;
            const nx = dx / dist;
            const nz = dz / dist;
            const push = minDist - dist;
            pos.x += nx * push;
            pos.z += nz * push;
            hit = true;
            accNx += nx;
            accNz += nz;
          }
        }

        if (includeTraffic) {
          for (let i = 0; i < trafficActors.length; i++) {
            const ta = trafficActors[i];
            const tx = ta.mesh.position.x;
            const tz = ta.mesh.position.z;
            if (Math.abs(tx - pos.x) > 10 || Math.abs(tz - pos.z) > 10) continue;
            const hx = ta.axis === 'x' ? ta.halfL : ta.halfW;
            const hz = ta.axis === 'z' ? ta.halfL : ta.halfW;
            _trafficBox.minX = tx - hx;
            _trafficBox.maxX = tx + hx;
            _trafficBox.minZ = tz - hz;
            _trafficBox.maxZ = tz + hz;
            const res = pushCircleOutAabb(pos, fp.radius * 0.92, _trafficBox);
            if (res.hit) {
              hit = true;
              accNx += res.nx;
              accNz += res.nz;
            }
          }
        }
      }

      const len = Math.hypot(accNx, accNz);
      return { hit, nx: len > 1e-4 ? accNx / len : 0, nz: len > 1e-4 ? accNz / len : 0 };
    }

    function scanCarForwardHazard(
      px: number,
      pz: number,
      dirX: number,
      dirZ: number,
      fp: VehicleFootprint,
      lookAhead: number,
    ): {
      minGap: number;
      hazardSpeed: number;
      leftBlocked: boolean;
      rightBlocked: boolean;
      steerHint: number;
    } {
      let minGap = 999;
      let hazardSpeed = 99;
      let leftBlocked = false;
      let rightBlocked = false;
      let centerHitGap = 999;

      const latX = dirZ;
      const latZ = -dirX;

      // 1. Dynamic Traffic Vehicles (same lane + cross-traffic)
      for (let i = 0; i < trafficActors.length; i++) {
        const ta = trafficActors[i];
        const rx = ta.mesh.position.x - px;
        const rz = ta.mesh.position.z - pz;
        if (Math.abs(rx) > lookAhead + 6 || Math.abs(rz) > lookAhead + 6) continue;

        const ahead = rx * dirX + rz * dirZ;
        const lat = rx * latX + rz * latZ;
        const taAlong =
          ta.axis === 'x'
            ? Math.abs(dirX) * ta.halfL + Math.abs(dirZ) * ta.halfW
            : Math.abs(dirZ) * ta.halfL + Math.abs(dirX) * ta.halfW;
        const taAcross =
          ta.axis === 'x'
            ? Math.abs(dirZ) * ta.halfL + Math.abs(dirX) * ta.halfW
            : Math.abs(dirX) * ta.halfL + Math.abs(dirZ) * ta.halfW;

        const gap = ahead - (fp.halfL + taAlong);
        const corridorW = fp.halfW + taAcross + 0.35;

        if (gap > -0.6 && gap < lookAhead) {
          if (Math.abs(lat) < corridorW) {
            if (gap < minGap) {
              minGap = gap;
              centerHitGap = gap;
              hazardSpeed = ta.currentSpeed;
            }
          }
          if (lat < 0 && lat > -(corridorW + 2.1)) leftBlocked = true;
          if (lat > 0 && lat < corridorW + 2.1) rightBlocked = true;
        }
      }

      // 2. Static Buildings, Walls, Parked Cars & Median Pillars
      const probeStart = Math.max(0.6, fp.halfL * 0.65);
      const stepLen = 0.85;
      for (let d = probeStart; d <= lookAhead + fp.halfL; d += stepLen) {
        const sx = px + dirX * d;
        const sz = pz + dirZ * d;
        const gap = d - fp.halfL;

        let cHit = false;
        for (let i = 0; i < vehicleObstacles.length; i++) {
          const b = vehicleObstacles[i];
          if (Math.abs(b.cx - sx) > 22 || Math.abs(b.cz - sz) > 22) continue;
          if (
            sx + fp.halfW + 0.15 > b.minX &&
            sx - fp.halfW - 0.15 < b.maxX &&
            sz + fp.halfW + 0.15 > b.minZ &&
            sz - fp.halfW - 0.15 < b.maxZ
          ) {
            cHit = true;
            break;
          }
        }
        if (!cHit) {
          for (let i = 0; i < pillarObstacles.length; i++) {
            const p = pillarObstacles[i];
            const rad = fp.halfW + p.r + 0.15;
            if ((sx - p.x) * (sx - p.x) + (sz - p.z) * (sz - p.z) < rad * rad) {
              cHit = true;
              break;
            }
          }
        }

        if (cHit && gap < minGap) {
          minGap = gap;
          centerHitGap = gap;
          hazardSpeed = 0;
        }

        // Check left/right escape feelers so avoidance steers toward open space
        if (d < Math.min(lookAhead + fp.halfL, 8.5)) {
          const lx = sx - latX * 1.9;
          const lz = sz - latZ * 1.9;
          const rxp = sx + latX * 1.9;
          const rzp = sz + latZ * 1.9;
          for (let i = 0; i < vehicleObstacles.length; i++) {
            const b = vehicleObstacles[i];
            if (Math.abs(b.cx - sx) > 22 || Math.abs(b.cz - sz) > 22) continue;
            if (lx > b.minX - 0.7 && lx < b.maxX + 0.7 && lz > b.minZ - 0.7 && lz < b.maxZ + 0.7) {
              leftBlocked = true;
            }
            if (rxp > b.minX - 0.7 && rxp < b.maxX + 0.7 && rzp > b.minZ - 0.7 && rzp < b.maxZ + 0.7) {
              rightBlocked = true;
            }
          }
        }
        if (cHit) break;
      }

      let steerHint = 0;
      if (centerHitGap < lookAhead) {
        if (!leftBlocked && rightBlocked) steerHint = 1;
        else if (!rightBlocked && leftBlocked) steerHint = -1;
        else if (!leftBlocked && !rightBlocked) steerHint = 1;
      }

      return { minGap, hazardSpeed, leftBlocked, rightBlocked, steerHint };
    }

    function applyQualityPreset(q: GraphicsQuality) {
      builtQuality = q;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
      if (isSoftwareGl) {
        renderer.setPixelRatio(1);
        sunLight.castShadow = false;
        return;
      }
      if (q === 'low') {
        renderer.setPixelRatio(Math.min(dpr, 1.0));
        renderer.shadowMap.enabled = false;
        sunLight.castShadow = false;
      } else if (q === 'medium') {
        renderer.setPixelRatio(Math.min(dpr, 1.35));
        renderer.shadowMap.enabled = true;
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(1024, 1024);
      } else if (q === 'high') {
        renderer.setPixelRatio(Math.min(dpr, 1.85));
        renderer.shadowMap.enabled = true;
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
      } else {
        renderer.setPixelRatio(Math.min(dpr, 2.0));
        renderer.shadowMap.enabled = true;
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
      }
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
      onResize();
    }

    function buildCityScene(cityId: CityId, curPlayer: PlayerProfile | null, quality: GraphicsQuality) {
      builtCityId = cityId;
      clearGroup(cityGroup);
      trafficActors = [];
      pedActors = [];
      lodTrees = [];
      staticCamColliders = [];
      vehicleObstacles = [];
      pillarObstacles = [];
      landmarkMarkers = [];
      airportRadarObj = null;
      airportBeaconMat = null;
      airlinerFlyover = null;
      policeCar = null;
      policeSirenRedMat = null;
      policeSirenBlueMat = null;

      const city = CITIES.find((c) => c.id === cityId) || CITIES[0];

      // 1. Extended Textured Terrain
      const terrainTex = createTerrainTexture(maxAniso, city.palette.ground);
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(540, 520),
        new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.92 }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      cityGroup.add(ground);

      // 2. Congo River / Lake Kivu Water Perimeter
      const river = new THREE.Mesh(
        new THREE.PlaneGeometry(540, 100),
        new THREE.MeshPhysicalMaterial({
          color: city.palette.water,
          roughness: 0.14,
          metalness: 0.15,
          clearcoat: 0.9,
        }),
      );
      river.rotation.x = -Math.PI / 2;
      river.position.set(0, 0.03, -130);
      cityGroup.add(river);

      // 3. Expanded Asphalt Road Network + Textured Paver Sidewalks
      const roadTexNS = createRoadTexture(maxAniso, city.palette.road);
      roadTexNS.repeat.set(1, 14);
      const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.72 });

      const roadTexEW = createRoadTexture(maxAniso, city.palette.road);
      roadTexEW.repeat.set(1, 20);
      const roadMatEW = new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.72 });

      const sidewalkTex = createSidewalkTexture(maxAniso);
      const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.85 });

      for (const rx of [-82, -50, -16, 16, 50, 82]) {
        const walk = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.04, 190), sidewalkMat);
        walk.position.set(rx, 0.02, 0);
        walk.receiveShadow = true;
        cityGroup.add(walk);

        const road = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 190), roadMatNS);
        road.rotation.x = -Math.PI / 2;
        road.position.set(rx, 0.05, 0);
        road.receiveShadow = true;
        cityGroup.add(road);
      }
      for (const rz of [-42, 0, 42]) {
        const walk = new THREE.Mesh(new THREE.BoxGeometry(264, 0.04, 12.6), sidewalkMat);
        walk.position.set(0, 0.025, rz);
        walk.receiveShadow = true;
        cityGroup.add(walk);

        const road = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 264), roadMatEW);
        road.rotation.x = -Math.PI / 2;
        road.rotation.z = Math.PI / 2;
        road.position.set(0, 0.06, rz);
        road.receiveShadow = true;
        cityGroup.add(road);
      }

      // 4. Primary Landmarks, Residential Neighborhood Houses & City Park
      for (const lm of city.landmarks) {
        let bMesh: THREE.Group;
        if (lm.type === 'residential_house' && lm.propertyId) {
          const upgLv = curPlayer?.housing.houseUpgrades?.[lm.propertyId] || 1;
          const isMine = Boolean(
            curPlayer &&
              (curPlayer.housing.ownedPropertyIds.includes(lm.propertyId) ||
                curPlayer.housing.rentedPropertyId === lm.propertyId),
          );
          const customDes = isMine ? curPlayer?.housing.customDesigns?.[lm.propertyId] : null;
          bMesh = createResidentialHouseMesh(lm.propertyId, city, upgLv, isMine, windowMat, maxAniso, customDes);
        } else if (lm.type === 'park') {
          bMesh = createParkMesh(city);
        } else {
          bMesh = createBuildingMesh(lm.type, city, awningTex, windowMat, maxAniso);
        }

        bMesh.position.set(lm.x, 0, lm.z);
        if (lm.type !== 'park') {
          if (lm.z < 0) bMesh.rotation.y = 0;
          else bMesh.rotation.y = Math.PI;
        }
        if (lm.type === 'airport') {
          bMesh.traverse((child) => {
            if (child.userData.airportRadar) {
              airportRadarObj = child;
            } else if (child.userData.airportBeacon && (child as THREE.Mesh).material) {
              airportBeaconMat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            }
          });
        }
        cityGroup.add(bMesh);

        const entrance = getLandmarkEntranceCoords(lm);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.6, 2.15, 24),
          new THREE.MeshBasicMaterial({
            color:
              lm.propertyId &&
              curPlayer &&
              (curPlayer.housing.ownedPropertyIds.includes(lm.propertyId) ||
                curPlayer.housing.rentedPropertyId === lm.propertyId)
                ? '#10b981'
                : city.palette.accent,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.82,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(entrance.x, 0.08, entrance.z);
        cityGroup.add(ring);

        landmarkMarkers.push({
          id: lm.id,
          emoji: lm.emoji,
          labelKey: lm.labelKey,
          type: lm.type,
          propertyId: lm.propertyId,
          x: entrance.x,
          z: entrance.z,
          ring,
        });
      }

      // 5. Dense Surrounding Congolese Neighborhoods, Apartments, Markets, Parking, Airport Runway & Skyline
      populateCityDistricts(cityGroup, city, awningTex, windowMat, maxAniso, quality);
      cityGroup.add(createAirportRunwayComplex(city));
      airlinerFlyover = createCommercialAirlinerMesh(city.palette.accent);
      evalAirlinerFlight(0, _airlinerPos);
      airlinerFlyover.position.copy(_airlinerPos);
      airlinerFlyover.rotation.y = Math.PI / 2;
      cityGroup.add(airlinerFlyover);

      // Roaming City Police Patrol Cruiser with Lightbars
      policeCar = createVehicleMesh('sedan_gombe', '#0f172a');
      policeSirenRedMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#ef4444',
        emissiveIntensity: 1.5,
      });
      policeSirenBlueMat = new THREE.MeshStandardMaterial({
        color: '#3b82f6',
        emissive: '#3b82f6',
        emissiveIntensity: 0.2,
      });
      const sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.24), policeSirenRedMat);
      sirenRed.position.set(-0.26, 1.54, -0.05);
      const sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.24), policeSirenBlueMat);
      sirenBlue.position.set(0.26, 1.54, -0.05);
      policeCar.leanGroup.add(sirenRed, sirenBlue);
      policeCar.group.position.set(-36, 0, 2);
      policeCar.group.rotation.y = Math.PI / 2;
      cityGroup.add(policeCar.group);

      // Cache solid building/house/wall AABBs for fast 3D camera & vehicle collision
      collectCamColliders(cityGroup, staticCamColliders, 0.72, 44, 0.75);
      collectVehicleObstacles(cityGroup, vehicleObstacles);

      // 6. Detailed Avenue & Median Palms (LOD-managed)
      const palmCoords: [number, number][] = [];
      for (let z = -68; z <= 68; z += 18) {
        if (Math.abs(z) < 9 || Math.abs(Math.abs(z) - 42) < 9) continue;
        palmCoords.push([-22.8, z], [22.8, z], [-56.8, z], [56.8, z], [-88.8, z], [88.8, z]);
      }
      const palmStride = quality === 'low' ? 2 : 1;
      for (let i = 0; i < palmCoords.length; i += palmStride) {
        const [px, pz] = palmCoords[i];
        const palm = createDetailedPalmTree(0.95 + (i % 3) * 0.14, city.palette.foliage);
        palm.position.set(px, 0, pz);
        palm.rotation.y = i * 1.15;
        cityGroup.add(palm);
        lodTrees.push(palm);
        pillarObstacles.push({ x: px, z: pz, r: 0.55 });
      }

      // Outer Tropical Canopy Trees beyond Expanded City Perimeter
      const outerPositions: [number, number][] = [];
      const outerCount = quality === 'low' ? 38 : 68;
      for (let i = 0; i < outerCount; i++) {
        const angle = (i / outerCount) * Math.PI * 2;
        const radius = 128 + (i % 4) * 14;
        const tx = Math.cos(angle) * radius;
        const tz = Math.sin(angle) * radius;
        if (tz < -85 || (tz > 72 && Math.abs(tx) < 96)) continue;
        outerPositions.push([tx, tz]);
      }
      if (outerPositions.length > 0) {
        const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 4.0, 7);
        trunkGeo.translate(0, 2.0, 0);
        const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.9 });
        const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, outerPositions.length);
        const crownGeo = new THREE.DodecahedronGeometry(2.1, 1);
        crownGeo.translate(0, 4.5, 0);
        const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
        const crowns = new THREE.InstancedMesh(crownGeo, crownMat, outerPositions.length);
        const dummy = new THREE.Object3D();
        const baseFoliage = new THREE.Color(city.palette.foliage);
        const tintColor = new THREE.Color();

        outerPositions.forEach(([tx, tz], idx) => {
          const s = 0.9 + ((idx * 37) % 35) / 100;
          dummy.position.set(tx, 0, tz);
          dummy.rotation.y = idx * 1.1;
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          trunks.setMatrixAt(idx, dummy.matrix);
          crowns.setMatrixAt(idx, dummy.matrix);
          tintColor.copy(baseFoliage).offsetHSL(((idx % 5) - 2) * 0.015, 0, ((idx % 3) - 1) * 0.04);
          crowns.setColorAt(idx, tintColor);
        });
        trunks.computeBoundingSphere();
        crowns.computeBoundingSphere();
        cityGroup.add(trunks, crowns);
      }

      // 7. Streetlights along Avenues & Expanded Districts
      const polePositions: [number, number][] = [];
      for (const z of [-62, -24, 24, 62]) {
        polePositions.push(
          [-10.5, z],
          [10.5, z],
          [-44.5, z],
          [44.5, z],
          [-76.5, z],
          [76.5, z],
          [-87.5, z],
          [87.5, z],
        );
      }
      const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 5.4, 8);
      poleGeo.translate(0, 2.7, 0);
      const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.35 });
      const poles = new THREE.InstancedMesh(poleGeo, poleMat, polePositions.length);
      const bulbGeo = new THREE.SphereGeometry(0.28, 8, 8);
      bulbGeo.translate(0, 5.45, 0);
      const bulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, polePositions.length);
      const pDummy = new THREE.Object3D();
      polePositions.forEach(([px, pz], idx) => {
        pDummy.position.set(px, 0, pz);
        pDummy.scale.set(1, 1, 1);
        pDummy.updateMatrix();
        poles.setMatrixAt(idx, pDummy.matrix);
        bulbs.setMatrixAt(idx, pDummy.matrix);
        pillarObstacles.push({ x: px, z: pz, r: 0.36 });
      });
      poles.computeBoundingSphere();
      bulbs.computeBoundingSphere();
      cityGroup.add(poles, bulbs);

      // 8. Light, Calm Traffic across All City Avenues
      const laneBlueprints: {
        axis: 'x' | 'z';
        dir: 1 | -1;
        lane: number;
        slots: number[];
      }[] = [
        // Boulevard du 30 Juin (z = 0) — well-spaced across expanded length
        { axis: 'x', dir: 1, lane: 2, slots: [-96, -30, 36] },
        { axis: 'x', dir: -1, lane: -2, slots: [94, 28, -38] },
        // Central West & East Avenues (x = -16 & x = 16)
        { axis: 'z', dir: 1, lane: -14, slots: [-48, 20] },
        { axis: 'z', dir: -1, lane: -18, slots: [46, -22] },
        { axis: 'z', dir: 1, lane: 14, slots: [-44, 24] },
        { axis: 'z', dir: -1, lane: 18, slots: [42, -26] },
        // Av. Kasaï (z = 42) & Av. Patrice Lumumba (z = -42)
        { axis: 'x', dir: 1, lane: 44, slots: [-92, 24] },
        { axis: 'x', dir: -1, lane: 40, slots: [88, -28] },
        { axis: 'x', dir: 1, lane: -44, slots: [-86, 18] },
        { axis: 'x', dir: -1, lane: -40, slots: [84, -24] },
        // Outer West & East Avenues (x = -50, 50, -82, 82)
        { axis: 'z', dir: 1, lane: -52, slots: [8] },
        { axis: 'z', dir: -1, lane: -48, slots: [-16] },
        { axis: 'z', dir: 1, lane: 48, slots: [12] },
        { axis: 'z', dir: -1, lane: 52, slots: [-10] },
        { axis: 'z', dir: 1, lane: -84, slots: [-20] },
        { axis: 'z', dir: -1, lane: 84, slots: [22] },
      ];
      const fleetMix: { model: string; color: string; speed: number }[] = [
        { model: 'taxi_kinshasa', color: '#eab308', speed: 1.55 },
        { model: 'sedan_gombe', color: '#1d4ed8', speed: 1.65 },
        { model: 'moto_wewa', color: '#dc2626', speed: 1.95 },
        { model: 'suv_katanga', color: '#334155', speed: 1.55 },
        { model: 'pickup_kasai', color: '#b45309', speed: 1.5 },
        { model: 'taxi_kinshasa', color: '#f59e0b', speed: 1.45 },
        { model: 'bus_transco', color: '#dc2626', speed: 1.2 },
        { model: 'sport_kivu', color: '#dc2626', speed: 2.0 },
        { model: 'sedan_gombe', color: '#e2e8f0', speed: 1.6 },
        { model: 'delivery_van', color: '#f8fafc', speed: 1.4 },
        { model: 'taxi_kinshasa', color: '#fbbf24', speed: 1.5 },
        { model: 'limo_gombe', color: '#09090b', speed: 1.45 },
        { model: 'sedan_gombe', color: '#0f172a', speed: 1.7 },
        { model: 'moto_wewa', color: '#16a34a', speed: 1.9 },
        { model: 'cargo_truck', color: '#0f766e', speed: 1.15 },
        { model: 'suv_katanga', color: '#7c2d12', speed: 1.55 },
        { model: 'supercar_nyiragongo', color: '#f97316', speed: 2.1 },
        { model: 'pickup_kasai', color: '#1e3a8a', speed: 1.55 },
        { model: 'sedan_gombe', color: '#be123c', speed: 1.6 },
        { model: 'delivery_van', color: '#0284c7', speed: 1.4 },
        { model: 'taxi_kinshasa', color: '#eab308', speed: 1.45 },
      ];
      const allTrafficSpecs: {
        model: string;
        color: string;
        axis: 'x' | 'z';
        dir: 1 | -1;
        lane: number;
        start: number;
        speed: number;
      }[] = [];
      const maxSlots = Math.max(...laneBlueprints.map((b) => b.slots.length));
      for (let slotIdx = 0; slotIdx < maxSlots; slotIdx++) {
        for (let laneIdx = 0; laneIdx < laneBlueprints.length; laneIdx++) {
          const bp = laneBlueprints[laneIdx];
          if (slotIdx >= bp.slots.length) continue;
          const mix = fleetMix[(slotIdx * 7 + laneIdx * 3) % fleetMix.length];
          allTrafficSpecs.push({
            model: mix.model,
            color: mix.color,
            axis: bp.axis,
            dir: bp.dir,
            lane: bp.lane,
            start: bp.slots[slotIdx],
            speed: mix.speed,
          });
        }
      }
      const driverSkins = ['#5c3824', '#7c4b32', '#9c6644', '#4a2c1c', '#6e422a'];
      const driverOutfits = ['basic_tee', 'abacost_suit', 'wax_pagne', 'basic_tee'];
      const trafficCap =
        quality === 'low' ? 14 : quality === 'medium' ? 22 : Math.min(28, allTrafficSpecs.length);
      allTrafficSpecs.slice(0, trafficCap).forEach((ts, idx) => {
        const vm = createVehicleMesh(ts.model, ts.color);
        if (ts.axis === 'z') {
          vm.group.position.set(ts.lane, 0, ts.start);
          vm.group.rotation.y = ts.dir === 1 ? 0 : Math.PI;
        } else {
          vm.group.position.set(ts.start, 0, ts.lane);
          vm.group.rotation.y = ts.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        }

        // Add visible 3D driver to EVERY motorcycle (all quality presets) & to cars/buses/trucks
        let driverRig: CharacterRig | null = null;
        if (vm.isMotorcycle || quality !== 'low') {
          driverRig = createCharacterRig({
            name: `Driver ${idx + 1}`,
            gender: idx % 5 === 0 ? 'feminine' : 'masculine',
            skinTone: driverSkins[idx % driverSkins.length],
            hairStyle: 'short_fade',
            hairColor: '#18181b',
            faceStyle: idx % 3 === 0 ? 'bearded' : 'classic',
            outfit: driverOutfits[idx % driverOutfits.length],
            shoes: 'basic_sandals',
            accessory: idx % 4 === 0 ? 'sunglasses' : 'none',
          });
          if (vm.isMotorcycle) {
            driverRig.helmet.visible = true;
          }
          driverRig.group.position.copy(vm.seatPos);
          vm.leanGroup.add(driverRig.group);
          animateCharacterRig(
            driverRig,
            0,
            idx * 0.7,
            0.016,
            vm.isMotorcycle ? 'drive_moto' : 'drive_car',
            0,
          );
        }

        cityGroup.add(vm.group);
        const fp = getVehicleFootprint(ts.model);
        trafficActors.push({
          mesh: vm.group,
          leanGroup: vm.leanGroup,
          wheels: vm.wheels,
          headlights: vm.headlights,
          tailLights: vm.tailLights,
          driverRig,
          isMotorcycle: vm.isMotorcycle,
          halfW: fp.halfW,
          halfL: fp.halfL,
          axis: ts.axis,
          dir: ts.dir,
          lane: ts.lane,
          speed: ts.speed,
          currentSpeed: ts.speed,
          phase: idx * 0.93,
        });
      });

      // 9. Lively Street Population: Roadside Street Sellers, Stall Customers & Bustling Sidewalk Crowds
      const pedOutfits = ['wax_pagne', 'basic_tee', 'abacost_suit', 'sapeur_designer'];
      const pedSkins = ['#5c3824', '#7c4b32', '#9c6644', '#4a2c1c', '#6e422a'];
      const pedHair: ('braids' | 'short_fade' | 'afro' | 'locs' | 'bun')[] = [
        'braids',
        'short_fade',
        'afro',
        'locs',
        'bun',
      ];

      // 9a. Roadside Street Sellers stationed at every street vendor stall
      const stallCount = quality === 'low' ? 12 : STREET_VENDOR_SPOTS.length;
      STREET_VENDOR_SPOTS.slice(0, stallCount).forEach((spot, sIdx) => {
        const isFemale = spot.sellerName.startsWith('Mama') || spot.sellerName.startsWith('Tantine') || spot.sellerName.startsWith('Tata');
        const rig = createCharacterRig({
          name: spot.sellerName,
          gender: isFemale ? 'feminine' : 'masculine',
          skinTone: pedSkins[sIdx % pedSkins.length],
          hairStyle: isFemale ? (sIdx % 2 === 0 ? 'braids' : 'bun') : 'short_fade',
          hairColor: '#18181b',
          faceStyle: 'warm',
          outfit: spot.variant === 'cloth' || isFemale ? 'wax_pagne' : 'basic_tee',
          shoes: 'basic_sandals',
          accessory: 'none',
        });
        rig.group.position.set(spot.vendorX, 0, spot.vendorZ);
        rig.group.rotation.y = spot.vendorYaw;
        cityGroup.add(rig.group);
        pedActors.push({
          id: spot.id,
          name: spot.sellerName,
          role: `seller_${spot.variant}`,
          rig,
          stationary: true,
          seller: true,
          homeX: spot.vendorX,
          homeZ: spot.vendorZ,
          axis: 'z',
          dir: 1,
          lane: spot.vendorX,
          speed: 0,
          phase: sIdx * 1.45,
        });

        // Add browsing shoppers right in front of busy central & district stalls
        if ((quality !== 'low' && sIdx < 16) || sIdx < 6) {
          const custIdx = sIdx + 7;
          const custRig = createCharacterRig({
            name: NPC_NAMES[custIdx % NPC_NAMES.length],
            gender: custIdx % 2 === 0 ? 'feminine' : 'masculine',
            skinTone: pedSkins[custIdx % pedSkins.length],
            hairStyle: pedHair[custIdx % pedHair.length],
            hairColor: '#18181b',
            faceStyle: 'warm',
            outfit: pedOutfits[custIdx % pedOutfits.length],
            shoes: custIdx % 2 === 0 ? 'leather_loafers' : 'basic_sandals',
            accessory: 'none',
          });
          const dx = spot.x - spot.vendorX;
          const dz = spot.z - spot.vendorZ;
          const custX = spot.x + dx * 1.15;
          const custZ = spot.z + dz * 1.15;
          custRig.group.position.set(custX, 0, custZ);
          custRig.group.rotation.y = spot.vendorYaw + Math.PI;
          cityGroup.add(custRig.group);
          pedActors.push({
            id: `buyer_${spot.id}`,
            name: NPC_NAMES[custIdx % NPC_NAMES.length],
            role: 'shopper',
            rig: custRig,
            stationary: true,
            seller: false,
            homeX: custX,
            homeZ: custZ,
            axis: 'z',
            dir: 1,
            lane: custX,
            speed: 0,
            phase: custIdx * 1.1,
          });
        }
      });

      // 9b. Dense Sidewalk Pedestrians, Corniche Strollers & Commuters Across Expanded City
      const walkerCount = quality === 'low' ? 36 : quality === 'medium' ? 68 : 96;
      const sidewalkSlotsX = [-87.4, -76.6, -55.7, -44.3, -21.4, -10.6, 10.6, 21.4, 44.3, 55.7, 76.6, 87.4];
      const sidewalkSlotsZ = [-5.3, 5.3, -36.5, 36.5, -47.5, 47.5, -77.5];

      for (let i = 0; i < walkerCount; i++) {
        const rig = createCharacterRig({
          name: NPC_NAMES[i % NPC_NAMES.length],
          gender: i % 2 === 0 ? 'feminine' : 'masculine',
          skinTone: pedSkins[(i + 2) % pedSkins.length],
          hairStyle: pedHair[i % pedHair.length],
          hairColor: '#18181b',
          faceStyle: i % 5 === 0 ? 'bearded' : 'warm',
          outfit: pedOutfits[i % pedOutfits.length],
          shoes: i % 3 === 0 ? 'leather_loafers' : 'basic_sandals',
          accessory: i % 7 === 0 ? 'sunglasses' : 'none',
        });

        const stationary = i % 7 === 6; // chatting near storefronts/houses while 85% walk sidewalks
        let homeX = 0;
        let homeZ = 0;
        const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
        let lane = 0;
        const dir: 1 | -1 = i % 3 === 0 ? 1 : -1;

        if (stationary && city.landmarks.length > 0) {
          const lm = city.landmarks[(i * 3) % city.landmarks.length];
          homeX = lm.x + (i % 2 === 0 ? 1 : -1) * 2.6;
          homeZ = lm.z + (lm.z < 0 ? 6.8 : -6.8);
          rig.group.position.set(homeX, 0, homeZ);
          rig.group.rotation.y = lm.z < 0 ? 0 : Math.PI;
        } else {
          lane =
            axis === 'z'
              ? sidewalkSlotsX[i % sidewalkSlotsX.length]
              : sidewalkSlotsZ[i % sidewalkSlotsZ.length];
          const offset = axis === 'x' ? -106 + ((i * 13) % 212) : -72 + ((i * 11) % 144);
          if (axis === 'z') rig.group.position.set(lane, 0, offset);
          else rig.group.position.set(offset, 0, lane);
        }

        cityGroup.add(rig.group);
        pedActors.push({
          id: `npc_${i}`,
          name: NPC_NAMES[i % NPC_NAMES.length],
          role: NPC_ROLES[i % NPC_ROLES.length],
          rig,
          stationary,
          seller: false,
          homeX,
          homeZ,
          axis,
          dir,
          lane,
          speed: 1.35 + (i % 4) * 0.25,
          phase: i * 1.17,
        });
      }

      // 9c. Lively Social Gatherings at Parks, Stadium, Marina, Island Resort, University & Markets
      const plazaHotspots: { x: number; z: number; yaw: number; role: string }[] = [
        { x: -3.2, z: 22.0, yaw: 0.6, role: 'musician' },
        { x: -1.8, z: 22.8, yaw: -2.2, role: 'neighbor' },
        { x: 3.4, z: 26.2, yaw: -0.8, role: 'student' },
        { x: 4.6, z: 25.4, yaw: 2.3, role: 'neighbor' },
        { x: -66.5, z: -4.2, yaw: 0.4, role: 'athlete' },
        { x: -61.8, z: -4.5, yaw: -0.6, role: 'athlete' },
        { x: -64.0, z: -2.6, yaw: Math.PI, role: 'shopper' },
        { x: 20.4, z: -74.5, yaw: 0.3, role: 'commuter' },
        { x: 23.8, z: -74.2, yaw: -0.4, role: 'musician' },
        { x: -16.4, z: -124.2, yaw: 0.7, role: 'neighbor' },
        { x: -19.8, z: -123.5, yaw: -0.9, role: 'musician' },
        { x: 32.0, z: -49.5, yaw: 0.5, role: 'student' },
        { x: 36.2, z: -49.2, yaw: -0.6, role: 'student' },
        { x: -2.2, z: -18.2, yaw: 0.2, role: 'commuter' },
        { x: 2.4, z: -18.5, yaw: -0.3, role: 'commuter' },
        { x: 62.2, z: -5.4, yaw: 0.5, role: 'shopper' },
        { x: 65.8, z: -5.2, yaw: -0.4, role: 'shopper' },
        { x: 95.8, z: -20.5, yaw: 0.6, role: 'neighbor' },
        { x: 100.2, z: -20.8, yaw: -0.7, role: 'artisan' },
        { x: -95.8, z: -18.4, yaw: 0.4, role: 'shopper' },
        { x: -100.2, z: -18.2, yaw: -0.5, role: 'vendor' },
        { x: -96.5, z: 18.6, yaw: 0.8, role: 'neighbor' },
        { x: 96.4, z: 18.4, yaw: -0.6, role: 'shopper' },
        { x: -35.8, z: 18.2, yaw: 0.3, role: 'shopper' },
        { x: 35.8, z: 18.4, yaw: -0.4, role: 'musician' },
        { x: -3.2, z: 65.8, yaw: 0.5, role: 'commuter' },
        { x: 3.4, z: 65.8, yaw: -0.5, role: 'commuter' },
        { x: -62.5, z: -49.5, yaw: 0.2, role: 'neighbor' },
      ];
      const plazaCap = quality === 'low' ? 12 : quality === 'medium' ? 20 : plazaHotspots.length;
      plazaHotspots.slice(0, plazaCap).forEach((spot, pi) => {
        const idx = pi + 22;
        const name = NPC_NAMES[idx % NPC_NAMES.length];
        const rig = createCharacterRig({
          name,
          gender: idx % 2 === 0 ? 'feminine' : 'masculine',
          skinTone: pedSkins[idx % pedSkins.length],
          hairStyle: pedHair[idx % pedHair.length],
          hairColor: '#18181b',
          faceStyle: idx % 4 === 0 ? 'bearded' : 'warm',
          outfit: pedOutfits[idx % pedOutfits.length],
          shoes: idx % 2 === 0 ? 'leather_loafers' : 'basic_sandals',
          accessory: idx % 5 === 0 ? 'sunglasses' : 'none',
        });
        rig.group.position.set(spot.x, 0, spot.z);
        rig.group.rotation.y = spot.yaw;
        cityGroup.add(rig.group);
        pedActors.push({
          id: `plaza_${pi}`,
          name,
          role: spot.role,
          rig,
          stationary: true,
          seller: false,
          homeX: spot.x,
          homeZ: spot.z,
          axis: 'z',
          dir: 1,
          lane: spot.x,
          speed: 0,
          phase: idx * 0.91,
        });
      });
    }

    // Apply initial preset & build initial city
    applyQualityPreset(gfxRef.current);
    buildCityScene(playerRef.current?.cityId || 'kinshasa', playerRef.current, gfxRef.current);

    // Local Player Rig & Active Vehicle Rig & Live Action Vehicle & Chauffeur Ride
    let localRigSignature = '';
    let localRig: CharacterRig | null = null;
    let localVehicleSignature = '';
    let localVehicle: VehicleRig | null = null;
    let workDriveVehicle: VehicleRig | null = null;
    let handledActionId = '';
    let handledDoorId = '';
    let completedDoorId = '';
    let doorSoundPlayed = false;
    let wasDriving = false;

    let rideVehicle: VehicleRig | null = null;
    let rideDriverRig: CharacterRig | null = null;
    let handledRideId = '';
    let rideWaypoints: { x: number; z: number }[] = [];
    let rideWpIdx = 0;
    let rideSpeed = 0;
    let rideStuckTimer = 0;
    let lastRideEmitAt = 0;
    let lastRideTrafficState: RideTrafficState = 'moving';

    const playerPos = new THREE.Vector3(
      playerRef.current?.position.x ?? 0,
      0,
      playerRef.current?.position.z ?? 18,
    );
    let playerYaw = playerRef.current?.position.yaw ?? Math.PI;
    let vehicleSpeed = 0;
    let jetAltitude = 0;

    // Remote multiplayer rigs cache
    const remoteRigs = new Map<
      string,
      {
        sig: string;
        rig: CharacterRig;
        vehSig: string;
        veh: VehicleRig | null;
        targetPos: THREE.Vector3;
        targetYaw: number;
      }
    >();

    // Input & Open-World 3D Camera State (360° orbit, pinch-to-zoom, wheel, first-person)
    const keys: Record<string, boolean> = {};
    let camYaw = (playerRef.current?.position.yaw ?? Math.PI) + Math.PI;
    let camPitch = 0.24;
    let fpPitch = 0.02;
    let cockpitLookYaw = 0;
    let targetCamDist = 5.4;
    let resolvedCamDist = 5.4;
    let lastManualLookAt = -10;
    let prevCamMode: CameraMode = camModeRef.current;
    let camInitialized = false;
    let currentCamMoveSpeed = 0;
    const activePointers = new Map<number, { x: number; y: number; downX: number; downY: number }>();
    let prevPinchDist: number | null = null;
    const designRaycaster = new THREE.Raycaster();
    const designNdc = new THREE.Vector2();
    const designFloorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const designPlaneHit = new THREE.Vector3();
    let designGhostMesh: THREE.Group | null = null;
    let designGhostSig = '';
    const designHoverPos = new THREE.Vector3(0, 0.04, 0);
    let hasDesignHover = false;
    let lastDesignCamView: DesignCameraView | '' = '';
    let wasDesigning = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      keys[e.code] = true;
      if (e.code === 'KeyE') {
        const nearest = findNearestInteractable(playerPos.x, playerPos.z);
        if (nearest) callbacksRef.current.onInteractLandmark(nearest);
      }
      if (e.code === 'KeyF' && !insidePropRef.current) {
        callbacksRef.current.onToggleDrive();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const getPinchDist = () => {
      if (activePointers.size < 2) return null;
      const it = activePointers.values();
      const a = it.next().value;
      const b = it.next().value;
      if (!a || !b) return null;
      return Math.hypot(b.x - a.x, b.y - a.y);
    };

    const raycastDesignAt = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      designNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      designNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      designRaycaster.setFromCamera(designNdc, camera);

      let hitKind:
        | 'furniture'
        | 'wall'
        | 'room'
        | 'opening'
        | 'extension'
        | 'garden'
        | 'floor' = 'floor';
      let hitId: string | undefined;

      const hits = designRaycaster.intersectObjects(interiorGroup.children, true);
      for (const h of hits) {
        const ud = h.object.userData || {};
        if (ud.designKind && ud.designKind !== 'room') {
          hitKind = ud.designKind;
          hitId = ud.placedId || ud.wallId || ud.openingId || ud.extensionId || ud.gardenId;
          const sx = THREE.MathUtils.clamp(Math.round(h.point.x * 2) / 2, -14, 14);
          const sz = THREE.MathUtils.clamp(Math.round(h.point.z * 2) / 2, -14, 14);
          return { x: sx, z: sz, hitKind, hitId };
        }
        if (ud.designKind === 'room' && !hitId) {
          hitKind = 'room';
          hitId = ud.roomId;
        }
      }

      if (designRaycaster.ray.intersectPlane(designFloorPlane, designPlaneHit)) {
        const sx = THREE.MathUtils.clamp(Math.round(designPlaneHit.x * 2) / 2, -14, 14);
        const sz = THREE.MathUtils.clamp(Math.round(designPlaneHit.z * 2) / 2, -14, 14);
        return { x: sx, z: sz, hitKind, hitId };
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        downX: e.clientX,
        downY: e.clientY,
      });
      if (activePointers.size >= 2) {
        prevPinchDist = getPinchDist();
      } else {
        prevPinchDist = null;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (designConfigRef.current?.active && activePointers.size === 0) {
        const hover = raycastDesignAt(e.clientX, e.clientY);
        if (hover) {
          designHoverPos.set(hover.x, 0.04, hover.z);
          hasDesignHover = true;
        }
      }

      const prev = activePointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        downX: prev.downX,
        downY: prev.downY,
      });

      if (activePointers.size >= 2) {
        const dPinch = getPinchDist();
        if (dPinch !== null && prevPinchDist !== null) {
          targetCamDist = THREE.MathUtils.clamp(
            targetCamDist - (dPinch - prevPinchDist) * 0.026,
            2.2,
            26.0,
          );
        }
        prevPinchDist = dPinch;
        return;
      }

      const modeNow = camModeRef.current;
      const inVehicle = Boolean(
        !insidePropRef.current && (drivingRef.current || rideRef.current || actionRef.current?.pose === 'work_drive'),
      );

      if (modeNow === 'first_person' && !designConfigRef.current?.active) {
        if (inVehicle) {
          cockpitLookYaw = THREE.MathUtils.clamp(cockpitLookYaw - dx * 0.0058, -1.95, 1.95);
          fpPitch = THREE.MathUtils.clamp(fpPitch - dy * 0.0046, -0.75, 0.85);
        } else {
          playerYaw -= dx * 0.0055;
          fpPitch = THREE.MathUtils.clamp(fpPitch - dy * 0.0048, -0.95, 0.95);
        }
      } else {
        camYaw -= dx * 0.0062;
        const isoIndoor = Boolean(insidePropRef.current && modeNow === 'house_isometric');
        const maxPitch = designConfigRef.current?.active ? 1.48 : isoIndoor ? 1.32 : 1.12;
        const minPitch = isoIndoor ? 0.24 : -0.08;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0048, minPitch, maxPitch);
      }
      lastManualLookAt = clock.getElapsedTime();
    };
    const onPointerUp = (e: PointerEvent) => {
      const entry = activePointers.get(e.pointerId);
      const wasTap =
        entry &&
        activePointers.size === 1 &&
        Math.hypot(e.clientX - entry.downX, e.clientY - entry.downY) < 9;
      activePointers.delete(e.pointerId);
      prevPinchDist = activePointers.size >= 2 ? getPinchDist() : null;

      if (wasTap && designConfigRef.current?.active && e.target === renderer.domElement) {
        const hit = raycastDesignAt(e.clientX, e.clientY);
        if (hit) {
          designHoverPos.set(hit.x, 0.04, hit.z);
          hasDesignHover = true;
          designConfigRef.current.onCanvasTap(hit);
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      const maxZoom = designConfigRef.current?.active ? 26.0 : 16.5;
      targetCamDist = THREE.MathUtils.clamp(targetCamDist + e.deltaY * 0.0075, 2.2, maxZoom);
    };

    function onResize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    }

    const onContextLost = (e: Event) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    function findNearestInteractable(x: number, z: number): NearestInteractable | null {
      const curVenue = insideVenueRef.current;
      if (insidePropRef.current) {
        if (designConfigRef.current?.active) return null;
        let bestInt: NearestInteractable | null = null;
        let bestDist = 3.2;
        for (const item of interiorInteractables) {
          const d = Math.hypot(x - item.x, z - item.z);
          if (d < bestDist) {
            bestDist = d;
            bestInt = {
              id: item.id,
              emoji: item.emoji,
              labelKey: item.labelKey,
              type: 'residential_house',
              propertyId: insidePropRef.current,
              interiorType: item.type,
              targetId: item.targetId,
              itemId: item.itemId,
              rotY: item.rotY,
              sleepX: item.sleepX,
              sleepY: item.sleepY,
              sleepZ: item.sleepZ,
              distance: d,
            };
          }
        }
        return bestInt;
      }

      if (curVenue) {
        let bestVenue: NearestInteractable | null = null;
        let bestDist = 2.9;
        for (const vi of venueInteractables) {
          const d = Math.hypot(x - vi.x, z - vi.z);
          if (d < bestDist) {
            bestDist = d;
            bestVenue = {
              id: vi.id,
              emoji: vi.emoji,
              labelKey: vi.labelKey,
              type: curVenue.buildingType,
              venueInteract: vi,
              itemId: vi.itemId,
              distance: d,
            };
          }
        }
        return bestVenue;
      }

      let best: NearestInteractable | null = null;
      let bestDist = 8.5;
      for (const lm of landmarkMarkers) {
        const d = Math.hypot(x - lm.x, z - lm.z);
        if (d < bestDist) {
          bestDist = d;
          best = {
            id: lm.id,
            emoji: lm.emoji,
            labelKey: lm.labelKey,
            type: lm.type,
            propertyId: lm.propertyId,
            distance: d,
          };
        }
      }
      const resortDockDist = Math.hypot(x - -18, z - -114);
      if (resortDockDist < 9.5 && resortDockDist < bestDist) {
        best = {
          id: 'island_resort_dock',
          emoji: '🏝️',
          labelKey: 'marina.island_dock_title',
          type: 'marina',
          distance: resortDockDist,
        };
      }
      if (best) return best;

      // Otherwise check nearby Street Sellers & Citizen NPCs to chat
      let bestNpcDist = 3.2;
      for (const p of pedActors) {
        const d = Math.hypot(x - p.rig.group.position.x, z - p.rig.group.position.z);
        if (d < bestNpcDist) {
          bestNpcDist = d;
          best = {
            id: p.id,
            emoji: p.seller ? '🧺' : '💬',
            labelKey: p.seller ? 'npc.seller_talk' : 'npc.citizen_talk',
            type: 'market',
            npcName: p.name,
            npcRole: p.role,
            distance: d,
          };
        }
      }
      return best;
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastNetSend = 0;
    let lastNearestId = '';
    let fuelAccum = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(0.08, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      const curPlayer = playerRef.current;
      const curWorld = worldRef.current;
      const insideProp = insidePropRef.current;
      const curVenue = insideVenueRef.current;
      const insideAny = Boolean(insideProp || curVenue);
      const curQuality = gfxRef.current;

      // Sync party ambience audio seamlessly when inside nightclub, party venue, or house party
      const isPartyAudioNow = curVenue?.kind === 'party';
      if (isPartyAudioNow !== wasPartyAudio) {
        wasPartyAudio = isPartyAudioNow;
        audioEngine.setPartyMode(isPartyAudioNow);
      }

      if (builtQuality !== curQuality) {
        applyQualityPreset(curQuality);
        if (!insideAny) {
          buildCityScene(curPlayer?.cityId || 'kinshasa', curPlayer, curQuality);
        }
      }

      // Sync Indoor vs Outdoor scene visibility & rebuild interior/city when needed
      const dCfg = designConfigRef.current;
      const isDesigningNow = Boolean(dCfg?.active);

      const outdoorHousingSig = curPlayer
        ? JSON.stringify({
            owned: curPlayer.housing.ownedPropertyIds,
            rented: curPlayer.housing.rentedPropertyId,
            upg: curPlayer.housing.houseUpgrades || {},
            des: Object.fromEntries(
              Object.entries(curPlayer.housing.customDesigns || {}).map(([k, v]) => [k, v?.updatedAt || 0]),
            ),
          })
        : '';

      const targetCity = curPlayer?.cityId || 'kinshasa';
      if (!insideAny && (builtCityId !== targetCity || builtCityHousingSig !== outdoorHousingSig)) {
        const cityChanged = builtCityId !== targetCity;
        buildCityScene(targetCity, curPlayer, curQuality);
        builtCityHousingSig = outdoorHousingSig;
        if (cityChanged) {
          playerPos.set(curPlayer?.position.x ?? 0, 0, curPlayer?.position.z ?? 18);
          playerYaw = curPlayer?.position.yaw ?? Math.PI;
          vehicleSpeed = 0;
        }
      }

      if (insideAny && curPlayer) {
        if (insideProp) {
          const activeCustomDes =
            dCfg?.active && dCfg.design
              ? dCfg.design
              : curVenue?.customDesignOverride || curPlayer.housing.customDesigns?.[insideProp];
          const liveHouseCamView = camModeRef.current === 'house_isometric' ? 'isometric' : 'interior';
          const resolvedCamView = isDesigningNow ? dCfg?.cameraView || 'interior' : liveHouseCamView;
          const insideSig = JSON.stringify({
            kind: 'house',
            prop: insideProp,
            houseParty: curVenue?.housePartyPropId === insideProp,
            hostId: curVenue?.hostPlayerId || null,
            overrideTs: curVenue?.customDesignOverride?.updatedAt || 0,
            theme: curPlayer.housing.interiorTheme,
            furn: curPlayer.housing.furnitureIds,
            upg: curPlayer.housing.houseUpgrades?.[insideProp] || 1,
            des: activeCustomDes || null,
            designing: isDesigningNow,
            camView: resolvedCamView,
            sel: dCfg?.selectedId || null,
          });
          if (!wasInside || insideSig !== builtInsideSig) {
            clearGroup(interiorGroup);
            designGhostMesh = null;
            designGhostSig = '';
            interiorCamColliders = [];
            venueInteractables = [];
            venueNpcActors = [];
            venuePartyLights = [];

            const built = createHouseInteriorScene(insideProp, curPlayer.housing, windowMat, maxAniso, {
              isDesigning: isDesigningNow,
              cameraView: resolvedCamView,
              designOverride: activeCustomDes || null,
              selectedId: dCfg?.selectedId || null,
            });
            interiorGroup.add(built.group);
            interiorInteractables = built.interactables;
            interiorHalfW = built.halfWidth;
            interiorHalfD = built.halfDepth;

            // If hosting a House Party inside own home, layer party lighting & dancing guests!
            if (curVenue?.kind === 'party' && curVenue.housePartyPropId === insideProp) {
              const pLight1 = new THREE.PointLight('#ec4899', 2.4, 16);
              pLight1.position.set(-2.2, 2.8, -1.2);
              const pLight2 = new THREE.PointLight('#38bdf8', 2.4, 16);
              pLight2.position.set(2.2, 2.8, 1.0);
              interiorGroup.add(pLight1, pLight2);
              venuePartyLights.push(pLight1, pLight2);

              const guestSpots: { x: number; z: number; yaw: number; color: string; name: string }[] = [
                { x: -1.8, z: -0.6, yaw: 0.4, color: '#ec4899', name: 'Chouchou' },
                { x: 1.9, z: -0.8, yaw: -0.5, color: '#eab308', name: 'Fiston' },
                { x: 0.4, z: -1.9, yaw: 0.1, color: '#06b6d4', name: 'Amina' },
              ];
              guestSpots.forEach((gs, gi) => {
                const gRig = createCharacterRig({
                  name: gs.name,
                  gender: gi % 2 === 0 ? 'feminine' : 'masculine',
                  skinTone: gi === 1 ? '#5a3322' : '#7c4b32',
                  hairStyle: gi % 2 === 0 ? 'braids' : 'short_fade',
                  hairColor: '#18181b',
                  faceStyle: 'warm',
                  outfit: gi === 0 ? 'wax_pagne' : 'sapeur_designer',
                  shoes: 'leather_loafers',
                  accessory: 'none',
                });
                gRig.group.position.set(gs.x, 0, gs.z);
                gRig.group.rotation.y = gs.yaw;
                interiorGroup.add(gRig.group);
                venueNpcActors.push({ rig: gRig, pose: 'dance', phase: gi * 1.4 });
              });
            }

            builtInsideSig = insideSig;

            collectCamColliders(
              interiorGroup,
              interiorCamColliders,
              0.55,
              interiorHalfW * 1.45,
              0.85,
            );

            if (!wasInside) {
              const cityDef = CITIES.find((c) => c.id === targetCity) || CITIES[0];
              const houseLm = cityDef.landmarks.find((l) => l.propertyId === insideProp);
              if (houseLm) {
                const ent = getLandmarkEntranceCoords(houseLm);
                savedOutdoorPos.x = ent.x;
                savedOutdoorPos.z = ent.z;
                savedOutdoorPos.yaw = 0;
              } else {
                savedOutdoorPos.x = playerPos.x;
                savedOutdoorPos.z = playerPos.z;
                savedOutdoorPos.yaw = playerYaw;
              }
              // Spawn cleanly inside the furnished Living Room
              playerPos.set(-1.35, 0, Math.min(interiorHalfD - 1.6, 0.95));
              playerYaw = 0.45;
              if (camModeRef.current === 'house_isometric') {
                camYaw = 0.68;
                camPitch = 0.66;
                targetCamDist = 8.4;
                resolvedCamDist = 8.4;
              } else {
                camYaw = 0;
                camPitch = 0.24;
              }
              camInitialized = false;
            }
          }

          // Render live translucent placement ghost in Design Mode
          const ghostTools: DesignToolId[] = ['furniture', 'wall', 'room', 'door', 'window', 'stairs', 'extension', 'garden'];
          if (isDesigningNow && dCfg && ghostTools.includes(dCfg.tool)) {
            const meta = FURNITURE_STYLE_META[dCfg.selectedCatalogItemId];
            const [gw, gd] =
              dCfg.tool === 'furniture' && meta
                ? meta.footprint
                : dCfg.tool === 'room'
                  ? [4.5, 4.5]
                  : dCfg.tool === 'extension'
                    ? [3.6, 2.5]
                    : dCfg.tool === 'wall'
                      ? [3.2, 0.28]
                      : dCfg.tool === 'garden'
                        ? [2.2, 2.2]
                        : [1.3, 0.6];
            const gSig = `${dCfg.tool}:${gw}:${gd}`;
            if (!designGhostMesh || designGhostSig !== gSig) {
              if (designGhostMesh) interiorGroup.remove(designGhostMesh);
              designGhostMesh = createDesignGhostMesh(gw, gd, true);
              designGhostSig = gSig;
              interiorGroup.add(designGhostMesh);
            }
            designGhostMesh.visible = true;
            if (!hasDesignHover) {
              designHoverPos.set(0, 0.04, 0);
            }
            designGhostMesh.position.copy(designHoverPos);
            designGhostMesh.rotation.y = dCfg.previewRotation || 0;
          } else if (designGhostMesh) {
            designGhostMesh.visible = false;
          }
        } else if (curVenue) {
          const cityDef = CITIES.find((c) => c.id === targetCity) || CITIES[0];
          const venueSig = JSON.stringify({
            kind: curVenue.kind,
            landmarkId: curVenue.landmarkId,
            buildingType: curVenue.buildingType,
            jobId: curPlayer.job?.jobId || 'office_worker',
          });
          if (!wasInside || venueSig !== builtInsideSig) {
            clearGroup(interiorGroup);
            designGhostMesh = null;
            designGhostSig = '';
            interiorInteractables = [];
            interiorCamColliders = [];
            venueNpcActors = [];
            venuePartyLights = [];

            const builtVenue =
              curVenue.buildingType === 'stadium'
                ? createStadiumVenueScene(cityDef, maxAniso)
                : curVenue.kind === 'shop'
                  ? createShopInteriorScene(curVenue.buildingType, cityDef, maxAniso)
                  : curVenue.kind === 'workplace'
                    ? createWorkplaceInteriorScene(
                        curPlayer.job?.jobId || 'office_worker',
                        curVenue.buildingType,
                        cityDef,
                        maxAniso,
                      )
                    : createPartyVenueScene(curVenue.buildingType, cityDef, maxAniso, false);

            interiorGroup.add(builtVenue.group);
            venueInteractables = builtVenue.interactables;
            venuePartyLights = builtVenue.partyLights;
            interiorHalfW = builtVenue.halfWidth;
            interiorHalfD = builtVenue.halfDepth;

            // Glowing floor pads for interactive spots inside the shop / workplace / party
            for (const vi of venueInteractables) {
              const pad = new THREE.Mesh(
                new THREE.RingGeometry(0.55, 0.72, 20),
                new THREE.MeshBasicMaterial({
                  color: vi.kind === 'exit' ? '#22c55e' : '#eab308',
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: 0.72,
                }),
              );
              pad.rotation.x = -Math.PI / 2;
              pad.position.set(vi.x, 0.04, vi.z);
              interiorGroup.add(pad);
            }

            // Spawn animated 3D NPCs inside shop / workplace / party
            builtVenue.npcs.forEach((npc, ni) => {
              const nRig = createCharacterRig({
                name: npc.name,
                gender: ni % 2 === 0 ? 'feminine' : 'masculine',
                skinTone: npc.skinTone,
                hairStyle: ni % 2 === 0 ? 'braids' : 'short_fade',
                hairColor: '#18181b',
                faceStyle: 'warm',
                outfit: ni % 2 === 0 ? 'wax_pagne' : 'abacost_suit',
                shoes: 'leather_loafers',
                accessory: npc.role === 'dj' ? 'sunglasses' : 'none',
              });
              nRig.group.position.set(npc.x, 0, npc.z);
              nRig.group.rotation.y = npc.yaw;
              interiorGroup.add(nRig.group);
              venueNpcActors.push({ rig: nRig, pose: npc.pose, phase: ni * 1.25 });
            });

            builtInsideSig = venueSig;
            collectCamColliders(interiorGroup, interiorCamColliders, 0.55, interiorHalfW * 1.6, 0.85);
            // Exclude translucent front cutaway glass at +interiorHalfD from obstructing the 3rd-person camera
            interiorCamColliders = interiorCamColliders.filter((cb) => cb.cz < interiorHalfD - 0.55);

            if (!wasInside) {
              savedOutdoorPos.x = playerPos.x;
              savedOutdoorPos.z = playerPos.z;
              savedOutdoorPos.yaw = playerYaw;
              playerPos.set(builtVenue.spawnX, 0, builtVenue.spawnZ);
              playerYaw = Math.PI;
              camYaw = 0;
              camPitch = 0.28;
              camInitialized = false;
            }
          }
        }

        // Animate indoor venue NPCs & party lights smoothly
        for (const vNpc of venueNpcActors) {
          animateCharacterRig(vNpc.rig, 0, elapsed + vNpc.phase, delta, vNpc.pose, 0, vNpc.pose === 'carry_bag');
        }
        if (venuePartyLights.length > 0) {
          for (let li = 0; li < venuePartyLights.length; li++) {
            const pL = venuePartyLights[li];
            pL.intensity = 1.6 + Math.sin(elapsed * (4.2 + li * 1.3) + li) * 1.1;
          }
        }

        wasInside = true;
        cityGroup.visible = false;
        remoteGroup.visible = false;
        interiorGroup.visible = true;
      } else {
        if (wasInside) {
          wasInside = false;
          interiorGroup.visible = false;
          cityGroup.visible = true;
          remoteGroup.visible = true;
          venueNpcActors = [];
          venuePartyLights = [];
          venueInteractables = [];
          playerPos.set(savedOutdoorPos.x, 0, savedOutdoorPos.z);
          playerYaw = savedOutdoorPos.yaw;
          camYaw = playerYaw + Math.PI;
          camInitialized = false;
        }
      }

      // Direct runway teleport when boarding Private Jet from Airport Hangar or Garage
      const pendingLaunch = runwayLaunchRef.current;
      if (!insideAny && pendingLaunch && pendingLaunch.seq !== handledRunwayLaunchSeq) {
        handledRunwayLaunchSeq = pendingLaunch.seq;
        playerPos.set(pendingLaunch.x, 0, pendingLaunch.z);
        playerYaw = pendingLaunch.yaw;
        vehicleSpeed = 0;
        jetAltitude = 0;
        if (localVehicle) {
          localVehicle.group.position.copy(playerPos);
          localVehicle.group.rotation.y = playerYaw;
          localVehicle.leanGroup.rotation.set(0, 0, 0);
        }
        camYaw = playerYaw + Math.PI;
        camPitch = 0.22;
        camInitialized = false;
      }

      // Direct Congo River water launch when boarding a Boat from Marina or Garage
      const pendingBoat = boatLaunchRef.current;
      if (!insideAny && pendingBoat && pendingBoat.seq !== handledBoatLaunchSeq) {
        handledBoatLaunchSeq = pendingBoat.seq;
        playerPos.set(pendingBoat.x, 0, pendingBoat.z);
        playerYaw = pendingBoat.yaw;
        vehicleSpeed = 0;
        jetAltitude = 0;
        if (localVehicle) {
          localVehicle.group.position.copy(playerPos);
          localVehicle.group.rotation.y = playerYaw;
          localVehicle.leanGroup.rotation.set(0, 0, 0);
        }
        camYaw = playerYaw + Math.PI;
        camPitch = 0.24;
        camInitialized = false;
      }

      // 1. Update Day/Night lighting & weather (sun shadow frustum follows player)
      const t = curWorld.timeOfDay;
      const sunAngle = ((t - 6) / 24) * Math.PI * 2;
      const sunHeight = Math.sin(sunAngle);
      const daylight = THREE.MathUtils.clamp(sunHeight * 1.4 + 0.25, 0.08, 1);
      const isNight = daylight < 0.35;

      sunLight.target.position.set(playerPos.x, 0, playerPos.z);
      sunLight.target.updateMatrixWorld();
      sunLight.position.set(
        playerPos.x + Math.cos(sunAngle) * 58,
        Math.max(12, sunHeight * 72),
        playerPos.z + 28,
      );
      sunLight.intensity = insideAny ? 1.25 : daylight * 1.78;
      hemiLight.intensity = insideAny ? 0.82 : 0.3 + daylight * 0.58;

      if (insideAny) {
        _colorA.set(curVenue?.kind === 'party' ? '#09090b' : '#1e293b');
      } else if (curWorld.weather === 'rain') {
        _colorA.set('#1e293b');
        _colorB.set('#475569');
        _colorA.lerp(_colorB, daylight);
      } else if (curWorld.weather === 'cloudy') {
        _colorA.set('#0f172a');
        _colorB.set('#94a3b8');
        _colorA.lerp(_colorB, daylight);
      } else {
        _colorA.set('#0b1120');
        _colorB.set(sunHeight < 0.28 && sunHeight > -0.15 ? '#fdba74' : '#7dd3fc');
        _colorA.lerp(_colorB, daylight);
      }
      (scene.background as THREE.Color).copy(_colorA);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_colorA);
        scene.fog.density = insideAny ? 0.0 : curWorld.weather === 'rain' ? 0.0095 : 0.0042;
      }

      windowMat.emissiveIntensity = isNight ? 0.85 : 0.14;
      lampBulbMat.emissiveIntensity = isNight ? 1.45 : 0.15;

      // Rain particles (outdoors only)
      rainPoints.visible = !insideAny && curWorld.weather === 'rain';
      if (rainPoints.visible) {
        const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let y = posAttr.getY(i) - delta * 34;
          if (y < 0) y = 38;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
        rainPoints.position.set(playerPos.x, 0, playerPos.z);
      }

      // 2. Sync Local Player & Active Vehicle Rig & Live 3D Action Sequences
      let actionPoseActive: LivePlayerAction | null = null;
      if (curPlayer) {
        const sig = JSON.stringify(curPlayer.character);
        if (sig !== localRigSignature) {
          if (localRig) {
            localRig.group.parent?.remove(localRig.group);
          }
          localRig = createCharacterRig(curPlayer.character);
          scene.add(localRig.group);
          localRigSignature = sig;
        }

        const activeVehObj = curPlayer.vehicles.find((v) => v.id === curPlayer.activeVehicleId);
        const vehSig = activeVehObj ? `${activeVehObj.id}:${activeVehObj.color}` : '';
        if (vehSig !== localVehicleSignature) {
          if (localVehicle) {
            if (localRig && localRig.group.parent === localVehicle.leanGroup) {
              scene.add(localRig.group);
            }
            scene.remove(localVehicle.group);
          }
          localVehicle = null;
          if (activeVehObj) {
            localVehicle = createVehicleMesh(activeVehObj.modelId, activeVehObj.color);
            const spawnPos = localVehicle.isBoat
              ? playerPos.z < -83
                ? { x: playerPos.x, z: playerPos.z }
                : { x: 22, z: -87 }
              : activeVehObj.modelId === 'private_jet' && Math.abs(playerPos.z - 118) < 26
                ? { x: playerPos.x, z: playerPos.z }
                : { x: playerPos.x + 2.5, z: playerPos.z };
            if (!localVehicle.isBoat) {
              resolveCarPhysicalCollisions(spawnPos, getVehicleFootprint(activeVehObj.modelId), true);
            }
            localVehicle.group.position.set(spawnPos.x, 0, spawnPos.z);
            localVehicle.group.rotation.y = localVehicle.isBoat ? Math.PI : playerYaw;
            scene.add(localVehicle.group);
          }
          localVehicleSignature = vehSig;
        }

        // Track instantaneous speed for driving camera FOV & follow dynamics
        let frameHeadRigVisible = true;
        let frameBodyVisible = true;
        const activeCamMode = camModeRef.current;
        let curPlayerDrivingGround = false;
        let curPlayerSpeedAbs = 0;

        // Player Movement & Driving Physics
        const fwdInput =
          (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
          (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) -
          touchMoveRef.current.y;
        const turnInput =
          (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) -
          (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
          touchMoveRef.current.x;

        // Check / Initialize / Expire Live Player Action (working, eating, drinking, resting, sleeping, etc.)
        const curAction = actionRef.current;
        if (curAction) {
          const actionAge = Date.now() - curAction.startedAt;
          const userInterrupt = actionAge > 450 && (Math.abs(fwdInput) > 0.25 || Math.abs(turnInput) > 0.25);
          if (actionAge >= curAction.durationMs || userInterrupt) {
            if (workDriveVehicle) {
              if (localRig && localRig.group.parent === workDriveVehicle.leanGroup) {
                scene.add(localRig.group);
              }
              scene.remove(workDriveVehicle.group);
              workDriveVehicle = null;
            }
            if (lastBedStandPos) {
              playerPos.set(lastBedStandPos.x, 0, lastBedStandPos.z);
              lastBedStandPos = null;
            }
            if (localRig) {
              localRig.group.position.set(playerPos.x, 0, playerPos.z);
              localRig.group.rotation.x = 0;
            }
            handledActionId = '';
            callbacksRef.current.onClearAction();
          } else {
            actionPoseActive = curAction;
            if (curAction.id !== handledActionId) {
              handledActionId = curAction.id;
              if (workDriveVehicle) {
                if (localRig && localRig.group.parent === workDriveVehicle.leanGroup) {
                  scene.add(localRig.group);
                }
                scene.remove(workDriveVehicle.group);
                workDriveVehicle = null;
              }
              if (curAction.pose === 'work_drive') {
                const isJetJob = curAction.driveVehicleModelId === 'private_jet';
                // Start visible shift driving down Boulevard du 30 Juin or flying over Kinshasa
                playerPos.set(-22, isJetJob ? 14 : 0, isJetJob ? 48 : 2);
                playerYaw = Math.PI / 2;
                workDriveVehicle = createVehicleMesh(
                  curAction.driveVehicleModelId || 'taxi_kinshasa',
                  curAction.driveVehicleColor || '#eab308',
                );
                workDriveVehicle.group.position.copy(playerPos);
                workDriveVehicle.group.rotation.y = playerYaw;
                scene.add(workDriveVehicle.group);
              } else if (curAction.targetInteriorType === 'bed' && insideProp) {
                const bedItem = interiorInteractables.find((it) => it.type === 'bed');
                if (bedItem) {
                  const bedRot = bedItem.rotY || 0;
                  lastBedStandPos = bedItem.itemId
                    ? {
                        x: bedItem.x - Math.cos(bedRot) * 1.25,
                        z: bedItem.z + Math.sin(bedRot) * 1.25,
                      }
                    : { x: bedItem.x, z: bedItem.z };
                  playerPos.set(bedItem.sleepX ?? bedItem.x, 0, bedItem.sleepZ ?? bedItem.z);
                  playerYaw = bedRot;
                  activeBedSleepY = bedItem.sleepY ?? 0.72;
                }
              } else if (curAction.targetBuildingType && !insideProp) {
                const targetLm =
                  landmarkMarkers.find((lm) => lm.type === curAction.targetBuildingType) ||
                  landmarkMarkers[0];
                if (targetLm) {
                  playerPos.set(targetLm.x, 0, targetLm.z);
                  playerYaw = targetLm.z < 0 ? Math.PI : 0;
                }
              }
            }
          }
        } else {
          if (workDriveVehicle) {
            if (localRig && localRig.group.parent === workDriveVehicle.leanGroup) {
              scene.add(localRig.group);
            }
            scene.remove(workDriveVehicle.group);
            workDriveVehicle = null;
            handledActionId = '';
          }
          if (lastBedStandPos) {
            playerPos.set(lastBedStandPos.x, 0, lastBedStandPos.z);
            lastBedStandPos = null;
          }
        }

        // Chauffeur Ride Lifecycle (CongoRide: Driver + Passenger + Road Grid Routing)
        const curRide = rideRef.current;
        const clearRideMeshes = (offsetExit: boolean) => {
          if (rideVehicle) {
            if (localRig && localRig.group.parent === rideVehicle.leanGroup) {
              scene.add(localRig.group);
            }
            scene.remove(rideVehicle.group);
            rideVehicle = null;
          }
          rideDriverRig = null;
          if (offsetExit) {
            playerPos.x -= Math.cos(playerYaw) * 1.45;
            playerPos.z += Math.sin(playerYaw) * 1.45;
          }
          if (localRig) {
            localRig.group.position.set(playerPos.x, 0, playerPos.z);
            localRig.group.rotation.set(0, playerYaw, 0);
          }
          rideWaypoints = [];
          rideWpIdx = 0;
          rideSpeed = 0;
          rideStuckTimer = 0;
        };

        if (curRide && !insideAny) {
          if (curRide.id !== handledRideId) {
            clearRideMeshes(false);
            handledRideId = curRide.id;
            rideVehicle = createVehicleMesh(curRide.modelId, curRide.color);
            rideDriverRig = createCharacterRig({
              name: 'Chauffeur',
              gender: 'masculine',
              skinTone: '#6e422a',
              hairStyle: 'short_fade',
              hairColor: '#18181b',
              faceStyle: 'classic',
              outfit: curRide.tierId === 'sedan_gombe' ? 'abacost_suit' : 'basic_tee',
              shoes: 'leather_loafers',
              accessory: curRide.tierId === 'sedan_gombe' ? 'sunglasses' : 'none',
            });
            if (rideVehicle.isMotorcycle) {
              rideDriverRig.helmet.visible = true;
              rideDriverRig.group.position.set(0, 0.12, 0.04);
            } else {
              rideDriverRig.group.position.copy(rideVehicle.seatPos);
            }
            rideVehicle.leanGroup.add(rideDriverRig.group);

            rideWaypoints = buildCityRoadRoute(playerPos.x, playerPos.z, curRide.toX, curRide.toZ);
            rideWpIdx = 0;
            rideSpeed = 0;
            rideStuckTimer = 0;
            lastRideEmitAt = 0;
            lastRideTrafficState = 'moving';

            if (rideWaypoints.length > 0) {
              playerYaw = Math.atan2(rideWaypoints[0].x - playerPos.x, rideWaypoints[0].z - playerPos.z);
            }
            rideVehicle.group.position.set(playerPos.x, 0, playerPos.z);
            rideVehicle.group.rotation.y = playerYaw;
            scene.add(rideVehicle.group);
          }
        } else if (rideVehicle) {
          clearRideMeshes(Boolean(handledRideId));
          handledRideId = '';
        }

        let moveIntensity = 0;
        const curDoor = doorTransitionRef.current;
        const isDoorTransitioning = Boolean(curDoor);
        if (!curDoor) {
          handledDoorId = '';
        }
        const isChauffeurRiding = Boolean(!insideAny && !isDoorTransitioning && curRide && rideVehicle && localRig);
        const isWorkDriving = Boolean(!insideAny && !isDoorTransitioning && !isChauffeurRiding && actionPoseActive?.pose === 'work_drive' && workDriveVehicle);
        const isDriving = Boolean(
          !insideAny &&
            !isDoorTransitioning &&
            !isChauffeurRiding &&
            !actionPoseActive &&
            drivingRef.current &&
            activeVehObj &&
            localVehicle &&
            activeVehObj.fuel > 0,
        );

        if (localVehicle) {
          localVehicle.group.visible = !insideAny && !isWorkDriving && !isChauffeurRiding;
        }

        // Handle clean exit offset when stepping off moto/car/jet/boat
        if (wasDriving && !isDriving) {
          if (localRig && localVehicle && localRig.group.parent === localVehicle.leanGroup) {
            scene.add(localRig.group);
          }
          if (!actionPoseActive && !isChauffeurRiding) {
            if (playerPos.z < -81) {
              if (Math.hypot(playerPos.x + 18, playerPos.z + 114) < 28) {
                playerPos.set(-18, 0, -114);
              } else {
                playerPos.set(22, 0, -79.5);
              }
            } else {
              playerPos.x -= Math.cos(playerYaw) * 1.55;
              playerPos.z += Math.sin(playerYaw) * 1.55;
            }
          }
          playerPos.y = 0;
          jetAltitude = 0;
          vehicleSpeed = 0;
          if (localVehicle) {
            localVehicle.leanGroup.rotation.set(0, 0, 0);
          }
        }
        wasDriving = isDriving;

        // Shared 22s avenue intersection signal cycle (East-West green 0..11s, North-South green 11..22s)
        const signalCycle = elapsed % 22;
        const ewGreen = signalCycle < 11;

        if (isChauffeurRiding && curRide && rideVehicle && localRig) {
          // Chauffeur navigates waypoints while obeying avenue traffic & embouteillage queues
          if (rideWpIdx >= rideWaypoints.length) {
            clearRideMeshes(true);
            handledRideId = '';
            callbacksRef.current.onRideComplete(true);
          } else {
            const wp = rideWaypoints[rideWpIdx];
            const dx = wp.x - playerPos.x;
            const dz = wp.z - playerPos.z;
            const wpDist = Math.hypot(dx, dz);

            if (wpDist < 2.2) {
              rideWpIdx += 1;
              if (rideWpIdx >= rideWaypoints.length) {
                playerPos.set(curRide.toX, 0, curRide.toZ);
                clearRideMeshes(true);
                handledRideId = '';
                callbacksRef.current.onRideComplete(true);
              }
            }

            if (rideVehicle && rideWpIdx < rideWaypoints.length) {
              const targetWp = rideWaypoints[rideWpIdx];
              const tdx = targetWp.x - playerPos.x;
              const tdz = targetWp.z - playerPos.z;
              const desiredYaw = Math.atan2(tdx, tdz);
              let yawDiff = desiredYaw - playerYaw;
              while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
              while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
              playerYaw += yawDiff * Math.min(1, delta * 6.5);

              const fx = Math.sin(playerYaw);
              const fz = Math.cos(playerYaw);
              const rideFp = getVehicleFootprint(curRide.modelId);
              const rideHazard = scanCarForwardHazard(playerPos.x, playerPos.z, fx, fz, rideFp, 14.5);

              // Check cross-traffic vehicles already occupying an upcoming intersection
              let crossTrafficBusy = false;
              for (const cx of VERT_ROADS) {
                for (const cz of HORIZ_ROADS) {
                  const distToInter = Math.hypot(cx - playerPos.x, cz - playerPos.z);
                  const aheadInter = (cx - playerPos.x) * fx + (cz - playerPos.z) * fz;
                  if (aheadInter > 2.0 && distToInter < 11.5) {
                    for (let ti = 0; ti < trafficActors.length; ti++) {
                      const ta = trafficActors[ti];
                      if (Math.abs(ta.mesh.position.x - cx) < 6.4 && Math.abs(ta.mesh.position.z - cz) < 6.4) {
                        const taDot = (ta.axis === 'x' ? ta.dir * fx : ta.dir * fz);
                        if (Math.abs(taDot) < 0.5) {
                          crossTrafficBusy = true;
                          break;
                        }
                      }
                    }
                  }
                  if (crossTrafficBusy) break;
                }
                if (crossTrafficBusy) break;
              }

              // Check busy avenue traffic light stop line ahead along primary axis
              let redSignalStop = false;
              if (Math.abs(fx) > 0.72 && !ewGreen && Math.abs(playerPos.z) < 46) {
                const moveDirX = fx > 0 ? 1 : -1;
                for (const crossX of [-82, -50, -16, 16, 50, 82]) {
                  const stopDist = (crossX - moveDirX * 6.8 - playerPos.x) * moveDirX;
                  if (stopDist > 0.2 && stopDist < 8.5) {
                    redSignalStop = true;
                    break;
                  }
                }
              } else if (Math.abs(fz) > 0.72 && ewGreen && Math.abs(playerPos.x) < 88) {
                const moveDirZ = fz > 0 ? 1 : -1;
                for (const crossZ of [-42, 0, 42]) {
                  const stopDist = (crossZ - moveDirZ * 6.8 - playerPos.z) * moveDirZ;
                  if (stopDist > 0.2 && stopDist < 8.5) {
                    redSignalStop = true;
                    break;
                  }
                }
              }

              const baseCruise =
                curRide.tierId === 'moto_wewa'
                  ? 10.2
                  : curRide.tierId === 'sedan_gombe'
                    ? 10.8
                    : 9.0;
              const inDowntownRush =
                Math.abs(playerPos.z) < 6.5 && Math.abs(playerPos.x) < 34;

              let desiredSpeed = baseCruise;
              let trafficState: RideTrafficState = 'moving';
              let lateralAvoidStep = 0;

              if (rideHazard.minGap < 3.6 || redSignalStop || crossTrafficBusy) {
                if (
                  rideStuckTimer > 8.5 &&
                  !redSignalStop &&
                  !crossTrafficBusy &&
                  rideHazard.steerHint !== 0
                ) {
                  // Safely steer around stalled car only when adjacent lane is verified clear
                  desiredSpeed = 3.8;
                  lateralAvoidStep = rideHazard.steerHint * 1.9;
                  trafficState = 'slow_traffic';
                  if (rideHazard.minGap > 6.5) rideStuckTimer = 0;
                } else {
                  desiredSpeed = 0;
                  trafficState = 'stuck_traffic';
                }
              } else if (rideHazard.minGap < 12.0) {
                desiredSpeed = Math.min(baseCruise, Math.max(1.2, rideHazard.hazardSpeed * 0.9));
                trafficState = desiredSpeed < 4.5 ? 'slow_traffic' : 'moving';
              } else if (inDowntownRush) {
                desiredSpeed = baseCruise * 0.62;
                trafficState = 'slow_traffic';
              }

              if (desiredSpeed < 0.5) {
                rideStuckTimer += delta;
              } else {
                rideStuckTimer = Math.max(0, rideStuckTimer - delta * 2);
              }

              rideSpeed = THREE.MathUtils.damp(
                rideSpeed,
                desiredSpeed,
                desiredSpeed === 0 ? 7.5 : 3.2,
                delta,
              );
              currentCamMoveSpeed = rideSpeed;

              const step = Math.min(wpDist, rideSpeed * delta);
              playerPos.x += fx * step + fz * lateralAvoidStep * delta;
              playerPos.z += fz * step - fx * lateralAvoidStep * delta;
              playerPos.y = 0;
              resolveCarPhysicalCollisions(playerPos, rideFp, true);

              rideVehicle.group.position.copy(playerPos);
              rideVehicle.group.rotation.y = playerYaw;
              rideVehicle.headlights.emissiveIntensity = isNight ? 1.55 : 0.25;
              rideVehicle.tailLights.emissiveIntensity =
                desiredSpeed < 1.0 || rideSpeed < 1.2 ? 1.75 : 0.45;
              for (const w of rideVehicle.wheels) {
                w.rotation.x += rideSpeed * delta * 1.4;
              }
              if (rideVehicle.isMotorcycle) {
                rideVehicle.leanGroup.rotation.z = THREE.MathUtils.damp(
                  rideVehicle.leanGroup.rotation.z,
                  THREE.MathUtils.clamp(-yawDiff * 0.35, -0.22, 0.22),
                  8,
                  delta,
                );
              } else if (rideVehicle.steeringWheel) {
                rideVehicle.steeringWheel.rotation.z = THREE.MathUtils.clamp(yawDiff * 1.6, -0.7, 0.7);
              }

              if (rideDriverRig) {
                animateCharacterRig(
                  rideDriverRig,
                  0,
                  elapsed,
                  delta,
                  rideVehicle.isMotorcycle ? 'drive_moto' : 'drive_car',
                  THREE.MathUtils.clamp(yawDiff, -1, 1),
                );
              }
              if (localRig.group.parent !== rideVehicle.leanGroup) {
                rideVehicle.leanGroup.add(localRig.group);
              }
              if (activeCamMode === 'first_person') {
                frameHeadRigVisible = false;
              }
              localRig.group.position.copy(rideVehicle.passengerSeatPos);
              localRig.group.rotation.set(0, 0, 0);
              animateCharacterRig(
                localRig,
                0,
                elapsed,
                delta,
                rideVehicle.isMotorcycle ? 'drive_moto' : 'passenger_sit',
                0,
              );

              // Compute remaining distance & throttle HUD updates
              if (elapsed - lastRideEmitAt > 0.28 || trafficState !== lastRideTrafficState) {
                lastRideEmitAt = elapsed;
                lastRideTrafficState = trafficState;
                let rem = Math.hypot(
                  rideWaypoints[rideWpIdx].x - playerPos.x,
                  rideWaypoints[rideWpIdx].z - playerPos.z,
                );
                for (let wi = rideWpIdx; wi < rideWaypoints.length - 1; wi++) {
                  rem += Math.hypot(
                    rideWaypoints[wi + 1].x - rideWaypoints[wi].x,
                    rideWaypoints[wi + 1].z - rideWaypoints[wi].z,
                  );
                }
                callbacksRef.current.onRideUpdate({
                  trafficState,
                  remainingMeters: Math.max(0, Math.round(rem)),
                });
              }
            }
          }
        } else if (isWorkDriving && workDriveVehicle && localRig) {
          const isJetWork = Boolean(workDriveVehicle.isJet);
          const workFp = getVehicleFootprint(actionPoseActive?.driveVehicleModelId);
          const workHazard = isJetWork
            ? null
            : scanCarForwardHazard(
                playerPos.x,
                playerPos.z,
                Math.sin(playerYaw),
                Math.cos(playerYaw),
                workFp,
                10.5,
              );
          const jobCruise = isJetWork
            ? 16.5
            : workHazard && workHazard.minGap < 3.4
              ? 0
              : workHazard && workHazard.minGap < 9.0
                ? Math.min(8.8, Math.max(1.4, workHazard.hazardSpeed * 0.9))
                : 8.8;
          currentCamMoveSpeed = jobCruise;
          const gentleSteer = Math.sin(elapsed * 1.6) * 0.14;
          playerPos.x += Math.sin(playerYaw) * jobCruise * delta;
          playerPos.z += Math.cos(playerYaw) * jobCruise * delta;
          playerPos.y = isJetWork ? 14 + Math.sin(elapsed * 1.4) * 0.8 : 0;
          if (!isJetWork) {
            resolveCarPhysicalCollisions(playerPos, workFp, true);
          }
          if (playerPos.x > 74) playerPos.x = -74;

          workDriveVehicle.group.position.copy(playerPos);
          workDriveVehicle.group.rotation.y = playerYaw;
          workDriveVehicle.leanGroup.rotation.z = isJetWork ? -gentleSteer * 1.2 : 0;
          workDriveVehicle.headlights.emissiveIntensity = isNight ? 1.55 : 0.25;
          workDriveVehicle.tailLights.emissiveIntensity = !isJetWork && jobCruise < 1.2 ? 1.7 : 0.42;
          for (const w of workDriveVehicle.wheels) {
            w.rotation.x += jobCruise * delta * 1.35;
          }
          if (workDriveVehicle.steeringWheel) {
            workDriveVehicle.steeringWheel.rotation.z = gentleSteer * 2.2;
          }

          if (localRig.group.parent !== workDriveVehicle.leanGroup) {
            workDriveVehicle.leanGroup.add(localRig.group);
          }
          if (activeCamMode === 'first_person') {
            frameHeadRigVisible = false;
          }
          localRig.group.position.copy(workDriveVehicle.seatPos);
          localRig.group.rotation.set(0, 0, 0);
          animateCharacterRig(
            localRig,
            0,
            elapsed,
            delta,
            workDriveVehicle.isMotorcycle ? 'drive_moto' : 'drive_car',
            gentleSteer,
          );
        } else if (isDriving && activeVehObj && localVehicle) {
          const vehDef = VEHICLES.find((v) => v.id === activeVehObj.modelId) || VEHICLES[0];
          const condFactor = 0.5 + activeVehObj.condition / 200;
          const maxSpd = vehDef.maxSpeed * condFactor;
          const playerFp = getVehicleFootprint(activeVehObj.modelId);

          if (localVehicle.isBoat && playerPos.z > -82.5) {
            playerPos.set(22, 0, -87);
            playerYaw = Math.PI;
            camYaw = playerYaw + Math.PI;
          }

          const effectiveFwd = localVehicle.isJet && keys['Space']
            ? THREE.MathUtils.clamp(fwdInput + 1, -1, 1)
            : fwdInput;

          if (Math.abs(effectiveFwd) > 0.05) {
            vehicleSpeed += effectiveFwd * vehDef.accel * delta;
          } else {
            vehicleSpeed = THREE.MathUtils.damp(
              vehicleSpeed,
              localVehicle.isJet && jetAltitude > 0.5 ? 24 : 0,
              localVehicle.isJet ? 1.2 : localVehicle.isBoat ? 1.8 : 3.2,
              delta,
            );
          }
          vehicleSpeed = THREE.MathUtils.clamp(
            vehicleSpeed,
            localVehicle.isJet ? 0 : -maxSpd * 0.45,
            maxSpd,
          );

          if (Math.abs(vehicleSpeed) > 0.4) {
            const steerSign = vehicleSpeed >= 0 ? 1 : -1;
            playerYaw += turnInput * vehDef.handling * delta * steerSign;
            moveIntensity = 1;
            fuelAccum += Math.abs(vehicleSpeed) * vehDef.fuelBurnRate * delta * 0.06;
            if (fuelAccum >= 1) {
              callbacksRef.current.onFuelTick(Math.floor(fuelAccum));
              fuelAccum -= Math.floor(fuelAccum);
            }
          }

          if (localVehicle.isJet) {
            const targetAlt =
              vehicleSpeed >= 15
                ? THREE.MathUtils.clamp(((vehicleSpeed - 14) / Math.max(12, maxSpd - 14)) * 20, 4, 22)
                : 0;
            const prevAlt = jetAltitude;
            jetAltitude = THREE.MathUtils.damp(jetAltitude, targetAlt, targetAlt > jetAltitude ? 1.7 : 2.3, delta);
            if (jetAltitude < 0.08 && targetAlt === 0) jetAltitude = 0;
            playerPos.y = jetAltitude;
            const climbSlope = THREE.MathUtils.clamp((jetAltitude - prevAlt) / Math.max(0.016, delta), -8, 8);
            localVehicle.leanGroup.rotation.x = THREE.MathUtils.damp(
              localVehicle.leanGroup.rotation.x,
              -climbSlope * 0.035,
              6,
              delta,
            );
            localVehicle.leanGroup.rotation.z = THREE.MathUtils.damp(
              localVehicle.leanGroup.rotation.z,
              -turnInput * (jetAltitude > 0.4 ? 0.44 : 0.06),
              6,
              delta,
            );
          } else if (localVehicle.isBoat) {
            jetAltitude = 0;
            playerPos.y = Math.sin(elapsed * 2.2) * 0.08;
            localVehicle.leanGroup.rotation.x = THREE.MathUtils.damp(
              localVehicle.leanGroup.rotation.x,
              -Math.max(0, vehicleSpeed) * 0.004,
              6,
              delta,
            );
            localVehicle.leanGroup.rotation.z = THREE.MathUtils.damp(
              localVehicle.leanGroup.rotation.z,
              -turnInput * Math.min(1, Math.abs(vehicleSpeed) / 10) * 0.14,
              6,
              delta,
            );
          } else {
            jetAltitude = 0;
            playerPos.y = 0;
            curPlayerDrivingGround = true;
            curPlayerSpeedAbs = Math.abs(vehicleSpeed);
          }

          // Smart Predictive Collision Avoidance Assist (Ground Vehicles)
          let avoidBrakeActive = false;
          if (jetAltitude < 0.8 && !localVehicle.isBoat && Math.abs(vehicleSpeed) > 0.6) {
            const moveSign = vehicleSpeed >= 0 ? 1 : -1;
            const scanDx = Math.sin(playerYaw) * moveSign;
            const scanDz = Math.cos(playerYaw) * moveSign;
            const absSpd = Math.abs(vehicleSpeed);
            const lookDist = Math.min(13.5, 2.6 + absSpd * 0.34);
            const hazard = scanCarForwardHazard(
              playerPos.x,
              playerPos.z,
              scanDx,
              scanDz,
              playerFp,
              lookDist,
            );

            const stopThreshold = 2.0 + absSpd * 0.2;
            if (hazard.minGap < stopThreshold) {
              avoidBrakeActive = true;
              const safeMax =
                hazard.minGap < 0.75
                  ? Math.max(0, hazard.hazardSpeed * 0.7)
                  : Math.max(hazard.hazardSpeed * 0.9, (hazard.minGap - 0.65) * 3.0);
              const targetAbs = Math.min(absSpd, safeMax);
              vehicleSpeed = THREE.MathUtils.damp(vehicleSpeed, moveSign * targetAbs, 11.5, delta);

              // Gentle avoidance deflection around cars/corners when driving forward
              if (
                moveSign > 0 &&
                absSpd > 1.8 &&
                hazard.minGap < 6.4 &&
                hazard.steerHint !== 0 &&
                Math.abs(turnInput) < 0.25
              ) {
                playerYaw += hazard.steerHint * Math.min(1.6, vehDef.handling * 0.65) * delta;
              }
            }
          }

          const velX = Math.sin(playerYaw) * vehicleSpeed;
          const velZ = Math.cos(playerYaw) * vehicleSpeed;
          playerPos.x += velX * delta;
          playerPos.z += velZ * delta;

          // Hard physical non-clipping separation against buildings, walls, poles, trees & AI traffic
          if (jetAltitude < 0.8 && !localVehicle.isBoat) {
            const col = resolveCarPhysicalCollisions(playerPos, playerFp, true);
            if (col.hit) {
              const inward = velX * col.nx + velZ * col.nz;
              if (inward < 0) {
                // Dampen inward velocity cleanly while letting the car glide along walls/traffic
                vehicleSpeed *= 0.45;
              }
            }
          }

          currentCamMoveSpeed = Math.abs(vehicleSpeed);

          localVehicle.group.position.copy(playerPos);
          localVehicle.group.rotation.y = playerYaw;
          localVehicle.headlights.emissiveIntensity = isNight ? 1.55 : 0.25;
          localVehicle.tailLights.emissiveIntensity =
            avoidBrakeActive || fwdInput < -0.1 || (Math.abs(vehicleSpeed) < 0.5 && fwdInput <= 0)
              ? 1.75
              : 0.42;
          for (const w of localVehicle.wheels) {
            if (jetAltitude < 0.35) w.rotation.x += vehicleSpeed * delta * 1.4;
          }
          if (localVehicle.isMotorcycle) {
            const leanAmount = -turnInput * Math.min(1, Math.abs(vehicleSpeed) / 10) * 0.24;
            localVehicle.leanGroup.rotation.z = THREE.MathUtils.damp(
              localVehicle.leanGroup.rotation.z,
              leanAmount,
              8,
              delta,
            );
          } else if (localVehicle.steeringWheel) {
            localVehicle.steeringWheel.rotation.z = THREE.MathUtils.damp(
              localVehicle.steeringWheel.rotation.z,
              turnInput * 0.72,
              10,
              delta,
            );
          }

          // Keep player visibly seated ON the motorcycle or INSIDE the vehicle/jet cockpit
          if (localRig) {
            if (localRig.group.parent !== localVehicle.leanGroup) {
              localVehicle.leanGroup.add(localRig.group);
            }
            if (activeCamMode === 'first_person') {
              frameHeadRigVisible = false;
            }
            localRig.group.position.copy(localVehicle.seatPos);
            localRig.group.rotation.set(0, 0, 0);
            animateCharacterRig(
              localRig,
              0,
              elapsed,
              delta,
              localVehicle.isMotorcycle ? 'drive_moto' : 'drive_car',
              turnInput,
            );
          }
        } else if (isDoorTransitioning && curDoor && localRig) {
          if (localRig.group.parent !== scene) {
            scene.add(localRig.group);
          }
          if (curDoor.id !== handledDoorId) {
            handledDoorId = curDoor.id;
            doorSoundPlayed = false;
            const dFar = Math.hypot(curDoor.targetX - playerPos.x, curDoor.targetZ - playerPos.z);
            if (dFar > 12) {
              playerPos.set(
                curDoor.targetX - Math.sin(curDoor.targetYaw) * 2.3,
                0,
                curDoor.targetZ - Math.cos(curDoor.targetYaw) * 2.3,
              );
            }
            playerYaw = curDoor.targetYaw;
          }
          const doorAge = Date.now() - curDoor.startedAt;
          const dx = curDoor.targetX - playerPos.x;
          const dz = curDoor.targetZ - playerPos.z;
          const distToDoor = Math.hypot(dx, dz);
          let doorPose: CharacterActionPose = 'open_door';
          if (doorAge < 430 && distToDoor > 0.25) {
            const step = Math.min(distToDoor, 5.6 * delta);
            playerPos.x += (dx / distToDoor) * step;
            playerPos.z += (dz / distToDoor) * step;
            playerYaw = Math.atan2(dx, dz);
            doorPose = 'walk';
            currentCamMoveSpeed = 5.0;
          } else {
            currentCamMoveSpeed = 0;
            playerYaw = curDoor.targetYaw;
            if (!doorSoundPlayed) {
              doorSoundPlayed = true;
              audioEngine.playDoorOpen();
            }
          }
          localRig.group.position.set(playerPos.x, 0, playerPos.z);
          localRig.group.rotation.set(0, playerYaw, 0);
          animateCharacterRig(
            localRig,
            doorPose === 'walk' ? 0.9 : 0,
            elapsed,
            delta,
            doorPose,
            0,
            Boolean(carryingBagsRef.current),
          );
          if (doorAge >= 840 && completedDoorId !== curDoor.id) {
            completedDoorId = curDoor.id;
            callbacksRef.current.onDoorTransitionComplete?.();
          }
        } else if (actionPoseActive && actionPoseActive.pose !== 'work_drive') {
          currentCamMoveSpeed = 0;
          if (localRig) {
            if (localRig.group.parent !== scene) {
              scene.add(localRig.group);
            }
            const sleepingOnBed = Boolean(
              actionPoseActive.pose === 'sleep' ||
                (insideProp && actionPoseActive.pose === 'rest' && actionPoseActive.targetInteriorType === 'bed'),
            );
            const effectivePose = sleepingOnBed ? 'sleep' : actionPoseActive.pose;
            if (sleepingOnBed) {
              localRig.group.rotation.order = 'YXZ';
            }
            localRig.group.position.set(playerPos.x, sleepingOnBed ? activeBedSleepY : 0, playerPos.z);
            localRig.group.rotation.y = playerYaw;
            animateCharacterRig(
              localRig,
              0,
              elapsed,
              delta,
              effectivePose,
              0,
              Boolean(carryingBagsRef.current),
            );
          }
        } else {
          if (localRig) {
            if (localRig.group.parent !== scene) {
              scene.add(localRig.group);
            }
            if (activeCamMode === 'first_person') {
              frameBodyVisible = false;
            }
          }
          const moveMag = Math.hypot(fwdInput, turnInput);
          const sprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || moveMag > 0.92);
          const walkSpeed = insideAny ? (sprinting ? 7.2 : 5.2) : sprinting ? 9.6 : 6.4;
          let autoWorkPose: CharacterActionPose | undefined;

          if (moveMag > 0.08) {
            const camAngle =
              activeCamMode === 'first_person' ? playerYaw + Math.PI : camYaw;
            const localX = -turnInput;
            const localZ = -fwdInput;
            const worldMoveX = localX * Math.cos(camAngle) + localZ * Math.sin(camAngle);
            const worldMoveZ = -localX * Math.sin(camAngle) + localZ * Math.cos(camAngle);
            const len = Math.hypot(worldMoveX, worldMoveZ) || 1;
            const nx = worldMoveX / len;
            const nz = worldMoveZ / len;
            if (activeCamMode !== 'first_person') {
              const targetYaw = Math.atan2(nx, nz);
              let diff = targetYaw - playerYaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              playerYaw += diff * Math.min(1, delta * 11);
            }
            const clampedMag = Math.min(1, moveMag);
            playerPos.x += nx * walkSpeed * clampedMag * delta;
            playerPos.z += nz * walkSpeed * clampedMag * delta;
            moveIntensity = sprinting ? 1.65 : clampedMag;
            currentCamMoveSpeed = walkSpeed * clampedMag;
          } else if (
            curVenue?.kind === 'workplace' &&
            curPlayer?.job?.activeShift &&
            activeCamMode !== 'first_person'
          ) {
            const workStations = venueInteractables.filter((vi) => vi.kind === 'work_task');
            if (workStations.length > 0) {
              const activeShift = curPlayer.job.activeShift;
              const doneTasks = activeShift.tasksCompleted ?? 0;
              const shiftElapsedSec = Math.max(0, (Date.now() - activeShift.startedAt) / 1000);
              const stationIdx =
                doneTasks < workStations.length
                  ? doneTasks
                  : Math.floor(shiftElapsedSec / 16) % workStations.length;
              const station = workStations[stationIdx] || workStations[0];
              const sdx = station.x - playerPos.x;
              const sdz = station.z - playerPos.z;
              const sDist = Math.hypot(sdx, sdz);
              if (sDist > 0.45) {
                const step = Math.min(sDist, 3.2 * delta);
                playerPos.x += (sdx / sDist) * step;
                playerPos.z += (sdz / sDist) * step;
                const walkYaw = Math.atan2(sdx, sdz);
                let diff = walkYaw - playerYaw;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                playerYaw += diff * Math.min(1, delta * 8);
                moveIntensity = 0.72;
                currentCamMoveSpeed = 3.2;
              } else {
                const deskYaw = Math.PI;
                let diff = deskYaw - playerYaw;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                playerYaw += diff * Math.min(1, delta * 8);
                currentCamMoveSpeed = 0;
                autoWorkPose = station.pose || 'work_service';
              }
            } else {
              currentCamMoveSpeed = 0;
            }
          } else {
            currentCamMoveSpeed = 0;
          }

          if (localRig) {
            localRig.group.position.copy(playerPos);
            localRig.group.rotation.y = playerYaw;
            animateCharacterRig(
              localRig,
              moveIntensity,
              elapsed,
              delta,
              autoWorkPose,
              0,
              Boolean(carryingBagsRef.current),
            );
          }
        }

        // Shower spray water droplets visible when taking a shower
        showerPoints.visible = Boolean(actionPoseActive?.pose === 'shower');
        if (showerPoints.visible) {
          const sAttr = showerGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < showerCount; i++) {
            let sy = sAttr.getY(i) - delta * 3.8;
            if (sy < 0.08) sy = 2.05;
            sAttr.setY(i, sy);
          }
          sAttr.needsUpdate = true;
          showerPoints.position.set(playerPos.x, 0, playerPos.z);
        }

        if (localRig) {
          localRig.group.visible = frameBodyVisible;
          localRig.head.visible = frameHeadRigVisible;
        }

        // Allow character to walk freely through walls, fences, and buildings (at home or anywhere)
        if (insideProp) {
          const reachX = Math.max(interiorHalfW + 10.5, 17);
          const reachZ = Math.max(interiorHalfD + 10.5, 17);
          playerPos.x = THREE.MathUtils.clamp(playerPos.x, -reachX, reachX);
          playerPos.z = THREE.MathUtils.clamp(playerPos.z, -reachZ, reachZ);
        } else if (insideVenue) {
          const reachX = Math.max(interiorHalfW + 8, 15);
          const reachZ = Math.max(interiorHalfD + 8, 15);
          playerPos.x = THREE.MathUtils.clamp(playerPos.x, -reachX, reachX);
          playerPos.z = THREE.MathUtils.clamp(playerPos.z, -reachZ, reachZ);
        } else if (jetAltitude > 0.5) {
          playerPos.x = THREE.MathUtils.clamp(playerPos.x, -220, 220);
          playerPos.z = THREE.MathUtils.clamp(playerPos.z, -200, 200);
        } else if (isDriving && localVehicle?.isBoat) {
          playerPos.x = THREE.MathUtils.clamp(playerPos.x, -165, 165);
          playerPos.z = THREE.MathUtils.clamp(playerPos.z, -168, -83.5);
        } else {
          playerPos.x = THREE.MathUtils.clamp(playerPos.x, -148, 148);
          playerPos.z = THREE.MathUtils.clamp(playerPos.z, -126, 134);
        }
        if (localRig && localRig.group.parent === scene && !isDoorTransitioning && !actionPoseActive) {
          localRig.group.position.copy(playerPos);
        }

        // Roaming police patrol speed trap while outdoors
        if (!insideAny) {
          if (policeCar) {
            policePatrolProgress = (policePatrolProgress + delta * 14) % 448;
            const onEastbound = policePatrolProgress < 224;
            const px = onEastbound ? -112 + policePatrolProgress : 112 - (policePatrolProgress - 224);
            const pz = onEastbound ? 2.1 : -2.1;
            policeCar.group.position.set(px, 0, pz);
            policeCar.group.rotation.y = onEastbound ? Math.PI / 2 : -Math.PI / 2;
            const flash = Math.sin(elapsed * 12) > 0;
            if (policeSirenRedMat) policeSirenRedMat.emissiveIntensity = flash ? 2.4 : 0.25;
            if (policeSirenBlueMat) policeSirenBlueMat.emissiveIntensity = flash ? 0.25 : 2.4;
            for (const w of policeCar.wheels) w.rotation.x += delta * 12;

            if (curPlayerDrivingGround && curPlayerSpeedAbs > 25 && elapsed - lastSpeedTrapAt > 20) {
              const nearPolice = Math.hypot(playerPos.x - px, playerPos.z - pz) < 18;
              if (nearPolice) {
                lastSpeedTrapAt = elapsed;
                callbacksRef.current.onSpeedTrap?.();
              }
            }
          }
        }

        // Nearest interactable check
        const nearest = isDoorTransitioning ? null : findNearestInteractable(playerPos.x, playerPos.z);
        const nearestId = nearest?.id ?? '';
        if (nearestId !== lastNearestId) {
          lastNearestId = nearestId;
          callbacksRef.current.onNearestLandmark(nearest);
        }

        // Throttled multiplayer position broadcast (~10 Hz when outdoors)
        if (!insideAny && elapsed - lastNetSend > 0.1) {
          lastNetSend = elapsed;
          callbacksRef.current.onPositionBroadcast({
            x: playerPos.x,
            y: playerPos.y,
            z: playerPos.z,
            yaw: playerYaw,
          });
        }
      }

      // 3. Realistic 3D Open-World & House Design Camera System
      if (zoomDeltaRef.current && Math.abs(zoomDeltaRef.current.current) > 0.001) {
        targetCamDist = THREE.MathUtils.clamp(
          targetCamDist + zoomDeltaRef.current.current,
          2.2,
          isDesigningNow ? 26.0 : 16.5,
        );
        zoomDeltaRef.current.current = 0;
      }

      // Dedicated House Design Camera (3D Isometric, Top-Down Blueprint, Interior, Exterior)
      if (isDesigningNow && insideProp && dCfg) {
        if (!wasDesigning || lastDesignCamView !== dCfg.cameraView) {
          wasDesigning = true;
          lastDesignCamView = dCfg.cameraView;
          if (dCfg.cameraView === 'isometric') {
            camYaw = 0.72;
            camPitch = 0.72;
            targetCamDist = 14.5;
          } else if (dCfg.cameraView === 'top_down') {
            camYaw = 0.0;
            camPitch = 1.44;
            targetCamDist = 17.5;
          } else if (dCfg.cameraView === 'interior') {
            camYaw = 0.35;
            camPitch = 0.42;
            targetCamDist = 7.8;
          } else {
            camYaw = 0.52;
            camPitch = 0.4;
            targetCamDist = 19.5;
          }
        }
        if (localRig) localRig.group.visible = false;
        const clampedPitch = THREE.MathUtils.clamp(camPitch, 0.14, 1.48);
        const clampedDist = THREE.MathUtils.clamp(targetCamDist, 4.5, 26.0);
        const pivotY = dCfg.cameraView === 'top_down' ? 0.4 : 1.3;
        const cp = Math.cos(clampedPitch);
        const tx = Math.sin(camYaw) * cp * clampedDist;
        const ty = pivotY + Math.sin(clampedPitch) * clampedDist;
        const tz = Math.cos(camYaw) * cp * clampedDist;
        camera.fov = THREE.MathUtils.damp(camera.fov, dCfg.cameraView === 'top_down' ? 46 : 52, 8, delta);
        camera.updateProjectionMatrix();
        camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, 10, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, Math.max(1.2, ty), 10, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, tz, 10, delta);
        camera.lookAt(0, pivotY * 0.6, 0);
      } else {
        if (wasDesigning) {
          wasDesigning = false;
          lastDesignCamView = '';
          targetCamDist = 5.2;
          camPitch = 0.24;
        }

      const camMode = camModeRef.current;
      const isHouseIsoNow = Boolean(insideProp && camMode === 'house_isometric');
      const isRidingNow = Boolean(!insideProp && rideRef.current && rideVehicle);
      const isDrivingNow = Boolean(
        !insideProp &&
          !isRidingNow &&
          ((drivingRef.current && localVehicle) ||
            (actionPoseActive?.pose === 'work_drive' && workDriveVehicle)),
      );
      const activeVehRig = isRidingNow
        ? rideVehicle
        : actionPoseActive?.pose === 'work_drive' && workDriveVehicle
          ? workDriveVehicle
          : drivingRef.current && localVehicle
            ? localVehicle
            : null;
      const rLook = rideLookRef.current;

      // Seamless yaw & angle synchronization when switching camera modes
      if (camMode !== prevCamMode) {
        if (camMode === 'first_person') {
          cockpitLookYaw = 0;
          fpPitch = 0.02;
          if (!isDrivingNow && !isRidingNow && !actionPoseActive) {
            playerYaw = camYaw + Math.PI;
          }
        } else if (camMode === 'house_isometric' && insideProp) {
          camYaw = 0.68;
          camPitch = 0.66;
          if (targetCamDist < 6.0) targetCamDist = 8.4;
        } else if (prevCamMode === 'house_isometric') {
          camYaw = playerYaw + Math.PI;
          camPitch = insideProp ? 0.22 : 0.24;
          if (insideProp && targetCamDist > 6.5) targetCamDist = 4.6;
        } else if (prevCamMode === 'first_person') {
          camYaw = playerYaw + Math.PI;
          camPitch = insideProp ? 0.22 : 0.24;
        }
        prevCamMode = camMode;
      }

      const speedRatio = THREE.MathUtils.clamp(currentCamMoveSpeed / 34, 0, 1);

      // Desired FOV per mode (close-up isometric house view, driving speed scaling, first-person)
      const desiredFov = isRidingNow
        ? rLook === 'passenger'
          ? 64
          : rLook === 'overhead'
            ? 44
            : 58
        : isHouseIsoNow
          ? 50
          : camMode === 'first_person'
            ? insideProp
              ? 66
              : isDrivingNow
                ? 64 + speedRatio * 8
                : 65
            : camMode === 'cinematic'
              ? 48
              : insideProp
                ? 60
                : isDrivingNow
                  ? 58 + speedRatio * 14
                  : 56;

      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 7.5, delta);
        camera.updateProjectionMatrix();
      }

      if (camMode === 'first_person' && !isRidingNow) {
        // First-Person View: Eye-level on foot OR Driver Cockpit seat in cars/motos/jets
        let eyeX = playerPos.x;
        let eyeY = playerPos.y + 1.58;
        let eyeZ = playerPos.z;
        let lookYaw = playerYaw;

        if (isDrivingNow && activeVehRig) {
          const sinY = Math.sin(playerYaw);
          const cosY = Math.cos(playerYaw);
          const sx = activeVehRig.seatPos.x;
          const sy = activeVehRig.seatPos.y + (activeVehRig.isMotorcycle ? 1.58 : 1.52);
          const sz = activeVehRig.seatPos.z + 0.14;
          eyeX = playerPos.x + sx * cosY + sz * sinY;
          eyeY = playerPos.y + sy;
          eyeZ = playerPos.z - sx * sinY + sz * cosY;

          // Gently recenter cockpit head look when steering forward without manual drag
          if (elapsed - lastManualLookAt > 2.2 && currentCamMoveSpeed > 2) {
            cockpitLookYaw = THREE.MathUtils.damp(cockpitLookYaw, 0, 3.5, delta);
          }
          lookYaw = playerYaw + cockpitLookYaw;
        } else {
          // Subtle natural walking head-bob on foot
          const walkBob =
            currentCamMoveSpeed > 0.5
              ? Math.abs(Math.sin(elapsed * 9.0)) * 0.032 * Math.min(1, currentCamMoveSpeed / 7)
              : 0;
          eyeY += walkBob;
        }

        _v1.set(eyeX, eyeY, eyeZ);
        if (!camInitialized) {
          camera.position.copy(_v1);
          camInitialized = true;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _v1.x, 22, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _v1.y, 22, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _v1.z, 22, delta);
        }

        const cosP = Math.cos(fpPitch);
        _v2.set(
          eyeX + Math.sin(lookYaw) * cosP * 12,
          eyeY + Math.sin(fpPitch) * 12,
          eyeZ + Math.cos(lookYaw) * cosP * 12,
        );
        camera.lookAt(_v2);
      } else {
        // Third-Person Over-Shoulder, Driving Chase, Indoor Auto-Close, CongoRide, or Cinematic
        const autoFollowVehicle =
          (isDrivingNow || (isRidingNow && rLook === 'passenger')) &&
          camMode !== 'cinematic' &&
          elapsed - lastManualLookAt > 1.75;

        if (autoFollowVehicle && currentCamMoveSpeed > 1.0) {
          const desiredBehindYaw = playerYaw + Math.PI;
          let yawDelta = desiredBehindYaw - camYaw;
          while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
          while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
          camYaw += yawDelta * (1 - Math.exp(-3.4 * delta));
        }

        const effectiveYaw = isRidingNow
          ? camYaw
          : isHouseIsoNow
            ? camYaw
            : actionPoseActive && actionPoseActive.pose !== 'work_drive'
              ? playerYaw + 0.42 + (elapsed - lastManualLookAt < 4 ? camYaw - (playerYaw + Math.PI) : 0)
              : camMode === 'cinematic'
                ? camYaw + Math.sin(elapsed * 0.22) * 0.72
                : camYaw;

        const effectivePitch = isRidingNow
          ? rLook === 'overhead'
            ? 0.94
            : rLook === 'passenger'
              ? THREE.MathUtils.clamp(camPitch, 0.04, 0.48)
              : THREE.MathUtils.clamp(camPitch, 0.08, 1.05)
          : isHouseIsoNow
            ? THREE.MathUtils.clamp(camPitch, 0.24, 1.32)
            : camMode === 'cinematic'
              ? 0.34 + Math.sin(elapsed * 0.18) * 0.09
              : insideProp
                ? THREE.MathUtils.clamp(camPitch, 0.12, 0.72)
                : isDrivingNow
                  ? THREE.MathUtils.clamp(camPitch, 0.06, 0.88)
                  : THREE.MathUtils.clamp(camPitch, -0.06, 1.08);

        let desiredDist = targetCamDist;
        if (isRidingNow) {
          desiredDist =
            rLook === 'overhead'
              ? THREE.MathUtils.clamp(targetCamDist * 2.2, 13, 28)
              : rLook === 'passenger'
                ? THREE.MathUtils.clamp(targetCamDist * 0.65, 2.4, 5.2)
                : THREE.MathUtils.clamp(targetCamDist * 1.15, 4.5, 14.5);
        } else if (isHouseIsoNow) {
          desiredDist = THREE.MathUtils.clamp(targetCamDist, 4.4, 15.0);
        } else if (actionPoseActive) {
          desiredDist =
            actionPoseActive.pose === 'work_drive'
              ? actionPoseActive.driveVehicleModelId === 'private_jet'
                ? 13.5
                : 8.2
              : insideProp
                ? 3.2
                : 4.8;
        } else if (insideProp) {
          desiredDist = THREE.MathUtils.clamp(targetCamDist * 0.62, 2.15, 4.1);
        } else if (isDrivingNow) {
          const isJetMode = Boolean(activeVehRig?.isJet);
          const minVehDist = isJetMode ? 8.5 : 4.6;
          desiredDist =
            THREE.MathUtils.clamp(targetCamDist * 1.18, minVehDist, 16.5) +
            speedRatio * 1.7 +
            Math.min(6, playerPos.y * 0.22);
        } else if (camMode === 'cinematic') {
          desiredDist =
            THREE.MathUtils.clamp(targetCamDist * 1.25, 5.2, 16.5) +
            Math.sin(elapsed * 0.16) * 1.1;
        }

        // Subtle right over-the-shoulder offset on foot so full character sits cleanly left-of-center
        const shoulderAmount =
          !isDrivingNow && !isRidingNow && !isHouseIsoNow && camMode === 'third_person'
            ? insideProp
              ? 0.24
              : 0.42
            : 0;
        const shoulderX = Math.cos(effectiveYaw) * shoulderAmount;
        const shoulderZ = -Math.sin(effectiveYaw) * shoulderAmount;

        // Pivot point: close-up isometric smoothly tracks character while framing surrounding rooms
        const leadDist = isDrivingNow ? Math.min(1.4, currentCamMoveSpeed * 0.045) : 0;
        const isoFollowRatio = isHouseIsoNow ? (desiredDist < 6.5 ? 0.9 : 0.68) : 1;
        const pivotX = playerPos.x * isoFollowRatio + shoulderX + Math.sin(playerYaw) * leadDist;
        const pivotY =
          playerPos.y +
          (isHouseIsoNow
            ? 0.95
            : isRidingNow && rLook === 'passenger'
              ? 1.38
              : isDrivingNow
                ? activeVehRig?.isJet
                  ? 1.85
                  : 1.42
                : insideProp
                  ? 1.12
                  : 1.14);
        const pivotZ = playerPos.z * isoFollowRatio + shoulderZ + Math.cos(playerYaw) * leadDist;

        // Compute ideal desired camera position before collision sweep
        const cosPitch = Math.cos(effectivePitch);
        const rayDirX = Math.sin(effectiveYaw) * cosPitch;
        const rayDirY = Math.sin(effectivePitch);
        const rayDirZ = Math.cos(effectiveYaw) * cosPitch;

        const idealX = pivotX + rayDirX * desiredDist;
        const idealY = pivotY + rayDirY * desiredDist;
        const idealZ = pivotZ + rayDirZ * desiredDist;

        // Resolve 3D camera collision against buildings, houses, walls, traffic, parked cars & ground
        const dx = idealX - pivotX;
        const dy = idealY - pivotY;
        const dz = idealZ - pivotZ;
        const rayLen = Math.hypot(dx, dy, dz) || 1;
        let bestT = 1.0;

        if (insideProp) {
          if (!isHouseIsoNow) {
            for (let i = 0; i < interiorCamColliders.length; i++) {
              const tHit = rayAabbFraction(pivotX, pivotY, pivotZ, dx, dy, dz, interiorCamColliders[i]);
              if (tHit !== null && tHit < bestT) bestT = tHit;
            }
          }
        } else {
          for (let i = 0; i < staticCamColliders.length; i++) {
            const cb = staticCamColliders[i];
            if (Math.abs(cb.cx - pivotX) > 34 || Math.abs(cb.cz - pivotZ) > 34) continue;
            const tHit = rayAabbFraction(pivotX, pivotY, pivotZ, dx, dy, dz, cb);
            if (tHit !== null && tHit < bestT) bestT = tHit;
          }

          // Dynamic moving traffic vehicles
          const vehBox: CamBox = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, cx: 0, cz: 0 };
          for (let ti = 0; ti < trafficActors.length; ti++) {
            const ta = trafficActors[ti];
            if (!ta.mesh.visible) continue;
            const tx = ta.mesh.position.x;
            const tz = ta.mesh.position.z;
            if (Math.abs(tx - pivotX) > 22 || Math.abs(tz - pivotZ) > 22) continue;
            const hx = ta.axis === 'x' ? 2.45 : 1.15;
            const hz = ta.axis === 'z' ? 2.45 : 1.15;
            vehBox.minX = tx - hx;
            vehBox.maxX = tx + hx;
            vehBox.minY = 0;
            vehBox.maxY = ta.isMotorcycle ? 1.5 : 1.95;
            vehBox.minZ = tz - hz;
            vehBox.maxZ = tz + hz;
            const tHit = rayAabbFraction(pivotX, pivotY, pivotZ, dx, dy, dz, vehBox);
            if (tHit !== null && tHit < bestT) bestT = tHit;
          }

          // Parked personal vehicle (skip when seated inside it)
          if (!isDrivingNow && !isRidingNow && localVehicle && localVehicle.group.visible) {
            const vx = localVehicle.group.position.x;
            const vz = localVehicle.group.position.z;
            vehBox.minX = vx - 1.9;
            vehBox.maxX = vx + 1.9;
            vehBox.minY = 0;
            vehBox.maxY = 1.9;
            vehBox.minZ = vz - 1.9;
            vehBox.maxZ = vz + 1.9;
            const tHit = rayAabbFraction(pivotX, pivotY, pivotZ, dx, dy, dz, vehBox);
            if (tHit !== null && tHit < bestT) bestT = tHit;
          }
        }

        const safeT = bestT < 0.999 ? Math.max(0.18, bestT - 0.36 / rayLen) : 1.0;
        const obstructedDist = desiredDist * safeT;

        // Pull inward fast when blocked by a wall/car, ease back out smoothly when clear
        resolvedCamDist = THREE.MathUtils.damp(
          resolvedCamDist,
          obstructedDist,
          obstructedDist < resolvedCamDist ? 26 : 7.5,
          delta,
        );

        let finalX = pivotX + rayDirX * resolvedCamDist;
        let finalY = pivotY + rayDirY * resolvedCamDist;
        let finalZ = pivotZ + rayDirZ * resolvedCamDist;

        // Keep camera elevated above cutaway in isometric or above ground/floor elsewhere
        if (isHouseIsoNow) {
          finalY = Math.max(1.8, finalY);
        } else if (insideProp) {
          finalY = Math.max(0.55, finalY);
        } else {
          const minCamY = playerPos.y > 0.5 ? playerPos.y + 0.36 : 0.42;
          if (finalY < minCamY) finalY = minCamY;
        }

        _v1.set(finalX, finalY, finalZ);
        if (!camInitialized) {
          camera.position.copy(_v1);
          camInitialized = true;
        } else {
          const followRate = isDrivingNow ? 14 : isHouseIsoNow ? 9.5 : insideProp ? 12 : 13;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _v1.x, followRate, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _v1.y, followRate, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _v1.z, followRate, delta);
        }

        _v2.set(pivotX, pivotY + (isDrivingNow ? 0.15 : isHouseIsoNow ? -0.15 : 0.04), pivotZ);
        camera.lookAt(_v2);
      }
      }

      // 4. Animate AI Traffic (with Real Stop-and-Go Intersection Jams), Lively NPCs & LOD Culling
      const lodCullDist = curQuality === 'low' ? 62 : curQuality === 'medium' ? 82 : 115;

      if (!insideProp) {
        for (const tree of lodTrees) {
          const td = Math.hypot(tree.position.x - playerPos.x, tree.position.z - playerPos.z);
          tree.visible = td < lodCullDist;
        }

        const sigPhase = elapsed % 22;
        const ewGreenNow = sigPhase < 11;

        // Busy Kinshasa traffic with intersection queues, bumper spacing & brake lights
        for (let ti = 0; ti < trafficActors.length; ti++) {
          const tActor = trafficActors[ti];
          const posCoord = tActor.axis === 'z' ? tActor.mesh.position.z : tActor.mesh.position.x;

          const rushWave = 0.68 + Math.sin(elapsed * 0.4 + tActor.phase) * 0.16;
          let targetSpeed = tActor.speed * rushWave;

          // Red signal intersection queue (creates natural stop-and-go embouteillage waves)
          if (tActor.axis === 'x' && !ewGreenNow) {
            for (const crossX of [-16, 16]) {
              const distToStop = (crossX - tActor.dir * 6.8 - posCoord) * tActor.dir;
              if (distToStop > 0.2 && distToStop < 8.5) {
                targetSpeed = 0;
                break;
              }
            }
          } else if (tActor.axis === 'z' && ewGreenNow) {
            for (const crossZ of [-42, 0, 42]) {
              const distToStop = (crossZ - tActor.dir * 6.8 - posCoord) * tActor.dir;
              if (distToStop > 0.2 && distToStop < 8.5) {
                targetSpeed = 0;
                break;
              }
            }
          }

          // Slow down near major avenue intersections
          if (targetSpeed > 0) {
            const nearCross =
              tActor.axis === 'x'
                ? Math.min(
                    Math.abs(posCoord + 16),
                    Math.abs(posCoord - 16),
                    Math.abs(posCoord + 50),
                    Math.abs(posCoord - 50),
                    Math.abs(posCoord + 82),
                    Math.abs(posCoord - 82),
                  )
                : Math.min(Math.abs(posCoord), Math.abs(posCoord + 42), Math.abs(posCoord - 42));
            if (nearCross < 9.5) {
              targetSpeed *= 0.48;
            }
          }

          // Yield/stop for player (on ground, parked vehicle, chauffeur ride, or road work-drive)
          const activeModelId = curPlayer?.vehicles.find((v) => v.id === curPlayer.activeVehicleId)?.modelId;
          const playerInAir = Boolean(localVehicle?.isJet && playerPos.y > 0.8);
          const pRadius = activeModelId ? getVehicleFootprint(activeModelId).radius : 0.7;

          if (!playerInAir) {
            const pdx = playerPos.x - tActor.mesh.position.x;
            const pdz = playerPos.z - tActor.mesh.position.z;
            const playerAhead = (tActor.axis === 'z' ? pdz * tActor.dir : pdx * tActor.dir) - tActor.halfL - pRadius;
            const playerLateral = tActor.axis === 'z' ? Math.abs(pdx) : Math.abs(pdz);
            if (playerLateral < tActor.halfW + pRadius + 0.85 && playerAhead > -0.4 && playerAhead < 6.5) {
              targetSpeed = 0;
            }
          }

          if (localVehicle && localVehicle.group.visible && !drivingRef.current) {
            const vdx = localVehicle.group.position.x - tActor.mesh.position.x;
            const vdz = localVehicle.group.position.z - tActor.mesh.position.z;
            const vAhead = (tActor.axis === 'z' ? vdz * tActor.dir : vdx * tActor.dir) - tActor.halfL - pRadius;
            const vLat = tActor.axis === 'z' ? Math.abs(vdx) : Math.abs(vdz);
            if (vLat < tActor.halfW + pRadius + 0.85 && vAhead > -0.4 && vAhead < 6.5) {
              targetSpeed = 0;
            }
          }

          // Cross-traffic yield & true bumper-to-bumper spacing against ALL other traffic actors
          for (let oj = 0; oj < trafficActors.length; oj++) {
            if (ti === oj) continue;
            const other = trafficActors[oj];

            if (other.axis === tActor.axis && other.lane === tActor.lane && other.dir === tActor.dir) {
              const otherCoord = other.axis === 'z' ? other.mesh.position.z : other.mesh.position.x;
              let rawGap = (otherCoord - posCoord) * tActor.dir;
              if (rawGap < 0) rawGap += tActor.axis === 'x' ? 248 : 176;
              const bumperGap = rawGap - (tActor.halfL + other.halfL);
              if (bumperGap < 2.6) {
                targetSpeed = 0;
                break;
              } else if (bumperGap < 8.5) {
                targetSpeed = Math.min(targetSpeed, other.currentSpeed * 0.86);
              }
            } else {
              // Check perpendicular cross-traffic or opposite-lane intrusion directly ahead
              const odx = other.mesh.position.x - tActor.mesh.position.x;
              const odz = other.mesh.position.z - tActor.mesh.position.z;
              const aheadCenter = tActor.axis === 'z' ? odz * tActor.dir : odx * tActor.dir;
              const latDist = tActor.axis === 'z' ? Math.abs(odx) : Math.abs(odz);
              const otherAlong = other.axis === tActor.axis ? other.halfL : other.halfW;
              const otherAcross = other.axis === tActor.axis ? other.halfW : other.halfL;
              const clearAhead = aheadCenter - (tActor.halfL + otherAlong);
              if (
                latDist < tActor.halfW + otherAcross + 0.9 &&
                clearAhead > -0.4 &&
                clearAhead < 6.8
              ) {
                targetSpeed = 0;
                break;
              }
            }
          }

          tActor.currentSpeed = THREE.MathUtils.damp(
            tActor.currentSpeed,
            targetSpeed,
            targetSpeed === 0 ? 7.2 : 4.2,
            delta,
          );

          const moveDelta = tActor.dir * tActor.currentSpeed * delta;
          if (tActor.axis === 'z') {
            let nextZ = tActor.mesh.position.z + moveDelta;
            if (nextZ > 88 || nextZ < -88) {
              const wrapZ = nextZ > 88 ? -88 : 88;
              const wrapBlocked = trafficActors.some(
                (other, oj) =>
                  oj !== ti &&
                  other.axis === 'z' &&
                  other.lane === tActor.lane &&
                  Math.abs(other.mesh.position.z - wrapZ) < 10.5,
              );
              if (wrapBlocked) {
                tActor.currentSpeed = 0;
              } else {
                nextZ = wrapZ;
              }
            }
            tActor.mesh.position.z = nextZ;
          } else {
            let nextX = tActor.mesh.position.x + moveDelta;
            if (nextX > 124 || nextX < -124) {
              const wrapX = nextX > 124 ? -124 : 124;
              const wrapBlocked = trafficActors.some(
                (other, oj) =>
                  oj !== ti &&
                  other.axis === 'x' &&
                  other.lane === tActor.lane &&
                  Math.abs(other.mesh.position.x - wrapX) < 10.5,
              );
              if (wrapBlocked) {
                tActor.currentSpeed = 0;
              } else {
                nextX = wrapX;
              }
            }
            tActor.mesh.position.x = nextX;
          }

          const d = Math.hypot(tActor.mesh.position.x - playerPos.x, tActor.mesh.position.z - playerPos.z);
          tActor.mesh.visible = d < lodCullDist;
          if (tActor.mesh.visible) {
            tActor.headlights.emissiveIntensity = isNight ? 1.5 : 0.25;
            tActor.tailLights.emissiveIntensity =
              targetSpeed < 0.3 || tActor.currentSpeed < 0.55 ? 1.7 : 0.42;
            if (d < 85) {
              for (const w of tActor.wheels) w.rotation.x += tActor.currentSpeed * delta;
            }
            if (tActor.driverRig && d < 46) {
              animateCharacterRig(
                tActor.driverRig,
                0,
                elapsed + tActor.phase,
                delta,
                tActor.isMotorcycle ? 'drive_moto' : 'drive_car',
                0,
              );
            }
          }
        }

        for (const pActor of pedActors) {
          if (!pActor.stationary) {
            // Pedestrians gently step aside or pause if a car approaches nearby
            const pPos = pActor.rig.group.position;
            const carNearPlayer =
              (drivingRef.current || Boolean(rideRef.current)) &&
              playerPos.y < 0.8 &&
              Math.hypot(pPos.x - playerPos.x, pPos.z - playerPos.z) < 4.2;
            if (carNearPlayer) {
              const awayX = pPos.x - playerPos.x;
              const awayZ = pPos.z - playerPos.z;
              const awayLen = Math.hypot(awayX, awayZ) || 1;
              pPos.x += (awayX / awayLen) * 3.4 * delta;
              pPos.z += (awayZ / awayLen) * 3.4 * delta;
            } else if (pActor.axis === 'z') {
              pActor.rig.group.position.z += pActor.dir * pActor.speed * delta;
              if (pActor.rig.group.position.z > 78) pActor.dir = -1;
              if (pActor.rig.group.position.z < -78) pActor.dir = 1;
              pActor.rig.group.rotation.y = pActor.dir === 1 ? 0 : Math.PI;
            } else {
              pActor.rig.group.position.x += pActor.dir * pActor.speed * delta;
              if (pActor.rig.group.position.x > 114) pActor.dir = -1;
              if (pActor.rig.group.position.x < -114) pActor.dir = 1;
              pActor.rig.group.rotation.y = pActor.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
            }
          }
          const d = Math.hypot(
            pActor.rig.group.position.x - playerPos.x,
            pActor.rig.group.position.z - playerPos.z,
          );
          pActor.rig.group.visible = d < lodCullDist * 0.9;
          if (pActor.rig.group.visible && d < 68) {
            animateCharacterRig(
              pActor.rig,
              pActor.seller ? -1 : pActor.stationary ? 0 : 0.78,
              elapsed * 0.85 + pActor.phase,
              delta,
            );
          }
        }

        for (const lm of landmarkMarkers) {
          const pulseScale = 1 + Math.sin(elapsed * 2.5) * 0.08;
          lm.ring.scale.set(pulseScale, pulseScale, 1);
        }

        if (airportRadarObj) {
          airportRadarObj.rotation.y += delta * 1.45;
        }
        if (airportBeaconMat) {
          airportBeaconMat.emissiveIntensity = Math.sin(elapsed * 4.5) > 0.2 ? 2.4 : 0.35;
        }
        if (airlinerFlyover) {
          evalAirlinerFlight(elapsed, _airlinerPos);
          evalAirlinerFlight(elapsed + 0.08, _airlinerNext);
          const dx = _airlinerNext.x - _airlinerPos.x;
          const dy = _airlinerNext.y - _airlinerPos.y;
          const dz = _airlinerNext.z - _airlinerPos.z;
          const horiz = Math.hypot(dx, dz) || 1;
          airlinerFlyover.position.copy(_airlinerPos);
          airlinerFlyover.rotation.y = Math.atan2(dx, dz);
          airlinerFlyover.rotation.x = -Math.atan2(dy, horiz);
          airlinerFlyover.rotation.z = _airlinerPos.y > 4 ? Math.sin(elapsed * 0.45) * 0.16 : 0;
        }
      }

      // 5. Sync Remote Multiplayer Citizens in same city
      const activeIds = new Set<string>();
      for (const rp of remoteRef.current) {
        if (!rp.online || rp.id === curPlayer?.id || rp.cityId !== targetCity || insideAny) continue;
        activeIds.add(rp.id);
        let entry = remoteRigs.get(rp.id);
        const charSig = JSON.stringify(rp.character);
        if (!entry) {
          const rig = createCharacterRig(rp.character);
          rig.group.position.set(rp.position.x, 0, rp.position.z);
          remoteGroup.add(rig.group);
          entry = {
            sig: charSig,
            rig,
            vehSig: '',
            veh: null,
            targetPos: new THREE.Vector3(rp.position.x, 0, rp.position.z),
            targetYaw: rp.position.yaw,
          };
          remoteRigs.set(rp.id, entry);
        } else if (entry.sig !== charSig) {
          entry.rig.group.parent?.remove(entry.rig.group);
          entry.rig = createCharacterRig(rp.character);
          remoteGroup.add(entry.rig.group);
          entry.sig = charSig;
        }

        const vSig = rp.activeVehicleModelId || '';
        if (entry.vehSig !== vSig) {
          if (entry.veh) {
            if (entry.rig.group.parent === entry.veh.leanGroup) {
              remoteGroup.add(entry.rig.group);
            }
            remoteGroup.remove(entry.veh.group);
          }
          entry.veh = vSig ? createVehicleMesh(vSig, '#eab308') : null;
          if (entry.veh) remoteGroup.add(entry.veh.group);
          entry.vehSig = vSig;
        }

        entry.targetPos.set(rp.position.x, rp.position.y || 0, rp.position.z);
        entry.targetYaw = rp.position.yaw;

        if (entry.veh) {
          entry.veh.group.position.x = THREE.MathUtils.damp(entry.veh.group.position.x, entry.targetPos.x, 8, delta);
          entry.veh.group.position.y = THREE.MathUtils.damp(entry.veh.group.position.y, entry.targetPos.y, 8, delta);
          entry.veh.group.position.z = THREE.MathUtils.damp(entry.veh.group.position.z, entry.targetPos.z, 8, delta);
          entry.veh.group.rotation.y = entry.targetYaw;
          if (entry.rig.group.parent !== entry.veh.leanGroup) {
            entry.veh.leanGroup.add(entry.rig.group);
          }
          entry.rig.group.visible = true;
          entry.rig.group.position.copy(entry.veh.seatPos);
          entry.rig.group.rotation.set(0, 0, 0);
          animateCharacterRig(
            entry.rig,
            0,
            elapsed,
            delta,
            entry.veh.isMotorcycle ? 'drive_moto' : 'drive_car',
            0,
          );
        } else {
          if (entry.rig.group.parent !== remoteGroup) {
            remoteGroup.add(entry.rig.group);
          }
          entry.rig.group.visible = true;
          entry.rig.group.position.x = THREE.MathUtils.damp(entry.rig.group.position.x, entry.targetPos.x, 8, delta);
          entry.rig.group.position.z = THREE.MathUtils.damp(entry.rig.group.position.z, entry.targetPos.z, 8, delta);
          entry.rig.group.rotation.y = entry.targetYaw;
          const remoteMoving =
            Math.hypot(entry.targetPos.x - entry.rig.group.position.x, entry.targetPos.z - entry.rig.group.position.z) > 0.08;
          animateCharacterRig(entry.rig, remoteMoving ? 1 : 0, elapsed, delta);
        }
      }

      for (const [rid, entry] of remoteRigs.entries()) {
        if (!activeIds.has(rid)) {
          remoteGroup.remove(entry.rig.group);
          if (entry.veh) remoteGroup.remove(entry.veh.group);
          remoteRigs.delete(rid);
        }
      }

      if (curQuality === 'ultra' && !isSoftwareGl && !insideAny) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      callbacksRef.current.onRegisterCapturePhoto?.(null);
      audioEngine.setPartyMode(false);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      composer.dispose();
      envTex.dispose();
      awningTex.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      showerGeo.dispose();
      showerMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />;
}
