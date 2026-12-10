import { useEffect, useState } from 'react';
import { SHOP_ITEMS, VEHICLES, formatCDF } from '../shared/gameData';
import type {
  ChatMessage,
  GraphicsQuality,
  LanguageMeta,
  OwnedBusiness,
  PlayerNotification,
  PlayerProfile,
  PublicPlayerSummary,
  TradeOffer,
  WorldEnvironmentState,
} from '../shared/types';
import type { ModalTab } from './GameModals';
import CongoRadioPanel from './CongoRadioPanel';
import RankingBoard from './RankingBoard';
import { PWAInstallButton } from './PWAInstallButton';
import { GAME_VERSION } from '../shared/gameVersion';
import { CURRENT_SAVE_SCHEMA_VERSION } from '../shared/saveMigration';
import {
  auth as firebaseAuth,
  listCloudBackups,
  type CloudBackupSummaryItem,
} from '../services/firebasePersistence';

interface SocialAndSettingsModalsProps {
  activeTab: ModalTab;
  player: PlayerProfile;
  world: WorldEnvironmentState;
  remotePlayers: PublicPlayerSummary[];
  chatMessages: ChatMessage[];
  notifications: PlayerNotification[];
  languages: LanguageMeta[];
  showTouchPad: boolean;
  audioMuted: boolean;
  graphicsQuality: GraphicsQuality;
  clockMode: 'local' | 'kinshasa';
  onChangeClockMode: (mode: 'local' | 'kinshasa') => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onClose: () => void;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onSelectLanguage: (code: string) => void;
  onSendChat: (text: string, channel: 'global' | 'private', toId?: string) => void;
  onWavePlayer: (targetId: string) => void;
  onToggleTouchPad: () => void;
  onToggleAudio: () => void;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  onOpenCustomize: () => void;
  onSaveProfile: () => Promise<void>;
  onLinkGoogleCloud?: () => Promise<string | null>;
  onCreateBackupNow?: () => Promise<boolean>;
  onDeleteProfile: (password: string) => Promise<string | null>;
  onLogout: () => void;
  onSetAdminToken: (token: string) => void;
  onOpenAdmin?: () => void;
  trades?: TradeOffer[];
  onRefreshTrades?: () => Promise<void>;
  onToast: (msg: string) => void;
}

