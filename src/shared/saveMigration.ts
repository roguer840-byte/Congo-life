import {
  CITIES,
  STARTER_FURNITURE_IDS,
  STARTER_PROPERTY_ID,
  STARTING_BALANCE_CDF,
  createDefaultHouseDesign,
} from './gameData';
import type {
  CharacterCustomization,
  CityId,
  HousingState,
  PlayerProfile,
} from './types';

export const CURRENT_SAVE_SCHEMA_VERSION = 7;

function safeNumber(val: unknown, fallback: number, min = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(min, val);
  }
  return fallback;
}

function safeString(val: unknown, fallback: string): string {
  return typeof val === 'string' ? val : fallback;
}

function defaultCharacter(nameFallback: string, raw?: Partial<CharacterCustomization>): CharacterCustomization {
  return {
    name: safeString(raw?.name, nameFallback).trim().slice(0, 32) || nameFallback,
    gender:
      raw?.gender === 'masculine' || raw?.gender === 'feminine' || raw?.gender === 'neutral'
        ? raw.gender
        : 'masculine',
    skinTone: typeof raw?.skinTone === 'string' && raw.skinTone ? raw.skinTone : '#7c4b32',
    hairStyle:
      raw?.hairStyle &&
      ['short_fade', 'braids', 'afro', 'locs', 'waves', 'bun'].includes(raw.hairStyle)
        ? raw.hairStyle
        : 'short_fade',
    hairColor: typeof raw?.hairColor === 'string' && raw.hairColor ? raw.hairColor : '#18181b',
    faceStyle:
      raw?.faceStyle && ['classic', 'warm', 'sharp', 'bearded'].includes(raw.faceStyle)
        ? raw.faceStyle
        : 'classic',
    outfit: typeof raw?.outfit === 'string' && raw.outfit ? raw.outfit : 'basic_tee',
    shoes: typeof raw?.shoes === 'string' && raw.shoes ? raw.shoes : 'basic_sandals',
    accessory: typeof raw?.accessory === 'string' && raw.accessory ? raw.accessory : 'none',
  };
}

