import { useEffect, useState } from 'react';
import {
  BUSINESS_TYPES,
  CITIES,
  JOBS,
  MISSIONS,
  PROPERTIES,
  RIDE_TIERS,
  SHIFT_DURATION_MS,
  SHOP_ITEMS,
  SKY_CHARTER_ROUTES,
  calculateRideFare,
  formatCDF,
  formatDuration,
  formatShiftHour,
  formatWorkDaysLabel,
  getAcceptedWorkBuildings,
  getClientCalendarInfo,
  getLandmarkEntranceCoords,
} from '../shared/gameData';
import type {
  ActiveRideRequest,
  ChatMessage,
  GistPost,
  GraphicsQuality,
  HousePartyInvite,
  LanguageMeta,
  PhoneWallpaperId,
  PlayerNotification,
  PlayerProfile,
  PublicPlayerSummary,
  RideLookMode,
  RideTierId,
  RideTrafficState,
  WorldEnvironmentState,
} from '../shared/types';
import CityMapView from './CityMapView';
import CongoRadioPanel from './CongoRadioPanel';
import FootballPredictionsApp from './FootballPredictionsApp';
import type { CameraMode } from './CongoWorldCanvas';
import type { ModalTab } from './GameModals';
import RankingBoard from './RankingBoard';
import { GAME_VERSION } from '../shared/gameVersion';
import { CURRENT_SAVE_SCHEMA_VERSION } from '../shared/saveMigration';
import {
  auth as firebaseAuth,
  listCloudBackups,
  type CloudBackupSummaryItem,
} from '../services/firebasePersistence';
import {
  PHONE_WALLPAPERS,
  normalizePhoneAppId,
  type AllPhoneAppId,
} from './phone/phoneCatalog';
import {
  CongoNewsApp,
  CongoSocialApp,
  FriendsApp,
  MessagesApp,
  NightlifeApp,
} from './phone/PhoneCommsApps';
import {
  CarGarageControls,
  FashionStoreApp,
  FoodDeliveryApp,
  MobileMoneyApp,
} from './phone/PhoneCommerceApps';
import {
  CalendarApp,
  CameraGalleryApp,
  CongoRadioApp,
  PoliceEmergencyApp,
  WeatherApp,
} from './phone/PhoneUtilityApps';
import CongoGamesApp from './phone/CongoGamesApp';

export type PhoneAppId = AllPhoneAppId | 'home';

interface CongoPhoneProps {
  isOpen: boolean;
  initialApp?: string;
  player: PlayerProfile;
  world: WorldEnvironmentState;
  remotePlayers: PublicPlayerSummary[];
  chatMessages: ChatMessage[];
  gists?: GistPost[];
  notifications: PlayerNotification[];
  incomingPartyInvite?: HousePartyInvite | null;
  languages: LanguageMeta[];
  insidePropertyId: string | null;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  clockMode: 'local' | 'kinshasa';
  shiftRemainingMs?: number;
  calendarInfo?: { hour: number; dayOfWeek: number; dateKey: string };
  showTouchPad: boolean;
  audioMuted: boolean;
  activeRide: ActiveRideRequest | null;
  rideLookMode: RideLookMode;
  rideStatus: { trafficState: RideTrafficState; remainingMeters: number } | null;
  captureWorldPhoto?: () => string | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onClose: () => void;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onOpenFullModal: (tab: ModalTab) => void;
  onOpenFullGist?: () => void;
  onUpsertGist?: (gist: GistPost) => void;
  onToggleDrive: (force?: boolean) => void;
  onLaunchPrivateJet?: () => void;
  onLaunchBoat?: (vehicleId?: string) => void;
  onSendPartyInvite?: (propertyId?: string) => Promise<void>;
  onJoinPartyInvite?: () => Promise<void>;
  onEnterHouse: (propertyId: string) => void;
  onExitHouse: () => void;
  onOpenHouseDesigner?: (propertyId?: string) => void;
  onNavigateToWorkplace?: (jobId?: string) => void;
  onBookRide: (destId: string, tierId: RideTierId) => Promise<void>;
  onChangeRideLookMode: (mode: RideLookMode) => void;
  onCancelRide: () => void;
  onCycleCamera: () => void;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  onChangeClockMode: (mode: 'local' | 'kinshasa') => void;
  onSelectLanguage: (code: string) => void;
  onSendChat: (text: string, channel: 'global' | 'private', toId?: string) => void;
  onWavePlayer: (targetId: string) => void;
  onToggleTouchPad: () => void;
  onToggleAudio: () => void;
  onOpenCustomize: () => void;
  onSaveProfile: () => Promise<void>;
  onLinkGoogleCloud?: () => Promise<string | null>;
  onCreateBackupNow?: () => Promise<boolean>;
  onDeleteProfile: (password: string) => Promise<string | null>;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

interface HomeAppIcon {
  id: AllPhoneAppId;
  emoji: string;
  label: string;
  color: string;
  badge?: number;
}

export default function CongoPhone({
  isOpen,
  initialApp = 'home',
  player,
  world,
  remotePlayers,
  chatMessages,
  gists = [],
  notifications,
  incomingPartyInvite = null,
  languages,
  insidePropertyId,
  cameraMode,
  graphicsQuality,
  clockMode,
  shiftRemainingMs = 0,
  calendarInfo,
  showTouchPad,
  audioMuted,
  activeRide,
  rideLookMode,
  rideStatus,
  captureWorldPhoto,
  t,
  onClose,
  apiCall,
  onOpenFullModal,
  onOpenFullGist,
  onUpsertGist,
  onToggleDrive,
  onLaunchPrivateJet,
  onLaunchBoat,
  onSendPartyInvite,
  onJoinPartyInvite,
  onEnterHouse,
  onExitHouse,
  onOpenHouseDesigner,
  onNavigateToWorkplace,
  onBookRide,
  onChangeRideLookMode,
  onCancelRide,
  onCycleCamera,
  onChangeGraphicsQuality,
  onChangeClockMode,
  onSelectLanguage,
  onSendChat,
  onWavePlayer,
  onToggleTouchPad,
  onToggleAudio,
  onOpenCustomize,
  onSaveProfile,
  onLinkGoogleCloud,
  onCreateBackupNow,
  onDeleteProfile,
  onLogout,
  onToast,
}: CongoPhoneProps) {
  const cal = calendarInfo || getClientCalendarInfo(clockMode);
  const currentCity = CITIES.find((c) => c.id === player.cityId) || CITIES[0];

  const [app, setApp] = useState<AllPhoneAppId>(() => normalizePhoneAppId(initialApp));
  const [homePage, setHomePage] = useState<0 | 1>(0);
  const [notifShadeOpen, setNotifShadeOpen] = useState(false);

  // App-specific sub-states
  const [bizSub, setBizSub] = useState<'owned' | 'new'>('owned');
  const [bizName, setBizName] = useState('');
  const [bizCoop, setBizCoop] = useState(false);
  const [jobsTab, setJobsTab] = useState<'active' | 'board' | 'salary'>('active');
  const [marketCat, setMarketCat] = useState<'all' | 'food' | 'electronics' | 'furniture' | 'vehicle_supply' | 'bag'>('all');
  const [mapsFilter, setMapsFilter] = useState<'all' | 'shop' | 'work' | 'hospital' | 'party'>('all');
  const [rideDestId, setRideDestId] = useState<string>(() => currentCity.landmarks[0]?.id || '');
  const [rideTier, setRideTier] = useState<RideTierId>('taxi_kinshasa');
  const [bookingRide, setBookingRide] = useState(false);

  const [langSearch, setLangSearch] = useState('');
  const [rankedEntries, setRankedEntries] = useState<PublicPlayerSummary[]>(remotePlayers);
  const [savingProfile, setSavingProfile] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [linkingCloud, setLinkingCloud] = useState(false);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupSummaryItem[]>([]);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingProfile, setDeletingProfile] = useState(false);

  useEffect(() => {
    setRankedEntries((prev) => (remotePlayers.length > 0 ? remotePlayers : prev));
  }, [remotePlayers]);

  useEffect(() => {
    if (isOpen && initialApp) {
      setApp(normalizePhoneAppId(initialApp));
      setNotifShadeOpen(false);
    }
  }, [isOpen, initialApp]);

  useEffect(() => {
    if (isOpen && app === 'settings') {
      const uid = firebaseAuth.currentUser?.emailVerified ? firebaseAuth.currentUser.uid : null;
      if (uid) {
        listCloudBackups(uid)
          .then((list) => setCloudBackups(list))
          .catch(() => {});
      }
    }
  }, [isOpen, app]);

