import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AuthAndCharScreen from './components/AuthAndCharScreen';
import CongoGistApp from './components/CongoGistApp';
import CongoPhone from './components/CongoPhone';
import CongoRadioPanel from './components/CongoRadioPanel';
import CongoWorldCanvas, {
  type CameraMode,
  type DoorTransitionState,
  type HouseDesignCanvasConfig,
  type LivePlayerAction,
  type NearestInteractable,
} from './components/CongoWorldCanvas';
import GameModals, { type ModalTab } from './components/GameModals';
import HouseDesignOverlay from './components/HouseDesignOverlay';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import SocialAndSettingsModals from './components/SocialAndSettingsModals';
import TouchJoystick from './components/TouchJoystick';
import { CONGO_TRACKS, audioEngine, type CongoTrackId } from './engine/audioEngine';
import { useServiceWorkerUpdate } from './hooks/useAppInstallAndUpdates';
import {
  BUILDING_MATERIALS,
  CITIES,
  FURNITURE_STYLE_META,
  JOBS,
  JOB_TASKS_BY_ID,
  SHIFT_DURATION_MS,
  SHOP_ITEMS,
  STARTER_PROPERTY_ID,
  SUPPORTED_LANGUAGES,
  VEHICLES,
  createDefaultHouseDesign,
  formatCDF,
  formatDuration,
  formatShiftHour,
  formatWorkDaysLabel,
  getAcceptedWorkBuildings,
  getClientCalendarInfo,
  getLandmarkEntranceCoords,
  getRealTimeOfDay,
  getShopItemsForStore,
} from './shared/gameData';
import { GAME_UPDATE_SUMMARY, GAME_VERSION } from './shared/gameVersion';
import {
  auth as firebaseAuth,
  loadCloudSave,
  signInWithGoogleCloud,
  signOutCloud,
  subscribeFirebaseAuth,
  syncCloudSave,
} from './services/firebasePersistence';
import type { TranslationDict } from './shared/i18n';
import { translate } from './shared/translations';
import type {
  ActiveRideRequest,
  ActiveVenueState,
  BuildingMaterialId,
  BuildingType,
  CharacterCustomization,
  ChatMessage,
  CustomHouseDesign,
  DesignCameraView,
  DesignToolId,
  GardenElementType,
  GistPost,
  GraphicsQuality,
  HousePartyInvite,
  LanguageMeta,
  PlayerNotification,
  PlayerProfile,
  PublicPlayerSummary,
  RideLookMode,
  RideTierId,
  RideTrafficState,
  TradeOffer,
  WorldEnvironmentState,
} from './shared/types';

const LANG_STORAGE_KEY = 'congo_life_lang';
const GFX_STORAGE_KEY = 'congo_life_gfx';
const CLOCK_MODE_STORAGE_KEY = 'congo_life_clock_mode';
const LAST_IDENTIFIER_KEY = 'congo_life_last_identifier';
const SAVED_EMAIL_KEY = 'congo_life_saved_email';
const SEEN_VERSION_STORAGE_KEY = 'congo_life_seen_version';

function buildingTypeToModal(type: BuildingType): ModalTab {
  switch (type) {
    case 'bank':
    case 'market':
    case 'shop':
    case 'supermarket':
    case 'shopping_center':
    case 'clothing_store':
    case 'furniture_shop':
    case 'electronics_shop':
      return 'inventory';
    case 'bus_station':
    case 'airport':
    case 'park':
      return 'world';
    case 'dealership':
    case 'gas_station':
    case 'mechanic_garage':
    case 'marina':
      return 'vehicles';
    case 'housing':
    case 'residential_house':
      return 'housing';
    case 'stadium':
    default:
      return 'jobs';
  }
}