function migrateHousing(rawHousing?: Partial<HousingState>): HousingState {
  if (!rawHousing || typeof rawHousing !== 'object') {
    const base: HousingState = {
      rentedPropertyId: null,
      ownedPropertyIds: [STARTER_PROPERTY_ID],
      activePropertyId: STARTER_PROPERTY_ID,
      furnitureIds: [...STARTER_FURNITURE_IDS],
      ownedFurnitureCounts: Object.fromEntries(STARTER_FURNITURE_IDS.map((fid) => [fid, 1])),
      materialsInventory: {},
      customDesigns: {},
      savedDesignSlots: {},
      rentedOutProperties: {},
      houseUpgrades: {},
      interiorTheme: 'warm_terracotta',
      electricityBillDue: 0,
      waterBillDue: 0,
      rentDueAt: 0,
    };
    base.customDesigns![STARTER_PROPERTY_ID] = createDefaultHouseDesign(STARTER_PROPERTY_ID, base);
    return base;
  }

  const ownedPropertyIds = Array.isArray(rawHousing.ownedPropertyIds)
    ? [...rawHousing.ownedPropertyIds]
    : [];
  const rentedPropertyId =
    typeof rawHousing.rentedPropertyId === 'string' && rawHousing.rentedPropertyId
      ? rawHousing.rentedPropertyId
      : null;

  let activePropertyId =
    typeof rawHousing.activePropertyId === 'string' && rawHousing.activePropertyId
      ? rawHousing.activePropertyId
      : null;

  if (!activePropertyId && ownedPropertyIds.length === 0 && !rentedPropertyId) {
    ownedPropertyIds.push(STARTER_PROPERTY_ID);
    activePropertyId = STARTER_PROPERTY_ID;
  } else if (!activePropertyId) {
    activePropertyId = ownedPropertyIds[0] || rentedPropertyId || STARTER_PROPERTY_ID;
  }

  const furnitureIds = Array.isArray(rawHousing.furnitureIds)
    ? [...rawHousing.furnitureIds]
    : ownedPropertyIds.includes(STARTER_PROPERTY_ID)
      ? [...STARTER_FURNITURE_IDS]
      : [];

  const ownedFurnitureCounts: Record<string, number> = {
    ...(rawHousing.ownedFurnitureCounts && typeof rawHousing.ownedFurnitureCounts === 'object'
      ? rawHousing.ownedFurnitureCounts
      : {}),
  };
  for (const fid of furnitureIds) {
    if (!ownedFurnitureCounts[fid] || ownedFurnitureCounts[fid] < 1) {
      ownedFurnitureCounts[fid] = 1;
    }
  }

  const customDesigns =
    rawHousing.customDesigns && typeof rawHousing.customDesigns === 'object'
      ? { ...rawHousing.customDesigns }
      : {};
  const savedDesignSlots =
    rawHousing.savedDesignSlots && typeof rawHousing.savedDesignSlots === 'object'
      ? { ...rawHousing.savedDesignSlots }
      : {};

  const interiorTheme =
    rawHousing.interiorTheme === 'modern_kinshasa' ||
    rawHousing.interiorTheme === 'royal_emerald' ||
    rawHousing.interiorTheme === 'warm_terracotta'
      ? rawHousing.interiorTheme
      : 'warm_terracotta';

  const next: HousingState = {
    rentedPropertyId,
    ownedPropertyIds,
    activePropertyId,
    furnitureIds,
    ownedFurnitureCounts,
    materialsInventory:
      rawHousing.materialsInventory && typeof rawHousing.materialsInventory === 'object'
        ? { ...rawHousing.materialsInventory }
        : {},
    customDesigns,
    savedDesignSlots,
    rentedOutProperties:
      rawHousing.rentedOutProperties && typeof rawHousing.rentedOutProperties === 'object'
        ? { ...rawHousing.rentedOutProperties }
        : {},
    houseUpgrades:
      rawHousing.houseUpgrades && typeof rawHousing.houseUpgrades === 'object'
        ? { ...rawHousing.houseUpgrades }
        : {},
    interiorTheme,
    electricityBillDue: safeNumber(rawHousing.electricityBillDue, 0),
    waterBillDue: safeNumber(rawHousing.waterBillDue, 0),
    rentDueAt: safeNumber(rawHousing.rentDueAt, 0),
  };

  if (activePropertyId && !next.customDesigns![activePropertyId]) {
    next.customDesigns![activePropertyId] = createDefaultHouseDesign(activePropertyId, next);
  }

  return next;
}

/**
 * Forward-compatible, non-destructive migration for any saved PlayerProfile.
 * Preserves all balances, owned houses, house designs, furniture, vehicles,
 * businesses, jobs, salary history, inventory, friends, missions, settings,
 * football prediction history, and language while safely filling defaults for newly introduced fields.
 */
