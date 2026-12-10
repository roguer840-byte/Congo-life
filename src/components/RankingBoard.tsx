import { useMemo, useState } from 'react';
import { formatCDF } from '../shared/gameData';
import type { PlayerProfile, PublicPlayerSummary, RankingCategory } from '../shared/types';

interface RankingBoardProps {
  variant: 'modal' | 'phone';
  player: PlayerProfile;
  entries: PublicPlayerSummary[];
  t: (key: string, vars?: Record<string, string | number>) => string;
}

function getMetric(rp: PublicPlayerSummary, cat: RankingCategory): number {
  switch (cat) {
    case 'wealth':
      return rp.netWorthCDF || 0;
    case 'earnings':
      return rp.totalEarnedCDF || 0;
    case 'reputation':
      return rp.reputation || 0;
    case 'shifts':
      return rp.shiftsCompleted || 0;
    case 'empire':
      return (rp.businessCount || 0) * 3 + (rp.propertyCount || 0) * 2 + (rp.vehicleCount || 0);
  }
}

export default function RankingBoard({ variant, player, entries, t }: RankingBoardProps) {
  const [category, setCategory] = useState<RankingCategory>('wealth');
  const [cityFilter, setCityFilter] = useState<'all' | 'current'>('all');

  const isPhone = variant === 'phone';

  const ranked = useMemo(() => {
    const filtered =
      cityFilter === 'current'
        ? entries.filter((e) => e.cityId === player.cityId)
        : entries;
    return [...filtered].sort((a, b) => {
      const diff = getMetric(b, category) - getMetric(a, category);
      if (diff !== 0) return diff;
      return (b.netWorthCDF || 0) - (a.netWorthCDF || 0);
    });
  }, [entries, cityFilter, player.cityId, category]);

  const myIndex = ranked.findIndex((r) => r.id === player.id);
  const myEntry = myIndex >= 0 ? ranked[myIndex] : null;
  const aheadEntry = myIndex > 0 ? ranked[myIndex - 1] : null;

  const formatScore = (rp: PublicPlayerSummary): string => {
    switch (category) {
      case 'wealth':
        return formatCDF(rp.netWorthCDF || 0);
      case 'earnings':
        return formatCDF(rp.totalEarnedCDF || 0);
      case 'reputation':
        return `⭐ ${(rp.reputation || 0).toLocaleString('en-US')}`;
      case 'shifts':
        return t('rank.shifts_val', { count: rp.shiftsCompleted || 0 });
      case 'empire':
        return t('rank.empire_val', {
          biz: rp.businessCount || 0,
          veh: rp.vehicleCount || 0,
          home: rp.propertyCount || 0,
        });
    }
  };

  const formatGap = (gap: number): string => {
    if (category === 'wealth' || category === 'earnings') return formatCDF(gap);
    if (category === 'reputation') return `⭐ ${gap}`;
    if (category === 'shifts') return `${gap}`;
    return `${gap} pts`;
  };

  const categories: { id: RankingCategory; labelKey: string }[] = [
    { id: 'wealth', labelKey: 'rank.cat_wealth' },
    { id: 'earnings', labelKey: 'rank.cat_earnings' },
    { id: 'reputation', labelKey: 'rank.cat_reputation' },
    { id: 'shifts', labelKey: 'rank.cat_shifts' },
    { id: 'empire', labelKey: 'rank.cat_empire' },
  ];

  const medals = ['🥇', '🥈', '🥉'];
  const podium = ranked.slice(0, 3);

  return (
    <div className="space-y-3">
      {/* Category Switcher + City Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                category === c.id
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              {t(c.labelKey)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => setCityFilter('all')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
              cityFilter === 'all' ? 'bg-sky-600 text-white' : 'text-slate-300'
            }`}
          >
            {t('rank.all_cities')}
          </button>
          <button
            type="button"
            onClick={() => setCityFilter('current')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
              cityFilter === 'current' ? 'bg-sky-600 text-white' : 'text-slate-300'
            }`}
          >
            {t('rank.city_only', { city: t(`city.${player.cityId}.name`) })}
          </button>
        </div>
      </div>

      {/* Personal Rank Standing Card */}
      {myEntry && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-amber-300 uppercase tracking-wide">
              {t('rank.your_rank')}
            </div>
            <div className="text-sm font-extrabold text-white">
              {myIndex < 3 ? `${medals[myIndex]} ` : '🏆 '}
              {t('rank.rank_of', { rank: myIndex + 1, total: ranked.length })}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              {myIndex === 0
                ? t('rank.top_leader')
                : aheadEntry
                  ? t('rank.next_ahead', {
                      gap: formatGap(Math.max(1, getMetric(aheadEntry, category) - getMetric(myEntry, category) + 1)),
                      next: myIndex,
                    })
                  : ''}
            </div>
          </div>
          <div className="text-right font-mono-num">
            <div className="text-xs font-bold text-amber-300">{formatScore(myEntry)}</div>
            <div className="text-[10px] text-slate-400">{t(`city.${myEntry.cityId}.name`)}</div>
          </div>
        </div>
      )}

      {/* Top 3 Podium */}
      {!isPhone && podium.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {podium.map((rp, idx) => {
            const isSelf = rp.id === player.id;
            const cardColors = [
              'bg-amber-500/15 border-amber-400/70',
              'bg-slate-800/80 border-slate-400/50',
              'bg-orange-950/50 border-orange-500/50',
            ][idx];
            return (
              <div
                key={`pod_${rp.id}`}
                className={`p-3 rounded-xl border ${cardColors} space-y-1`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg leading-none">{medals[idx]}</span>
                  <span className="text-[10px] text-slate-300">
                    {rp.online ? `🟢 ${t('common.online')}` : `⚪ ${t('common.offline')}`}
                  </span>
                </div>
                <div className="font-bold text-sm text-white truncate">
                  {rp.characterName} {isSelf ? `(${t('common.you')})` : ''}
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {t(`city.${rp.cityId}.name`)} ·{' '}
                  {rp.jobId ? t(`job.${rp.jobId}.title`) : t('rank.unemployed')}
                </div>
                <div className="font-mono-num text-xs font-extrabold text-emerald-300 pt-1">
                  {formatScore(rp)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Ranked List */}
      {ranked.length === 0 ? (
        <div className="p-6 text-center rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
          {t('rank.empty')}
        </div>
      ) : (
        <div className="space-y-1.5">
          {ranked.map((rp, idx) => {
            const isSelf = rp.id === player.id;
            return (
              <div
                key={rp.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                  isSelf
                    ? 'bg-amber-500/15 border-amber-400/70'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono-num text-xs font-extrabold text-amber-400 w-8 shrink-0 text-center">
                    {idx < 3 ? medals[idx] : `#${idx + 1}`}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-xs sm:text-sm text-white truncate flex items-center gap-1.5">
                      <span className="truncate">
                        {rp.characterName} {isSelf ? `(${t('common.you')})` : ''}
                      </span>
                      <span className="text-[10px] shrink-0">
                        {rp.online ? '🟢' : '⚪'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {t(`city.${rp.cityId}.name`)} ·{' '}
                      {rp.jobId ? t(`job.${rp.jobId}.title`) : t('rank.unemployed')} · ⭐ {rp.reputation}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-xs sm:text-sm font-bold text-emerald-400 shrink-0 text-right">
                  {formatScore(rp)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
