import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BUSINESS_TYPES,
  CITIES,
  JOBS,
  MISSIONS,
  PROPERTIES,
  SHOP_ITEMS,
  STARTER_FURNITURE_IDS,
  STARTER_PROPERTY_ID,
  STARTING_BALANCE_CDF,
  SUPPORTED_LANGUAGES,
  VEHICLES,
  createDefaultHouseDesign,
  getRealTimeOfDay,
} from '../src/shared/gameData';
import { GAME_VERSION } from '../src/shared/gameVersion';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  migratePlayerProfile,
} from '../src/shared/saveMigration';
import type {
  ChatMessage,
  CityId,
  FootballLeagueState,
  GistPost,
  HousePartyInvite,
  LanguageMeta,
  PlayerNotification,
  PlayerProfile,
  PublicPlayerSummary,
  TradeOffer,
  WorldEnvironmentState,
} from '../src/shared/types';
import {
  applyResultToStandings,
  createInitialFootballLeagueState,
  generateMatchdayFixtures,
  getClubById,
  simulateFixtureResult,
} from '../src/shared/footballData';
import type { TranslationDict } from '../src/shared/i18n';

export interface MigrationRecord {
  version: string;
  schemaVersion: number;
  migratedAt: number;
  accountsMigrated: number;
}

export interface StoredAccount {
  player: PlayerProfile;
  passwordHash: string;
  passwordSalt: string;
  recoveryHash?: string | null;
  recoverySalt?: string | null;
  resetCodeHash?: string | null;
  resetCodeSalt?: string | null;
  resetExpiresAt?: number | null;
  resetAttempts?: number;
  resetLockUntil?: number;
  notifications: PlayerNotification[];
}

export interface DatabaseState {
  dbSchemaVersion: number;
  lastGameVersion?: string;
  appliedMigrations: MigrationRecord[];
  accounts: Record<string, StoredAccount>; // keyed by player.id
  usernameIndex: Record<string, string>; // lowercase username -> player.id
  emailIndex: Record<string, string>; // lowercase email -> player.id
  firebaseUidIndex: Record<string, string>; // firebaseUid -> player.id
  chatMessages: ChatMessage[];
  gists: GistPost[];
  world: WorldEnvironmentState;
  customLanguages: LanguageMeta[];
  translationOverrides: Record<string, TranslationDict>;
  adminClaimHash: string | null;
  adminClaimSalt: string | null;
  ownerEmail?: string | null;
  reports: { id: string; reporterId: string; targetId: string; reason: string; createdAt: number }[];
  trades: TradeOffer[];
  partyInvites: HousePartyInvite[];
  footballLeague?: FootballLeagueState;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const DB_FILE = path.join(DATA_DIR, 'congolife-db.json');
const DB_BACKUP_FILE = path.join(DATA_DIR, 'congolife-db.backup.json');
const MAX_ROTATING_BACKUPS = 10;

function createStarterGists(): GistPost[] {
  const now = Date.now();
  return [
    {
      id: 'gist_welcome_kinshasa',
      authorId: 'system_congogist',
      authorName: 'Congo Gist Official',
      authorUsername: 'CongoGist',
      authorVerified: true,
      cityId: 'kinshasa',
      category: 'street',
      vibe: 'Hot Tea ☕',
      text: 'Mbote DRC! Welcome to Congo Gist — drop the hottest street news, rumba debates, hustle updates & city vibes across #Kinshasa, #Lubumbashi, and #Goma. What is the gist in your hood today?',
      hashtags: ['Kinshasa', 'Lubumbashi', 'Goma', 'CongoGist'],
      reactions: { fire: ['system_1'], laugh: [], love: ['system_2'], shock: [] },
      repostedBy: [],
      replies: [
        {
          id: 'rep_welcome_1',
          authorId: 'system_kinbuzz',
          authorName: 'Kinshasa Boulevard Buzz',
          authorUsername: 'KinshasaBuzz',
          cityId: 'kinshasa',
          text: 'Traffic on Boulevard du 30 Juin is moving smooth right now! Yellow taxis & wewa motos outside Gombe.',
          likedBy: [],
          createdAt: now - 1000 * 60 * 18,
        },
      ],
      createdAt: now - 1000 * 60 * 42,
    },
    {
      id: 'gist_rumba_poll',
      authorId: 'system_rumba',
      authorName: 'Rumba & Culture Desk',
      authorUsername: 'RumbaNation',
      authorVerified: true,
      cityId: 'kinshasa',
      category: 'music',
      vibe: 'Rumba 🎵',
      text: 'Friday night Matonge debate: Which era of Congolese music gets the whole avenue dancing fastest? Vote below and drop your top track! #Rumba #Matonge #CongoMusic',
      hashtags: ['Rumba', 'Matonge', 'CongoMusic'],
      poll: {
        question: 'Best Friday night vibe in Kinshasa?',
        options: [
          { id: 'opt_1', text: 'Classic Ndombolo & Koffi / Werrason', voterIds: [] },
          { id: 'opt_2', text: 'Modern Afrobeats & Fally Ipupa', voterIds: [] },
          { id: 'opt_3', text: 'Timeless Franco & TP OK Jazz Rumba', voterIds: [] },
        ],
      },
      reactions: { fire: [], laugh: [], love: [], shock: [] },
      repostedBy: [],
      replies: [],
      createdAt: now - 1000 * 60 * 25,
    },
    {
      id: 'gist_hustle_watch',
      authorId: 'system_lubum',
      authorName: 'Katanga Hustle Report',
      authorUsername: 'KatangaHustle',
      authorVerified: true,
      cityId: 'lubumbashi',
      category: 'hustle',
      vibe: 'Motivation 💪',
      text: 'From 200,000 CDF to owning shops and luxury whips — drop your best tip for growing fast in #Lubumbashi and #Kinshasa! #HustleDRC #CongoLife',
      hashtags: ['Lubumbashi', 'Kinshasa', 'HustleDRC', 'CongoLife'],
      reactions: { fire: [], laugh: [], love: [], shock: [] },
      repostedBy: [],
      replies: [],
      createdAt: now - 1000 * 60 * 12,
    },
  ];
}

function createDefaultState(): DatabaseState {
  return {
    dbSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    lastGameVersion: GAME_VERSION,
    appliedMigrations: [],
    accounts: {},
    usernameIndex: {},
    emailIndex: {},
    firebaseUidIndex: {},
    chatMessages: [
      {
        id: 'msg_welcome',
        channel: 'global',
        fromId: 'system',
        fromName: 'CONGO LIFE 🇨🇩',
        cityId: 'kinshasa',
        text: 'Mbote! Welcome to CONGO LIFE. Start with 200,000 CDF and build your future across the DRC!',
        createdAt: Date.now(),
      },
    ],
    gists: createStarterGists(),
    world: {
      timeOfDay: getRealTimeOfDay('kinshasa'),
      timeMode: 'realtime',
      weather: 'sunny',
      taxRate: 0.05,
      salaryMultiplier: 1.0,
      priceMultiplier: 1.0,
      announcement: '',
      activeEvent: null,
    },
    customLanguages: [],
    translationOverrides: {},
    adminClaimHash: null,
    adminClaimSalt: null,
    ownerEmail: null,
    reports: [],
    trades: [],
    partyInvites: [],
    footballLeague: createInitialFootballLeagueState(),
  };
}

class ServerStore {
  public state: DatabaseState;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    const loaded = this.load();
    this.state = loaded.state;
    this.rebuildIndexes();
    if (loaded.needsSaveAfterMigration) {
      this.saveNow();
    }
    const flushOnExit = () => {
      this.saveNow();
    };
    process.once('SIGINT', () => {
      flushOnExit();
      process.exit(0);
    });
    process.once('SIGTERM', () => {
      flushOnExit();
      process.exit(0);
    });
  }

