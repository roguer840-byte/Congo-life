import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { BUSINESS_TYPES, PROPERTIES, VEHICLES } from '../shared/gameData';
import { GAME_VERSION } from '../shared/gameVersion';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  migratePlayerProfile,
  sanitizeForFirestore,
} from '../shared/saveMigration';
import type { PlayerNotification, PlayerProfile } from '../shared/types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeFirebaseAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogleCloud(): Promise<{ user: User; idToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken();
  return { user: cred.user, idToken };
}

export async function signOutCloud(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore signout error when already signed out
  }
}

export interface CloudSaveSnapshot {
  player: PlayerProfile;
  notifications: PlayerNotification[];
  saveSchemaVersion: number;
  gameVersion: string;
}

export interface CloudBackupSummaryItem {
  backupId: string;
  trigger: string;
  balanceCDF: number;
  gameVersion: string;
  saveSchemaVersion: number;
  createdAtMs: number;
  houseCount: number;
  vehicleCount: number;
}

function timestampToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function estimateNetWorthCDF(p: PlayerProfile): number {
  let total = (p.balanceCDF || 0) + (p.bankSavingsCDF || 0);
  for (const pid of p.housing?.ownedPropertyIds || []) {
    const prop = PROPERTIES.find((x) => x.id === pid);
    if (prop) total += prop.buyPriceCDF;
  }
  for (const v of p.vehicles || []) {
    const veh = VEHICLES.find((x) => x.id === v.modelId);
    if (veh) total += Math.round(veh.priceCDF * 0.8);
  }
  for (const b of p.businesses || []) {
    const def = BUSINESS_TYPES.find((x) => x.id === b.typeId);
    if (def) total += def.purchasePriceCDF * b.level;
  }
  return Math.max(0, Math.round(total));
}

export async function loadCloudSave(uid: string): Promise<CloudSaveSnapshot | null> {
  const savePath = `users/${uid}/saves/current`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'saves', 'current'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const rawPlayer = (data.playerData || {}) as Partial<PlayerProfile>;
    const migrated = migratePlayerProfile(rawPlayer, GAME_VERSION);
    const rawNotifs = Array.isArray(data.notifications)
      ? (data.notifications as PlayerNotification[]).slice(0, 40)
      : [];
    return {
      player: migrated.player,
      notifications: rawNotifs,
      saveSchemaVersion:
        typeof data.saveSchemaVersion === 'number'
          ? data.saveSchemaVersion
          : CURRENT_SAVE_SCHEMA_VERSION,
      gameVersion: typeof data.gameVersion === 'string' ? data.gameVersion : GAME_VERSION,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }
}

let lastAutoBackupAt = 0;