export function migratePlayerProfile(
  raw: Partial<PlayerProfile>,
  targetGameVersion: string,
): { player: PlayerProfile; migrated: boolean; fromSchema: number } {
  const fromSchema =
    typeof raw.saveSchemaVersion === 'number' && Number.isFinite(raw.saveSchemaVersion)
      ? raw.saveSchemaVersion
      : 1;
  const needsMigration =
    fromSchema < CURRENT_SAVE_SCHEMA_VERSION ||
    raw.lastMigratedVersion !== targetGameVersion ||
    !raw.housing ||
    !Array.isArray(raw.salaryHistory) ||
    !Array.isArray(raw.followingIds) ||
    !Array.isArray(raw.savedGistIds) ||
    !Array.isArray(raw.footballPredictions) ||
    !raw.footballStats ||
    !raw.charterStats ||
    !raw.sportsStats ||
    !Array.isArray(raw.walletTransactions) ||
    !Array.isArray(raw.phonePhotos) ||
    !Array.isArray(raw.foodOrders) ||
    !Array.isArray(raw.calendarAppointments) ||
    !Array.isArray(raw.arcadeHistory) ||
    !raw.arcadeStats;

  const username = safeString(raw.username, 'Citizen').trim() || 'Citizen';
  const email = safeString(raw.email, '').trim().toLowerCase();
  const cityId: CityId = CITIES.some((c) => c.id === raw.cityId)
    ? (raw.cityId as CityId)
    : 'kinshasa';
  const now = Date.now();

  const rawPos = raw.position;
  const position = {
    x: rawPos && typeof rawPos.x === 'number' && Number.isFinite(rawPos.x) ? rawPos.x : 0,
    y: rawPos && typeof rawPos.y === 'number' && Number.isFinite(rawPos.y) ? rawPos.y : 0,
    z: rawPos && typeof rawPos.z === 'number' && Number.isFinite(rawPos.z) ? rawPos.z : 18,
    yaw:
      rawPos && typeof rawPos.yaw === 'number' && Number.isFinite(rawPos.yaw)
        ? rawPos.yaw
        : Math.PI,
  };

  const housing = migrateHousing(raw.housing);

  const visitedCities =
    Array.isArray(raw.visitedCities) && raw.visitedCities.length > 0
      ? (raw.visitedCities.filter((c) => CITIES.some((x) => x.id === c)) as CityId[])
      : [cityId];
  if (!visitedCities.includes(cityId)) {
    visitedCities.push(cityId);
  }

  const migratedJob = raw.job
    ? {
        ...raw.job,
        xp: safeNumber(raw.job.xp, 0),
        level: safeNumber(raw.job.level, 1, 1),
        shiftsCompleted: safeNumber(raw.job.shiftsCompleted, 0),
        lastWorkedAt: safeNumber(raw.job.lastWorkedAt, 0),
        lastShiftDate:
          typeof raw.job.lastShiftDate === 'string'
            ? raw.job.lastShiftDate
            : typeof raw.lastShiftDate === 'string'
              ? raw.lastShiftDate
              : '',
        activeShift: raw.job.activeShift ?? null,
      }
    : null;

  const player: PlayerProfile = {
    id: safeString(raw.id, `plr_${now.toString(36)}`),
    username,
    email,
    role: raw.role === 'admin' ? 'admin' : 'player',
    ...(raw.banned ? { banned: true } : {}),
    balanceCDF: safeNumber(raw.balanceCDF, STARTING_BALANCE_CDF),
    bankSavingsCDF: safeNumber(raw.bankSavingsCDF, 0),
    energy: Math.min(100, safeNumber(raw.energy, 100)),
    hunger: Math.min(100, safeNumber(raw.hunger, 90)),
    reputation: safeNumber(raw.reputation, 10),
    totalEarnedCDF: safeNumber(raw.totalEarnedCDF, 0),
    cityId,
    position,
    language: typeof raw.language === 'string' && raw.language ? raw.language : 'en',
    character: defaultCharacter(username, raw.character),
    job: migratedJob,
    lastShiftDate:
      typeof raw.lastShiftDate === 'string'
        ? raw.lastShiftDate
        : migratedJob?.lastShiftDate || '',
    jobHistory:
      raw.jobHistory && typeof raw.jobHistory === 'object' ? { ...raw.jobHistory } : {},
    salaryHistory: Array.isArray(raw.salaryHistory) ? [...raw.salaryHistory] : [],
    businesses: Array.isArray(raw.businesses) ? [...raw.businesses] : [],
    housing,
    vehicles: Array.isArray(raw.vehicles) ? [...raw.vehicles] : [],
    activeVehicleId:
      typeof raw.activeVehicleId === 'string' && raw.activeVehicleId ? raw.activeVehicleId : null,
    inventory: Array.isArray(raw.inventory) ? [...raw.inventory] : [],
    friends: Array.isArray(raw.friends) ? [...raw.friends] : [],
    friendRequestsIn: Array.isArray(raw.friendRequestsIn) ? [...raw.friendRequestsIn] : [],
    friendRequestsOut: Array.isArray(raw.friendRequestsOut) ? [...raw.friendRequestsOut] : [],
    followingIds: Array.isArray(raw.followingIds) ? [...raw.followingIds] : [],
    savedGistIds: Array.isArray(raw.savedGistIds) ? [...raw.savedGistIds] : [],
    gistBio: typeof raw.gistBio === 'string' ? raw.gistBio : '',
    completedMissionIds: Array.isArray(raw.completedMissionIds)
      ? [...raw.completedMissionIds]
      : [],
    visitedCities,
    createdAt: safeNumber(raw.createdAt, now),
    lastActiveAt: safeNumber(raw.lastActiveAt, now),
    charterStats: {
      completedFlights: safeNumber(raw.charterStats?.completedFlights, 0),
      totalCharterEarnedCDF: safeNumber(raw.charterStats?.totalCharterEarnedCDF, 0),
      lastCharterAt: safeNumber(raw.charterStats?.lastCharterAt, 0),
    },
    sportsStats: {
      goalsScored: safeNumber(raw.sportsStats?.goalsScored, 0),
      matchesWon: safeNumber(raw.sportsStats?.matchesWon, 0),
      gymWorkouts: safeNumber(raw.sportsStats?.gymWorkouts, 0),
      totalPrizeCDF: safeNumber(raw.sportsStats?.totalPrizeCDF, 0),
      staminaBonus: Math.min(25, safeNumber(raw.sportsStats?.staminaBonus, 0)),
      lastWorkoutAt: safeNumber(raw.sportsStats?.lastWorkoutAt, 0),
    },
    footballPredictions: Array.isArray(raw.footballPredictions)
      ? raw.footballPredictions.slice(0, 60)
      : [],
    footballStats: {
      totalPredictions: safeNumber(raw.footballStats?.totalPredictions, 0),
      wins: safeNumber(raw.footballStats?.wins, 0),
      losses: safeNumber(raw.footballStats?.losses, 0),
      totalStakedCDF: safeNumber(raw.footballStats?.totalStakedCDF, 0),
      totalWonCDF: safeNumber(raw.footballStats?.totalWonCDF, 0),
      currentStreak: safeNumber(raw.footballStats?.currentStreak, 0),
    },
    arcadeHistory: Array.isArray(raw.arcadeHistory) ? raw.arcadeHistory.slice(0, 30) : [],
    arcadeStats: {
      matchesPlayed: safeNumber(raw.arcadeStats?.matchesPlayed, 0),
      wins: safeNumber(raw.arcadeStats?.wins, 0),
      losses: safeNumber(raw.arcadeStats?.losses, 0),
      totalWageredCDF: safeNumber(raw.arcadeStats?.totalWageredCDF, 0),
      totalWonCDF: safeNumber(raw.arcadeStats?.totalWonCDF, 0),
    },
    walletTransactions: Array.isArray(raw.walletTransactions)
      ? raw.walletTransactions.slice(0, 50)
      : [],
    phonePhotos: Array.isArray(raw.phonePhotos) ? raw.phonePhotos.slice(0, 18) : [],
    foodOrders: Array.isArray(raw.foodOrders) ? raw.foodOrders.slice(0, 15) : [],
    calendarAppointments: Array.isArray(raw.calendarAppointments)
      ? raw.calendarAppointments.slice(0, 25)
      : [],
    npcMessages: Array.isArray(raw.npcMessages) ? raw.npcMessages.slice(0, 40) : [],
    emergencyReports: Array.isArray(raw.emergencyReports)
      ? raw.emergencyReports.slice(0, 12)
      : [],
    phoneWallpaper:
      raw.phoneWallpaper === 'kinshasa_gold' ||
      raw.phoneWallpaper === 'fleuve_night' ||
      raw.phoneWallpaper === 'lava_kivu' ||
      raw.phoneWallpaper === 'congo_emerald'
        ? raw.phoneWallpaper
        : 'congo_emerald',
    ...(typeof raw.firebaseUid === 'string' && raw.firebaseUid
      ? { firebaseUid: raw.firebaseUid }
      : {}),
    saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    lastMigratedVersion: targetGameVersion,
    ...(typeof raw.lastCloudSyncAt === 'number' && Number.isFinite(raw.lastCloudSyncAt)
      ? { lastCloudSyncAt: raw.lastCloudSyncAt }
      : {}),
  };

  return { player, migrated: needsMigration, fromSchema };
}

/**
 * Recursively strips `undefined` properties so Firestore writes never fail on
 * optional nested fields (e.g. optional poll/vibe/lastCloudSyncAt).
 */
export function sanitizeForFirestore<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out as T;
  }
  return input;
}
