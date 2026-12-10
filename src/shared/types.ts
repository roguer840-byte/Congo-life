export type CityId =
  | 'kinshasa'
  | 'lubumbashi'
  | 'goma'
  | 'mbuji_mayi'
  | 'kisangani'
  | 'matadi';

export type WeatherType = 'sunny' | 'cloudy' | 'rain';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type LanguageCode = string; // 'en' | 'fr' | 'ln' | 'sw' | 'lua' | 'kg' | 'pt' | 'es' | 'ar' | 'zh' | 'de' | 'it' | 'hi' | custom

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  rtl?: boolean;
  flag: string;
}

export interface CharacterCustomization {
  name: string;
  gender: 'masculine' | 'feminine' | 'neutral';
  skinTone: string;
  hairStyle: 'short_fade' | 'braids' | 'afro' | 'locs' | 'waves' | 'bun';
  hairColor: string;
  faceStyle: 'classic' | 'warm' | 'sharp' | 'bearded';
  outfit: string;
  shoes: string;
  accessory: string;
}

export interface ActiveShiftState {
  jobId: string;
  startedAt: number;
  endsAt: number;
  grossPayCDF: number;
  taxCDF: number;
  netPayCDF: number;
  shiftDateKey?: string;
  tasksCompleted?: number;
  totalTasks?: number;
  breakTaken?: boolean;
  currentTaskIndex?: number;
  workplaceId?: string;
  workplaceBuilding?: BuildingType;
  scheduledStartHour?: number;
  scheduledEndHour?: number;
}

export interface SalaryHistoryEntry {
  id: string;
  jobId: string;
  grossPayCDF: number;
  taxCDF: number;
  netPayCDF: number;
  tasksCompleted: number;
  paidAt: number;
}

export interface PlayerJobState {
  jobId: string;
  xp: number;
  level: number; // 1 = Apprentice, 2 = Experienced, 3 = Senior, 4 = Master
  shiftsCompleted: number;
  lastWorkedAt: number;
  lastShiftDate?: string;
  activeShift?: ActiveShiftState | null;
}

export interface OwnedBusiness {
  id: string;
  typeId: string;
  name: string;
  cityId: CityId;
  level: number;
  employees: number;
  stock: number; // 0..100
  customerSatisfaction: number; // 0..100
  totalRevenue: number;
  totalExpenses: number;
  pendingProfit: number;
  branches: CityId[];
  isCoop: boolean;
  partners: { playerId: string; playerName: string; sharePct: number }[];
  lastCollectedAt: number;
  createdAt: number;
}

export interface OwnedVehicle {
  id: string;
  modelId: string;
  customName: string;
  color: string;
  fuel: number; // 0..100
  condition: number; // 0..100
  cityId: CityId;
  x: number;
  z: number;
  purchasedAt: number;
}

export type WallMaterialId = 'concrete' | 'bricks' | 'stucco' | 'wood_panel' | 'marble';
export type FloorMaterialId =
  | 'tiles'
  | 'wooden_floors'
  | 'marble_tiles'
  | 'terracotta_tiles'
  | 'polished_concrete';
export type RoofStyleId = 'modern_flat' | 'hip_tile' | 'gable_metal' | 'villa_terrace';
export type BuildingMaterialId =
  | 'concrete'
  | 'bricks'
  | 'tiles'
  | 'wooden_floors'
  | 'roofing_materials'
  | 'glass_windows'
  | 'doors'
  | 'paint'
  | 'decorative_materials';

export type DesignCameraView = 'isometric' | 'top_down' | 'interior' | 'exterior';
export type DesignToolId =
  | 'select'
  | 'move'
  | 'rotate'
  | 'delete'
  | 'room'
  | 'wall'
  | 'floor'
  | 'roof'
  | 'door'
  | 'window'
  | 'stairs'
  | 'extension'
  | 'furniture'
  | 'garden'
  | 'paint';

export type GardenElementType =
  | 'fence'
  | 'gate'
  | 'palm_tree'
  | 'flower_bed'
  | 'pathway'
  | 'fountain'
  | 'outdoor_lamp'
  | 'lawn_patch';

export interface CustomRoom {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  wallMaterial: WallMaterialId;
  wallColor: string;
  floorMaterial: FloorMaterialId;
  floorColor: string;
}

export interface CustomWall {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height: number;
  material: WallMaterialId;
  color: string;
}