  private writePreUpdateSnapshot(rawJson: string, prevVersion: string): void {
    try {
      if (!fs.existsSync(BACKUPS_DIR)) {
        fs.mkdirSync(BACKUPS_DIR, { recursive: true });
      }
      const safeVer = prevVersion.replace(/[^a-zA-Z0-9._-]/g, '_') || 'legacy';
      const fileName = `congolife-preupdate-v${safeVer}-${Date.now()}.json`;
      fs.writeFileSync(path.join(BACKUPS_DIR, fileName), rawJson, 'utf-8');
      this.pruneOldBackups();
    } catch (err) {
      console.error('Failed to write pre-update safety backup:', err);
    }
  }

  private pruneOldBackups(): void {
    try {
      if (!fs.existsSync(BACKUPS_DIR)) return;
      const files = fs
        .readdirSync(BACKUPS_DIR)
        .filter((f) => f.endsWith('.json'))
        .map((f) => ({
          name: f,
          mtime: fs.statSync(path.join(BACKUPS_DIR, f)).mtimeMs,
        }))
        .sort((a, b) => b.mtime - a.mtime);
      for (const old of files.slice(MAX_ROTATING_BACKUPS)) {
        fs.unlinkSync(path.join(BACKUPS_DIR, old.name));
      }
    } catch {
      // pruning best-effort
    }
  }

  private tryParseDbFile(filePath: string): { state: DatabaseState; needsSaveAfterMigration: boolean } | null {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    const defaults = createDefaultState();
    const loadedWorld: WorldEnvironmentState = {
      ...defaults.world,
      ...(parsed.world || {}),
      timeMode: parsed.world?.timeMode === 'manual' ? 'manual' : 'realtime',
    };
    if (loadedWorld.timeMode !== 'manual') {
      loadedWorld.timeOfDay = getRealTimeOfDay('kinshasa');
    }

    const prevSchema =
      typeof parsed.dbSchemaVersion === 'number' ? parsed.dbSchemaVersion : 1;
    const prevVersion = parsed.lastGameVersion || 'legacy';
    const accounts = parsed.accounts || {};
    const accountList = Object.values(accounts).filter((a) => Boolean(a?.player));
    const versionChanged =
      prevSchema < CURRENT_SAVE_SCHEMA_VERSION || prevVersion !== GAME_VERSION;

    if (versionChanged && accountList.length > 0) {
      this.writePreUpdateSnapshot(raw, prevVersion);
    }

    let accountsMigrated = 0;
    for (const acc of accountList) {
      const result = migratePlayerProfile(acc.player, GAME_VERSION);
      acc.player = result.player;
      this.ensureHousingDefaults(acc.player);
      if (result.migrated) accountsMigrated += 1;
    }

    const appliedMigrations = Array.isArray(parsed.appliedMigrations)
      ? [...parsed.appliedMigrations]
      : [];
    if (versionChanged || accountsMigrated > 0) {
      appliedMigrations.push({
        version: GAME_VERSION,
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        migratedAt: Date.now(),
        accountsMigrated,
      });
      if (appliedMigrations.length > 30) {
        appliedMigrations.splice(0, appliedMigrations.length - 30);
      }
    }

    return {
      state: {
        ...defaults,
        ...parsed,
        dbSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        lastGameVersion: GAME_VERSION,
        appliedMigrations,
        accounts,
        usernameIndex: parsed.usernameIndex || {},
        emailIndex: parsed.emailIndex || {},
        firebaseUidIndex: parsed.firebaseUidIndex || {},
        gists:
          Array.isArray(parsed.gists) && parsed.gists.length > 0 ? parsed.gists : defaults.gists,
        trades: Array.isArray(parsed.trades) ? parsed.trades : [],
        partyInvites: Array.isArray(parsed.partyInvites) ? parsed.partyInvites : [],
        footballLeague:
          parsed.footballLeague && Array.isArray(parsed.footballLeague.fixtures)
            ? parsed.footballLeague
            : createInitialFootballLeagueState(),
        world: loadedWorld,
      },
      needsSaveAfterMigration: versionChanged || accountsMigrated > 0,
    };
  }

