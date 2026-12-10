import type {
  BuildingMaterialDef,
  BuildingMaterialId,
  BuildingType,
  BusinessDefinition,
  CityDefinition,
  CustomHouseDesign,
  FloorMaterialId,
  GardenElementType,
  HousingState,
  JobDefinition,
  LanguageMeta,
  MissionDefinition,
  PlacedFurnitureItem,
  PropertyDefinition,
  RideTierDefinition,
  RideTierId,
  RoofStyleId,
  ShopItemDefinition,
  SkyCharterContract,
  VehicleDefinition,
  WallMaterialId,
} from './types';

export const STARTING_BALANCE_CDF = 200_000;
export const SHIFT_DURATION_MS = 90 * 1000; // 90 seconds playable daily work shift

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'ln', name: 'Lingala', nativeName: 'Lingála', flag: '🇨🇩' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', flag: '🇹🇿' },
  { code: 'lua', name: 'Tshiluba', nativeName: 'Tshiluba', flag: '🇨🇩' },
  { code: 'kg', name: 'Kikongo', nativeName: 'Kikongo', flag: '🇨🇩' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', rtl: true, flag: '🇸🇦' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', flag: '🇨🇳' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' },
];

const RESIDENTIAL_AND_PARK_LANDMARKS: CityDefinition['landmarks'] = [
  { id: 'res_room', emoji: '🛏️', labelKey: 'house.small_room.title', type: 'residential_house', propertyId: 'small_room_matonge', zone: 'residential', x: -64, z: -26 },
  { id: 'res_apt', emoji: '🏢', labelKey: 'house.apartment.title', type: 'residential_house', propertyId: 'apartment_bandal', zone: 'residential', x: -64, z: 26 },
  { id: 'res_family', emoji: '🏡', labelKey: 'house.family_house.title', type: 'residential_house', propertyId: 'family_house_ngaliema', zone: 'residential', x: -64, z: 58 },
  { id: 'res_villa', emoji: '🏛️', labelKey: 'house.luxury_house.title', type: 'residential_house', propertyId: 'luxury_villa_gombe', zone: 'residential', x: -34, z: 58 },
  { id: 'res_mansion', emoji: '🏰', labelKey: 'house.mansion.title', type: 'residential_house', propertyId: 'mansion_fleuve', zone: 'residential', x: -64, z: -58 },
  { id: 'city_park', emoji: '🌳', labelKey: 'building.park', type: 'park', zone: 'park', x: 0, z: 24 },
  { id: 'city_stadium', emoji: '⚽', labelKey: 'building.stadium', type: 'stadium', zone: 'park', x: -64, z: -12 },
  { id: 'city_marina', emoji: '⚓', labelKey: 'building.marina', type: 'marina', zone: 'park', x: 22, z: -78 },
  { id: 'city_airport', emoji: '✈️', labelKey: 'building.airport', type: 'airport', zone: 'business', x: 0, z: 78 },
  // Expanded West District (West of Av. de l'Ouest x = -82)
  { id: 'west_church', emoji: '⛪', labelKey: 'building.church', type: 'church', zone: 'residential', x: -98, z: -58 },
  { id: 'west_market', emoji: '🧺', labelKey: 'building.market', type: 'market', zone: 'market', x: -98, z: -26 },
  { id: 'west_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: -98, z: -12 },
  { id: 'west_shop', emoji: '🏪', labelKey: 'building.shop', type: 'shop', zone: 'market', x: -98, z: 12 },
  { id: 'west_restaurant', emoji: '🍲', labelKey: 'building.restaurant', type: 'restaurant', zone: 'market', x: -98, z: 26 },
  { id: 'west_office', emoji: '🏢', labelKey: 'building.office', type: 'office', zone: 'business', x: -98, z: 58 },
  // Expanded East District (East of Blvd de l'Est x = +82)
  { id: 'east_hospital', emoji: '🏥', labelKey: 'building.hospital', type: 'hospital', zone: 'business', x: 98, z: -58 },
  { id: 'east_park', emoji: '🌴', labelKey: 'building.park', type: 'park', zone: 'park', x: 98, z: -26 },
  { id: 'east_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: 98, z: -12 },
  { id: 'east_nightclub', emoji: '🪩', labelKey: 'building.nightclub', type: 'nightclub', zone: 'market', x: 98, z: 12 },
  { id: 'east_mall', emoji: '🛍️', labelKey: 'building.shopping_center', type: 'shopping_center', zone: 'market', x: 98, z: 26 },
  { id: 'east_hotel', emoji: '🏨', labelKey: 'building.hotel', type: 'hotel', zone: 'business', x: 98, z: 58 },
];

export const CITIES: CityDefinition[] = [
  {
    id: 'kinshasa',
    emoji: '🏙️',
    nameKey: 'city.kinshasa.name',
    taglineKey: 'city.kinshasa.tagline',
    palette: {
      ground: '#6f7c4c',
      road: '#2b2f38',
      accent: '#eab308',
      buildingPrimary: '#d9c5a7',
      buildingSecondary: '#b45309',
      foliage: '#2f6e3a',
      water: '#1e5b78',
    },
    travelCostCDF: 0,
    landmarks: [
      ...RESIDENTIAL_AND_PARK_LANDMARKS,
      { id: 'kin_market', emoji: '🧺', labelKey: 'building.market', type: 'market', zone: 'market', x: -34, z: -26 },
      { id: 'kin_bank', emoji: '🏦', labelKey: 'building.bank', type: 'bank', zone: 'business', x: 34, z: -26 },
      { id: 'kin_supermarket', emoji: '🏪', labelKey: 'building.supermarket', type: 'supermarket', zone: 'market', x: -34, z: 26 },
      { id: 'kin_restaurant', emoji: '🍲', labelKey: 'building.restaurant', type: 'restaurant', zone: 'market', x: 34, z: 26 },
      { id: 'kin_dealership', emoji: '🚘', labelKey: 'building.dealership', type: 'dealership', zone: 'business', x: 64, z: -26 },
      { id: 'kin_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: 64, z: 26 },
      { id: 'kin_bus', emoji: '🚌', labelKey: 'building.bus_station', type: 'bus_station', zone: 'business', x: 0, z: -26 },
      { id: 'kin_housing', emoji: '🏠', labelKey: 'building.housing', type: 'housing', zone: 'residential', x: -34, z: -58 },
      { id: 'kin_hospital', emoji: '🏥', labelKey: 'building.hospital', type: 'hospital', zone: 'business', x: 0, z: -58 },
      { id: 'kin_university', emoji: '🎓', labelKey: 'building.university', type: 'university', zone: 'business', x: 34, z: -58 },
      { id: 'kin_police', emoji: '🚓', labelKey: 'building.police', type: 'police', zone: 'business', x: 0, z: 58 },
      { id: 'kin_hotel', emoji: '🏨', labelKey: 'building.hotel', type: 'hotel', zone: 'business', x: 34, z: 58 },
      { id: 'kin_office', emoji: '🏢', labelKey: 'building.office', type: 'office', zone: 'business', x: 64, z: -58 },
      { id: 'kin_mechanic', emoji: '🔧', labelKey: 'building.mechanic_garage', type: 'mechanic_garage', zone: 'business', x: 64, z: 58 },
      { id: 'kin_school', emoji: '🏫', labelKey: 'building.school', type: 'school', zone: 'business', x: 0, z: -12 },
      { id: 'kin_clothing', emoji: '👗', labelKey: 'building.clothing_store', type: 'clothing_store', zone: 'market', x: -34, z: -12 },
      { id: 'kin_electronics', emoji: '📱', labelKey: 'building.electronics_shop', type: 'electronics_shop', zone: 'market', x: 34, z: -12 },
      { id: 'kin_mall', emoji: '🛍️', labelKey: 'building.shopping_center', type: 'shopping_center', zone: 'market', x: 64, z: -12 },
      { id: 'kin_furniture', emoji: '🛋️', labelKey: 'building.furniture_shop', type: 'furniture_shop', zone: 'market', x: -34, z: 12 },
      { id: 'kin_nightclub', emoji: '🪩', labelKey: 'building.nightclub', type: 'nightclub', zone: 'market', x: 34, z: 12 },
      { id: 'kin_party', emoji: '🎂', labelKey: 'building.party_venue', type: 'party_venue', zone: 'market', x: 64, z: 12 },
    ],
  },
  {
    id: 'lubumbashi',
    emoji: '⛏️',
    nameKey: 'city.lubumbashi.name',
    taglineKey: 'city.lubumbashi.tagline',
    palette: {
      ground: '#7f5e42',
      road: '#2d2d34',
      accent: '#d97706',
      buildingPrimary: '#d8b798',
      buildingSecondary: '#8c3f24',
      foliage: '#3d6b35',
      water: '#245d75',
    },
    travelCostCDF: 25_000,
    landmarks: [
      ...RESIDENTIAL_AND_PARK_LANDMARKS,
      { id: 'lub_mine', emoji: '⛏️', labelKey: 'building.mine_hub', type: 'mine_hub', zone: 'business', x: 64, z: -58 },
      { id: 'lub_bank', emoji: '🏦', labelKey: 'building.bank', type: 'bank', zone: 'business', x: 34, z: -26 },
      { id: 'lub_market', emoji: '🧺', labelKey: 'building.market', type: 'market', zone: 'market', x: -34, z: -26 },
      { id: 'lub_housing', emoji: '🏠', labelKey: 'building.housing', type: 'housing', zone: 'residential', x: -34, z: -58 },
      { id: 'lub_dealership', emoji: '🚘', labelKey: 'building.dealership', type: 'dealership', zone: 'business', x: 64, z: -26 },
      { id: 'lub_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: 64, z: 26 },
      { id: 'lub_bus', emoji: '🚌', labelKey: 'building.bus_station', type: 'bus_station', zone: 'business', x: 0, z: -26 },
      { id: 'lub_restaurant', emoji: '🍲', labelKey: 'building.restaurant', type: 'restaurant', zone: 'market', x: 34, z: 26 },
      { id: 'lub_mechanic', emoji: '🔧', labelKey: 'building.mechanic_garage', type: 'mechanic_garage', zone: 'business', x: 64, z: 58 },
      { id: 'lub_hospital', emoji: '🏥', labelKey: 'building.hospital', type: 'hospital', zone: 'business', x: 0, z: -58 },
      { id: 'lub_clothing', emoji: '👗', labelKey: 'building.clothing_store', type: 'clothing_store', zone: 'market', x: -34, z: -12 },
      { id: 'lub_electronics', emoji: '📱', labelKey: 'building.electronics_shop', type: 'electronics_shop', zone: 'market', x: 34, z: -12 },
      { id: 'lub_nightclub', emoji: '🪩', labelKey: 'building.nightclub', type: 'nightclub', zone: 'market', x: 34, z: 12 },
      { id: 'lub_furniture', emoji: '🛋️', labelKey: 'building.furniture_shop', type: 'furniture_shop', zone: 'market', x: -34, z: 12 },
    ],
  },
  {
    id: 'goma',
    emoji: '🌋',
    nameKey: 'city.goma.name',
    taglineKey: 'city.goma.tagline',
    palette: {
      ground: '#526249',
      road: '#24272d',
      accent: '#10b981',
      buildingPrimary: '#c7c2b9',
      buildingSecondary: '#3f5e4d',
      foliage: '#28663f',
      water: '#185c6b',
    },
    travelCostCDF: 32_000,
    landmarks: [
      ...RESIDENTIAL_AND_PARK_LANDMARKS,
      { id: 'gom_hotel', emoji: '🏨', labelKey: 'building.hotel', type: 'hotel', zone: 'business', x: 34, z: 58 },
      { id: 'gom_market', emoji: '🧺', labelKey: 'building.market', type: 'market', zone: 'market', x: -34, z: -26 },
      { id: 'gom_bank', emoji: '🏦', labelKey: 'building.bank', type: 'bank', zone: 'business', x: 34, z: -26 },
      { id: 'gom_bus', emoji: '🚌', labelKey: 'building.bus_station', type: 'bus_station', zone: 'business', x: 0, z: -26 },
      { id: 'gom_housing', emoji: '🏠', labelKey: 'building.housing', type: 'housing', zone: 'residential', x: -34, z: -58 },
      { id: 'gom_restaurant', emoji: '🍲', labelKey: 'building.restaurant', type: 'restaurant', zone: 'market', x: 34, z: 26 },
      { id: 'gom_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: 64, z: 26 },
      { id: 'gom_hospital', emoji: '🏥', labelKey: 'building.hospital', type: 'hospital', zone: 'business', x: 0, z: -58 },
      { id: 'gom_supermarket', emoji: '🏪', labelKey: 'building.supermarket', type: 'supermarket', zone: 'market', x: -34, z: 26 },
      { id: 'gom_nightclub', emoji: '🪩', labelKey: 'building.nightclub', type: 'nightclub', zone: 'market', x: 34, z: 12 },
      { id: 'gom_clothing', emoji: '👗', labelKey: 'building.clothing_store', type: 'clothing_store', zone: 'market', x: -34, z: -12 },
    ],
  },
  {
    id: 'mbuji_mayi',
    emoji: '💎',
    nameKey: 'city.mbuji_mayi.name',
    taglineKey: 'city.mbuji_mayi.tagline',
    palette: {
      ground: '#846d4c',
      road: '#2d3038',
      accent: '#06b6d4',
      buildingPrimary: '#dfd0ba',
      buildingSecondary: '#9c5221',
      foliage: '#437538',
      water: '#22657c',
    },
    travelCostCDF: 22_000,
    landmarks: [
      ...RESIDENTIAL_AND_PARK_LANDMARKS,
      { id: 'mbu_mine', emoji: '💎', labelKey: 'building.mine_hub', type: 'mine_hub', zone: 'business', x: 64, z: -58 },
      { id: 'mbu_bank', emoji: '🏦', labelKey: 'building.bank', type: 'bank', zone: 'business', x: 34, z: -26 },
      { id: 'mbu_market', emoji: '🧺', labelKey: 'building.market', type: 'market', zone: 'market', x: -34, z: -26 },
      { id: 'mbu_bus', emoji: '🚌', labelKey: 'building.bus_station', type: 'bus_station', zone: 'business', x: 0, z: -26 },
      { id: 'mbu_housing', emoji: '🏠', labelKey: 'building.housing', type: 'housing', zone: 'residential', x: -34, z: -58 },
      { id: 'mbu_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: 64, z: 26 },
      { id: 'mbu_restaurant', emoji: '🍲', labelKey: 'building.restaurant', type: 'restaurant', zone: 'market', x: 34, z: 26 },
      { id: 'mbu_electronics', emoji: '📱', labelKey: 'building.electronics_shop', type: 'electronics_shop', zone: 'market', x: 34, z: -12 },
      { id: 'mbu_party', emoji: '🎂', labelKey: 'building.party_venue', type: 'party_venue', zone: 'market', x: 64, z: 12 },
    ],
  },
  {
    id: 'kisangani',
    emoji: '🚢',
    nameKey: 'city.kisangani.name',
    taglineKey: 'city.kisangani.tagline',
    palette: {
      ground: '#5f6f46',
      road: '#2b3036',
      accent: '#22c55e',
      buildingPrimary: '#d7ccb8',
      buildingSecondary: '#2d6a4f',
      foliage: '#1f6e3d',
      water: '#1b5f7a',
    },
    travelCostCDF: 28_000,
    landmarks: [
      ...RESIDENTIAL_AND_PARK_LANDMARKS,
      { id: 'kis_uni', emoji: '🎓', labelKey: 'building.university', type: 'university', zone: 'business', x: 34, z: -58 },
      { id: 'kis_market', emoji: '🧺', labelKey: 'building.market', type: 'market', zone: 'market', x: -34, z: -26 },
      { id: 'kis_bank', emoji: '🏦', labelKey: 'building.bank', type: 'bank', zone: 'business', x: 34, z: -26 },
      { id: 'kis_bus', emoji: '🚌', labelKey: 'building.bus_station', type: 'bus_station', zone: 'business', x: 0, z: -26 },
      { id: 'kis_housing', emoji: '🏠', labelKey: 'building.housing', type: 'housing', zone: 'residential', x: -34, z: -58 },
      { id: 'kis_restaurant', emoji: '🍲', labelKey: 'building.restaurant', type: 'restaurant', zone: 'market', x: 34, z: 26 },
      { id: 'kis_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: 64, z: 26 },
      { id: 'kis_school', emoji: '🏫', labelKey: 'building.school', type: 'school', zone: 'business', x: 0, z: -12 },
      { id: 'kis_nightclub', emoji: '🪩', labelKey: 'building.nightclub', type: 'nightclub', zone: 'market', x: 34, z: 12 },
    ],
  },
  {
    id: 'matadi',
    emoji: '⚓',
    nameKey: 'city.matadi.name',
    taglineKey: 'city.matadi.tagline',
    palette: {
      ground: '#6f6c4a',
      road: '#2a2e36',
      accent: '#3b82f6',
      buildingPrimary: '#d9cfbe',
      buildingSecondary: '#1d4ed8',
      foliage: '#34733d',
      water: '#175274',
    },
    travelCostCDF: 15_000,
    landmarks: [
      ...RESIDENTIAL_AND_PARK_LANDMARKS,
      { id: 'mat_office', emoji: '🏢', labelKey: 'building.office', type: 'office', zone: 'business', x: 64, z: -58 },
      { id: 'mat_market', emoji: '🧺', labelKey: 'building.market', type: 'market', zone: 'market', x: -34, z: -26 },
      { id: 'mat_bank', emoji: '🏦', labelKey: 'building.bank', type: 'bank', zone: 'business', x: 34, z: -26 },
      { id: 'mat_bus', emoji: '🚌', labelKey: 'building.bus_station', type: 'bus_station', zone: 'business', x: 0, z: -26 },
      { id: 'mat_housing', emoji: '🏠', labelKey: 'building.housing', type: 'housing', zone: 'residential', x: -34, z: -58 },
      { id: 'mat_dealership', emoji: '🚘', labelKey: 'building.dealership', type: 'dealership', zone: 'business', x: 64, z: -26 },
      { id: 'mat_gas', emoji: '⛽', labelKey: 'building.gas_station', type: 'gas_station', zone: 'business', x: 64, z: 26 },
      { id: 'mat_mall', emoji: '🛍️', labelKey: 'building.shopping_center', type: 'shopping_center', zone: 'market', x: 64, z: -12 },
      { id: 'mat_furniture', emoji: '🛋️', labelKey: 'building.furniture_shop', type: 'furniture_shop', zone: 'market', x: -34, z: 12 },
    ],
  },
];

export const JOBS: JobDefinition[] = [
  {
    id: 'shop_worker',
    emoji: '🛒',
    titleKey: 'job.shop_worker.title',
    descKey: 'job.shop_worker.desc',
    locationBuilding: 'market',
    baseSalaryCDF: 14_000,
    energyCost: 12,
    minLevel: 1,
    workingHours: { start: 7, end: 19 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'service_shift',
  },
  {
    id: 'restaurant_worker',
    emoji: '🍲',
    titleKey: 'job.restaurant_worker.title',
    descKey: 'job.restaurant_worker.desc',
    locationBuilding: 'restaurant',
    baseSalaryCDF: 16_000,
    energyCost: 14,
    minLevel: 1,
    workingHours: { start: 11, end: 22 },
    workDays: [0, 2, 3, 4, 5, 6], // Tue-Sun, Rest Mon
    taskType: 'service_shift',
  },
  {
    id: 'farmer',
    emoji: '🌱',
    titleKey: 'job.farmer.title',
    descKey: 'job.farmer.desc',
    locationBuilding: 'market',
    baseSalaryCDF: 17_500,
    energyCost: 16,
    minLevel: 1,
    workingHours: { start: 5, end: 14 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'resource_shift',
  },
  {
    id: 'security_guard',
    emoji: '🛡️',
    titleKey: 'job.security_guard.title',
    descKey: 'job.security_guard.desc',
    locationBuilding: 'police',
    baseSalaryCDF: 19_000,
    energyCost: 14,
    minLevel: 1,
    workingHours: { start: 16, end: 24 }, // Scheduled evening shift
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'service_shift',
  },
  {
    id: 'delivery_driver',
    emoji: '📦',
    titleKey: 'job.delivery_driver.title',
    descKey: 'job.delivery_driver.desc',
    locationBuilding: 'shopping_center',
    baseSalaryCDF: 22_000,
    energyCost: 15,
    minLevel: 1,
    workingHours: { start: 8, end: 19 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'drive_route',
  },
  {
    id: 'taxi_driver',
    emoji: '🚕',
    titleKey: 'job.taxi_driver.title',
    descKey: 'job.taxi_driver.desc',
    locationBuilding: 'bus_station',
    baseSalaryCDF: 26_000,
    energyCost: 16,
    minLevel: 1,
    workingHours: { start: 6, end: 18 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'drive_route',
  },
  {
    id: 'construction_worker',
    emoji: '🏗️',
    titleKey: 'job.construction_worker.title',
    descKey: 'job.construction_worker.desc',
    locationBuilding: 'housing',
    baseSalaryCDF: 24_000,
    energyCost: 20,
    minLevel: 1,
    workingHours: { start: 7, end: 16 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'resource_shift',
  },
  {
    id: 'mechanic',
    emoji: '🔧',
    titleKey: 'job.mechanic.title',
    descKey: 'job.mechanic.desc',
    locationBuilding: 'mechanic_garage',
    baseSalaryCDF: 28_000,
    energyCost: 16,
    minLevel: 1,
    workingHours: { start: 8, end: 18 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'craft_repair',
  },
  {
    id: 'bus_driver',
    emoji: '🚌',
    titleKey: 'job.bus_driver.title',
    descKey: 'job.bus_driver.desc',
    locationBuilding: 'bus_station',
    baseSalaryCDF: 32_000,
    energyCost: 18,
    minLevel: 2,
    workingHours: { start: 5, end: 16 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'drive_route',
  },
  {
    id: 'miner',
    emoji: '⛏️',
    titleKey: 'job.miner.title',
    descKey: 'job.miner.desc',
    locationBuilding: 'mine_hub',
    baseSalaryCDF: 38_000,
    energyCost: 22,
    minLevel: 1,
    workingHours: { start: 6, end: 15 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'resource_shift',
  },
  {
    id: 'oil_refinery',
    emoji: '🛢️',
    titleKey: 'job.oil_refinery.title',
    descKey: 'job.oil_refinery.desc',
    locationBuilding: 'mine_hub',
    baseSalaryCDF: 52_000,
    energyCost: 22,
    minLevel: 2,
    workingHours: { start: 14, end: 23 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'resource_shift',
  },
  {
    id: 'teacher',
    emoji: '📚',
    titleKey: 'job.teacher.title',
    descKey: 'job.teacher.desc',
    locationBuilding: 'school',
    baseSalaryCDF: 34_000,
    energyCost: 14,
    minLevel: 2,
    workingHours: { start: 7, end: 15 },
    workDays: [1, 2, 3, 4, 5], // Mon-Fri, Rest Sat & Sun
    taskType: 'service_shift',
  },
  {
    id: 'office_worker',
    emoji: '🖥️',
    titleKey: 'job.office_worker.title',
    descKey: 'job.office_worker.desc',
    locationBuilding: 'office',
    baseSalaryCDF: 40_000,
    energyCost: 14,
    minLevel: 2,
    workingHours: { start: 8, end: 17 },
    workDays: [1, 2, 3, 4, 5], // Mon-Fri, Rest Sat & Sun
    taskType: 'service_shift',
  },
  {
    id: 'doctor',
    emoji: '🩺',
    titleKey: 'job.doctor.title',
    descKey: 'job.doctor.desc',
    locationBuilding: 'hospital',
    baseSalaryCDF: 62_000,
    energyCost: 20,
    minLevel: 3,
    workingHours: { start: 8, end: 20 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'service_shift',
  },
  {
    id: 'business_manager',
    emoji: '💼',
    titleKey: 'job.business_manager.title',
    descKey: 'job.business_manager.desc',
    locationBuilding: 'bank',
    baseSalaryCDF: 75_000,
    energyCost: 18,
    minLevel: 3,
    workingHours: { start: 8, end: 18 },
    workDays: [1, 2, 3, 4, 5], // Mon-Fri, Rest Sat & Sun
    taskType: 'service_shift',
  },
  {
    id: 'pilot',
    emoji: '✈️',
    titleKey: 'job.pilot.title',
    descKey: 'job.pilot.desc',
    locationBuilding: 'airport',
    baseSalaryCDF: 88_000,
    energyCost: 20,
    minLevel: 3,
    workingHours: { start: 9, end: 21 },
    workDays: [1, 2, 3, 4, 5, 6], // Mon-Sat, Rest Sun
    taskType: 'drive_route',
  },
];

export const BUSINESS_TYPES: BusinessDefinition[] = [
  {
    id: 'salon',
    emoji: '💈',
    titleKey: 'biz.salon.title',
    descKey: 'biz.salon.desc',
    purchasePriceCDF: 150_000,
    baseIncomePerCycleCDF: 22_000,
    baseExpensePerCycleCDF: 6_000,
    maxEmployees: 5,
    employeeWageCDF: 3_500,
    restockCostCDF: 8_000,
  },
  {
    id: 'boutique',
    emoji: '👗',
    titleKey: 'biz.boutique.title',
    descKey: 'biz.boutique.desc',
    purchasePriceCDF: 180_000,
    baseIncomePerCycleCDF: 28_000,
    baseExpensePerCycleCDF: 8_000,
    maxEmployees: 6,
    employeeWageCDF: 4_000,
    restockCostCDF: 12_000,
  },
  {
    id: 'restaurant',
    emoji: '🍛',
    titleKey: 'biz.restaurant.title',
    descKey: 'biz.restaurant.desc',
    purchasePriceCDF: 320_000,
    baseIncomePerCycleCDF: 48_000,
    baseExpensePerCycleCDF: 14_000,
    maxEmployees: 10,
    employeeWageCDF: 5_000,
    restockCostCDF: 18_000,
  },
  {
    id: 'farm',
    emoji: '🌾',
    titleKey: 'biz.farm.title',
    descKey: 'biz.farm.desc',
    purchasePriceCDF: 420_000,
    baseIncomePerCycleCDF: 60_000,
    baseExpensePerCycleCDF: 16_000,
    maxEmployees: 12,
    employeeWageCDF: 4_500,
    restockCostCDF: 20_000,
  },
  {
    id: 'supermarket',
    emoji: '🏪',
    titleKey: 'biz.supermarket.title',
    descKey: 'biz.supermarket.desc',
    purchasePriceCDF: 650_000,
    baseIncomePerCycleCDF: 92_000,
    baseExpensePerCycleCDF: 26_000,
    maxEmployees: 16,
    employeeWageCDF: 6_000,
    restockCostCDF: 32_000,
  },
  {
    id: 'hotel',
    emoji: '🏨',
    titleKey: 'biz.hotel.title',
    descKey: 'biz.hotel.desc',
    purchasePriceCDF: 1_400_000,
    baseIncomePerCycleCDF: 195_000,
    baseExpensePerCycleCDF: 52_000,
    maxEmployees: 24,
    employeeWageCDF: 8_000,
    restockCostCDF: 45_000,
  },
  {
    id: 'transport_company',
    emoji: '🚌',
    titleKey: 'biz.transport_company.title',
    descKey: 'biz.transport_company.desc',
    purchasePriceCDF: 1_800_000,
    baseIncomePerCycleCDF: 250_000,
    baseExpensePerCycleCDF: 70_000,
    maxEmployees: 28,
    employeeWageCDF: 9_000,
    restockCostCDF: 55_000,
  },
  {
    id: 'car_dealership',
    emoji: '🚘',
    titleKey: 'biz.car_dealership.title',
    descKey: 'biz.car_dealership.desc',
    purchasePriceCDF: 2_200_000,
    baseIncomePerCycleCDF: 310_000,
    baseExpensePerCycleCDF: 85_000,
    maxEmployees: 20,
    employeeWageCDF: 11_000,
    restockCostCDF: 75_000,
  },
  {
    id: 'factory',
    emoji: '🏭',
    titleKey: 'biz.factory.title',
    descKey: 'biz.factory.desc',
    purchasePriceCDF: 3_000_000,
    baseIncomePerCycleCDF: 420_000,
    baseExpensePerCycleCDF: 115_000,
    maxEmployees: 40,
    employeeWageCDF: 10_000,
    restockCostCDF: 95_000,
  },
  {
    id: 'mining_company',
    emoji: '💎',
    titleKey: 'biz.mining_company.title',
    descKey: 'biz.mining_company.desc',
    purchasePriceCDF: 4_500_000,
    baseIncomePerCycleCDF: 640_000,
    baseExpensePerCycleCDF: 165_000,
    maxEmployees: 50,
    employeeWageCDF: 12_000,
    restockCostCDF: 120_000,
  },
];

export const PROPERTIES: PropertyDefinition[] = [
  {
    id: 'small_room_matonge',
    tier: 'small_room',
    emoji: '🛏️',
    titleKey: 'house.small_room.title',
    descKey: 'house.small_room.desc',
    rentPerCycleCDF: 35_000,
    buyPriceCDF: 320_000,
    electricityBaseCDF: 4_500,
    waterBaseCDF: 2_500,
    energyRestoreBonus: 40,
  },
  {
    id: 'apartment_bandal',
    tier: 'apartment',
    emoji: '🏢',
    titleKey: 'house.apartment.title',
    descKey: 'house.apartment.desc',
    rentPerCycleCDF: 85_000,
    buyPriceCDF: 950_000,
    electricityBaseCDF: 10_000,
    waterBaseCDF: 5_000,
    energyRestoreBonus: 60,
  },
  {
    id: 'family_house_ngaliema',
    tier: 'family_house',
    emoji: '🏡',
    titleKey: 'house.family_house.title',
    descKey: 'house.family_house.desc',
    rentPerCycleCDF: 175_000,
    buyPriceCDF: 2_400_000,
    electricityBaseCDF: 18_000,
    waterBaseCDF: 9_000,
    energyRestoreBonus: 80,
  },
  {
    id: 'luxury_villa_gombe',
    tier: 'luxury_house',
    emoji: '🏛️',
    titleKey: 'house.luxury_house.title',
    descKey: 'house.luxury_house.desc',
    rentPerCycleCDF: 420_000,
    buyPriceCDF: 6_500_000,
    electricityBaseCDF: 35_000,
    waterBaseCDF: 16_000,
    energyRestoreBonus: 95,
  },
  {
    id: 'mansion_fleuve',
    tier: 'mansion',
    emoji: '🏰',
    titleKey: 'house.mansion.title',
    descKey: 'house.mansion.desc',
    rentPerCycleCDF: 950_000,
    buyPriceCDF: 15_000_000,
    electricityBaseCDF: 65_000,
    waterBaseCDF: 28_000,
    energyRestoreBonus: 100,
  },
];

export const VEHICLES: VehicleDefinition[] = [
  {
    id: 'moto_wewa',
    category: 'motorcycle',
    emoji: '🏍️',
    titleKey: 'vehicle.moto_wewa.title',
    priceCDF: 145_000,
    maxSpeed: 22,
    accel: 18,
    handling: 3.4,
    fuelBurnRate: 0.45,
    colorOptions: ['#dc2626', '#2563eb', '#16a34a', '#111827'],
  },
  {
    id: 'taxi_kinshasa',
    category: 'taxi',
    emoji: '🚕',
    titleKey: 'vehicle.taxi_kinshasa.title',
    priceCDF: 480_000,
    maxSpeed: 26,
    accel: 14,
    handling: 2.7,
    fuelBurnRate: 0.65,
    colorOptions: ['#eab308', '#f59e0b'],
  },
  {
    id: 'sedan_gombe',
    category: 'car',
    emoji: '🚗',
    titleKey: 'vehicle.sedan_gombe.title',
    priceCDF: 850_000,
    maxSpeed: 31,
    accel: 16,
    handling: 2.9,
    fuelBurnRate: 0.72,
    colorOptions: ['#e2e8f0', '#0f172a', '#1d4ed8', '#991b1b', '#047857'],
  },
  {
    id: 'delivery_van',
    category: 'van',
    emoji: '🚐',
    titleKey: 'vehicle.delivery_van.title',
    priceCDF: 1_150_000,
    maxSpeed: 24,
    accel: 12,
    handling: 2.3,
    fuelBurnRate: 0.88,
    colorOptions: ['#f8fafc', '#2563eb', '#d97706'],
  },
  {
    id: 'suv_katanga',
    category: 'suv',
    emoji: '🚙',
    titleKey: 'vehicle.suv_katanga.title',
    priceCDF: 1_850_000,
    maxSpeed: 30,
    accel: 15,
    handling: 2.7,
    fuelBurnRate: 0.85,
    colorOptions: ['#0f172a', '#334155', '#e2e8f0', '#7c2d12', '#065f46'],
  },
  {
    id: 'pickup_kasai',
    category: 'pickup',
    emoji: '🛻',
    titleKey: 'vehicle.pickup_kasai.title',
    priceCDF: 2_100_000,
    maxSpeed: 29,
    accel: 14,
    handling: 2.5,
    fuelBurnRate: 0.9,
    colorOptions: ['#dc2626', '#1e3a8a', '#f8fafc', '#18181b', '#b45309'],
  },
  {
    id: 'bus_transco',
    category: 'bus',
    emoji: '🚌',
    titleKey: 'vehicle.bus_transco.title',
    priceCDF: 2_400_000,
    maxSpeed: 22,
    accel: 9,
    handling: 1.9,
    fuelBurnRate: 1.15,
    colorOptions: ['#dc2626', '#16a34a', '#1d4ed8'],
  },
  {
    id: 'truck_katanga',
    category: 'truck',
    emoji: '🚚',
    titleKey: 'vehicle.truck_katanga.title',
    priceCDF: 3_600_000,
    maxSpeed: 20,
    accel: 8,
    handling: 1.7,
    fuelBurnRate: 1.35,
    colorOptions: ['#0284c7', '#b45309', '#334155'],
  },
  {
    id: 'limo_gombe',
    category: 'limo',
    emoji: '🚘',
    titleKey: 'vehicle.limo_gombe.title',
    priceCDF: 25_000_000,
    maxSpeed: 33,
    accel: 14,
    handling: 2.2,
    fuelBurnRate: 1.1,
    colorOptions: ['#09090b', '#f8fafc', '#450a0a', '#172554'],
  },
  {
    id: 'sport_kivu',
    category: 'sports',
    emoji: '🏎️',
    titleKey: 'vehicle.sport_kivu.title',
    priceCDF: 150_000_000,
    maxSpeed: 43,
    accel: 25,
    handling: 3.4,
    fuelBurnRate: 1.05,
    colorOptions: ['#dc2626', '#eab308', '#2563eb', '#f8fafc', '#18181b'],
  },
  {
    id: 'supercar_nyiragongo',
    category: 'supercar',
    emoji: '🔥',
    titleKey: 'vehicle.supercar_nyiragongo.title',
    priceCDF: 2_500_000_000,
    maxSpeed: 50,
    accel: 29,
    handling: 3.6,
    fuelBurnRate: 1.2,
    colorOptions: ['#f97316', '#dc2626', '#18181b', '#eab308', '#0284c7'],
  },
  {
    id: 'canoe_pirogue',
    category: 'boat',
    emoji: '🛶',
    titleKey: 'vehicle.canoe_pirogue.title',
    priceCDF: 180_000,
    maxSpeed: 16,
    accel: 10,
    handling: 2.8,
    fuelBurnRate: 0.35,
    colorOptions: ['#78350f', '#0f766e', '#b45309', '#1e3a8a'],
  },
  {
    id: 'speedboat_congo',
    category: 'boat',
    emoji: '🚤',
    titleKey: 'vehicle.speedboat_congo.title',
    priceCDF: 1_850_000,
    maxSpeed: 31,
    accel: 19,
    handling: 3.1,
    fuelBurnRate: 1.0,
    colorOptions: ['#0284c7', '#dc2626', '#f8fafc', '#eab308'],
  },
  {
    id: 'yacht_fleuve',
    category: 'boat',
    emoji: '🛥️',
    titleKey: 'vehicle.yacht_fleuve.title',
    priceCDF: 48_000_000,
    maxSpeed: 36,
    accel: 16,
    handling: 2.3,
    fuelBurnRate: 1.35,
    colorOptions: ['#f8fafc', '#0f172a', '#1e3a8a', '#d97706'],
  },
  {
    id: 'private_jet',
    category: 'jet',
    emoji: '🛩️',
    titleKey: 'vehicle.private_jet.title',
    priceCDF: 10_000_000_000,
    maxSpeed: 54,
    accel: 24,
    handling: 2.2,
    fuelBurnRate: 1.65,
    colorOptions: ['#f8fafc', '#0f172a', '#eab308', '#1d4ed8'],
  },
  {
    id: 'luxury_royale_congo',
    category: 'luxury',
    emoji: '👑',
    titleKey: 'vehicle.luxury_royale_congo.title',
    priceCDF: 50_000_000_000,
    maxSpeed: 40,
    accel: 21,
    handling: 2.9,
    fuelBurnRate: 1.15,
    colorOptions: ['#09090b', '#1e1b4b', '#451a03', '#e2e8f0'],
  },
  {
    id: 'hypercar_diamond',
    category: 'hypercar',
    emoji: '💎',
    titleKey: 'vehicle.hypercar_diamond.title',
    priceCDF: 250_000_000_000,
    maxSpeed: 56,
    accel: 33,
    handling: 3.8,
    fuelBurnRate: 1.25,
    colorOptions: ['#0ea5e9', '#e2e8f0', '#7c3aed', '#0f172a'],
  },
  {
    id: 'hypercar_sovereign_1t',
    category: 'hypercar',
    emoji: '👑',
    titleKey: 'vehicle.hypercar_sovereign_1t.title',
    priceCDF: 1_000_000_000_000,
    maxSpeed: 64,
    accel: 38,
    handling: 4.1,
    fuelBurnRate: 1.3,
    colorOptions: ['#0f172a', '#eab308', '#f8fafc', '#7f1d1d', '#0284c7'],
  },
];

export const SHOP_ITEMS: ShopItemDefinition[] = [
  // Food & Drinks
  { id: 'food_water', category: 'drink', emoji: '💧', titleKey: 'item.water', priceCDF: 1_500, energyGain: 8, hungerGain: 10 },
  { id: 'food_juice', category: 'drink', emoji: '🥭', titleKey: 'item.mango_juice', priceCDF: 3_000, energyGain: 15, hungerGain: 14 },
  { id: 'food_chikwangue', category: 'food', emoji: '🐟', titleKey: 'item.chikwangue_fish', priceCDF: 6_500, energyGain: 22, hungerGain: 45 },
  { id: 'food_fufu_pondu', category: 'food', emoji: '🍲', titleKey: 'item.fufu_pondu', priceCDF: 8_500, energyGain: 32, hungerGain: 65 },
  { id: 'food_brochettes', category: 'food', emoji: '🍢', titleKey: 'item.brochettes', priceCDF: 11_000, energyGain: 36, hungerGain: 75 },
  // Vehicle supplies
  { id: 'supply_fuel', category: 'vehicle_supply', emoji: '⛽', titleKey: 'item.fuel_jerrycan', priceCDF: 12_000 },
  { id: 'supply_repair', category: 'vehicle_supply', emoji: '🧰', titleKey: 'item.repair_kit', priceCDF: 18_000 },
  // Congolese-inspired fashion
  { id: 'fashion_pagne', category: 'fashion', emoji: '👘', titleKey: 'item.outfit_pagne', priceCDF: 25_000, outfitKey: 'wax_pagne' },
  { id: 'fashion_abacost', category: 'fashion', emoji: '🧥', titleKey: 'item.outfit_abacost', priceCDF: 48_000, outfitKey: 'abacost_suit' },
  { id: 'fashion_sapeur', category: 'fashion', emoji: '🎩', titleKey: 'item.outfit_sapeur', priceCDF: 125_000, outfitKey: 'sapeur_designer' },
  { id: 'fashion_shoes_leather', category: 'fashion', emoji: '👞', titleKey: 'item.shoes_leather', priceCDF: 32_000, shoeKey: 'leather_loafers' },
  { id: 'fashion_sunglasses', category: 'fashion', emoji: '🕶️', titleKey: 'item.acc_sunglasses', priceCDF: 14_000, accessoryKey: 'sunglasses' },
  { id: 'fashion_watch', category: 'fashion', emoji: '⌚', titleKey: 'item.acc_watch', priceCDF: 55_000, accessoryKey: 'gold_watch' },
  // Electronics Shop
  { id: 'elec_smartphone', category: 'electronics', emoji: '📱', titleKey: 'item.elec_smartphone', priceCDF: 85_000, energyGain: 4 },
  { id: 'elec_headphones', category: 'electronics', emoji: '🎧', titleKey: 'item.elec_headphones', priceCDF: 32_000, accessoryKey: 'gold_watch' },
  { id: 'elec_speaker', category: 'electronics', emoji: '🔊', titleKey: 'item.elec_speaker', priceCDF: 68_000 },
  { id: 'elec_laptop', category: 'electronics', emoji: '💻', titleKey: 'item.elec_laptop', priceCDF: 240_000 },
  { id: 'elec_console', category: 'electronics', emoji: '🎮', titleKey: 'item.elec_console', priceCDF: 195_000 },
  // Furniture & Home Decor (All 16 Realistic 3D Categories + Appliances)
  { id: 'furn_bed', category: 'furniture', emoji: '🛏️', titleKey: 'item.furn_bed', priceCDF: 45_000 },
  { id: 'furn_sofa', category: 'furniture', emoji: '🛋️', titleKey: 'item.furn_sofa', priceCDF: 65_000 },
  { id: 'furn_chair', category: 'furniture', emoji: '🪑', titleKey: 'item.furn_chair', priceCDF: 18_000 },
  { id: 'furn_table', category: 'furniture', emoji: '🍽️', titleKey: 'item.furn_table', priceCDF: 32_000 },
  { id: 'furn_dining', category: 'furniture', emoji: '🪑', titleKey: 'item.furn_dining', priceCDF: 75_000 },
  { id: 'furn_tv', category: 'furniture', emoji: '📺', titleKey: 'item.furn_tv', priceCDF: 95_000 },
  { id: 'furn_wardrobe', category: 'furniture', emoji: '🚪', titleKey: 'item.furn_wardrobe', priceCDF: 58_000 },
  { id: 'furn_fridge', category: 'furniture', emoji: '🧊', titleKey: 'item.furn_fridge', priceCDF: 82_000 },
  { id: 'furn_stove', category: 'furniture', emoji: '🍳', titleKey: 'item.furn_stove', priceCDF: 64_000 },
  { id: 'furn_cabinet', category: 'furniture', emoji: '🗄️', titleKey: 'item.furn_cabinet', priceCDF: 48_000 },
  { id: 'furn_toilet', category: 'furniture', emoji: '🚽', titleKey: 'item.furn_toilet', priceCDF: 36_000 },
  { id: 'furn_shower', category: 'furniture', emoji: '🚿', titleKey: 'item.furn_shower', priceCDF: 54_000 },
  { id: 'furn_sink', category: 'furniture', emoji: '🚰', titleKey: 'item.furn_sink', priceCDF: 28_000 },
  { id: 'furn_lamp', category: 'furniture', emoji: '💡', titleKey: 'item.furn_lamp', priceCDF: 16_000 },
  { id: 'furn_curtain', category: 'furniture', emoji: '🪟', titleKey: 'item.furn_curtain', priceCDF: 14_000 },
  { id: 'furn_carpet', category: 'furniture', emoji: '🧶', titleKey: 'item.furn_carpet', priceCDF: 24_000 },
  { id: 'furn_bookshelf', category: 'furniture', emoji: '📚', titleKey: 'item.furn_bookshelf', priceCDF: 52_000 },
  { id: 'furn_decor_pack', category: 'furniture', emoji: '🖼️', titleKey: 'item.furn_decor_pack', priceCDF: 22_000 },
  { id: 'furn_solar', category: 'furniture', emoji: '☀️', titleKey: 'item.furn_solar', priceCDF: 140_000 },
  { id: 'furn_ac', category: 'furniture', emoji: '❄️', titleKey: 'item.furn_ac', priceCDF: 180_000 },
];

export const BUILDING_MATERIALS: BuildingMaterialDef[] = [
  {
    id: 'concrete',
    emoji: '🧱',
    titleKey: 'mat.concrete.title',
    descKey: 'mat.concrete.desc',
    priceCDF: 8_000,
    unitPack: 4,
    colorSwatches: ['#d6d3d1', '#cbd5e1', '#94a3b8', '#f5f5f4'],
  },
  {
    id: 'bricks',
    emoji: '🧱',
    titleKey: 'mat.bricks.title',
    descKey: 'mat.bricks.desc',
    priceCDF: 9_500,
    unitPack: 4,
    colorSwatches: ['#b45309', '#9a3412', '#7c2d12', '#c2410c'],
  },
  {
    id: 'tiles',
    emoji: '⬜',
    titleKey: 'mat.tiles.title',
    descKey: 'mat.tiles.desc',
    priceCDF: 11_000,
    unitPack: 4,
    colorSwatches: ['#f1f5f9', '#e2e8f0', '#fef3c7', '#cbd5e1'],
  },
  {
    id: 'wooden_floors',
    emoji: '🪵',
    titleKey: 'mat.wooden_floors.title',
    descKey: 'mat.wooden_floors.desc',
    priceCDF: 14_000,
    unitPack: 4,
    colorSwatches: ['#b45309', '#92400e', '#78350f', '#d97706'],
  },
  {
    id: 'roofing_materials',
    emoji: '🏠',
    titleKey: 'mat.roofing_materials.title',
    descKey: 'mat.roofing_materials.desc',
    priceCDF: 18_000,
    unitPack: 2,
    colorSwatches: ['#9a3412', '#334155', '#0f766e', '#1e293b'],
  },
  {
    id: 'glass_windows',
    emoji: '🪟',
    titleKey: 'mat.glass_windows.title',
    descKey: 'mat.glass_windows.desc',
    priceCDF: 12_000,
    unitPack: 1,
    colorSwatches: ['#e0f2fe', '#1e293b', '#f8fafc', '#92400e'],
  },
  {
    id: 'doors',
    emoji: '🚪',
    titleKey: 'mat.doors.title',
    descKey: 'mat.doors.desc',
    priceCDF: 16_000,
    unitPack: 1,
    colorSwatches: ['#78350f', '#451a03', '#f8fafc', '#1e293b'],
  },
  {
    id: 'paint',
    emoji: '🎨',
    titleKey: 'mat.paint.title',
    descKey: 'mat.paint.desc',
    priceCDF: 5_500,
    unitPack: 3,
    colorSwatches: ['#faf5ef', '#fef3c7', '#dbeafe', '#d1fae5', '#fde68a', '#e2e8f0', '#fecdd3', '#334155'],
  },
  {
    id: 'decorative_materials',
    emoji: '🌿',
    titleKey: 'mat.decorative_materials.title',
    descKey: 'mat.decorative_materials.desc',
    priceCDF: 13_500,
    unitPack: 3,
    colorSwatches: ['#15803d', '#d97706', '#f8fafc', '#475569'],
  },
];

export const BUILD_ACTION_COSTS = {
  wall: { cdf: 6_500, materialId: 'concrete' as BuildingMaterialId },
  room: { cdf: 32_000, materialId: 'concrete' as BuildingMaterialId },
  resize_room: { cdf: 14_000, materialId: 'concrete' as BuildingMaterialId },
  floor: { cdf: 9_000, materialId: 'tiles' as BuildingMaterialId },
  roof: { cdf: 22_000, materialId: 'roofing_materials' as BuildingMaterialId },
  door: { cdf: 16_000, materialId: 'doors' as BuildingMaterialId },
  window: { cdf: 12_000, materialId: 'glass_windows' as BuildingMaterialId },
  stairs: { cdf: 38_000, materialId: 'wooden_floors' as BuildingMaterialId },
  extension: { cdf: 45_000, materialId: 'concrete' as BuildingMaterialId },
  paint: { cdf: 4_500, materialId: 'paint' as BuildingMaterialId },
  garden: {
    fence: { cdf: 5_500, materialId: 'bricks' as BuildingMaterialId },
    gate: { cdf: 18_000, materialId: 'doors' as BuildingMaterialId },
    palm_tree: { cdf: 8_500, materialId: 'decorative_materials' as BuildingMaterialId },
    flower_bed: { cdf: 4_500, materialId: 'decorative_materials' as BuildingMaterialId },
    pathway: { cdf: 5_000, materialId: 'tiles' as BuildingMaterialId },
    fountain: { cdf: 28_000, materialId: 'decorative_materials' as BuildingMaterialId },
    outdoor_lamp: { cdf: 7_500, materialId: 'decorative_materials' as BuildingMaterialId },
    lawn_patch: { cdf: 4_000, materialId: 'decorative_materials' as BuildingMaterialId },
  } satisfies Record<GardenElementType, { cdf: number; materialId: BuildingMaterialId }>,
};

export interface FurnitureStyleMeta {
  interactType: 'sleep' | 'sit' | 'watch_tv' | 'cook' | 'bathroom' | 'lamp' | 'decor';
  styles: string[];
  colors: string[];
  footprint: [number, number];
}

export const FURNITURE_STYLE_META: Record<string, FurnitureStyleMeta> = {
  furn_bed: { interactType: 'sleep', styles: ['modern_platform', 'canopy_royal', 'wood_classic'], colors: ['#f59e0b', '#0f766e', '#1d4ed8', '#e11d48', '#f8fafc'], footprint: [1.8, 2.2] },
  furn_sofa: { interactType: 'sit', styles: ['sectional_luxe', 'plush_3seat', 'wax_lounge'], colors: ['#b45309', '#1e293b', '#065f46', '#991b1b', '#d6d3d1'], footprint: [2.2, 1.0] },
  furn_chair: { interactType: 'sit', styles: ['armchair', 'dining_chair', 'accent_stool'], colors: ['#78350f', '#1e293b', '#d97706', '#0f766e', '#f8fafc'], footprint: [0.8, 0.8] },
  furn_table: { interactType: 'decor', styles: ['coffee_marble', 'oak_dining', 'console_glass'], colors: ['#78350f', '#f8fafc', '#1e293b', '#b45309'], footprint: [1.4, 1.0] },
  furn_dining: { interactType: 'sit', styles: ['family_set', 'marble_dining'], colors: ['#78350f', '#f1f5f9', '#1e293b'], footprint: [2.2, 1.8] },
  furn_tv: { interactType: 'watch_tv', styles: ['oled_wall', 'media_console'], colors: ['#0f172a', '#334155', '#78350f'], footprint: [1.8, 0.6] },
  furn_wardrobe: { interactType: 'decor', styles: ['double_mirror', 'teak_sliding'], colors: ['#78350f', '#f8fafc', '#334155', '#92400e'], footprint: [1.5, 0.7] },
  furn_fridge: { interactType: 'cook', styles: ['french_door', 'inox_tall'], colors: ['#cbd5e1', '#1e293b', '#f8fafc'], footprint: [0.9, 0.8] },
  furn_stove: { interactType: 'cook', styles: ['gas_range', 'modern_induction'], colors: ['#94a3b8', '#1e293b', '#f8fafc'], footprint: [0.9, 0.8] },
  furn_cabinet: { interactType: 'cook', styles: ['upper_lower_set', 'island_counter'], colors: ['#f8fafc', '#78350f', '#065f46', '#334155'], footprint: [1.8, 0.8] },
  furn_toilet: { interactType: 'bathroom', styles: ['ceramic_modern', 'bidet_combo'], colors: ['#ffffff', '#f1f5f9'], footprint: [0.7, 0.8] },
  furn_shower: { interactType: 'bathroom', styles: ['walkin_glass', 'rain_cabin'], colors: ['#bae6fd', '#f8fafc', '#334155'], footprint: [1.1, 1.1] },
  furn_sink: { interactType: 'bathroom', styles: ['vanity_mirror', 'pedestal'], colors: ['#ffffff', '#78350f', '#334155'], footprint: [0.9, 0.6] },
  furn_lamp: { interactType: 'lamp', styles: ['arc_floor', 'table_brass', 'chandelier'], colors: ['#fde68a', '#f59e0b', '#f8fafc', '#1e293b'], footprint: [0.6, 0.6] },
  furn_curtain: { interactType: 'decor', styles: ['drape_gold', 'sheer_modern', 'kuba_wax'], colors: ['#f59e0b', '#e2e8f0', '#065f46', '#991b1b', '#1d4ed8'], footprint: [1.8, 0.3] },
  furn_carpet: { interactType: 'decor', styles: ['kuba_weave', 'plush_modern', 'emerald_royal'], colors: ['#7c2d12', '#0f2942', '#064e3b', '#d97706'], footprint: [2.8, 2.0] },
  furn_bookshelf: { interactType: 'decor', styles: ['library_teak', 'open_modern'], colors: ['#78350f', '#1e293b', '#f8fafc'], footprint: [1.4, 0.5] },
  furn_decor_pack: { interactType: 'decor', styles: ['kuba_mask_art', 'potted_palms', 'kinshasa_canvas'], colors: ['#d97706', '#16a34a', '#e11d48', '#0284c7'], footprint: [0.8, 0.8] },
  furn_solar: { interactType: 'lamp', styles: ['roof_array', 'battery_wall'], colors: ['#1e3a8a', '#0f172a'], footprint: [1.4, 1.0] },
  furn_ac: { interactType: 'lamp', styles: ['split_inverter'], colors: ['#f8fafc', '#cbd5e1'], footprint: [1.0, 0.4] },
};

export const STARTER_PROPERTY_ID = 'small_room_matonge';

export const STARTER_FURNITURE_IDS = [
  'furn_bed',
  'furn_sofa',
  'furn_tv',
  'furn_table',
  'furn_carpet',
  'furn_stove',
  'furn_fridge',
  'furn_cabinet',
  'furn_toilet',
  'furn_shower',
  'furn_sink',
  'furn_lamp',
];

export function createDefaultHouseDesign(
  propertyId: string,
  housing?: Partial<HousingState>,
): CustomHouseDesign {
  const theme = housing?.interiorTheme || 'warm_terracotta';
  const themeColors =
    theme === 'modern_kinshasa'
      ? { wall: '#f1f5f9', wallMat: 'concrete' as WallMaterialId, floorMat: 'marble_tiles' as FloorMaterialId, floorCol: '#e2e8f0', roof: '#1e293b', roofStyle: 'modern_flat' as RoofStyleId, accent: '#0284c7' }
      : theme === 'royal_emerald'
        ? { wall: '#ecfdf5', wallMat: 'stucco' as WallMaterialId, floorMat: 'wooden_floors' as FloorMaterialId, floorCol: '#92400e', roof: '#065f46', roofStyle: 'hip_tile' as RoofStyleId, accent: '#d97706' }
        : { wall: '#faf5ef', wallMat: 'concrete' as WallMaterialId, floorMat: 'tiles' as FloorMaterialId, floorCol: '#f5f5f4', roof: '#9a3412', roofStyle: 'hip_tile' as RoofStyleId, accent: '#b45309' };

  const tierScale =
    propertyId === 'mansion_fleuve'
      ? { w: 14, d: 11, h: 3.8 }
      : propertyId === 'luxury_villa_gombe'
        ? { w: 12, d: 10, h: 3.6 }
        : propertyId === 'family_house_ngaliema'
          ? { w: 10.6, d: 8.8, h: 3.4 }
          : propertyId === 'apartment_bandal'
            ? { w: 9.8, d: 8.2, h: 3.2 }
            : { w: 9.2, d: 7.8, h: 3.2 };

  const hw = tierScale.w / 2;
  const hd = tierScale.d / 2;
  const rooms = [
    {
      id: 'room_living',
      name: 'Living Room',
      x: -hw * 0.5,
      z: 0,
      width: tierScale.w * 0.5,
      depth: tierScale.d,
      height: tierScale.h,
      wallMaterial: themeColors.wallMat,
      wallColor: themeColors.wall,
      floorMaterial: themeColors.floorMat,
      floorColor: themeColors.floorCol,
    },
    {
      id: 'room_bedroom',
      name: 'Bedroom',
      x: hw * 0.5,
      z: -hd * 0.42,
      width: tierScale.w * 0.5,
      depth: tierScale.d * 0.58,
      height: tierScale.h,
      wallMaterial: themeColors.wallMat,
      wallColor: themeColors.wall,
      floorMaterial: 'wooden_floors' as FloorMaterialId,
      floorColor: '#a16207',
    },
    {
      id: 'room_kitchen',
      name: 'Kitchen',
      x: hw * 0.27,
      z: hd * 0.58,
      width: tierScale.w * 0.27,
      depth: tierScale.d * 0.42,
      height: tierScale.h,
      wallMaterial: 'concrete' as WallMaterialId,
      wallColor: '#fefce8',
      floorMaterial: 'tiles' as FloorMaterialId,
      floorColor: '#f1f5f9',
    },
    {
      id: 'room_bathroom',
      name: 'Bathroom',
      x: hw * 0.77,
      z: hd * 0.58,
      width: tierScale.w * 0.23,
      depth: tierScale.d * 0.42,
      height: tierScale.h,
      wallMaterial: 'concrete' as WallMaterialId,
      wallColor: '#f0f9ff',
      floorMaterial: 'tiles' as FloorMaterialId,
      floorColor: '#dbeafe',
    },
  ];

  // Auto-place furniture the player owns (starter home includes essentials)
  const ownedIds =
    housing?.furnitureIds && housing.furnitureIds.length > 0
      ? housing.furnitureIds
      : STARTER_FURNITURE_IDS;
  const furniture: PlacedFurnitureItem[] = [];
  const defaultSpots: Record<string, { x: number; z: number; rotY: number }> = {
    furn_bed: { x: hw * 0.54, z: -hd * 0.62, rotY: 0 },
    furn_wardrobe: { x: hw * 0.84, z: -hd * 0.62, rotY: -Math.PI / 2 },
    furn_sofa: { x: -hw * 0.76, z: -hd * 0.18, rotY: Math.PI / 2 },
    furn_tv: { x: -hw * 0.14, z: -hd * 0.18, rotY: -Math.PI / 2 },
    furn_table: { x: -hw * 0.46, z: -hd * 0.18, rotY: 0 },
    furn_carpet: { x: -hw * 0.48, z: -hd * 0.18, rotY: 0 },
    furn_chair: { x: -hw * 0.72, z: hd * 0.46, rotY: 0.4 },
    furn_dining: { x: -hw * 0.52, z: -hd * 0.72, rotY: 0 },
    furn_fridge: { x: hw * 0.14, z: hd * 0.8, rotY: Math.PI },
    furn_stove: { x: hw * 0.36, z: hd * 0.8, rotY: Math.PI },
    furn_cabinet: { x: hw * 0.36, z: hd * 0.28, rotY: 0 },
    furn_toilet: { x: hw * 0.85, z: hd * 0.76, rotY: -Math.PI / 2 },
    furn_shower: { x: hw * 0.84, z: hd * 0.34, rotY: 0 },
    furn_sink: { x: hw * 0.64, z: hd * 0.82, rotY: Math.PI },
    furn_lamp: { x: -hw * 0.84, z: -hd * 0.78, rotY: 0 },
    furn_curtain: { x: -hw * 0.52, z: -hd + 0.16, rotY: 0 },
    furn_bookshelf: { x: -hw * 0.84, z: hd * 0.28, rotY: Math.PI / 2 },
    furn_decor_pack: { x: -hw * 0.82, z: hd * 0.76, rotY: 0 },
  };
  ownedIds.forEach((fid, idx) => {
    const spot = defaultSpots[fid];
    if (!spot) return;
    const meta = FURNITURE_STYLE_META[fid];
    furniture.push({
      id: `placed_${fid}_${idx}`,
      itemId: fid,
      x: spot.x,
      y: 0,
      z: spot.z,
      rotY: spot.rotY,
      color: meta?.colors[0] || themeColors.accent,
      style: meta?.styles[0] || 'standard',
      isOn: true,
    });
  });

  const bathSplitX = hw * 0.54;
  const bathKitchenZ = hd * 0.16;

  return {
    propertyId,
    updatedAt: Date.now(),
    exteriorWallMaterial: themeColors.wallMat,
    exteriorWallColor: themeColors.wall,
    floorMaterial: themeColors.floorMat,
    floorColor: themeColors.floorCol,
    roofStyle: themeColors.roofStyle,
    roofColor: themeColors.roof,
    porchColor: '#cbd5e1',
    rooms,
    walls: [
      // Living Room <-> Bedroom divider with generous open doorway
      { id: 'w_div_bed', x1: 0, z1: -hd, x2: 0, z2: -hd * 0.3, height: tierScale.h, material: themeColors.wallMat, color: themeColors.wall },
      // Living Room <-> Kitchen divider with generous archway
      { id: 'w_div_kitchen', x1: 0, z1: hd * 0.56, x2: 0, z2: hd, height: tierScale.h, material: themeColors.wallMat, color: themeColors.wall },
      // Bedroom <-> Kitchen/Bathroom wall with central doorway
      { id: 'w_div_horiz_l', x1: 0, z1: bathKitchenZ, x2: hw * 0.22, z2: bathKitchenZ, height: tierScale.h, material: themeColors.wallMat, color: themeColors.wall },
      { id: 'w_div_horiz_r', x1: hw * 0.54, z1: bathKitchenZ, x2: hw, z2: bathKitchenZ, height: tierScale.h, material: themeColors.wallMat, color: themeColors.wall },
      // Kitchen <-> Bathroom divider with bathroom entry
      { id: 'w_div_bath', x1: bathSplitX, z1: bathKitchenZ + hd * 0.34, x2: bathSplitX, z2: hd, height: tierScale.h, material: 'concrete', color: '#f8fafc' },
    ],
    openings: [
      { id: 'open_front_door', type: 'door', x: -hw * 0.44, z: hd, rotY: 0, style: 'modern_wood', color: '#78350f', isOpen: false },
      { id: 'open_win_front', type: 'window', x: -hw * 0.76, z: hd, rotY: 0, style: 'panoramic', color: '#1e293b' },
      { id: 'open_win_back', type: 'window', x: -hw * 0.42, z: -hd, rotY: Math.PI, style: 'panoramic', color: '#1e293b' },
      { id: 'open_win_bed', type: 'window', x: hw * 0.54, z: -hd, rotY: Math.PI, style: 'panoramic', color: '#1e293b' },
    ],
    extensions: [
      { id: 'ext_porch', type: 'porch', x: -hw * 0.44, z: hd + 1.15, width: 3.4, depth: 2.1, rotY: 0, color: '#e2e8f0' },
    ],
    garden: [
      { id: 'g_path_1', type: 'pathway', x: -hw * 0.44, z: hd + 3.2, rotY: 0, color: '#cbd5e1' },
      { id: 'g_palm_1', type: 'palm_tree', x: -hw - 1.5, z: hd + 2.4, rotY: 0, color: '#15803d' },
      { id: 'g_flower_1', type: 'flower_bed', x: hw - 1.2, z: hd + 1.8, rotY: 0, color: '#f43f5e' },
      { id: 'g_fence_l', type: 'fence', x: -hw - 1.4, z: hd + 4.4, rotY: 0, color: '#d6d3d1' },
      { id: 'g_gate_main', type: 'gate', x: -hw * 0.44, z: hd + 4.4, rotY: 0, color: '#1e293b', isOpen: false },
      { id: 'g_fence_r', type: 'fence', x: hw + 0.4, z: hd + 4.4, rotY: 0, color: '#d6d3d1' },
    ],
    furniture,
  };
}

export const MISSIONS: MissionDefinition[] = [
  { id: 'mission_first_shift', emoji: '💼', titleKey: 'mission.first_shift.title', descKey: 'mission.first_shift.desc', rewardCDF: 15_000, rewardRep: 20 },
  { id: 'mission_local_meal', emoji: '🍲', titleKey: 'mission.local_meal.title', descKey: 'mission.local_meal.desc', rewardCDF: 10_000, rewardRep: 15 },
  { id: 'mission_rent_room', emoji: '🏠', titleKey: 'mission.rent_room.title', descKey: 'mission.rent_room.desc', rewardCDF: 25_000, rewardRep: 35 },
  { id: 'mission_buy_vehicle', emoji: '🏍️', titleKey: 'mission.buy_vehicle.title', descKey: 'mission.buy_vehicle.desc', rewardCDF: 35_000, rewardRep: 50 },
  { id: 'mission_open_biz', emoji: '🏪', titleKey: 'mission.open_biz.title', descKey: 'mission.open_biz.desc', rewardCDF: 60_000, rewardRep: 80 },
  { id: 'mission_explore_drc', emoji: '🇨🇩', titleKey: 'mission.explore_drc.title', descKey: 'mission.explore_drc.desc', rewardCDF: 100_000, rewardRep: 150 },
];

export function formatCDF(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} CDF`;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getRealTimeOfDay(mode: 'local' | 'kinshasa' = 'local', now = new Date()): number {
  if (mode === 'kinshasa') {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Kinshasa',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '12') % 24;
      const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
      const s = Number(parts.find((p) => p.type === 'second')?.value ?? '0');
      return h + m / 60 + s / 3600;
    } catch {
      const utcH = (now.getUTCHours() + 1) % 24;
      return utcH + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    }
  }
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getClientCalendarInfo(
  mode: 'local' | 'kinshasa' = 'local',
  now = new Date(),
): { hour: number; dayOfWeek: number; dateKey: string } {
  const hour = getRealTimeOfDay(mode, now);
  if (mode === 'kinshasa') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Kinshasa',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
      }).formatToParts(now);
      const yr = parts.find((p) => p.type === 'year')?.value ?? String(now.getUTCFullYear());
      const mo = parts.find((p) => p.type === 'month')?.value ?? String(now.getUTCMonth() + 1).padStart(2, '0');
      const da = parts.find((p) => p.type === 'day')?.value ?? String(now.getUTCDate()).padStart(2, '0');
      const wd = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
      return {
        hour,
        dayOfWeek: WEEKDAY_MAP[wd] ?? now.getUTCDay(),
        dateKey: `${yr}-${mo}-${da}`,
      };
    } catch {
      const wat = new Date(now.getTime() + 3600_000);
      const yr = wat.getUTCFullYear();
      const mo = String(wat.getUTCMonth() + 1).padStart(2, '0');
      const da = String(wat.getUTCDate()).padStart(2, '0');
      return { hour, dayOfWeek: wat.getUTCDay(), dateKey: `${yr}-${mo}-${da}` };
    }
  }
  const yr = now.getFullYear();
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const da = String(now.getDate()).padStart(2, '0');
  return {
    hour,
    dayOfWeek: now.getDay(),
    dateKey: `${yr}-${mo}-${da}`,
  };
}

export function formatWorkDaysLabel(workDays: number[]): string {
  const key = [...workDays].sort((a, b) => a - b).join(',');
  if (key === '1,2,3,4,5') return 'Mon–Fri · Rest Sat–Sun';
  if (key === '1,2,3,4,5,6') return 'Mon–Sat · Rest Sun';
  if (key === '0,2,3,4,5,6') return 'Tue–Sun · Rest Mon';
  const workStr = workDays.map((d) => WEEKDAY_SHORT[d] || '').join(', ');
  const restDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !workDays.includes(d));
  const restStr = restDays.map((d) => WEEKDAY_SHORT[d] || '').join(', ');
  return restStr ? `${workStr} · Rest ${restStr}` : workStr;
}

export function formatShiftHour(hour: number): string {
  const h = Math.max(0, Math.min(24, Math.floor(hour)));
  return `${String(h).padStart(2, '0')}:00`;
}

export function getAcceptedWorkBuildings(loc: BuildingType): BuildingType[] {
  if (loc === 'school') return ['school', 'university', 'office'];
  if (loc === 'shopping_center') return ['shopping_center', 'supermarket', 'market'];
  if (loc === 'housing') return ['housing', 'residential_house'];
  if (loc === 'mine_hub') return ['mine_hub', 'office', 'gas_station'];
  return [loc];
}

export const RIDE_TIERS: RideTierDefinition[] = [
  {
    id: 'moto_wewa',
    modelId: 'moto_wewa',
    emoji: '🏍️',
    titleKey: 'ride.tier_moto',
    descKey: 'ride.tier_moto_desc',
    baseFareCDF: 2_500,
    per10mCDF: 250,
    cruiseSpeed: 10.5,
    color: '#dc2626',
  },
  {
    id: 'taxi_kinshasa',
    modelId: 'taxi_kinshasa',
    emoji: '🚕',
    titleKey: 'ride.tier_taxi',
    descKey: 'ride.tier_taxi_desc',
    baseFareCDF: 5_000,
    per10mCDF: 400,
    cruiseSpeed: 9.2,
    color: '#eab308',
  },
  {
    id: 'sedan_gombe',
    modelId: 'sedan_gombe',
    emoji: '🚗',
    titleKey: 'ride.tier_sedan',
    descKey: 'ride.tier_sedan_desc',
    baseFareCDF: 10_000,
    per10mCDF: 650,
    cruiseSpeed: 11.2,
    color: '#0f172a',
  },
];

export function getLandmarkEntranceCoords(lm: {
  type: BuildingType;
  x: number;
  z: number;
}): { x: number; z: number } {
  if (lm.type === 'park') return { x: lm.x, z: lm.z + 8.8 };
  if (lm.type === 'stadium') return { x: lm.x, z: lm.z + 6.4 };
  if (lm.type === 'marina') return { x: lm.x, z: lm.z + 3.2 };
  if (lm.type === 'airport') return { x: lm.x, z: lm.z - 9.2 };
  if (Math.abs(lm.z) <= 15) {
    return { x: lm.x, z: lm.z + (lm.z < 0 ? 5.6 : -5.6) };
  }
  const doorOffset = lm.z < 0 ? 7.6 : -7.6;
  return { x: lm.x, z: lm.z + doorOffset };
}

export interface JobTaskDef {
  id: string;
  emoji: string;
  labelKey: string;
  pose: 'work_drive' | 'work_service' | 'work_craft' | 'work_resource' | 'cook' | 'clean' | 'carry_bag';
}

export const JOB_TASKS_BY_ID: Record<string, JobTaskDef[]> = {
  shop_worker: [
    { id: 't1', emoji: '📦', labelKey: 'job_task.restock_aisles', pose: 'carry_bag' },
    { id: 't2', emoji: '🧹', labelKey: 'job_task.sweep_store', pose: 'clean' },
    { id: 't3', emoji: '💳', labelKey: 'job_task.assist_cashier', pose: 'work_service' },
  ],
  restaurant_worker: [
    { id: 't1', emoji: '🍳', labelKey: 'job_task.cook_fufu_grill', pose: 'cook' },
    { id: 't2', emoji: '🍽️', labelKey: 'job_task.serve_tables', pose: 'work_service' },
    { id: 't3', emoji: '🧽', labelKey: 'job_task.clean_kitchen', pose: 'clean' },
  ],
  farmer: [
    { id: 't1', emoji: '🌱', labelKey: 'job_task.plant_cassava', pose: 'work_resource' },
    { id: 't2', emoji: '🧺', labelKey: 'job_task.harvest_crates', pose: 'carry_bag' },
    { id: 't3', emoji: '🚚', labelKey: 'job_task.load_produce', pose: 'work_service' },
  ],
  security_guard: [
    { id: 't1', emoji: '🔦', labelKey: 'job_task.patrol_gate', pose: 'work_service' },
    { id: 't2', emoji: '🪪', labelKey: 'job_task.check_visitors', pose: 'work_service' },
    { id: 't3', emoji: '🎥', labelKey: 'job_task.inspect_cameras', pose: 'work_service' },
  ],
  delivery_driver: [
    { id: 't1', emoji: '📦', labelKey: 'job_task.load_parcels', pose: 'carry_bag' },
    { id: 't2', emoji: '🚐', labelKey: 'job_task.drive_boulevard', pose: 'work_drive' },
    { id: 't3', emoji: '✍️', labelKey: 'job_task.deliver_customer', pose: 'work_service' },
  ],
  taxi_driver: [
    { id: 't1', emoji: '🚕', labelKey: 'job_task.pickup_passenger', pose: 'work_drive' },
    { id: 't2', emoji: '🛣️', labelKey: 'job_task.drive_route', pose: 'work_drive' },
    { id: 't3', emoji: '💵', labelKey: 'job_task.collect_fare', pose: 'work_service' },
  ],
  construction_worker: [
    { id: 't1', emoji: '🧱', labelKey: 'job_task.mix_concrete', pose: 'work_resource' },
    { id: 't2', emoji: '🔨', labelKey: 'job_task.build_framing', pose: 'work_craft' },
    { id: 't3', emoji: '🦺', labelKey: 'job_task.site_inspection', pose: 'work_service' },
  ],
  mechanic: [
    { id: 't1', emoji: '🔍', labelKey: 'job_task.inspect_engine', pose: 'work_craft' },
    { id: 't2', emoji: '🔧', labelKey: 'job_task.tune_brakes', pose: 'work_craft' },
    { id: 't3', emoji: '🛢️', labelKey: 'job_task.change_oil', pose: 'work_resource' },
  ],
  bus_driver: [
    { id: 't1', emoji: '🚌', labelKey: 'job_task.board_commuters', pose: 'work_service' },
    { id: 't2', emoji: '🛣️', labelKey: 'job_task.drive_transco', pose: 'work_drive' },
    { id: 't3', emoji: '⛽', labelKey: 'job_task.depot_check', pose: 'work_craft' },
  ],
  miner: [
    { id: 't1', emoji: '⛏️', labelKey: 'job_task.drill_ore', pose: 'work_resource' },
    { id: 't2', emoji: '🪨', labelKey: 'job_task.sort_minerals', pose: 'work_craft' },
    { id: 't3', emoji: '🚛', labelKey: 'job_task.haul_crates', pose: 'carry_bag' },
  ],
  oil_refinery: [
    { id: 't1', emoji: '🛢️', labelKey: 'job_task.check_valves', pose: 'work_craft' },
    { id: 't2', emoji: '📊', labelKey: 'job_task.monitor_pressure', pose: 'work_service' },
    { id: 't3', emoji: '🧪', labelKey: 'job_task.quality_test', pose: 'work_resource' },
  ],
  teacher: [
    { id: 't1', emoji: '📝', labelKey: 'job_task.prepare_board', pose: 'work_service' },
    { id: 't2', emoji: '📚', labelKey: 'job_task.teach_class', pose: 'work_service' },
    { id: 't3', emoji: '✅', labelKey: 'job_task.grade_papers', pose: 'work_service' },
  ],
  office_worker: [
    { id: 't1', emoji: '💻', labelKey: 'job_task.process_reports', pose: 'work_service' },
    { id: 't2', emoji: '📞', labelKey: 'job_task.client_meeting', pose: 'work_service' },
    { id: 't3', emoji: '📁', labelKey: 'job_task.file_accounts', pose: 'work_service' },
  ],
  doctor: [
    { id: 't1', emoji: '🩺', labelKey: 'job_task.examine_patient', pose: 'work_service' },
    { id: 't2', emoji: '💊', labelKey: 'job_task.prepare_treatment', pose: 'work_craft' },
    { id: 't3', emoji: '📋', labelKey: 'job_task.ward_rounds', pose: 'work_service' },
  ],
  business_manager: [
    { id: 't1', emoji: '📈', labelKey: 'job_task.review_ledger', pose: 'work_service' },
    { id: 't2', emoji: '🤝', labelKey: 'job_task.staff_briefing', pose: 'work_service' },
    { id: 't3', emoji: '💼', labelKey: 'job_task.approve_contracts', pose: 'work_service' },
  ],
  pilot: [
    { id: 't1', emoji: '🛩️', labelKey: 'job_task.preflight_check', pose: 'work_craft' },
    { id: 't2', emoji: '✈️', labelKey: 'job_task.fly_charter', pose: 'work_drive' },
    { id: 't3', emoji: '📡', labelKey: 'job_task.log_landing', pose: 'work_service' },
  ],
};

export function getShopItemsForStore(buildingType: BuildingType): ShopItemDefinition[] {
  switch (buildingType) {
    case 'clothing_store':
    case 'shop':
      return SHOP_ITEMS.filter((i) => i.category === 'fashion');
    case 'electronics_shop':
      return SHOP_ITEMS.filter((i) => i.category === 'electronics' || i.id === 'furn_tv');
    case 'furniture_shop':
      return SHOP_ITEMS.filter((i) => i.category === 'furniture');
    case 'supermarket':
      return SHOP_ITEMS.filter(
        (i) => i.category === 'food' || i.category === 'drink' || i.category === 'vehicle_supply',
      );
    case 'market':
      return SHOP_ITEMS.filter(
        (i) => i.category === 'food' || i.category === 'drink' || i.category === 'fashion',
      );
    case 'shopping_center':
      return SHOP_ITEMS.filter((i) => i.category !== 'furniture').slice(0, 14);
    default:
      return SHOP_ITEMS.filter((i) => i.category === 'food' || i.category === 'drink');
  }
}

export function calculateRideFare(
  tierId: RideTierId,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  priceMultiplier = 1,
): number {
  const tier = RIDE_TIERS.find((r) => r.id === tierId) || RIDE_TIERS[1];
  const dist = Math.abs(toX - fromX) + Math.abs(toZ - fromZ);
  const raw = (tier.baseFareCDF + (dist / 10) * tier.per10mCDF) * priceMultiplier;
  return Math.max(1_500, Math.round(raw / 500) * 500);
}

export const SKY_CHARTER_ROUTES: SkyCharterContract[] = [
  {
    id: 'charter_kin_mat',
    emoji: '⚓',
    titleKey: 'charter.kin_mat',
    fromCityId: 'kinshasa',
    toCityId: 'matadi',
    payoutCDF: 950_000,
    energyCost: 10,
    repGain: 8,
    flightTimeLabel: '35 min',
  },
  {
    id: 'charter_kin_lub',
    emoji: '⛏️',
    titleKey: 'charter.kin_lub',
    fromCityId: 'kinshasa',
    toCityId: 'lubumbashi',
    payoutCDF: 2_100_000,
    energyCost: 14,
    repGain: 15,
    flightTimeLabel: '1h 45m',
  },
  {
    id: 'charter_gom_kin',
    emoji: '🌋',
    titleKey: 'charter.gom_kin',
    fromCityId: 'goma',
    toCityId: 'kinshasa',
    payoutCDF: 2_450_000,
    energyCost: 15,
    repGain: 18,
    flightTimeLabel: '2h 05m',
  },
  {
    id: 'charter_lub_gom',
    emoji: '💎',
    titleKey: 'charter.lub_gom',
    fromCityId: 'lubumbashi',
    toCityId: 'goma',
    payoutCDF: 1_800_000,
    energyCost: 12,
    repGain: 14,
    flightTimeLabel: '1h 20m',
  },
  {
    id: 'charter_kis_kin',
    emoji: '🚢',
    titleKey: 'charter.kis_kin',
    fromCityId: 'kisangani',
    toCityId: 'kinshasa',
    payoutCDF: 1_950_000,
    energyCost: 12,
    repGain: 14,
    flightTimeLabel: '1h 30m',
  },
  {
    id: 'charter_mbu_lub',
    emoji: '👑',
    titleKey: 'charter.mbu_lub',
    fromCityId: 'mbuji_mayi',
    toCityId: 'lubumbashi',
    payoutCDF: 1_450_000,
    energyCost: 10,
    repGain: 12,
    flightTimeLabel: '55 min',
  },
];

export const TENANT_NAMES = [
  'Chantal Mbuyi',
  'Patrice Kabila Jr.',
  'Espérance Lumumba',
  'Blaise Tshisekedi',
  'Grace Ngalula',
  'Fiston Mukendi',
  'Divine Kasongo',
  'Trésor Ilunga',
];