function isAdminUrlRequest(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    params.get('tab') === 'admin' ||
    hash === '#admin' ||
    hash.startsWith('#/admin')
  );
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [sessionChecking, setSessionChecking] = useState(true);
  const [needsCustomize, setNeedsCustomize] = useState(false);
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  const [initialRecoveryKey, setInitialRecoveryKey] = useState<string | null>(null);
  const [world, setWorld] = useState<WorldEnvironmentState>({
    timeOfDay: 10.5,
    weather: 'sunny',
    taxRate: 0.05,
    salaryMultiplier: 1.0,
    priceMultiplier: 1.0,
    announcement: '',
  });
  const [remotePlayers, setRemotePlayers] = useState<PublicPlayerSummary[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [gists, setGists] = useState<GistPost[]>([]);
  const [gistProfiles, setGistProfiles] = useState<PublicPlayerSummary[]>([]);
  const [gistOpen, setGistOpen] = useState(false);
  const [unreadGistCount, setUnreadGistCount] = useState(0);
  const gistOpenRef = useRef(false);
  gistOpenRef.current = gistOpen;
  const [notifications, setNotifications] = useState<PlayerNotification[]>([]);
  const notificationsRef = useRef<PlayerNotification[]>([]);
  notificationsRef.current = notifications;
  const [languages, setLanguages] = useState<LanguageMeta[]>(SUPPORTED_LANGUAGES);
  const [translationOverrides, setTranslationOverrides] = useState<Record<string, TranslationDict>>({});
  const [guestLang, setGuestLang] = useState<string>(
    () => localStorage.getItem(LANG_STORAGE_KEY) || 'en',
  );

  const [activeTab, setActiveTab] = useState<ModalTab>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [drivingMode, setDrivingMode] = useState(false);
  const [runwayLaunch, setRunwayLaunch] = useState<{
    seq: number;
    x: number;
    z: number;
    yaw: number;
  } | null>(null);
  const [boatLaunch, setBoatLaunch] = useState<{
    seq: number;
    x: number;
    z: number;
    yaw: number;
  } | null>(null);
  const [trades, setTrades] = useState<TradeOffer[]>([]);
  const [incomingPartyInvite, setIncomingPartyInvite] = useState<HousePartyInvite | null>(null);
  const [marinaModal, setMarinaModal] = useState<'marina_pier' | 'island_dock' | null>(null);
  const [penaltyGame, setPenaltyGame] = useState<{
    open: boolean;
    kickIndex: number;
    goals: number;
    saves: number;
    lastOutcome: 'goal' | 'saved' | null;
    lastChoice: 'left' | 'center' | 'right' | null;
    lastKeeperDive: 'left' | 'center' | 'right' | null;
    finished: boolean;
    busy: boolean;
    prizeCDF: number;
  }>({
    open: false,
    kickIndex: 0,
    goals: 0,
    saves: 0,
    lastOutcome: null,
    lastChoice: null,
    lastKeeperDive: null,
    finished: false,
    busy: false,
    prizeCDF: 0,
  });
  const [cameraMode, setCameraMode] = useState<CameraMode>('house_isometric');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(GFX_STORAGE_KEY) : null;
    if (saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'ultra') return saved;
    const isMobile =
      typeof window !== 'undefined' && (window.innerWidth < 900 || 'ontouchstart' in window);
    return isMobile ? 'medium' : 'high';
  });
  const [insidePropertyId, setInsidePropertyId] = useState<string | null>(null);
  const [insideVenue, setInsideVenue] = useState<ActiveVenueState | null>(null);
  const [shopBasket, setShopBasket] = useState<{ itemId: string; quantity: number }[]>([]);
  const [carryingBagsUntil, setCarryingBagsUntil] = useState<number>(0);
  const [pendingDoor, setPendingDoor] = useState<{
    transition: DoorTransitionState;
    apply: () => void;
  } | null>(null);
  const [isDesigningHouse, setIsDesigningHouse] = useState(false);
  const [designCameraView, setDesignCameraView] = useState<DesignCameraView>('isometric');
  const [designTool, setDesignTool] = useState<DesignToolId>('furniture');
  const [draftDesign, setDraftDesign] = useState<CustomHouseDesign | null>(null);
  const [designHistory, setDesignHistory] = useState<{
    past: CustomHouseDesign[];
    future: CustomHouseDesign[];
  }>({ past: [], future: [] });
  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState<string>('furn_sofa');
  const [previewColor, setPreviewColor] = useState<string>('#b45309');
  const [previewStyle, setPreviewStyle] = useState<string>('sectional_luxe');
  const [previewRotation, setPreviewRotation] = useState<number>(0);
  const [nearestLandmark, setNearestLandmark] = useState<NearestInteractable | null>(null);
  const [activeAction, setActiveAction] = useState<LivePlayerAction | null>(null);
  const [activeRide, setActiveRide] = useState<ActiveRideRequest | null>(null);
  const [rideLookMode, setRideLookMode] = useState<RideLookMode>('surround');
  const [rideStatus, setRideStatus] = useState<{
    trafficState: RideTrafficState;
    remainingMeters: number;
  } | null>(null);
  const activeRideRef = useRef<ActiveRideRequest | null>(null);
  activeRideRef.current = activeRide;
  const [toast, setToast] = useState<string | null>(null);
  const [updateBanner, setUpdateBanner] = useState<{
    version: string;
    summary: string;
    needsReload?: boolean;
  } | null>(null);
  const dismissedVersionRef = useRef<string | null>(null);
  const { needRefresh, applyUpdate } = useServiceWorkerUpdate();
  const [audioMuted, setAudioMuted] = useState(() => audioEngine.isMuted());
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioTrackId, setAudioTrackId] = useState<CongoTrackId>(() => audioEngine.getState().trackId);
  const [radioOpen, setRadioOpen] = useState(false);
  const [adminUrlRequested, setAdminUrlRequested] = useState<boolean>(() => isAdminUrlRequest());
  const [clockMode, setClockMode] = useState<'local' | 'kinshasa'>(() => {
    if (typeof window === 'undefined') return 'local';
    return localStorage.getItem(CLOCK_MODE_STORAGE_KEY) === 'kinshasa' ? 'kinshasa' : 'local';
  });
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [livePos, setLivePos] = useState<{ x: number; y: number; z: number; yaw: number } | null>(null);
  const lastLivePosRef = useRef<{ x: number; z: number; yaw: number }>({ x: 0, z: 18, yaw: Math.PI });
  const [showTouchPad, setShowTouchPad] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 900 || 'ontouchstart' in window : false,
  );

  const wsRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  const insidePropertyIdRef = useRef<string | null>(null);
  insidePropertyIdRef.current = insidePropertyId;
  const insideVenueRef = useRef<ActiveVenueState | null>(null);
  insideVenueRef.current = insideVenue;
  const pendingDoorRef = useRef(pendingDoor);
  pendingDoorRef.current = pendingDoor;
  const playerRef = useRef<PlayerProfile | null>(null);
  playerRef.current = player;
  const effectiveHourRef = useRef<number>(10.5);
  const calendarRef = useRef<{ hour: number; dayOfWeek: number; dateKey: string }>({
    hour: 10.5,
    dayOfWeek: 1,
    dateKey: '',
  });
  const clockModeRef = useRef<'local' | 'kinshasa'>(clockMode);
  clockModeRef.current = clockMode;
  const autoClaimedEndsAtRef = useRef<number>(0);
  const prevShiftRef = useRef<{ endsAt: number; netPayCDF: number; shiftsCompleted: number } | null>(null);
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const cameraZoomDeltaRef = useRef(0);
  const captureWorldPhotoRef = useRef<(() => string | null) | null>(null);
  const handleRegisterCapturePhoto = useCallback((fn: (() => string | null) | null) => {
    captureWorldPhotoRef.current = fn;
  }, []);
  const captureWorldPhoto = useCallback(() => {
    return captureWorldPhotoRef.current ? captureWorldPhotoRef.current() : null;
  }, []);

  const currentLang = player?.language || guestLang;
  const activeLangMeta = useMemo(
    () => languages.find((l) => l.code === currentLang),
    [languages, currentLang],
  );

  useEffect(() => {
    document.documentElement.dir = activeLangMeta?.rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = currentLang;
  }, [activeLangMeta, currentLang]);

  useEffect(() => {
    return audioEngine.subscribe((st) => {
      setAudioMuted(st.muted);
      setAudioPlaying(st.playing);
      setAudioTrackId(st.trackId);
    });
  }, []);

  useEffect(() => {
    if (!player) return;
    const handleUnlock = () => {
      audioEngine.unlockFromGesture();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [player]);

  const currentTrackMeta = useMemo(
    () => CONGO_TRACKS.find((tr) => tr.id === audioTrackId) || CONGO_TRACKS[0],
    [audioTrackId],
  );

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) =>
      translate(currentLang, key, vars, translationOverrides),
    [currentLang, translationOverrides],
  );
  const tRef = useRef(t);
  tRef.current = t;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const resolveHomePropertyId = useCallback((p?: PlayerProfile | null): string => {
    const h = p?.housing;
    return (
      h?.activePropertyId ||
      h?.ownedPropertyIds?.[0] ||
      h?.rentedPropertyId ||
      STARTER_PROPERTY_ID
    );
  }, []);

  const enterOwnHouseAtStart = useCallback(
    (p?: PlayerProfile | null) => {
      const homeId = resolveHomePropertyId(p);
      setIsDesigningHouse(false);
      setInsideVenue(null);
      setShopBasket([]);
      setDrivingMode(false);
      setActiveRide(null);
      setRideStatus(null);
      setInsidePropertyId(homeId);
      setCameraMode('house_isometric');
    },
    [resolveHomePropertyId],
  );

  // Load languages, translation overrides & restore saved profile session on startup
  useEffect(() => {
    fetch('/api/translations')
      .then((r) => r.json())
      .then((d) => {
        if (d.languages) setLanguages(d.languages);
        if (d.overrides) setTranslationOverrides(d.overrides);
      })
      .catch(() => {});

    fetch('/api/gist/public')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.gists) setGists(d.gists);
        if (d?.profiles) setGistProfiles(d.profiles);
      })
      .catch(() => {});

    fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'include',
      headers: { 'X-Requested-With': 'CongoLife' },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (data?.player) {
          if (data.token) setToken(data.token);
          setPlayer(data.player);
          setNotifications(data.notifications || []);
          if (data.world) setWorld(data.world);
          localStorage.setItem(LANG_STORAGE_KEY, data.player.language || 'en');
          if (data.player.email) {
            localStorage.setItem(SAVED_EMAIL_KEY, data.player.email);
            localStorage.setItem(LAST_IDENTIFIER_KEY, data.player.email);
          } else if (data.player.username) {
            localStorage.setItem(LAST_IDENTIFIER_KEY, data.player.username);
          }
          if (data.player.position) {
            lastLivePosRef.current = {
              x: data.player.position.x,
              z: data.player.position.z,
              yaw: data.player.position.yaw,
            };
          }
          enterOwnHouseAtStart(data.player);
        }
      })
      .catch(() => {})
      .finally(() => setSessionChecking(false));
  }, [enterOwnHouseAtStart]);

  // Flush latest player position & progress automatically when tab hides or closes
  useEffect(() => {
    if (!player) return;
    const flushSave = () => {
      fetch('/api/profile/save', {
        method: 'POST',
        credentials: 'include',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CongoLife',
          ...(tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}),
        },
        body: JSON.stringify({
          position: { ...lastLivePosRef.current, y: 0 },
        }),
      }).catch(() => {});
      const curPlayer = playerRef.current;
      const verifiedUid = firebaseAuth.currentUser?.emailVerified
        ? firebaseAuth.currentUser.uid
        : null;
      if (verifiedUid && curPlayer && (!curPlayer.firebaseUid || curPlayer.firebaseUid === verifiedUid)) {
        syncCloudSave(verifiedUid, curPlayer, notificationsRef.current, 'window_hide', false).catch(
          () => {},
        );
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushSave();
    };
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [player?.id]);

  // Monitor verified Firebase Cloud Auth state & auto-sync progress permanently to Firestore
  const cloudAutoRestoreTriedRef = useRef(false);
  useEffect(() => {
    const unsub = subscribeFirebaseAuth((user) => {
      setFirebaseUid(user && user.emailVerified ? user.uid : null);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (sessionChecking || player || !firebaseUid || justLoggedOut) return;
    if (cloudAutoRestoreTriedRef.current) return;
    const fbUser = firebaseAuth.currentUser;
    if (!fbUser || !fbUser.emailVerified) return;
    cloudAutoRestoreTriedRef.current = true;
    (async () => {
      try {
        const idToken = await fbUser.getIdToken();
        const snap = await loadCloudSave(fbUser.uid).catch(() => null);
        const res = await fetch('/api/auth/firebase-google', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'CongoLife',
          },
          body: JSON.stringify({
            idToken,
            language: guestLang,
            cloudSave: snap?.player,
            cloudNotifications: snap?.notifications,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data?.player) return;
        setToken(data.token);
        setPlayer(data.player);
        setNotifications(data.notifications || []);
        if (data.world) setWorld(data.world);
        if (data.player?.position) {
          lastLivePosRef.current = {
            x: data.player.position.x,
            z: data.player.position.z,
            yaw: data.player.position.yaw,
          };
          setLivePos(data.player.position);
        }
        enterOwnHouseAtStart(data.player);
      } catch {
        // Silent fallback to login screen
      }
    })();
  }, [sessionChecking, player, firebaseUid, justLoggedOut, guestLang, enterOwnHouseAtStart]);

  useEffect(() => {
    if (!player || !firebaseUid) return;
    if (player.firebaseUid && player.firebaseUid !== firebaseUid) return;
    const timer = window.setTimeout(() => {
      syncCloudSave(firebaseUid, player, notificationsRef.current, 'auto_save', false).catch(
        (err) => console.error('Auto cloud sync skipped:', err),
      );
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [
    firebaseUid,
    player?.id,
    player?.firebaseUid,
    player?.balanceCDF,
    player?.bankSavingsCDF,
    player?.totalEarnedCDF,
    player?.cityId,
    player?.language,
    player?.housing,
    player?.vehicles,
    player?.businesses,
    player?.job,
    player?.inventory,
    player?.completedMissionIds,
    player?.footballPredictions,
    player?.footballStats,
    player?.character,
    player?.lastActiveAt,
  ]);

  // Monitor URL changes so manual /admin navigation is checked & enforced
  useEffect(() => {
    const syncUrl = () => setAdminUrlRequested(isAdminUrlRequest());
    window.addEventListener('popstate', syncUrl);
    window.addEventListener('hashchange', syncUrl);
    return () => {
      window.removeEventListener('popstate', syncUrl);
      window.removeEventListener('hashchange', syncUrl);
    };
  }, []);

  useEffect(() => {
    if (adminUrlRequested && player?.role === 'admin') {
      setActiveTab('admin');
    } else if (activeTab === 'admin' && player && player.role !== 'admin') {
      setActiveTab(null);
    }
  }, [adminUrlRequested, player, activeTab]);

  // Keyboard H toggle for Zen/Cinema HUD hide, P toggle for Smartphone
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      if (e.code === 'KeyH') setHudHidden((prev) => !prev);
      if (e.code === 'KeyV') {
        audioEngine.playClick();
        setCameraMode((m) => {
          if (insidePropertyIdRef.current) {
            return m === 'house_isometric'
              ? 'third_person'
              : m === 'third_person'
                ? 'first_person'
                : 'house_isometric';
          }
          return m === 'first_person' ? 'third_person' : 'first_person';
        });
      }
      if (e.code === 'KeyP') {
        audioEngine.playClick();
        setPhoneOpen((prev) => {
          const next = !prev;
          if (next) setActiveTab(null);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // WebSocket real-time multiplayer connection
  useEffect(() => {
    if (!token) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }

    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ event: 'auth', data: { token: tokenRef.current } }));
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { event: string; data: any };
          if (msg.event === 'init') {
            if (msg.data?.world) setWorld(msg.data.world);
            if (msg.data?.chatMessages) setChatMessages(msg.data.chatMessages);
            if (msg.data?.gists) setGists(msg.data.gists);
          } else if (msg.event === 'world:update') {
            setWorld(msg.data);
            audioEngine.setWeatherRain(msg.data?.weather === 'rain');
            const remoteVer = msg.data?.gameVersion;
            if (remoteVer && remoteVer !== GAME_VERSION) {
              setUpdateBanner({
                version: remoteVer,
                summary: msg.data?.updateSummary || GAME_UPDATE_SUMMARY,
                needsReload: true,
              });
              setNotifications((prev) => {
                if (prev.some((n) => n.titleKey === 'notif.game_updated_title' && n.vars?.version === remoteVer)) {
                  return prev;
                }
                return [
                  {
                    id: `live_upd_${remoteVer}`,
                    emoji: '🆕',
                    titleKey: 'notif.game_updated_title',
                    bodyKey: 'notif.game_updated_body',
                    vars: {
                      version: remoteVer,
                      summary: msg.data?.updateSummary || GAME_UPDATE_SUMMARY,
                    },
                    createdAt: Date.now(),
                    read: false,
                  },
                  ...prev,
                ];
              });
            }
          } else if (msg.event === 'presence:list') {
            setRemotePlayers(msg.data);
            setGistProfiles(msg.data);
          } else if (msg.event === 'player:moved') {
            const d = msg.data;
            setRemotePlayers((prev) =>
              prev.map((rp) =>
                rp.id === d.id
                  ? {
                      ...rp,
                      cityId: d.cityId,
                      position: d.position,
                      activeVehicleModelId: d.activeVehicleModelId,
                    }
                  : rp,
              ),
            );
          } else if (msg.event === 'chat:message') {
            const incoming = msg.data as ChatMessage;
            setChatMessages((prev) =>
              prev.some((x) => x.id === incoming.id) ? prev : [...prev.slice(-150), incoming],
            );
          } else if (msg.event === 'gist:created') {
            const incoming = msg.data as GistPost;
            setGists((prev) =>
              prev.some((x) => x.id === incoming.id) ? prev : [incoming, ...prev].slice(0, 180),
            );
            if (!gistOpenRef.current) {
              setUnreadGistCount((c) => c + 1);
            }
          } else if (msg.event === 'gist:updated') {
            const updated = msg.data as GistPost;
            setGists((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
          } else if (msg.event === 'gist:deleted') {
            const delId = msg.data?.id as string | undefined;
            if (delId) {
              setGists((prev) => prev.filter((x) => x.id !== delId));
            }
          } else if (msg.event === 'player:sync') {
            if (msg.data?.player) {
              const nextP = msg.data.player as PlayerProfile;
              const prev = prevShiftRef.current;
              if (
                prev &&
                !nextP.job?.activeShift &&
                (nextP.job?.shiftsCompleted ?? 0) > prev.shiftsCompleted
              ) {
                showToast(
                  tRef.current('jobs.shift_completed', {
                    amount: prev.netPayCDF.toLocaleString('en-US'),
                  }),
                );
                audioEngine.playCoinSound();
                setActiveAction({
                  id: `shift-done-${Date.now()}`,
                  pose: 'celebrate',
                  emoji: '🎉',
                  label: tRef.current('notif.shift_complete_title'),
                  rewardText: `+${formatCDF(prev.netPayCDF)}`,
                  durationMs: 2600,
                  startedAt: Date.now(),
                });
              }
              setPlayer(nextP);
            }
            if (msg.data?.notifications) setNotifications(msg.data.notifications);
          } else if (msg.event === 'player:money_received' && msg.data) {
            const amt = Number(msg.data.amount || 0);
            const fromName = String(msg.data.fromName || 'Citizen');
            audioEngine.playCoinSound();
            showToast(`💸 ${fromName} sent you ${amt.toLocaleString('en-US')} CDF!`);
          } else if (msg.event === 'player:waved') {
            showToast(`👋 ${msg.data.fromName}`);
          } else if (msg.event === 'translations:update') {
            if (msg.data?.languages) setLanguages(msg.data.languages);
            if (msg.data?.overrides) setTranslationOverrides(msg.data.overrides);
          } else if (msg.event === 'trade:update') {
            fetch('/api/trades', {
              method: 'GET',
              credentials: 'include',
              headers: {
                'X-Requested-With': 'CongoLife',
                ...(tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}),
              },
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (d?.trades) setTrades(d.trades);
              })
              .catch(() => {});
            showToast('🤝 Citizen trade update!');
          } else if (msg.event === 'party:invite' && msg.data) {
            const inv = msg.data as HousePartyInvite;
            setIncomingPartyInvite(inv);
            showToast(`🎉 ${inv.hostName} invited you to a house party!`);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [token, showToast]);

  // Automatically alert players in-game whenever a new game update or live Service Worker build arrives
  useEffect(() => {
    if (!player) return;
    if (dismissedVersionRef.current === GAME_VERSION) return;
    const seen = localStorage.getItem(SEEN_VERSION_STORAGE_KEY);
    const hasUnreadUpdateNotif = notifications.some(
      (n) => !n.read && n.titleKey === 'notif.game_updated_title',
    );
    if (seen !== GAME_VERSION || hasUnreadUpdateNotif) {
      setUpdateBanner({
        version: GAME_VERSION,
        summary: GAME_UPDATE_SUMMARY,
        needsReload: false,
      });
    }
  }, [player?.id, notifications]);

  useEffect(() => {
    if (!needRefresh) return;
    setUpdateBanner({
      version: world.gameVersion || 'New Update',
      summary: world.updateSummary || GAME_UPDATE_SUMMARY,
      needsReload: true,
    });
    setNotifications((prev) => {
      const id = `sw_upd_${Date.now()}`;
      if (prev.some((n) => !n.read && n.titleKey === 'notif.game_updated_title')) return prev;
      return [
        {
          id,
          emoji: '🆕',
          titleKey: 'notif.game_updated_title',
          bodyKey: 'notif.game_updated_body',
          vars: {
            version: world.gameVersion || GAME_VERSION,
            summary: world.updateSummary || GAME_UPDATE_SUMMARY,
          },
          createdAt: Date.now(),
          read: false,
        },
        ...prev,
      ];
    });
  }, [needRefresh, world.gameVersion, world.updateSummary]);

  const apiCall = useCallback(
    async (path: string, body?: unknown, method: 'POST' | 'GET' = 'POST') => {
      try {
        let reqBody = body as Record<string, any> | undefined;
        if (method === 'POST' && path === '/api/jobs/work') {
          const cal = getClientCalendarInfo(clockModeRef.current);
          reqBody = {
            clientHour: cal.hour,
            clientDay: cal.dayOfWeek,
            clientDate: cal.dateKey,
            ...(reqBody || {}),
          };
        }
        const res = await fetch(path, {
          method,
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'CongoLife',
            ...(tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}),
          },
          body: method === 'POST' ? JSON.stringify(reqBody ?? {}) : undefined,
        });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 401) {
            setToken(null);
            setPlayer(null);
            setJustLoggedOut(true);
          }
          showToast(`⚠️ ${data.error || 'Action failed'}`);
          return { ok: false, error: data.error };
        }
        if (data.player) {
          setPlayer(data.player);
          if (data.player.email) {
            localStorage.setItem(SAVED_EMAIL_KEY, data.player.email);
            localStorage.setItem(LAST_IDENTIFIER_KEY, data.player.email);
          }
        }
        if (data.notifications) setNotifications(data.notifications);
        if (data.world) setWorld(data.world);
        if (data.languages) setLanguages(data.languages);
        if (data.overrides) setTranslationOverrides(data.overrides);
        if (
          method === 'POST' &&
          !path.startsWith('/api/gist/') &&
          !path.startsWith('/api/admin/') &&
          path !== '/api/profile/password'
        ) {
          audioEngine.playCoinSound();
        }

        // Trigger live 3D character/vehicle action playback for key life actions
        const payload = reqBody;
        const now = Date.now();
        if (path === '/api/jobs/complete' || (path === '/api/jobs/work' && data.completed)) {
          if (data.completed) {
            const amt = Number(data.earnedCDF || 0);
            showToast(tRef.current('jobs.shift_completed', { amount: amt.toLocaleString('en-US') }));
            setActiveAction({
              id: `shift-done-${now}`,
              pose: 'celebrate',
              emoji: '🎉',
              label: tRef.current('notif.shift_complete_title'),
              rewardText: `+${formatCDF(amt)}`,
              durationMs: 3000,
              startedAt: now,
            });
          }
        } else if (path === '/api/inventory/use') {
          const itemDef = SHOP_ITEMS.find((i) => i.id === payload?.itemId);
          if (itemDef) {
            setActiveTab(null);
            setPhoneOpen(false);
            if (itemDef.category === 'food') {
              setActiveAction({
                id: `eat-${now}`,
                pose: 'eat',
                emoji: itemDef.emoji,
                label: tRef.current(itemDef.titleKey),
                rewardText: itemDef.hungerGain ? `+${itemDef.hungerGain}% 🍲` : undefined,
                durationMs: 2400,
                startedAt: now,
              });
            } else if (itemDef.category === 'drink') {
              setActiveAction({
                id: `drink-${now}`,
                pose: 'drink',
                emoji: itemDef.emoji,
                label: tRef.current(itemDef.titleKey),
                rewardText: itemDef.energyGain ? `+${itemDef.energyGain}% ⚡` : undefined,
                durationMs: 2200,
                startedAt: now,
              });
            } else if (itemDef.category === 'vehicle_supply') {
              setInsidePropertyId(null);
              setActiveAction({
                id: `supply-${now}`,
                pose: 'work_craft',
                emoji: itemDef.emoji,
                label: tRef.current(itemDef.titleKey),
                durationMs: 2200,
                startedAt: now,
              });
            } else if (itemDef.category === 'fashion') {
              setActiveAction({
                id: `style-${now}`,
                pose: 'celebrate',
                emoji: itemDef.emoji,
                label: tRef.current(itemDef.titleKey),
                durationMs: 2000,
                startedAt: now,
              });
            }
          }
        } else if (path === '/api/housing/rest') {
          setActiveTab(null);
          setPhoneOpen(false);
          setActiveAction({
            id: `rest-${now}`,
            pose: insidePropertyIdRef.current ? 'sleep' : 'rest',
            emoji: '🛏️',
            label: tRef.current('house.rest'),
            rewardText: '⚡ +Energy',
            targetInteriorType: insidePropertyIdRef.current ? 'bed' : undefined,
            durationMs: insidePropertyIdRef.current ? 5000 : 2600,
            startedAt: now,
          });
        } else if (path === '/api/businesses/collect') {
          setActiveTab(null);
          setPhoneOpen(false);
          setInsidePropertyId(null);
          setActiveAction({
            id: `collect-${now}`,
            pose: 'celebrate',
            emoji: '💰',
            label: tRef.current('nav.businesses'),
            rewardText: data.collectedCDF ? `+${formatCDF(data.collectedCDF)}` : undefined,
            durationMs: 2200,
            startedAt: now,
          });
        } else if (
          path === '/api/businesses/action' &&
          ['hire', 'restock', 'upgrade'].includes(String(payload?.action || ''))
        ) {
          setActiveTab(null);
          setPhoneOpen(false);
          setInsidePropertyId(null);
          setActiveAction({
            id: `biz-${now}`,
            pose: 'work_service',
            emoji: '🏪',
            label: tRef.current('nav.businesses'),
            durationMs: 2200,
            startedAt: now,
          });
        } else if (path === '/api/vehicles/service') {
          setActiveTab(null);
          setPhoneOpen(false);
          setInsidePropertyId(null);
          setActiveAction({
            id: `vehsvc-${now}`,
            pose: 'work_craft',
            emoji: payload?.service === 'refuel' ? '⛽' : '🔧',
            label: tRef.current('nav.vehicles'),
            durationMs: 2200,
            startedAt: now,
          });
        } else if (path === '/api/city/travel') {
          setActiveRide(null);
          setRideStatus(null);
        }

        return { ok: true, data };
      } catch {
        showToast('⚠️ Connection error');
        return { ok: false };
      }
    },
    [showToast],
  );

  const handleLogin = async (identifier: string, password: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CongoLife',
        },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) return data.error || 'Incorrect email/username or password.';
      setToken(data.token);
      setPlayer(data.player);
      setNotifications(data.notifications || []);
      if (data.world) setWorld(data.world);
      setNeedsCustomize(false);
      setInitialRecoveryKey(null);
      setJustLoggedOut(false);
      if (data.player?.position) {
        lastLivePosRef.current = {
          x: data.player.position.x,
          z: data.player.position.z,
          yaw: data.player.position.yaw,
        };
        setLivePos(data.player.position);
      }
      localStorage.setItem(LANG_STORAGE_KEY, data.player.language || 'en');
      const savedLoginId = data.player.email || data.player.username || identifier.trim();
      if (data.player.email) localStorage.setItem(SAVED_EMAIL_KEY, data.player.email);
      localStorage.setItem(LAST_IDENTIFIER_KEY, savedLoginId);
      enterOwnHouseAtStart(data.player);
      return null;
    } catch {
      return 'Connection error. Please try again.';
    }
  };

  const handleRegister = async (username: string, email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CongoLife',
        },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim().toLowerCase(),
          password,
          language: guestLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) return data.error || 'Registration failed';
      setToken(data.token);
      setPlayer(data.player);
      setNotifications(data.notifications || []);
      if (data.world) setWorld(data.world);
      setJustLoggedOut(false);
      if (data.player?.position) {
        lastLivePosRef.current = {
          x: data.player.position.x,
          z: data.player.position.z,
          yaw: data.player.position.yaw,
        };
        setLivePos(data.player.position);
      }
      const savedEmail = data.player.email || email.trim().toLowerCase();
      if (savedEmail) {
        localStorage.setItem(SAVED_EMAIL_KEY, savedEmail);
        localStorage.setItem(LAST_IDENTIFIER_KEY, savedEmail);
      }
      if (data.recoveryKey) {
        setInitialRecoveryKey(data.recoveryKey);
      }
      enterOwnHouseAtStart(data.player);
      setNeedsCustomize(true);
      return null;
    } catch {
      return 'Connection error. Please try again.';
    }
  };

  const handleRequestResetCode = async (identifier: string) => {
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CongoLife',
        },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Request failed' };
      return { ok: true, emailSent: Boolean(data.emailSent), message: data.message };
    } catch {
      return { ok: false, error: 'Connection error' };
    }
  };

  const handleResetPassword = async (
    identifier: string,
    resetCode: string,
    newPassword: string,
  ) => {
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CongoLife',
        },
        body: JSON.stringify({ identifier: identifier.trim(), resetCode: resetCode.trim(), newPassword }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Reset failed' };
      setToken(data.token);
      setPlayer(data.player);
      setNotifications(data.notifications || []);
      if (data.world) setWorld(data.world);
      setNeedsCustomize(false);
      setJustLoggedOut(false);
      if (data.player?.position) {
        lastLivePosRef.current = {
          x: data.player.position.x,
          z: data.player.position.z,
          yaw: data.player.position.yaw,
        };
        setLivePos(data.player.position);
      }
      localStorage.setItem(LANG_STORAGE_KEY, data.player.language || 'en');
      if (data.player?.email) {
        localStorage.setItem(SAVED_EMAIL_KEY, data.player.email);
        localStorage.setItem(LAST_IDENTIFIER_KEY, data.player.email);
      }
      enterOwnHouseAtStart(data.player);
      if (data.recoveryKey) {
        setInitialRecoveryKey(data.recoveryKey);
        showToast('🔐 Password reset! Save your new recovery key.');
      } else {
        showToast('🔐 Password reset and signed in!');
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Connection error' };
    }
  };

  const handleGoogleLogin = async (): Promise<string | null> => {
    try {
      const { user, idToken } = await signInWithGoogleCloud();
      let cloudSave: PlayerProfile | undefined;
      let cloudNotifications: PlayerNotification[] | undefined;
      try {
        const snap = await loadCloudSave(user.uid);
        if (snap?.player) {
          cloudSave = snap.player;
          cloudNotifications = snap.notifications;
        }
      } catch (err) {
        console.error('Load cloud save before login failed:', err);
      }

      const res = await fetch('/api/auth/firebase-google', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CongoLife',
        },
        body: JSON.stringify({
          idToken,
          language: guestLang,
          cloudSave,
          cloudNotifications,
        }),
      });
      const data = await res.json();
      if (!res.ok) return data.error || 'Google sign-in failed.';

      setToken(data.token);
      setPlayer(data.player);
      setNotifications(data.notifications || []);
      if (data.world) setWorld(data.world);
      setNeedsCustomize(Boolean(data.isNewCitizen));
      setInitialRecoveryKey(null);
      setJustLoggedOut(false);
      if (data.player?.position) {
        lastLivePosRef.current = {
          x: data.player.position.x,
          z: data.player.position.z,
          yaw: data.player.position.yaw,
        };
        setLivePos(data.player.position);
      }
      localStorage.setItem(LANG_STORAGE_KEY, data.player.language || 'en');
      const savedLoginId = data.player.email || data.player.username || '';
      if (data.player.email) localStorage.setItem(SAVED_EMAIL_KEY, data.player.email);
      if (savedLoginId) localStorage.setItem(LAST_IDENTIFIER_KEY, savedLoginId);
      enterOwnHouseAtStart(data.player);
      syncCloudSave(
        user.uid,
        data.player,
        data.notifications || [],
        data.isNewCitizen ? 'account_created' : 'login_sync',
        Boolean(data.isNewCitizen),
      ).catch((err) => console.error('Post-login cloud sync error:', err));
      showToast(data.restoredFromCloud ? '☁️ Cloud account restored!' : '☁️ Signed in with Google!');
      return null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        return 'Google sign-in popup was closed.';
      }
      return msg || 'Could not complete Google sign-in.';
    }
  };

  const handleLinkGoogleCloud = useCallback(async (): Promise<string | null> => {
    try {
      const { user, idToken } = await signInWithGoogleCloud();
      const res = await apiCall('/api/profile/link-firebase', { idToken });
      if (!res?.ok) return res?.error || 'Could not link Google Cloud backup.';
      const nextPlayer = (res.data?.player || playerRef.current) as PlayerProfile | null;
      if (nextPlayer) {
        setPlayer(nextPlayer);
        await syncCloudSave(user.uid, nextPlayer, notificationsRef.current, 'linked_cloud', true).catch(
          (err) => console.error('Cloud link sync error:', err),
        );
      }
      await apiCall('/api/profile/backup', { reason: 'linked_cloud' });
      showToast(tRef.current('settings.cloud_backed_up'));
      return null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        return 'Google link popup was closed.';
      }
      return msg || 'Could not link Google Cloud backup.';
    }
  }, [apiCall, showToast]);

  const handleCreateBackupNow = useCallback(async (): Promise<boolean> => {
    await apiCall('/api/profile/save', {
      position: { ...lastLivePosRef.current, y: 0 },
    });
    const serverRes = await apiCall('/api/profile/backup', { reason: 'manual' });
    const latestPlayer = playerRef.current;
    const verifiedUid = firebaseAuth.currentUser?.emailVerified
      ? firebaseAuth.currentUser.uid
      : null;
    if (verifiedUid && latestPlayer) {
      await syncCloudSave(
        verifiedUid,
        latestPlayer,
        notificationsRef.current,
        'manual_backup',
        true,
      ).catch((err) => console.error('Manual cloud backup error:', err));
    }
    if (serverRes?.ok) {
      showToast(tRef.current('settings.cloud_backed_up'));
      return true;
    }
    return false;
  }, [apiCall, showToast]);

  const handleSaveProfile = useCallback(async () => {
    const res = await apiCall('/api/profile/save', {
      position: { ...lastLivePosRef.current, y: 0 },
    });
    if (res?.ok) {
      const verifiedUid = firebaseAuth.currentUser?.emailVerified
        ? firebaseAuth.currentUser.uid
        : null;
      const latestPlayer = (res.data?.player || playerRef.current) as PlayerProfile | null;
      if (verifiedUid && latestPlayer) {
        syncCloudSave(verifiedUid, latestPlayer, notificationsRef.current, 'manual_save', false).catch(
          (err) => console.error('Manual save cloud sync error:', err),
        );
      }
      showToast(tRef.current('settings.profile_saved'));
    }
  }, [apiCall, showToast]);

  const handleLogout = useCallback(async () => {
    const curPlayer = playerRef.current;
    const curEmail = curPlayer?.email;
    const curUser = curPlayer?.username;
    if (curEmail) {
      localStorage.setItem(SAVED_EMAIL_KEY, curEmail);
      localStorage.setItem(LAST_IDENTIFIER_KEY, curEmail);
    } else if (curUser) {
      localStorage.setItem(LAST_IDENTIFIER_KEY, curUser);
    }
    const verifiedUid = firebaseAuth.currentUser?.emailVerified
      ? firebaseAuth.currentUser.uid
      : null;
    if (verifiedUid && curPlayer && (!curPlayer.firebaseUid || curPlayer.firebaseUid === verifiedUid)) {
      await syncCloudSave(verifiedUid, curPlayer, notificationsRef.current, 'logout_sync', true).catch(
        () => {},
      );
    }
    await fetch('/api/profile/save', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'CongoLife',
        ...(tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}),
      },
      body: JSON.stringify({ position: { ...lastLivePosRef.current, y: 0 } }),
    }).catch(() => {});
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'CongoLife' },
    }).catch(() => {});
    await signOutCloud().catch(() => {});
    wsRef.current?.close();
    wsRef.current = null;
    setToken(null);
    setPlayer(null);
    setNeedsCustomize(false);
    setIsDesigningHouse(false);
    setDraftDesign(null);
    setDesignHistory({ past: [], future: [] });
    setInitialRecoveryKey(null);
    setNotifications([]);
    setRemotePlayers([]);
    setChatMessages([]);
    setActiveAction(null);
    setPhoneOpen(false);
    setInsidePropertyId(null);
    setInsideVenue(null);
    setCameraMode('house_isometric');
    setShopBasket([]);
    setPendingDoor(null);
    setActiveRide(null);
    setRideStatus(null);
    setDrivingMode(false);
    setActiveTab(null);
    setAdminUrlRequested(false);
    setJustLoggedOut(true);
  }, []);

  const handleDeleteProfile = useCallback(
    async (password: string): Promise<string | null> => {
      try {
        const res = await fetch('/api/profile/delete', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'CongoLife',
            ...(tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}),
          },
          body: JSON.stringify({ password }),
        });
        const data = await res.json();
        if (!res.ok) return data.error || 'Delete failed';
        localStorage.removeItem(LAST_IDENTIFIER_KEY);
        localStorage.removeItem(SAVED_EMAIL_KEY);
        setToken(null);
        setPlayer(null);
        setNotifications([]);
        setPhoneOpen(false);
        setInsidePropertyId(null);
        setInsideVenue(null);
        setShopBasket([]);
        setPendingDoor(null);
        setActiveRide(null);
        setRideStatus(null);
        setDrivingMode(false);
        setActiveTab(null);
        showToast(tRef.current('settings.profile_deleted'));
        return null;
      } catch {
        return 'Connection error';
      }
    },
    [showToast],
  );

  const handleSelectLanguage = useCallback(
    (code: string) => {
      setGuestLang(code);
      localStorage.setItem(LANG_STORAGE_KEY, code);
      if (player) {
        setPlayer((prev) => (prev ? { ...prev, language: code } : prev));
        apiCall('/api/player/language', { language: code });
      }
    },
    [player, apiCall],
  );

  const handlePositionBroadcast = useCallback(
    (pos: { x: number; y: number; z: number; yaw: number }) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ event: 'player:move', data: pos }));
      }
      const prev = lastLivePosRef.current;
      if (
        Math.hypot(pos.x - prev.x, pos.z - prev.z) > 0.65 ||
        Math.abs(pos.yaw - prev.yaw) > 0.18
      ) {
        lastLivePosRef.current = { x: pos.x, z: pos.z, yaw: pos.yaw };
        setLivePos(pos);
      }
    },
    [],
  );

  const handleChangeGraphicsQuality = useCallback((q: GraphicsQuality) => {
    setGraphicsQuality(q);
    localStorage.setItem(GFX_STORAGE_KEY, q);
  }, []);

  const cycleCameraMode = useCallback(() => {
    audioEngine.playClick();
    setCameraMode((m) => {
      if (insidePropertyIdRef.current) {
        return m === 'house_isometric'
          ? 'third_person'
          : m === 'third_person'
            ? 'first_person'
            : m === 'first_person'
              ? 'cinematic'
              : 'house_isometric';
      }
      return m === 'third_person'
        ? 'first_person'
        : m === 'first_person'
          ? 'cinematic'
          : 'third_person';
    });
  }, []);

  const toggleFirstPerson = useCallback(() => {
    audioEngine.playClick();
    setCameraMode((m) => {
      if (insidePropertyIdRef.current) {
        return m === 'house_isometric'
          ? 'third_person'
          : m === 'third_person'
            ? 'first_person'
            : 'house_isometric';
      }
      return m === 'first_person' ? 'third_person' : 'first_person';
    });
  }, []);

  const nudgeCameraZoom = useCallback((delta: number) => {
    audioEngine.playClick();
    cameraZoomDeltaRef.current += delta;
  }, []);

  // ---------------- PHYSICAL DOOR TRANSITIONS, WORK SHIFTS, SHOPPING, PARTY & DAILY LIFE ----------------
  const triggerDoorTransition = useCallback(
    (
      targetX: number,
      targetZ: number,
      targetYaw: number,
      kind: 'enter' | 'exit',
      apply: () => void,
    ) => {
      setDrivingMode(false);
      setActiveRide(null);
      setRideStatus(null);
      setActiveTab(null);
      setPhoneOpen(false);
      setPendingDoor({
        transition: {
          id: `door-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          targetX,
          targetZ,
          targetYaw,
          kind,
          startedAt: Date.now(),
        },
        apply,
      });
    },
    [],
  );

  const handleDoorTransitionComplete = useCallback(() => {
    const cur = pendingDoorRef.current;
    setPendingDoor(null);
    if (cur) cur.apply();
  }, []);

  const enterHousePhysically = useCallback(
    (propId: string) => {
      const p = playerRef.current;
      const city = CITIES.find((c) => c.id === p?.cityId) || CITIES[0];
      const lm = city.landmarks.find((l) => l.propertyId === propId);
      const ent = lm
        ? getLandmarkEntranceCoords(lm)
        : { x: lastLivePosRef.current.x, z: lastLivePosRef.current.z - 1.5 };
      triggerDoorTransition(ent.x, ent.z, Math.PI, 'enter', () => {
        setIsDesigningHouse(false);
        setInsideVenue(null);
        setShopBasket([]);
        setInsidePropertyId(propId);
        setCameraMode('house_isometric');
        showToast(`🏠 ${tRef.current('house.enter_home')}`);
      });
    },
    [triggerDoorTransition, showToast],
  );

  const exitCurrentInteriorPhysically = useCallback(() => {
    const wasDesigning = isDesigningHouse;
    if (wasDesigning) setIsDesigningHouse(false);
    const curHouseId = insidePropertyIdRef.current;
    const frontDoor = curHouseId
      ? playerRef.current?.housing.customDesigns?.[curHouseId]?.openings?.find((o) => o.type === 'door')
      : undefined;
    const exitX = curHouseId ? frontDoor?.x ?? -1.9 : 0;
    const exitZ = curHouseId ? Math.max(2.2, (frontDoor?.z ?? 3.9) - 0.35) : 4.4;
    triggerDoorTransition(exitX, exitZ, 0, 'exit', () => {
      setIsDesigningHouse(false);
      setInsidePropertyId(null);
      setInsideVenue(null);
      setShopBasket([]);
      setCameraMode('third_person');
      showToast(`🌆 ${tRef.current('house.exit_home')}`);
    });
  }, [isDesigningHouse, triggerDoorTransition, showToast]);

  const enterVenuePhysically = useCallback(
    (venue: ActiveVenueState, landmarkId?: string) => {
      const p = playerRef.current;
      const city = CITIES.find((c) => c.id === p?.cityId) || CITIES[0];
      const lm = city.landmarks.find((l) => l.id === (landmarkId || venue.landmarkId));
      const ent = lm
        ? getLandmarkEntranceCoords(lm)
        : { x: lastLivePosRef.current.x, z: lastLivePosRef.current.z - 1.5 };
      triggerDoorTransition(ent.x, ent.z, Math.PI, 'enter', () => {
        setIsDesigningHouse(false);
        setInsidePropertyId(null);
        setShopBasket([]);
        setInsideVenue(venue);
        showToast(`🚪 ${tRef.current(venue.titleKey)}`);
      });
    },
    [triggerDoorTransition, showToast],
  );

  const leaveWorkplaceAndReturnHome = useCallback(() => {
    const homeId = resolveHomePropertyId(playerRef.current);
    triggerDoorTransition(0, 6.0, 0, 'exit', () => {
      setIsDesigningHouse(false);
      setInsideVenue(null);
      setShopBasket([]);
      setInsidePropertyId(homeId);
      setCameraMode('house_isometric');
      showToast(`🏠 ${tRef.current('jobs.return_home')}`);
    });
  }, [resolveHomePropertyId, triggerDoorTransition, showToast]);

  const handleClockIn = useCallback(async () => {
    const curVenue = insideVenueRef.current;
    const res = await apiCall('/api/jobs/clock-in', {
      clientHour: effectiveHourRef.current,
      clientDate: calendarRef.current.dateKey,
      playerX: lastLivePosRef.current.x,
      playerZ: lastLivePosRef.current.z,
      insideBuildingType: curVenue?.buildingType,
      workplaceId: curVenue?.landmarkId,
    });
    if (res?.ok && res.data?.shiftStarted) {
      const p = res.data.player as PlayerProfile | undefined;
      const jobDef = JOBS.find((j) => j.id === p?.job?.jobId);
      const netPay = Number(res.data.netPayCDF || 0);
      showToast(`⏱️ ${tRef.current('jobs.shift_started', { amount: netPay.toLocaleString('en-US') })}`);
      if (jobDef) {
        const pose =
          jobDef.taskType === 'craft_repair'
            ? 'work_craft'
            : jobDef.taskType === 'resource_shift'
              ? 'work_resource'
              : 'work_service';
        setActiveAction({
          id: `clockin-${Date.now()}`,
          pose,
          emoji: jobDef.emoji,
          label: tRef.current(jobDef.titleKey),
          rewardText: `0/3 · +${formatCDF(netPay)}`,
          durationMs: 2600,
          startedAt: Date.now(),
        });
      }
    }
  }, [apiCall, showToast]);

  const handleDoWorkTask = useCallback(
    async (taskIndex = 0) => {
      const p = playerRef.current;
      const jobDef = JOBS.find((j) => j.id === p?.job?.jobId);
      const tasks = JOB_TASKS_BY_ID[p?.job?.jobId || ''] || JOB_TASKS_BY_ID.office_worker;
      const taskDef = tasks[taskIndex] || tasks[0];
      const taskLabel = taskDef ? tRef.current(taskDef.labelKey) : tRef.current('jobs.do_task', { done: taskIndex + 1, total: 3 });
      const res = await apiCall('/api/jobs/task', { taskIndex });
      if (res?.ok) {
        const done = Number(res.data?.tasksCompleted || 0);
        const total = Number(res.data?.totalTasks || 3);
        const pose =
          taskDef?.pose ||
          (p?.job?.jobId === 'restaurant_worker'
            ? 'cook'
            : p?.job?.jobId === 'farmer' || p?.job?.jobId === 'security_guard'
              ? 'clean'
              : jobDef?.taskType === 'craft_repair'
                ? 'work_craft'
                : jobDef?.taskType === 'resource_shift'
                  ? 'work_resource'
                  : 'work_service');
        setActiveAction({
          id: `task-${Date.now()}`,
          pose,
          emoji: taskDef?.emoji || jobDef?.emoji || '💼',
          label: taskLabel,
          rewardText: `${done}/${total}`,
          durationMs: 2400,
          startedAt: Date.now(),
        });
        showToast(`✅ ${taskLabel} (${done}/${total})`);
      }
    },
    [apiCall, showToast],
  );

  const handleTakeBreak = useCallback(async () => {
    const res = await apiCall('/api/jobs/break', {});
    if (res?.ok) {
      setActiveAction({
        id: `break-${Date.now()}`,
        pose: 'drink',
        emoji: '☕',
        label: tRef.current('jobs.take_break'),
        rewardText: '+18% ⚡',
        durationMs: 2200,
        startedAt: Date.now(),
      });
      showToast('☕ Break refreshed (+18% ⚡ Energy)');
    }
  }, [apiCall, showToast]);

  const handleCompleteShift = useCallback(async () => {
    const res = await apiCall('/api/jobs/complete', {});
    if (res?.ok && res.data?.completed) {
      const amt = Number(res.data.earnedCDF || 0);
      setActiveAction({
        id: `complete-${Date.now()}`,
        pose: 'celebrate',
        emoji: '💵',
        label: tRef.current('notif.shift_complete_title'),
        rewardText: `+${formatCDF(amt)}`,
        durationMs: 2800,
        startedAt: Date.now(),
      });
      showToast(tRef.current('jobs.shift_completed', { amount: amt.toLocaleString('en-US') }));
    }
  }, [apiCall, showToast]);

  const handlePickShopItem = useCallback(
    (itemId: string) => {
      const def = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!def) return;
      audioEngine.playClick();
      setShopBasket((prev) => {
        const idx = prev.findIndex((x) => x.itemId === itemId);
        if (idx >= 0) {
          return prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + 1 } : x));
        }
        return [...prev, { itemId, quantity: 1 }];
      });
      setActiveAction({
        id: `pick-${Date.now()}`,
        pose: 'carry_bag',
        emoji: def.emoji,
        label: tRef.current(def.titleKey),
        durationMs: 1600,
        startedAt: Date.now(),
      });
      showToast(`🛍️ Added ${def.emoji} ${tRef.current(def.titleKey)}`);
    },
    [showToast],
  );

  const handlePayCashier = useCallback(async () => {
    if (shopBasket.length === 0) {
      showToast('🛍️ Pick items from the store aisles first!');
      return;
    }
    const res = await apiCall('/api/shop/checkout', { items: shopBasket });
    if (res?.ok) {
      audioEngine.playCashRegister();
      const total = Number(res.data?.totalCostCDF || 0);
      setShopBasket([]);
      setCarryingBagsUntil(Date.now() + 24_000);
      setActiveAction({
        id: `checkout-${Date.now()}`,
        pose: 'carry_bag',
        emoji: '💳',
        label: tRef.current('shop.pay_cashier', { total: total.toLocaleString('en-US') }),
        rewardText: `-${formatCDF(total)}`,
        durationMs: 2400,
        startedAt: Date.now(),
      });
      showToast(`💳 Paid ${formatCDF(total)} at cashier!`);
    }
  }, [shopBasket, apiCall, showToast]);

  const handlePartyAction = useCallback(
    async (
      action: 'dance' | 'socialize' | 'celebrate' | 'sit' | 'host_house_party',
      propertyId?: string,
    ) => {
      const res = await apiCall('/api/party/action', { action, propertyId });
      if (!res?.ok) return;
      if (action === 'host_house_party') {
        const targetProp = propertyId || insidePropertyIdRef.current || playerRef.current?.housing.activePropertyId;
        if (targetProp) {
          setIsDesigningHouse(false);
          setActiveTab(null);
          setPhoneOpen(false);
          setInsidePropertyId(targetProp);
          setInsideVenue({
            kind: 'party',
            landmarkId: 'house_party',
            buildingType: 'party_venue',
            subType: 'house_party',
            titleKey: 'party.host_house_party',
            housePartyPropId: targetProp,
          });
        }
        setActiveAction({
          id: `houseparty-${Date.now()}`,
          pose: 'dance',
          emoji: '🎉',
          label: tRef.current('party.host_house_party'),
          rewardText: '+15 Rep',
          durationMs: 3200,
          startedAt: Date.now(),
        });
        showToast(`🎉 ${tRef.current('party.host_house_party')} (-12,000 CDF)`);
        return;
      }

      const poseMap = {
        dance: 'dance',
        socialize: 'wave',
        celebrate: 'celebrate',
        sit: 'sit',
      } as const;
      const emojiMap = {
        dance: '💃',
        socialize: '💬',
        celebrate: '🥂',
        sit: '🛋️',
      } as const;
      const labelKeyMap = {
        dance: 'party.dance',
        socialize: 'party.socialize',
        celebrate: 'party.celebrate',
        sit: 'party.sit_relax',
      } as const;
      setActiveAction({
        id: `party-${action}-${Date.now()}`,
        pose: poseMap[action],
        emoji: emojiMap[action],
        label: tRef.current(labelKeyMap[action]),
        rewardText: action === 'celebrate' ? '+25% 🍲 +22% ⚡' : action === 'sit' ? '+10% ⚡' : '+Rep',
        durationMs: action === 'dance' ? 3600 : 2400,
        startedAt: Date.now(),
      });
      showToast(`${emojiMap[action]} ${tRef.current(labelKeyMap[action])}`);
    },
    [apiCall, showToast],
  );

  const handleLifeActivity = useCallback(
    async (activity: 'shower' | 'clean' | 'cook' | 'eat' | 'drink' | 'sit' | 'sleep') => {
      const res = await apiCall('/api/life/activity', { activity });
      if (!res?.ok) return;
      if (activity === 'shower') audioEngine.playShower();
      else if (activity === 'cook') audioEngine.playCook();

      const emojiMap = {
        shower: '🚿',
        clean: '🧹',
        cook: '🍳',
        eat: '🍲',
        drink: '🥤',
        sit: '🛋️',
        sleep: '🛏️',
      } as const;
      const labelMap = {
        shower: tRef.current('life.shower'),
        clean: tRef.current('life.clean'),
        cook: tRef.current('life.cook'),
        eat: tRef.current('life.eat'),
        drink: tRef.current('life.drink'),
        sit: tRef.current('life.sit'),
        sleep: tRef.current('life.sleep'),
      } as const;
      const rewardMap = {
        shower: '+16% ⚡',
        clean: '+4 Rep',
        cook: '+22% 🍲 +8% ⚡',
        eat: '+25% 🍲 +14% ⚡',
        drink: '+10% ⚡',
        sit: '+10% ⚡',
        sleep: '+50% ⚡',
      } as const;
      setActiveAction({
        id: `life-${activity}-${Date.now()}`,
        pose: activity,
        emoji: emojiMap[activity],
        label: labelMap[activity],
        rewardText: rewardMap[activity],
        targetInteriorType: activity === 'sleep' && insidePropertyIdRef.current ? 'bed' : undefined,
        durationMs: activity === 'sleep' ? 5000 : 2500,
        startedAt: Date.now(),
      });
      showToast(`${emojiMap[activity]} ${labelMap[activity]} (${rewardMap[activity]})`);
    },
    [apiCall, showToast],
  );

  const refreshTrades = useCallback(async () => {
    const res = await apiCall('/api/trades', undefined, 'GET');
    if (res?.ok && res.data?.trades) {
      setTrades(res.data.trades);
    }
  }, [apiCall]);

  useEffect(() => {
    if (player?.id) {
      refreshTrades();
    } else {
      setTrades([]);
    }
  }, [player?.id, refreshTrades]);

  const handleLaunchPrivateJet = useCallback(async () => {
    const p = playerRef.current;
    const jet = p?.vehicles.find((v) => v.modelId === 'private_jet');
    if (!jet) {
      setActiveTab('world');
      return;
    }
    if (p?.activeVehicleId !== jet.id) {
      const res = await apiCall('/api/vehicles/active', { vehicleId: jet.id });
      if (!res?.ok) return;
    }
    setActiveTab(null);
    setPhoneOpen(false);
    setIsDesigningHouse(false);
    setInsidePropertyId(null);
    setInsideVenue(null);
    setShopBasket([]);
    setActiveAction(null);
    setActiveRide(null);
    setRideStatus(null);
    setDrivingMode(true);
    setRunwayLaunch((prev) => ({
      seq: (prev?.seq || 0) + 1,
      x: -54,
      z: 118,
      yaw: Math.PI / 2,
    }));
    showToast(tRef.current('airport.jet_boarded_toast'));
  }, [apiCall, showToast]);

  const handleLaunchBoat = useCallback(
    async (vehicleId?: string) => {
      const p = playerRef.current;
      const boat =
        (vehicleId ? p?.vehicles.find((v) => v.id === vehicleId) : null) ||
        p?.vehicles.find((v) => VEHICLES.find((m) => m.id === v.modelId)?.category === 'boat');
      if (!boat) {
        setMarinaModal(null);
        setActiveTab('vehicles');
        showToast(tRef.current('marina.no_boat'));
        return;
      }
      if (p?.activeVehicleId !== boat.id) {
        const res = await apiCall('/api/vehicles/active', { vehicleId: boat.id });
        if (!res?.ok) return;
      }
      setMarinaModal(null);
      setActiveTab(null);
      setPhoneOpen(false);
      setIsDesigningHouse(false);
      setInsidePropertyId(null);
      setInsideVenue(null);
      setShopBasket([]);
      setActiveAction(null);
      setActiveRide(null);
      setRideStatus(null);
      setDrivingMode(true);
      setBoatLaunch((prev) => ({
        seq: (prev?.seq || 0) + 1,
        x: 22,
        z: -87,
        yaw: Math.PI,
      }));
      showToast(tRef.current('marina.boarded_toast'));
    },
    [apiCall, showToast],
  );

  const handleSendPartyInvite = useCallback(
    async (propertyId?: string) => {
      const res = await apiCall('/api/party/invite', { propertyId });
      if (res?.ok) {
        showToast(tRef.current('party.invite_sent_toast'));
      }
    },
    [apiCall, showToast],
  );

  const handleJoinPartyInvite = useCallback(async () => {
    if (!incomingPartyInvite) return;
    const res = await apiCall('/api/party/join-invite', { inviteId: incomingPartyInvite.id });
    if (!res?.ok || !res.data?.invite) return;
    const inv = res.data.invite as HousePartyInvite;
    setIncomingPartyInvite(null);
    setActiveTab(null);
    setPhoneOpen(false);
    setIsDesigningHouse(false);
    setDrivingMode(false);
    setActiveRide(null);
    setRideStatus(null);
    setShopBasket([]);
    setInsidePropertyId(inv.propertyId);
    setCameraMode('house_isometric');
    setInsideVenue({
      kind: 'party',
      landmarkId: 'house_party',
      buildingType: 'party_venue',
      subType: 'house_party',
      titleKey: 'party.host_house_party',
      housePartyPropId: inv.propertyId,
      hostPlayerId: inv.hostId,
      hostPlayerName: inv.hostName,
      customDesignOverride: res.data.customDesign,
    });
    setActiveAction({
      id: `joinparty-${Date.now()}`,
      pose: 'dance',
      emoji: '🎉',
      label: tRef.current('party.visiting_host', { host: inv.hostName }),
      durationMs: 2800,
      startedAt: Date.now(),
    });
    showToast(tRef.current('party.visiting_host', { host: inv.hostName }));
  }, [incomingPartyInvite, apiCall, showToast]);

  const handleSpeedTrap = useCallback(async () => {
    const res = await apiCall('/api/police/speeding', {});
    if (res?.ok && Number(res.data?.fineCDF || 0) > 0) {
      const fine = Number(res.data.fineCDF);
      showToast(
        tRef.current('police.speed_ticket_toast', {
          amount: fine.toLocaleString('en-US'),
        }),
      );
    }
  }, [apiCall, showToast]);

  const handleStadiumGym = useCallback(async () => {
    const res = await apiCall('/api/stadium/action', { action: 'train_gym' });
    if (!res?.ok) return;
    const bonus = Number(res.data?.player?.sportsStats?.staminaBonus || 3);
    setActiveAction({
      id: `gym-${Date.now()}`,
      pose: 'celebrate',
      emoji: '🏋️',
      label: tRef.current('stadium.train_gym'),
      rewardText: `+${bonus}% ⚡`,
      durationMs: 2400,
      startedAt: Date.now(),
    });
    showToast(tRef.current('stadium.gym_done', { bonus }));
  }, [apiCall, showToast]);

  const handleMarinaAction = useCallback(
    async (action: 'relax' | 'drinks') => {
      const res = await apiCall('/api/marina/action', { action });
      if (!res?.ok) return;
      setActiveAction({
        id: `marina-${action}-${Date.now()}`,
        pose: action === 'drinks' ? 'drink' : 'sit',
        emoji: action === 'drinks' ? '🍹' : '🌴',
        label: tRef.current(action === 'drinks' ? 'marina.island_party' : 'marina.island_relax'),
        durationMs: 2400,
        startedAt: Date.now(),
      });
      showToast(tRef.current(action === 'drinks' ? 'marina.island_party' : 'marina.island_relax'));
    },
    [apiCall, showToast],
  );

  const openPenaltyMiniGame = useCallback(() => {
    setPenaltyGame({
      open: true,
      kickIndex: 0,
      goals: 0,
      saves: 0,
      lastOutcome: null,
      lastChoice: null,
      lastKeeperDive: null,
      finished: false,
      busy: false,
      prizeCDF: 0,
    });
  }, []);

  const handleShootPenalty = useCallback(
    async (choice: 'left' | 'center' | 'right') => {
      if (penaltyGame.busy || penaltyGame.finished) return;
      const dirs: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
      const keeperDive = dirs[Math.floor(Math.random() * 3)];
      const scored = keeperDive !== choice || Math.random() < 0.35;
      const nextKick = penaltyGame.kickIndex + 1;
      const nextGoals = penaltyGame.goals + (scored ? 1 : 0);
      const nextSaves = penaltyGame.saves + (scored ? 0 : 1);

      if (nextKick < 5) {
        setPenaltyGame((prev) => ({
          ...prev,
          kickIndex: nextKick,
          goals: nextGoals,
          saves: nextSaves,
          lastOutcome: scored ? 'goal' : 'saved',
          lastChoice: choice,
          lastKeeperDive: keeperDive,
        }));
        return;
      }

      setPenaltyGame((prev) => ({
        ...prev,
        kickIndex: nextKick,
        goals: nextGoals,
        saves: nextSaves,
        lastOutcome: scored ? 'goal' : 'saved',
        lastChoice: choice,
        lastKeeperDive: keeperDive,
        busy: true,
      }));
      const res = await apiCall('/api/stadium/action', {
        action: 'penalty_result',
        goals: nextGoals,
      });
      const prizeCDF = Number(res?.data?.prizeCDF || 0);
      const won = Boolean(res?.data?.won ?? nextGoals >= 3);
      setPenaltyGame((prev) => ({
        ...prev,
        busy: false,
        finished: true,
        prizeCDF,
      }));
      if (res?.ok) {
        setActiveAction({
          id: `penalty-${Date.now()}`,
          pose: 'celebrate',
          emoji: won ? '🏆' : '⚽',
          label: tRef.current('stadium.play_penalty'),
          rewardText: `+${formatCDF(prizeCDF)}`,
          durationMs: 2800,
          startedAt: Date.now(),
        });
        showToast(
          tRef.current(won ? 'stadium.match_won' : 'stadium.match_lost', {
            goals: nextGoals,
            amount: prizeCDF.toLocaleString('en-US'),
          }),
        );
      }
    },
    [penaltyGame.busy, penaltyGame.finished, penaltyGame.kickIndex, penaltyGame.goals, penaltyGame.saves, apiCall, showToast],
  );

  const handleInteractLandmark = useCallback(
    async (landmark: NearestInteractable) => {
      audioEngine.playClick();
      if (landmark.venueInteract) {
        const vi = landmark.venueInteract;
        if (vi.kind === 'exit') {
          exitCurrentInteriorPhysically();
          return;
        }
        if (vi.kind === 'shop_item' && vi.itemId) {
          handlePickShopItem(vi.itemId);
          return;
        }
        if (vi.kind === 'pay_cashier') {
          if (shopBasket.length > 0) await handlePayCashier();
          else setActiveTab('inventory');
          return;
        }
        if (vi.kind === 'work_clock_in') {
          await handleClockIn();
          return;
        }
        if (vi.kind === 'work_task') {
          await handleDoWorkTask(vi.taskIndex ?? 0);
          return;
        }
        if (vi.kind === 'work_break') {
          await handleTakeBreak();
          return;
        }
        if (vi.kind === 'work_complete') {
          await handleCompleteShift();
          return;
        }
        if (vi.kind === 'airport_flights') {
          setActiveTab('world');
          return;
        }
        if (vi.kind === 'airport_jet_hangar') {
          const ownsJet = Boolean(player?.vehicles.some((v) => v.modelId === 'private_jet'));
          if (ownsJet) {
            await handleLaunchPrivateJet();
          } else {
            setActiveTab('world');
          }
          return;
        }
        if (vi.kind === 'stadium_penalty') {
          openPenaltyMiniGame();
          return;
        }
        if (vi.kind === 'stadium_gym') {
          await handleStadiumGym();
          return;
        }
        if (vi.kind === 'party_dance') {
          await handlePartyAction('dance');
          return;
        }
        if (vi.kind === 'party_socialize') {
          await handlePartyAction('socialize');
          return;
        }
        if (vi.kind === 'party_celebrate') {
          await handlePartyAction('celebrate');
          return;
        }
        if (vi.kind === 'party_sit') {
          await handlePartyAction('sit');
          return;
        }
      }

      if (landmark.id === 'island_resort_dock') {
        setMarinaModal('island_dock');
        return;
      }

      if (landmark.type === 'marina') {
        setMarinaModal('marina_pier');
        return;
      }

      if (landmark.type === 'stadium') {
        enterVenuePhysically(
          {
            kind: 'party',
            landmarkId: landmark.id,
            buildingType: 'stadium',
            subType: 'stadium',
            titleKey: landmark.labelKey,
          },
          landmark.id,
        );
        return;
      }

      if (landmark.npcName) {
        const lines: Record<string, string> = {
          seller_produce: '🍌 "Mbote! Fresh makemba plantains, sweet mangoes & ripe tomatoes right here!"',
          seller_grill: '🍢 "Hot mbabula brochettes & roasted plantains fresh off the charcoal!"',
          seller_cloth: '👘 "Vibrant Congolese wax pagne fabrics — top quality from Kinshasa!"',
          seller_drinks: '🥭 "Ice-cold mango juice & spring water to beat the tropical heat!"',
          vendor: '🧺 "Mbote! Fresh plantains, makemba, and wax cloth at great prices today!"',
          shopper: '🛍️ "Mbote! The markets are busy today — watch for good deals."',
          neighbor: '🏡 "Bienvenue in the neighborhood! Hard work pays off here in DRC."',
          worker: '👷 "Building our city block by block! Have a productive shift."',
          commuter: '🚕 "Heading down Boulevard du 30 Juin? Watch out for the yellow taxis!"',
          artisan: '🎨 "Handcrafted Kuba art and tailoring right around the corner."',
          student: '📚 "Studying hard at the university! Education opens every door."',
          musician: '🎸 "Feeling the Congolese rumba & soukous rhythm in the air tonight!"',
          athlete: '⚽ "Training hard for the next match at Martyrs Stadium! Keep moving!"',
        };
        showToast(`💬 ${landmark.npcName}: ${lines[landmark.npcRole || 'neighbor'] || lines.neighbor}`);
        return;
      }
      if (landmark.interiorType === 'exit') {
        exitCurrentInteriorPhysically();
        return;
      }
      if (landmark.interiorType === 'bed') {
        await handleLifeActivity('sleep');
        return;
      }
      if (landmark.interiorType === 'sit') {
        await handleLifeActivity('sit');
        return;
      }
      if (landmark.interiorType === 'cook') {
        await handleLifeActivity('cook');
        return;
      }
      if (landmark.interiorType === 'bathroom') {
        await handleLifeActivity('shower');
        return;
      }
      if (landmark.interiorType === 'toggle_door' || landmark.interiorType === 'toggle_gate') {
        await apiCall('/api/housing/interact', {
          propertyId: insidePropertyId,
          interactionType: landmark.interiorType,
          targetId: landmark.targetId,
        });
        showToast(landmark.interiorType === 'toggle_gate' ? '⛩️ Gate toggled' : '🚪 Door toggled');
        return;
      }
      if (landmark.interiorType === 'toggle_lamp' || landmark.interiorType === 'watch_tv') {
        await apiCall('/api/housing/interact', {
          propertyId: insidePropertyId,
          interactionType: landmark.interiorType,
          targetId: landmark.targetId,
        });
        if (landmark.interiorType === 'watch_tv') {
          setActiveAction({
            id: `tv-${Date.now()}`,
            pose: 'sit',
            emoji: '📺',
            label: t('house.toggle_tv'),
            durationMs: 2200,
            startedAt: Date.now(),
          });
        }
        showToast(landmark.interiorType === 'watch_tv' ? '📺 Smart TV toggled' : '💡 Light toggled');
        return;
      }
      if (landmark.interiorType === 'customize') {
        setActiveTab('housing');
        return;
      }
      if (landmark.type === 'residential_house' && landmark.propertyId && player) {
        const hasAccess =
          player.housing.ownedPropertyIds.includes(landmark.propertyId) ||
          player.housing.rentedPropertyId === landmark.propertyId;
        if (hasAccess) {
          enterHousePhysically(landmark.propertyId);
          return;
        }
      }

      const playerJobDef = player?.job ? JOBS.find((j) => j.id === player.job!.jobId) : null;
      if (
        playerJobDef &&
        getAcceptedWorkBuildings(playerJobDef.locationBuilding).includes(landmark.type)
      ) {
        enterVenuePhysically(
          {
            kind: 'workplace',
            landmarkId: landmark.id,
            buildingType: landmark.type,
            subType: landmark.type,
            titleKey: landmark.labelKey,
          },
          landmark.id,
        );
        return;
      }

      if (
        [
          'supermarket',
          'market',
          'shop',
          'clothing_store',
          'furniture_shop',
          'electronics_shop',
          'shopping_center',
        ].includes(landmark.type)
      ) {
        enterVenuePhysically(
          {
            kind: 'shop',
            landmarkId: landmark.id,
            buildingType: landmark.type,
            subType: landmark.type,
            titleKey: landmark.labelKey,
          },
          landmark.id,
        );
        return;
      }

      if (landmark.type === 'nightclub' || landmark.type === 'party_venue') {
        enterVenuePhysically(
          {
            kind: 'party',
            landmarkId: landmark.id,
            buildingType: landmark.type,
            subType: landmark.type === 'nightclub' ? 'nightclub' : 'celebration',
            titleKey: landmark.labelKey,
          },
          landmark.id,
        );
        return;
      }

      if (
        [
          'airport',
          'office',
          'hospital',
          'school',
          'university',
          'restaurant',
          'mechanic_garage',
          'mine_hub',
        ].includes(landmark.type)
      ) {
        enterVenuePhysically(
          {
            kind: 'workplace',
            landmarkId: landmark.id,
            buildingType: landmark.type,
            subType: landmark.type,
            titleKey: landmark.labelKey,
          },
          landmark.id,
        );
        return;
      }

      if (landmark.type === 'church') {
        showToast('⛪ "Welcome to Community Church — wishing you peace, strength & blessings today! ✨"');
        return;
      }

      setActiveTab(buildingTypeToModal(landmark.type));
    },
    [
      player,
      insidePropertyId,
      shopBasket.length,
      apiCall,
      showToast,
      t,
      exitCurrentInteriorPhysically,
      handlePickShopItem,
      handlePayCashier,
      handleClockIn,
      handleDoWorkTask,
      handleTakeBreak,
      handleCompleteShift,
      handleLaunchPrivateJet,
      openPenaltyMiniGame,
      handleStadiumGym,
      handlePartyAction,
      handleLifeActivity,
      enterHousePhysically,
      enterVenuePhysically,
    ],
  );

  // ---------------- PERSONAL HOUSE DESIGN MODE HANDLERS ----------------
  const pushDraftChange = useCallback(
    (nextDesign: CustomHouseDesign, autoPersist = true) => {
      setDraftDesign((prev) => {
        if (prev) {
          setDesignHistory((h) => ({
            past: [...h.past.slice(-29), JSON.parse(JSON.stringify(prev)) as CustomHouseDesign],
            future: [],
          }));
        }
        return nextDesign;
      });
      if (autoPersist && insidePropertyId) {
        apiCall('/api/housing/design/save', {
          propertyId: insidePropertyId,
          design: nextDesign,
          saveSnapshot: false,
        });
      }
    },
    [insidePropertyId, apiCall],
  );

  const openHouseDesigner = useCallback(
    (propId?: string) => {
      if (!player) return;
      const targetProp = propId || insidePropertyId || player.housing.activePropertyId;
      if (!targetProp) {
        setActiveTab('housing');
        showToast('🏠 Rent or buy a house first to design it!');
        return;
      }
      const hasAccess =
        player.housing.ownedPropertyIds.includes(targetProp) ||
        player.housing.rentedPropertyId === targetProp;
      if (!hasAccess) {
        setActiveTab('housing');
        showToast('🏠 Rent or buy this house first!');
        return;
      }
      const initial =
        player.housing.customDesigns?.[targetProp] ||
        createDefaultHouseDesign(targetProp, player.housing);
      setActiveTab(null);
      setPhoneOpen(false);
      setDrivingMode(false);
      setActiveRide(null);
      setRideStatus(null);
      setInsidePropertyId(targetProp);
      setDraftDesign(JSON.parse(JSON.stringify(initial)) as CustomHouseDesign);
      setDesignHistory({ past: [], future: [] });
      setSelectedDesignId(null);
      setDesignCameraView('isometric');
      setDesignTool('furniture');
      setIsDesigningHouse(true);
    },
    [player, insidePropertyId, showToast],
  );

  const handleSelectCatalogItem = useCallback((itemId: string) => {
    setSelectedCatalogItemId(itemId);
    const meta = FURNITURE_STYLE_META[itemId];
    if (meta) {
      setPreviewStyle(meta.styles[0] || 'standard');
      setPreviewColor(meta.colors[0] || '#78350f');
    }
  }, []);

  const handleDeleteElementById = useCallback(
    (targetId: string) => {
      if (!draftDesign) return;
      let removed = false;
      const next: CustomHouseDesign = JSON.parse(JSON.stringify(draftDesign));
      const fLen = next.furniture.length;
      next.furniture = next.furniture.filter((x) => x.id !== targetId);
      if (next.furniture.length !== fLen) removed = true;

      const wLen = next.walls.length;
      next.walls = next.walls.filter((x) => x.id !== targetId);
      if (next.walls.length !== wLen) removed = true;

      const oLen = next.openings.length;
      next.openings = next.openings.filter((x) => x.id !== targetId);
      if (next.openings.length !== oLen) removed = true;

      const eLen = next.extensions.length;
      next.extensions = next.extensions.filter((x) => x.id !== targetId);
      if (next.extensions.length !== eLen) removed = true;

      const gLen = next.garden.length;
      next.garden = next.garden.filter((x) => x.id !== targetId);
      if (next.garden.length !== gLen) removed = true;

      if (!removed && next.rooms.length > 1) {
        const rLen = next.rooms.length;
        next.rooms = next.rooms.filter((x) => x.id !== targetId);
        if (next.rooms.length !== rLen) removed = true;
      }

      if (removed) {
        setSelectedDesignId(null);
        pushDraftChange(next, true);
        showToast('🗑️ Removed element');
      } else {
        showToast('⚠️ Keep at least one main room');
      }
    },
    [draftDesign, pushDraftChange, showToast],
  );

  const handleDesignCanvasTap = useCallback(
    async (hit: {
      x: number;
      z: number;
      hitKind?: 'furniture' | 'wall' | 'room' | 'opening' | 'extension' | 'garden' | 'floor';
      hitId?: string;
    }) => {
      if (!insidePropertyId || !draftDesign || !player) return;

      if (designTool === 'delete') {
        if (hit.hitId && hit.hitKind !== 'floor') {
          handleDeleteElementById(hit.hitId);
        }
        return;
      }

      if (designTool === 'move' || designTool === 'select') {
        if (hit.hitId && hit.hitKind !== 'floor') {
          setSelectedDesignId(hit.hitId);
          const f = draftDesign.furniture.find((x) => x.id === hit.hitId);
          if (f) {
            setPreviewColor(f.color);
            setPreviewStyle(f.style);
          }
          showToast('✋ Selected! Tap floor to move or press Rotate / Delete');
          return;
        }
        if (designTool === 'move' && selectedDesignId) {
          const next: CustomHouseDesign = JSON.parse(JSON.stringify(draftDesign));
          const f = next.furniture.find((x) => x.id === selectedDesignId);
          if (f) {
            f.x = hit.x;
            f.z = hit.z;
          }
          const o = next.openings.find((x) => x.id === selectedDesignId);
          if (o) {
            o.x = hit.x;
            o.z = hit.z;
          }
          const ex = next.extensions.find((x) => x.id === selectedDesignId);
          if (ex) {
            ex.x = hit.x;
            ex.z = hit.z;
          }
          const g = next.garden.find((x) => x.id === selectedDesignId);
          if (g) {
            g.x = hit.x;
            g.z = hit.z;
          }
          const rm = next.rooms.find((x) => x.id === selectedDesignId);
          if (rm) {
            rm.x = hit.x;
            rm.z = hit.z;
          }
          const w = next.walls.find((x) => x.id === selectedDesignId);
          if (w) {
            const dx = (w.x2 - w.x1) / 2;
            const dz = (w.z2 - w.z1) / 2;
            w.x1 = hit.x - dx;
            w.x2 = hit.x + dx;
            w.z1 = hit.z - dz;
            w.z2 = hit.z + dz;
          }
          pushDraftChange(next, true);
        }
        return;
      }

      if (designTool === 'furniture') {
        const res = await apiCall('/api/housing/build-action', {
          propertyId: insidePropertyId,
          actionType: 'buy_and_place_furniture',
          payload: {
            itemId: selectedCatalogItemId,
            x: hit.x,
            z: hit.z,
            rotY: previewRotation,
            color: previewColor,
            style: previewStyle,
          },
        });
        if (res?.ok && res.data?.design) {
          pushDraftChange(res.data.design as CustomHouseDesign, false);
          showToast(
            res.data.chargedCDF > 0
              ? `🛋️ Placed (−${formatCDF(res.data.chargedCDF)})`
              : '🛋️ Placed owned piece!',
          );
        }
        return;
      }

      if (designTool === 'wall') {
        const half = 1.5;
        const cos = Math.cos(previewRotation);
        const sin = Math.sin(previewRotation);
        const res = await apiCall('/api/housing/build-action', {
          propertyId: insidePropertyId,
          actionType: 'wall',
          payload: {
            x1: hit.x - cos * half,
            z1: hit.z - sin * half,
            x2: hit.x + cos * half,
            z2: hit.z + sin * half,
            material: draftDesign.exteriorWallMaterial,
            color: previewColor,
          },
        });
        if (res?.ok && res.data?.design) {
          pushDraftChange(res.data.design as CustomHouseDesign, false);
          showToast(
            res.data.usedMaterial
              ? '🧱 Built wall (used Concrete pack)'
              : `🧱 Built wall (−${formatCDF(res.data.chargedCDF || 0)})`,
          );
        }
        return;
      }

      if (designTool === 'room') {
        const res = await apiCall('/api/housing/build-action', {
          propertyId: insidePropertyId,
          actionType: 'room',
          payload: {
            x: hit.x,
            z: hit.z,
            width: 4.5,
            depth: 4.5,
            wallMaterial: draftDesign.exteriorWallMaterial,
            wallColor: previewColor,
            floorMaterial: draftDesign.floorMaterial,
            floorColor: draftDesign.floorColor,
          },
        });
        if (res?.ok && res.data?.design) {
          const nextD = res.data.design as CustomHouseDesign;
          pushDraftChange(nextD, false);
          const newest = nextD.rooms[nextD.rooms.length - 1];
          if (newest) setSelectedDesignId(newest.id);
          showToast('🏗️ Added new room!');
        }
        return;
      }

      if (designTool === 'door' || designTool === 'window' || designTool === 'stairs') {
        const res = await apiCall('/api/housing/build-action', {
          propertyId: insidePropertyId,
          actionType: designTool,
          payload: {
            x: hit.x,
            z: hit.z,
            rotY: previewRotation,
            color: previewColor,
            style: previewStyle,
          },
        });
        if (res?.ok && res.data?.design) {
          pushDraftChange(res.data.design as CustomHouseDesign, false);
          showToast(`✅ Placed ${designTool}!`);
        }
        return;
      }

      if (designTool === 'extension') {
        const extType = ['porch', 'balcony', 'garage', 'upper_floor', 'patio'].includes(previewStyle)
          ? previewStyle
          : 'porch';
        const res = await apiCall('/api/housing/build-action', {
          propertyId: insidePropertyId,
          actionType: 'extension',
          payload: {
            type: extType,
            x: hit.x,
            z: hit.z,
            rotY: previewRotation,
            color: previewColor,
          },
        });
        if (res?.ok && res.data?.design) {
          pushDraftChange(res.data.design as CustomHouseDesign, false);
          showToast(`🏗️ Built ${extType.replace('_', ' ')}!`);
        }
        return;
      }

      if (designTool === 'garden') {
        const gType = ([
          'fence',
          'gate',
          'palm_tree',
          'flower_bed',
          'pathway',
          'fountain',
          'outdoor_lamp',
          'lawn_patch',
        ].includes(previewStyle)
          ? previewStyle
          : 'palm_tree') as GardenElementType;
        const res = await apiCall('/api/housing/build-action', {
          propertyId: insidePropertyId,
          actionType: 'garden',
          payload: {
            type: gType,
            x: hit.x,
            z: hit.z,
            rotY: previewRotation,
            color: previewColor,
          },
        });
        if (res?.ok && res.data?.design) {
          pushDraftChange(res.data.design as CustomHouseDesign, false);
          showToast(`🌴 Placed ${gType.replace('_', ' ')}!`);
        }
        return;
      }

      if (designTool === 'paint') {
        const res = await apiCall('/api/housing/build-action', {
          propertyId: insidePropertyId,
          actionType: 'paint',
          payload: { wallColor: previewColor },
        });
        if (res?.ok && res.data?.design) {
          pushDraftChange(res.data.design as CustomHouseDesign, false);
          showToast('🎨 Painted walls!');
        }
      }
    },
    [
      insidePropertyId,
      draftDesign,
      player,
      designTool,
      selectedDesignId,
      selectedCatalogItemId,
      previewRotation,
      previewColor,
      previewStyle,
      apiCall,
      pushDraftChange,
      handleDeleteElementById,
      showToast,
    ],
  );

  const handleRotateDesignAction = useCallback(() => {
    if (selectedDesignId && draftDesign) {
      const next: CustomHouseDesign = JSON.parse(JSON.stringify(draftDesign));
      let changed = false;
      const step = Math.PI / 4;
      const f = next.furniture.find((x) => x.id === selectedDesignId);
      if (f) {
        f.rotY = (f.rotY + step) % (Math.PI * 2);
        changed = true;
      }
      const o = next.openings.find((x) => x.id === selectedDesignId);
      if (o) {
        o.rotY = (o.rotY + step) % (Math.PI * 2);
        changed = true;
      }
      const ex = next.extensions.find((x) => x.id === selectedDesignId);
      if (ex) {
        ex.rotY = (ex.rotY + step) % (Math.PI * 2);
        changed = true;
      }
      const g = next.garden.find((x) => x.id === selectedDesignId);
      if (g) {
        g.rotY = (g.rotY + step) % (Math.PI * 2);
        changed = true;
      }
      if (changed) {
        pushDraftChange(next, true);
        return;
      }
    }
    setPreviewRotation((r) => (r + Math.PI / 4) % (Math.PI * 2));
  }, [selectedDesignId, draftDesign, pushDraftChange]);

  const handleChangeDesignColor = useCallback(
    (hex: string) => {
      setPreviewColor(hex);
      if (selectedDesignId && draftDesign) {
        const next: CustomHouseDesign = JSON.parse(JSON.stringify(draftDesign));
        const f = next.furniture.find((x) => x.id === selectedDesignId);
        if (f) {
          f.color = hex;
          pushDraftChange(next, true);
        }
      }
    },
    [selectedDesignId, draftDesign, pushDraftChange],
  );

  const handleChangeDesignStyle = useCallback(
    (st: string) => {
      setPreviewStyle(st);
      if (selectedDesignId && draftDesign) {
        const next: CustomHouseDesign = JSON.parse(JSON.stringify(draftDesign));
        const f = next.furniture.find((x) => x.id === selectedDesignId);
        if (f) {
          f.style = st;
          pushDraftChange(next, true);
        }
      }
    },
    [selectedDesignId, draftDesign, pushDraftChange],
  );

  const handleBuyMaterial = useCallback(
    async (materialId: BuildingMaterialId) => {
      const mat = BUILDING_MATERIALS.find((m) => m.id === materialId);
      const res = await apiCall('/api/housing/buy-material', { materialId, quantity: 1 });
      if (res?.ok && mat) {
        showToast(`📦 +${mat.unitPack} ${t(mat.titleKey)}`);
      }
    },
    [apiCall, showToast, t],
  );

  const handleApplyArchitecture = useCallback(
    async (actionType: string, payload: Record<string, unknown>) => {
      if (!insidePropertyId) return;
      const res = await apiCall('/api/housing/build-action', {
        propertyId: insidePropertyId,
        actionType,
        payload,
      });
      if (res?.ok && res.data?.design) {
        pushDraftChange(res.data.design as CustomHouseDesign, false);
        showToast('✅ House updated!');
      }
    },
    [insidePropertyId, apiCall, pushDraftChange, showToast],
  );

  const handleResizeSelectedRoom = useCallback(
    async (dw: number, dd: number) => {
      if (!insidePropertyId || !draftDesign || !selectedDesignId) return;
      const rm = draftDesign.rooms.find((r) => r.id === selectedDesignId);
      if (!rm) return;
      const res = await apiCall('/api/housing/build-action', {
        propertyId: insidePropertyId,
        actionType: 'resize_room',
        payload: {
          roomId: rm.id,
          x: rm.x,
          z: rm.z,
          width: Math.max(3, Math.min(16, rm.width + dw)),
          depth: Math.max(3, Math.min(16, rm.depth + dd)),
        },
      });
      if (res?.ok && res.data?.design) {
        pushDraftChange(res.data.design as CustomHouseDesign, false);
        showToast('📐 Room resized!');
      }
    },
    [insidePropertyId, draftDesign, selectedDesignId, apiCall, pushDraftChange, showToast],
  );

  const handleUndoDesign = useCallback(() => {
    if (!draftDesign || designHistory.past.length === 0) return;
    const prev = designHistory.past[designHistory.past.length - 1];
    setDesignHistory((h) => ({
      past: h.past.slice(0, -1),
      future: [JSON.parse(JSON.stringify(draftDesign)) as CustomHouseDesign, ...h.future.slice(0, 29)],
    }));
    setDraftDesign(prev);
    if (insidePropertyId) {
      apiCall('/api/housing/design/save', {
        propertyId: insidePropertyId,
        design: prev,
        saveSnapshot: false,
      });
    }
  }, [draftDesign, designHistory.past, insidePropertyId, apiCall]);

  const handleRedoDesign = useCallback(() => {
    if (!draftDesign || designHistory.future.length === 0) return;
    const next = designHistory.future[0];
    setDesignHistory((h) => ({
      past: [...h.past.slice(-29), JSON.parse(JSON.stringify(draftDesign)) as CustomHouseDesign],
      future: h.future.slice(1),
    }));
    setDraftDesign(next);
    if (insidePropertyId) {
      apiCall('/api/housing/design/save', {
        propertyId: insidePropertyId,
        design: next,
        saveSnapshot: false,
      });
    }
  }, [draftDesign, designHistory.future, insidePropertyId, apiCall]);

  const handleSaveDesignSnapshot = useCallback(async () => {
    if (!insidePropertyId || !draftDesign) return;
    const res = await apiCall('/api/housing/design/save', {
      propertyId: insidePropertyId,
      design: draftDesign,
      saveSnapshot: true,
    });
    if (res?.ok) {
      showToast('💾 House design saved permanently!');
    }
  }, [insidePropertyId, draftDesign, apiCall, showToast]);

  const handleLoadDesignSnapshot = useCallback(async () => {
    if (!insidePropertyId) return;
    const res = await apiCall('/api/housing/design/load', { propertyId: insidePropertyId });
    if (res?.ok && res.data?.design) {
      pushDraftChange(res.data.design as CustomHouseDesign, false);
      showToast(res.data.hadSnapshot ? '📂 Saved design loaded!' : '📂 Loaded active layout!');
    }
  }, [insidePropertyId, apiCall, pushDraftChange, showToast]);

  const handleExitDesignMode = useCallback(async () => {
    if (insidePropertyId && draftDesign) {
      await apiCall('/api/housing/design/save', {
        propertyId: insidePropertyId,
        design: draftDesign,
        saveSnapshot: false,
      });
    }
    setIsDesigningHouse(false);
    setSelectedDesignId(null);
  }, [insidePropertyId, draftDesign, apiCall]);

  const designConfig: HouseDesignCanvasConfig = useMemo(
    () => ({
      active: isDesigningHouse && Boolean(insidePropertyId),
      cameraView: designCameraView,
      tool: designTool,
      design: draftDesign,
      selectedId: selectedDesignId,
      selectedCatalogItemId,
      previewColor,
      previewStyle,
      previewRotation,
      onCanvasTap: handleDesignCanvasTap,
    }),
    [
      isDesigningHouse,
      insidePropertyId,
      designCameraView,
      designTool,
      draftDesign,
      selectedDesignId,
      selectedCatalogItemId,
      previewColor,
      previewStyle,
      previewRotation,
      handleDesignCanvasTap,
    ],
  );

  const handleToggleDrive = useCallback(
    (force?: boolean) => {
      if (force === true) {
        setActiveAction(null);
        setActiveRide(null);
        setRideStatus(null);
        setInsidePropertyId(null);
        setInsideVenue(null);
        setDrivingMode(true);
        return;
      }
      if (force === false) {
        setDrivingMode(false);
        return;
      }
      setDrivingMode((prev) => {
        if (!player?.activeVehicleId) return false;
        const next = !prev;
        if (next) {
          setActiveAction(null);
          setActiveRide(null);
          setRideStatus(null);
        }
        return next;
      });
    },
    [player?.activeVehicleId],
  );

  const handleClearAction = useCallback(() => setActiveAction(null), []);

  const handleBookRide = useCallback(
    async (destId: string, tierId: RideTierId = 'taxi_kinshasa') => {
      const res = await apiCall('/api/rides/book', {
        tierId,
        destId,
        fromX: lastLivePosRef.current.x,
        fromZ: lastLivePosRef.current.z,
      });
      if (res?.ok && res.data?.ride) {
        const ride = res.data.ride as ActiveRideRequest;
        setActiveTab(null);
        setPhoneOpen(false);
        setInsidePropertyId(null);
        setInsideVenue(null);
        setDrivingMode(false);
        setActiveAction(null);
        setRideLookMode('surround');
        setRideStatus({
          trafficState: 'moving',
          remainingMeters: Math.round(Math.hypot(ride.toX - ride.fromX, ride.toZ - ride.fromZ)),
        });
        setActiveRide(ride);
        showToast(tRef.current('ride.en_route', { dest: tRef.current(ride.destLabelKey) }));
      }
    },
    [apiCall, showToast],
  );

  const navigateToJobWorkplace = useCallback(
    (jobId?: string) => {
      const p = playerRef.current;
      const targetJobId = jobId || p?.job?.jobId;
      const jobDef = JOBS.find((j) => j.id === targetJobId);
      if (!p || !jobDef) return;
      const city = CITIES.find((c) => c.id === p.cityId) || CITIES[0];
      const accepted = getAcceptedWorkBuildings(jobDef.locationBuilding);
      const lm = city.landmarks.find((l) => accepted.includes(l.type)) || city.landmarks[0];
      if (!lm) return;
      const ent = getLandmarkEntranceCoords(lm);
      const dist = Math.hypot(lastLivePosRef.current.x - ent.x, lastLivePosRef.current.z - ent.z);
      setActiveTab(null);
      setPhoneOpen(false);
      if (insideVenueRef.current?.landmarkId === lm.id) {
        return;
      }
      if (!insidePropertyIdRef.current && !insideVenueRef.current && dist <= 24) {
        enterVenuePhysically(
          {
            kind: 'workplace',
            landmarkId: lm.id,
            buildingType: lm.type,
            subType: lm.type,
            titleKey: lm.labelKey,
          },
          lm.id,
        );
      } else if (p.balanceCDF >= 1500) {
        handleBookRide(lm.id, 'taxi_kinshasa');
      } else {
        setIsDesigningHouse(false);
        setInsidePropertyId(null);
        setInsideVenue(null);
        setCameraMode('third_person');
        showToast(`📍 ${tRef.current(lm.labelKey)} — ${tRef.current('jobs.travel_to_clock_in')}`);
      }
    },
    [enterVenuePhysically, handleBookRide, showToast],
  );

  const handleRideUpdate = useCallback(
    (status: { trafficState: RideTrafficState; remainingMeters: number }) => {
      setRideStatus(status);
    },
    [],
  );

  const handleRideComplete = useCallback(
    (arrived: boolean) => {
      const cur = activeRideRef.current;
      if (cur) {
        if (arrived) {
          const p = playerRef.current;
          const jobDef = p?.job ? JOBS.find((j) => j.id === p.job!.jobId) : null;
          const city = CITIES.find((c) => c.id === p?.cityId) || CITIES[0];
          const destLm = city.landmarks.find((l) => l.id === cur.destId);
          const isWorkplace =
            jobDef && destLm && getAcceptedWorkBuildings(jobDef.locationBuilding).includes(destLm.type);
          showToast(
            isWorkplace
              ? `🏢 ${tRef.current(cur.destLabelKey)} — ${tRef.current('jobs.enter_workplace')}`
              : tRef.current('ride.arrived', { dest: tRef.current(cur.destLabelKey) }),
          );
        } else {
          showToast(tRef.current('ride.cancelled'));
        }
      }
      setActiveRide(null);
      setRideStatus(null);
    },
    [showToast],
  );

  const handleFuelTick = useCallback((burn: number) => {
    setPlayer((prev) => {
      if (!prev || !prev.activeVehicleId) return prev;
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === prev.activeVehicleId ? { ...v, fuel: Math.max(0, v.fuel - burn) } : v,
        ),
      };
    });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const active = player?.job?.activeShift;
    if (active) {
      prevShiftRef.current = {
        endsAt: active.endsAt,
        netPayCDF: active.netPayCDF,
        shiftsCompleted: player?.job?.shiftsCompleted ?? 0,
      };
      if (nowTick >= active.endsAt && autoClaimedEndsAtRef.current !== active.endsAt) {
        autoClaimedEndsAtRef.current = active.endsAt;
        apiCall('/api/jobs/complete', {});
      }
    } else {
      prevShiftRef.current = null;
    }
  }, [player?.job?.activeShift, player?.job?.shiftsCompleted, nowTick, apiCall]);

  const handleChangeClockMode = useCallback((mode: 'local' | 'kinshasa') => {
    setClockMode(mode);
    localStorage.setItem(CLOCK_MODE_STORAGE_KEY, mode);
  }, []);

  const effectiveTimeOfDay =
    world.timeMode === 'manual' ? world.timeOfDay : getRealTimeOfDay(clockMode, new Date(nowTick));

  const effectiveWorld = useMemo(
    () => ({ ...world, timeOfDay: effectiveTimeOfDay }),
    [world, effectiveTimeOfDay],
  );

  const calendarInfo = useMemo(
    () => getClientCalendarInfo(clockMode, new Date(nowTick)),
    [clockMode, nowTick],
  );
  effectiveHourRef.current = effectiveTimeOfDay;
  calendarRef.current = calendarInfo;

  const shiftRemainingMs = player?.job?.activeShift
    ? Math.max(0, player.job.activeShift.endsAt - nowTick)
    : 0;
  const isCarryingBags = shopBasket.length > 0 || nowTick < carryingBagsUntil;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const hourInt = Math.floor(effectiveTimeOfDay);
  const minInt = Math.floor((effectiveTimeOfDay - hourInt) * 60);
  const timeStr = `${String(hourInt).padStart(2, '0')}:${String(minInt).padStart(2, '0')}`;
  const shopsOpen = hourInt >= 6 && hourInt <= 21;

  const activeVehObj = player?.vehicles.find((v) => v.id === player.activeVehicleId) || null;
  const activeVehDef = activeVehObj ? VEHICLES.find((v) => v.id === activeVehObj.modelId) || null : null;
  const isJetActive = activeVehObj?.modelId === 'private_jet';
  const isBoatActive = activeVehDef?.category === 'boat';

  const mapPlayer = useMemo(() => {
    if (!player) return null;
    if (!livePos) return player;
    return { ...player, position: livePos };
  }, [player, livePos]);

  const isOwnerAdmin = player?.role === 'admin';
  const navItems: { id: ModalTab; labelKey: string }[] = [
    { id: 'world', labelKey: 'nav.world' },
    ...(isOwnerAdmin ? [{ id: 'admin' as ModalTab, labelKey: 'nav.admin' }] : []),
    { id: 'jobs', labelKey: 'nav.jobs' },
    { id: 'businesses', labelKey: 'nav.businesses' },
    { id: 'housing', labelKey: 'nav.housing' },
    { id: 'vehicles', labelKey: 'nav.vehicles' },
    { id: 'inventory', labelKey: 'nav.inventory' },
    { id: 'missions', labelKey: 'nav.missions' },
    { id: 'rankings', labelKey: 'nav.rankings' },
    { id: 'multiplayer', labelKey: 'nav.multiplayer' },
    { id: 'gist', labelKey: 'nav.gist' },
    { id: 'chat', labelKey: 'nav.chat' },
    { id: 'settings', labelKey: 'nav.settings' },
  ];

  const clearAdminUrl = () => {
    setAdminUrlRequested(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/');
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Live 3D Open-World DRC Viewport */}
      <CongoWorldCanvas
        player={player}
        world={effectiveWorld}
        remotePlayers={remotePlayers}
        drivingMode={drivingMode}
        cameraMode={cameraMode}
        graphicsQuality={graphicsQuality}
        insidePropertyId={insidePropertyId}
        insideVenue={insideVenue}
        carryingBags={isCarryingBags}
        doorTransition={pendingDoor?.transition || null}
        activeAction={activeAction}
        activeRide={activeRide}
        rideLookMode={rideLookMode}
        designConfig={designConfig}
        runwayLaunch={runwayLaunch}
        boatLaunch={boatLaunch}
        touchMoveRef={touchMoveRef}
        cameraZoomDeltaRef={cameraZoomDeltaRef}
        onPositionBroadcast={handlePositionBroadcast}
        onNearestLandmark={setNearestLandmark}
        onInteractLandmark={handleInteractLandmark}
        onToggleDrive={() => handleToggleDrive()}
        onFuelTick={handleFuelTick}
        onClearAction={handleClearAction}
        onRideUpdate={handleRideUpdate}
        onRideComplete={handleRideComplete}
        onDoorTransitionComplete={handleDoorTransitionComplete}
        onSpeedTrap={handleSpeedTrap}
        onRegisterCapturePhoto={handleRegisterCapturePhoto}
      />

      {/* Auth or Session Restore Overlay */}
      {!player && sessionChecking && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/80">
          <div className="px-6 py-4 rounded-2xl bg-slate-900 border border-slate-700 text-sm font-semibold text-white shadow-2xl">
            🇨🇩 {t('common.loading')}
          </div>
        </div>
      )}

      {!player && !sessionChecking && (
        <>
          {adminUrlRequested && (
            <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-900 border border-amber-500/60 text-xs font-semibold text-amber-300 shadow-2xl">
              {t('admin.owner_signin')}
            </div>
          )}
          <AuthAndCharScreen
            mode="auth"
            t={t}
            languages={languages}
            currentLang={currentLang}
            onSelectLanguage={handleSelectLanguage}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onGoogleLogin={handleGoogleLogin}
            onRequestResetCode={handleRequestResetCode}
            onResetPassword={handleResetPassword}
            defaultTab={justLoggedOut ? 'login' : undefined}
            defaultIdentifier={
              localStorage.getItem(SAVED_EMAIL_KEY) ||
              localStorage.getItem(LAST_IDENTIFIER_KEY) ||
              ''
            }
            onSaveCharacter={async () => {}}
            onOpenCongoGist={() => {
              setGistOpen(true);
              setUnreadGistCount(0);
            }}
          />
        </>
      )}

      {/* Server & Client 403 Guard when a non-owner manually visits /admin URL */}
      {player && adminUrlRequested && !isOwnerAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90">
          <div className="max-w-md w-full p-6 rounded-2xl bg-slate-900 border border-red-500/50 shadow-2xl text-center space-y-4">
            <div className="text-4xl">⛔</div>
            <h2 className="font-display text-lg font-bold text-white">403 · {t('admin.title')}</h2>
            <p className="text-sm text-red-300">{t('admin.access_denied')}</p>
            <button
              type="button"
              onClick={clearAdminUrl}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              {t('admin.return_game')}
            </button>
          </div>
        </div>
      )}

      {player && needsCustomize && (
        <AuthAndCharScreen
          mode="customize"
          t={t}
          languages={languages}
          currentLang={currentLang}
          onSelectLanguage={handleSelectLanguage}
          onLogin={handleLogin}
          onRegister={handleRegister}
          recoveryKey={initialRecoveryKey}
          initialChar={player.character}
          onSaveCharacter={async (char: CharacterCustomization) => {
            await apiCall('/api/player/character', char);
            setInitialRecoveryKey(null);
            setNeedsCustomize(false);
            enterOwnHouseAtStart(player);
          }}
        />
      )}

      {/* Active In-Game HUD */}
      {player && !needsCustomize && (
        <>
          {/* Compact Top Status Bar (Solid translucent, no backdrop-blur over WebGL) */}
          {!hudHidden && !isDesigningHouse && (
            <header className="fixed top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 shadow-xl">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <span className="font-display font-extrabold text-sm text-white whitespace-nowrap shrink-0">
                  {t('app.title')}
                </span>
                <span className="font-mono-num font-bold text-amber-400 whitespace-nowrap">
                  💵 {formatCDF(player.balanceCDF)}
                </span>
                <span className="font-mono-num text-sky-300 hidden sm:inline whitespace-nowrap">
                  🏦 {formatCDF(player.bankSavingsCDF)}
                </span>
                <span className="font-mono-num text-emerald-300 whitespace-nowrap">
                  ⚡ {Math.round(player.energy)}%
                </span>
                <span className="font-mono-num text-orange-300 hidden md:inline whitespace-nowrap">
                  🍲 {Math.round(player.hunger)}%
                </span>
                <span className="text-slate-300 whitespace-nowrap">
                  {t(`city.${player.cityId}.name`)} · 🕒 {timeStr} · {t(`hud.weather.${world.weather}`)} ·{' '}
                  {shopsOpen ? t('hud.shops_open') : t('hud.shops_closed')}
                </span>
                {player.job?.activeShift && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneOpen(false);
                      setActiveTab('jobs');
                    }}
                    className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono-num font-bold whitespace-nowrap"
                  >
                    💼 {player.job.activeShift.tasksCompleted ?? 0}/{player.job.activeShift.totalTasks ?? 3} · ⏱️ {formatDuration(shiftRemainingMs)}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isOwnerAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setPhoneOpen(false);
                      setGistOpen(false);
                      setRadioOpen(false);
                      setActiveTab((prev) => (prev === 'admin' ? null : 'admin'));
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors ${
                      activeTab === 'admin'
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-500/60'
                    }`}
                  >
                    {t('nav.admin')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setPhoneOpen(false);
                    setRadioOpen(false);
                    setActiveTab(null);
                    setGistOpen(true);
                    setUnreadGistCount(0);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold whitespace-nowrap transition-colors"
                >
                  🗣️ {t('gist.open_btn')}{' '}
                  {unreadGistCount > 0 ? `(${unreadGistCount})` : ''}
                </button>
                <button
                  type="button"
                  onClick={cycleCameraMode}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 whitespace-nowrap"
                >
                  {cameraMode === 'house_isometric'
                    ? `📐 ${t('hud.camera_house_iso')}`
                    : cameraMode === 'third_person'
                      ? `🎥 ${t('hud.camera_third_person')}`
                      : cameraMode === 'first_person'
                        ? `👁️ ${t('hud.camera_first_person')}`
                        : `🎬 ${t('hud.camera_cinematic')}`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setPhoneOpen(false);
                    setActiveTab(null);
                    setRadioOpen((prev) => !prev);
                  }}
                  title={t('music.title')}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors ${
                    radioOpen
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : audioPlaying
                        ? 'bg-emerald-950/90 hover:bg-emerald-900 text-emerald-200 border-emerald-500/60'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                  }`}
                >
                  {currentTrackMeta.emoji} 🎶
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const m = audioEngine.toggleMute();
                    setAudioMuted(m);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 whitespace-nowrap"
                >
                  {audioMuted ? '🔇' : '🔊'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('tutorial')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 whitespace-nowrap"
                >
                  📖
                </button>
                <PWAInstallButton compact />
                <button
                  type="button"
                  onClick={() => setActiveTab('notifications')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 whitespace-nowrap"
                >
                  🔔 {unreadCount > 0 ? unreadCount : ''}
                </button>
              </div>
            </header>
          )}

          {/* Floating Congolese Radio & Music Drawer */}
          {!hudHidden && radioOpen && (
            <div className="fixed top-16 right-3 z-30 w-[min(360px,calc(100vw-1.5rem))] max-h-[75vh] overflow-y-auto p-3.5 rounded-2xl bg-slate-950/95 border border-emerald-500/50 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-white">{t('music.title')}</div>
                  <div className="text-[10px] text-slate-400">{t('music.subtitle')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setRadioOpen(false)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                >
                  ✕
                </button>
              </div>
              <CongoRadioPanel t={t} compact />
            </div>
          )}

          {/* Post-Reset Personal Recovery Key Banner (in-game) */}
          {!hudHidden && initialRecoveryKey && !needsCustomize && (
            <div className="fixed top-16 left-3 z-30 w-[min(390px,calc(100vw-1.5rem))] p-3.5 rounded-2xl bg-slate-950/95 border border-amber-500/70 shadow-2xl space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-bold text-amber-300">
                  🔑 {t('menu.recovery_banner_title')}
                </div>
                <button
                  type="button"
                  onClick={() => setInitialRecoveryKey(null)}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                >
                  ✕
                </button>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">{t('menu.recovery_banner_desc')}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-bold text-white tracking-wider">
                  {initialRecoveryKey}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(initialRecoveryKey).catch(() => {});
                    showToast(`✅ ${t('menu.recovery_copied')}`);
                    setInitialRecoveryKey(null);
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold shrink-0"
                >
                  {t('menu.recovery_copy')}
                </button>
              </div>
            </div>
          )}

          {/* Automatic In-Game Update Notification Banner */}
          {!hudHidden && updateBanner && (
            <div className="fixed top-16 right-3 z-30 w-[min(370px,calc(100vw-1.5rem))] p-3.5 rounded-2xl bg-slate-950/95 border border-emerald-500/70 shadow-2xl space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-bold text-emerald-300">
                  🆕 {t('notif.game_updated_title', { version: updateBanner.version })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    dismissedVersionRef.current = updateBanner.version;
                    localStorage.setItem(SEEN_VERSION_STORAGE_KEY, GAME_VERSION);
                    setUpdateBanner(null);
                  }}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                >
                  ✕
                </button>
              </div>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                {updateBanner.summary}
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                {updateBanner.needsReload && (
                  <button
                    type="button"
                    onClick={() => {
                      dismissedVersionRef.current = updateBanner.version;
                      localStorage.setItem(SEEN_VERSION_STORAGE_KEY, GAME_VERSION);
                      applyUpdate();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold"
                  >
                    🔄 Apply Update
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    dismissedVersionRef.current = updateBanner.version;
                    localStorage.setItem(SEEN_VERSION_STORAGE_KEY, GAME_VERSION);
                    setUpdateBanner(null);
                    setActiveTab('notifications');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
                >
                  🔔 {t('notif.title')}
                </button>
              </div>
            </div>
          )}

          {/* Live CongoRide Chauffeur HUD Card (No backdrop-blur or pulse animation over WebGL) */}
          {!hudHidden && activeRide && (
            <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 w-[min(540px,calc(100vw-1.5rem))] px-3.5 py-2.5 rounded-2xl bg-slate-950/92 border border-amber-500/70 shadow-2xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base leading-none">{activeRide.destEmoji}</span>
                  <span className="font-bold text-white truncate">
                    {t('ride.en_route', { dest: t(activeRide.destLabelKey) })}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 font-mono-num text-[11px] text-amber-300">
                    {t('ride.distance_left', {
                      dist: Math.max(0, Math.round(rideStatus?.remainingMeters ?? 0)),
                    })}
                  </span>
                  {(() => {
                    const st = rideStatus?.trafficState ?? 'moving';
                    const cls =
                      st === 'stuck_traffic'
                        ? 'bg-red-600/25 border-red-500 text-red-200'
                        : st === 'slow_traffic'
                          ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                          : 'bg-emerald-600/25 border-emerald-500 text-emerald-200';
                    const key =
                      st === 'stuck_traffic'
                        ? 'ride.status_stuck'
                        : st === 'slow_traffic'
                          ? 'ride.status_slow'
                          : 'ride.status_moving';
                    return (
                      <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${cls}`}>
                        {t(key)}
                      </span>
                    );
                  })()}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      ['surround', 'ride.look_surround'],
                      ['passenger', 'ride.look_passenger'],
                      ['overhead', 'ride.look_overhead'],
                    ] as const
                  ).map(([mode, labelKey]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setRideLookMode(mode)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        rideLookMode === mode
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                      }`}
                    >
                      {t(labelKey)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleRideComplete(false)}
                  className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-[11px] font-bold text-red-200"
                >
                  {t('ride.exit_early')}
                </button>
              </div>
              <div className="text-[10px] text-slate-400">{t('ride.look_hint')}</div>
            </div>
          )}

          {/* Live 3D Character Action Banner */}
          {!hudHidden && activeAction && !activeRide && (
            <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-4 py-1.5 rounded-xl bg-slate-950/92 border border-emerald-500/70 text-xs font-bold text-white shadow-2xl">
              <span className="text-base leading-none">{activeAction.emoji}</span>
              <span>{activeAction.label}</span>
              {activeAction.rewardText && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-mono-num">
                  {activeAction.rewardText}
                </span>
              )}
              <button
                type="button"
                onClick={handleClearAction}
                aria-label="Close"
                className="ml-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
              >
                ✕
              </button>
            </div>
          )}

          {/* Private Jet Flight & Boat Sailing Controls Hint Banners */}
          {!hudHidden && drivingMode && isJetActive && !activeRide && !activeAction && (
            <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-xl bg-slate-950/92 border border-sky-400/70 text-[11px] font-bold text-sky-200 shadow-2xl whitespace-nowrap max-w-[94vw] truncate">
              {t('airport.fly_hint')}
            </div>
          )}
          {!hudHidden && drivingMode && isBoatActive && !activeRide && !activeAction && (
            <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-xl bg-slate-950/92 border border-cyan-400/70 text-[11px] font-bold text-cyan-200 shadow-2xl whitespace-nowrap max-w-[94vw] truncate">
              {t('marina.sail_hint')}
            </div>
          )}

          {/* Live Incoming House Party Invite Toast Banner */}
          {!hudHidden && incomingPartyInvite && !isDesigningHouse && (
            <div className="fixed top-28 right-3 z-30 w-[min(350px,calc(100vw-1.5rem))] p-3 rounded-2xl bg-slate-950/95 border border-fuchsia-500/75 shadow-2xl space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-extrabold text-fuchsia-300">
                  {t('party.incoming_title')}
                </div>
                <button
                  type="button"
                  onClick={() => setIncomingPartyInvite(null)}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                >
                  ✕
                </button>
              </div>
              <p className="text-[11px] text-slate-200 leading-snug">
                {t('party.incoming_body', {
                  host: incomingPartyInvite.hostName,
                  house: t(incomingPartyInvite.propertyTitleKey),
                })}
              </p>
              <button
                type="button"
                onClick={handleJoinPartyInvite}
                className="w-full py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold"
              >
                {t('party.join_host_btn', { host: incomingPartyInvite.hostName })}
              </button>
            </div>
          )}

          {/* Server Announcement Banner if Admin set one */}
          {!hudHidden && world.announcement && (
            <div
              className={`fixed ${activeRide ? 'top-44' : 'top-28'} left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold shadow-lg`}
            >
              📢 {world.announcement}
            </div>
          )}

          {/* Toast Feedback */}
          {toast && (
            <div
              className={`fixed ${activeRide ? 'top-44' : 'top-28'} left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900 border border-amber-400/60 text-sm font-semibold text-white shadow-2xl`}
            >
              {toast}
            </div>
          )}

          {/* Personal House Design Mode Overlay */}
          {isDesigningHouse && insidePropertyId && draftDesign && (
            <HouseDesignOverlay
              player={player}
              world={effectiveWorld}
              propertyId={insidePropertyId}
              design={draftDesign}
              cameraView={designCameraView}
              activeTool={designTool}
              selectedId={selectedDesignId}
              selectedCatalogItemId={selectedCatalogItemId}
              previewColor={previewColor}
              previewStyle={previewStyle}
              previewRotation={previewRotation}
              canUndo={designHistory.past.length > 0}
              canRedo={designHistory.future.length > 0}
              t={t}
              onChangeCameraView={setDesignCameraView}
              onZoom={nudgeCameraZoom}
              onSelectTool={setDesignTool}
              onSelectCatalogItem={handleSelectCatalogItem}
              onChangePreviewColor={handleChangeDesignColor}
              onChangePreviewStyle={handleChangeDesignStyle}
              onRotateAction={handleRotateDesignAction}
              onDeleteSelected={() => {
                if (selectedDesignId) handleDeleteElementById(selectedDesignId);
                else setDesignTool((cur) => (cur === 'delete' ? 'furniture' : 'delete'));
              }}
              onUndo={handleUndoDesign}
              onRedo={handleRedoDesign}
              onSaveDesign={handleSaveDesignSnapshot}
              onLoadDesign={handleLoadDesignSnapshot}
              onExitDesignMode={handleExitDesignMode}
              onBuyMaterial={handleBuyMaterial}
              onApplyArchitecture={handleApplyArchitecture}
              onResizeSelectedRoom={handleResizeSelectedRoom}
            />
          )}

          {/* Mobile-Friendly Indoor Activity / Shopping / Work Shift / Party Action Bars */}
          {!hudHidden && !activeTab && !phoneOpen && !activeRide && !isDesigningHouse && (insidePropertyId || insideVenue) && (
            <div className="fixed bottom-24 left-3 z-20 max-w-[min(460px,calc(100vw-8.5rem))] flex flex-col gap-1.5">
              {/* SHOP VENUE ACTION BAR */}
              {insideVenue?.kind === 'shop' && (() => {
                const storeItems = getShopItemsForStore(insideVenue.buildingType).slice(0, 6);
                const basketCount = shopBasket.reduce((s, x) => s + x.quantity, 0);
                const basketTotal = shopBasket.reduce((s, x) => {
                  const def = SHOP_ITEMS.find((i) => i.id === x.itemId);
                  return s + (def ? Math.round(def.priceCDF * x.quantity * effectiveWorld.priceMultiplier) : 0);
                }, 0);
                return (
                  <div className="p-2.5 rounded-xl bg-slate-950/92 border border-amber-500/50 shadow-2xl space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-300">
                      <span>🛒 {t(insideVenue.titleKey)}</span>
                      <span className="font-mono-num text-emerald-300">
                        🛍️ {basketCount} · {formatCDF(basketTotal)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {storeItems.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => handlePickShopItem(it.id)}
                          className="min-h-[38px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-white whitespace-nowrap"
                        >
                          {it.emoji} {t(it.titleKey)}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePayCashier()}
                        disabled={basketCount === 0}
                        className="min-h-[42px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-bold whitespace-nowrap"
                      >
                        💳 {t('shop.pay_cashier', { total: basketTotal.toLocaleString('en-US') })}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('inventory')}
                        className="min-h-[42px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold whitespace-nowrap"
                      >
                        🛍️ {t('nav.inventory')}
                      </button>
                      <button
                        type="button"
                        onClick={() => exitCurrentInteriorPhysically()}
                        className="min-h-[42px] px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/35 border border-red-500/50 text-red-200 text-xs font-bold whitespace-nowrap"
                      >
                        🚪 {t('shop.leave_store')}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* WORKPLACE SHIFT ACTION BAR */}
              {insideVenue?.kind === 'workplace' && (() => {
                const shift = player.job?.activeShift;
                const curJobDef = player.job ? JOBS.find((j) => j.id === player.job!.jobId) : null;
                const tasks = JOB_TASKS_BY_ID[player.job?.jobId || ''] || JOB_TASKS_BY_ID.office_worker;
                const done = shift?.tasksCompleted ?? 0;
                const total = shift?.totalTasks ?? 3;
                const curTask = tasks[done];
                const isWorkDay = curJobDef ? curJobDef.workDays.includes(calendarInfo.dayOfWeek) : false;
                const isShiftHours = curJobDef
                  ? hourInt >= curJobDef.workingHours.start && hourInt < curJobDef.workingHours.end
                  : false;
                const workedToday = Boolean(
                  (player.lastShiftDate || player.job?.lastShiftDate || '') === calendarInfo.dateKey && !shift,
                );
                const matchesVenue = Boolean(
                  curJobDef && getAcceptedWorkBuildings(curJobDef.locationBuilding).includes(insideVenue.buildingType),
                );
                const estPay =
                  curJobDef && player.job
                    ? Math.round(
                        curJobDef.baseSalaryCDF *
                          (1 + (player.job.level - 1) * 0.25) *
                          world.salaryMultiplier *
                          (1 - world.taxRate),
                      )
                    : 0;
                const canClockIn = Boolean(
                  player.job && matchesVenue && isWorkDay && isShiftHours && !workedToday,
                );
                const shiftPct = shift
                  ? Math.max(0, Math.min(100, ((SHIFT_DURATION_MS - shiftRemainingMs) / SHIFT_DURATION_MS) * 100))
                  : 0;

                return (
                  <div className="p-2.5 rounded-xl bg-slate-950/92 border border-sky-500/50 shadow-2xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-sky-300">
                      <span>🏢 {t(insideVenue.titleKey)}</span>
                      {curJobDef && (
                        <span className="font-mono-num text-amber-300">
                          🕒 {formatShiftHour(curJobDef.workingHours.start)} – {formatShiftHour(curJobDef.workingHours.end)} ·{' '}
                          <span className="text-emerald-300">+{formatCDF(shift ? shift.netPayCDF : estPay)}</span>
                        </span>
                      )}
                    </div>
                    {shift && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num text-emerald-300">
                          <span>⚙️ {t('jobs.working_live')}</span>
                          <span>⏱️ {formatDuration(shiftRemainingMs)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-400 transition-all" style={{ width: `${shiftPct}%` }} />
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {t('jobs.auto_finish_hint')}
                        </div>
                      </div>
                    )}
                    {!shift && curJobDef && (
                      <div className="text-[10px] text-slate-300 flex flex-wrap items-center gap-2">
                        <span>📅 {formatWorkDaysLabel(curJobDef.workDays)}</span>
                        <span className={isShiftHours && isWorkDay ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                          {!matchesVenue
                            ? `⚠️ ${t(curJobDef.titleKey)}`
                            : !isWorkDay
                              ? t('jobs.rest_day')
                              : workedToday
                                ? t('jobs.worked_today')
                                : isShiftHours
                                  ? `🟢 ${t('jobs.shift_open_now')}`
                                  : `🕒 ${t('jobs.shift_off_hours', {
                                      start: formatShiftHour(curJobDef.workingHours.start),
                                      end: formatShiftHour(curJobDef.workingHours.end),
                                    })}`}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {!shift ? (
                        <button
                          type="button"
                          onClick={() => handleClockIn()}
                          disabled={!canClockIn}
                          className="min-h-[42px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                        >
                          ⏱️{' '}
                          {!player.job
                            ? t('jobs.unemployed')
                            : !isWorkDay
                              ? t('jobs.rest_day')
                              : workedToday
                                ? t('jobs.worked_today')
                                : !isShiftHours
                                  ? `${formatShiftHour(curJobDef!.workingHours.start)} – ${formatShiftHour(curJobDef!.workingHours.end)}`
                                  : t('jobs.clock_in')}
                        </button>
                      ) : (
                        <>
                          {done < total && curTask && (
                            <button
                              type="button"
                              onClick={() => handleDoWorkTask(done)}
                              className="min-h-[42px] px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                            >
                              {curTask.emoji} {t(curTask.labelKey)} ({done + 1}/{total})
                            </button>
                          )}
                          {!shift.breakTaken && (
                            <button
                              type="button"
                              onClick={() => handleTakeBreak()}
                              className="min-h-[42px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap"
                            >
                              ☕ {t('jobs.take_break')}
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => leaveWorkplaceAndReturnHome()}
                        className="min-h-[42px] px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold whitespace-nowrap"
                      >
                        {t('jobs.return_home')}
                      </button>
                      {insideVenue.buildingType === 'airport' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setActiveTab('world')}
                            className="min-h-[42px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold whitespace-nowrap"
                          >
                            {t('airport.check_in_flights')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const ownsJet = player.vehicles.some((v) => v.modelId === 'private_jet');
                              if (ownsJet) {
                                handleLaunchPrivateJet();
                              } else {
                                setActiveTab('world');
                              }
                            }}
                            className="min-h-[42px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                          >
                            {player.vehicles.some((v) => v.modelId === 'private_jet')
                              ? t('airport.launch_jet')
                              : t('airport.private_jet_desk')}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => exitCurrentInteriorPhysically()}
                        className="min-h-[42px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold whitespace-nowrap"
                      >
                        🚪 {t('jobs.leave_workplace')}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* STADIUM & GYM COMPLEX QUICK BAR */}
              {insideVenue?.buildingType === 'stadium' && (
                <div className="p-2.5 rounded-xl bg-slate-950/92 border border-emerald-500/60 shadow-2xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-emerald-300">
                    <span>⚽ {t('stadium.title')}</span>
                    <span className="font-mono-num text-amber-300">
                      {t('stadium.stats_bar', {
                        goals: player.sportsStats?.goalsScored || 0,
                        wins: player.sportsStats?.matchesWon || 0,
                        bonus: player.sportsStats?.staminaBonus || 0,
                      })}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={openPenaltyMiniGame}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                    >
                      {t('stadium.play_penalty')}
                    </button>
                    <button
                      type="button"
                      onClick={handleStadiumGym}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                    >
                      {t('stadium.train_gym')}
                    </button>
                    <button
                      type="button"
                      onClick={() => exitCurrentInteriorPhysically()}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-200 text-xs font-semibold whitespace-nowrap"
                    >
                      {t('stadium.exit')}
                    </button>
                  </div>
                </div>
              )}

              {/* PARTY & ENTERTAINMENT ACTION BAR (Nightclub, Party Venue, or House Party) */}
              {insideVenue?.kind === 'party' && insideVenue.buildingType !== 'stadium' && (
                <div className="p-2.5 rounded-xl bg-slate-950/92 border border-fuchsia-500/60 shadow-2xl space-y-2">
                  <div className="text-[11px] font-bold text-fuchsia-300">
                    🪩{' '}
                    {insideVenue.hostPlayerName
                      ? t('party.visiting_host', { host: insideVenue.hostPlayerName })
                      : t(insideVenue.titleKey)}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePartyAction('dance')}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold whitespace-nowrap"
                    >
                      💃 {t('party.dance')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePartyAction('socialize')}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold whitespace-nowrap"
                    >
                      💬 {t('party.socialize')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePartyAction('sit')}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold whitespace-nowrap"
                    >
                      🛋️ {t('party.sit_relax')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePartyAction('celebrate')}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                    >
                      🥂 {t('party.celebrate')}
                    </button>
                    {insideVenue.housePartyPropId && !insideVenue.hostPlayerId && (
                      <button
                        type="button"
                        onClick={() => handleSendPartyInvite(insideVenue.housePartyPropId)}
                        className="min-h-[42px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap"
                      >
                        {t('party.invite_friends')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (insideVenue.housePartyPropId && !insideVenue.hostPlayerId) {
                          setInsideVenue(null);
                          showToast('🏡 House party ended');
                        } else {
                          exitCurrentInteriorPhysically();
                        }
                      }}
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-200 text-xs font-semibold whitespace-nowrap"
                    >
                      🚪{' '}
                      {insideVenue.housePartyPropId && !insideVenue.hostPlayerId
                        ? 'End Party'
                        : t('house.exit_home')}
                    </button>
                  </div>
                </div>
              )}

              {/* HOUSE LIVING & DAILY LIFE ACTIVITIES BAR */}
              {insidePropertyId && !insideVenue && (
                <div className="p-2 rounded-xl bg-slate-950/92 border border-emerald-500/45 shadow-2xl flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLifeActivity('sleep')}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    🛏️ {t('life.sleep')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLifeActivity('sit')}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    🛋️ {t('life.sit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLifeActivity('cook')}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    🍳 {t('life.cook')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLifeActivity('eat')}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    🍲 {t('life.eat')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLifeActivity('shower')}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    🚿 {t('life.shower')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLifeActivity('clean')}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    🧹 {t('life.clean')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePartyAction('host_house_party', insidePropertyId)}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-xs font-bold text-white whitespace-nowrap"
                  >
                    🎉 {t('party.host_house_party')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendPartyInvite(insidePropertyId)}
                    className="min-h-[40px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white whitespace-nowrap"
                  >
                    {t('party.invite_friends')}
                  </button>
                  <button
                    type="button"
                    onClick={() => exitCurrentInteriorPhysically()}
                    className="min-h-[40px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white whitespace-nowrap shadow"
                  >
                    {t('house.go_outside_city')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Context Action Floating Prompts & Quick Camera Zoom/View Controls (Bottom-Right above dock) */}
          {!phoneOpen && !activeRide && !isDesigningHouse && (
            <div className="fixed bottom-24 right-4 z-20 flex flex-col items-end gap-2">
              {!hudHidden && !activeTab && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleFirstPerson}
                    title={t('phone.camera_mode')}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold shadow-xl whitespace-nowrap transition-colors ${
                      cameraMode === 'first_person' || cameraMode === 'house_isometric'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900/95 hover:bg-slate-800 border-slate-700 text-slate-100'
                    }`}
                  >
                    {cameraMode === 'house_isometric'
                      ? '📐 Iso'
                      : cameraMode === 'first_person'
                        ? '👁️ 1st'
                        : cameraMode === 'cinematic'
                          ? '🎬 Cin'
                          : '🎥 3rd'}
                  </button>
                  {cameraMode !== 'first_person' && (
                    <>
                      <button
                        type="button"
                        aria-label={t('hud.camera_zoom_in')}
                        title={t('hud.camera_zoom_in')}
                        onClick={() => nudgeCameraZoom(-1.2)}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-sm font-extrabold text-white shadow-xl"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        aria-label={t('hud.camera_zoom_out')}
                        title={t('hud.camera_zoom_out')}
                        onClick={() => nudgeCameraZoom(1.2)}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-sm font-extrabold text-white shadow-xl"
                      >
                        −
                      </button>
                    </>
                  )}
                </div>
              )}
              {nearestLandmark && (
                <button
                  type="button"
                  onClick={() => handleInteractLandmark(nearestLandmark)}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xl whitespace-nowrap"
                >
                  {nearestLandmark.emoji}{' '}
                  {t('hud.interact', {
                    target: nearestLandmark.npcName
                      ? t(nearestLandmark.labelKey, { target: nearestLandmark.npcName })
                      : t(nearestLandmark.labelKey),
                  })}
                </button>
              )}
              {insidePropertyId ? (
                <>
                  {!insideVenue?.hostPlayerId && (
                    <button
                      type="button"
                      onClick={() => openHouseDesigner(insidePropertyId)}
                      className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shadow-xl whitespace-nowrap"
                    >
                      🏗️ {t('house.design_my_house')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => exitCurrentInteriorPhysically()}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400 text-white font-bold text-xs shadow-xl whitespace-nowrap"
                  >
                    {t('house.go_outside_city')}
                  </button>
                </>
              ) : insideVenue ? (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {insideVenue.kind === 'workplace' && (
                    <button
                      type="button"
                      onClick={() => leaveWorkplaceAndReturnHome()}
                      className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xl whitespace-nowrap"
                    >
                      {t('house.return_home')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => exitCurrentInteriorPhysically()}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/60 text-emerald-300 font-semibold text-xs shadow-xl whitespace-nowrap"
                  >
                    {t('house.go_outside_city')}
                  </button>
                </div>
              ) : (
                <>
                  {!drivingMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => openHouseDesigner(resolveHomePropertyId(player))}
                        className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shadow-xl whitespace-nowrap"
                      >
                        🏗️ {t('house.design_my_house')}
                      </button>
                      <button
                        type="button"
                        onClick={() => enterHousePhysically(resolveHomePropertyId(player))}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xl whitespace-nowrap"
                      >
                        {t('house.return_home')}
                      </button>
                    </>
                  )}
                  {player.activeVehicleId && (
                    <button
                      type="button"
                      onClick={() => handleToggleDrive()}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-semibold text-xs shadow-xl whitespace-nowrap"
                    >
                      {isJetActive ? '🛩️' : isBoatActive ? '🚤' : '🚘'}{' '}
                      {drivingMode
                        ? isJetActive
                          ? t('hud.exit_jet')
                          : t('hud.exit_vehicle')
                        : isJetActive
                          ? t('hud.fly_jet')
                          : t('hud.enter_vehicle')}{' '}
                      (F)
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Mobile / Android Touch Joystick */}
          {showTouchPad && !hudHidden && !activeTab && !phoneOpen && !activeRide && !isDesigningHouse && (
            <TouchJoystick moveRef={touchMoveRef} />
          )}

          {/* Collapsible Bottom Control Dock */}
          {!isDesigningHouse && (
            <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
              <button
                type="button"
                onClick={() => setHudHidden((h) => !h)}
                className="mb-1 px-3 py-1 rounded-t-lg bg-slate-950/90 border border-b-0 border-slate-800 text-[11px] font-medium text-slate-300 hover:text-white"
              >
                {hudHidden ? `▴ ${t('hud.show_hud')}` : `▾ ${t('hud.hide_hud')}`}
              </button>
              {!hudHidden && (
                <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-slate-950/92 border border-slate-800 shadow-2xl max-w-full">
                  <nav className="flex items-center gap-1 overflow-x-auto min-w-0">
                    {navItems.map((item) => {
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            if (item.id === 'gist') {
                              setPhoneOpen(false);
                              setActiveTab(null);
                              setGistOpen(true);
                              setUnreadGistCount(0);
                              return;
                            }
                            setPhoneOpen(false);
                            setActiveTab(active ? null : item.id);
                          }}
                          className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {t(item.labelKey)}
                        </button>
                      );
                    })}
                  </nav>
                  <div className="w-px h-5 bg-slate-800 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setRadioOpen(false);
                      setPhoneOpen((p) => {
                        const next = !p;
                        if (next) setActiveTab(null);
                        return next;
                      });
                    }}
                    className={`px-3 py-2 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      phoneOpen
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                    }`}
                  >
                    {t('phone.open')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* In-Game Smartphone Interface (CongoPhone) */}
          <CongoPhone
            isOpen={phoneOpen}
            player={mapPlayer || player}
            world={effectiveWorld}
            remotePlayers={remotePlayers}
            chatMessages={chatMessages}
            gists={gists}
            notifications={notifications}
            incomingPartyInvite={incomingPartyInvite}
            languages={languages}
            insidePropertyId={insidePropertyId}
            cameraMode={cameraMode}
            graphicsQuality={graphicsQuality}
            clockMode={clockMode}
            shiftRemainingMs={shiftRemainingMs}
            calendarInfo={calendarInfo}
            showTouchPad={showTouchPad}
            audioMuted={audioMuted}
            activeRide={activeRide}
            rideLookMode={rideLookMode}
            rideStatus={rideStatus}
            captureWorldPhoto={captureWorldPhoto}
            t={t}
            onClose={() => setPhoneOpen(false)}
            apiCall={apiCall}
            onOpenFullModal={(tab) => {
              if (tab === 'gist') {
                setGistOpen(true);
                setUnreadGistCount(0);
                return;
              }
              if (tab === 'admin' && !isOwnerAdmin) return;
              setActiveTab(tab);
            }}
            onOpenFullGist={() => {
              setGistOpen(true);
              setUnreadGistCount(0);
            }}
            onUpsertGist={(gist) => {
              setGists((prev) =>
                prev.some((g) => g.id === gist.id)
                  ? prev.map((g) => (g.id === gist.id ? gist : g))
                  : [gist, ...prev],
              );
            }}
            onToggleDrive={handleToggleDrive}
            onLaunchPrivateJet={handleLaunchPrivateJet}
            onLaunchBoat={handleLaunchBoat}
            onSendPartyInvite={handleSendPartyInvite}
            onJoinPartyInvite={handleJoinPartyInvite}
            onEnterHouse={(propId) => enterHousePhysically(propId)}
            onExitHouse={() => exitCurrentInteriorPhysically()}
            onOpenHouseDesigner={openHouseDesigner}
            onNavigateToWorkplace={navigateToJobWorkplace}
            onBookRide={handleBookRide}
            onChangeRideLookMode={setRideLookMode}
            onCancelRide={() => handleRideComplete(false)}
            onCycleCamera={cycleCameraMode}
            onChangeGraphicsQuality={handleChangeGraphicsQuality}
            onChangeClockMode={handleChangeClockMode}
            onSelectLanguage={handleSelectLanguage}
            onSendChat={(text, channel, toId) => {
              wsRef.current?.send(
                JSON.stringify({ event: 'chat:send', data: { text, channel, toId } }),
              );
            }}
            onWavePlayer={(targetId) => {
              wsRef.current?.send(JSON.stringify({ event: 'player:wave', data: { targetId } }));
              setPhoneOpen(false);
              setActiveTab(null);
              setActiveAction({
                id: `wave-${Date.now()}`,
                pose: 'wave',
                emoji: '👋',
                label: t('mp.wave'),
                durationMs: 1800,
                startedAt: Date.now(),
              });
            }}
            onToggleTouchPad={() => setShowTouchPad((s) => !s)}
            onToggleAudio={() => {
              const m = audioEngine.toggleMute();
              setAudioMuted(m);
            }}
            onOpenCustomize={() => setNeedsCustomize(true)}
            onSaveProfile={handleSaveProfile}
            onLinkGoogleCloud={handleLinkGoogleCloud}
            onCreateBackupNow={handleCreateBackupNow}
            onDeleteProfile={handleDeleteProfile}
            onLogout={handleLogout}
            onToast={showToast}
          />

          {/* Gameplay & Social Modals */}
          <GameModals
            activeTab={activeTab}
            player={mapPlayer || player}
            world={effectiveWorld}
            remotePlayers={remotePlayers}
            insidePropertyId={insidePropertyId}
            shiftRemainingMs={shiftRemainingMs}
            calendarInfo={calendarInfo}
            t={t}
            onClose={() => setActiveTab(null)}
            apiCall={apiCall}
            onToggleDrive={handleToggleDrive}
            onLaunchPrivateJet={handleLaunchPrivateJet}
            onLaunchBoat={handleLaunchBoat}
            onSendPartyInvite={handleSendPartyInvite}
            onEnterHouse={(propId) => enterHousePhysically(propId)}
            onExitHouse={() => exitCurrentInteriorPhysically()}
            onOpenHouseDesigner={openHouseDesigner}
            onNavigateToWorkplace={navigateToJobWorkplace}
            onRequestRide={(destId, tierId) => handleBookRide(destId, tierId || 'taxi_kinshasa')}
            onToast={showToast}
          />

          <SocialAndSettingsModals
            activeTab={activeTab}
            player={player}
            world={effectiveWorld}
            remotePlayers={remotePlayers}
            chatMessages={chatMessages}
            notifications={notifications}
            languages={languages}
            trades={trades}
            onRefreshTrades={refreshTrades}
            showTouchPad={showTouchPad}
            audioMuted={audioMuted}
            graphicsQuality={graphicsQuality}
            clockMode={clockMode}
            onChangeClockMode={handleChangeClockMode}
            t={t}
            onClose={() => {
              if (activeTab === 'admin') clearAdminUrl();
              setActiveTab(null);
            }}
            apiCall={apiCall}
            onSelectLanguage={handleSelectLanguage}
            onSendChat={(text, channel, toId) => {
              wsRef.current?.send(
                JSON.stringify({ event: 'chat:send', data: { text, channel, toId } }),
              );
            }}
            onWavePlayer={(targetId) => {
              wsRef.current?.send(JSON.stringify({ event: 'player:wave', data: { targetId } }));
              setPhoneOpen(false);
              setActiveTab(null);
              setActiveAction({
                id: `wave-${Date.now()}`,
                pose: 'wave',
                emoji: '👋',
                label: t('mp.wave'),
                durationMs: 1800,
                startedAt: Date.now(),
              });
            }}
            onToggleTouchPad={() => setShowTouchPad((s) => !s)}
            onToggleAudio={() => {
              const m = audioEngine.toggleMute();
              setAudioMuted(m);
            }}
            onChangeGraphicsQuality={handleChangeGraphicsQuality}
            onOpenCustomize={() => setNeedsCustomize(true)}
            onSaveProfile={handleSaveProfile}
            onLinkGoogleCloud={handleLinkGoogleCloud}
            onCreateBackupNow={handleCreateBackupNow}
            onDeleteProfile={handleDeleteProfile}
            onLogout={handleLogout}
            onSetAdminToken={(newTok) => setToken(newTok)}
            onOpenAdmin={() => {
              setPhoneOpen(false);
              setGistOpen(false);
              setActiveTab('admin');
            }}
            onToast={showToast}
          />

          {/* Congo River Marina Pier & Island Resort Dock Modal */}
          {marinaModal && (
            <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75">
              <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-cyan-500/60 p-5 shadow-2xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-white">
                      {marinaModal === 'island_dock'
                        ? t('marina.island_dock_title')
                        : t('marina.title')}
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">{t('marina.subtitle')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMarinaModal(null)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                  >
                    ✕
                  </button>
                </div>

                {marinaModal === 'marina_pier' ? (
                  <div className="space-y-3">
                    {player.vehicles.some(
                      (v) => VEHICLES.find((m) => m.id === v.modelId)?.category === 'boat',
                    ) ? (
                      <button
                        type="button"
                        onClick={() => handleLaunchBoat()}
                        className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold"
                      >
                        {t('marina.board_boat')}
                      </button>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
                          {t('marina.no_boat')}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setMarinaModal(null);
                            setActiveTab('vehicles');
                          }}
                          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
                        >
                          🚤 {t('nav.vehicles')}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => handleMarinaAction('relax')}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      {t('marina.island_relax')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarinaAction('drinks')}
                      className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                    >
                      {t('marina.island_party')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchBoat()}
                      className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
                    >
                      ⛵ {t('marina.board_boat')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Martyrs Stadium 5-Kick Penalty Shootout Mini-Game Modal */}
          {penaltyGame.open && (
            <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75">
              <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-emerald-500/60 p-5 shadow-2xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-white">
                      ⚽ {t('stadium.play_penalty')}
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">{t('stadium.subtitle')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPenaltyGame((prev) => ({ ...prev, open: false }))}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                  >
                    ✕
                  </button>
                </div>

                {/* Scoreboard & 5 Kick Dots */}
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono-num font-bold text-emerald-300">
                    ⚽ {penaltyGame.goals} / 5
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        className={`w-3.5 h-3.5 rounded-full border ${
                          idx < penaltyGame.kickIndex
                            ? 'bg-emerald-400 border-emerald-300'
                            : idx === penaltyGame.kickIndex && !penaltyGame.finished
                              ? 'bg-amber-400 border-amber-300'
                              : 'bg-slate-800 border-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono-num font-bold text-rose-300">
                    🧤 {penaltyGame.saves}
                  </span>
                </div>

                {/* Interactive Goalmouth Visual */}
                <div className="p-4 rounded-xl bg-emerald-950/70 border-2 border-white/70 grid grid-cols-3 gap-2 text-center">
                  {(['left', 'center', 'right'] as const).map((lane) => {
                    const keeperHere = penaltyGame.lastKeeperDive === lane;
                    const ballHere = penaltyGame.lastChoice === lane;
                    return (
                      <div
                        key={lane}
                        className="h-16 rounded-lg bg-slate-950/60 border border-white/20 flex flex-col items-center justify-center text-lg"
                      >
                        <span>
                          {keeperHere ? '🧤' : ''}
                          {ballHere ? '⚽' : ''}
                          {!keeperHere && !ballHere ? '🥅' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {penaltyGame.lastOutcome && (
                  <div
                    className={`p-2 rounded-lg text-center text-xs font-bold ${
                      penaltyGame.lastOutcome === 'goal'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {penaltyGame.lastOutcome === 'goal'
                      ? t('stadium.goal')
                      : t('stadium.saved')}
                  </div>
                )}

                {!penaltyGame.finished ? (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={penaltyGame.busy}
                      onClick={() => handleShootPenalty('left')}
                      className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      {t('stadium.aim_left')}
                    </button>
                    <button
                      type="button"
                      disabled={penaltyGame.busy}
                      onClick={() => handleShootPenalty('center')}
                      className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      {t('stadium.aim_center')}
                    </button>
                    <button
                      type="button"
                      disabled={penaltyGame.busy}
                      onClick={() => handleShootPenalty('right')}
                      className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      {t('stadium.aim_right')}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-center text-xs font-bold text-amber-200">
                      {t(penaltyGame.goals >= 3 ? 'stadium.match_won' : 'stadium.match_lost', {
                        goals: penaltyGame.goals,
                        amount: penaltyGame.prizeCDF.toLocaleString('en-US'),
                      })}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={openPenaltyMiniGame}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
                      >
                        {t('stadium.play_again')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPenaltyGame((prev) => ({ ...prev, open: false }))}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
                      >
                        {t('common.close')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
      <CongoGistApp
        isOpen={gistOpen}
        player={player}
        gists={gists}
        profiles={gistProfiles.length > 0 ? gistProfiles : remotePlayers}
        t={t}
        onClose={() => setGistOpen(false)}
        onRequireAuth={() => setGistOpen(false)}
        apiCall={apiCall}
        onUpsertGist={(gist) => {
          setGists((prev) =>
            prev.some((g) => g.id === gist.id)
              ? prev.map((g) => (g.id === gist.id ? gist : g))
              : [gist, ...prev],
          );
        }}
        onRemoveGist={(gistId) => {
          setGists((prev) => prev.filter((g) => g.id !== gistId));
        }}
        onSyncFeed={(nextGists, nextProfiles) => {
          setGists(nextGists);
          if (nextProfiles) setGistProfiles(nextProfiles);
        }}
        onToast={showToast}
        onWavePlayer={
          player
            ? (targetId) => {
                wsRef.current?.send(JSON.stringify({ event: 'player:wave', data: { targetId } }));
                setGistOpen(false);
                setActiveAction({
                  id: `wave-${Date.now()}`,
                  pose: 'wave',
                  emoji: '👋',
                  label: t('mp.wave'),
                  durationMs: 1800,
                  startedAt: Date.now(),
                });
              }
            : undefined
        }
      />
      <OfflineIndicator />
    </div>
  );
}
