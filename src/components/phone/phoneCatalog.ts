import type { CityId, PhoneWallpaperId } from '../../shared/types';
import type { CongoTrackId } from '../../engine/audioEngine';

export type AllPhoneAppId =
  | 'home'
  | 'messages'
  | 'mobile_money'
  | 'social'
  | 'maps'
  | 'taxi'
  | 'market'
  | 'music'
  | 'football'
  | 'games'
  | 'jobs'
  | 'real_estate'
  | 'garage'
  | 'fashion'
  | 'camera'
  | 'calendar'
  | 'radio'
  | 'weather'
  | 'friends'
  | 'business'
  | 'food_delivery'
  | 'nightlife'
  | 'news'
  | 'emergency'
  | 'notifications'
  | 'rankings'
  | 'missions'
  | 'settings'
  | 'tutorial'
  | 'admin';

export function normalizePhoneAppId(raw?: string): AllPhoneAppId {
  switch (raw) {
    case 'chat':
      return 'messages';
    case 'bank':
      return 'mobile_money';
    case 'gist':
      return 'social';
    case 'map':
      return 'maps';
    case 'ride':
      return 'taxi';
    case 'shop':
      return 'market';
    case 'housing':
      return 'real_estate';
    case 'vehicles':
      return 'garage';
    case 'contacts':
      return 'friends';
    case 'businesses':
      return 'business';
    default:
      return (raw as AllPhoneAppId) || 'home';
  }
}

export interface WallpaperTheme {
  id: PhoneWallpaperId;
  label: string;
  screenClass: string;
  swatchClass: string;
}

export const PHONE_WALLPAPERS: WallpaperTheme[] = [
  {
    id: 'congo_emerald',
    label: 'Congo Emerald',
    screenClass: 'bg-gradient-to-b from-emerald-950/95 via-teal-950/80 to-slate-950',
    swatchClass: 'bg-gradient-to-br from-emerald-400 via-teal-600 to-slate-950',
  },
  {
    id: 'kinshasa_gold',
    label: 'Kinshasa Gold',
    screenClass: 'bg-gradient-to-b from-amber-950/90 via-stone-950 to-slate-950',
    swatchClass: 'bg-gradient-to-br from-yellow-400 via-amber-600 to-stone-950',
  },
  {
    id: 'fleuve_night',
    label: 'Fleuve Night',
    screenClass: 'bg-gradient-to-b from-indigo-950 via-slate-950 to-slate-950',
    swatchClass: 'bg-gradient-to-br from-sky-500 via-indigo-700 to-slate-950',
  },
  {
    id: 'lava_kivu',
    label: 'Lava Kivu',
    screenClass: 'bg-gradient-to-b from-rose-950/90 via-purple-950/60 to-slate-950',
    swatchClass: 'bg-gradient-to-br from-rose-500 via-fuchsia-700 to-slate-950',
  },
];

export interface NpcContactDef {
  id: string;
  name: string;
  role: string;
  emoji: string;
  city: string;
  accentBg: string;
  greeting: string;
  quickPrompts: string[];
}

