import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FOOTBALL_CLUBS,
  FOOTBALL_LEAGUES,
  FOOTBALL_STAKE_CHIPS,
  MAX_FOOTBALL_STAKE_CDF,
  MIN_FOOTBALL_STAKE_CDF,
  getClubById,
} from '../shared/footballData';
import { formatCDF } from '../shared/gameData';
import type {
  FootballFixture,
  FootballLeagueId,
  FootballLeagueState,
  FootballPickType,
  PlayerProfile,
} from '../shared/types';
import ClubLogo from './ClubLogo';

type FootballTab = 'fixtures' | 'slips' | 'results' | 'clubs';
type LeagueFilter = 'all' | FootballLeagueId;
type SlipFilter = 'all' | 'pending' | 'settled';

interface SelectedSlipDraft {
  fixture: FootballFixture;
  pick: FootballPickType;
  pickLabel: string;
  odds: number;
}

interface FootballPredictionsAppProps {
  player: PlayerProfile;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

function formatCountdown(kickoffAt: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((kickoffAt - nowMs) / 1000));
  if (diffSec <= 0) return 'Kickoff now';
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `Starts in ${hrs}h ${mins % 60}m`;
  }
  return mins > 0 ? `Starts in ${mins}m ${String(secs).padStart(2, '0')}s` : `Starts in ${secs}s`;
}

function formatShortTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