export interface CustomOpening {
  id: string;
  type: 'door' | 'window' | 'stairs';
  x: number;
  z: number;
  rotY: number;
  style: string;
  color: string;
  isOpen?: boolean;
}

export interface CustomExtension {
  id: string;
  type: 'porch' | 'balcony' | 'garage' | 'upper_floor' | 'patio';
  x: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
  color: string;
}

export interface CustomGardenItem {
  id: string;
  type: GardenElementType;
  x: number;
  z: number;
  rotY: number;
  color: string;
  isOpen?: boolean;
}

export interface PlacedFurnitureItem {
  id: string;
  itemId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  color: string;
  style: string;
  isOn?: boolean;
}

export interface CustomHouseDesign {
  propertyId: string;
  updatedAt: number;
  exteriorWallMaterial: WallMaterialId;
  exteriorWallColor: string;
  floorMaterial: FloorMaterialId;
  floorColor: string;
  roofStyle: RoofStyleId;
  roofColor: string;
  porchColor: string;
  rooms: CustomRoom[];
  walls: CustomWall[];
  openings: CustomOpening[];
  extensions: CustomExtension[];
  garden: CustomGardenItem[];
  furniture: PlacedFurnitureItem[];
}

export interface BuildingMaterialDef {
  id: BuildingMaterialId;
  emoji: string;
  titleKey: string;
  descKey: string;
  priceCDF: number;
  unitPack: number;
  colorSwatches: string[];
}

export interface PropertyLease {
  propertyId: string;
  tenantName: string;
  rentPerCycleCDF: number;
  leasedAt: number;
  lastCollectedAt: number;
}

export interface CharterStats {
  completedFlights: number;
  totalCharterEarnedCDF: number;
  lastCharterAt: number;
}

export interface SportsStats {
  goalsScored: number;
  matchesWon: number;
  gymWorkouts: number;
  totalPrizeCDF: number;
  staminaBonus: number;
  lastWorkoutAt: number;
}

export type FootballLeagueId = 'linafoot' | 'caf_cl' | 'coupe_congo';
export type FootballPickType = 'home' | 'draw' | 'away' | 'over25';

export interface FootballClub {
  id: string;
  name: string;
  shortName: string;
  city: string;
  venue: string;
  league: FootballLeagueId;
  primaryColor: string;
  secondaryColor: string;
  emblem:
    | 'star'
    | 'crow'
    | 'shield'
    | 'stripes'
    | 'diamond'
    | 'wings'
    | 'chevron'
    | 'cross'
    | 'leopard'
    | 'crown'
    | 'sun';
  attack: number;
  defense: number;
}

export interface FootballFixture {
  id: string;
  matchday: number;
  league: FootballLeagueId;
  leagueLabel: string;
  homeClubId: string;
  awayClubId: string;
  venue: string;
  kickoffAt: number;
  status: 'scheduled' | 'finished';
  odds: {
    home: number;
    draw: number;
    away: number;
    over25: number;
  };
  result?: {
    homeGoals: number;
    awayGoals: number;
    winner: 'home' | 'draw' | 'away';
    totalGoals: number;
    scorers: string[];
    settledAt: number;
  };
}