export default function SocialAndSettingsModals({
  activeTab,
  player,
  world,
  remotePlayers,
  chatMessages,
  notifications,
  languages,
  showTouchPad,
  audioMuted,
  graphicsQuality,
  clockMode,
  onChangeClockMode,
  t,
  onClose,
  apiCall,
  onSelectLanguage,
  onSendChat,
  onWavePlayer,
  onToggleTouchPad,
  onToggleAudio,
  onChangeGraphicsQuality,
  onOpenCustomize,
  onSaveProfile,
  onLinkGoogleCloud,
  onCreateBackupNow,
  onDeleteProfile,
  onLogout,
  onSetAdminToken,
  onOpenAdmin,
  trades = [],
  onRefreshTrades,
  onToast,
}: SocialAndSettingsModalsProps) {
  const [mpSub, setMpSub] = useState<'online' | 'rankings' | 'friends' | 'coops' | 'trade'>('online');
  const [transferTargetId, setTransferTargetId] = useState<string>('');
  const [transferAmount, setTransferAmount] = useState<string>('5000');
  const [inlineTransferId, setInlineTransferId] = useState<string | null>(null);
  const [inlineTransferAmount, setInlineTransferAmount] = useState<string>('5000');
  const [sendingTransfer, setSendingTransfer] = useState(false);
  const [tradeTargetId, setTradeTargetId] = useState<string>('');
  const [tradeOfferCdf, setTradeOfferCdf] = useState<string>('10000');
  const [tradeRequestCdf, setTradeRequestCdf] = useState<string>('0');
  const [tradeItemId, setTradeItemId] = useState<string>('');
  const [tradeVehicleId, setTradeVehicleId] = useState<string>('');
  const [coops, setCoops] = useState<{ ownerId: string; ownerName: string; business: OwnedBusiness }[]>([]);
  const [rankedEntries, setRankedEntries] = useState<PublicPlayerSummary[]>(remotePlayers);
  const [chatChannel, setChatChannel] = useState<'global' | 'private'>('global');
  const [dmTargetId, setDmTargetId] = useState<string>('');
  const [chatInput, setChatInput] = useState('');
  const [langSearch, setLangSearch] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [linkingCloud, setLinkingCloud] = useState(false);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupSummaryItem[]>([]);
  const [serverBackupCount, setServerBackupCount] = useState<number | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [recPassword, setRecPassword] = useState('');
  const [generatedRecKey, setGeneratedRecKey] = useState<string | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [savingRec, setSavingRec] = useState(false);
  const [issuedResetInfo, setIssuedResetInfo] = useState<{
    username: string;
    email: string;
    code: string;
  } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingProfile, setDeletingProfile] = useState(false);

  // Admin states
  const [adminStatus, setAdminStatus] = useState<{
    unlocked: boolean;
    needsClaim: boolean;
    envPasscodeLocked?: boolean;
    ownerEmail?: string;
  } | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminData, setAdminData] = useState<any>(null);
  const [adminSub, setAdminSub] = useState<
    'players' | 'economy' | 'translations' | 'analytics' | 'security'
  >('players');
  const [credForm, setCredForm] = useState({
    newEmail: '',
    newPassword: '',
    confirmPassword: '',
    newPasscode: '',
    currentPassword: '',
  });
  const [savingCreds, setSavingCreds] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);
  const [worldForm, setWorldForm] = useState({
    taxRatePct: Math.round(world.taxRate * 100),
    salaryMultiplier: world.salaryMultiplier,
    priceMultiplier: world.priceMultiplier,
    weather: world.weather,
    timeOfDay: Math.round(world.timeOfDay),
    announcement: world.announcement,
  });
  const [trForm, setTrForm] = useState({
    langCode: 'en',
    nativeName: '',
    key: 'menu.welcome',
    value: '',
    rtl: false,
  });

  useEffect(() => {
    setRankedEntries((prev) => (remotePlayers.length > 0 ? remotePlayers : prev));
  }, [remotePlayers]);

  useEffect(() => {
    if (activeTab === 'multiplayer') {
      apiCall('/api/multiplayer/directory', undefined, 'GET').then((res) => {
        if (res?.ok) {
          if (res.data?.coops) setCoops(res.data.coops);
          if (res.data?.players) setRankedEntries(res.data.players);
        }
      });
      onRefreshTrades?.();
    }
    if (activeTab === 'rankings' || (activeTab === 'multiplayer' && mpSub === 'rankings')) {
      apiCall('/api/rankings', undefined, 'GET').then((res) => {
        if (res?.ok && Array.isArray(res.data?.rankings)) {
          setRankedEntries(res.data.rankings);
        }
      });
    }
    if (activeTab === 'settings') {
      apiCall('/api/profile/backups', undefined, 'GET').then((res) => {
        const count = res?.data?.backupCount ?? res?.data?.totalBackups;
        if (res?.ok && typeof count === 'number') {
          setServerBackupCount(count);
        }
      });
      const uid = firebaseAuth.currentUser?.emailVerified ? firebaseAuth.currentUser.uid : null;
      if (uid) {
        listCloudBackups(uid)
          .then((list) => setCloudBackups(list))
          .catch(() => {});
      }
    }
    if (activeTab === 'notifications') {
      apiCall('/api/notifications/read', {});
    }
    if (activeTab === 'admin' && player.role === 'admin') {
      apiCall('/api/admin/status', undefined, 'GET').then((res) => {
        if (res?.ok) {
          setAdminStatus(res.data);
          if (res.data.unlocked) {
            apiCall('/api/admin/overview', undefined, 'GET').then((ov) => {
              if (ov?.ok) setAdminData(ov.data);
            });
          }
        }
      });
    }
  }, [activeTab, mpSub, player.role]);

  if (
    !activeTab ||
    !['multiplayer', 'rankings', 'chat', 'settings', 'notifications', 'admin'].includes(activeTab)
  ) {
    return null;
  }

  const filteredLanguages = languages.filter(
    (l) =>
      l.name.toLowerCase().includes(langSearch.toLowerCase()) ||
      l.nativeName.toLowerCase().includes(langSearch.toLowerCase()) ||
      l.code.toLowerCase().includes(langSearch.toLowerCase()),
  );

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint = adminStatus?.needsClaim ? '/api/admin/claim' : '/api/admin/verify';
    const res = await apiCall(endpoint, { passcode: adminPasscode });
    if (res?.ok && res.data?.token) {
      onSetAdminToken(res.data.token);
      setAdminStatus((prev) => ({
        unlocked: true,
        needsClaim: false,
        envPasscodeLocked: prev?.envPasscodeLocked,
        ownerEmail: prev?.ownerEmail,
      }));
      setAdminPasscode('');
      const ov = await apiCall('/api/admin/overview', undefined, 'GET');
      if (ov?.ok) setAdminData(ov.data);
      onToast('🛡️ Admin verified');
    }
  };

  const handleSaveAdminCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredError(null);
    if (credForm.newPassword && credForm.newPassword !== credForm.confirmPassword) {
      setCredError(t('admin.password_mismatch'));
      return;
    }
    setSavingCreds(true);
    const res = await apiCall('/api/admin/credentials', {
      currentPassword: credForm.currentPassword,
      newEmail: credForm.newEmail.trim() || undefined,
      newPassword: credForm.newPassword || undefined,
      newPasscode: credForm.newPasscode.trim() || undefined,
    });
    setSavingCreds(false);
    if (!res?.ok) {
      setCredError(res?.error || 'Could not update admin credentials');
      return;
    }
    if (res.data?.token) {
      onSetAdminToken(res.data.token);
    }
    if (res.data?.ownerEmail) {
      setAdminStatus((prev) =>
        prev
          ? { ...prev, ownerEmail: res.data.ownerEmail }
          : { unlocked: true, needsClaim: false, ownerEmail: res.data.ownerEmail },
      );
    }
    setCredForm({
      newEmail: '',
      newPassword: '',
      confirmPassword: '',
      newPasscode: '',
      currentPassword: '',
    });
    onToast(t('admin.credentials_updated'));
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75">
      <div className="w-full max-w-4xl max-h-[86vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60">
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">
            {activeTab === 'multiplayer' && t('mp.title')}
            {activeTab === 'rankings' && t('rank.title')}
            {activeTab === 'chat' && t('chat.title')}
            {activeTab === 'settings' && t('settings.title')}
            {activeTab === 'notifications' && t('notif.title')}
            {activeTab === 'admin' && t('admin.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            {t('common.close')}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* DEDICATED RANKINGS TAB */}
          {activeTab === 'rankings' && (
            <RankingBoard
              variant="modal"
              player={player}
              entries={rankedEntries}
              t={t}
            />
          )}

          {/* MULTIPLAYER */}
          {activeTab === 'multiplayer' && (
            <>
              <div className="flex flex-wrap gap-1 p-1 bg-slate-950 rounded-lg w-fit">
                {(['online', 'rankings', 'friends', 'coops', 'trade'] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setMpSub(sub)}
                    className={`px-3.5 py-2 rounded-md text-xs font-semibold ${
                      mpSub === sub ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    {sub === 'online' && t('mp.players_online')}
                    {sub === 'rankings' && t('mp.rankings')}
                    {sub === 'friends' && t('mp.friends')}
                    {sub === 'coops' && t('mp.coops')}
                    {sub === 'trade' && '🤝 Trade'}
                  </button>
                ))}
              </div>

              {mpSub === 'online' && (() => {
                const otherCitizens = remotePlayers.filter((x) => x.id !== player.id);
                const parsedTopAmt = Math.floor(Number(transferAmount) || 0);
                const topTarget = otherCitizens.find((x) => x.id === transferTargetId);
                return (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display font-bold text-sm text-emerald-300">
                            {t('mp.send_money_title')}
                          </h3>
                          <p className="text-xs text-slate-400">
                            {t('hud.balance')}: <span className="font-mono-num font-bold text-amber-400">{formatCDF(player.balanceCDF)}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[5000, 50000, 500000, 1000000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setTransferAmount(String(preset))}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono-num text-slate-200"
                            >
                              {preset.toLocaleString('en-US')}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setTransferAmount(String(Math.max(0, Math.floor(player.balanceCDF))))}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-bold text-amber-300"
                          >
                            {t('mp.send_money_max')}
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <select
                          value={transferTargetId}
                          onChange={(e) => setTransferTargetId(e.target.value)}
                          className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                        >
                          <option value="">{t('mp.select_recipient')}</option>
                          {otherCitizens.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.online ? '🟢' : '⚪'} {c.characterName} ({t(`city.${c.cityId}.name`)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          placeholder={t('mp.send_money_placeholder')}
                          value={transferAmount}
                          onChange={(e) => setTransferAmount(e.target.value)}
                          className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono-num"
                        />
                        <button
                          type="button"
                          disabled={
                            sendingTransfer ||
                            !transferTargetId ||
                            parsedTopAmt <= 0 ||
                            !Number.isSafeInteger(parsedTopAmt) ||
                            parsedTopAmt > player.balanceCDF
                          }
                          onClick={async () => {
                            if (!topTarget || parsedTopAmt <= 0) return;
                            setSendingTransfer(true);
                            const r = await apiCall('/api/players/gift', {
                              targetId: topTarget.id,
                              amount: parsedTopAmt,
                            });
                            setSendingTransfer(false);
                            if (r?.ok) {
                              onToast(
                                t('mp.send_money_sent', {
                                  amount: parsedTopAmt.toLocaleString('en-US'),
                                  name: topTarget.characterName,
                                }),
                              );
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-extrabold transition-colors"
                        >
                          {parsedTopAmt > 0
                            ? t('mp.send_money_confirm', { amount: parsedTopAmt.toLocaleString('en-US') })
                            : t('mp.send_money_btn')}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {remotePlayers.map((rp) => {
                        const isSelf = rp.id === player.id;
                        const isFriend = player.friends.includes(rp.id);
                        const isSendingToCard = inlineTransferId === rp.id;
                        const parsedCardAmt = Math.floor(Number(inlineTransferAmount) || 0);
                        return (
                          <div
                            key={rp.id}
                            className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-sm text-white">
                                  {rp.characterName} {isSelf ? `(${t('common.you')})` : ''}
                                </span>
                                <span className="text-xs text-slate-400">
                                  {rp.online ? `🟢 ${t('common.online')}` : `⚪ ${t('common.offline')}`}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400 mt-1 font-mono-num">
                                {t(`city.${rp.cityId}.name`)} · {formatCDF(rp.netWorthCDF)} · ⭐ {rp.reputation}
                              </div>
                            </div>
                            {!isSelf && (
                              <div className="space-y-2">
                                <div className="flex flex-wrap gap-2">
                                  {!isFriend && (
                                    <button
                                      type="button"
                                      onClick={() => apiCall('/api/friends/request', { targetId: rp.id })}
                                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                                    >
                                      {t('mp.add_friend')}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onWavePlayer(rp.id);
                                      onToast(`👋 ${rp.characterName}`);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                                  >
                                    {t('mp.wave')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInlineTransferId((prev) => (prev === rp.id ? null : rp.id));
                                      setInlineTransferAmount('5000');
                                    }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                      isSendingToCard
                                        ? 'bg-emerald-500 text-slate-950'
                                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                    }`}
                                  >
                                    {t('mp.send_money_btn')}
                                  </button>
                                </div>
                                {isSendingToCard && (
                                  <div className="p-2.5 rounded-lg bg-slate-900 border border-emerald-500/40 space-y-2">
                                    <div className="flex flex-wrap gap-1">
                                      {[1000, 10000, 100000, 1000000].map((amt) => (
                                        <button
                                          key={amt}
                                          type="button"
                                          onClick={() => setInlineTransferAmount(String(amt))}
                                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono-num text-slate-200"
                                        >
                                          {amt >= 1_000_000 ? `${amt / 1_000_000}M` : `${amt / 1000}K`}
                                        </button>
                                      ))}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setInlineTransferAmount(String(Math.max(0, Math.floor(player.balanceCDF))))
                                        }
                                        className="px-2 py-0.5 rounded bg-amber-500/20 text-[10px] font-bold text-amber-300"
                                      >
                                        Max
                                      </button>
                                    </div>
                                    <div className="flex gap-1.5">
                                      <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        placeholder={t('mp.send_money_placeholder')}
                                        value={inlineTransferAmount}
                                        onChange={(e) => setInlineTransferAmount(e.target.value)}
                                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono-num"
                                      />
                                      <button
                                        type="button"
                                        disabled={
                                          sendingTransfer ||
                                          parsedCardAmt <= 0 ||
                                          !Number.isSafeInteger(parsedCardAmt) ||
                                          parsedCardAmt > player.balanceCDF
                                        }
                                        onClick={async () => {
                                          setSendingTransfer(true);
                                          const r = await apiCall('/api/players/gift', {
                                            targetId: rp.id,
                                            amount: parsedCardAmt,
                                          });
                                          setSendingTransfer(false);
                                          if (r?.ok) {
                                            setInlineTransferId(null);
                                            onToast(
                                              t('mp.send_money_sent', {
                                                amount: parsedCardAmt.toLocaleString('en-US'),
                                                name: rp.characterName,
                                              }),
                                            );
                                          }
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-extrabold whitespace-nowrap"
                                      >
                                        {t('common.send')} 💸
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {mpSub === 'rankings' && (
                <RankingBoard
                  variant="modal"
                  player={player}
                  entries={rankedEntries}
                  t={t}
                />
              )}

              {mpSub === 'friends' && (
                <div className="space-y-4">
                  {player.friendRequestsIn.length > 0 && (
                    <div className="space-y-2">
                      {player.friendRequestsIn.map((fid) => {
                        const sender = remotePlayers.find((x) => x.id === fid);
                        return (
                          <div
                            key={fid}
                            className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-between"
                          >
                            <span className="text-sm text-white">
                              {sender?.characterName || fid}
                            </span>
                            <button
                              type="button"
                              onClick={() => apiCall('/api/friends/accept', { fromId: fid })}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                            >
                              {t('mp.accept')}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {player.friends.map((fid) => {
                      const f = remotePlayers.find((x) => x.id === fid);
                      if (!f) return null;
                      const isSendingFriend = inlineTransferId === f.id;
                      const parsedFriendAmt = Math.floor(Number(inlineTransferAmount) || 0);
                      return (
                        <div
                          key={fid}
                          className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="font-semibold text-sm text-white">{f.characterName}</div>
                              <div className="text-xs text-slate-400">
                                {f.online ? `🟢 ${t('common.online')}` : `⚪ ${t('common.offline')}`} · {t(`city.${f.cityId}.name`)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setInlineTransferId((prev) => (prev === f.id ? null : f.id));
                                setInlineTransferAmount('5000');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0"
                            >
                              {t('mp.send_money_btn')}
                            </button>
                          </div>
                          {isSendingFriend && (
                            <div className="flex gap-1.5">
                              <input
                                type="number"
                                min={1}
                                step={1}
                                placeholder={t('mp.send_money_placeholder')}
                                value={inlineTransferAmount}
                                onChange={(e) => setInlineTransferAmount(e.target.value)}
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono-num"
                              />
                              <button
                                type="button"
                                disabled={
                                  sendingTransfer ||
                                  parsedFriendAmt <= 0 ||
                                  !Number.isSafeInteger(parsedFriendAmt) ||
                                  parsedFriendAmt > player.balanceCDF
                                }
                                onClick={async () => {
                                  setSendingTransfer(true);
                                  const r = await apiCall('/api/players/gift', {
                                    targetId: f.id,
                                    amount: parsedFriendAmt,
                                  });
                                  setSendingTransfer(false);
                                  if (r?.ok) {
                                    setInlineTransferId(null);
                                    onToast(
                                      t('mp.send_money_sent', {
                                        amount: parsedFriendAmt.toLocaleString('en-US'),
                                        name: f.characterName,
                                      }),
                                    );
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-extrabold whitespace-nowrap"
                              >
                                {t('common.send')} 💸
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {mpSub === 'coops' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {coops.map((c) => (
                    <div
                      key={c.business.id}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <div className="font-bold text-sm text-white">
                        🤝 {c.business.name} ({c.ownerName})
                      </div>
                      <div className="text-xs text-slate-400">
                        {t(`city.${c.business.cityId}.name`)} · {t('common.level', { level: c.business.level })}
                      </div>
                      {c.ownerId !== player.id && (
                        <button
                          type="button"
                          onClick={() =>
                            apiCall('/api/businesses/join-coop', {
                              ownerId: c.ownerId,
                              businessId: c.business.id,
                            })
                          }
                          className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                        >
                          {t('biz.join_coop', { amount: '50,000+' })}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {mpSub === 'trade' && (() => {
                const candidateCitizens = rankedEntries.filter((x) => x.id !== player.id);
                const incomingTrades = trades.filter((tr) => tr.toId === player.id);
                const outgoingTrades = trades.filter((tr) => tr.fromId === player.id);
                return (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-3">
                      <div>
                        <h3 className="font-display font-bold text-sm text-emerald-300">
                          {t('trade.title')}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">{t('trade.subtitle')}</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <label className="text-slate-300">
                          {t('trade.target_player')}
                          <select
                            value={tradeTargetId}
                            onChange={(e) => setTradeTargetId(e.target.value)}
                            className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                          >
                            <option value="">— Select Citizen —</option>
                            {candidateCitizens.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.characterName} ({t(`city.${c.cityId}.name`)})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-slate-300">
                          {t('trade.offer_cdf')}
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={tradeOfferCdf}
                            onChange={(e) => setTradeOfferCdf(e.target.value)}
                            className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono-num"
                          />
                        </label>
                        <label className="text-slate-300">
                          {t('trade.request_cdf')}
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={tradeRequestCdf}
                            onChange={(e) => setTradeRequestCdf(e.target.value)}
                            className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono-num"
                          />
                        </label>
                        <label className="text-slate-300">
                          {t('trade.offer_item')}
                          <select
                            value={tradeItemId}
                            onChange={(e) => setTradeItemId(e.target.value)}
                            className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                          >
                            <option value="">None</option>
                            {player.inventory.map((inv) => {
                              const def = SHOP_ITEMS.find((s) => s.id === inv.itemId);
                              return (
                                <option key={inv.itemId} value={inv.itemId}>
                                  {def ? `${def.emoji} ${t(def.titleKey)}` : inv.itemId} (x{inv.quantity})
                                </option>
                              );
                            })}
                          </select>
                        </label>
                        <label className="text-slate-300 sm:col-span-2">
                          {t('trade.offer_vehicle')}
                          <select
                            value={tradeVehicleId}
                            onChange={(e) => setTradeVehicleId(e.target.value)}
                            className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                          >
                            <option value="">None</option>
                            {player.vehicles.map((v) => {
                              const vDef = VEHICLES.find((x) => x.id === v.modelId);
                              return (
                                <option key={v.id} value={v.id}>
                                  {vDef ? `${vDef.emoji} ${t(vDef.titleKey)}` : v.modelId}
                                </option>
                              );
                            })}
                          </select>
                        </label>
                      </div>

                      <button
                        type="button"
                        disabled={!tradeTargetId}
                        onClick={async () => {
                          const targetObj = candidateCitizens.find((x) => x.id === tradeTargetId);
                          const res = await apiCall('/api/trades/create', {
                            targetId: tradeTargetId,
                            offerCdf: Number(tradeOfferCdf) || 0,
                            requestCdf: Number(tradeRequestCdf) || 0,
                            offerItemId: tradeItemId || undefined,
                            offerVehicleId: tradeVehicleId || undefined,
                          });
                          if (res?.ok) {
                            onToast(t('trade.sent_toast', { name: targetObj?.characterName || 'Citizen' }));
                            setTradeItemId('');
                            setTradeVehicleId('');
                            await onRefreshTrades?.();
                          }
                        }}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 text-xs font-extrabold"
                      >
                        {t('trade.send_btn')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-amber-300">{t('trade.incoming')}</div>
                        {incomingTrades.length === 0 ? (
                          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                            {t('trade.empty')}
                          </div>
                        ) : (
                          incomingTrades.map((tr) => (
                            <div
                              key={tr.id}
                              className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-white">From {tr.fromName}</span>
                                <span className="uppercase text-[10px] font-bold text-sky-300">{tr.status}</span>
                              </div>
                              <div className="text-slate-300 font-mono-num">
                                Offers: {formatCDF(tr.offer.cdf)}
                                {tr.offer.items.length > 0
                                  ? tr.offer.items
                                      .map((it) => {
                                        const def = SHOP_ITEMS.find((s) => s.id === it.itemId);
                                        return ` + ${def?.emoji || '🎒'} ${def ? t(def.titleKey) : it.itemId} ×${it.quantity}`;
                                      })
                                      .join('')
                                  : ''}
                                {tr.offer.vehicleIds.length > 0
                                  ? ` + 🚘 ×${tr.offer.vehicleIds.length}`
                                  : ''}
                              </div>
                              <div className="text-amber-300 font-mono-num">
                                Requests: {formatCDF(tr.request.cdf)}
                              </div>
                              {tr.status === 'pending' && (
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const r = await apiCall('/api/trades/respond', {
                                        tradeId: tr.id,
                                        decision: 'accept',
                                      });
                                      if (r?.ok) {
                                        onToast(t('trade.accepted_toast'));
                                        await onRefreshTrades?.();
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                                  >
                                    {t('trade.accept')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await apiCall('/api/trades/respond', {
                                        tradeId: tr.id,
                                        decision: 'decline',
                                      });
                                      await onRefreshTrades?.();
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 font-semibold"
                                  >
                                    {t('trade.decline')}
                                  </button>
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="text-xs font-bold text-sky-300">{t('trade.outgoing')}</div>
                        {outgoingTrades.length === 0 ? (
                          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                            {t('trade.empty')}
                          </div>
                        ) : (
                          outgoingTrades.map((tr) => (
                            <div
                              key={tr.id}
                              className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-white">To {tr.toName}</span>
                                <span className="uppercase text-[10px] font-bold text-amber-300">{tr.status}</span>
                              </div>
                              <div className="text-slate-300 font-mono-num">
                                Offers: {formatCDF(tr.offer.cdf)} · Requests: {formatCDF(tr.request.cdf)}
                              </div>
                              {tr.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiCall('/api/trades/respond', {
                                      tradeId: tr.id,
                                      decision: 'cancel',
                                    });
                                    await onRefreshTrades?.();
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 font-semibold"
                                >
                                  {t('trade.cancel')}
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {/* CHAT */}
          {activeTab === 'chat' && (
            <div className="flex flex-col h-[58vh]">
              <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => setChatChannel('global')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                    chatChannel === 'global' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  🌍 {t('chat.global')}
                </button>
                <button
                  type="button"
                  onClick={() => setChatChannel('private')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                    chatChannel === 'private' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  🔒 {t('chat.private')}
                </button>
                {chatChannel === 'private' && (
                  <select
                    value={dmTargetId}
                    onChange={(e) => setDmTargetId(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  >
                    <option value="">{t('chat.select_friend')}</option>
                    {remotePlayers
                      .filter((rp) => rp.id !== player.id)
                      .map((rp) => (
                        <option key={rp.id} value={rp.id}>
                          {rp.characterName}
                        </option>
                      ))}
                  </select>
                )}
              </div>

              <div className="flex-1 overflow-y-auto py-3 space-y-2">
                {chatMessages
                  .filter((m) =>
                    chatChannel === 'global'
                      ? m.channel === 'global'
                      : m.channel === 'private' &&
                        ((m.fromId === player.id && m.toId === dmTargetId) ||
                          (m.fromId === dmTargetId && m.toId === player.id)),
                  )
                  .map((m) => (
                    <div key={m.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800/80 text-xs">
                      <span className="font-bold text-amber-400">{m.fromName}</span>{' '}
                      <span className="text-slate-500">· {t(`city.${m.cityId}.name`)}</span>
                      <p className="text-slate-200 mt-1">{m.text}</p>
                    </div>
                  ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  if (chatChannel === 'private' && !dmTargetId) return;
                  onSendChat(chatInput.trim(), chatChannel, dmTargetId || undefined);
                  setChatInput('');
                }}
                className="pt-3 border-t border-slate-800 flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={t('chat.placeholder')}
                  className="flex-1 px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  {t('common.send')}
                </button>
              </form>
            </div>
          )}

          {/* SETTINGS & COMPLETE LANGUAGE CHANGER */}
          {activeTab === 'settings' && (
            <div className="space-y-5">
              {player.role === 'admin' && onOpenAdmin && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm text-amber-300">{t('admin.title')}</div>
                    <div className="text-xs text-slate-300 mt-0.5 font-mono-num">
                      {player.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold min-h-[44px]"
                  >
                    {t('nav.admin')}
                  </button>
                </div>
              )}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div>
                  <h3 className="font-bold text-base text-white">{t('settings.language_section')}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t('settings.language_instant')}</p>
                </div>
                <input
                  type="search"
                  value={langSearch}
                  onChange={(e) => setLangSearch(e.target.value)}
                  placeholder={t('settings.language_search')}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {filteredLanguages.map((lang) => {
                    const active = player.language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => onSelectLanguage(lang.code)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-sm">
                          {lang.flag} {lang.nativeName}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            active ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {lang.name} {lang.rtl ? '· RTL' : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <h3 className="font-bold text-sm text-white">{t('settings.graphics_section')}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => {
                    const active = graphicsQuality === q;
                    return (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onChangeGraphicsQuality(q)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {t(`settings.graphics_${q}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <h3 className="font-bold text-sm text-white">{t('settings.time_section')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(['local', 'kinshasa'] as const).map((m) => {
                    const active = clockMode === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChangeClockMode(m)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {m === 'local' ? `🕒 ${t('settings.clock_local')}` : `🇨🇩 ${t('settings.clock_kinshasa')}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div>
                  <h3 className="font-bold text-sm text-white">{t('settings.profile_section')}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t('settings.profile_autosave_hint')}</p>
                  {player.email && (
                    <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-amber-300 font-mono-num">
                      <span>📧</span>
                      <span>{player.email}</span>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={async () => {
                      setSavingProfile(true);
                      await onSaveProfile();
                      setSavingProfile(false);
                    }}
                    className="p-3.5 rounded-xl bg-emerald-600/20 border border-emerald-500/50 hover:bg-emerald-600/30 disabled:opacity-50 text-left text-sm font-semibold text-emerald-200"
                  >
                    {savingProfile ? t('common.loading') : t('settings.save_profile')}
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="p-3.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-left text-sm font-semibold text-slate-200"
                  >
                    🚪 {t('menu.logout')}
                  </button>
                </div>

                {/* Permanent Cloud Save, Migration & Backups */}
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-sky-500/35 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-sky-200">
                      {t('settings.cloud_section')}
                    </div>
                    <span className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
                      {t('settings.cloud_schema')}: v{player.saveSchemaVersion || CURRENT_SAVE_SCHEMA_VERSION} · App v{GAME_VERSION}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono-num">
                    {t('settings.cloud_account_id')}: <span className="text-amber-300">{player.id}</span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {player.firebaseUid || (firebaseAuth.currentUser?.emailVerified ? firebaseAuth.currentUser.uid : null) ? (
                      <span className="text-emerald-300 font-semibold">
                        {t('settings.cloud_linked')}
                      </span>
                    ) : (
                      <span className="text-slate-400">{t('settings.cloud_not_linked')}</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                        className="px-3.5 py-2.5 rounded-xl bg-sky-500/20 border border-sky-500/50 hover:bg-sky-500/30 disabled:opacity-50 text-left text-xs font-semibold text-sky-200 min-h-[42px]"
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
                            apiCall('/api/profile/backups', undefined, 'GET').then((res) => {
                              const count = res?.data?.backupCount ?? res?.data?.totalBackups;
                              if (res?.ok && typeof count === 'number') {
                                setServerBackupCount(count);
                              }
                            });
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
                        className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/45 hover:bg-emerald-500/25 disabled:opacity-50 text-left text-xs font-semibold text-emerald-200 min-h-[42px]"
                      >
                        {backingUp ? t('common.loading') : t('settings.cloud_backup_now')}
                      </button>
                    )}
                  </div>
                  {(cloudBackups.length > 0 || serverBackupCount !== null) && (
                    <div className="pt-1 border-t border-slate-800/80 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-400">
                        {t('settings.cloud_backups_recent')}
                        {serverBackupCount !== null ? ` · Server snapshots: ${serverBackupCount}` : ''}
                      </div>
                      {cloudBackups.slice(0, 3).map((b) => (
                        <div
                          key={b.backupId}
                          className="flex items-center justify-between text-[11px] font-mono-num text-slate-300"
                        >
                          <span>
                            ☁️ {b.trigger} (v{b.gameVersion})
                          </span>
                          <span className="text-amber-300">{formatCDF(b.balanceCDF)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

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
                    className="w-full p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-left text-sm font-semibold text-amber-200 min-h-[44px]"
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
                      if (res.data?.token) {
                        onSetAdminToken(res.data.token);
                      }
                      setPwOpen(false);
                      setPwCurrent('');
                      setPwNew('');
                      setPwConfirm('');
                      onToast(t('settings.password_updated'));
                    }}
                    className="p-4 rounded-xl bg-slate-900/90 border border-amber-500/40 space-y-3"
                  >
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {t('settings.change_password_desc')}
                    </p>
                    <input
                      type="password"
                      required
                      value={pwCurrent}
                      onChange={(e) => setPwCurrent(e.target.value)}
                      placeholder={t('settings.current_password')}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={pwNew}
                        onChange={(e) => setPwNew(e.target.value)}
                        placeholder={t('settings.new_password')}
                        className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={pwConfirm}
                        onChange={(e) => setPwConfirm(e.target.value)}
                        placeholder={t('settings.confirm_new_password')}
                        className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    {pwError && (
                      <div className="p-2 rounded-lg bg-red-500/20 text-xs text-red-200">
                        ⚠️ {pwError}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={savingPw}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold min-h-[40px]"
                      >
                        {savingPw ? t('common.loading') : t('settings.update_password_btn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPwOpen(false);
                          setPwError(null);
                          setPwCurrent('');
                          setPwNew('');
                          setPwConfirm('');
                        }}
                        className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold min-h-[40px]"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  </form>
                )}

                {!recOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRecOpen(true);
                      setRecError(null);
                      setRecPassword('');
                      setGeneratedRecKey(null);
                    }}
                    className="w-full p-3.5 rounded-xl bg-sky-500/15 border border-sky-500/40 hover:bg-sky-500/25 text-left text-sm font-semibold text-sky-200 min-h-[44px]"
                  >
                    {t('settings.recovery_btn')}
                  </button>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setRecError(null);
                      setSavingRec(true);
                      const res = await apiCall('/api/profile/recovery-key', {
                        currentPassword: recPassword,
                      });
                      setSavingRec(false);
                      if (!res?.ok) {
                        setRecError(res?.error || 'Could not create recovery key');
                        return;
                      }
                      setGeneratedRecKey(res.data?.recoveryKey || null);
                      setRecPassword('');
                    }}
                    className="p-4 rounded-xl bg-slate-900/90 border border-sky-500/40 space-y-3"
                  >
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {t('settings.recovery_desc')}
                    </p>
                    {generatedRecKey && (
                      <div className="p-3 rounded-lg bg-slate-950 border border-amber-500/50 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-num text-sm font-bold text-amber-300">
                          {generatedRecKey}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(generatedRecKey).catch(() => {});
                            onToast(t('menu.recovery_copied'));
                          }}
                          className="px-3 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-bold"
                        >
                          {t('menu.recovery_copy')}
                        </button>
                      </div>
                    )}
                    <input
                      type="password"
                      required
                      value={recPassword}
                      onChange={(e) => setRecPassword(e.target.value)}
                      placeholder={t('settings.current_password')}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                    {recError && (
                      <div className="p-2 rounded-lg bg-red-500/20 text-xs text-red-200">
                        ⚠️ {recError}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={savingRec}
                        className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold min-h-[40px]"
                      >
                        {savingRec ? t('common.loading') : t('settings.recovery_generate')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRecOpen(false);
                          setRecError(null);
                          setRecPassword('');
                          setGeneratedRecKey(null);
                        }}
                        className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold min-h-[40px]"
                      >
                        {t('common.close')}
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
                    className="w-full p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 hover:bg-red-500/25 text-left text-sm font-semibold text-red-300"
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
                    className="p-4 rounded-xl bg-red-950/30 border border-red-500/50 space-y-3"
                  >
                    <p className="text-xs text-red-200 leading-relaxed">{t('settings.delete_desc')}</p>
                    <input
                      type="password"
                      required
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder={t('settings.delete_password_placeholder')}
                      className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-red-500/40 text-sm text-white focus:outline-none focus:border-red-400"
                    />
                    {deleteError && (
                      <div className="p-2 rounded-lg bg-red-500/20 text-xs text-red-200">
                        ⚠️ {deleteError}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={deletingProfile}
                        className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold"
                      >
                        {deletingProfile ? t('common.loading') : t('settings.delete_confirm')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteOpen(false);
                          setDeleteError(null);
                          setDeletePassword('');
                        }}
                        className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div>
                  <div className="font-bold text-sm text-white">{t('music.title')}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{t('music.subtitle')}</div>
                </div>
                <CongoRadioPanel t={t} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={onToggleAudio}
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-600 text-left text-sm font-semibold text-white"
                >
                  {audioMuted ? t('hud.audio_off') : t('hud.audio_on')}
                </button>
                <button
                  type="button"
                  onClick={onToggleTouchPad}
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-600 text-left text-sm font-semibold text-white"
                >
                  📱 {t('settings.touch_pad')}: {showTouchPad ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCustomize();
                  }}
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-600 text-left text-sm font-semibold text-white"
                >
                  👤 {t('char.title')}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-white">📲 CONGO LIFE Mobile App (v{GAME_VERSION})</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Install to Android/iOS home screen or generate an APK via PWABuilder.
                  </div>
                </div>
                <PWAInstallButton />
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-2">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">{t('notif.empty')}</div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-semibold text-sm text-white">
                      {n.emoji} {t(n.titleKey, n.vars)}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{t(n.bodyKey, n.vars)}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* SECURE OWNER-ONLY ADMIN DASHBOARD */}
          {activeTab === 'admin' && (
            <>
              {player.role !== 'admin' ? (
                <div className="max-w-md mx-auto p-6 rounded-xl bg-slate-950 border border-red-500/40 text-center space-y-4">
                  <div className="text-3xl">⛔</div>
                  <p className="text-sm font-semibold text-red-300">{t('admin.access_denied')}</p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    {t('admin.return_game')}
                  </button>
                </div>
              ) : !adminStatus?.unlocked ? (
                <form
                  onSubmit={handleAdminAuth}
                  className="max-w-md mx-auto p-6 rounded-xl bg-slate-950 border border-slate-800 space-y-4"
                >
                  <h3 className="font-bold text-base text-white">{t('admin.unlock_title')}</h3>
                  <p className="text-xs text-slate-400">
                    {adminStatus?.needsClaim ? t('admin.claim_desc') : t('admin.passcode_desc')}
                  </p>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminPasscode}
                    onChange={(e) => setAdminPasscode(e.target.value)}
                    placeholder={t('admin.passcode_placeholder')}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    {t('admin.unlock_btn')}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1 p-1 bg-slate-950 rounded-lg w-fit">
                      {(['players', 'economy', 'translations', 'analytics', 'security'] as const).map((sub) => (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setAdminSub(sub)}
                          className={`px-3.5 py-2 rounded-md text-xs font-semibold min-h-[40px] ${
                            adminSub === sub ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                          }`}
                        >
                          {t(`admin.${sub}`)}
                        </button>
                      ))}
                    </div>
                    <span className="text-xs text-amber-300 font-mono-num px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800">
                      🛡️ {adminStatus?.ownerEmail || player.email}
                    </span>
                  </div>

                  {adminSub === 'players' && adminData && (
                    <div className="space-y-2">
                      {issuedResetInfo && (
                        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/50 flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs text-slate-200">
                            🔑 Single-use Reset Code (15m) for{' '}
                            <span className="font-bold text-white">{issuedResetInfo.username}</span> (
                            {issuedResetInfo.email}):{' '}
                            <span className="font-mono-num font-bold text-amber-300">
                              {issuedResetInfo.code}
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(issuedResetInfo.code).catch(() => {});
                                onToast(t('menu.recovery_copied'));
                              }}
                              className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 text-xs font-bold"
                            >
                              {t('menu.recovery_copy')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setIssuedResetInfo(null)}
                              className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 text-xs"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      )}
                      {adminData.players.map((p: PlayerProfile) => (
                        <div
                          key={p.id}
                          className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold text-sm text-white">
                              {p.character.name} ({p.username}) {p.banned ? '⛔' : ''}
                            </div>
                            <div className="text-xs text-slate-400 font-mono-num">
                              {formatCDF(p.balanceCDF)} · {t(`city.${p.cityId}.name`)}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                apiCall('/api/admin/player-action', {
                                  targetId: p.id,
                                  action: 'grant_50k',
                                }).then(() =>
                                  apiCall('/api/admin/overview', undefined, 'GET').then((ov) => ov?.ok && setAdminData(ov.data)),
                                )
                              }
                              className="px-2.5 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold"
                            >
                              {t('admin.grant_cdf')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                apiCall('/api/admin/player-action', {
                                  targetId: p.id,
                                  action: 'deduct_50k',
                                }).then(() =>
                                  apiCall('/api/admin/overview', undefined, 'GET').then((ov) => ov?.ok && setAdminData(ov.data)),
                                )
                              }
                              className="px-2.5 py-1.5 rounded bg-slate-800 text-slate-200 text-xs"
                            >
                              {t('admin.deduct_cdf')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                apiCall('/api/admin/player-reset-code', { targetId: p.id }).then((r) => {
                                  if (r?.ok && r.data?.resetCode) {
                                    setIssuedResetInfo({
                                      username: r.data.username,
                                      email: r.data.email,
                                      code: r.data.resetCode,
                                    });
                                    onToast('🔑 Reset code generated');
                                  }
                                })
                              }
                              className="px-2.5 py-1.5 rounded bg-amber-600 text-slate-950 text-xs font-semibold"
                            >
                              🔑 Reset Code
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                apiCall('/api/admin/player-action', {
                                  targetId: p.id,
                                  action: 'toggle_ban',
                                }).then(() =>
                                  apiCall('/api/admin/overview', undefined, 'GET').then((ov) => ov?.ok && setAdminData(ov.data)),
                                )
                              }
                              className="px-2.5 py-1.5 rounded bg-red-600 text-white text-xs font-semibold"
                            >
                              {t('admin.ban_toggle')}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {adminSub === 'economy' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
                      <label className="text-xs text-slate-300">
                        {t('admin.tax_rate')}
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={worldForm.taxRatePct}
                          onChange={(e) => setWorldForm({ ...worldForm, taxRatePct: Number(e.target.value) })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="text-xs text-slate-300">
                        {t('admin.salary_mult')}
                        <input
                          type="number"
                          step={0.1}
                          min={0.5}
                          max={4}
                          value={worldForm.salaryMultiplier}
                          onChange={(e) => setWorldForm({ ...worldForm, salaryMultiplier: Number(e.target.value) })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="text-xs text-slate-300">
                        {t('admin.price_mult')}
                        <input
                          type="number"
                          step={0.1}
                          min={0.5}
                          max={4}
                          value={worldForm.priceMultiplier}
                          onChange={(e) => setWorldForm({ ...worldForm, priceMultiplier: Number(e.target.value) })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="text-xs text-slate-300">
                        {t('admin.weather')}
                        <select
                          value={worldForm.weather}
                          onChange={(e) =>
                            setWorldForm({ ...worldForm, weather: e.target.value as WorldEnvironmentState['weather'] })
                          }
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        >
                          <option value="sunny">☀️ Sunny</option>
                          <option value="cloudy">⛅ Cloudy</option>
                          <option value="rain">🌧️ Congo Rain</option>
                        </select>
                      </label>
                      <label className="text-xs text-slate-300">
                        {t('admin.time_of_day')}
                        <input
                          type="number"
                          min={0}
                          max={23}
                          value={worldForm.timeOfDay}
                          onChange={(e) => setWorldForm({ ...worldForm, timeOfDay: Number(e.target.value) })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="text-xs text-slate-300">
                        {t('admin.announcement')}
                        <input
                          type="text"
                          value={worldForm.announcement}
                          onChange={(e) => setWorldForm({ ...worldForm, announcement: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          apiCall('/api/admin/world', {
                            taxRate: worldForm.taxRatePct / 100,
                            salaryMultiplier: worldForm.salaryMultiplier,
                            priceMultiplier: worldForm.priceMultiplier,
                            weather: worldForm.weather,
                            timeOfDay: worldForm.timeOfDay,
                            announcement: worldForm.announcement,
                          }).then((r) => r?.ok && onToast('🌍 World Updated'))
                        }
                        className="py-2.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                      >
                        {t('admin.apply_world')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          apiCall('/api/admin/world', { timeMode: 'realtime' }).then(
                            (r) => r?.ok && onToast('🕒 Real-Time Clock Sync Restored'),
                          )
                        }
                        className="py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                      >
                        🕒 Sync Real-Life Time
                      </button>
                    </div>
                  )}

                  {adminSub === 'translations' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
                      <label className="text-xs text-slate-300">
                        {t('admin.add_lang_code')}
                        <input
                          type="text"
                          value={trForm.langCode}
                          onChange={(e) => setTrForm({ ...trForm, langCode: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="text-xs text-slate-300">
                        {t('admin.add_lang_name')}
                        <input
                          type="text"
                          value={trForm.nativeName}
                          onChange={(e) => setTrForm({ ...trForm, nativeName: e.target.value })}
                          placeholder="Optional for new language"
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="text-xs text-slate-300">
                        Key (e.g. menu.welcome)
                        <input
                          type="text"
                          value={trForm.key}
                          onChange={(e) => setTrForm({ ...trForm, key: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="text-xs text-slate-300">
                        Translation Text
                        <input
                          type="text"
                          value={trForm.value}
                          onChange={(e) => setTrForm({ ...trForm, value: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          apiCall('/api/admin/translations', trForm).then(
                            (r) => r?.ok && onToast('🌐 Translation Saved'),
                          )
                        }
                        className="sm:col-span-2 py-2.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                      >
                        {t('admin.save_translation')}
                      </button>
                    </div>
                  )}

                  {adminSub === 'analytics' && adminData && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono-num">
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Players</div>
                        <div className="text-xl font-bold text-white">{adminData.analytics.totalPlayers}</div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Online Now</div>
                        <div className="text-xl font-bold text-emerald-400">{adminData.onlineCount}</div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Total Economy</div>
                        <div className="text-lg font-bold text-amber-400">
                          {formatCDF(adminData.analytics.totalMoneyCDF)}
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Businesses</div>
                        <div className="text-xl font-bold text-sky-400">{adminData.analytics.totalBusinesses}</div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Properties Owned</div>
                        <div className="text-xl font-bold text-white">{adminData.analytics.totalProperties}</div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Vehicles Owned</div>
                        <div className="text-xl font-bold text-white">{adminData.analytics.totalVehicles}</div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Congo Gists</div>
                        <div className="text-xl font-bold text-amber-300">{adminData.analytics.totalGists ?? 0}</div>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-xs text-slate-400">Reports</div>
                        <div className="text-xl font-bold text-rose-400">{adminData.reports?.length ?? 0}</div>
                      </div>
                    </div>
                  )}

                  {adminSub === 'security' && (
                    <form
                      onSubmit={handleSaveAdminCredentials}
                      className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4"
                    >
                      <div>
                        <h3 className="font-bold text-sm text-white">{t('admin.security_title')}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">{t('admin.security_desc')}</p>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-400">{t('admin.current_email')}</span>
                        <span className="text-xs font-semibold text-amber-300 font-mono-num">
                          {adminStatus?.ownerEmail || player.email}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="text-xs text-slate-300 sm:col-span-2">
                          {t('admin.new_email')}
                          <input
                            type="email"
                            value={credForm.newEmail}
                            onChange={(e) => setCredForm({ ...credForm, newEmail: e.target.value })}
                            placeholder={adminStatus?.ownerEmail || player.email}
                            className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                          />
                        </label>

                        <label className="text-xs text-slate-300">
                          {t('admin.new_password')}
                          <input
                            type="password"
                            minLength={6}
                            value={credForm.newPassword}
                            onChange={(e) => setCredForm({ ...credForm, newPassword: e.target.value })}
                            placeholder="••••••"
                            className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                          />
                        </label>

                        <label className="text-xs text-slate-300">
                          {t('admin.confirm_password')}
                          <input
                            type="password"
                            minLength={6}
                            value={credForm.confirmPassword}
                            onChange={(e) => setCredForm({ ...credForm, confirmPassword: e.target.value })}
                            placeholder="••••••"
                            className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                          />
                        </label>

                        {!adminStatus?.envPasscodeLocked ? (
                          <label className="text-xs text-slate-300 sm:col-span-2">
                            {t('admin.new_passcode')}
                            <input
                              type="password"
                              minLength={6}
                              value={credForm.newPasscode}
                              onChange={(e) => setCredForm({ ...credForm, newPasscode: e.target.value })}
                              placeholder="••••••"
                              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                            />
                          </label>
                        ) : (
                          <p className="text-xs text-slate-400 sm:col-span-2">
                            {t('admin.passcode_env_locked')}
                          </p>
                        )}

                        <label className="text-xs text-amber-300 font-semibold sm:col-span-2">
                          {t('admin.current_password')}
                          <input
                            type="password"
                            required
                            value={credForm.currentPassword}
                            onChange={(e) => setCredForm({ ...credForm, currentPassword: e.target.value })}
                            placeholder="••••••"
                            className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-amber-500/40 text-sm text-white"
                          />
                        </label>
                      </div>

                      {credError && (
                        <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-200">
                          {credError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={savingCreds}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold min-h-[44px]"
                      >
                        {savingCreds ? t('admin.saving_credentials') : t('admin.save_credentials')}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