  useEffect(() => {
    if (!currentCity.landmarks.some((l) => l.id === rideDestId)) {
      setRideDestId(currentCity.landmarks[0]?.id || '');
    }
  }, [currentCity, rideDestId]);

  useEffect(() => {
    if (isOpen && app === 'notifications') {
      apiCall('/api/notifications/read', {});
    }
    if (isOpen && app === 'rankings') {
      apiCall('/api/rankings', undefined, 'GET').then((res) => {
        if (res?.ok && Array.isArray(res.data?.rankings)) {
          setRankedEntries(res.data.rankings);
        }
      });
    }
  }, [isOpen, app, apiCall]);

  if (!isOpen) return null;

  const hourInt = Math.floor(world.timeOfDay) % 24;
  const minInt = Math.floor((world.timeOfDay - Math.floor(world.timeOfDay)) * 60);
  const timeStr = `${String(hourInt).padStart(2, '0')}:${String(minInt).padStart(2, '0')}`;
  const unreadCount = notifications.filter((n) => !n.read).length;
  const batteryPct = Math.max(5, Math.min(100, Math.round(player.energy)));
  const pendingFootballCount = (player.footballPredictions || []).filter(
    (p) => p.status === 'pending',
  ).length;
  const deliveringFoodCount = (player.foodOrders || []).filter(
    (o) => o.status === 'delivering',
  ).length;

  const wallpaper =
    PHONE_WALLPAPERS.find((w) => w.id === (player.phoneWallpaper || 'congo_emerald')) ||
    PHONE_WALLPAPERS[0];

  const runAction = async (path: string, body?: unknown, successMsg?: string) => {
    const res = await apiCall(path, body);
    if (res?.ok && successMsg) onToast(successMsg);
  };

  const filteredLanguages = languages.filter(
    (l) =>
      l.name.toLowerCase().includes(langSearch.toLowerCase()) ||
      l.nativeName.toLowerCase().includes(langSearch.toLowerCase()) ||
      l.code.toLowerCase().includes(langSearch.toLowerCase()),
  );