export interface FootballStandingEntry {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface FootballLeagueState {
  matchday: number;
  fixtures: FootballFixture[];
  standings: Record<string, FootballStandingEntry>;
  lastSimulatedAt: number;
}

export interface FootballPredictionEntry {
  id: string;
  fixtureId: string;
  matchday: number;
  leagueLabel: string;
  homeClubId: string;
  awayClubId: string;
  homeName: string;
  awayName: string;
  pick: FootballPickType;
  pickLabel: string;
  odds: number;
  stakeCDF: number;
  potentialPayoutCDF: number;
  status: 'pending' | 'won' | 'lost';
  payoutCDF: number;
  homeGoals?: number;
  awayGoals?: number;
  placedAt: number;
  settledAt?: number;
}

export interface FootballStats {
  totalPredictions: number;
  wins: number;
  losses: number;
  totalStakedCDF: number;
  totalWonCDF: number;
  currentStreak: number;
}

export interface TradeItemBundle {
  cdf: number;
  items: InventoryItem[];
  vehicleIds: string[];
}

export interface TradeOffer {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  offer: TradeItemBundle;
  request: { cdf: number };
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: number;
}

export interface HousePartyInvite {
  id: string;
  hostId: string;
  hostName: string;
  hostCityId: CityId;
  propertyId: string;
  propertyTitleKey: string;
  createdAt: number;
  expiresAt: number;
}

export type WorldEventType =
  | 'rumba_concert'
  | 'street_parade'
  | 'flash_market'
  | 'police_patrol';

export interface WorldEventState {
  id: string;
  type: WorldEventType;
  cityId: CityId;
  x: number;
  z: number;
  startedAt: number;
  endsAt: number;
  marketDiscountPct?: number;
}

export interface SkyCharterContract {
  id: string;
  emoji: string;
  titleKey: string;
  fromCityId: CityId;
  toCityId: CityId;
  payoutCDF: number;
  energyCost: number;
  repGain: number;
  flightTimeLabel: string;
}

export interface HousingState {
  rentedPropertyId: string | null;
  ownedPropertyIds: string[];
  activePropertyId: string | null;
  furnitureIds: string[];
  ownedFurnitureCounts?: Record<string, number>;
  materialsInventory?: Record<string, number>;
  customDesigns?: Record<string, CustomHouseDesign>;
  savedDesignSlots?: Record<string, CustomHouseDesign>;
  rentedOutProperties?: Record<string, PropertyLease>;
  houseUpgrades: Record<string, number>;
  interiorTheme: 'warm_terracotta' | 'modern_kinshasa' | 'royal_emerald';
  electricityBillDue: number;
  waterBillDue: number;
  rentDueAt: number;
}

export interface InventoryItem {
  itemId: string;
  quantity: number;
}

export interface PlayerNotification {
  id: string;
  emoji: string;
  titleKey: string;
  bodyKey: string;
  vars?: Record<string, string | number>;
  createdAt: number;
  read: boolean;
}

export type PhoneWallpaperId =
  | 'congo_emerald'
  | 'kinshasa_gold'
  | 'fleuve_night'
  | 'lava_kivu';

export interface WalletTransaction {
  id: string;
  kind:
    | 'bank'
    | 'transfer_out'
    | 'transfer_in'
    | 'bill'
    | 'food'
    | 'market'
    | 'fashion'
    | 'property'
    | 'vehicle'
    | 'taxi'
    | 'emergency'
    | 'football'
    | 'arcade'
    | 'salary';
  label: string;
  amountCDF: number;
  direction: 'in' | 'out';
  counterparty?: string;
  createdAt: number;
}

export interface PhonePhoto {
  id: string;
  dataUrl: string;
  caption: string;
  cityId: CityId;
  createdAt: number;
}

export interface FoodDeliveryOrder {
  id: string;
  restaurantName: string;
  itemId: string;
  itemTitleKey: string;
  emoji: string;
  totalCDF: number;
  energyGain: number;
  hungerGain: number;
  status: 'delivering' | 'delivered' | 'claimed';
  etaAt: number;
  orderedAt: number;
}

export interface CalendarAppointment {
  id: string;
  title: string;
  dateLabel: string;
  timeLabel: string;
  category: 'work' | 'social' | 'personal';
  createdAt: number;
}

export interface NpcMessageEntry {
  id: string;
  npcId: string;
  from: 'npc' | 'player';
  text: string;
  createdAt: number;
}

export interface EmergencyReport {
  id: string;
  service: 'police' | 'ambulance' | 'roadside';
  note: string;
  cityId: CityId;
  feeCDF: number;
  outcome: string;
  createdAt: number;
}

export type ArcadeGameType = 'whot' | 'ludo' | 'dice' | 'penalty';

export interface ArcadeMatchRecord {
  id: string;
  gameType: ArcadeGameType;
  stakeCDF: number;
  payoutCDF: number;
  result: 'win' | 'loss' | 'forfeit';
  summary: string;
  createdAt: number;
}

export interface ArcadeStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  totalWageredCDF: number;
  totalWonCDF: number;
}