export async function syncCloudSave(
  uid: string,
  player: PlayerProfile,
  notifications: PlayerNotification[],
  reason = 'auto_sync',
  forceBackup = false,
): Promise<{ backupId?: string }> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !user.emailVerified) {
    return {};
  }

  const migratedPlayer = migratePlayerProfile(
    {
      ...player,
      firebaseUid: uid,
      lastCloudSyncAt: Date.now(),
    },
    GAME_VERSION,
  ).player;

  const cleanPlayerData = sanitizeForFirestore(migratedPlayer);
  cleanPlayerData.username = (cleanPlayerData.username || 'Citizen').slice(0, 32);
  const cleanNotifs = sanitizeForFirestore(
    (notifications || []).slice(0, 40).map((n) => ({
      id: String(n.id || `n_${Date.now()}`),
      emoji: String(n.emoji || '🇨🇩'),
      titleKey: String(n.titleKey || ''),
      bodyKey: String(n.bodyKey || ''),
      ...(n.vars ? { vars: n.vars } : {}),
      createdAt: typeof n.createdAt === 'number' ? n.createdAt : Date.now(),
      read: Boolean(n.read),
    })),
  );

  const safeReason = reason.replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 60) || 'auto_sync';
  const safeUsername = (cleanPlayerData.username || 'Citizen').slice(0, 32);
  const safeCharName = (cleanPlayerData.character?.name || safeUsername).slice(0, 32) || safeUsername;
  const safeEmail = (cleanPlayerData.email || user.email || '').slice(0, 120).toLowerCase();

  // 1. UserAccountMeta (/users/{uid})
  const metaPath = `users/${uid}`;
  const metaRef = doc(db, 'users', uid);
  try {
    const metaSnap = await getDoc(metaRef);
    if (!metaSnap.exists()) {
      await setDoc(metaRef, {
        uid,
        playerId: cleanPlayerData.id,
        username: safeUsername,
        email: safeEmail,
        saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        gameVersion: GAME_VERSION,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(metaRef, {
        playerId: cleanPlayerData.id,
        username: safeUsername,
        saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        gameVersion: GAME_VERSION,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, metaPath);
  }

  // 2. PlayerCloudSave (/users/{uid}/saves/current)
  const savePath = `users/${uid}/saves/current`;
  const saveRef = doc(db, 'users', uid, 'saves', 'current');
  try {
    const saveSnap = await getDoc(saveRef);
    const saveFields = {
      playerId: cleanPlayerData.id,
      saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      gameVersion: GAME_VERSION,
      reason: safeReason,
      balanceCDF: Math.max(0, Number(cleanPlayerData.balanceCDF) || 0),
      bankSavingsCDF: Math.max(0, Number(cleanPlayerData.bankSavingsCDF) || 0),
      totalEarnedCDF: Math.max(0, Number(cleanPlayerData.totalEarnedCDF) || 0),
      cityId: cleanPlayerData.cityId || 'kinshasa',
      language: (cleanPlayerData.language || 'en').slice(0, 16),
      playerData: cleanPlayerData,
      notifications: cleanNotifs,
      updatedAt: serverTimestamp(),
    };
    if (!saveSnap.exists()) {
      await setDoc(saveRef, {
        uid,
        ...saveFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(saveRef, saveFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, savePath);
  }

  // 3. PublicPlayerProfile (/publicProfiles/{uid})
  const pubPath = `publicProfiles/${uid}`;
  const pubRef = doc(db, 'publicProfiles', uid);
  try {
    const pubSnap = await getDoc(pubRef);
    const totalShifts = Math.max(
      cleanPlayerData.job?.shiftsCompleted ?? 0,
      Object.values(cleanPlayerData.jobHistory || {}).reduce((s, h) => s + (h?.shifts || 0), 0),
    );
    const pubFields = {
      playerId: cleanPlayerData.id,
      username: safeUsername,
      characterName: safeCharName,
      cityId: cleanPlayerData.cityId || 'kinshasa',
      reputation: Math.max(0, Number(cleanPlayerData.reputation) || 0),
      netWorthCDF: estimateNetWorthCDF(cleanPlayerData),
      shiftsCompleted: Math.max(0, Math.floor(totalShifts)),
      gameVersion: GAME_VERSION,
      updatedAt: serverTimestamp(),
    };
    if (!pubSnap.exists()) {
      await setDoc(pubRef, {
        uid,
        ...pubFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(pubRef, pubFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pubPath);
  }

  // 4. Immutable Milestone Backup (/users/{uid}/backups/{backupId})
  const now = Date.now();
  const shouldCreateBackup = forceBackup || now - lastAutoBackupAt >= 5 * 60_000;
  if (shouldCreateBackup) {
    lastAutoBackupAt = now;
    const backupId = `bk_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const backupPath = `users/${uid}/backups/${backupId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'backups', backupId), {
        uid,
        playerId: cleanPlayerData.id,
        backupId,
        trigger: safeReason,
        saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        gameVersion: GAME_VERSION,
        balanceCDF: Math.max(0, Number(cleanPlayerData.balanceCDF) || 0),
        summary: {
          bankSavingsCDF: Math.max(0, Number(cleanPlayerData.bankSavingsCDF) || 0),
          houseCount: cleanPlayerData.housing?.ownedPropertyIds?.length || 0,
          vehicleCount: cleanPlayerData.vehicles?.length || 0,
          businessCount: cleanPlayerData.businesses?.length || 0,
        },
        playerData: cleanPlayerData,
        createdAt: serverTimestamp(),
      });
      return { backupId };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, backupPath);
    }
  }

  return {};
}

export async function listCloudBackups(uid: string): Promise<CloudBackupSummaryItem[]> {
  const backupsPath = `users/${uid}/backups`;
  try {
    const q = query(
      collection(db, 'users', uid, 'backups'),
      where('uid', '==', uid),
      limit(15),
    );
    const snap = await getDocs(q);
    const items: CloudBackupSummaryItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const summary = (d.summary || {}) as Record<string, unknown>;
      items.push({
        backupId: String(d.backupId || docSnap.id),
        trigger: String(d.trigger || 'auto'),
        balanceCDF: Number(d.balanceCDF || 0),
        gameVersion: String(d.gameVersion || GAME_VERSION),
        saveSchemaVersion: Number(d.saveSchemaVersion || CURRENT_SAVE_SCHEMA_VERSION),
        createdAtMs: timestampToMs(d.createdAt),
        houseCount: Number(summary.houseCount || 0),
        vehicleCount: Number(summary.vehicleCount || 0),
      });
    });
    return items.sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 8);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, backupsPath);
  }
}
