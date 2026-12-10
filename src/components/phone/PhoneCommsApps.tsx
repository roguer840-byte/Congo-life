import { useState } from 'react';
import { CITIES, PROPERTIES, formatCDF } from '../../shared/gameData';
import type {
  ChatMessage,
  GistCategory,
  GistPost,
  GistReactionKey,
  HousePartyInvite,
  PlayerNotification,
  PlayerProfile,
  PublicPlayerSummary,
  WorldEnvironmentState,
} from '../../shared/types';
import { NPC_CONTACTS, type AllPhoneAppId } from './phoneCatalog';

interface MessagesAppProps {
  player: PlayerProfile;
  remotePlayers: PublicPlayerSummary[];
  chatMessages: ChatMessage[];
  notifications: PlayerNotification[];
  incomingPartyInvite?: HousePartyInvite | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onSendChat: (text: string, channel: 'global' | 'private', toId?: string) => void;
  onJoinPartyInvite?: () => Promise<void>;
  onOpenApp: (app: AllPhoneAppId) => void;
  onToast: (msg: string) => void;
}

export function MessagesApp({
  player,
  remotePlayers,
  chatMessages,
  notifications,
  incomingPartyInvite,
  t,
  apiCall,
  onSendChat,
  onJoinPartyInvite,
  onOpenApp,
  onToast,
}: MessagesAppProps) {
  const [tab, setTab] = useState<'npc' | 'players' | 'global' | 'alerts'>('npc');
  const [selectedNpcId, setSelectedNpcId] = useState<string>(NPC_CONTACTS[0].id);
  const [npcInput, setNpcInput] = useState('');
  const [sendingNpc, setSendingNpc] = useState(false);
  const [dmTargetId, setDmTargetId] = useState<string>('');
  const [playerChatInput, setPlayerChatInput] = useState('');

  const others = remotePlayers.filter((rp) => rp.id !== player.id);
  const activeNpc = NPC_CONTACTS.find((c) => c.id === selectedNpcId) || NPC_CONTACTS[0];
  const npcThread = (player.npcMessages || []).filter((m) => m.npcId === activeNpc.id);

  const visibleMessages = chatMessages.filter((m) => {
    if (tab === 'global') return m.channel === 'global';
    if (!dmTargetId) return m.channel === 'private';
    return (
      m.channel === 'private' &&
      ((m.fromId === player.id && m.toId === dmTargetId) ||
        (m.fromId === dmTargetId && m.toId === player.id))
    );
  });

  const handleSendNpc = async (textOverride?: string) => {
    const clean = (textOverride ?? npcInput).trim();
    if (!clean || sendingNpc) return;
    setSendingNpc(true);
    const res = await apiCall('/api/phone/npc-message', { npcId: activeNpc.id, text: clean });
    setSendingNpc(false);
    if (res?.ok && !textOverride) {
      setNpcInput('');
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
        {(
          [
            ['npc', 'Family/NPC'],
            ['players', 'DMs'],
            ['global', 'City'],
            ['alerts', `Alerts${notifications.some((n) => !n.read) ? ' •' : ''}`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              if (id === 'alerts') apiCall('/api/notifications/read', {});
            }}
            className={`min-h-[38px] rounded-lg text-[11px] font-bold transition ${
              tab === id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {incomingPartyInvite && (
        <div className="p-3 rounded-2xl bg-fuchsia-950/60 border border-fuchsia-500/40 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-fuchsia-200 truncate">
              🎉 Party Invite from {incomingPartyInvite.hostName}
            </div>
            <div className="text-[11px] text-fuchsia-300/80">
              House party live now — join friends!
            </div>
          </div>
          {onJoinPartyInvite && (
            <button
              type="button"
              onClick={onJoinPartyInvite}
              className="min-h-[38px] px-3 rounded-xl bg-fuchsia-500 text-white text-[11px] font-bold shrink-0"
            >
              Join
            </button>
          )}
        </div>
      )}

      {tab === 'npc' && (
        <div className="space-y-2.5">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {NPC_CONTACTS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedNpcId(c.id)}
                className={`shrink-0 px-2.5 py-2 rounded-xl border text-left transition min-w-[116px] ${
                  selectedNpcId === c.id
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <div className="text-base">{c.emoji}</div>
                <div className="text-[11px] font-bold truncate mt-0.5">{c.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{c.role}</div>
              </button>
            ))}
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-lg ${activeNpc.accentBg}`}>
                {activeNpc.emoji}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{activeNpc.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{activeNpc.city}</div>
              </div>
            </div>
            {activeNpc.id === 'agent_mbemba' && (
              <button
                type="button"
                onClick={() => onOpenApp('jobs')}
                className="min-h-[34px] px-2.5 rounded-lg bg-sky-600 text-white text-[10px] font-bold shrink-0"
              >
                Open Jobs
              </button>
            )}
            {activeNpc.id === 'coach_kabongo' && (
              <button
                type="button"
                onClick={() => onOpenApp('football')}
                className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 text-white text-[10px] font-bold shrink-0"
              >
                Football App
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-[220px] overflow-y-auto p-2 rounded-2xl bg-slate-950/90 border border-slate-800/80">
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm px-3 py-2 bg-slate-800 text-xs text-slate-100 leading-snug">
              <div className="text-[10px] font-bold text-emerald-300 mb-0.5">{activeNpc.name}</div>
              {activeNpc.greeting}
            </div>
            {npcThread.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.from === 'player' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-snug ${
                    m.from === 'player'
                      ? 'rounded-tr-sm bg-emerald-600 text-white'
                      : 'rounded-tl-sm bg-slate-800 text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {activeNpc.quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sendingNpc}
                onClick={() => handleSendNpc(q)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-200"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendNpc();
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={npcInput}
              onChange={(e) => setNpcInput(e.target.value)}
              placeholder={`Message ${activeNpc.name}...`}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
            />
            <button
              type="submit"
              disabled={sendingNpc}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      )}

      {(tab === 'players' || tab === 'global') && (
        <div className="space-y-2">
          {tab === 'players' && (
            <select
              value={dmTargetId}
              onChange={(e) => setDmTargetId(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
            >
              <option value="">All Direct Messages ({others.length} citizens)</option>
              {others.map((rp) => (
                <option key={rp.id} value={rp.id}>
                  {rp.online ? '🟢' : '⚪'} {rp.characterName} (@{rp.username})
                </option>
              ))}
            </select>
          )}

          <div className="space-y-1.5 max-h-[260px] overflow-y-auto p-2 rounded-2xl bg-slate-950/90 border border-slate-800">
            {visibleMessages.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No citizen messages yet — say Mbote! 👋
              </div>
            ) : (
              visibleMessages.slice(-40).map((m) => {
                const mine = m.fromId === player.id;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs ${
                        mine ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-100'
                      }`}
                    >
                      <div className="text-[10px] font-bold opacity-80 mb-0.5">{m.fromName}</div>
                      {m.text}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = playerChatInput.trim();
              if (!clean) return;
              if (tab === 'players' && !dmTargetId) {
                onToast('Select a citizen above to send a private message');
                return;
              }
              onSendChat(clean, tab === 'players' ? 'private' : 'global', dmTargetId || undefined);
              setPlayerChatInput('');
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={playerChatInput}
              onChange={(e) => setPlayerChatInput(e.target.value)}
              placeholder={tab === 'global' ? 'Message Kinshasa city chat...' : 'Write private message...'}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-sky-500 text-slate-950 text-xs font-bold"
            >
              {t('chat.send')}
            </button>
          </form>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="space-y-1.5">
          {notifications.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
              No notifications yet — job alerts, transfers, and deliveries appear here.
            </div>
          ) : (
            notifications.slice(0, 20).map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-start gap-2.5"
              >
                <span className="text-lg shrink-0">{n.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white">{t(n.titleKey, n.vars)}</div>
                  <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    {t(n.bodyKey, n.vars)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

interface CongoSocialAppProps {
  player: PlayerProfile;
  gists: GistPost[];
  remotePlayers: PublicPlayerSummary[];
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onUpsertGist?: (gist: GistPost) => void;
  onOpenFullGist?: () => void;
  onWavePlayer: (targetId: string) => void;
  onToast: (msg: string) => void;
}

export function CongoSocialApp({
  player,
  gists,
  remotePlayers,
  t,
  apiCall,
  onUpsertGist,
  onOpenFullGist,
  onWavePlayer,
  onToast,
}: CongoSocialAppProps) {
  const [postText, setPostText] = useState('');
  const [category, setCategory] = useState<Exclude<GistCategory, 'all'>>('street');
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string>('');
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const photos = player.phonePhotos || [];
  const followingIds = player.followingIds || [];
  const viewedProfile = viewProfileId
    ? remotePlayers.find((p) => p.id === viewProfileId) || null
    : null;

  const handlePublish = async () => {
    const clean = postText.trim();
    if (clean.length < 2 || posting) return;
    setPosting(true);
    const res = await apiCall('/api/gist/create', {
      text: clean,
      category,
      cityId: player.cityId,
      imageDataUrl: selectedPhotoUrl || undefined,
    });
    setPosting(false);
    if (res?.ok && res.data?.gist) {
      onUpsertGist?.(res.data.gist);
      setPostText('');
      setSelectedPhotoUrl('');
      onToast('🗣️ Shared on Congo Social!');
    }
  };

  const handleReact = async (gistId: string, key: GistReactionKey) => {
    const res = await apiCall('/api/gist/react', { gistId, key });
    if (res?.ok && res.data?.gist) onUpsertGist?.(res.data.gist);
  };

  const handleReply = async (gistId: string) => {
    const clean = replyDraft.trim();
    if (!clean) return;
    const res = await apiCall('/api/gist/reply', { gistId, text: clean });
    if (res?.ok && res.data?.gist) {
      onUpsertGist?.(res.data.gist);
      setReplyDraft('');
    }
  };

  const handleFollow = async (targetId: string) => {
    const res = await apiCall('/api/gist/follow', { targetId });
    if (res?.ok) {
      onToast(followingIds.includes(targetId) ? 'Unfollowed user' : 'Following user!');
    }
  };

  if (viewedProfile) {
    const userPosts = gists.filter((g) => g.authorId === viewedProfile.id);
    const isFollowing = followingIds.includes(viewedProfile.id);
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setViewProfileId(null)}
          className="min-h-[38px] px-3 rounded-xl bg-slate-800 text-xs font-bold text-slate-200"
        >
          ← Back to Feed
        </button>
        <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-950/60 to-slate-900 border border-rose-500/30 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-base font-extrabold text-white">{viewedProfile.characterName}</div>
              <div className="text-xs text-slate-300">
                @{viewedProfile.username} • {(() => {
                  const cd = CITIES.find((c) => c.id === viewedProfile.cityId);
                  return cd ? t(cd.nameKey) : viewedProfile.cityId;
                })()}
              </div>
            </div>
            {viewedProfile.id !== player.id && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleFollow(viewedProfile.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold ${
                    isFollowing ? 'bg-slate-800 text-slate-200' : 'bg-rose-500 text-white'
                  }`}
                >
                  {isFollowing ? 'Following ✓' : '+ Follow'}
                </button>
                <button
                  type="button"
                  onClick={() => onWavePlayer(viewedProfile.id)}
                  className="min-h-[36px] px-2.5 rounded-xl bg-amber-500 text-slate-950 text-[11px] font-bold"
                >
                  👋
                </button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 text-center">
            <div className="p-2 rounded-xl bg-slate-950/70">
              <div className="text-xs font-bold text-amber-300 font-mono-num">{viewedProfile.reputation}</div>
              <div className="text-[10px] text-slate-400">Rep</div>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/70">
              <div className="text-xs font-bold text-emerald-300 font-mono-num">{formatCDF(viewedProfile.netWorthCDF)}</div>
              <div className="text-[10px] text-slate-400">Net Worth</div>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/70">
              <div className="text-xs font-bold text-sky-300 font-mono-num">{userPosts.length}</div>
              <div className="text-[10px] text-slate-400">Posts</div>
            </div>
          </div>
        </div>
        {userPosts.map((g) => (
          <div key={g.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
            <p className="text-xs text-slate-100">{g.text}</p>
            {g.imageDataUrl && (
              <img src={g.imageDataUrl} alt="Social snapshot" className="w-full h-32 object-cover rounded-xl" />
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-rose-300">Share Update</span>
          {onOpenFullGist && (
            <button
              type="button"
              onClick={onOpenFullGist}
              className="text-[11px] font-semibold text-sky-300 underline"
            >
              Full Feed
            </button>
          )}
        </div>
        <textarea
          value={postText}
          onChange={(e) => setPostText(e.target.value)}
          rows={2}
          maxLength={280}
          placeholder="What's happening in Kinshasa today?"
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white resize-none"
        />
        {photos.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-[10px] text-slate-400 shrink-0">📷 Attach:</span>
            {photos.slice(0, 6).map((ph) => (
              <button
                key={ph.id}
                type="button"
                onClick={() => setSelectedPhotoUrl(selectedPhotoUrl === ph.dataUrl ? '' : ph.dataUrl)}
                className={`shrink-0 rounded-lg overflow-hidden border-2 ${
                  selectedPhotoUrl === ph.dataUrl ? 'border-rose-400' : 'border-transparent'
                }`}
              >
                <img src={ph.dataUrl} alt={ph.caption} className="w-12 h-9 object-cover" />
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as Exclude<GistCategory, 'all'>)}
            className="min-h-[38px] px-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-200"
          >
            <option value="street">🗣️ Street</option>
            <option value="music">🎵 Music</option>
            <option value="sports">⚽ Sports</option>
            <option value="hustle">💼 Hustle</option>
            <option value="love">❤️ Lifestyle</option>
          </select>
          <button
            type="button"
            disabled={posting || postText.trim().length < 2}
            onClick={handlePublish}
            className="min-h-[40px] px-4 rounded-xl bg-rose-500 text-white text-xs font-bold disabled:opacity-50"
          >
            {posting ? t('common.loading') : 'Post'}
          </button>
        </div>
      </div>

      {gists.slice(0, 15).map((g) => {
        const likesCount = (g.reactions.love?.length || 0) + (g.reactions.fire?.length || 0);
        const liked =
          g.reactions.love?.includes(player.id) || g.reactions.fire?.includes(player.id);
        const isFollowing = followingIds.includes(g.authorId);
        return (
          <div key={g.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setViewProfileId(g.authorId)}
                className="text-left min-w-0"
              >
                <div className="text-xs font-bold text-white truncate">
                  {g.authorName} {g.authorVerified ? '✓' : ''}
                </div>
                <div className="text-[10px] text-slate-400">
                  @{g.authorUsername} • {(() => {
                    const cd = CITIES.find((c) => c.id === g.cityId);
                    return cd ? t(cd.nameKey) : g.cityId;
                  })()}
                </div>
              </button>
              {g.authorId !== player.id && (
                <button
                  type="button"
                  onClick={() => handleFollow(g.authorId)}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[10px] font-bold ${
                    isFollowing ? 'bg-slate-800 text-slate-300' : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            <p className="text-xs text-slate-100 leading-snug whitespace-pre-wrap">{g.text}</p>
            {g.imageDataUrl && (
              <img
                src={g.imageDataUrl}
                alt="Congo Social post"
                className="w-full max-h-40 object-cover rounded-xl border border-slate-800"
              />
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleReact(g.id, 'love')}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold ${
                    liked ? 'bg-rose-500/25 text-rose-300' : 'bg-slate-950 text-slate-300'
                  }`}
                >
                  ❤️ {likesCount}
                </button>
                <button
                  type="button"
                  onClick={() => handleReact(g.id, 'fire')}
                  className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 text-[11px] font-semibold text-amber-300"
                >
                  🔥 {g.reactions.fire?.length || 0}
                </button>
                <button
                  type="button"
                  onClick={() => setOpenCommentsId(openCommentsId === g.id ? null : g.id)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 text-[11px] font-semibold text-sky-300"
                >
                  💬 {g.replies?.length || 0}
                </button>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await apiCall('/api/gist/repost', { gistId: g.id });
                  if (res?.ok && res.data?.gist) onUpsertGist?.(res.data.gist);
                }}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 text-[11px] font-semibold text-emerald-300"
              >
                🔁 {g.repostedBy?.length || 0}
              </button>
            </div>

            {openCommentsId === g.id && (
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                {(g.replies || []).slice(-4).map((r) => (
                  <div key={r.id} className="px-2.5 py-1.5 rounded-xl bg-slate-950 text-[11px]">
                    <span className="font-bold text-emerald-300">{r.authorName}: </span>
                    <span className="text-slate-200">{r.text}</span>
                  </div>
                ))}
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder="Write comment..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleReply(g.id)}
                    className="min-h-[34px] px-3 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-bold"
                  >
                    Reply
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface FriendsAppProps {
  player: PlayerProfile;
  remotePlayers: PublicPlayerSummary[];
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onWavePlayer: (targetId: string) => void;
  onOpenDm: () => void;
  onToast: (msg: string) => void;
}

export function FriendsApp({
  player,
  remotePlayers,
  t,
  apiCall,
  onWavePlayer,
  onOpenDm,
  onToast,
}: FriendsAppProps) {
  const [transferTargetId, setTransferTargetId] = useState<string | null>(null);
  const [transferAmount, setTransferAmount] = useState('5000');
  const [search, setSearch] = useState('');

  const others = remotePlayers.filter(
    (rp) =>
      rp.id !== player.id &&
      (rp.characterName.toLowerCase().includes(search.toLowerCase()) ||
        rp.username.toLowerCase().includes(search.toLowerCase())),
  );
  const friendsList = others.filter((rp) => player.friends.includes(rp.id));
  const discoverList = others.filter((rp) => !player.friends.includes(rp.id));

  const renderCard = (rp: PublicPlayerSummary, isFriend: boolean) => {
    const cityDef = CITIES.find((c) => c.id === rp.cityId);
    const cityName = cityDef ? t(cityDef.nameKey) : rp.cityId;
    const isPending = player.friendRequestsOut.includes(rp.id);
    return (
      <div key={rp.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {rp.online ? '🟢' : '⚪'} {rp.characterName}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              @{rp.username} • {cityName} • {formatCDF(rp.netWorthCDF)}
            </div>
          </div>
          {!isFriend && (
            <button
              type="button"
              disabled={isPending}
              onClick={async () => {
                const res = await apiCall('/api/friends/request', { targetId: rp.id });
                if (res?.ok) onToast(t('mp.req_sent'));
              }}
              className="min-h-[34px] px-3 rounded-xl bg-blue-600 text-white text-[11px] font-bold disabled:opacity-50"
            >
              {isPending ? 'Sent' : '+ Add'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onWavePlayer(rp.id)}
            className="min-h-[36px] rounded-xl bg-slate-800 text-slate-200 text-[11px] font-semibold"
          >
            👋 Wave
          </button>
          <button
            type="button"
            onClick={onOpenDm}
            className="min-h-[36px] rounded-xl bg-sky-600/20 text-sky-300 text-[11px] font-semibold"
          >
            💬 Chat
          </button>
          <button
            type="button"
            onClick={() => {
              setTransferTargetId(transferTargetId === rp.id ? null : rp.id);
              setTransferAmount('5000');
            }}
            className="min-h-[36px] rounded-xl bg-emerald-600/20 text-emerald-300 text-[11px] font-semibold"
          >
            💸 Send
          </button>
        </div>

        {transferTargetId === rp.id && (
          <div className="flex items-center gap-1.5 pt-1">
            <input
              type="number"
              min={1}
              step={1}
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-slate-950 border border-emerald-500/40 text-xs font-mono-num text-white"
            />
            <button
              type="button"
              onClick={async () => {
                const amt = Math.floor(Number(transferAmount));
                if (!Number.isFinite(amt) || amt <= 0) {
                  onToast('Enter a valid amount');
                  return;
                }
                const res = await apiCall('/api/players/gift', { targetId: rp.id, amount: amt });
                if (res?.ok) {
                  setTransferTargetId(null);
                  onToast(`💸 Sent ${formatCDF(amt)} to ${rp.characterName}`);
                }
              }}
              className="min-h-[36px] px-3 rounded-xl bg-emerald-500 text-slate-950 text-[11px] font-bold"
            >
              Send CDF
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search friends & citizens..."
        className="w-full min-h-[40px] px-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
      />

      {player.friendRequestsIn.length > 0 && (
        <div className="p-3 rounded-2xl bg-amber-950/35 border border-amber-500/35 space-y-2">
          <div className="text-xs font-bold text-amber-300">
            Incoming Friend Requests ({player.friendRequestsIn.length})
          </div>
          {player.friendRequestsIn.map((id) => {
            const reqPlayer = remotePlayers.find((r) => r.id === id);
            return (
              <div key={id} className="flex items-center justify-between gap-2">
                <span className="text-xs text-white font-semibold">
                  {reqPlayer?.characterName || id}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiCall('/api/friends/accept', { fromId: id });
                    if (res?.ok) onToast('🤝 Friend request accepted!');
                  }}
                  className="min-h-[34px] px-3 rounded-xl bg-emerald-500 text-slate-950 text-[11px] font-bold"
                >
                  Accept
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-2">
        <div className="text-xs font-bold text-emerald-300">My Friends ({friendsList.length})</div>
        {friendsList.length === 0 ? (
          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
            No friends added yet — tap + Add below to connect!
          </div>
        ) : (
          friendsList.map((rp) => renderCard(rp, true))
        )}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-300">Discover Citizens ({discoverList.length})</div>
        {discoverList.slice(0, 12).map((rp) => renderCard(rp, false))}
      </div>
    </div>
  );
}

export function CongoNewsApp({
  player,
  world,
  t,
  onOpenApp,
}: {
  player: PlayerProfile;
  world: WorldEnvironmentState;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onOpenApp: (app: AllPhoneAppId) => void;
}) {
  const city = CITIES.find((c) => c.id === player.cityId) || CITIES[0];
  const cityLabel = t(city.nameKey);
  const cycleLabel = world.salaryMultiplier >= 1.1 ? 'BOOM' : world.priceMultiplier > 1.15 ? 'HIGH DEMAND' : 'STEADY';
  const stories = [
    {
      id: 'news_eco',
      badge: 'ECONOMY',
      emoji: '📈',
      title: `${cityLabel} Economy enters ${cycleLabel} cycle`,
      body: `Market prices are at ${Math.round(world.priceMultiplier * 100)}% and salaries at ${Math.round(
        world.salaryMultiplier * 100,
      )}%. City VAT is ${Math.round(world.taxRate * 100)}%.`,
      ctaLabel: 'Open Mobile Money',
      app: 'mobile_money' as AllPhoneAppId,
    },
    {
      id: 'news_football',
      badge: 'SPORTS',
      emoji: '⚽',
      title: 'Linafoot Matchday Fever Grips Stade des Martyrs',
      body: 'AS Vita Club, TP Mazembe, and DCMP prepare for fierce weekend derbies. Check updated virtual odds now.',
      ctaLabel: 'Football Predictions',
      app: 'football' as AllPhoneAppId,
    },
    {
      id: 'news_weather',
      badge: 'METEO DRC',
      emoji: world.weather === 'rain' ? '🌧️' : world.weather === 'cloudy' ? '⛅' : '☀️',
      title: `Current Forecast: ${world.weather.toUpperCase()} across ${cityLabel}`,
      body: 'Congo Taxi Moto and Gombe Sedan drivers remain active citywide with full shelter coverage.',
      ctaLabel: 'Weather App',
      app: 'weather' as AllPhoneAppId,
    },
    {
      id: 'news_update',
      badge: 'GAME UPDATE',
      emoji: '📱',
      title: `CONGO LIFE Smartphone OS ${world.gameVersion || 'v2.4.0'} Live`,
      body:
        world.updateSummary ||
        'All 22 smartphone apps—including Food Delivery, Camera Gallery, Congo Radio, Real Estate, and 112 Dispatch—are now online!',
      ctaLabel: 'Explore Camera',
      app: 'camera' as AllPhoneAppId,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 via-sky-950/50 to-slate-900 border border-sky-500/30">
        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
          Le Courrier de Kinshasa
        </div>
        <div className="text-base font-extrabold text-white mt-0.5">Congo News & Dispatch</div>
        <div className="text-[11px] text-slate-300 mt-1">
          Live briefings for {cityLabel} citizens
        </div>
      </div>

      {stories.map((s) => (
        <div key={s.id} className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold text-amber-300">
            <span>{s.badge}</span>
            <span>{s.emoji}</span>
          </div>
          <div className="text-xs font-extrabold text-white leading-snug">{s.title}</div>
          <p className="text-[11px] text-slate-300 leading-relaxed">{s.body}</p>
          <button
            type="button"
            onClick={() => onOpenApp(s.app)}
            className="min-h-[36px] px-3 rounded-xl bg-sky-600/20 text-sky-300 text-[11px] font-bold"
          >
            {s.ctaLabel} →
          </button>
        </div>
      ))}
    </div>
  );
}

interface NightlifeAppProps {
  player: PlayerProfile;
  incomingPartyInvite?: HousePartyInvite | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onSendPartyInvite?: (propertyId?: string) => Promise<void>;
  onJoinPartyInvite?: () => Promise<void>;
  onBookRide: (destId: string, tierId: 'taxi_kinshasa') => Promise<void>;
  onOpenApp: (app: AllPhoneAppId) => void;
  onToast: (msg: string) => void;
}

export function NightlifeApp({
  player,
  incomingPartyInvite,
  t,
  apiCall,
  onSendPartyInvite,
  onJoinPartyInvite,
  onBookRide,
  onOpenApp,
  onToast,
}: NightlifeAppProps) {
  const city = CITIES.find((c) => c.id === player.cityId) || CITIES[0];
  const cityLabel = t(city.nameKey);
  const partyVenues = city.landmarks.filter(
    (l) => l.type === 'party_venue' || l.type === 'restaurant' || l.type === 'stadium',
  );
  const ownedHomeId = player.housing.activePropertyId || player.housing.ownedPropertyIds[0];
  const homeDef = PROPERTIES.find((p) => p.id === ownedHomeId);

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-fuchsia-950/75 via-purple-950/60 to-slate-950 border border-fuchsia-500/40 space-y-2">
        <div className="text-xs font-extrabold text-fuchsia-200">
          🕺 {cityLabel} Nightlife & Parties
        </div>
        <p className="text-[11px] text-fuchsia-200/80">
          Celebrate at city lounges, tune into Ndombolo Radio, or host friends at your home.
        </p>
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={async () => {
              const res = await apiCall('/api/party/action', {
                action: 'host_house_party',
                propertyId: ownedHomeId,
              });
              if (res?.ok) {
                await onSendPartyInvite?.(ownedHomeId || undefined);
                onToast('🎉 House party started & invites sent!');
              }
            }}
            className="min-h-[42px] px-3 rounded-xl bg-fuchsia-500 text-white text-[11px] font-bold"
          >
            🎉 Host Party (12k)
          </button>
          <button
            type="button"
            onClick={() => onOpenApp('radio')}
            className="min-h-[42px] px-3 rounded-xl bg-slate-900 border border-fuchsia-500/30 text-fuchsia-200 text-[11px] font-bold"
          >
            📻 DJ Radio Mix
          </button>
        </div>
        {homeDef && (
          <div className="text-[10px] text-fuchsia-300/75">
            Hosting Venue: {homeDef.emoji} Active Residence
          </div>
        )}
      </div>

      {incomingPartyInvite && onJoinPartyInvite && (
        <div className="p-3 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-emerald-200">
              VIP Invite: {incomingPartyInvite.hostName}
            </div>
            <div className="text-[10px] text-emerald-300/80">Live house party open now</div>
          </div>
          <button
            type="button"
            onClick={onJoinPartyInvite}
            className="min-h-[38px] px-3 rounded-xl bg-emerald-500 text-slate-950 text-[11px] font-bold"
          >
            Join Now
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-300">Hot Venues Tonight</div>
        {partyVenues.map((lm) => (
          <div
            key={lm.id}
            className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
          >
            <div>
              <div className="text-xs font-bold text-white">
                {lm.emoji} {lm.type === 'party_venue' ? 'Chez Ntemba VIP Club' : lm.type === 'stadium' ? 'Stade Concert & Match Zone' : 'Gombe Bistro Lounge'}
              </div>
              <div className="text-[10px] text-slate-400">{cityLabel} • Live DJ & Drinks</div>
            </div>
            <button
              type="button"
              onClick={() => onBookRide(lm.id, 'taxi_kinshasa')}
              className="min-h-[38px] px-3 rounded-xl bg-yellow-500 text-slate-950 text-[11px] font-bold shrink-0"
            >
              🚖 Go
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={async () => {
            const res = await apiCall('/api/party/action', { action: 'dance' });
            if (res?.ok) onToast('💃 Dancing to Congolese Sebene!');
          }}
          className="min-h-[44px] rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-white"
        >
          💃 Dance (+2 Rep)
        </button>
        <button
          type="button"
          onClick={async () => {
            const res = await apiCall('/api/party/action', { action: 'celebrate' });
            if (res?.ok) onToast('🥂 VIP Toast! +Energy & Hunger');
          }}
          className="min-h-[44px] rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-amber-300"
        >
          🥂 VIP Drinks (3.5k)
        </button>
      </div>
    </div>
  );
}
