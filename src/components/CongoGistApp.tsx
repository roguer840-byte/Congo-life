import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Flame,
  Image as ImageIcon,
  ListChecks,
  MessageCircle,
  Repeat2,
  Search,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Flag,
  ArrowLeft,
  X,
  Compass,
  Clock,
  Users,
  User,
} from 'lucide-react';
import { CITIES, formatCDF } from '../shared/gameData';
import type {
  CharacterCustomization,
  CityId,
  GistCategory,
  GistPost,
  GistReactionKey,
  PlayerProfile,
  PublicPlayerSummary,
} from '../shared/types';

type FeedMode = 'hot' | 'latest' | 'following' | 'saved' | 'mine';
type MobileTab = 'feed' | 'explore' | 'saved' | 'profile';

interface CongoGistAppProps {
  isOpen: boolean;
  player: PlayerProfile | null;
  gists: GistPost[];
  profiles: PublicPlayerSummary[];
  t: (key: string, vars?: Record<string, string | number>) => string;
  onClose: () => void;
  onRequireAuth?: () => void;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onUpsertGist: (gist: GistPost) => void;
  onRemoveGist: (gistId: string) => void;
  onSyncFeed: (gists: GistPost[], profiles?: PublicPlayerSummary[]) => void;
  onToast: (msg: string) => void;
  onWavePlayer?: (targetId: string) => void;
}

const CATEGORIES: { id: GistCategory; emoji: string; labelKey: string }[] = [
  { id: 'all', emoji: '✨', labelKey: 'gist.cat_all' },
  { id: 'street', emoji: '🗣️', labelKey: 'gist.cat_street' },
  { id: 'music', emoji: '🎵', labelKey: 'gist.cat_music' },
  { id: 'sports', emoji: '⚽', labelKey: 'gist.cat_sports' },
  { id: 'hustle', emoji: '💼', labelKey: 'gist.cat_hustle' },
  { id: 'love', emoji: '❤️', labelKey: 'gist.cat_love' },
  { id: 'city_watch', emoji: '🚨', labelKey: 'gist.cat_city_watch' },
];

const VIBES = [
  'Hot Tea ☕',
  'Breaking 🚨',
  'Rumba 🎵',
  'Funny 😂',
  'Motivation 💪',
  'Street View 🏙️',
];

const REACTIONS: { key: GistReactionKey; emoji: string; label: string }[] = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'laugh', emoji: '😂', label: 'Haha' },
  { key: 'love', emoji: '❤️', label: 'Love' },
  { key: 'shock', emoji: '🤯', label: 'Whoa' },
];

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

function getHotScore(g: GistPost): number {
  const reactTotal =
    (g.reactions.fire?.length || 0) * 2 +
    (g.reactions.love?.length || 0) * 1.5 +
    (g.reactions.laugh?.length || 0) * 1.5 +
    (g.reactions.shock?.length || 0) * 1.5;
  const replyScore = (g.replies?.length || 0) * 3;
  const repostScore = (g.repostedBy?.length || 0) * 3;
  const pollScore = g.poll
    ? g.poll.options.reduce((sum, o) => sum + o.voterIds.length, 0) * 1.2
    : 0;
  const ageHours = Math.max(0.2, (Date.now() - g.createdAt) / 3_600_000);
  return (reactTotal + replyScore + repostScore + pollScore + 2) / Math.pow(ageHours + 1, 0.85);
}