export interface PlayerProfile {
  id: string;
  username: string;
  email: string;
  role: 'player' | 'admin';
  banned?: boolean;
  balanceCDF: number;
  bankSavingsCDF: number;
  energy: number; // 0..100
  hunger: number; // 0..100
  reputation: number;
  totalEarnedCDF: number;
  cityId: CityId;
  position: { x: number; y: number; z: number; yaw: number };
  language: LanguageCode;
  character: CharacterCustomization;
  job: PlayerJobState | null;
  lastShiftDate?: string;
  jobHistory: Record<string, { xp: number; level: number; shifts: number }>;
  salaryHistory?: SalaryHistoryEntry[];
  businesses: OwnedBusiness[];
  housing: HousingState;
  vehicles: OwnedVehicle[];
  activeVehicleId: string | null;
  inventory: InventoryItem[];
  friends: string[]; // player IDs
  friendRequestsIn: string[];
  friendRequestsOut: string[];
  followingIds?: string[];
  savedGistIds?: string[];
  gistBio?: string;
  completedMissionIds: string[];
  visitedCities: CityId[];
  createdAt: number;
  lastActiveAt: number;
  charterStats?: CharterStats;
  sportsStats?: SportsStats;
  footballPredictions?: FootballPredictionEntry[];
  footballStats?: FootballStats;
  arcadeHistory?: ArcadeMatchRecord[];
  arcadeStats?: ArcadeStats;
  walletTransactions?: WalletTransaction[];
  phonePhotos?: PhonePhoto[];
  foodOrders?: FoodDeliveryOrder[];
  calendarAppointments?: CalendarAppointment[];
  npcMessages?: NpcMessageEntry[];
  emergencyReports?: EmergencyReport[];
  phoneWallpaper?: PhoneWallpaperId;
  firebaseUid?: string;
  saveSchemaVersion?: number;
  lastMigratedVersion?: string;
  lastCloudSyncAt?: number;
}

export interface PublicPlayerSummary {
  id: string;
  username: string;
  characterName: string;
  cityId: CityId;
  online: boolean;
  reputation: number;
  netWorthCDF: number;
  totalEarnedCDF: number;
  shiftsCompleted: number;
  jobId: string | null;
  businessCount: number;
  vehicleCount: number;
  propertyCount: number;
  followersCount?: number;
  gistBio?: string;
  character: CharacterCustomization;
  activeVehicleModelId: string | null;
  position: { x: number; y: number; z: number; yaw: number };
}

export type RankingCategory = 'wealth' | 'earnings' | 'reputation' | 'shifts' | 'empire';

export interface ChatMessage {
  id: string;
  channel: 'global' | 'private';
  fromId: string;
  fromName: string;
  toId?: string;
  cityId: CityId;
  text: string;
  createdAt: number;
}

export type GistCategory =
  | 'all'
  | 'street'
  | 'music'
  | 'sports'
  | 'hustle'
  | 'love'
  | 'city_watch';

export type GistReactionKey = 'fire' | 'laugh' | 'love' | 'shock';

export interface GistPollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface GistPoll {
  question: string;
  options: GistPollOption[];
}

export interface GistReply {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorCharacter?: CharacterCustomization;
  cityId: CityId;
  text: string;
  likedBy: string[];
  createdAt: number;
}

export interface GistPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorCharacter?: CharacterCustomization;
  authorVerified?: boolean;
  cityId: CityId;
  category: Exclude<GistCategory, 'all'>;
  vibe?: string;
  text: string;
  hashtags: string[];
  imageDataUrl?: string;
  poll?: GistPoll;
  repostOf?: {
    id: string;
    authorName: string;
    authorUsername: string;
    text: string;
    cityId: CityId;
  };
  reactions: Record<GistReactionKey, string[]>;
  repostedBy: string[];
  replies: GistReply[];
  createdAt: number;
}

export interface WorldEnvironmentState {
  timeOfDay: number; // 0..24
  timeMode?: 'realtime' | 'manual';
  weather: WeatherType;
  taxRate: number; // 0.05 default
  salaryMultiplier: number; // 1.0 default
  priceMultiplier: number; // 1.0 default
  announcement: string;
  activeEvent?: WorldEventState | null;
  gameVersion?: string;
  updateSummary?: string;
}

export interface CityDefinition {
  id: CityId;
  emoji: string;
  nameKey: string;
  taglineKey: string;
  palette: {
    ground: string;
    road: string;
    accent: string;
    buildingPrimary: string;
    buildingSecondary: string;
    foliage: string;
    water: string;
  };
  travelCostCDF: number;
  landmarks: {
    id: string;
    emoji: string;
    labelKey: string;
    type: BuildingType;
    propertyId?: string;
    zone: 'residential' | 'market' | 'business' | 'park';
    x: number;
    z: number;
  }[];
}