export const NPC_CONTACTS: NpcContactDef[] = [
  {
    id: 'mama_solange',
    name: 'Mama Solange',
    role: 'Family',
    emoji: '👩🏾‍🍳',
    city: 'Matonge, Kinshasa',
    accentBg: 'bg-amber-500/20 text-amber-300',
    greeting: 'Mbote mwana na ngai! How is life treating you today? Remember to eat well and rest.',
    quickPrompts: ['Hi Mama, how are you?', 'Any advice for saving money?', 'Coming home soon!'],
  },
  {
    id: 'tonton_koffi',
    name: 'Tonton Koffi',
    role: 'Business & Property',
    emoji: '👨🏾‍💼',
    city: 'Gombe, Kinshasa',
    accentBg: 'bg-emerald-500/20 text-emerald-300',
    greeting: 'Mbote! Real estate and co-op businesses build lasting wealth across DRC.',
    quickPrompts: ['How do I earn passive rent?', 'Which business grows fastest?'],
  },
  {
    id: 'coach_kabongo',
    name: 'Coach Kabongo',
    role: 'Stadium Coach',
    emoji: '⚽',
    city: 'Stade des Martyrs',
    accentBg: 'bg-sky-500/20 text-sky-300',
    greeting: 'Big Linafoot fixtures this week! Hit the gym or test your predictions.',
    quickPrompts: ['Any football prediction tips?', 'Ready for stadium training!'],
  },
  {
    id: 'inspecteur_ilunga',
    name: 'Inspecteur Ilunga',
    role: '112 Traffic & Safety',
    emoji: '🚓',
    city: 'Boulevard 30 Juin',
    accentBg: 'bg-blue-500/20 text-blue-300',
    greeting: 'Drive steady past radar cameras and call 112 whenever you need help.',
    quickPrompts: ['Road conditions check', 'Thank you officer!'],
  },
  {
    id: 'agent_mbemba',
    name: 'Agent Mbemba',
    role: 'Career & Shifts',
    emoji: '💼',
    city: 'Kinshasa Labor Hub',
    accentBg: 'bg-indigo-500/20 text-indigo-300',
    greeting: 'New work shifts open daily. Report to your workplace on time for full CDF pay.',
    quickPrompts: ['Where do I clock in?', 'Any high-paying jobs open?'],
  },
];

export interface RestaurantMenuItem {
  id: string;
  restaurantName: string;
  district: string;
  itemName: string;
  emoji: string;
  description: string;
  priceCDF: number;
  energyGain: number;
  hungerGain: number;
  etaSec: number;
}

export const RESTAURANT_MENU: RestaurantMenuItem[] = [
  {
    id: 'fd_pondu_royal',
    restaurantName: 'Mama Makemba Kitchen',
    district: 'Matonge',
    itemName: 'Fufu & Pondu Saka-Saka Royal',
    emoji: '🍲',
    description: 'Slow-cooked cassava leaves, palm stew, and warm fufu',
    priceCDF: 9_500,
    energyGain: 34,
    hungerGain: 72,
    etaSec: 10,
  },
  {
    id: 'fd_brochette_plate',
    restaurantName: 'Chez Ntemba Grill',
    district: 'Gombe',
    itemName: 'Kinshasa Beef Brochettes & Makemba',
    emoji: '🍢',
    description: 'Charcoal-spiced beef skewers with sweet fried plantains',
    priceCDF: 13_500,
    energyGain: 40,
    hungerGain: 82,
    etaSec: 12,
  },
  {
    id: 'fd_liboke_fish',
    restaurantName: 'Fleuve Congo Bistro',
    district: 'Ngaliema',
    itemName: 'Liboke ya Mbisi & Chikwangue',
    emoji: '🐟',
    description: 'River captain fish steamed in banana leaves with spices',
    priceCDF: 15_000,
    energyGain: 42,
    hungerGain: 86,
    etaSec: 14,
  },
  {
    id: 'fd_poulet_mayo',
    restaurantName: 'Matonge Express',
    district: 'Kalamu',
    itemName: 'Poulet Mayo & Alloco Platter',
    emoji: '🍗',
    description: 'Flame-roasted Kinshasa chicken tossed in classic herb mayo',
    priceCDF: 14_000,
    energyGain: 38,
    hungerGain: 80,
    etaSec: 11,
  },
  {
    id: 'fd_mango_smoothie',
    restaurantName: 'Gombe Fresh Bar',
    district: 'Gombe',
    itemName: 'Tropical Mango & Tangawisi Combo',
    emoji: '🥭',
    description: 'Chilled Kinshasa mango juice & spiced ginger booster',
    priceCDF: 5_500,
    energyGain: 26,
    hungerGain: 38,
    etaSec: 7,
  },
];

export interface RadioStationDef {
  id: string;
  freq: string;
  name: string;
  tagline: string;
  genre: string;
  trackId: CongoTrackId;
  colorClass: string;
  showHost: string;
}