function GistAvatar({
  name,
  character,
  verified,
  size = 'md',
}: {
  name: string;
  character?: CharacterCustomization;
  verified?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-xl'
        : 'w-10 h-10 text-sm';
  const skin = character?.skinTone || '#7c4b32';
  const hair = character?.hairColor || '#18181b';
  const initial = (name || 'C').trim().charAt(0).toUpperCase();

  return (
    <div
      className={`relative ${dims} rounded-full shrink-0 overflow-hidden border border-slate-700 bg-slate-800 flex items-center justify-center font-display font-bold text-white`}
    >
      {character ? (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" fill="#1e293b" />
          <path d="M6 40 C6 28, 34 28, 34 40 Z" fill="#d97706" />
          <circle cx="20" cy="17" r="9.5" fill={skin} />
          <path d="M10 15 C10 6, 30 6, 30 15 C28 11, 12 11, 10 15 Z" fill={hair} />
          <circle cx="16.5" cy="17" r="1.2" fill="#0f172a" />
          <circle cx="23.5" cy="17" r="1.2" fill="#0f172a" />
          <path
            d="M16.5 21.5 Q20 24 23.5 21.5"
            stroke="#0f172a"
            strokeWidth="1.3"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <span className="bg-amber-500/20 text-amber-300 w-full h-full flex items-center justify-center">
          {initial}
        </span>
      )}
      {verified && (
        <span
          title="Verified Congo Gist Voice"
          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center border border-slate-950"
        >
          ✓
        </span>
      )}
    </div>
  );
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxW = 720;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const out = canvas.toDataURL('image/jpeg', 0.72);
        resolve(out);
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

export default function CongoGistApp({
  isOpen,
  player,
  gists,
  profiles,
  t,
  onClose,
  onRequireAuth,
  apiCall,
  onUpsertGist,
  onRemoveGist,
  onSyncFeed,
  onToast,
  onWavePlayer,
}: CongoGistAppProps) {
  const [feedMode, setFeedMode] = useState<FeedMode>('hot');
  const [mobileTab, setMobileTab] = useState<MobileTab>('feed');
  const [category, setCategory] = useState<GistCategory>('all');
  const [cityFilter, setCityFilter] = useState<CityId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  // Composer state
  const [composerText, setComposerText] = useState('');
  const [composerCat, setComposerCat] = useState<Exclude<GistCategory, 'all'>>('street');
  const [composerCity, setComposerCity] = useState<CityId>(player?.cityId || 'kinshasa');
  const [composerVibe, setComposerVibe] = useState<string>('Hot Tea ☕');
  const [composerImage, setComposerImage] = useState<string | null>(null);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [posting, setPosting] = useState(false);

  // Thread & profile drawer state
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [selectedAuthorId, setSelectedAuthorId] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState(player?.gistBio || '');
  const [savingBio, setSavingBio] = useState(false);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (player?.cityId) setComposerCity(player.cityId);
    if (player?.gistBio !== undefined) setBioDraft(player.gistBio);
  }, [player?.cityId, player?.gistBio]);

  useEffect(() => {
    if (!isOpen) return;
    const endpoint = player ? '/api/gist/feed' : '/api/gist/public';
    fetch(endpoint, {
      credentials: 'include',
      headers: { 'X-Requested-With': 'CongoLife' },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.gists) {
          onSyncFeed(data.gists, data.profiles);
        }
      })
      .catch(() => {});
  }, [isOpen, player?.id]);

  const profileMap = useMemo(() => {
    const map = new Map<string, PublicPlayerSummary>();
    for (const p of profiles) map.set(p.id, p);
    return map;
  }, [profiles]);

  const trendingTags = useMemo(() => {
    const counts = new Map<string, { tag: string; score: number; count: number }>();
    for (const g of gists) {
      const engagement =
        1 +
        (g.reactions.fire?.length || 0) +
        (g.reactions.love?.length || 0) +
        (g.replies?.length || 0) * 2;
      for (const tag of g.hashtags || []) {
        const key = tag.toLowerCase();
        const prev = counts.get(key);
        if (prev) {
          prev.count += 1;
          prev.score += engagement;
        } else {
          counts.set(key, { tag, count: 1, score: engagement });
        }
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 7);
  }, [gists]);

  const suggestedProfiles = useMemo(() => {
    return profiles
      .filter((p) => p.id !== player?.id)
      .sort((a, b) => (b.followersCount || 0) + b.reputation - ((a.followersCount || 0) + a.reputation))
      .slice(0, 5);
  }, [profiles, player?.id]);

  const filteredGists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const followingSet = new Set(player?.followingIds || []);
    const savedSet = new Set(player?.savedGistIds || []);

    const list = gists.filter((g) => {
      if (mobileTab === 'saved' || feedMode === 'saved') {
        if (!savedSet.has(g.id)) return false;
      } else if (feedMode === 'following') {
        if (g.authorId !== player?.id && !followingSet.has(g.authorId)) return false;
      } else if (feedMode === 'mine') {
        if (g.authorId !== player?.id) return false;
      }

      if (category !== 'all' && g.category !== category) return false;
      if (cityFilter !== 'all' && g.cityId !== cityFilter) return false;
      if (activeTag && !g.hashtags.some((h) => h.toLowerCase() === activeTag.toLowerCase())) {
        return false;
      }
      if (q) {
        const hay = `${g.text} ${g.authorName} ${g.authorUsername} ${g.hashtags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (feedMode === 'hot' && mobileTab === 'feed') {
      return [...list].sort((a, b) => getHotScore(b) - getHotScore(a));
    }
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  }, [gists, feedMode, mobileTab, category, cityFilter, activeTag, searchQuery, player]);

  if (!isOpen) return null;

  const ensureAuth = (): boolean => {
    if (player) return true;
    onToast(`🔒 ${t('gist.sign_in_prompt')}`);
    onRequireAuth?.();
    return false;
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      if (compressed.length > 275_000) {
        onToast('⚠️ Image too large — pick a smaller photo.');
        return;
      }
      setComposerImage(compressed);
    } catch {
      onToast('⚠️ Could not load image.');
    }
  };

  const handleCreateGist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth()) return;
    if (composerText.trim().length < 2) return;

    setPosting(true);
    const payload: Record<string, unknown> = {
      text: composerText.trim(),
      category: composerCat,
      cityId: composerCity,
      vibe: composerVibe,
      imageDataUrl: composerImage || undefined,
    };

    if (showPollBuilder && pollQuestion.trim().length >= 3) {
      const cleanOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
      if (cleanOpts.length >= 2) {
        payload.poll = { question: pollQuestion.trim(), options: cleanOpts };
      }
    }

    const res = await apiCall('/api/gist/create', payload);
    setPosting(false);
    if (res?.ok && res.data?.gist) {
      onUpsertGist(res.data.gist);
      setComposerText('');
      setComposerImage(null);
      setShowPollBuilder(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      onToast(t('gist.posted_toast'));
    }
  };

  const handleReact = async (gistId: string, reaction: GistReactionKey) => {
    if (!ensureAuth()) return;
    const res = await apiCall('/api/gist/react', { gistId, reaction });
    if (res?.ok && res.data?.gist) {
      onUpsertGist(res.data.gist);
    }
  };

  const handleVote = async (gistId: string, optionId: string) => {
    if (!ensureAuth()) return;
    const res = await apiCall('/api/gist/vote', { gistId, optionId });
    if (res?.ok && res.data?.gist) {
      onUpsertGist(res.data.gist);
    }
  };

  const handleRepost = async (gistId: string) => {
    if (!ensureAuth()) return;
    const res = await apiCall('/api/gist/repost', { gistId });
    if (res?.ok) {
      if (res.data?.original) onUpsertGist(res.data.original);
      if (res.data?.gist) onUpsertGist(res.data.gist);
      onToast(t('gist.reposted_toast'));
    }
  };

  const handleBookmark = async (gistId: string) => {
    if (!ensureAuth()) return;
    const res = await apiCall('/api/gist/bookmark', { gistId });
    if (res?.ok) {
      onToast(res.data?.saved ? t('gist.saved_toast') : t('gist.unsaved_toast'));
    }
  };

  const handleFollow = async (targetId: string) => {
    if (!ensureAuth()) return;
    await apiCall('/api/gist/follow', { targetId });
  };

  const handleReplySubmit = async (gistId: string) => {
    if (!ensureAuth()) return;
    const text = (replyDrafts[gistId] || '').trim();
    if (!text) return;
    const res = await apiCall('/api/gist/reply', { gistId, text });
    if (res?.ok && res.data?.gist) {
      onUpsertGist(res.data.gist);
      setReplyDrafts((prev) => ({ ...prev, [gistId]: '' }));
    }
  };

  const handleReplyLike = async (gistId: string, replyId: string) => {
    if (!ensureAuth()) return;
    const res = await apiCall('/api/gist/reply-like', { gistId, replyId });
    if (res?.ok && res.data?.gist) {
      onUpsertGist(res.data.gist);
    }
  };

  const handleDeleteGist = async (gistId: string) => {
    if (!ensureAuth()) return;
    const res = await apiCall('/api/gist/delete', { gistId });
    if (res?.ok) {
      onRemoveGist(gistId);
      onToast(t('gist.deleted_toast'));
    }
  };

  const handleReportGist = async (gistId: string) => {
    if (!ensureAuth()) return;
    const res = await apiCall('/api/gist/report', { gistId, reason: 'Community report' });
    if (res?.ok) onToast(t('gist.reported'));
  };

  const handleSaveBio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth()) return;
    setSavingBio(true);
    const res = await apiCall('/api/gist/bio', { bio: bioDraft });
    setSavingBio(false);
    if (res?.ok) onToast(t('gist.bio_saved'));
  };

  const renderRichText = (text: string) => {
    const parts = text.split(/(#[A-Za-z0-9_À-ÿ]{2,28})/g);
    return parts.map((part, idx) => {
      if (part.startsWith('#')) {
        const tag = part.slice(1);
        return (
          <button
            key={`${tag}-${idx}`}
            type="button"
            onClick={() => {
              setActiveTag(tag);
              setMobileTab('feed');
            }}
            className="text-amber-400 hover:underline font-medium inline"
          >
            {part}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const selectedProfile = selectedAuthorId ? profileMap.get(selectedAuthorId) || null : null;
  const selectedAuthorGists = selectedAuthorId
    ? gists.filter((g) => g.authorId === selectedAuthorId)
    : [];

  return (
    <div className="fixed inset-0 z-40 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Compact Top App Bar */}
      <header className="h-14 shrink-0 border-b border-slate-800 bg-slate-950 px-3 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('gist.back_world')}</span>
          </button>
          <span className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            🗣️ Congo Gist
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('gist.search_placeholder')}
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {player ? (
            <button
              type="button"
              onClick={() => {
                setSelectedAuthorId(player.id);
              }}
              className="min-h-[40px] px-2.5 rounded-lg hover:bg-slate-900 flex items-center gap-2 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
            >
              <GistAvatar name={player.character.name} character={player.character} size="sm" />
              <span className="hidden sm:inline max-w-[120px] truncate">@{player.username}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequireAuth?.();
              }}
              className="min-h-[40px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0"
            >
              {t('menu.login')}
            </button>
          )}
        </div>
      </header>

      {/* Main 3-Column Desktop / Scrollable Mobile Shell */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <div className="h-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT RAIL (Desktop Navigation) */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col justify-between p-5 border-r border-slate-800/80 overflow-y-auto">
            <div className="space-y-6">
              <div className="space-y-1">
                <p className="text-xs text-slate-400 leading-relaxed">{t('gist.subtitle')}</p>
              </div>

              <nav className="space-y-1">
                {(
                  [
                    { id: 'hot', icon: Flame, label: t('gist.feed_hot') },
                    { id: 'latest', icon: Clock, label: t('gist.feed_latest') },
                    { id: 'following', icon: Users, label: t('gist.feed_following') },
                    { id: 'saved', icon: Bookmark, label: t('gist.feed_saved') },
                    { id: 'mine', icon: User, label: t('gist.feed_mine') },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = feedMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setFeedMode(item.id);
                        setActiveTag(null);
                      }}
                      className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => {
                  if (ensureAuth()) {
                    composerRef.current?.focus();
                  }
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
              >
                ✍️ {t('gist.post_btn')}
              </button>
            </div>

            {player && (
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <div className="flex items-center gap-2.5">
                  <GistAvatar name={player.character.name} character={player.character} size="md" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {player.character.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      @{player.username} · {t(`city.${player.cityId}.name`)}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-400 font-mono-num flex items-center gap-2">
                  <span>{t('gist.following_count', { count: player.followingIds?.length || 0 })}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('gist.followers_count', {
                      count: profileMap.get(player.id)?.followersCount || 0,
                    })}
                  </span>
                </div>
              </div>
            )}
          </aside>

          {/* CENTER COLUMN (Feed + Composer) */}
          <main className="lg:col-span-6 flex flex-col min-h-0 border-r border-slate-800/80 bg-slate-950">
            {/* Mobile Explore View */}
            {mobileTab === 'explore' && (
              <div className="lg:hidden flex-1 overflow-y-auto p-4 pb-24 space-y-5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('gist.search_placeholder')}
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white"
                  />
                </div>

                <section className="space-y-2.5">
                  <h2 className="font-display text-sm font-bold text-white">
                    {t('gist.trending_title')}
                  </h2>
                  <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                    {trendingTags.map((item) => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => {
                          setActiveTag(item.tag);
                          setMobileTab('feed');
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-900"
                      >
                        <span className="text-sm font-semibold text-amber-400">#{item.tag}</span>
                        <span className="text-xs font-mono-num text-slate-400">
                          {t('gist.posts_count', { count: item.count })}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2.5">
                  <h2 className="font-display text-sm font-bold text-white">
                    {t('gist.who_to_follow')}
                  </h2>
                  <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                    {suggestedProfiles.map((prof) => {
                      const isFollowing = Boolean(player?.followingIds?.includes(prof.id));
                      return (
                        <div key={prof.id} className="p-3.5 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedAuthorId(prof.id)}
                            className="flex items-center gap-2.5 min-w-0 text-left"
                          >
                            <GistAvatar name={prof.characterName} character={prof.character} size="md" />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {prof.characterName}
                              </div>
                              <div className="text-xs text-slate-400 truncate">
                                @{prof.username} · {t(`city.${prof.cityId}.name`)}
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFollow(prof.id)}
                            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                              isFollowing
                                ? 'bg-slate-800 text-slate-200 border border-slate-700'
                                : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {isFollowing ? t('gist.following') : t('gist.follow')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* Mobile Profile View */}
            {mobileTab === 'profile' && (
              <div className="lg:hidden flex-1 overflow-y-auto p-4 pb-24 space-y-5">
                {player ? (
                  <>
                    <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                      <div className="flex items-center gap-3">
                        <GistAvatar name={player.character.name} character={player.character} size="lg" />
                        <div className="min-w-0">
                          <h2 className="font-display text-lg font-bold text-white truncate">
                            {player.character.name}
                          </h2>
                          <div className="text-xs text-slate-400">
                            @{player.username} · {t(`city.${player.cityId}.name`)}
                          </div>
                          <div className="text-xs text-amber-400 font-mono-num mt-1">
                            {t('gist.followers_count', {
                              count: profileMap.get(player.id)?.followersCount || 0,
                            })}{' '}
                            · {t('gist.following_count', { count: player.followingIds?.length || 0 })}
                          </div>
                        </div>
                      </div>

                      <form onSubmit={handleSaveBio} className="space-y-2">
                        <textarea
                          rows={2}
                          maxLength={160}
                          value={bioDraft}
                          onChange={(e) => setBioDraft(e.target.value)}
                          placeholder={t('gist.bio_placeholder')}
                          className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                        />
                        <button
                          type="submit"
                          disabled={savingBio}
                          className="min-h-[40px] px-4 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                        >
                          {t('gist.save_bio')}
                        </button>
                      </form>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFeedMode('mine');
                        setMobileTab('feed');
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-800 text-sm font-semibold text-white"
                    >
                      {t('gist.feed_mine')} ({gists.filter((g) => g.authorId === player.id).length})
                    </button>
                  </>
                ) : (
                  <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-3">
                    <p className="text-sm text-slate-300">{t('gist.sign_in_prompt')}</p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequireAuth?.();
                      }}
                      className="min-h-[44px] px-5 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold"
                    >
                      {t('menu.login')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Main Stream (Desktop Always + Mobile Feed / Saved) */}
            {(mobileTab === 'feed' || mobileTab === 'saved') && (
              <div className="flex-1 overflow-y-auto pb-24 lg:pb-8">
                {/* Mobile Feed Mode Switcher + City Filter */}
                <div className="px-4 py-3 border-b border-slate-800/80 space-y-2.5 bg-slate-950">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg">
                      {(
                        [
                          ['hot', t('gist.feed_hot')],
                          ['latest', t('gist.feed_latest')],
                          ['following', t('gist.feed_following')],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setMobileTab('feed');
                            setFeedMode(mode);
                          }}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                            feedMode === mode && mobileTab === 'feed'
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <select
                      aria-label="Filter by DRC city"
                      value={cityFilter}
                      onChange={(e) => setCityFilter(e.target.value as CityId | 'all')}
                      className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                    >
                      <option value="all">{t('gist.all_cities')}</option>
                      {CITIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {t(c.nameKey)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Interactive Category Filter Strip */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          category === cat.id
                            ? 'bg-slate-100 text-slate-950 font-semibold'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {cat.emoji} {t(cat.labelKey)}
                      </button>
                    ))}
                  </div>

                  {activeTag && (
                    <div className="flex items-center justify-between text-xs text-amber-300 pt-1">
                      <span>Filtering by #{activeTag}</span>
                      <button
                        type="button"
                        onClick={() => setActiveTag(null)}
                        className="text-slate-400 hover:text-white underline"
                      >
                        Clear filter
                      </button>
                    </div>
                  )}
                </div>

                {/* Gist Composer */}
                {mobileTab === 'feed' && (
                  <form
                    onSubmit={handleCreateGist}
                    className="p-4 border-b border-slate-800/80 space-y-3 bg-slate-950"
                  >
                    {player ? (
                      <>
                        <div className="flex gap-3">
                          <GistAvatar
                            name={player.character.name}
                            character={player.character}
                            size="md"
                          />
                          <div className="flex-1 min-w-0 space-y-2.5">
                            <textarea
                              ref={composerRef}
                              rows={3}
                              maxLength={420}
                              value={composerText}
                              onChange={(e) => setComposerText(e.target.value)}
                              placeholder={t('gist.compose_placeholder')}
                              className="w-full bg-transparent text-sm sm:text-[15px] text-white placeholder:text-slate-500 resize-none focus:outline-none leading-relaxed"
                            />

                            {composerImage && (
                              <div className="relative rounded-xl overflow-hidden border border-slate-800 max-h-64">
                                <img
                                  src={composerImage}
                                  alt="Selected gist attachment"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => setComposerImage(null)}
                                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-slate-950/85 text-white flex items-center justify-center"
                                  aria-label="Remove photo"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            )}

                            {showPollBuilder && (
                              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-semibold text-slate-300">
                                    📊 {t('gist.add_poll')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setShowPollBuilder(false)}
                                    className="text-xs text-slate-400 hover:text-white"
                                  >
                                    {t('common.cancel')}
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  maxLength={140}
                                  value={pollQuestion}
                                  onChange={(e) => setPollQuestion(e.target.value)}
                                  placeholder={t('gist.poll_question')}
                                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                                />
                                <div className="space-y-1.5">
                                  {pollOptions.map((opt, idx) => (
                                    <input
                                      key={idx}
                                      type="text"
                                      maxLength={60}
                                      value={opt}
                                      onChange={(e) => {
                                        const next = [...pollOptions];
                                        next[idx] = e.target.value;
                                        setPollOptions(next);
                                      }}
                                      placeholder={t('gist.poll_option', { n: idx + 1 })}
                                      className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                                    />
                                  ))}
                                </div>
                                {pollOptions.length < 4 && (
                                  <button
                                    type="button"
                                    onClick={() => setPollOptions([...pollOptions, ''])}
                                    className="text-xs text-amber-400 hover:underline font-medium"
                                  >
                                    + Add option
                                  </button>
                                )}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  ref={fileInputRef}
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={handleImagePick}
                                  className="hidden"
                                />
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="min-h-[38px] px-2.5 rounded-lg hover:bg-slate-900 text-xs text-slate-300 flex items-center gap-1.5"
                                >
                                  <ImageIcon className="w-4 h-4 text-sky-400" />
                                  <span>{t('gist.add_photo')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowPollBuilder((s) => !s)}
                                  className="min-h-[38px] px-2.5 rounded-lg hover:bg-slate-900 text-xs text-slate-300 flex items-center gap-1.5"
                                >
                                  <ListChecks className="w-4 h-4 text-emerald-400" />
                                  <span>{t('gist.add_poll')}</span>
                                </button>
                                <select
                                  aria-label="Category"
                                  value={composerCat}
                                  onChange={(e) =>
                                    setComposerCat(e.target.value as Exclude<GistCategory, 'all'>)
                                  }
                                  className="min-h-[36px] px-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
                                >
                                  {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.emoji} {t(c.labelKey)}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  aria-label="City"
                                  value={composerCity}
                                  onChange={(e) => setComposerCity(e.target.value as CityId)}
                                  className="min-h-[36px] px-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
                                >
                                  {CITIES.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {t(c.nameKey)}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  aria-label="Vibe"
                                  value={composerVibe}
                                  onChange={(e) => setComposerVibe(e.target.value)}
                                  className="min-h-[36px] px-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
                                >
                                  {VIBES.map((v) => (
                                    <option key={v} value={v}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex items-center gap-2.5 ml-auto">
                                <span className="text-[11px] font-mono-num text-slate-500">
                                  {composerText.length}/420
                                </span>
                                <button
                                  type="submit"
                                  disabled={posting || composerText.trim().length < 2}
                                  className="min-h-[40px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold whitespace-nowrap"
                                >
                                  {posting ? t('gist.posting') : t('gist.post_btn')}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                        <span className="text-xs text-slate-300">{t('gist.sign_in_prompt')}</span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onRequireAuth?.();
                          }}
                          className="min-h-[40px] px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold whitespace-nowrap"
                        >
                          {t('menu.login')}
                        </button>
                      </div>
                    )}
                  </form>
                )}

                {/* Gist Stream */}
                {filteredGists.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-400">{t('gist.empty')}</div>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {filteredGists.map((gist) => {
                      const isFollowing = Boolean(player?.followingIds?.includes(gist.authorId));
                      const isSaved = Boolean(player?.savedGistIds?.includes(gist.id));
                      const canDelete =
                        Boolean(player) &&
                        (gist.authorId === player?.id || player?.role === 'admin');
                      const threadOpen = Boolean(expandedThreads[gist.id]);
                      const totalPollVotes = gist.poll
                        ? gist.poll.options.reduce((s, o) => s + o.voterIds.length, 0)
                        : 0;
                      const catMeta = CATEGORIES.find((c) => c.id === gist.category);

                      return (
                        <article
                          key={gist.id}
                          className="p-4 hover:bg-slate-900/35 transition-colors space-y-3"
                        >
                          {/* Repost Attribution Header */}
                          {gist.repostOf && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-400 pl-12">
                              <Repeat2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>
                                {gist.authorName} reposted @{gist.repostOf.authorUsername}
                              </span>
                            </div>
                          )}

                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedAuthorId(gist.authorId)}
                              className="shrink-0"
                            >
                              <GistAvatar
                                name={gist.authorName}
                                character={gist.authorCharacter}
                                verified={gist.authorVerified}
                                size="md"
                              />
                            </button>

                            <div className="flex-1 min-w-0 space-y-2">
                              {/* Clean Zero-Pill Metadata Line */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedAuthorId(gist.authorId)}
                                      className="font-bold text-sm text-white hover:underline truncate max-w-[180px]"
                                    >
                                      {gist.authorName}
                                    </button>
                                    <span className="text-slate-400 truncate">
                                      @{gist.authorUsername}
                                    </span>
                                    <span className="text-slate-600" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="text-slate-400 whitespace-nowrap">
                                      {t(`city.${gist.cityId}.name`)}
                                    </span>
                                    <span className="text-slate-600" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="text-slate-400 font-mono-num">
                                      {formatRelativeTime(gist.createdAt)}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                                    <span>{catMeta ? t(catMeta.labelKey) : gist.category}</span>
                                    {gist.vibe && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-amber-300/90">{gist.vibe}</span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {player &&
                                    gist.authorId !== player.id &&
                                    !gist.authorId.startsWith('system_') && (
                                      <button
                                        type="button"
                                        onClick={() => handleFollow(gist.authorId)}
                                        className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                                          isFollowing
                                            ? 'bg-slate-800 text-slate-300'
                                            : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                                        }`}
                                      >
                                        {isFollowing ? (
                                          <span className="inline-flex items-center gap-1">
                                            <UserCheck className="w-3 h-3" /> {t('gist.following')}
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1">
                                            <UserPlus className="w-3 h-3" /> {t('gist.follow')}
                                          </span>
                                        )}
                                      </button>
                                    )}
                                  {canDelete ? (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteGist(gist.id)}
                                      title={t('gist.delete')}
                                      className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800/70"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleReportGist(gist.id)}
                                      title={t('gist.report')}
                                      className="p-2 rounded-lg text-slate-500 hover:text-amber-400 hover:bg-slate-800/70"
                                    >
                                      <Flag className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Gist Body */}
                              <p className="text-[15px] text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                                {renderRichText(gist.text)}
                              </p>

                              {/* Attached Photo */}
                              {gist.imageDataUrl && (
                                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-900 max-h-80">
                                  <img
                                    src={gist.imageDataUrl}
                                    alt="Gist visual"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              )}

                              {/* Interactive Poll */}
                              {gist.poll && (
                                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                                  <div className="text-xs font-bold text-white">
                                    {gist.poll.question}
                                  </div>
                                  <div className="space-y-1.5">
                                    {gist.poll.options.map((opt) => {
                                      const voted = Boolean(
                                        player && opt.voterIds.includes(player.id),
                                      );
                                      const pct =
                                        totalPollVotes > 0
                                          ? Math.round((opt.voterIds.length / totalPollVotes) * 100)
                                          : 0;
                                      return (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          onClick={() => handleVote(gist.id, opt.id)}
                                          className={`relative w-full min-h-[38px] px-3 py-2 rounded-lg border text-left text-xs overflow-hidden flex items-center justify-between gap-2 ${
                                            voted
                                              ? 'border-amber-500/70 text-white font-semibold'
                                              : 'border-slate-800 text-slate-200 hover:border-slate-700'
                                          }`}
                                        >
                                          <span
                                            className={`absolute inset-y-0 left-0 ${
                                              voted ? 'bg-amber-500/20' : 'bg-slate-800/70'
                                            }`}
                                            style={{ width: `${pct}%` }}
                                          />
                                          <span className="relative z-10 truncate">{opt.text}</span>
                                          <span className="relative z-10 font-mono-num text-[11px] text-slate-300 shrink-0">
                                            {pct}%
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-mono-num">
                                    {t('gist.votes_count', { count: totalPollVotes })}
                                  </div>
                                </div>
                              )}

                              {/* Reactions & Action Bar */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div className="flex flex-wrap items-center gap-1">
                                  {REACTIONS.map((rx) => {
                                    const list = gist.reactions[rx.key] || [];
                                    const active = Boolean(player && list.includes(player.id));
                                    return (
                                      <button
                                        key={rx.key}
                                        type="button"
                                        onClick={() => handleReact(gist.id, rx.key)}
                                        aria-label={rx.label}
                                        className={`min-h-[36px] px-2.5 rounded-lg text-xs font-mono-num flex items-center gap-1 transition-colors ${
                                          active
                                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 font-bold'
                                            : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 border border-transparent'
                                        }`}
                                      >
                                        <span>{rx.emoji}</span>
                                        {list.length > 0 && <span>{list.length}</span>}
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedThreads((prev) => ({
                                        ...prev,
                                        [gist.id]: !prev[gist.id],
                                      }))
                                    }
                                    className="min-h-[36px] px-2.5 rounded-lg hover:bg-slate-900 text-xs text-slate-300 flex items-center gap-1.5 font-mono-num"
                                  >
                                    <MessageCircle className="w-4 h-4" />
                                    <span>{gist.replies.length}</span>
                                  </button>

                                  {!gist.repostOf && (
                                    <button
                                      type="button"
                                      onClick={() => handleRepost(gist.id)}
                                      className={`min-h-[36px] px-2.5 rounded-lg hover:bg-slate-900 text-xs flex items-center gap-1.5 font-mono-num ${
                                        player && gist.repostedBy.includes(player.id)
                                          ? 'text-emerald-400'
                                          : 'text-slate-300'
                                      }`}
                                    >
                                      <Repeat2 className="w-4 h-4" />
                                      {gist.repostedBy.length > 0 && (
                                        <span>{gist.repostedBy.length}</span>
                                      )}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleBookmark(gist.id)}
                                    aria-label="Bookmark gist"
                                    className={`min-h-[36px] px-2.5 rounded-lg hover:bg-slate-900 text-xs flex items-center ${
                                      isSaved ? 'text-amber-400' : 'text-slate-400'
                                    }`}
                                  >
                                    <Bookmark className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              {/* Expandable Reply Thread */}
                              {threadOpen && (
                                <div className="pt-3 mt-2 border-t border-slate-800/80 space-y-3">
                                  {gist.replies.map((rep) => {
                                    const liked = Boolean(
                                      player && rep.likedBy.includes(player.id),
                                    );
                                    return (
                                      <div key={rep.id} className="flex items-start gap-2.5">
                                        <GistAvatar
                                          name={rep.authorName}
                                          character={rep.authorCharacter}
                                          size="sm"
                                        />
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-1.5 text-xs">
                                            <span className="font-bold text-white">
                                              {rep.authorName}
                                            </span>
                                            <span className="text-slate-400">
                                              @{rep.authorUsername}
                                            </span>
                                            <span className="text-slate-600" aria-hidden="true">
                                              ·
                                            </span>
                                            <span className="text-slate-500 font-mono-num">
                                              {formatRelativeTime(rep.createdAt)}
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">
                                            {rep.text}
                                          </p>
                                          <button
                                            type="button"
                                            onClick={() => handleReplyLike(gist.id, rep.id)}
                                            className={`mt-1 text-[11px] font-mono-num ${
                                              liked
                                                ? 'text-rose-400 font-semibold'
                                                : 'text-slate-400 hover:text-slate-200'
                                            }`}
                                          >
                                            ❤️ {rep.likedBy.length > 0 ? rep.likedBy.length : ''}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}

                                  {player && (
                                    <div className="flex items-center gap-2 pt-1">
                                      <input
                                        type="text"
                                        maxLength={280}
                                        value={replyDrafts[gist.id] || ''}
                                        onChange={(e) =>
                                          setReplyDrafts((prev) => ({
                                            ...prev,
                                            [gist.id]: e.target.value,
                                          }))
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleReplySubmit(gist.id);
                                          }
                                        }}
                                        placeholder={t('gist.reply_placeholder')}
                                        className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleReplySubmit(gist.id)}
                                        className="min-h-[36px] px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        <span>{t('gist.reply_btn')}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </main>

          {/* RIGHT RAIL (Trending Hashtags & Who to Follow on Desktop) */}
          <aside className="hidden lg:block lg:col-span-3 p-5 space-y-6 overflow-y-auto">
            <section className="space-y-3">
              <h2 className="font-display text-sm font-bold text-white">
                {t('gist.trending_title')}
              </h2>
              <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                {trendingTags.length === 0 ? (
                  <div className="p-4 text-xs text-slate-400">No trending hashtags yet.</div>
                ) : (
                  trendingTags.map((item) => (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => setActiveTag(item.tag)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-900 transition-colors"
                    >
                      <span className="text-xs font-semibold text-amber-400">#{item.tag}</span>
                      <span className="text-[11px] font-mono-num text-slate-400">
                        {t('gist.posts_count', { count: item.count })}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-sm font-bold text-white">
                {t('gist.who_to_follow')}
              </h2>
              <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
                {suggestedProfiles.length === 0 ? (
                  <div className="p-4 text-xs text-slate-400">More citizens joining soon.</div>
                ) : (
                  suggestedProfiles.map((prof) => {
                    const isFollowing = Boolean(player?.followingIds?.includes(prof.id));
                    return (
                      <div key={prof.id} className="p-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedAuthorId(prof.id)}
                          className="flex items-center gap-2.5 min-w-0 text-left"
                        >
                          <GistAvatar
                            name={prof.characterName}
                            character={prof.character}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {prof.characterName}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              @{prof.username} · {t(`city.${prof.cityId}.name`)}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFollow(prof.id)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            isFollowing
                              ? 'bg-slate-800 text-slate-300'
                              : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {isFollowing ? t('gist.following') : t('gist.follow')}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </aside>
        </div>
      </div>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-slate-950/95 border-t border-slate-800 grid grid-cols-4 items-center">
        {(
          [
            { id: 'feed', icon: Flame, label: t('gist.feed_hot') },
            { id: 'explore', icon: Compass, label: t('gist.feed_explore') },
            { id: 'saved', icon: Bookmark, label: t('gist.feed_saved') },
            { id: 'profile', icon: User, label: 'Profile' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                active ? 'text-amber-400 font-semibold' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Author Profile Modal */}
      {selectedAuthorId && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[84vh] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-white">
                {selectedProfile?.characterName ||
                  gists.find((g) => g.authorId === selectedAuthorId)?.authorName ||
                  'Congo Gist Profile'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedAuthorId(null)}
                className="min-h-[36px] px-3 rounded-lg bg-slate-800 text-xs text-slate-200"
              >
                {t('common.close')}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {selectedProfile && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <GistAvatar
                        name={selectedProfile.characterName}
                        character={selectedProfile.character}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <div className="font-display text-base font-bold text-white truncate">
                          {selectedProfile.characterName}
                        </div>
                        <div className="text-xs text-slate-400">
                          @{selectedProfile.username} · {t(`city.${selectedProfile.cityId}.name`)}
                        </div>
                        <div className="text-xs text-amber-400 font-mono-num mt-1">
                          {t('gist.followers_count', { count: selectedProfile.followersCount || 0 })}{' '}
                          · {formatCDF(selectedProfile.netWorthCDF)}
                        </div>
                      </div>
                    </div>
                    {player && selectedProfile.id !== player.id && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleFollow(selectedProfile.id)}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-bold ${
                            player.followingIds?.includes(selectedProfile.id)
                              ? 'bg-slate-800 text-slate-200'
                              : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {player.followingIds?.includes(selectedProfile.id)
                            ? t('gist.following')
                            : t('gist.follow')}
                        </button>
                        {selectedProfile.online && onWavePlayer && (
                          <button
                            type="button"
                            onClick={() => {
                              onWavePlayer(selectedProfile.id);
                              setSelectedAuthorId(null);
                              onClose();
                            }}
                            className="min-h-[38px] px-2.5 rounded-lg bg-slate-800 text-xs text-slate-200"
                          >
                            👋
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {selectedProfile.gistBio && (
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {selectedProfile.gistBio}
                    </p>
                  )}
                </div>
              )}

              <div className="divide-y divide-slate-800 border-t border-slate-800">
                {selectedAuthorGists.map((g) => (
                  <div key={g.id} className="py-3 space-y-1">
                    <div className="text-[11px] text-slate-400 font-mono-num">
                      {formatRelativeTime(g.createdAt)} · {t(`city.${g.cityId}.name`)}
                    </div>
                    <p className="text-xs text-slate-100 leading-relaxed">{g.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