export type BuildingType =
  | 'market'
  | 'shop'
  | 'restaurant'
  | 'supermarket'
  | 'clothing_store'
  | 'furniture_shop'
  | 'electronics_shop'
  | 'school'
  | 'hospital'
  | 'university'
  | 'police'
  | 'bank'
  | 'hotel'
  | 'bus_station'
  | 'airport'
  | 'shopping_center'
  | 'church'
  | 'office'
  | 'housing'
  | 'residential_house'
  | 'park'
  | 'dealership'
  | 'gas_station'
  | 'mechanic_garage'
  | 'mine_hub'
  | 'nightclub'
  | 'party_venue'
  | 'stadium'
  | 'marina';

export type VenueSceneKind = 'shop' | 'workplace' | 'party';

export interface ActiveVenueState {
  kind: VenueSceneKind;
  landmarkId: string;
  buildingType: BuildingType;
  subType: string;
  titleKey: string;
  housePartyPropId?: string;
  hostPlayerId?: string;
  hostPlayerName?: string;
  customDesignOverride?: CustomHouseDesign;
}

export interface JobDefinition {
  id: string;
  emoji: string;
  titleKey: string;
  descKey: string;
  locationBuilding: BuildingType;
  baseSalaryCDF: number;
  energyCost: number;
  minLevel: number;
  requiresVehicleCategory?: 'taxi' | 'bus' | 'delivery';
  workingHours: { start: number; end: number }; // 0..24
  workDays: number[]; // 0 = Sunday .. 6 = Saturday
  taskType: 'drive_route' | 'service_shift' | 'craft_repair' | 'resource_shift';
}

export interface BusinessDefinition {
  id: string;
  emoji: string;
  titleKey: string;
  descKey: string;
  purchasePriceCDF: number;
  baseIncomePerCycleCDF: number;
  baseExpensePerCycleCDF: number;
  maxEmployees: number;
  employeeWageCDF: number;
  restockCostCDF: number;
}

export interface PropertyDefinition {
  id: string;
  tier: 'small_room' | 'apartment' | 'family_house' | 'luxury_house' | 'mansion';
  emoji: string;
  titleKey: string;
  descKey: string;
  rentPerCycleCDF: number;
  buyPriceCDF: number;
  electricityBaseCDF: number;
  waterBaseCDF: number;
  energyRestoreBonus: number;
}

export interface VehicleDefinition {
  id: string;
  category:
    | 'motorcycle'
    | 'taxi'
    | 'car'
    | 'suv'
    | 'pickup'
    | 'van'
    | 'bus'
    | 'truck'
    | 'limo'
    | 'sports'
    | 'supercar'
    | 'luxury'
    | 'hypercar'
    | 'jet'
    | 'boat';
  emoji: string;
  titleKey: string;
  priceCDF: number;
  maxSpeed: number;
  accel: number;
  handling: number;
  fuelBurnRate: number;
  colorOptions: string[];
}

export interface ShopItemDefinition {
  id: string;
  category: 'food' | 'drink' | 'fashion' | 'vehicle_supply' | 'furniture' | 'electronics';
  emoji: string;
  titleKey: string;
  priceCDF: number;
  energyGain?: number;
  hungerGain?: number;
  outfitKey?: string;
  shoeKey?: string;
  accessoryKey?: string;
  storeTypes?: BuildingType[];
}

export interface MissionDefinition {
  id: string;
  emoji: string;
  titleKey: string;
  descKey: string;
  rewardCDF: number;
  rewardRep: number;
}

export type RideTierId = 'moto_wewa' | 'taxi_kinshasa' | 'sedan_gombe';
export type RideLookMode = 'surround' | 'passenger' | 'overhead';
export type RideTrafficState = 'moving' | 'slow_traffic' | 'stuck_traffic';

export interface RideTierDefinition {
  id: RideTierId;
  modelId: string;
  emoji: string;
  titleKey: string;
  descKey: string;
  baseFareCDF: number;
  per10mCDF: number;
  cruiseSpeed: number;
  color: string;
}

export interface ActiveRideRequest {
  id: string;
  cityId: CityId;
  tierId: RideTierId;
  modelId: string;
  color: string;
  destId: string;
  destEmoji: string;
  destLabelKey: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  fareCDF: number;
  startedAt: number;
}