export default function FootballPredictionsApp({
  player,
  apiCall,
  onBackHome,
  onToast,
}: FootballPredictionsAppProps) {
  const [tab, setTab] = useState<FootballTab>('fixtures');
  const [leagueFilter, setLeagueFilter] = useState<LeagueFilter>('all');
  const [slipFilter, setSlipFilter] = useState<SlipFilter>('all');
  const [league, setLeague] = useState<FootballLeagueState | null>(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draft, setDraft] = useState<SelectedSlipDraft | null>(null);
  const [stakeInput, setStakeInput] = useState<number>(10_000);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchLeagueState = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const res = await apiCall('/api/football/state', undefined, 'GET');
      if (res?.ok && res.data?.league) {
        setLeague(res.data.league as FootballLeagueState);
      }
      if (!silent) setLoading(false);
    },
    [apiCall],
  );

  useEffect(() => {
    void fetchLeagueState(false);
  }, [fetchLeagueState]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Poll gently while open if any scheduled fixture has reached kickoff
  useEffect(() => {
    if (!league) return;
    const due = league.fixtures.some((f) => f.status === 'scheduled' && nowMs >= f.kickoffAt);
    if (!due) return;
    const timeout = window.setTimeout(() => {
      void fetchLeagueState(true);
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [league, nowMs, fetchLeagueState]);

  const predictions = player.footballPredictions || [];
  const stats = player.footballStats || {
    totalPredictions: 0,
    wins: 0,
    losses: 0,
    totalStakedCDF: 0,
    totalWonCDF: 0,
    currentStreak: 0,
  };
  const pendingCount = predictions.filter((p) => p.status === 'pending').length;

  const scheduledFixtures = useMemo(() => {
    const list = (league?.fixtures || []).filter((f) => f.status === 'scheduled');
    if (leagueFilter === 'all') return list;
    return list.filter((f) => f.league === leagueFilter);
  }, [league, leagueFilter]);

  const finishedFixtures = useMemo(() => {
    return [...(league?.fixtures || [])]
      .filter((f) => f.status === 'finished' && f.result)
      .sort((a, b) => (b.result?.settledAt || 0) - (a.result?.settledAt || 0));
  }, [league]);

  const filteredSlips = useMemo(() => {
    if (slipFilter === 'pending') return predictions.filter((p) => p.status === 'pending');
    if (slipFilter === 'settled') return predictions.filter((p) => p.status !== 'pending');
    return predictions;
  }, [predictions, slipFilter]);

  const standingsList = useMemo(() => {
    const map = league?.standings || {};
    return FOOTBALL_CLUBS.map((club) => {
      const s = map[club.id] || {
        clubId: club.id,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
        form: [] as ('W' | 'D' | 'L')[],
      };
      return { club, ...s, gd: s.gf - s.ga };
    }).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
  }, [league]);

  const openPickSlip = (fixture: FootballFixture, pick: FootballPickType) => {
    const home = getClubById(fixture.homeClubId);
    const away = getClubById(fixture.awayClubId);
    const pickLabel =
      pick === 'home'
        ? `${home.name} Win`
        : pick === 'away'
          ? `${away.name} Win`
          : pick === 'draw'
            ? 'Draw (X)'
            : 'Over 2.5 Goals';
    const odds = fixture.odds[pick];
    setDraft({ fixture, pick, pickLabel, odds });
  };

  const handleConfirmPrediction = async () => {
    if (!draft || submitting) return;
    const cleanStake = Math.floor(Number(stakeInput) || 0);
    if (cleanStake < MIN_FOOTBALL_STAKE_CDF || cleanStake > MAX_FOOTBALL_STAKE_CDF) {
      onToast(
        `⚠️ Virtual stake must be ${MIN_FOOTBALL_STAKE_CDF.toLocaleString('en-US')} – ${MAX_FOOTBALL_STAKE_CDF.toLocaleString('en-US')} CDF`,
      );
      return;
    }
    if (player.balanceCDF < cleanStake) {
      onToast('⚠️ Not enough virtual CDF balance');
      return;
    }

    setSubmitting(true);
    const res = await apiCall('/api/football/predict', {
      fixtureId: draft.fixture.id,
      pick: draft.pick,
      stakeCDF: cleanStake,
    });
    setSubmitting(false);

    if (res?.ok) {
      if (res.data?.league) setLeague(res.data.league as FootballLeagueState);
      onToast(
        `⚽ Prediction locked: ${draft.pickLabel} (${cleanStake.toLocaleString('en-US')} CDF @ ${draft.odds.toFixed(2)})`,
      );
      setDraft(null);
    }
  };

  const handleSimulateMatchday = async () => {
    if (simulating) return;
    setSimulating(true);
    const res = await apiCall('/api/football/simulate', {});
    setSimulating(false);

    if (res?.ok && res.data?.league) {
      setLeague(res.data.league as FootballLeagueState);
      setDraft(null);
      const updatedPlayer = res.data.player as PlayerProfile | undefined;
      const newWins =
        (updatedPlayer?.footballStats?.wins || 0) - (player.footballStats?.wins || 0);
      if (newWins > 0) {
        onToast(`🏆 Matchday settled! ${newWins} prediction(s) won — rewards credited!`);
      } else {
        onToast('⚽ Matchday full-time results are in! Check Results & My Slips.');
      }
      setTab('results');
    }
  };

  const potentialReturn = draft ? Math.round((Number(stakeInput) || 0) * draft.odds) : 0;

  return (
    <div className="flex flex-col h-full bg-[#070d18] text-slate-100 select-none">
      {/* Compact Sports App Top Bar */}
      <header className="h-[52px] px-2.5 bg-[#0b1322] border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Return to phone home"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-400 hover:bg-slate-800/80 active:scale-95 transition-transform text-sm font-bold"
        >
          ◀
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="shrink-0"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" fill="#10b981" />
            <path
              d="M12 6.2L15.4 8.7L14.1 12.7H9.9L8.6 8.7L12 6.2Z"
              fill="#07120e"
            />
            <path
              d="M12 2V6.2M15.4 8.7L20.5 7M14.1 12.7L17.5 18.5M9.9 12.7L6.5 18.5M8.6 8.7L3.5 7"
              stroke="#07120e"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <div className="min-w-0">
            <h2 className="text-[12px] font-extrabold tracking-tight text-white truncate leading-tight">
              FOOTBALL PREDICTIONS
            </h2>
            <p className="text-[10px] text-slate-400 truncate leading-tight">
              Virtual CDF Sportsbook Sim
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchLeagueState(false)}
          aria-label="Refresh fixtures"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/80 active:scale-95 transition-transform text-base font-bold"
        >
          ↻
        </button>
      </header>

      {/* Live Virtual CDF Balance & Stats Strip */}
      <div className="px-3.5 py-2.5 bg-[#0e172a] border-b border-slate-800/80 grid grid-cols-3 gap-2 shrink-0">
        <div>
          <div className="text-[10px] text-slate-400">Virtual Balance</div>
          <div className="text-xs font-bold text-amber-400 font-mono tabular-nums truncate">
            {formatCDF(player.balanceCDF)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Rewards Won</div>
          <div className="text-xs font-bold text-emerald-400 font-mono tabular-nums truncate">
            {formatCDF(stats.totalWonCDF)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-slate-400">Record</div>
          <div className="text-xs font-bold text-slate-100 font-mono tabular-nums">
            {stats.wins}W-{stats.losses}L
            {stats.currentStreak >= 2 ? ` · ${stats.currentStreak}🔥` : ''}
          </div>
        </div>
      </div>

      {/* Scrollable Sports App Body */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {/* FIXTURES TAB */}
        {tab === 'fixtures' && (
          <>
            {/* Segmented League Filter */}
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#0d1526] border border-slate-800/80 rounded-xl">
              {(
                [
                  { id: 'all', label: 'All' },
                  ...FOOTBALL_LEAGUES.map((l) => ({ id: l.id, label: l.shortLabel })),
                ] as { id: LeagueFilter; label: string }[]
              ).map((item) => {
                const active = leagueFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLeagueFilter(item.id)}
                    className={`min-h-[36px] px-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Matchday Banner & Instant Sim Trigger */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="text-[11px] text-slate-300">
                <span className="font-bold text-white">Matchday {league?.matchday || 2}</span>
                <span className="mx-1.5 text-slate-600">·</span>
                <span>{scheduledFixtures.length} fixtures</span>
              </div>
              <button
                type="button"
                disabled={simulating || !league}
                onClick={handleSimulateMatchday}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-[11px] font-bold whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
              >
                {simulating ? 'Simulating...' : 'Play Matchday ⚽'}
              </button>
            </div>

            {loading && !league ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading matchday schedule & odds...
              </div>
            ) : scheduledFixtures.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#0e172a] border border-slate-800 text-center space-y-2">
                <div className="text-xs font-semibold text-slate-200">
                  No scheduled matches in this filter.
                </div>
                <button
                  type="button"
                  onClick={() => setLeagueFilter('all')}
                  className="min-h-[40px] px-4 rounded-xl bg-slate-800 text-xs font-semibold text-white"
                >
                  Show All Leagues
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {scheduledFixtures.map((fix) => {
                  const home = getClubById(fix.homeClubId);
                  const away = getClubById(fix.awayClubId);
                  const homeStand = league?.standings?.[home.id];
                  const awayStand = league?.standings?.[away.id];
                  const userSlipsOnMatch = predictions.filter(
                    (p) => p.fixtureId === fix.id && p.status === 'pending',
                  );

                  return (
                    <article
                      key={fix.id}
                      className="p-3 rounded-2xl bg-[#0e172a] border border-slate-800/90 space-y-2.5"
                    >
                      {/* Unboxed clean match metadata */}
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span className="truncate">
                          {fix.leagueLabel} · {fix.venue}
                        </span>
                        <span className="font-mono tabular-nums text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                          {formatCountdown(fix.kickoffAt, nowMs)}
                        </span>
                      </div>

                      {/* Teams Matchup Header */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <ClubLogo club={home} size={32} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {home.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                              ATK {home.attack} ·{' '}
                              {homeStand?.form?.length ? homeStand.form.slice(0, 3).join('') : 'NEW'}
                            </div>
                          </div>
                        </div>

                        <div className="text-[10px] font-bold text-slate-500 px-1">VS</div>

                        <div className="flex items-center justify-end gap-2 min-w-0 text-right">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {away.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                              ATK {away.attack} ·{' '}
                              {awayStand?.form?.length ? awayStand.form.slice(0, 3).join('') : 'NEW'}
                            </div>
                          </div>
                          <ClubLogo club={away} size={32} />
                        </div>
                      </div>

                      {/* Interactive 1 / X / 2 / Over 2.5 Odds Row */}
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            { pick: 'home', label: '1', odd: fix.odds.home },
                            { pick: 'draw', label: 'X', odd: fix.odds.draw },
                            { pick: 'away', label: '2', odd: fix.odds.away },
                            { pick: 'over25', label: 'O2.5', odd: fix.odds.over25 },
                          ] as { pick: FootballPickType; label: string; odd: number }[]
                        ).map((opt) => {
                          const isSelected =
                            draft?.fixture.id === fix.id && draft?.pick === opt.pick;
                          const alreadyBacked = userSlipsOnMatch.some((s) => s.pick === opt.pick);
                          return (
                            <button
                              key={opt.pick}
                              type="button"
                              onClick={() => openPickSlip(fix, opt.pick)}
                              className={`min-h-[44px] px-1.5 py-1.5 rounded-xl border flex flex-col items-center justify-center transition-colors active:scale-95 ${
                                isSelected
                                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                  : alreadyBacked
                                    ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                                    : 'bg-[#080e1a] border-slate-800 hover:border-slate-600 text-slate-200'
                              }`}
                            >
                              <span
                                className={`text-[10px] font-semibold ${
                                  isSelected ? 'text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {opt.label}
                              </span>
                              <span className="text-xs font-extrabold font-mono tabular-nums">
                                {opt.odd.toFixed(2)}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {userSlipsOnMatch.length > 0 && (
                        <div className="text-[10px] text-amber-300 font-medium">
                          🎫 {userSlipsOnMatch.length} active prediction(s) on this match
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <p className="text-[10px] text-center text-slate-500 pt-1">
              Virtual CONGO LIFE CDF coins only · Simulated sports fixtures & odds
            </p>
          </>
        )}

        {/* MY SLIPS / PREDICTION HISTORY TAB */}
        {tab === 'slips' && (
          <>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#0d1526] border border-slate-800/80 rounded-xl">
              {(
                [
                  { id: 'all', label: `All (${predictions.length})` },
                  { id: 'pending', label: `Pending (${pendingCount})` },
                  { id: 'settled', label: `Settled (${predictions.length - pendingCount})` },
                ] as { id: SlipFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSlipFilter(item.id)}
                  className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                    slipFilter === item.id
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {filteredSlips.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#0e172a] border border-slate-800 text-center space-y-2.5">
                <div className="text-2xl">🎫</div>
                <div className="text-xs font-semibold text-slate-200">
                  No predictions in this list yet.
                </div>
                <p className="text-[11px] text-slate-400">
                  Pick any match odd in Fixtures to place a virtual CDF prediction.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('fixtures')}
                  className="min-h-[42px] px-4 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
                >
                  Browse Fixtures ⚽
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredSlips.map((slip) => {
                  const home = getClubById(slip.homeClubId);
                  const away = getClubById(slip.awayClubId);
                  const isWon = slip.status === 'won';
                  const isLost = slip.status === 'lost';
                  return (
                    <div
                      key={slip.id}
                      className="p-3 rounded-2xl bg-[#0e172a] border border-slate-800/90 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span className="truncate">
                          {slip.leagueLabel} · MD {slip.matchday} · {formatShortTime(slip.placedAt)}
                        </span>
                        <span
                          className={`font-bold whitespace-nowrap ${
                            isWon
                              ? 'text-emerald-400'
                              : isLost
                                ? 'text-rose-400'
                                : 'text-amber-300'
                          }`}
                        >
                          {isWon ? '✅ Won' : isLost ? '✖ Lost' : '⏳ Pending'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ClubLogo club={home} size={22} />
                          <span className="text-xs font-bold text-white truncate">
                            {home.shortName} vs {away.shortName}
                          </span>
                          <ClubLogo club={away} size={22} />
                        </div>
                        {typeof slip.homeGoals === 'number' && typeof slip.awayGoals === 'number' && (
                          <span className="text-xs font-extrabold font-mono tabular-nums text-slate-100">
                            FT {slip.homeGoals} - {slip.awayGoals}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/70 text-[11px]">
                        <div className="text-slate-200 font-semibold truncate">
                          Pick: {slip.pickLabel}{' '}
                          <span className="font-mono tabular-nums text-emerald-400">
                            @{slip.odds.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-slate-400">
                          Stake: <strong className="text-slate-200">{formatCDF(slip.stakeCDF)}</strong>
                        </span>
                        <span className={isWon ? 'text-emerald-400 font-bold' : 'text-amber-300 font-semibold'}>
                          {isWon
                            ? `Reward: +${formatCDF(slip.payoutCDF)}`
                            : isLost
                              ? 'Reward: 0 CDF'
                              : `Est: ${formatCDF(slip.potentialPayoutCDF)}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* RESULTS TAB */}
        {tab === 'results' && (
          <div className="space-y-2.5">
            {finishedFixtures.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#0e172a] border border-slate-800 text-center text-xs text-slate-400">
                No completed matches yet. Tap Play Matchday in Fixtures!
              </div>
            ) : (
              finishedFixtures.map((fix) => {
                const home = getClubById(fix.homeClubId);
                const away = getClubById(fix.awayClubId);
                const res = fix.result!;
                const myMatchSlips = predictions.filter((p) => p.fixtureId === fix.id);
                const matchWonCDF = myMatchSlips
                  .filter((p) => p.status === 'won')
                  .reduce((sum, p) => sum + p.payoutCDF, 0);

                return (
                  <div
                    key={fix.id}
                    className="p-3 rounded-2xl bg-[#0e172a] border border-slate-800/90 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>
                        {fix.leagueLabel} · MD {fix.matchday}
                      </span>
                      <span className="font-semibold text-slate-300">Full Time</span>
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubLogo club={home} size={28} />
                        <span
                          className={`text-xs truncate ${
                            res.winner === 'home' ? 'font-extrabold text-white' : 'font-medium text-slate-300'
                          }`}
                        >
                          {home.name}
                        </span>
                      </div>

                      <div className="px-2.5 py-1 rounded-lg bg-[#080e1a] border border-slate-800 font-mono tabular-nums text-sm font-extrabold text-white whitespace-nowrap">
                        {res.homeGoals} - {res.awayGoals}
                      </div>

                      <div className="flex items-center justify-end gap-2 min-w-0 text-right">
                        <span
                          className={`text-xs truncate ${
                            res.winner === 'away' ? 'font-extrabold text-white' : 'font-medium text-slate-300'
                          }`}
                        >
                          {away.name}
                        </span>
                        <ClubLogo club={away} size={28} />
                      </div>
                    </div>

                    {res.scorers.length > 0 && (
                      <div className="text-[10px] text-slate-400 leading-snug">
                        ⚽ {res.scorers.join(' · ')}
                      </div>
                    )}

                    {myMatchSlips.length > 0 && (
                      <div
                        className={`text-[11px] font-semibold pt-1 border-t border-slate-800/70 ${
                          matchWonCDF > 0 ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {matchWonCDF > 0
                          ? `🏆 Your prediction won +${formatCDF(matchWonCDF)}!`
                          : `🎫 You placed ${myMatchSlips.length} slip(s) on this fixture`}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* CLUBS & LEAGUE STANDINGS TAB */}
        {tab === 'clubs' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#0e172a] border border-slate-800 overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-white">Club Standings</span>
                <span className="text-[10px] text-slate-400">DRC & Continental</span>
              </div>
              <div className="divide-y divide-slate-800/70">
                <div className="grid grid-cols-[20px_1fr_26px_26px_30px_32px] gap-1.5 px-3 py-1.5 text-[10px] text-slate-400 font-semibold">
                  <span>#</span>
                  <span>Club</span>
                  <span className="text-center">P</span>
                  <span className="text-center">W</span>
                  <span className="text-center">GD</span>
                  <span className="text-right">PTS</span>
                </div>
                {standingsList.map((row, idx) => (
                  <div
                    key={row.club.id}
                    className="grid grid-cols-[20px_1fr_26px_26px_30px_32px] gap-1.5 items-center px-3 py-2 text-[11px]"
                  >
                    <span className="font-mono tabular-nums text-slate-400">{idx + 1}</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <ClubLogo club={row.club} size={22} />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{row.club.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {row.club.city} · ATK {row.club.attack}
                        </div>
                      </div>
                    </div>
                    <span className="text-center font-mono tabular-nums text-slate-300">
                      {row.played}
                    </span>
                    <span className="text-center font-mono tabular-nums text-slate-300">
                      {row.won}
                    </span>
                    <span className="text-center font-mono tabular-nums text-slate-400">
                      {row.gd > 0 ? `+${row.gd}` : row.gd}
                    </span>
                    <span className="text-right font-mono tabular-nums font-extrabold text-emerald-400">
                      {row.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Prediction Slip Bottom Sheet */}
      {draft && tab === 'fixtures' && (
        <div className="p-3 bg-[#0f1a2e] border-t border-emerald-500/40 rounded-t-2xl space-y-2.5 shrink-0 shadow-2xl">
          <div className="w-9 h-1 bg-slate-600 rounded-full mx-auto" />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] text-emerald-400 font-semibold">Prediction Slip</div>
              <div className="text-xs font-bold text-white truncate">{draft.pickLabel}</div>
              <div className="text-[10px] text-slate-400 truncate">
                {getClubById(draft.fixture.homeClubId).shortName} vs{' '}
                {getClubById(draft.fixture.awayClubId).shortName} · Odds{' '}
                <span className="font-mono tabular-nums text-emerald-300 font-bold">
                  {draft.odds.toFixed(2)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDraft(null)}
              aria-label="Close prediction slip"
              className="min-w-[36px] min-h-[36px] rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-bold shrink-0"
            >
              ✕
            </button>
          </div>

          {/* Quick Virtual CDF Chips */}
          <div className="grid grid-cols-6 gap-1">
            {FOOTBALL_STAKE_CHIPS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setStakeInput(amt)}
                className={`min-h-[34px] rounded-lg text-[10px] font-mono tabular-nums font-bold ${
                  stakeInput === amt
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {amt >= 1000 ? `${amt / 1000}K` : amt}
              </button>
            ))}
          </div>

          {/* Custom Stake Input + Potential Reward */}
          <div className="grid grid-cols-2 gap-2 items-center">
            <label className="block">
              <span className="sr-only">Stake in CDF</span>
              <input
                type="number"
                min={MIN_FOOTBALL_STAKE_CDF}
                max={MAX_FOOTBALL_STAKE_CDF}
                step={1000}
                value={stakeInput}
                onChange={(e) => setStakeInput(Math.max(0, Number(e.target.value)))}
                className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#070d18] border border-slate-700 text-xs font-mono tabular-nums text-white"
              />
            </label>
            <div className="text-right">
              <div className="text-[10px] text-slate-400">Potential Reward</div>
              <div className="text-xs font-extrabold font-mono tabular-nums text-emerald-400">
                {formatCDF(potentialReturn)}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting || player.balanceCDF < stakeInput || stakeInput < MIN_FOOTBALL_STAKE_CDF}
            onClick={handleConfirmPrediction}
            className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-extrabold whitespace-nowrap active:scale-[0.98] transition-transform"
          >
            {submitting
              ? 'Placing Prediction...'
              : player.balanceCDF < stakeInput
                ? 'Insufficient Virtual CDF'
                : `Predict ${formatCDF(stakeInput)} → Win ${formatCDF(potentialReturn)}`}
          </button>
        </div>
      )}

      {/* Bottom In-App Thumb Navigation Bar */}
      <nav
        aria-label="Football Predictions sections"
        className="h-14 px-2 bg-[#0b1322] border-t border-slate-800/90 grid grid-cols-4 gap-1 items-center shrink-0"
      >
        {(
          [
            { id: 'fixtures', icon: '⚽', label: 'Fixtures' },
            { id: 'slips', icon: '🎫', label: pendingCount > 0 ? `Slips (${pendingCount})` : 'My Slips' },
            { id: 'results', icon: '📊', label: 'Results' },
            { id: 'clubs', icon: '🛡️', label: 'Clubs' },
          ] as { id: FootballTab; icon: string; label: string }[]
        ).map((nav) => {
          const active = tab === nav.id;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => setTab(nav.id)}
              className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="text-sm leading-none">{nav.icon}</span>
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {nav.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