export const CONGO_RADIO_STATIONS: RadioStationDef[] = [
  {
    id: 'radio_gombe',
    freq: '98.4 FM',
    name: 'Radio Gombe Classic',
    tagline: 'Golden Kinshasa Rumba & Evening Boulevard Vibes',
    genre: 'Rumba Ya Mboka',
    trackId: 'rumba',
    colorClass: 'from-amber-500 to-orange-600',
    showHost: 'DJ Papito',
  },
  {
    id: 'radio_matonge',
    freq: '101.2 FM',
    name: 'Matonge Hits Live',
    tagline: 'Non-stop Electric Soukous & Guitar Sebene',
    genre: 'Soukous',
    trackId: 'soukous',
    colorClass: 'from-rose-500 to-pink-600',
    showHost: 'MC Chérie',
  },
  {
    id: 'radio_fleuve',
    freq: '104.8 FM',
    name: 'Fleuve Groove Club',
    tagline: 'High-Tempo Ndombolo Nightlife & Party Mixes',
    genre: 'Ndombolo',
    trackId: 'ndombolo',
    colorClass: 'from-fuchsia-500 to-purple-700',
    showHost: 'DJ Koko',
  },
  {
    id: 'radio_kivu',
    freq: '92.6 FM',
    name: 'Kivu Acoustic FM',
    tagline: 'Peaceful Likembe Mbira Melodies by the Lake',
    genre: 'Acoustic Likembe',
    trackId: 'likembe',
    colorClass: 'from-teal-500 to-emerald-600',
    showHost: 'Aline B.',
  },
  {
    id: 'radio_katanga',
    freq: '96.0 FM',
    name: 'Katanga Hope 96',
    tagline: 'Warm Morning Choir Harmonies & City Blessings',
    genre: 'Congo Gospel',
    trackId: 'gospel',
    colorClass: 'from-sky-500 to-indigo-600',
    showHost: 'Pasteur Banza',
  },
];

export const DRC_BIRTHDAYS_EVENTS = [
  { id: 'ev_1', dayOffset: 0, title: 'Linafoot Matchday Kickoff', time: '16:30', category: 'event' as const, note: 'Check Football Predictions before kickoff!' },
  { id: 'ev_2', dayOffset: 1, title: "Mama Solange's Birthday 🎂", time: '18:00', category: 'birthday' as const, note: 'Send a warm message or Mobile Money gift.' },
  { id: 'ev_3', dayOffset: 2, title: 'Gombe Entrepreneurs Market', time: '10:00', category: 'event' as const, note: 'Extra shopper foot traffic for local shops.' },
  { id: 'ev_4', dayOffset: 3, title: 'Matonge Nightlife Rumba Festival', time: '21:00', category: 'event' as const, note: 'Chez Ntemba VIP lounge opens late.' },
  { id: 'ev_5', dayOffset: 5, title: "Coach Kabongo's Birthday 🎂", time: '14:00', category: 'birthday' as const, note: 'Stadium workout bonuses all afternoon.' },
];

export const CITY_WEATHER_DATA: Record<
  CityId,
  { tempBase: number; humidity: number; windKmh: number; advisory: string }
> = {
  kinshasa: { tempBase: 31, humidity: 68, windKmh: 12, advisory: 'Warm Congo River breeze along Boulevard du 30 Juin.' },
  lubumbashi: { tempBase: 26, humidity: 52, windKmh: 16, advisory: 'Crisp highland air across Katanga avenues.' },
  goma: { tempBase: 23, humidity: 71, windKmh: 14, advisory: 'Fresh Lake Kivu mist and cool evening skies.' },
  kisangani: { tempBase: 30, humidity: 78, windKmh: 9, advisory: 'Lush equatorial sky above the Tshopo riverfront.' },
  matadi: { tempBase: 32, humidity: 74, windKmh: 18, advisory: 'Bright Atlantic port gusts near the suspension bridge.' },
  mbuji_mayi: { tempBase: 28, humidity: 58, windKmh: 13, advisory: 'Warm diamond-basin breeze across Kasai avenues.' },
};