  // Page 1: Daily Essential Apps (12)
  const page1Apps: HomeAppIcon[] = [
    {
      id: 'messages',
      emoji: '💬',
      label: t('phone.app.messages'),
      color: 'bg-gradient-to-br from-emerald-500 to-green-700',
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    {
      id: 'mobile_money',
      emoji: '💸',
      label: t('phone.app.mobile_money'),
      color: 'bg-gradient-to-br from-teal-500 to-emerald-800',
    },
    {
      id: 'social',
      emoji: '🗣️',
      label: t('phone.app.social'),
      color: 'bg-gradient-to-br from-rose-500 to-pink-700',
    },
    {
      id: 'maps',
      emoji: '🗺️',
      label: t('phone.app.maps'),
      color: 'bg-gradient-to-br from-cyan-500 to-teal-700',
    },
    {
      id: 'taxi',
      emoji: '🚖',
      label: t('phone.app.taxi'),
      color: 'bg-gradient-to-br from-amber-400 to-yellow-600',
    },
    {
      id: 'market',
      emoji: '🛍️',
      label: t('phone.app.market'),
      color: 'bg-gradient-to-br from-orange-500 to-red-700',
    },
    {
      id: 'music',
      emoji: '🎶',
      label: t('phone.app.music'),
      color: 'bg-gradient-to-br from-violet-500 to-indigo-700',
    },
    {
      id: 'football',
      emoji: '⚽',
      label: 'FOOTBALL PREDICTIONS',
      color: 'bg-gradient-to-br from-emerald-500 via-green-600 to-emerald-900 ring-1 ring-emerald-400/50',
      badge: pendingFootballCount > 0 ? pendingFootballCount : undefined,
    },
    {
      id: 'games',
      emoji: '🎮',
      label: t('phone.app.games'),
      color: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-amber-500 ring-1 ring-amber-400/50',
    },
    {
      id: 'jobs',
      emoji: '💼',
      label: t('phone.app.jobs'),
      color: 'bg-gradient-to-br from-sky-500 to-blue-700',
    },
    {
      id: 'real_estate',
      emoji: '🏠',
      label: t('phone.app.real_estate'),
      color: 'bg-gradient-to-br from-emerald-500 to-lime-700',
    },
    {
      id: 'garage',
      emoji: '🚘',
      label: t('phone.app.garage'),
      color: 'bg-gradient-to-br from-red-500 to-rose-800',
    },
  ];

  // Page 2: Media, Lifestyle, Civic & Utilities (12)
  const page2Apps: HomeAppIcon[] = [
    {
      id: 'fashion',
      emoji: '👗',
      label: t('phone.app.fashion'),
      color: 'bg-gradient-to-br from-pink-500 to-fuchsia-700',
    },
    {
      id: 'camera',
      emoji: '📷',
      label: t('phone.app.camera'),
      color: 'bg-gradient-to-br from-slate-500 to-slate-800',
    },
    {
      id: 'calendar',
      emoji: '📅',
      label: t('phone.app.calendar'),
      color: 'bg-gradient-to-br from-blue-500 to-indigo-700',
    },
    {
      id: 'radio',
      emoji: '📻',
      label: t('phone.app.radio'),
      color: 'bg-gradient-to-br from-amber-500 to-orange-700',
    },
    {
      id: 'weather',
      emoji: world.weather === 'rain' ? '🌧️' : world.weather === 'cloudy' ? '⛅' : '☀️',
      label: t('phone.app.weather'),
      color: 'bg-gradient-to-br from-sky-400 to-blue-700',
    },
    {
      id: 'friends',
      emoji: '👥',
      label: t('phone.app.friends'),
      color: 'bg-gradient-to-br from-blue-500 to-cyan-700',
      badge: player.friendRequestsIn.length > 0 ? player.friendRequestsIn.length : undefined,
    },
    {
      id: 'business',
      emoji: '🏪',
      label: t('phone.app.business'),
      color: 'bg-gradient-to-br from-amber-500 to-yellow-700',
    },
    {
      id: 'food_delivery',
      emoji: '🛵',
      label: t('phone.app.food_delivery'),
      color: 'bg-gradient-to-br from-orange-500 to-amber-700',
      badge: deliveringFoodCount > 0 ? deliveringFoodCount : undefined,
    },
    {
      id: 'nightlife',
      emoji: '🕺',
      label: t('phone.app.nightlife'),
      color: 'bg-gradient-to-br from-fuchsia-500 to-purple-800',
      badge: incomingPartyInvite ? 1 : undefined,
    },
    {
      id: 'news',
      emoji: '📰',
      label: t('phone.app.news'),
      color: 'bg-gradient-to-br from-cyan-600 to-slate-800',
    },
    {
      id: 'emergency',
      emoji: '🚨',
      label: t('phone.app.emergency'),
      color: 'bg-gradient-to-br from-red-600 to-blue-800',
    },
    {
      id: 'settings',
      emoji: '⚙️',
      label: t('nav.settings'),
      color: 'bg-gradient-to-br from-slate-600 to-slate-800',
    },
  ];

  const activeIcons = homePage === 0 ? page1Apps : page2Apps;

  const appTitle = (): string => {
    switch (app) {
      case 'home':
        return t('phone.title');
      case 'messages':
        return t('phone.app.messages');
      case 'mobile_money':
        return t('phone.app.mobile_money');
      case 'social':
        return t('phone.app.social');
      case 'maps':
        return t('phone.app.maps');
      case 'taxi':
        return t('phone.app.taxi');
      case 'market':
        return t('phone.app.market');
      case 'music':
        return t('phone.app.music');
      case 'football':
        return 'FOOTBALL PREDICTIONS';
      case 'games':
        return t('phone.app.games');
      case 'jobs':
        return t('phone.app.jobs');
      case 'real_estate':
        return t('phone.app.real_estate');
      case 'garage':
        return t('phone.app.garage');
      case 'fashion':
        return t('phone.app.fashion');
      case 'camera':
        return t('phone.app.camera');
      case 'calendar':
        return t('phone.app.calendar');
      case 'radio':
        return t('phone.app.radio');
      case 'weather':
        return t('phone.app.weather');
      case 'friends':
        return t('phone.app.friends');
      case 'business':
        return t('phone.app.business');
      case 'food_delivery':
        return t('phone.app.food_delivery');
      case 'nightlife':
        return t('phone.app.nightlife');
      case 'news':
        return t('phone.app.news');
      case 'emergency':
        return t('phone.app.emergency');
      case 'notifications':
        return t('notif.title');
      case 'rankings':
        return t('rank.title');
      case 'missions':
        return t('missions.title');
      case 'settings':
        return t('settings.title');
      case 'tutorial':
        return t('tutorial.title');
      case 'admin':
        return t('admin.title');
    }
  };

  const mapToFullModal = (): ModalTab => {
    if (app === 'maps') return 'world';
    if (app === 'mobile_money' || app === 'market') return 'inventory';
    if (app === 'friends') return 'multiplayer';
    if (app === 'jobs') return 'jobs';
    if (app === 'business') return 'businesses';
    if (app === 'real_estate') return 'housing';
    if (app === 'garage') return 'vehicles';
    if (app === 'messages') return 'chat';
    if (app === 'social') return 'gist';
    if (app === 'missions' || app === 'rankings' || app === 'notifications' || app === 'settings' || app === 'tutorial') {
      return app;
    }
    return null;
  };

  return (
    <aside
      aria-label={t('phone.title')}
      className={`fixed bottom-20 right-3 sm:right-5 z-30 w-[min(368px,calc(100vw-1.25rem))] h-[min(650px,80vh)] rounded-[2.35rem] ${wallpaper.screenClass} border-[4px] border-slate-700/90 shadow-2xl flex flex-col overflow-hidden transition-colors duration-300`}
    >
      {/* Realistic Top Smartphone Status Bar & Dynamic Island */}
      <div className="px-5 pt-2.5 pb-2 bg-slate-950/85 backdrop-blur-md border-b border-white/10 flex items-center justify-between text-[11px] font-mono-num text-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => setNotifShadeOpen((s) => !s)}
          className="flex items-center gap-1 hover:text-white"
        >
          <span className="font-bold">{timeStr}</span>
          {unreadCount > 0 && <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
        </button>

        <button
          type="button"
          onClick={() => setNotifShadeOpen((s) => !s)}
          aria-label="Toggle notification center"
          className="w-20 h-4 rounded-full bg-slate-900 border border-slate-700/80 flex items-center justify-center gap-2"
        >
          <span className="w-7 h-1 rounded-full bg-slate-700" />
          <span className="w-2 h-2 rounded-full bg-sky-900 ring-1 ring-sky-400/50" />
        </button>

        <div className="flex items-center gap-1.5">
          <span>{world.weather === 'rain' ? '🌧️' : world.weather === 'cloudy' ? '⛅' : '☀️'}</span>
          <span className="text-[10px] text-emerald-300 font-bold">4G</span>
          <span className={batteryPct <= 25 ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
            🔋{batteryPct}%
          </span>
        </div>
      </div>

      {/* Expandable Notification Shade Drawer */}
      {notifShadeOpen && (
        <div className="bg-slate-950/95 border-b border-slate-800 px-3.5 py-2.5 space-y-2 shrink-0 max-h-[220px] overflow-y-auto">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
            <span>🔔 Notification Center ({notifications.length})</span>
            <button
              type="button"
              onClick={() => {
                apiCall('/api/notifications/read', {});
                setNotifShadeOpen(false);
              }}
              className="text-sky-400 font-semibold"
            >
              Clear
            </button>
          </div>
          {incomingPartyInvite && onJoinPartyInvite && (
            <button
              type="button"
              onClick={() => {
                setNotifShadeOpen(false);
                onJoinPartyInvite();
              }}
              className="w-full p-2 rounded-xl bg-fuchsia-600/25 border border-fuchsia-500/40 text-left text-[11px] text-fuchsia-200 font-bold"
            >
              🎉 Party Invite from {incomingPartyInvite.hostName} — Tap to Join!
            </button>
          )}
          {notifications.slice(0, 4).map((n) => (
            <div key={n.id} className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-[11px]">
              <div className="font-bold text-white">
                {n.emoji} {t(n.titleKey, n.vars)}
              </div>
              <div className="text-[10px] text-slate-400">{t(n.bodyKey, n.vars)}</div>
            </div>
          ))}
          {notifications.length === 0 && (
            <div className="text-[11px] text-slate-400 py-2 text-center">All caught up!</div>
          )}
        </div>
      )}

      {/* App Header Bar (Shown Inside Opened Apps) */}
      {app !== 'home' && (
        <div className="px-3.5 py-2 bg-slate-950/80 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setApp('home')}
            className="min-h-[38px] px-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-bold text-white"
          >
            ‹ Home
          </button>
          <span className="font-bold text-xs text-white truncate">{appTitle()}</span>
          {mapToFullModal() ? (
            <button
              type="button"
              onClick={() => {
                const target = mapToFullModal()!;
                onClose();
                onOpenFullModal(target);
              }}
              className="min-h-[36px] px-2.5 rounded-xl bg-slate-800 text-amber-300 text-[10px] font-bold shrink-0"
            >
              ⤢ Full
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] px-2.5 rounded-xl bg-slate-800 text-slate-300 text-[11px] font-bold shrink-0"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {/* Main Phone Screen Viewport */}
      {app === 'football' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-950">
          <FootballPredictionsApp
            player={player}
            apiCall={apiCall}
            onBackHome={() => setApp('home')}
            onToast={onToast}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {/* HOME SCREEN */}
          {app === 'home' && (
            <>
              {/* Live Citizen & Wallet Widget */}
              <div className="p-3.5 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/10 flex items-center justify-between gap-2 shadow-lg">
                <div className="min-w-0">
                  <div className="text-[10px] text-emerald-300 font-bold uppercase tracking-wide">
                    {t(currentCity.nameKey)} • {cal.dateKey}
                  </div>
                  <div className="text-sm font-extrabold text-white truncate">
                    {player.character.name}
                  </div>
                  <div className="text-xs font-mono-num text-amber-300 font-bold">
                    {formatCDF(player.balanceCDF)}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setApp('weather')}
                    className="px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/30 text-[11px] font-semibold text-sky-200"
                  >
                    {world.weather === 'rain' ? '🌧️' : world.weather === 'cloudy' ? '⛅' : '☀️'}{' '}
                    {world.weather}
                  </button>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    🍲 {Math.round(player.hunger)}% • ⚡ {batteryPct}%
                  </span>
                </div>
              </div>

              {/* Quick Alert Strip if Active Shift or Active Ride or Delivering Food */}
              {(activeRide || deliveringFoodCount > 0 || player.job?.activeShift) && (
                <div className="grid grid-cols-1 gap-1.5">
                  {activeRide && (
                    <button
                      type="button"
                      onClick={() => setApp('taxi')}
                      className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-left text-[11px] font-bold text-amber-200 flex items-center justify-between"
                    >
                      <span>🚖 Taxi en route ({Math.round(rideStatus?.remainingMeters || 0)}m)</span>
                      <span>View →</span>
                    </button>
                  )}
                  {deliveringFoodCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setApp('food_delivery')}
                      className="p-2.5 rounded-2xl bg-orange-500/20 border border-orange-400/40 text-left text-[11px] font-bold text-orange-200 flex items-center justify-between"
                    >
                      <span>🛵 {deliveringFoodCount} Food Delivery order active</span>
                      <span>Track →</span>
                    </button>
                  )}
                  {player.job?.activeShift && (
                    <button
                      type="button"
                      onClick={() => setApp('jobs')}
                      className="p-2.5 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-left text-[11px] font-bold text-sky-200 flex items-center justify-between"
                    >
                      <span>💼 Work Shift Live ({formatDuration(shiftRemainingMs)})</span>
                      <span>Open →</span>
                    </button>
                  )}
                </div>
              )}

              {/* App Grid (4 columns x 3 rows per page) */}
              <div className="grid grid-cols-4 gap-x-2 gap-y-3 pt-1">
                {activeIcons.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setApp(item.id)}
                    className="flex flex-col items-center gap-1.5 group focus:outline-none"
                  >
                    <div
                      className={`relative w-[54px] h-[54px] rounded-[1.15rem] ${item.color} flex items-center justify-center text-[24px] shadow-lg group-hover:scale-105 active:scale-95 transition-transform`}
                    >
                      <span>{item.emoji}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold font-mono-num flex items-center justify-center ring-2 ring-slate-950">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-semibold text-slate-100 text-center leading-tight line-clamp-2 ${
                        item.id === 'football' ? 'text-[9px] tracking-tight' : 'text-[10px]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Page Switcher Dots */}
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setHomePage(0)}
                  className={`min-h-[30px] px-3 rounded-full text-[10px] font-bold transition ${
                    homePage === 0
                      ? 'bg-white text-slate-950'
                      : 'bg-slate-900/80 text-slate-300 border border-white/10'
                  }`}
                >
                  • Page 1
                </button>
                <button
                  type="button"
                  onClick={() => setHomePage(1)}
                  className={`min-h-[30px] px-3 rounded-full text-[10px] font-bold transition ${
                    homePage === 1
                      ? 'bg-white text-slate-950'
                      : 'bg-slate-900/80 text-slate-300 border border-white/10'
                  }`}
                >
                  • Page 2
                </button>
              </div>

              {/* Quick Utilities Bar */}
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setApp('missions')}
                  className="min-h-[40px] rounded-xl bg-slate-950/75 border border-white/10 text-[10px] font-semibold text-sky-300"
                >
                  🎯 Tasks
                </button>
                <button
                  type="button"
                  onClick={() => setApp('rankings')}
                  className="min-h-[40px] rounded-xl bg-slate-950/75 border border-white/10 text-[10px] font-semibold text-amber-300"
                >
                  🏆 Ranks
                </button>
                <button
                  type="button"
                  onClick={() => setApp('tutorial')}
                  className="min-h-[40px] rounded-xl bg-slate-950/75 border border-white/10 text-[10px] font-semibold text-slate-200"
                >
                  📖 Guide
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCustomize();
                  }}
                  className="min-h-[40px] rounded-xl bg-slate-950/75 border border-white/10 text-[10px] font-semibold text-slate-200"
                >
                  👤 Look
                </button>
              </div>
              {player.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullModal('admin');
                  }}
                  className="w-full min-h-[38px] rounded-xl bg-slate-950/75 border border-amber-500/40 text-[11px] font-bold text-amber-300"
                >
                  🛡️ Admin Panel
                </button>
              )}
            </>
          )}

          {/* 1. MESSAGES */}
          {app === 'messages' && (
            <MessagesApp
              player={player}
              remotePlayers={remotePlayers}
              chatMessages={chatMessages}
              notifications={notifications}
              incomingPartyInvite={incomingPartyInvite}
              t={t}
              apiCall={apiCall}
              onSendChat={onSendChat}
              onJoinPartyInvite={onJoinPartyInvite}
              onOpenApp={setApp}
              onToast={onToast}
            />
          )}

          {/* 2. MOBILE MONEY */}
          {app === 'mobile_money' && (
            <MobileMoneyApp
              player={player}
              remotePlayers={remotePlayers}
              t={t}
              apiCall={apiCall}
              onToast={onToast}
            />
          )}

          {/* 3. CONGO SOCIAL */}
          {app === 'social' && (
            <CongoSocialApp
              player={player}
              gists={gists}
              remotePlayers={remotePlayers}
              t={t}
              apiCall={apiCall}
              onUpsertGist={onUpsertGist}
              onOpenFullGist={
                onOpenFullGist
                  ? () => {
                      onClose();
                      onOpenFullGist();
                    }
                  : undefined
              }
              onWavePlayer={onWavePlayer}
              onToast={onToast}
            />
          )}

          {/* 4. CONGO MAPS */}
          {app === 'maps' && (
            <div className="space-y-3">
              <div className="grid grid-cols-5 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                {(
                  [
                    ['all', 'All'],
                    ['shop', 'Shops'],
                    ['work', 'Work'],
                    ['hospital', 'Clinic'],
                    ['party', 'Clubs'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMapsFilter(k)}
                    className={`min-h-[34px] rounded-lg text-[10px] font-bold ${
                      mapsFilter === k ? 'bg-teal-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                {currentCity.landmarks
                  .filter((lm) => {
                    if (mapsFilter === 'all') return false;
                    if (mapsFilter === 'shop') return lm.type === 'shop' || lm.type === 'market' || lm.type === 'restaurant';
                    if (mapsFilter === 'work') return lm.type === 'office' || lm.type === 'bank' || lm.type === 'airport' || lm.type === 'marina';
                    if (mapsFilter === 'hospital') return lm.type === 'hospital';
                    return lm.type === 'party_venue' || lm.type === 'stadium' || lm.type === 'restaurant';
                  })
                  .map((lm) => (
                    <div
                      key={lm.id}
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-bold text-white truncate">
                        {lm.emoji} {t(lm.labelKey)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRideDestId(lm.id);
                          setApp('taxi');
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold shrink-0"
                      >
                        🚖 Navigate
                      </button>
                    </div>
                  ))}
              </div>

              {player.vehicles.some((v) => v.modelId === 'private_jet') && (
                <div className="space-y-1.5">
                  {onLaunchPrivateJet && (
                    <button
                      type="button"
                      onClick={() => onLaunchPrivateJet()}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-sky-600 text-white text-xs font-bold"
                    >
                      {t('airport.launch_jet')}
                    </button>
                  )}
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-sky-500/40 space-y-1.5">
                    <div className="text-[11px] font-bold text-amber-300">{t('charter.title')}</div>
                    {SKY_CHARTER_ROUTES.slice(0, 3).map((route) => {
                      const payout = Math.round(route.payoutCDF * world.salaryMultiplier);
                      return (
                        <button
                          key={route.id}
                          type="button"
                          onClick={async () => {
                            if (insidePropertyId) onExitHouse();
                            const r = await apiCall('/api/airport/charter', { contractId: route.id });
                            if (r?.ok) {
                              onToast(
                                t('charter.completed_toast', {
                                  amount: Number(r.data?.earnedCDF || payout).toLocaleString('en-US'),
                                  rep: route.repGain,
                                }),
                              );
                            }
                          }}
                          className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-left flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="text-white truncate">{t(route.titleKey)}</span>
                          <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                            +{formatCDF(payout)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <CityMapView
                variant="phone"
                player={player}
                remotePlayers={remotePlayers}
                insidePropertyId={insidePropertyId}
                t={t}
                onTravelCity={(cityId) => {
                  if (insidePropertyId) onExitHouse();
                  const city = CITIES.find((c) => c.id === cityId);
                  runAction(
                    '/api/city/travel',
                    { cityId },
                    city ? `${city.emoji} ${t(city.nameKey)}` : undefined,
                  );
                }}
                onEnterHouse={onEnterHouse}
                onRequestRide={(destId) => {
                  setRideDestId(destId);
                  setApp('taxi');
                }}
              />
            </div>
          )}

          {/* 5. CONGO TAXI */}
          {app === 'taxi' && (() => {
            const selectedDest =
              currentCity.landmarks.find((l) => l.id === rideDestId) || currentCity.landmarks[0];
            const entrance = selectedDest ? getLandmarkEntranceCoords(selectedDest) : { x: 0, z: 0 };
            const liveFare = selectedDest
              ? calculateRideFare(
                  rideTier,
                  player.position.x,
                  player.position.z,
                  entrance.x,
                  entrance.z,
                  world.priceMultiplier,
                )
              : 5000;

            if (activeRide) {
              const trafficState = rideStatus?.trafficState ?? 'moving';
              const statusKey =
                trafficState === 'stuck_traffic'
                  ? 'ride.status_stuck'
                  : trafficState === 'slow_traffic'
                    ? 'ride.status_slow'
                    : 'ride.status_moving';
              return (
                <div className="p-3.5 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-white truncate">
                      {activeRide.destEmoji} {t('ride.en_route', { dest: t(activeRide.destLabelKey) })}
                    </div>
                    <span className="text-[11px] font-mono-num text-amber-300 shrink-0">
                      {Math.max(0, Math.round(rideStatus?.remainingMeters ?? 0))}m
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-emerald-300">
                    {t(statusKey)}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['surround', 'ride.look_surround'],
                        ['passenger', 'ride.look_passenger'],
                        ['overhead', 'ride.look_overhead'],
                      ] as const
                    ).map(([mode, key]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeRideLookMode(mode)}
                        className={`min-h-[40px] px-1.5 rounded-xl text-[10px] font-bold ${
                          rideLookMode === mode
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-950 text-slate-200'
                        }`}
                      >
                        {t(key)}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onCancelRide}
                    className="w-full min-h-[42px] rounded-xl bg-red-500/20 border border-red-500/50 text-red-200 text-xs font-bold"
                  >
                    {t('ride.exit_early')}
                  </button>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-500/20 to-slate-900 border border-amber-500/30 text-xs text-slate-200">
                  🚖 Request a Moto, Kinshasa Yellow Taxi, or Gombe Sedan anywhere in {t(currentCity.nameKey)}.
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {currentCity.landmarks.map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => setRideDestId(lm.id)}
                      className={`w-full px-3 py-2 rounded-xl border text-left text-xs flex items-center justify-between ${
                        rideDestId === lm.id
                          ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-200'
                      }`}
                    >
                      <span className="truncate">
                        {lm.emoji} {t(lm.labelKey)}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5">
                  {RIDE_TIERS.map((tier) => {
                    const tierFare = selectedDest
                      ? calculateRideFare(
                          tier.id,
                          player.position.x,
                          player.position.z,
                          entrance.x,
                          entrance.z,
                          world.priceMultiplier,
                        )
                      : tier.baseFareCDF;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setRideTier(tier.id)}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between ${
                          rideTier === tier.id
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold">{t(tier.titleKey)}</div>
                          <div className="text-[10px] text-slate-400">{t(tier.descKey)}</div>
                        </div>
                        <span className="font-mono-num text-xs font-bold text-amber-300">
                          {formatCDF(tierFare)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={!selectedDest || bookingRide}
                  onClick={async () => {
                    if (!selectedDest) return;
                    setBookingRide(true);
                    try {
                      await onBookRide(selectedDest.id, rideTier);
                    } finally {
                      setBookingRide(false);
                    }
                  }}
                  className="w-full min-h-[46px] rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold"
                >
                  {t('ride.order_btn', { amount: liveFare.toLocaleString('en-US') })}
                </button>
              </div>
            );
          })()}

          {/* 6. CONGO MARKET */}
          {app === 'market' && (
            <div className="space-y-3">
              <div className="flex gap-1 overflow-x-auto pb-1">
                {(
                  [
                    ['all', 'All'],
                    ['food', 'Food'],
                    ['electronics', 'Tech'],
                    ['furniture', 'Home'],
                    ['vehicle_supply', 'Auto'],
                    ['bag', `Bag (${player.inventory.length})`],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMarketCat(k)}
                    className={`shrink-0 px-3 py-2 rounded-xl text-[11px] font-bold ${
                      marketCat === k ? 'bg-orange-500 text-slate-950' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {marketCat === 'bag' ? (
                player.inventory.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                    Your bag is empty — buy food, gadgets, or auto supplies!
                  </div>
                ) : (
                  player.inventory.map((inv) => {
                    const def = SHOP_ITEMS.find((i) => i.id === inv.itemId);
                    if (!def) return null;
                    return (
                      <div
                        key={inv.itemId}
                        className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-white">
                            {def.emoji} {t(def.titleKey)} ×{inv.quantity}
                          </div>
                          <div className="text-[10px] text-slate-400">{def.category}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => runAction('/api/inventory/use', { itemId: def.id }, t(def.titleKey))}
                          className="min-h-[36px] px-3 rounded-xl bg-emerald-500 text-slate-950 text-[11px] font-bold"
                        >
                          Use
                        </button>
                      </div>
                    );
                  })
                )
              ) : (
                SHOP_ITEMS.filter((item) => {
                  if (marketCat === 'all') return item.category !== 'fashion';
                  if (marketCat === 'food') return item.category === 'food' || item.category === 'drink';
                  return item.category === marketCat;
                }).map((item) => {
                  const price = Math.round(item.priceCDF * world.priceMultiplier);
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">
                          {item.emoji} {t(item.titleKey)}
                        </div>
                        <div className="text-[11px] font-mono-num text-amber-300">{formatCDF(price)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => runAction('/api/shop/buy', { itemId: item.id }, t(item.titleKey))}
                        className="min-h-[38px] px-3.5 rounded-xl bg-orange-500 text-slate-950 text-[11px] font-bold"
                      >
                        Buy
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 7. CONGO MUSIC */}
          {app === 'music' && <CongoRadioPanel t={t} compact />}

          {/* 8b. CONGO GAMES (WHOT, LUDO, DICE, PENALTY) */}
          {app === 'games' && (
            <CongoGamesApp player={player} apiCall={apiCall} onToast={onToast} />
          )}

          {/* 9. JOBS */}
          {app === 'jobs' && (() => {
            const worldHourInt = Math.floor(world.timeOfDay) % 24;
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                  {(
                    [
                      ['active', 'My Job'],
                      ['board', 'Open Roles'],
                      ['salary', 'Pay History'],
                    ] as const
                  ).map(([id, lbl]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setJobsTab(id)}
                      className={`min-h-[36px] rounded-lg text-[11px] font-bold ${
                        jobsTab === id ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {jobsTab === 'active' && (
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
                    <div className="text-[11px] text-slate-400">{t('jobs.current')}</div>
                    {player.job ? (
                      <>
                        <div className="font-bold text-sm text-white">{t(`job.${player.job.jobId}.title`)}</div>
                        <div className="text-[11px] text-amber-400 font-mono-num">
                          {t('jobs.xp_progress', {
                            level: player.job.level,
                            xp: player.job.xp,
                            shifts: player.job.shiftsCompleted,
                          })}
                        </div>
                        {(() => {
                          const def = JOBS.find((j) => j.id === player.job!.jobId)!;
                          const est = Math.round(
                            def.baseSalaryCDF *
                              (1 + (player.job!.level - 1) * 0.25) *
                              world.salaryMultiplier *
                              (1 - world.taxRate),
                          );
                          const accepted = getAcceptedWorkBuildings(def.locationBuilding);
                          const workplaceLm = currentCity.landmarks.find((l) => accepted.includes(l.type));
                          const activeShift = player.job!.activeShift;
                          const isRestDay = !def.workDays.includes(cal.dayOfWeek);
                          const isShiftHours =
                            worldHourInt >= def.workingHours.start && worldHourInt < def.workingHours.end;
                          const workedToday =
                            (player.lastShiftDate || player.job!.lastShiftDate || '') === cal.dateKey && !activeShift;

                          if (activeShift) {
                            const done = activeShift.tasksCompleted ?? 0;
                            const total = activeShift.totalTasks ?? 3;
                            const pct = Math.max(
                              0,
                              Math.min(100, ((SHIFT_DURATION_MS - shiftRemainingMs) / SHIFT_DURATION_MS) * 100),
                            );
                            return (
                              <div className="space-y-2">
                                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                  <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                                </div>
                                <div className="text-[11px] font-mono-num text-emerald-300 flex items-center justify-between">
                                  <span>⚙️ Tasks {done}/{total}</span>
                                  <span>⏱️ {formatDuration(shiftRemainingMs)}</span>
                                </div>
                                {onNavigateToWorkplace && (
                                  <button
                                    type="button"
                                    onClick={() => onNavigateToWorkplace(player.job!.jobId)}
                                    className="w-full min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
                                  >
                                    📍 {t('jobs.go_to_work')}
                                  </button>
                                )}
                              </div>
                            );
                          }

                          return (
                            <div className="space-y-2">
                              <div className="text-[11px] text-slate-300">
                                🕒 {formatShiftHour(def.workingHours.start)} – {formatShiftHour(def.workingHours.end)} · Est.{' '}
                                <span className="text-emerald-300 font-bold font-mono-num">{formatCDF(est)}</span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                📅 {formatWorkDaysLabel(def.workDays)}
                                {workplaceLm ? ` · 🏢 ${t(workplaceLm.labelKey)}` : ''}
                              </div>
                              <div className="text-[11px] font-semibold text-amber-300">
                                {isRestDay
                                  ? `🛌 ${t('jobs.rest_day')}`
                                  : workedToday
                                    ? `✅ ${t('jobs.worked_today')}`
                                    : isShiftHours
                                      ? `🟢 ${t('jobs.shift_open_now')}`
                                      : `🕒 Off-hours (${formatShiftHour(def.workingHours.start)}–${formatShiftHour(def.workingHours.end)})`}
                              </div>
                              {onNavigateToWorkplace && (
                                <button
                                  type="button"
                                  onClick={() => onNavigateToWorkplace(player.job!.jobId)}
                                  className="w-full min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
                                >
                                  📍 {t('jobs.enter_workplace')}
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </>
                    ) : (
                      <div className="space-y-2">
                        <div className="text-xs text-slate-300">{t('jobs.unemployed')}</div>
                        <button
                          type="button"
                          onClick={() => setJobsTab('board')}
                          className="min-h-[40px] px-4 rounded-xl bg-sky-500 text-slate-950 text-xs font-bold"
                        >
                          Browse Jobs
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {jobsTab === 'board' &&
                  JOBS.map((job) => {
                    const isCurrent = player.job?.jobId === job.id;
                    const pay = Math.round(job.baseSalaryCDF * world.salaryMultiplier);
                    return (
                      <div key={job.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-white">{t(job.titleKey)}</span>
                          <span className="font-mono-num text-xs font-bold text-emerald-400">
                            {formatCDF(pay)} / shift
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300">
                          🕒 {formatShiftHour(job.workingHours.start)} – {formatShiftHour(job.workingHours.end)} · 📅{' '}
                          {formatWorkDaysLabel(job.workDays)}
                        </div>
                        <button
                          type="button"
                          onClick={() => runAction('/api/jobs/apply', { jobId: job.id }, t(job.titleKey))}
                          className={`w-full min-h-[40px] rounded-xl text-xs font-bold ${
                            isCurrent ? 'bg-slate-800 text-emerald-300' : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {isCurrent ? t('jobs.current') : t('jobs.apply')}
                        </button>
                      </div>
                    );
                  })}

                {jobsTab === 'salary' && (
                  <div className="space-y-1.5">
                    {(player.salaryHistory || []).length === 0 ? (
                      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                        Complete physical shifts at workplaces to build salary history.
                      </div>
                    ) : (
                      (player.salaryHistory || []).slice(0, 15).map((s) => (
                        <div
                          key={s.id}
                          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-white">{t(`job.${s.jobId}.title`)}</div>
                            <div className="text-[10px] text-slate-400">
                              Tax -{formatCDF(s.taxCDF)} • {s.tasksCompleted} tasks
                            </div>
                          </div>
                          <span className="font-mono-num font-bold text-emerald-400">
                            +{formatCDF(s.netPayCDF)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 10. REAL ESTATE */}
          {app === 'real_estate' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="text-[11px] text-slate-400">{t('house.current_home')}</div>
                <div className="text-xs font-bold text-white">
                  {player.housing.activePropertyId
                    ? t(`house.${PROPERTIES.find((x) => x.id === player.housing.activePropertyId)?.tier}.title`)
                    : t('house.no_home')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {player.housing.activePropertyId && (
                    <button
                      type="button"
                      onClick={() => {
                        if (insidePropertyId === player.housing.activePropertyId) onExitHouse();
                        else onEnterHouse(player.housing.activePropertyId!);
                      }}
                      className="min-h-[40px] rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
                    >
                      {insidePropertyId === player.housing.activePropertyId
                        ? t('house.exit_home')
                        : t('house.enter_home')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => runAction('/api/housing/rest', {}, '⚡ +Energy')}
                    className="min-h-[40px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
                  >
                    {t('phone.quick_rest')} 😴
                  </button>
                </div>
                {player.housing.activePropertyId && onOpenHouseDesigner && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenHouseDesigner(player.housing.activePropertyId!);
                    }}
                    className="w-full min-h-[40px] rounded-xl bg-violet-600 text-white text-xs font-bold"
                  >
                    🏗️ {t('house.design_my_house')}
                  </button>
                )}
              </div>

              {player.housing.ownedPropertyIds.length > 0 && (() => {
                const leases = player.housing.rentedOutProperties || {};
                const nowMs = Date.now();
                let pendingRent = 0;
                Object.values(leases).forEach((l) => {
                  const c = Math.min(20, Math.floor((nowMs - l.lastCollectedAt) / 60_000));
                  if (c >= 1) pendingRent += c * l.rentPerCycleCDF;
                });
                return (
                  <div className="p-3 rounded-2xl bg-slate-900 border border-emerald-500/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-300">{t('landlord.title')}</span>
                      {Object.keys(leases).length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiCall('/api/housing/collect-rent', {});
                            if (r?.ok) onToast(`💰 Collected +${formatCDF(r.data?.collectedCDF || pendingRent)}`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-extrabold"
                        >
                          💰 +{pendingRent.toLocaleString('en-US')}
                        </button>
                      )}
                    </div>
                    {player.housing.ownedPropertyIds.map((pid) => {
                      const pDef = PROPERTIES.find((x) => x.id === pid);
                      if (!pDef) return null;
                      const lease = leases[pid];
                      return (
                        <div key={pid} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-200 truncate">{t(pDef.titleKey)}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await apiCall('/api/housing/lease', {
                                propertyId: pid,
                                action: lease ? 'end' : 'lease',
                              });
                              if (r?.ok) onToast(lease ? 'Lease ended' : '🔑 Tenant moved in!');
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                              lease ? 'bg-slate-800 text-slate-200' : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {lease ? t('landlord.end_lease') : '🔑 Lease'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {PROPERTIES.map((prop) => {
                const owned = player.housing.ownedPropertyIds.includes(prop.id);
                const rented = player.housing.rentedPropertyId === prop.id;
                const houseLv = player.housing.houseUpgrades?.[prop.id] || 1;
                const rentCost = Math.round(prop.rentPerCycleCDF * world.priceMultiplier);
                const buyCost = Math.round(prop.buyPriceCDF * world.priceMultiplier);
                const sellValue = Math.round(buyCost * 0.72) + (houseLv - 1) * 18_000;
                const upgCost = Math.max(
                  45_000,
                  Math.round(prop.buyPriceCDF * 0.25 * houseLv * world.priceMultiplier),
                );
                return (
                  <div key={prop.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-white">{t(prop.titleKey)}</span>
                      {(owned || rented) && (
                        <span className="text-[10px] font-mono-num text-emerald-400">Lv {houseLv}/3</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => runAction('/api/housing/rent', { propertyId: prop.id })}
                        className="min-h-[38px] rounded-xl bg-slate-800 text-[11px] font-semibold text-slate-200"
                      >
                        {t('house.rent_price', { amount: rentCost.toLocaleString('en-US') })}
                      </button>
                      <button
                        type="button"
                        onClick={() => runAction('/api/housing/buy', { propertyId: prop.id })}
                        className="min-h-[38px] rounded-xl bg-amber-500 text-slate-950 text-[11px] font-bold"
                      >
                        {owned
                          ? 'Set Active'
                          : t('house.buy_price', { amount: buyCost.toLocaleString('en-US') })}
                      </button>
                    </div>
                    {(owned || rented) && (
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEnterHouse(prop.id)}
                          className="min-h-[36px] rounded-xl bg-emerald-600 text-white text-[10px] font-bold"
                        >
                          Enter
                        </button>
                        {houseLv < 3 && (
                          <button
                            type="button"
                            onClick={() =>
                              runAction('/api/housing/upgrade', { propertyId: prop.id }, `⬆️ Lv ${houseLv + 1}`)
                            }
                            className="min-h-[36px] rounded-xl bg-sky-600 text-white text-[10px] font-bold"
                          >
                            ⬆️ {formatCDF(upgCost)}
                          </button>
                        )}
                        {owned && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await apiCall('/api/housing/sell', { propertyId: prop.id });
                              if (r?.ok) onToast(`💰 Sold house for ${formatCDF(r.data?.soldCDF || sellValue)}`);
                            }}
                            className="min-h-[36px] rounded-xl bg-rose-500/20 text-rose-300 text-[10px] font-bold"
                          >
                            Sell
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 11. CAR GARAGE */}
          {app === 'garage' && (
            <CarGarageControls
              player={player}
              priceMultiplier={world.priceMultiplier}
              t={t}
              apiCall={apiCall}
              onToggleDrive={(force) => {
                onToggleDrive(force);
                if (force !== false) onClose();
              }}
              onLaunchBoat={
                onLaunchBoat
                  ? (vid) => {
                      onLaunchBoat(vid);
                      onClose();
                    }
                  : undefined
              }
              onLaunchPrivateJet={onLaunchPrivateJet}
              onToast={onToast}
            />
          )}

          {/* 12. FASHION STORE */}
          {app === 'fashion' && (
            <FashionStoreApp
              player={player}
              priceMultiplier={world.priceMultiplier}
              t={t}
              apiCall={apiCall}
              onOpenCustomize={() => {
                onClose();
                onOpenCustomize();
              }}
              onToast={onToast}
            />
          )}

          {/* 13. CAMERA & GALLERY */}
          {app === 'camera' && (
            <CameraGalleryApp
              player={player}
              captureWorldPhoto={captureWorldPhoto}
              t={t}
              apiCall={apiCall}
              onOpenApp={setApp}
              onToast={onToast}
            />
          )}

          {/* 14. CALENDAR */}
          {app === 'calendar' && (
            <CalendarApp
              player={player}
              calendarInfo={cal}
              t={t}
              apiCall={apiCall}
              onToast={onToast}
            />
          )}

          {/* 15. CONGO RADIO */}
          {app === 'radio' && <CongoRadioApp />}

          {/* 16. WEATHER */}
          {app === 'weather' && <WeatherApp player={player} world={world} t={t} />}

          {/* 17. FRIENDS */}
          {app === 'friends' && (
            <FriendsApp
              player={player}
              remotePlayers={remotePlayers}
              t={t}
              apiCall={apiCall}
              onWavePlayer={onWavePlayer}
              onOpenDm={() => setApp('messages')}
              onToast={onToast}
            />
          )}

          {/* 18. BUSINESS MANAGER */}
          {app === 'business' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-900 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setBizSub('owned')}
                  className={`min-h-[38px] rounded-lg text-xs font-bold ${
                    bizSub === 'owned' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {t('biz.owned_tab')} ({player.businesses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBizSub('new')}
                  className={`min-h-[38px] rounded-lg text-xs font-bold ${
                    bizSub === 'new' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Launch New
                </button>
              </div>

              {bizSub === 'owned' ? (
                player.businesses.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
                    🏪 Launch a shop, restaurant, bakery, or cybercafé to earn passive CDF!
                  </div>
                ) : (
                  player.businesses.map((biz) => {
                    const def = BUSINESS_TYPES.find((b) => b.id === biz.typeId)!;
                    const upgCost = Math.round(def.purchasePriceCDF * 0.55 * biz.level);
                    const nextBranchCity = CITIES.find((c) => !biz.branches.includes(c.id));
                    const branchCost = Math.round(def.purchasePriceCDF * 0.7);
                    return (
                      <div key={biz.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-white">
                            {def.emoji} {biz.name}
                          </span>
                          <span className="text-[10px] font-mono-num text-amber-300">
                            {biz.employees} Staff · {biz.branches.length} City
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          Lv {biz.level}/5 · Stock {biz.stock}% · Satisfaction {biz.customerSatisfaction}%
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono-num">
                          Revenue {formatCDF(biz.totalRevenue)} · Expenses {formatCDF(biz.totalExpenses)}
                        </div>
                        <button
                          type="button"
                          disabled={biz.pendingProfit <= 0}
                          onClick={() =>
                            runAction(
                              '/api/businesses/collect',
                              { businessId: biz.id },
                              `+${formatCDF(biz.pendingProfit)}`,
                            )
                          }
                          className="w-full min-h-[40px] rounded-xl bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-bold font-mono-num"
                        >
                          {t('biz.collect', { amount: biz.pendingProfit.toLocaleString('en-US') })}
                        </button>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              runAction('/api/businesses/action', { businessId: biz.id, action: 'hire' })
                            }
                            className="min-h-[38px] px-2 rounded-xl bg-slate-800 text-[11px] text-slate-200"
                          >
                            {t('biz.hire', { amount: (def.employeeWageCDF * 2).toLocaleString('en-US') })}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction('/api/businesses/action', { businessId: biz.id, action: 'restock' })
                            }
                            className="min-h-[38px] px-2 rounded-xl bg-slate-800 text-[11px] text-slate-200"
                          >
                            {t('biz.restock', { amount: def.restockCostCDF.toLocaleString('en-US') })}
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {biz.level < 5 && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction('/api/businesses/action', { businessId: biz.id, action: 'upgrade' })
                              }
                              className="min-h-[38px] rounded-xl bg-amber-500 text-slate-950 text-[11px] font-bold"
                            >
                              Lv {biz.level + 1} · {formatCDF(upgCost)}
                            </button>
                          )}
                          {nextBranchCity && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  '/api/businesses/action',
                                  { businessId: biz.id, action: 'expand', cityId: nextBranchCity.id },
                                  `Opened branch in ${t(nextBranchCity.nameKey)}!`,
                                )
                              }
                              className="min-h-[38px] rounded-xl bg-sky-600 text-white text-[10px] font-bold"
                            >
                              +{t(nextBranchCity.nameKey)} ({formatCDF(branchCost)})
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )
              ) : (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    placeholder={t('biz.name_input')}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-300 px-1">
                    <input
                      type="checkbox"
                      checked={bizCoop}
                      onChange={(e) => setBizCoop(e.target.checked)}
                    />
                    <span>🤝 {t('biz.coop_toggle')}</span>
                  </label>
                  {BUSINESS_TYPES.map((def) => {
                    const cost = Math.round(def.purchasePriceCDF * world.priceMultiplier);
                    return (
                      <div key={def.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-semibold text-xs text-white">{t(def.titleKey)}</span>
                          <span className="font-mono-num text-[11px] text-amber-400">{formatCDF(cost)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            runAction(
                              '/api/businesses/create',
                              { typeId: def.id, name: bizName, isCoop: bizCoop },
                              t(def.titleKey),
                            );
                            setBizSub('owned');
                          }}
                          className="w-full min-h-[40px] rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
                        >
                          {t('biz.launch', { amount: cost.toLocaleString('en-US') })}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 19. FOOD DELIVERY */}
          {app === 'food_delivery' && (
            <FoodDeliveryApp
              player={player}
              priceMultiplier={world.priceMultiplier}
              apiCall={apiCall}
              onToast={onToast}
            />
          )}

          {/* 20. NIGHTLIFE */}
          {app === 'nightlife' && (
            <NightlifeApp
              player={player}
              incomingPartyInvite={incomingPartyInvite}
              t={t}
              apiCall={apiCall}
              onSendPartyInvite={onSendPartyInvite}
              onJoinPartyInvite={onJoinPartyInvite}
              onBookRide={(destId) => onBookRide(destId, 'taxi_kinshasa')}
              onOpenApp={setApp}
              onToast={onToast}
            />
          )}

          {/* 21. CONGO NEWS */}
          {app === 'news' && <CongoNewsApp player={player} world={world} t={t} onOpenApp={setApp} />}

          {/* 22. POLICE & EMERGENCY 112 */}
          {app === 'emergency' && (
            <PoliceEmergencyApp player={player} apiCall={apiCall} onToast={onToast} />
          )}

          {/* UTILITY APPS: RANKINGS, MISSIONS, NOTIFICATIONS, SETTINGS, TUTORIAL */}
          {app === 'rankings' && (
            <RankingBoard variant="phone" player={player} entries={rankedEntries} t={t} />
          )}

          {app === 'missions' && (
            <div className="space-y-2.5">
              {MISSIONS.map((m) => {
                const done = player.completedMissionIds.includes(m.id);
                return (
                  <div key={m.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex justify-between gap-2">
                      <span className="font-bold text-xs text-white">{t(m.titleKey)}</span>
                      <span className="text-[11px] font-mono-num text-emerald-400">
                        +{formatCDF(m.rewardCDF)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">{t(m.descKey)}</p>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => runAction('/api/missions/claim', { missionId: m.id })}
                      className={`w-full min-h-[38px] rounded-xl text-xs font-bold ${
                        done ? 'bg-slate-800 text-emerald-300' : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {done ? t('missions.claimed') : t('missions.claim')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {app === 'notifications' && (
            <div className="space-y-2">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">{t('notif.empty')}</div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="font-semibold text-xs text-white">
                      {n.emoji} {t(n.titleKey, n.vars)}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{t(n.bodyKey, n.vars)}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {app === 'settings' && (
            <div className="space-y-3">
              {/* Phone Wallpaper Theme Picker */}
              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="font-bold text-xs text-white">📱 Phone Wallpaper</div>
                <div className="grid grid-cols-5 gap-2">
                  {PHONE_WALLPAPERS.map((wp) => {
                    const active = (player.phoneWallpaper || 'kinshasa_sunset') === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        aria-label={wp.label}
                        onClick={async () => {
                          const res = await apiCall('/api/player/character', {
                            phoneWallpaper: wp.id as PhoneWallpaperId,
                          });
                          if (res?.ok) onToast(`📱 Wallpaper: ${wp.label}`);
                        }}
                        className={`h-10 rounded-xl ${wp.swatchClass} border-2 ${
                          active ? 'border-white scale-105' : 'border-slate-700'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="font-bold text-xs text-white">{t('settings.language_section')}</div>
                <input
                  type="search"
                  value={langSearch}
                  onChange={(e) => setLangSearch(e.target.value)}
                  placeholder={t('settings.language_search')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                  {filteredLanguages.map((lang) => {
                    const active = player.language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => onSelectLanguage(lang.code)}
                        className={`p-2 rounded-xl border text-left text-xs ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-950 text-slate-200 border-slate-800'
                        }`}
                      >
                        {lang.flag} {lang.nativeName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="font-bold text-xs text-white">{t('settings.graphics_section')}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => {
                    const active = graphicsQuality === q;
                    return (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onChangeGraphicsQuality(q)}
                        className={`p-2 rounded-xl border text-[11px] font-semibold ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-950 text-slate-200 border-slate-800'
                        }`}
                      >
                        {t(`settings.graphics_${q}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="font-bold text-xs text-white">{t('settings.time_section')}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['local', 'kinshasa'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeClockMode(m)}
                      className={`p-2 rounded-xl border text-[11px] font-semibold ${
                        clockMode === m
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                          : 'bg-slate-950 text-slate-200 border-slate-800'
                      }`}
                    >
                      {m === 'local' ? t('settings.clock_local') : t('settings.clock_kinshasa')}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onCycleCamera}
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-left text-xs font-semibold text-white"
              >
                🎥 {t('phone.camera_mode')}:{' '}
                {cameraMode === 'house_isometric'
                  ? t('hud.camera_house_iso')
                  : cameraMode === 'third_person'
                    ? t('hud.camera_third_person')
                    : cameraMode === 'first_person'
                      ? t('hud.camera_first_person')
                      : t('hud.camera_cinematic')}
              </button>
              <button
                type="button"
                onClick={onToggleAudio}
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-left text-xs font-semibold text-white"
              >
                {audioMuted ? t('hud.audio_off') : t('hud.audio_on')}
              </button>
              <button
                type="button"
                onClick={onToggleTouchPad}
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-left text-xs font-semibold text-white"
              >
                📱 {t('settings.touch_pad')}: {showTouchPad ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                disabled={savingProfile}
                onClick={async () => {
                  setSavingProfile(true);
                  await onSaveProfile();
                  setSavingProfile(false);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-emerald-600/20 border border-emerald-500/50 text-left text-xs font-semibold text-emerald-200 disabled:opacity-50"
              >
                {savingProfile ? t('common.loading') : t('settings.save_profile')}
              </button>

              <div className="p-3 rounded-2xl bg-slate-900 border border-sky-500/35 space-y-2">
                <div className="font-bold text-xs text-sky-200">{t('settings.cloud_section')}</div>
                <div className="text-[11px] font-mono-num text-slate-300">
                  ID: <span className="text-amber-300">{player.id}</span> · v
                  {player.saveSchemaVersion || CURRENT_SAVE_SCHEMA_VERSION} · App v{GAME_VERSION}
                </div>
                <div className="text-[11px]">
                  {player.firebaseUid ||
                  (firebaseAuth.currentUser?.emailVerified ? firebaseAuth.currentUser.uid : null) ? (
                    <span className="text-emerald-300 font-semibold">{t('settings.cloud_linked')}</span>
                  ) : (
                    <span className="text-slate-400">{t('settings.cloud_not_linked')}</span>
                  )}
                </div>
                {onLinkGoogleCloud && !player.firebaseUid && (
                  <button
                    type="button"
                    disabled={linkingCloud}
                    onClick={async () => {
                      setLinkingCloud(true);
                      const err = await onLinkGoogleCloud();
                      setLinkingCloud(false);
                      if (err) {
                        onToast(`⚠️ ${err}`);
                        return;
                      }
                      const uid = firebaseAuth.currentUser?.emailVerified
                        ? firebaseAuth.currentUser.uid
                        : null;
                      if (uid) {
                        listCloudBackups(uid)
                          .then((list) => setCloudBackups(list))
                          .catch(() => {});
                      }
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-sky-500/20 border border-sky-500/50 text-left text-xs font-semibold text-sky-200 disabled:opacity-50"
                  >
                    {linkingCloud ? t('common.loading') : t('settings.cloud_link_btn')}
                  </button>
                )}
                {onCreateBackupNow && (
                  <button
                    type="button"
                    disabled={backingUp}
                    onClick={async () => {
                      setBackingUp(true);
                      const ok = await onCreateBackupNow();
                      setBackingUp(false);
                      if (ok) {
                        const uid = firebaseAuth.currentUser?.emailVerified
                          ? firebaseAuth.currentUser.uid
                          : null;
                        if (uid) {
                          listCloudBackups(uid)
                            .then((list) => setCloudBackups(list))
                            .catch(() => {});
                        }
                      }
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/45 text-left text-xs font-semibold text-emerald-200 disabled:opacity-50"
                  >
                    {backingUp ? t('common.loading') : t('settings.cloud_backup_now')}
                  </button>
                )}
                {cloudBackups.length > 0 && (
                  <div className="pt-1 border-t border-slate-800 space-y-0.5 text-[10px] font-mono-num text-slate-400">
                    {cloudBackups.slice(0, 2).map((b) => (
                      <div key={b.backupId} className="flex justify-between">
                        <span>☁️ {b.trigger}</span>
                        <span className="text-amber-300">{formatCDF(b.balanceCDF)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-left text-xs font-semibold text-slate-200"
              >
                🚪 {t('menu.logout')}
              </button>

              {!pwOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setPwOpen(true);
                    setPwError(null);
                    setPwCurrent('');
                    setPwNew('');
                    setPwConfirm('');
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-left text-xs font-semibold text-amber-200"
                >
                  {t('settings.change_password')}
                </button>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setPwError(null);
                    if (pwNew !== pwConfirm) {
                      setPwError(t('settings.password_mismatch'));
                      return;
                    }
                    setSavingPw(true);
                    const res = await apiCall('/api/profile/password', {
                      currentPassword: pwCurrent,
                      newPassword: pwNew,
                    });
                    setSavingPw(false);
                    if (!res?.ok) {
                      setPwError(res?.error || 'Could not update password');
                      return;
                    }
                    setPwOpen(false);
                    onToast(t('settings.password_updated'));
                  }}
                  className="p-3 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-2"
                >
                  <input
                    type="password"
                    required
                    value={pwCurrent}
                    onChange={(e) => setPwCurrent(e.target.value)}
                    placeholder={t('settings.current_password')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={pwNew}
                    onChange={(e) => setPwNew(e.target.value)}
                    placeholder={t('settings.new_password')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={pwConfirm}
                    onChange={(e) => setPwConfirm(e.target.value)}
                    placeholder={t('settings.confirm_new_password')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  {pwError && (
                    <div className="p-2 rounded-lg bg-red-500/20 text-[11px] text-red-200">⚠️ {pwError}</div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="submit"
                      disabled={savingPw}
                      className="min-h-[38px] rounded-xl bg-amber-500 text-slate-950 text-[11px] font-bold"
                    >
                      {t('settings.update_password_btn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPwOpen(false)}
                      className="min-h-[38px] rounded-xl bg-slate-800 text-slate-200 text-[11px] font-semibold"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                </form>
              )}

              {!deleteOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteOpen(true);
                    setDeleteError(null);
                    setDeletePassword('');
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-red-500/15 border border-red-500/40 text-left text-xs font-semibold text-red-300"
                >
                  {t('settings.delete_profile')}
                </button>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setDeleteError(null);
                    setDeletingProfile(true);
                    const err = await onDeleteProfile(deletePassword);
                    setDeletingProfile(false);
                    if (err) setDeleteError(err);
                  }}
                  className="p-3 rounded-2xl bg-red-950/35 border border-red-500/50 space-y-2"
                >
                  <p className="text-[11px] text-red-200">{t('settings.delete_desc')}</p>
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder={t('settings.delete_password_placeholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-red-500/40 text-xs text-white"
                  />
                  {deleteError && (
                    <div className="p-2 rounded-lg bg-red-500/20 text-[11px] text-red-200">⚠️ {deleteError}</div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="submit"
                      disabled={deletingProfile}
                      className="min-h-[38px] rounded-xl bg-red-600 text-white text-[11px] font-bold"
                    >
                      {t('settings.delete_confirm')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteOpen(false)}
                      className="min-h-[38px] rounded-xl bg-slate-800 text-slate-200 text-[11px] font-semibold"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* TUTORIAL */}
          {app === 'tutorial' && (
            <div className="space-y-2 text-xs text-slate-200 leading-relaxed">
              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">{t('tutorial.step1')}</div>
              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">{t('tutorial.step2')}</div>
              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">{t('tutorial.step3')}</div>
              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">{t('tutorial.step4')}</div>
            </div>
          )}
        </div>
      )}

      {/* Persistent Home Screen Dock */}
      {app === 'home' && (
        <div className="px-4 py-2 bg-slate-950/75 backdrop-blur-md border-t border-white/10 grid grid-cols-4 gap-2.5 shrink-0">
          {(
            [
              ['messages', '💬', 'bg-emerald-500/20'],
              ['mobile_money', '💸', 'bg-teal-500/20'],
              ['maps', '🗺️', 'bg-sky-500/20'],
              ['camera', '📷', 'bg-slate-700/60'],
            ] as const
          ).map(([id, ico, bg]) => (
            <button
              key={id}
              type="button"
              onClick={() => setApp(id)}
              className={`min-h-[44px] rounded-2xl ${bg} hover:brightness-125 text-lg flex items-center justify-center transition`}
            >
              {ico}
            </button>
          ))}
        </div>
      )}

      {/* Bottom Gesture Nav Bar */}
      <div className="h-11 px-6 bg-slate-950/90 border-t border-white/10 flex items-center justify-between text-xs text-slate-300 shrink-0">
        <button
          type="button"
          onClick={() => (app === 'home' ? onClose() : setApp('home'))}
          className="min-w-[44px] min-h-[40px] flex items-center justify-center hover:text-white font-semibold"
          aria-label={t('common.back')}
        >
          ◀
        </button>
        <button
          type="button"
          onClick={() => setApp('home')}
          className="min-w-[44px] min-h-[40px] flex items-center justify-center hover:text-white font-semibold"
          aria-label={t('phone.home')}
        >
          ⌂
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-w-[44px] min-h-[40px] flex items-center justify-center hover:text-amber-400 font-semibold"
          aria-label={t('phone.pocket')}
        >
          ✕
        </button>
      </div>
    </aside>
  );
}