  private load(): { state: DatabaseState; needsSaveAfterMigration: boolean } {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      try {
        const primary = this.tryParseDbFile(DB_FILE);
        if (primary) return primary;
      } catch (err) {
        console.error('Primary DB read failed, attempting backup recovery:', err);
      }
      try {
        const backup = this.tryParseDbFile(DB_BACKUP_FILE);
        if (backup) {
          console.warn('Recovered database state from backup file.');
          return backup;
        }
      } catch (backupErr) {
        console.error('Backup DB read failed:', backupErr);
      }
    } catch (err) {
      console.error('Failed to initialize DB directory:', err);
    }
    return { state: createDefaultState(), needsSaveAfterMigration: false };
  }

  public rebuildIndexes(): void {
    const nextUserIdx: Record<string, string> = {};
    const nextEmailIdx: Record<string, string> = {};
    const nextFirebaseIdx: Record<string, string> = {};
    for (const [id, acc] of Object.entries(this.state.accounts)) {
      if (!acc?.player) continue;
      if (acc.player.username) {
        nextUserIdx[acc.player.username.trim().toLowerCase()] = id;
      }
      if (acc.player.email) {
        acc.player.email = acc.player.email.trim().toLowerCase();
        nextEmailIdx[acc.player.email] = id;
      }
      if (acc.player.firebaseUid) {
        nextFirebaseIdx[acc.player.firebaseUid] = id;
      }
    }
    this.state.usernameIndex = nextUserIdx;
    this.state.emailIndex = nextEmailIdx;
    this.state.firebaseUidIndex = nextFirebaseIdx;
  }

  public findByFirebaseUid(uid: string): StoredAccount | null {
    const cleanUid = uid.trim();
    if (!cleanUid) return null;
    const id = this.state.firebaseUidIndex?.[cleanUid];
    if (id && this.state.accounts[id]) return this.state.accounts[id];
    for (const acc of Object.values(this.state.accounts)) {
      if (acc?.player?.firebaseUid === cleanUid) {
        this.rebuildIndexes();
        return acc;
      }
    }
    return null;
  }

  public linkFirebaseUid(playerId: string, uid: string): { ok: boolean; error?: string } {
    const cleanUid = uid.trim();
    const acc = this.state.accounts[playerId];
    if (!acc || !cleanUid) return { ok: false, error: 'Account not found' };
    const existing = this.findByFirebaseUid(cleanUid);
    if (existing && existing.player.id !== playerId) {
      return { ok: false, error: 'This Google account is already linked to another citizen.' };
    }
    acc.player.firebaseUid = cleanUid;
    acc.player.lastCloudSyncAt = Date.now();
    this.rebuildIndexes();
    this.saveNow();
    return { ok: true };
  }

  public createBackupSnapshot(reason = 'manual'): {
    fileName: string;
    createdAt: number;
    totalAccounts: number;
  } {
    this.saveNow();
    if (!fs.existsSync(BACKUPS_DIR)) {
      fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    }
    const createdAt = Date.now();
    const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28) || 'manual';
    const fileName = `congolife-backup-${safeReason}-${createdAt}.json`;
    fs.writeFileSync(path.join(BACKUPS_DIR, fileName), JSON.stringify(this.state, null, 2), 'utf-8');
    this.pruneOldBackups();
    return {
      fileName,
      createdAt,
      totalAccounts: Object.keys(this.state.accounts).length,
    };
  }

  public getBackupSummary(): {
    dbSchemaVersion: number;
    gameVersion: string;
    backupCount: number;
    latestBackupAt: number | null;
    lastMigrationAt: number | null;
  } {
    let backupCount = 0;
    let latestBackupAt: number | null = null;
    try {
      if (fs.existsSync(BACKUPS_DIR)) {
        const files = fs.readdirSync(BACKUPS_DIR).filter((f) => f.endsWith('.json'));
        backupCount = files.length;
        for (const f of files) {
          const mt = fs.statSync(path.join(BACKUPS_DIR, f)).mtimeMs;
          if (!latestBackupAt || mt > latestBackupAt) latestBackupAt = mt;
        }
      }
    } catch {
      // ignore fs stat failures
    }
    const lastMig =
      this.state.appliedMigrations?.[this.state.appliedMigrations.length - 1]?.migratedAt ?? null;
    return {
      dbSchemaVersion: this.state.dbSchemaVersion || CURRENT_SAVE_SCHEMA_VERSION,
      gameVersion: GAME_VERSION,
      backupCount,
      latestBackupAt,
      lastMigrationAt: lastMig,
    };
  }

  public isEmailRegistered(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    if (this.state.emailIndex[normalized] && this.state.accounts[this.state.emailIndex[normalized]]) {
      return true;
    }
    return Object.values(this.state.accounts).some(
      (acc) => acc?.player?.email?.trim().toLowerCase() === normalized,
    );
  }

  public isUsernameRegistered(username: string): boolean {
    const normalized = username.trim().toLowerCase();
    if (!normalized) return false;
    if (
      this.state.usernameIndex[normalized] &&
      this.state.accounts[this.state.usernameIndex[normalized]]
    ) {
      return true;
    }
    return Object.values(this.state.accounts).some(
      (acc) => acc?.player?.username?.trim().toLowerCase() === normalized,
    );
  }

  public findAccountByIdentifier(identifier: string): StoredAccount | null {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized) return null;
    const byEmail = this.state.emailIndex[normalized];
    if (byEmail && this.state.accounts[byEmail]) return this.state.accounts[byEmail];
    const byUser = this.state.usernameIndex[normalized];
    if (byUser && this.state.accounts[byUser]) return this.state.accounts[byUser];
    for (const acc of Object.values(this.state.accounts)) {
      if (!acc?.player) continue;
      if (
        acc.player.email.trim().toLowerCase() === normalized ||
        acc.player.username.trim().toLowerCase() === normalized
      ) {
        this.rebuildIndexes();
        return acc;
      }
    }
    return null;
  }

  public ensureHousingDefaults(p: PlayerProfile): void {
    if (!p.housing) {
      p.housing = {
        rentedPropertyId: null,
        ownedPropertyIds: [STARTER_PROPERTY_ID],
        activePropertyId: STARTER_PROPERTY_ID,
        furnitureIds: [...STARTER_FURNITURE_IDS],
        ownedFurnitureCounts: Object.fromEntries(STARTER_FURNITURE_IDS.map((fid) => [fid, 1])),
        materialsInventory: {},
        customDesigns: {},
        savedDesignSlots: {},
        houseUpgrades: {},
        interiorTheme: 'warm_terracotta',
        electricityBillDue: 0,
        waterBillDue: 0,
        rentDueAt: 0,
      };
      p.housing.customDesigns![STARTER_PROPERTY_ID] = createDefaultHouseDesign(STARTER_PROPERTY_ID, p.housing);
      return;
    }
    if (!p.housing.ownedPropertyIds) p.housing.ownedPropertyIds = [];
    if (!p.housing.furnitureIds) p.housing.furnitureIds = [];
    if (!p.housing.ownedFurnitureCounts) p.housing.ownedFurnitureCounts = {};
    if (!p.housing.activePropertyId && p.housing.ownedPropertyIds.length === 0 && !p.housing.rentedPropertyId) {
      p.housing.ownedPropertyIds.push(STARTER_PROPERTY_ID);
      p.housing.activePropertyId = STARTER_PROPERTY_ID;
      if (p.housing.furnitureIds.length === 0) {
        p.housing.furnitureIds = [...STARTER_FURNITURE_IDS];
      }
    } else if (!p.housing.activePropertyId) {
      p.housing.activePropertyId = p.housing.ownedPropertyIds[0] || p.housing.rentedPropertyId || STARTER_PROPERTY_ID;
    }
    for (const fid of p.housing.furnitureIds) {
      if (!p.housing.ownedFurnitureCounts[fid]) {
        p.housing.ownedFurnitureCounts[fid] = 1;
      }
    }
    if (!p.housing.materialsInventory) p.housing.materialsInventory = {};
    if (!p.housing.customDesigns) p.housing.customDesigns = {};
    if (!p.housing.savedDesignSlots) p.housing.savedDesignSlots = {};
    if (!p.housing.rentedOutProperties) p.housing.rentedOutProperties = {};
    if (!p.housing.houseUpgrades) p.housing.houseUpgrades = {};
    if (!p.charterStats) {
      p.charterStats = { completedFlights: 0, totalCharterEarnedCDF: 0, lastCharterAt: 0 };
    }
    if (!p.sportsStats) {
      p.sportsStats = { goalsScored: 0, matchesWon: 0, gymWorkouts: 0, totalPrizeCDF: 0, staminaBonus: 0, lastWorkoutAt: 0 };
    }
    if (!Array.isArray(p.footballPredictions)) {
      p.footballPredictions = [];
    }
    if (!p.footballStats) {
      p.footballStats = {
        totalPredictions: 0,
        wins: 0,
        losses: 0,
        totalStakedCDF: 0,
        totalWonCDF: 0,
        currentStreak: 0,
      };
    }
    if (p.housing.activePropertyId && !p.housing.customDesigns[p.housing.activePropertyId]) {
      p.housing.customDesigns[p.housing.activePropertyId] = createDefaultHouseDesign(
        p.housing.activePropertyId,
        p.housing,
      );
    }
    if (!Array.isArray(p.salaryHistory)) p.salaryHistory = [];
  }

  public ensureFootballLeague(now = Date.now()): FootballLeagueState {
    if (
      !this.state.footballLeague ||
      !Array.isArray(this.state.footballLeague.fixtures) ||
      !this.state.footballLeague.standings
    ) {
      this.state.footballLeague = createInitialFootballLeagueState(now);
      this.scheduleSave();
    }
    return this.state.footballLeague;
  }

  public resolveFootballFixtures(
    forceAllScheduled = false,
    now = Date.now(),
  ): { settledCount: number; updatedPlayerIds: string[] } {
    const league = this.ensureFootballLeague(now);
    let settledCount = 0;
    const updatedPlayerSet = new Set<string>();

    for (const fix of league.fixtures) {
      if (fix.status !== 'scheduled') continue;
      if (!forceAllScheduled && now < fix.kickoffAt) continue;

      const result = simulateFixtureResult(fix, now);
      fix.status = 'finished';
      fix.result = result;
      applyResultToStandings(
        league.standings,
        fix.homeClubId,
        fix.awayClubId,
        result.homeGoals,
        result.awayGoals,
      );
      settledCount += 1;

      const homeClub = getClubById(fix.homeClubId);
      const awayClub = getClubById(fix.awayClubId);
      const matchStr = `${homeClub.shortName} vs ${awayClub.shortName}`;
      const scoreStr = `${result.homeGoals} - ${result.awayGoals}`;

      for (const acc of Object.values(this.state.accounts)) {
        const p = acc.player;
        if (!Array.isArray(p.footballPredictions) || p.footballPredictions.length === 0) continue;
        this.ensureHousingDefaults(p);

        let playerTouched = false;
        for (const pred of p.footballPredictions) {
          if (pred.fixtureId !== fix.id || pred.status !== 'pending') continue;
          const won =
            pred.pick === 'over25' ? result.totalGoals >= 3 : pred.pick === result.winner;
          pred.homeGoals = result.homeGoals;
          pred.awayGoals = result.awayGoals;
          pred.settledAt = now;

          if (won) {
            pred.status = 'won';
            pred.payoutCDF = pred.potentialPayoutCDF;
            p.balanceCDF += pred.payoutCDF;
            p.totalEarnedCDF += pred.payoutCDF;
            p.reputation += 2;
            p.footballStats!.wins += 1;
            p.footballStats!.totalWonCDF += pred.payoutCDF;
            p.footballStats!.currentStreak += 1;

            acc.notifications.unshift({
              id: `notif_fb_${now}_${Math.random().toString(36).slice(2, 6)}`,
              emoji: '⚽',
              titleKey: 'notif.football_win_title',
              bodyKey: 'notif.football_win_body',
              vars: {
                match: matchStr,
                score: scoreStr,
                amount: pred.payoutCDF.toLocaleString('en-US'),
              },
              createdAt: now,
              read: false,
            });
          } else {
            pred.status = 'lost';
            pred.payoutCDF = 0;
            p.footballStats!.losses += 1;
            p.footballStats!.currentStreak = 0;

            acc.notifications.unshift({
              id: `notif_fb_${now}_${Math.random().toString(36).slice(2, 6)}`,
              emoji: '⚽',
              titleKey: 'notif.football_loss_title',
              bodyKey: 'notif.football_loss_body',
              vars: {
                match: matchStr,
                score: scoreStr,
              },
              createdAt: now,
              read: false,
            });
          }

          if (acc.notifications.length > 40) {
            acc.notifications = acc.notifications.slice(0, 40);
          }
          playerTouched = true;
        }

        if (playerTouched) {
          updatedPlayerSet.add(p.id);
        }
      }
    }

    const hasScheduled = league.fixtures.some((f) => f.status === 'scheduled');
    if (!hasScheduled) {
      league.matchday += 1;
      const finished = league.fixtures.filter((f) => f.status === 'finished').slice(-12);
      const nextFixtures = generateMatchdayFixtures(league.matchday, now);
      league.fixtures = [...finished, ...nextFixtures];
      league.lastSimulatedAt = now;
      settledCount = Math.max(settledCount, 1);
    }

    if (settledCount > 0) {
      league.lastSimulatedAt = now;
      this.saveNow();
    }

    return { settledCount, updatedPlayerIds: Array.from(updatedPlayerSet) };
  }

  public saveNow(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
      }
      const payload = JSON.stringify(this.state, null, 2);
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, payload, 'utf-8');
      if (fs.existsSync(DB_FILE)) {
        try {
          fs.copyFileSync(DB_FILE, DB_BACKUP_FILE);
        } catch {
          // backup copy best-effort
        }
      }
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Failed to persist DB:', err);
    }
  }

  public scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 300);
  }

  public hashPassword(password: string, salt?: string): { hash: string; salt: string } {
    const usedSalt = salt || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
    return { hash: derived, salt: usedSalt };
  }

  public verifyPassword(password: string, expectedHash: string, salt: string): boolean {
    const { hash } = this.hashPassword(password, salt);
    const a = Buffer.from(hash, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  public createPlayer(
    username: string,
    email: string,
    password: string,
    language = 'en',
    firebaseUid?: string,
  ): StoredAccount {
    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    const id = `plr_${crypto.randomUUID().slice(0, 12)}`;
    const { hash, salt } = this.hashPassword(password);
    const now = Date.now();
    const validLanguage = this.getAllLanguages().some((l) => l.code === language) ? language : 'en';
    const player: PlayerProfile = {
      id,
      username: cleanUsername,
      email: cleanEmail,
      role: 'player',
      balanceCDF: STARTING_BALANCE_CDF, // EXACTLY 200,000 CDF
      bankSavingsCDF: 0,
      energy: 100,
      hunger: 90,
      reputation: 10,
      totalEarnedCDF: 0,
      cityId: 'kinshasa',
      position: { x: 0, y: 0, z: 18, yaw: Math.PI },
      language: validLanguage,
      character: {
        name: cleanUsername,
        gender: 'masculine',
        skinTone: '#7c4b32',
        hairStyle: 'short_fade',
        hairColor: '#18181b',
        faceStyle: 'classic',
        outfit: 'basic_tee',
        shoes: 'basic_sandals',
        accessory: 'none',
      },
      job: null,
      lastShiftDate: '',
      jobHistory: {},
      salaryHistory: [],
      businesses: [],
      housing: {
        rentedPropertyId: null,
        ownedPropertyIds: [STARTER_PROPERTY_ID],
        activePropertyId: STARTER_PROPERTY_ID,
        furnitureIds: [...STARTER_FURNITURE_IDS],
        ownedFurnitureCounts: Object.fromEntries(STARTER_FURNITURE_IDS.map((fid) => [fid, 1])),
        materialsInventory: {},
        customDesigns: {
          [STARTER_PROPERTY_ID]: createDefaultHouseDesign(STARTER_PROPERTY_ID, {
            interiorTheme: 'warm_terracotta',
            furnitureIds: [...STARTER_FURNITURE_IDS],
          }),
        },
        savedDesignSlots: {},
        houseUpgrades: {},
        interiorTheme: 'warm_terracotta',
        electricityBillDue: 0,
        waterBillDue: 0,
        rentDueAt: 0,
      },
      vehicles: [],
      activeVehicleId: null,
      inventory: [],
      friends: [],
      friendRequestsIn: [],
      friendRequestsOut: [],
      followingIds: [],
      savedGistIds: [],
      gistBio: '',
      completedMissionIds: [],
      visitedCities: ['kinshasa'],
      createdAt: now,
      lastActiveAt: now,
      ...(firebaseUid ? { firebaseUid } : {}),
      saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      lastMigratedVersion: GAME_VERSION,
    };

    const account: StoredAccount = {
      player,
      passwordHash: hash,
      passwordSalt: salt,
      notifications: [
        {
          id: `notif_${now}`,
          emoji: '🇨🇩',
          titleKey: 'notif.welcome_title',
          bodyKey: 'notif.welcome_body',
          createdAt: now,
          read: false,
        },
      ],
    };

    this.state.accounts[id] = account;
    this.state.usernameIndex[cleanUsername.toLowerCase()] = id;
    this.state.emailIndex[cleanEmail] = id;
    if (firebaseUid) {
      this.state.firebaseUidIndex[firebaseUid] = id;
    }
    this.saveNow();
    return account;
  }

  public restoreCloudAccount(
    cloudPlayerRaw: Partial<PlayerProfile>,
    email: string,
    firebaseUid: string,
    notificationsRaw?: PlayerNotification[],
  ): StoredAccount {
    const cleanEmail = email.trim().toLowerCase();
    const migrated = migratePlayerProfile(
      {
        ...cloudPlayerRaw,
        email: cleanEmail,
        firebaseUid,
      },
      GAME_VERSION,
    ).player;

    // Preserve unique ID if unused, otherwise mint a fresh ID
    let targetId =
      typeof migrated.id === 'string' && /^plr_[a-zA-Z0-9_-]{3,48}$/.test(migrated.id)
        ? migrated.id
        : `plr_${crypto.randomUUID().slice(0, 12)}`;
    if (this.state.accounts[targetId]) {
      targetId = `plr_${crypto.randomUUID().slice(0, 12)}`;
    }
    migrated.id = targetId;
    migrated.email = cleanEmail;
    migrated.firebaseUid = firebaseUid;
    migrated.role = 'player';
    delete migrated.banned;

    // Ensure unique username if another player claimed that username locally
    const baseName = (migrated.username || cleanEmail.split('@')[0] || 'Citizen').trim().slice(0, 24);
    let candidate = baseName.length >= 3 ? baseName : `Citizen_${crypto.randomBytes(2).toString('hex')}`;
    if (this.isUsernameRegistered(candidate)) {
      candidate = `${candidate.slice(0, 18)}_${crypto.randomBytes(2).toString('hex')}`;
    }
    migrated.username = candidate;
    this.ensureHousingDefaults(migrated);

    const internalSecret = crypto.randomBytes(32).toString('hex');
    const { hash, salt } = this.hashPassword(internalSecret);
    const now = Date.now();
    const notifications = Array.isArray(notificationsRaw)
      ? notificationsRaw.slice(0, 40)
      : [
          {
            id: `notif_${now}`,
            emoji: '☁️',
            titleKey: 'notif.welcome_title',
            bodyKey: 'notif.welcome_body',
            createdAt: now,
            read: false,
          },
        ];

    const account: StoredAccount = {
      player: migrated,
      passwordHash: hash,
      passwordSalt: salt,
      notifications,
    };

    this.state.accounts[targetId] = account;
    this.rebuildIndexes();
    this.saveNow();
    return account;
  }

  public deletePlayer(playerId: string): boolean {
    const acc = this.state.accounts[playerId];
    if (!acc) return false;

    delete this.state.usernameIndex[acc.player.username.toLowerCase()];
    delete this.state.emailIndex[acc.player.email.toLowerCase()];
    if (acc.player.firebaseUid) {
      delete this.state.firebaseUidIndex[acc.player.firebaseUid];
    }
    delete this.state.accounts[playerId];

    for (const other of Object.values(this.state.accounts)) {
      other.player.friends = other.player.friends.filter((id) => id !== playerId);
      other.player.friendRequestsIn = other.player.friendRequestsIn.filter((id) => id !== playerId);
      other.player.friendRequestsOut = other.player.friendRequestsOut.filter((id) => id !== playerId);
      if (other.player.followingIds) {
        other.player.followingIds = other.player.followingIds.filter((id) => id !== playerId);
      }
      for (const biz of other.player.businesses) {
        if (biz.partners.some((pt) => pt.playerId === playerId)) {
          biz.partners = biz.partners.filter((pt) => pt.playerId !== playerId);
        }
      }
    }

    this.state.gists = this.state.gists
      .filter((g) => g.authorId !== playerId)
      .map((g) => ({
        ...g,
        repostedBy: g.repostedBy.filter((id) => id !== playerId),
        reactions: {
          fire: g.reactions.fire.filter((id) => id !== playerId),
          laugh: g.reactions.laugh.filter((id) => id !== playerId),
          love: g.reactions.love.filter((id) => id !== playerId),
          shock: g.reactions.shock.filter((id) => id !== playerId),
        },
        replies: g.replies
          .filter((r) => r.authorId !== playerId)
          .map((r) => ({ ...r, likedBy: r.likedBy.filter((id) => id !== playerId) })),
        poll: g.poll
          ? {
              ...g.poll,
              options: g.poll.options.map((o) => ({
                ...o,
                voterIds: o.voterIds.filter((id) => id !== playerId),
              })),
            }
          : undefined,
      }));

    this.state.chatMessages = this.state.chatMessages.filter(
      (m) => !(m.channel === 'private' && (m.fromId === playerId || m.toId === playerId)),
    );
    this.state.reports = this.state.reports.filter(
      (r) => r.reporterId !== playerId && r.targetId !== playerId,
    );
    this.state.trades = (this.state.trades || []).filter(
      (t) => t.fromId !== playerId && t.toId !== playerId,
    );
    this.state.partyInvites = (this.state.partyInvites || []).filter(
      (inv) => inv.hostId !== playerId,
    );

    this.saveNow();
    return true;
  }

  public computeNetWorth(p: PlayerProfile): number {
    let total = p.balanceCDF + p.bankSavingsCDF;
    for (const pid of p.housing.ownedPropertyIds) {
      const prop = PROPERTIES.find((x) => x.id === pid);
      if (prop) total += prop.buyPriceCDF;
    }
    for (const v of p.vehicles) {
      const veh = VEHICLES.find((x) => x.id === v.modelId);
      if (veh) total += Math.round(veh.priceCDF * 0.8);
    }
    for (const b of p.businesses) {
      const def = BUSINESS_TYPES.find((x) => x.id === b.typeId);
      if (def) total += def.purchasePriceCDF * b.level;
    }
    return Math.round(total);
  }

  public toPublicSummary(p: PlayerProfile, onlineSet: Set<string>): PublicPlayerSummary {
    const activeVeh = p.vehicles.find((v) => v.id === p.activeVehicleId);
    const historyShifts = Object.values(p.jobHistory || {}).reduce(
      (sum, h) => sum + (h?.shifts || 0),
      0,
    );
    const shiftsCompleted = Math.max(historyShifts, p.job?.shiftsCompleted ?? 0);
    const propertyCount = p.housing.ownedPropertyIds.length + (p.housing.rentedPropertyId ? 1 : 0);
    const followersCount = Object.values(this.state.accounts).filter((acc) =>
      acc.player.followingIds?.includes(p.id),
    ).length;
    return {
      id: p.id,
      username: p.username,
      characterName: p.character.name,
      cityId: p.cityId,
      online: onlineSet.has(p.id),
      reputation: p.reputation,
      netWorthCDF: this.computeNetWorth(p),
      totalEarnedCDF: p.totalEarnedCDF || 0,
      shiftsCompleted,
      jobId: p.job?.jobId ?? null,
      businessCount: p.businesses.length,
      vehicleCount: p.vehicles.length,
      propertyCount,
      followersCount,
      gistBio: p.gistBio || '',
      character: p.character,
      activeVehicleModelId: activeVeh?.modelId ?? null,
      position: p.position,
    };
  }

  public getAllLanguages(): LanguageMeta[] {
    return [...SUPPORTED_LANGUAGES, ...this.state.customLanguages];
  }

  public pushNotification(
    playerId: string,
    emoji: string,
    titleKey: string,
    bodyKey: string,
    vars?: Record<string, string | number>,
  ): PlayerNotification | null {
    const acc = this.state.accounts[playerId];
    if (!acc) return null;
    const notif: PlayerNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      emoji,
      titleKey,
      bodyKey,
      vars,
      createdAt: Date.now(),
      read: false,
    };
    acc.notifications.unshift(notif);
    if (acc.notifications.length > 40) acc.notifications.length = 40;
    this.scheduleSave();
    return notif;
  }

  public checkMissionEligibility(p: PlayerProfile, missionId: string): boolean {
    if (p.completedMissionIds.includes(missionId)) return false;
    switch (missionId) {
      case 'mission_first_shift':
        return Object.values(p.jobHistory).some((h) => h.shifts >= 1) || (p.job?.shiftsCompleted ?? 0) >= 1;
      case 'mission_local_meal':
        return p.totalEarnedCDF > 0 || p.hunger >= 95 || p.inventory.some((i) => i.itemId.startsWith('food_'));
      case 'mission_rent_room':
        return Boolean(p.housing.rentedPropertyId) || p.housing.ownedPropertyIds.length > 0;
      case 'mission_buy_vehicle':
        return p.vehicles.length > 0;
      case 'mission_open_biz':
        return p.businesses.length > 0;
      case 'mission_explore_drc':
        return p.visitedCities.length >= 3;
      default:
        return false;
    }
  }

  public getCatalogSummary() {
    return {
      cities: CITIES,
      jobs: JOBS,
      businesses: BUSINESS_TYPES,
      properties: PROPERTIES,
      vehicles: VEHICLES,
      shopItems: SHOP_ITEMS,
      missions: MISSIONS,
    };
  }

  public completeActiveShiftIfReady(
    acc: StoredAccount,
    now = Date.now(),
  ): { completed: true; earnedCDF: number; taxCDF: number; jobId: string } | null {
    const p = acc.player;
    const shift = p.job?.activeShift;
    if (!p.job || !shift || now < shift.endsAt) return null;

    p.balanceCDF += shift.netPayCDF;
    p.totalEarnedCDF += shift.netPayCDF;
    p.reputation += 3;

    p.job.xp += 35;
    p.job.shiftsCompleted += 1;
    p.job.lastWorkedAt = now;
    if (p.job.xp >= 100 && p.job.level < 4) {
      p.job.xp -= 100;
      p.job.level += 1;
    }
    p.jobHistory[p.job.jobId] = {
      xp: p.job.xp,
      level: p.job.level,
      shifts: p.job.shiftsCompleted,
    };
    if (!Array.isArray(p.salaryHistory)) p.salaryHistory = [];
    p.salaryHistory.unshift({
      id: `sal_${now}_${Math.random().toString(36).slice(2, 6)}`,
      jobId: shift.jobId,
      grossPayCDF: shift.grossPayCDF,
      taxCDF: shift.taxCDF,
      netPayCDF: shift.netPayCDF,
      tasksCompleted: shift.tasksCompleted ?? shift.totalTasks ?? 3,
      paidAt: now,
    });
    if (p.salaryHistory.length > 30) p.salaryHistory.length = 30;
    p.job.activeShift = null;

    const jobDef = JOBS.find((j) => j.id === shift.jobId);
    acc.notifications.unshift({
      id: `notif_shift_${now}_${Math.random().toString(36).slice(2, 6)}`,
      emoji: jobDef?.emoji || '💼',
      titleKey: 'notif.shift_complete_title',
      bodyKey: 'notif.shift_complete_body',
      vars: { amount: shift.netPayCDF.toLocaleString('en-US') },
      createdAt: now,
      read: false,
    });
    if (acc.notifications.length > 40) {
      acc.notifications = acc.notifications.slice(0, 40);
    }

    return {
      completed: true,
      earnedCDF: shift.netPayCDF,
      taxCDF: shift.taxCDF,
      jobId: shift.jobId,
    };
  }

  public tickWorldAndBusinesses(): { worldChanged: boolean; updatedOwnerIds: string[] } {
    if (this.state.world.timeMode !== 'manual') {
      this.state.world.timeOfDay = getRealTimeOfDay('kinshasa');
    }
    if (Math.random() < 0.015) {
      const weathers: WorldEnvironmentState['weather'][] = ['sunny', 'sunny', 'cloudy', 'rain'];
      this.state.world.weather = weathers[Math.floor(Math.random() * weathers.length)];
    }

    const now = Date.now();
    this.state.world.activeEvent = null;
    // Prune expired party invites
    if (Array.isArray(this.state.partyInvites) && this.state.partyInvites.length > 0) {
      this.state.partyInvites = this.state.partyInvites.filter((inv) => inv.expiresAt > now).slice(-40);
    }

    const updatedOwnerIds: string[] = [];
    for (const acc of Object.values(this.state.accounts)) {
      const p = acc.player;
      let changed = false;

      if (this.completeActiveShiftIfReady(acc, now)) {
        changed = true;
      }

      for (const biz of p.businesses) {
        if (now - biz.lastCollectedAt >= 30_000) {
          const def = BUSINESS_TYPES.find((b) => b.id === biz.typeId);
          if (!def) continue;
          const stockFactor = biz.stock > 10 ? 0.5 + biz.stock / 200 : 0.2;
          const staffBonus = 1 + biz.employees * 0.14;
          const branchBonus = 1 + biz.branches.length * 0.55;
          const levelMult = 1 + (biz.level - 1) * 0.45;
          const gross = Math.round(def.baseIncomePerCycleCDF * levelMult * staffBonus * branchBonus * stockFactor * 0.25);
          const expenses = Math.round((def.baseExpensePerCycleCDF + biz.employees * def.employeeWageCDF) * 0.25);
          const net = Math.max(0, gross - expenses);
          biz.pendingProfit += net;
          biz.totalRevenue += gross;
          biz.totalExpenses += expenses;
          biz.stock = Math.max(0, biz.stock - 3);
          biz.customerSatisfaction = Math.max(25, Math.min(100, biz.stock > 20 ? biz.customerSatisfaction + 1 : biz.customerSatisfaction - 4));
          biz.lastCollectedAt = now;
          changed = true;
        }
      }
      // Subtle hunger drain while active
      if (now - p.lastActiveAt < 120_000 && p.hunger > 15) {
        p.hunger = Math.max(15, p.hunger - 0.15);
      }
      if (changed) updatedOwnerIds.push(p.id);
    }

    const fbResolved = this.resolveFootballFixtures(false, now);
    for (const pid of fbResolved.updatedPlayerIds) {
      if (!updatedOwnerIds.includes(pid)) updatedOwnerIds.push(pid);
    }

    if (updatedOwnerIds.length > 0) {
      this.scheduleSave();
    }
    return { worldChanged: true, updatedOwnerIds };
  }
}

export const store = new ServerStore();
export function isValidCity(id: string): id is CityId {
  return CITIES.some((c) => c.id === id);
}
