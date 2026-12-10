import { useState } from 'react';
import {
  BUILDING_MATERIALS,
  BUSINESS_TYPES,
  CITIES,
  JOBS,
  MISSIONS,
  PROPERTIES,
  SHIFT_DURATION_MS,
  SHOP_ITEMS,
  SKY_CHARTER_ROUTES,
  VEHICLES,
  formatCDF,
  formatDuration,
  formatShiftHour,
  formatWorkDaysLabel,
  getAcceptedWorkBuildings,
  getClientCalendarInfo,
} from '../shared/gameData';
import type {
  BuildingMaterialId,
  CityId,
  PlayerProfile,
  PublicPlayerSummary,
  RideTierId,
  WorldEnvironmentState,
} from '../shared/types';
import CityMapView from './CityMapView';

export type ModalTab =
  | null
  | 'world'
  | 'jobs'
  | 'businesses'
  | 'housing'
  | 'vehicles'
  | 'inventory'
  | 'missions'
  | 'rankings'
  | 'tutorial'
  | 'multiplayer'
  | 'chat'
  | 'gist'
  | 'settings'
  | 'notifications'
  | 'admin';

interface GameModalsProps {
  activeTab: ModalTab;
  player: PlayerProfile;
  world: WorldEnvironmentState;
  remotePlayers?: PublicPlayerSummary[];
  insidePropertyId: string | null;
  shiftRemainingMs?: number;
  calendarInfo?: { hour: number; dayOfWeek: number; dateKey: string };
  t: (key: string, vars?: Record<string, string | number>) => string;
  onClose: () => void;
  apiCall: (path: string, body?: unknown) => Promise<any>;
  onToggleDrive: (force?: boolean) => void;
  onLaunchPrivateJet?: () => void;
  onLaunchBoat?: (vehicleId?: string) => void;
  onSendPartyInvite?: (propertyId?: string) => Promise<void>;
  onEnterHouse: (propertyId: string) => void;
  onExitHouse: () => void;
  onOpenHouseDesigner?: (propertyId?: string) => void;
  onNavigateToWorkplace?: (jobId?: string) => void;
  onRequestRide?: (destId: string, tierId?: RideTierId) => void;
  onToast: (msg: string) => void;
}

export default function GameModals({
  activeTab,
  player,
  world,
  remotePlayers = [],
  insidePropertyId,
  shiftRemainingMs = 0,
  calendarInfo,
  t,
  onClose,
  apiCall,
  onToggleDrive,
  onLaunchPrivateJet,
  onLaunchBoat,
  onSendPartyInvite,
  onEnterHouse,
  onExitHouse,
  onOpenHouseDesigner,
  onNavigateToWorkplace,
  onRequestRide,
  onToast,
}: GameModalsProps) {
  const cal = calendarInfo || getClientCalendarInfo('local');
  const hasPrivateJet = player.vehicles.some((v) => v.modelId === 'private_jet');
  const [bizTab, setBizTab] = useState<'owned' | 'new'>('owned');
  const [bizName, setBizName] = useState('');
  const [bizCoop, setBizCoop] = useState(false);
  const [vehTab, setVehTab] = useState<'garage' | 'showroom'>('garage');
  const [vehColors, setVehColors] = useState<Record<string, string>>({});
  const [invTab, setInvTab] = useState<'bag' | 'shop' | 'bank'>('shop');
  const [bankAmount, setBankAmount] = useState('25000');
  const [expandCity, setExpandCity] = useState<CityId>('lubumbashi');

  if (
    !activeTab ||
    !['world', 'jobs', 'businesses', 'housing', 'vehicles', 'inventory', 'missions', 'tutorial'].includes(
      activeTab,
    )
  ) {
    return null;
  }

  const runAction = async (path: string, body?: unknown, successMsg?: string) => {
    const res = await apiCall(path, body);
    if (res?.ok && successMsg) onToast(successMsg);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75">
      <div className="w-full max-w-4xl max-h-[86vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              {activeTab === 'world' && t('world.travel_title')}
              {activeTab === 'jobs' && t('jobs.title')}
              {activeTab === 'businesses' && t('biz.title')}
              {activeTab === 'housing' && t('house.title')}
              {activeTab === 'vehicles' && t('vehicles.title')}
              {activeTab === 'inventory' && t('inv.title')}
              {activeTab === 'missions' && t('missions.title')}
              {activeTab === 'tutorial' && t('tutorial.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono-num">
              💰 {formatCDF(player.balanceCDF)} · 🏦 {formatCDF(player.bankSavingsCDF)} · ⚡ {Math.round(player.energy)}%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
          >
            {t('common.close')}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* WORLD & CITIES */}
          {activeTab === 'world' && (
            <>
              {/* Executive Private Jet Hangar & Airport Ownership Card */}
              {(() => {
                const jetDef = VEHICLES.find((v) => v.id === 'private_jet');
                const jetPrice = jetDef ? Math.round(jetDef.priceCDF * world.priceMultiplier) : 10_000_000_000;
                const jetColor = vehColors['private_jet'] || jetDef?.colorOptions[0] || '#f8fafc';
                const canAffordJet = player.balanceCDF >= jetPrice;
                return (
                  <div className="p-4 rounded-xl bg-gradient-to-br from-slate-950 via-sky-950/35 to-slate-950 border border-sky-500/50 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-sm text-sky-300">
                          {t('airport.hangar_title')}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5">{t('airport.hangar_desc')}</p>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-amber-400">
                        {hasPrivateJet ? t('airport.jet_owned_badge') : formatCDF(jetPrice)}
                      </span>
                    </div>

                    {hasPrivateJet ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {onLaunchPrivateJet && (
                          <button
                            type="button"
                            onClick={() => onLaunchPrivateJet()}
                            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow"
                          >
                            {t('airport.launch_jet')}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {jetDef && (
                          <div className="flex flex-wrap items-center gap-2">
                            {jetDef.colorOptions.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setVehColors({ ...vehColors, private_jet: c })}
                                className={`w-6 h-6 rounded-full border-2 ${
                                  jetColor === c ? 'border-amber-400 scale-110' : 'border-slate-600'
                                }`}
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={!canAffordJet}
                            onClick={async () => {
                              await runAction(
                                '/api/vehicles/buy',
                                { modelId: 'private_jet', color: jetColor },
                                '🛩️ Executive Private Jet delivered to Runway 09/27!',
                              );
                            }}
                            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 text-xs font-extrabold transition-colors"
                          >
                            {t('airport.buy_jet', { amount: formatCDF(jetPrice) })}
                          </button>
                          {!canAffordJet && (
                            <span className="text-[11px] font-mono-num text-amber-300">
                              {t('airport.need_more_cdf', {
                                amount: (jetPrice - player.balanceCDF).toLocaleString('en-US'),
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* VIP Sky Charter Contracts (Private Jet Business) */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-sm text-amber-300">
                      {t('charter.title')}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">{t('charter.subtitle')}</p>
                  </div>
                  {player.charterStats && (
                    <span className="text-[11px] font-mono-num text-emerald-300">
                      {t('charter.stats', {
                        flights: player.charterStats.completedFlights || 0,
                        earned: (player.charterStats.totalCharterEarnedCDF || 0).toLocaleString('en-US'),
                      })}
                    </span>
                  )}
                </div>

                {!hasPrivateJet ? (
                  <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300">
                    🔒 {t('charter.locked')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SKY_CHARTER_ROUTES.map((route) => {
                      const payout = Math.round(route.payoutCDF * world.salaryMultiplier);
                      const staminaDiscount = Math.floor((player.sportsStats?.staminaBonus || 0) / 5);
                      const energyCost = Math.max(4, route.energyCost - staminaDiscount);
                      return (
                        <div
                          key={route.id}
                          className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-bold text-white">{t(route.titleKey)}</div>
                            <div className="text-[11px] text-slate-400 font-mono-num mt-1">
                              ⚡ -{energyCost}% · ⭐ +{route.repGain} Rep · ⏱️ {route.flightTimeLabel}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (insidePropertyId) onExitHouse();
                              const res = await apiCall('/api/airport/charter', { contractId: route.id });
                              if (res?.ok) {
                                onToast(
                                  t('charter.completed_toast', {
                                    amount: Number(res.data?.earnedCDF || payout).toLocaleString('en-US'),
                                    rep: route.repGain,
                                  }),
                                );
                              }
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                          >
                            {t('charter.fly_btn', { amount: payout.toLocaleString('en-US') })}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <CityMapView
                variant="modal"
                player={player}
                remotePlayers={remotePlayers}
                insidePropertyId={insidePropertyId}
                t={t}
                onTravelCity={async (cityId) => {
                  if (insidePropertyId) onExitHouse();
                  const city = CITIES.find((c) => c.id === cityId);
                  await runAction(
                    '/api/city/travel',
                    { cityId },
                    city ? `${city.emoji} ${t(city.nameKey)}` : undefined,
                  );
                }}
                onEnterHouse={onEnterHouse}
                onRequestRide={onRequestRide}
                onCloseParent={onClose}
              />

              <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {CITIES.map((city) => {
                  const isHere = city.id === player.cityId;
                  const ticket = hasPrivateJet
                    ? 0
                    : player.activeVehicleId
                      ? Math.round(city.travelCostCDF * 0.4)
                      : city.travelCostCDF;
                  return (
                    <div
                      key={city.id}
                      className={`p-3 rounded-xl border ${
                        isHere
                          ? 'bg-amber-500/10 border-amber-400/60'
                          : 'bg-slate-950/70 border-slate-800'
                      } flex flex-col justify-between space-y-2`}
                    >
                      <div>
                        <div className="font-display font-bold text-sm text-white">
                          {t(city.nameKey)}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{t(city.taglineKey)}</p>
                      </div>
                      {isHere ? (
                        <span className="text-[11px] font-semibold text-amber-400">
                          📍 {t('world.current_city')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            if (insidePropertyId) onExitHouse();
                            await runAction(
                              '/api/city/travel',
                              { cityId: city.id },
                              `${city.emoji} ${t(city.nameKey)}`,
                            );
                          }}
                          className="w-full py-1.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
                        >
                          {hasPrivateJet
                            ? t('world.jet_free')
                            : `${t('common.travel')} · ${formatCDF(ticket)}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Salary History */}
              {player.salaryHistory && player.salaryHistory.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <h3 className="font-display font-bold text-sm text-emerald-300">
                    {t('jobs.salary_history')}
                  </h3>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {player.salaryHistory.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-white">{t(`job.${entry.jobId}.title`)}</div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(entry.paidAt).toLocaleString()} · {entry.tasksCompleted} tasks
                          </div>
                        </div>
                        <div className="text-right font-mono-num">
                          <div className="font-bold text-emerald-400">+{formatCDF(entry.netPayCDF)}</div>
                          <div className="text-[10px] text-slate-500">Tax -{formatCDF(entry.taxCDF)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* JOBS (SCHEDULED DAILY SHIFTS · PHYSICAL WORKPLACE ENTRY · AUTO PAYOUT AT SHIFT END) */}
          {activeTab === 'jobs' && (() => {
            const worldHourInt = Math.floor(world.timeOfDay) % 24;
            const curCity = CITIES.find((c) => c.id === player.cityId) || CITIES[0];
            return (
              <>
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-400">{t('jobs.current')}</div>
                      {player.job ? (
                        <>
                          <div className="text-base font-bold text-white mt-0.5">
                            {t(`job.${player.job.jobId}.title`)}
                          </div>
                          <div className="text-xs text-amber-400 font-mono-num mt-0.5">
                            {t('jobs.xp_progress', {
                              level: player.job.level,
                              xp: player.job.xp,
                              shifts: player.job.shiftsCompleted,
                            })}
                          </div>
                          {(() => {
                            const curDef = JOBS.find((j) => j.id === player.job!.jobId);
                            if (!curDef) return null;
                            const accepted = getAcceptedWorkBuildings(curDef.locationBuilding);
                            const workplaceLm = curCity.landmarks.find((l) => accepted.includes(l.type));
                            const est = Math.round(
                              curDef.baseSalaryCDF *
                                (1 + (player.job!.level - 1) * 0.25) *
                                world.salaryMultiplier *
                                (1 - world.taxRate),
                            );
                            return (
                              <div className="space-y-0.5 mt-1 text-[11px] text-slate-300">
                                <div>
                                  🕒 {t('jobs.shift_window', {
                                    start: formatShiftHour(curDef.workingHours.start),
                                    end: formatShiftHour(curDef.workingHours.end),
                                    amount: formatCDF(est),
                                  })}
                                </div>
                                <div className="text-slate-400">
                                  📅 {t('jobs.schedule', { days: formatWorkDaysLabel(curDef.workDays) })}
                                  {workplaceLm ? ` · 🏢 ${t(workplaceLm.labelKey)}` : ''}
                                </div>
                              </div>
                            );
                          })()}
                        </>
                      ) : (
                        <div className="text-sm text-slate-300 mt-0.5">{t('jobs.unemployed')}</div>
                      )}
                    </div>
                    {player.job && (() => {
                      const def = JOBS.find((j) => j.id === player.job!.jobId)!;
                      const activeShift = player.job.activeShift;
                      const isRestDay = !def.workDays.includes(cal.dayOfWeek);
                      const isShiftHours =
                        worldHourInt >= def.workingHours.start && worldHourInt < def.workingHours.end;
                      const workedToday =
                        (player.lastShiftDate || player.job.lastShiftDate || '') === cal.dateKey && !activeShift;

                      return (
                        <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
                          {onNavigateToWorkplace && (
                            <button
                              type="button"
                              onClick={() => onNavigateToWorkplace(player.job!.jobId)}
                              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs whitespace-nowrap shadow"
                            >
                              📍 {activeShift ? t('jobs.go_to_work') : t('jobs.enter_workplace')}
                            </button>
                          )}
                          <div className="text-[11px] font-medium text-slate-300">
                            {activeShift
                              ? `⚙️ ${t('jobs.working_live')} · ⏱️ ${formatDuration(shiftRemainingMs)}`
                              : isRestDay
                                ? `🛌 ${t('jobs.rest_day')}`
                                : workedToday
                                  ? `✅ ${t('jobs.worked_today')}`
                                  : isShiftHours
                                    ? `🟢 ${t('jobs.shift_open_now')}`
                                    : `🕒 ${t('jobs.shift_off_hours', {
                                        start: formatShiftHour(def.workingHours.start),
                                        end: formatShiftHour(def.workingHours.end),
                                      })}`}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {player.job && !player.job.activeShift && (
                    <div className="text-xs text-sky-300/90 pt-2 border-t border-slate-800">
                      🚶 {t('jobs.travel_to_clock_in')}
                    </div>
                  )}

                  {player.job?.activeShift && (() => {
                    const shift = player.job.activeShift;
                    const done = shift.tasksCompleted ?? 0;
                    const total = shift.totalTasks ?? 3;
                    const pct = Math.max(
                      0,
                      Math.min(100, ((SHIFT_DURATION_MS - shiftRemainingMs) / SHIFT_DURATION_MS) * 100),
                    );
                    return (
                      <div className="space-y-2 pt-2 border-t border-slate-800">
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] font-mono-num text-emerald-300">
                          <span>
                            ⚙️ {t('jobs.working_live')} · {t('jobs.tasks_progress', { done, total })} · ⏱️{' '}
                            {formatDuration(shiftRemainingMs)}
                          </span>
                          <span>+{formatCDF(shift.netPayCDF)}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="text-[11px] text-slate-400">
                          🕒 {t('jobs.auto_finish_hint')}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {JOBS.map((job) => {
                    const isCurrent = player.job?.jobId === job.id;
                    const pay = Math.round(job.baseSalaryCDF * world.salaryMultiplier);
                    const isRestToday = !job.workDays.includes(cal.dayOfWeek);
                    const isOpenNow =
                      !isRestToday &&
                      worldHourInt >= job.workingHours.start &&
                      worldHourInt < job.workingHours.end;
                    const accepted = getAcceptedWorkBuildings(job.locationBuilding);
                    const workplaceLm = curCity.landmarks.find((l) => accepted.includes(l.type));
                    return (
                      <div
                        key={job.id}
                        className={`p-4 rounded-xl border ${
                          isCurrent
                            ? 'bg-emerald-500/10 border-emerald-500/50'
                            : 'bg-slate-950/80 border-slate-800'
                        } flex flex-col justify-between gap-3`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-white">{t(job.titleKey)}</span>
                            <span className="font-mono-num text-xs font-bold text-emerald-400">
                              {formatCDF(pay)} / shift
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">{t(job.descKey)}</p>
                          <div className="text-[11px] text-slate-300 mt-2">
                            🕒 {formatShiftHour(job.workingHours.start)} – {formatShiftHour(job.workingHours.end)} ·{' '}
                            {t('jobs.req_level', { level: job.minLevel })} · ⚡ -{job.energyCost}
                          </div>
                          {workplaceLm && (
                            <div className="text-[11px] text-sky-300/90 mt-0.5">
                              🏢 {t(workplaceLm.labelKey)}
                            </div>
                          )}
                          <div className="text-[11px] mt-1 flex items-center justify-between gap-2">
                            <span className="text-amber-300/90">📅 {formatWorkDaysLabel(job.workDays)}</span>
                            <span className={isOpenNow ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                              {isRestToday
                                ? t('jobs.rest_day')
                                : isOpenNow
                                  ? t('jobs.shift_open_now')
                                  : `${formatShiftHour(job.workingHours.start)}–${formatShiftHour(job.workingHours.end)}`}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => runAction('/api/jobs/apply', { jobId: job.id }, t(job.titleKey))}
                          className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                            isCurrent
                              ? 'bg-slate-800 text-emerald-300'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {isCurrent ? t('jobs.current') : t('jobs.apply')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}

          {/* BUSINESSES (10 TYPES + CO-OP) */}
          {activeTab === 'businesses' && (
            <>
              <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setBizTab('owned')}
                  className={`px-4 py-2 rounded-md text-xs font-semibold ${
                    bizTab === 'owned' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {t('biz.owned_tab')} ({player.businesses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBizTab('new')}
                  className={`px-4 py-2 rounded-md text-xs font-semibold ${
                    bizTab === 'new' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {t('biz.market_tab')}
                </button>
              </div>

              {bizTab === 'owned' ? (
                player.businesses.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-400">
                    🏪 {t('biz.subtitle')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {player.businesses.map((biz) => {
                      const def = BUSINESS_TYPES.find((b) => b.id === biz.typeId)!;
                      const upgradeCost = Math.round(def.purchasePriceCDF * 0.55 * biz.level);
                      const expandCost = Math.round(def.purchasePriceCDF * 0.7);
                      return (
                        <div
                          key={biz.id}
                          className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-base text-white">
                                {def.emoji} {biz.name}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                {t('common.level', { level: biz.level })} ·{' '}
                                {t('common.employees_plural', { count: biz.employees })} ·{' '}
                                {t('common.branches_plural', { count: biz.branches.length })}
                                {biz.isCoop ? ' · 🤝 Co-op' : ''}
                              </div>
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
                              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold font-mono-num"
                            >
                              {t('biz.collect', { amount: biz.pendingProfit.toLocaleString('en-US') })}
                            </button>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-xs font-mono-num">
                            <div className="p-2 rounded bg-slate-900 text-slate-300">
                              📦 {t('biz.stock')}: {biz.stock}%
                            </div>
                            <div className="p-2 rounded bg-slate-900 text-slate-300">
                              😊 {t('biz.satisfaction')}: {biz.customerSatisfaction}%
                            </div>
                            <div className="p-2 rounded bg-slate-900 text-emerald-400">
                              📈 {formatCDF(biz.totalRevenue - biz.totalExpenses)}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                runAction('/api/businesses/action', { businessId: biz.id, action: 'hire' })
                              }
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                            >
                              {t('biz.hire', { amount: (def.employeeWageCDF * 2).toLocaleString('en-US') })}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction('/api/businesses/action', { businessId: biz.id, action: 'restock' })
                              }
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                            >
                              {t('biz.restock', { amount: def.restockCostCDF.toLocaleString('en-US') })}
                            </button>
                            {biz.level < 5 && (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction('/api/businesses/action', {
                                    businessId: biz.id,
                                    action: 'upgrade',
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold"
                              >
                                {t('biz.upgrade', {
                                  next: biz.level + 1,
                                  amount: upgradeCost.toLocaleString('en-US'),
                                })}
                              </button>
                            )}
                            <div className="flex items-center gap-1.5">
                              <select
                                value={expandCity}
                                onChange={(e) => setExpandCity(e.target.value as CityId)}
                                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-200"
                              >
                                {CITIES.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {t(c.nameKey)}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  runAction('/api/businesses/action', {
                                    businessId: biz.id,
                                    action: 'expand',
                                    cityId: expandCity,
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                              >
                                {t('biz.expand', {
                                  city: t(`city.${expandCity}.name`),
                                  amount: expandCost.toLocaleString('en-US'),
                                })}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <input
                      type="text"
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      placeholder={t('biz.name_input')}
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bizCoop}
                        onChange={(e) => setBizCoop(e.target.checked)}
                        className="rounded"
                      />
                      <span>🤝 {t('biz.coop_toggle')}</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {BUSINESS_TYPES.map((def) => {
                      const cost = Math.round(def.purchasePriceCDF * world.priceMultiplier);
                      return (
                        <div
                          key={def.id}
                          className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-sm text-white">{t(def.titleKey)}</span>
                              <span className="font-mono-num text-xs text-amber-400 font-bold">
                                {formatCDF(cost)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">{t(def.descKey)}</p>
                            <div className="text-[11px] text-emerald-400 font-mono-num mt-2">
                              +{formatCDF(def.baseIncomePerCycleCDF)} / cycle
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              runAction(
                                '/api/businesses/create',
                                { typeId: def.id, name: bizName, isCoop: bizCoop },
                                t(def.titleKey),
                              );
                              setBizTab('owned');
                            }}
                            className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                          >
                            {t('biz.launch', { amount: cost.toLocaleString('en-US') })}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* HOUSING */}
          {activeTab === 'housing' && (
            <>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-400">{t('house.current_home')}</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {player.housing.activePropertyId
                        ? t(`house.${PROPERTIES.find((x) => x.id === player.housing.activePropertyId)?.tier}.title`)
                        : t('house.no_home')}
                    </div>
                    <div className="text-xs text-slate-400 font-mono-num mt-1">
                      {t('house.bills_due', {
                        elec: player.housing.electricityBillDue.toLocaleString('en-US'),
                        water: player.housing.waterBillDue.toLocaleString('en-US'),
                      })}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {player.housing.activePropertyId && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (insidePropertyId === player.housing.activePropertyId) {
                              onExitHouse();
                            } else {
                              onEnterHouse(player.housing.activePropertyId!);
                            }
                            onClose();
                          }}
                          className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                        >
                          {insidePropertyId === player.housing.activePropertyId
                            ? t('house.exit_home')
                            : t('house.enter_home')}
                        </button>
                        {onOpenHouseDesigner && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenHouseDesigner(player.housing.activePropertyId!);
                            }}
                            className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
                          >
                            🏗️ {t('house.design_my_house')}
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => runAction('/api/housing/rest', {}, '⚡ +Energy')}
                      className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                    >
                      {t('house.rest_btn')}
                    </button>
                    {player.housing.electricityBillDue + player.housing.waterBillDue > 0 && (
                      <button
                        type="button"
                        onClick={() => runAction('/api/housing/pay-bills', {}, '✅ Bills Paid')}
                        className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                      >
                        {t('house.pay_bills', {
                          amount: (
                            player.housing.electricityBillDue + player.housing.waterBillDue
                          ).toLocaleString('en-US'),
                        })}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800 text-xs">
                  <span className="text-slate-400">{t('house.interior')}:</span>
                  {(['warm_terracotta', 'modern_kinshasa', 'royal_emerald'] as const).map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => runAction('/api/housing/customize', { interiorTheme: theme })}
                      className={`px-2.5 py-1 rounded border ${
                        player.housing.interiorTheme === theme
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}
                    >
                      {theme.replace('_', ' ')}
                    </button>
                  ))}
                  <span className="text-slate-400 ml-auto font-mono-num">
                    🪑 {player.housing.furnitureIds.length}/
                    {SHOP_ITEMS.filter((i) => i.category === 'furniture').length}
                  </span>
                </div>
                {onSendPartyInvite && (player.housing.ownedPropertyIds.length > 0 || player.housing.rentedPropertyId) && (
                  <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSendPartyInvite(insidePropertyId || player.housing.activePropertyId || undefined)}
                      className="px-3.5 py-2 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold"
                    >
                      {t('party.invite_friends')}
                    </button>
                  </div>
                )}
              </div>

              {/* Landlord & Passive Rent Portfolio */}
              {(() => {
                const ownedProps = PROPERTIES.filter((p) => player.housing.ownedPropertyIds.includes(p.id));
                const leases = player.housing.rentedOutProperties || {};
                const nowMs = Date.now();
                let pendingRentTotal = 0;
                Object.values(leases).forEach((l) => {
                  const cycles = Math.min(20, Math.floor((nowMs - l.lastCollectedAt) / 60_000));
                  if (cycles >= 1) pendingRentTotal += cycles * l.rentPerCycleCDF;
                });
                return (
                  <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-sm text-emerald-300">
                          {t('landlord.title')}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">{t('landlord.subtitle')}</p>
                      </div>
                      {Object.keys(leases).length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await apiCall('/api/housing/collect-rent', {});
                            if (res?.ok) {
                              onToast(
                                t('landlord.collected_toast', {
                                  amount: Number(res.data?.collectedCDF || pendingRentTotal).toLocaleString('en-US'),
                                }),
                              );
                            }
                          }}
                          className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
                        >
                          {t('landlord.collect_rent', {
                            amount: pendingRentTotal.toLocaleString('en-US'),
                          })}
                        </button>
                      )}
                    </div>

                    {ownedProps.length === 0 ? (
                      <p className="text-xs text-slate-400">🏡 {t('landlord.no_owned')}</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {ownedProps.map((prop) => {
                          const lease = leases[prop.id];
                          const estRent = Math.round(prop.rentPerCycleCDF * 1.15);
                          const propCycles = lease
                            ? Math.min(20, Math.floor((nowMs - lease.lastCollectedAt) / 60_000))
                            : 0;
                          const propPending = lease ? propCycles * lease.rentPerCycleCDF : 0;
                          return (
                            <div
                              key={prop.id}
                              className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-2"
                            >
                              <div>
                                <div className="text-xs font-bold text-white">{t(prop.titleKey)}</div>
                                {lease ? (
                                  <div className="text-[11px] text-emerald-300 mt-1 space-y-0.5 font-mono-num">
                                    <div>
                                      {t('landlord.tenant_label', {
                                        name: lease.tenantName,
                                        amount: lease.rentPerCycleCDF.toLocaleString('en-US'),
                                      })}
                                    </div>
                                    <div className="text-amber-300">
                                      {t('landlord.pending_rent', {
                                        amount: propPending.toLocaleString('en-US'),
                                      })}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-slate-400 mt-1">
                                    {player.housing.activePropertyId === prop.id
                                      ? '📍 Active Residence'
                                      : '✨ Ready to Lease'}
                                  </div>
                                )}
                              </div>
                              {lease ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await apiCall('/api/housing/lease', {
                                      propertyId: prop.id,
                                      action: 'end',
                                    });
                                    if (res?.ok) onToast(t('landlord.unleased_toast'));
                                  }}
                                  className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                                >
                                  {t('landlord.end_lease')}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await apiCall('/api/housing/lease', {
                                      propertyId: prop.id,
                                      action: 'lease',
                                    });
                                    if (res?.ok) {
                                      onToast(
                                        t('landlord.leased_toast', {
                                          name: res.data?.lease?.tenantName || 'Tenant',
                                        }),
                                      );
                                    }
                                  }}
                                  className="w-full py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                                >
                                  {t('landlord.lease_out', { amount: estRent.toLocaleString('en-US') })}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {PROPERTIES.map((prop) => {
                  const owned = player.housing.ownedPropertyIds.includes(prop.id);
                  const rented = player.housing.rentedPropertyId === prop.id;
                  const houseLv = player.housing.houseUpgrades?.[prop.id] || 1;
                  const rentCost = Math.round(prop.rentPerCycleCDF * world.priceMultiplier);
                  const buyCost = Math.round(prop.buyPriceCDF * world.priceMultiplier);
                  const upgradeCost = Math.max(
                    45_000,
                    Math.round(prop.buyPriceCDF * 0.25 * houseLv * world.priceMultiplier),
                  );
                  return (
                    <div
                      key={prop.id}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-white">{t(prop.titleKey)}</span>
                          <div className="flex items-center gap-2">
                            {(owned || rented) && (
                              <span className="text-[11px] font-mono-num text-sky-300">
                                {t('house.level_label', { level: houseLv })}
                              </span>
                            )}
                            {owned && (
                              <span className="text-xs font-semibold text-emerald-400">
                                {t('house.owned_badge')}
                              </span>
                            )}
                            {!owned && rented && (
                              <span className="text-xs font-semibold text-amber-400">
                                {t('house.rented_badge')}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{t(prop.descKey)}</p>
                        <div className="text-[11px] text-slate-400 font-mono-num mt-2">
                          ⚡ +{prop.energyRestoreBonus + (houseLv - 1) * 10}% · SNEL{' '}
                          {formatCDF(prop.electricityBaseCDF)}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => runAction('/api/housing/rent', { propertyId: prop.id })}
                            className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                          >
                            {t('house.rent_price', { amount: rentCost.toLocaleString('en-US') })}
                          </button>
                          <button
                            type="button"
                            onClick={() => runAction('/api/housing/buy', { propertyId: prop.id })}
                            className="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                          >
                            {owned
                              ? t('common.equip')
                              : t('house.buy_price', { amount: buyCost.toLocaleString('en-US') })}
                          </button>
                        </div>
                        {(owned || rented) && (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onEnterHouse(prop.id);
                                onClose();
                              }}
                              className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                            >
                              {t('house.enter_home')}
                            </button>
                            {onOpenHouseDesigner ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenHouseDesigner(prop.id);
                                }}
                                className="py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
                              >
                                🏗️ {t('house.design_my_house')}
                              </button>
                            ) : houseLv < 3 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    '/api/housing/upgrade',
                                    { propertyId: prop.id },
                                    `⬆️ Lv ${houseLv + 1}`,
                                  )
                                }
                                className="py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                              >
                                {t('house.upgrade_btn', {
                                  next: houseLv + 1,
                                  amount: upgradeCost.toLocaleString('en-US'),
                                })}
                              </button>
                            ) : null}
                            {onOpenHouseDesigner && houseLv < 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    '/api/housing/upgrade',
                                    { propertyId: prop.id },
                                    `⬆️ Lv ${houseLv + 1}`,
                                  )
                                }
                                className="col-span-2 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                              >
                                {t('house.upgrade_btn', {
                                  next: houseLv + 1,
                                  amount: upgradeCost.toLocaleString('en-US'),
                                })}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Building Materials Shop */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-sm text-amber-300">
                      🧱 {t('house.materials_shop')}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Stock up on concrete, bricks, tiles, hardwood, roofs, windows, doors & paint for custom house building.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {BUILDING_MATERIALS.map((mat) => {
                    const price = Math.round(mat.priceCDF * (world.priceMultiplier || 1));
                    const qty = player.housing.materialsInventory?.[mat.id as BuildingMaterialId] || 0;
                    return (
                      <div
                        key={mat.id}
                        className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-white">
                              {mat.emoji} {t(mat.titleKey)}
                            </span>
                            <span className="text-[11px] font-mono-num text-emerald-400 font-bold">
                              x{qty}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">{t(mat.descKey)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              '/api/housing/buy-material',
                              { materialId: mat.id, quantity: 1 },
                              `+${mat.unitPack} ${t(mat.titleKey)}`,
                            )
                          }
                          className="w-full min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold font-mono-num"
                        >
                          +{mat.unitPack} · {formatCDF(price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* VEHICLES */}
          {activeTab === 'vehicles' && (
            <>
              <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setVehTab('garage')}
                  className={`px-4 py-2 rounded-md text-xs font-semibold ${
                    vehTab === 'garage' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {t('vehicles.garage')} ({player.vehicles.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVehTab('showroom')}
                  className={`px-4 py-2 rounded-md text-xs font-semibold ${
                    vehTab === 'showroom' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {t('vehicles.dealership')}
                </button>
              </div>

              {vehTab === 'garage' ? (
                player.vehicles.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-400">
                    🚘 {t('vehicles.no_vehicles')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {player.vehicles.map((v) => {
                      const def = VEHICLES.find((x) => x.id === v.modelId)!;
                      const isActive = player.activeVehicleId === v.id;
                      const fuelCost = Math.max(2000, Math.round((100 - v.fuel) * 250));
                      const repairCost = Math.max(3000, Math.round((100 - v.condition) * 400));
                      return (
                        <div
                          key={v.id}
                          className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sm text-white">{t(def.titleKey)}</span>
                            <span
                              className="w-4 h-4 rounded-full border border-white/40"
                              style={{ backgroundColor: v.color }}
                            />
                          </div>
                          <div className="text-xs text-slate-300 font-mono-num">
                            ⛽ Fuel: {Math.round(v.fuel)}% · 🔧 Condition: {Math.round(v.condition)}%
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await runAction('/api/vehicles/active', {
                                  vehicleId: isActive ? null : v.id,
                                });
                                onToggleDrive(!isActive);
                                if (!isActive) onClose();
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                            >
                              {isActive ? t('vehicles.park') : t('vehicles.spawn_drive')}
                            </button>
                            {def.id === 'private_jet' && onLaunchPrivateJet && (
                              <button
                                type="button"
                                onClick={() => onLaunchPrivateJet()}
                                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                              >
                                {t('airport.launch_jet')}
                              </button>
                            )}
                            {def.category === 'boat' && onLaunchBoat && (
                              <button
                                type="button"
                                onClick={() => {
                                  onLaunchBoat(v.id);
                                  onClose();
                                }}
                                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
                              >
                                {t('marina.board_boat')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                runAction('/api/vehicles/service', {
                                  vehicleId: v.id,
                                  service: 'refuel',
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                            >
                              {t('vehicles.refuel', { amount: fuelCost.toLocaleString('en-US') })}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction('/api/vehicles/service', {
                                  vehicleId: v.id,
                                  service: 'repair',
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                            >
                              {t('vehicles.repair', { amount: repairCost.toLocaleString('en-US') })}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {VEHICLES.map((veh) => {
                    const price = Math.round(veh.priceCDF * world.priceMultiplier);
                    const chosenColor = vehColors[veh.id] || veh.colorOptions[0];
                    const isTrillion = veh.priceCDF >= 1_000_000_000_000;
                    const isBillion = veh.priceCDF >= 1_000_000_000;
                    const canAfford = player.balanceCDF >= price;
                    return (
                      <div
                        key={veh.id}
                        className={`p-4 rounded-xl bg-slate-950 border space-y-3 ${
                          isTrillion
                            ? 'border-amber-400/70 bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950'
                            : isBillion
                              ? 'border-sky-500/40'
                              : 'border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="font-bold text-sm text-white flex items-center gap-1.5">
                              <span>{veh.emoji}</span>
                              <span>{t(veh.titleKey)}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono-num">
                              ⚡ {t('vehicles.speed_stat', { speed: veh.maxSpeed })}
                              {isTrillion ? ' · 👑 1T EDITION' : isBillion ? ' · 💎 ULTRA LUXURY' : ''}
                            </div>
                          </div>
                          <span
                            className={`font-mono-num text-xs font-bold ${
                              isTrillion ? 'text-amber-300' : 'text-amber-400'
                            }`}
                          >
                            {formatCDF(price)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {veh.colorOptions.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setVehColors({ ...vehColors, [veh.id]: c })}
                              className={`w-6 h-6 rounded-full border-2 ${
                                chosenColor === c ? 'border-amber-400 scale-110' : 'border-slate-600'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            runAction(
                              '/api/vehicles/buy',
                              { modelId: veh.id, color: chosenColor },
                              t(veh.titleKey),
                            );
                            if (canAfford) setVehTab('garage');
                          }}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-bold leading-tight ${
                            isTrillion
                              ? 'bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {t('common.buy')} · {formatCDF(price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* INVENTORY, SHOP & BANK */}
          {activeTab === 'inventory' && (
            <>
              <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-lg w-fit">
                {(['shop', 'bag', 'bank'] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setInvTab(sub)}
                    className={`px-4 py-2 rounded-md text-xs font-semibold ${
                      invTab === sub ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    {t(`inv.${sub}`)}
                  </button>
                ))}
              </div>

              {invTab === 'shop' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {SHOP_ITEMS.map((item) => {
                    const price = Math.round(item.priceCDF * world.priceMultiplier);
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="font-semibold text-sm text-white">{t(item.titleKey)}</div>
                          <div className="text-xs text-amber-400 font-mono-num mt-1">
                            {formatCDF(price)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => runAction('/api/shop/buy', { itemId: item.id }, t(item.titleKey))}
                          className="w-full py-2 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-100 text-xs font-semibold transition-colors"
                        >
                          {t('common.buy')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {invTab === 'bag' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {player.inventory.length === 0 ? (
                    <div className="col-span-full p-8 text-center rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-400">
                      🎒 0 items
                    </div>
                  ) : (
                    player.inventory.map((inv) => {
                      const def = SHOP_ITEMS.find((i) => i.id === inv.itemId);
                      if (!def) return null;
                      return (
                        <div
                          key={inv.itemId}
                          className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-semibold text-sm text-white">{t(def.titleKey)}</div>
                            <div className="text-xs text-slate-400 font-mono-num">
                              {t('common.items_plural', { count: inv.quantity })}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => runAction('/api/inventory/use', { itemId: inv.itemId })}
                            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                          >
                            {def.category === 'fashion' || def.category === 'electronics'
                              ? t('common.equip')
                              : t('common.use')}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {invTab === 'bank' && (
                <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4 max-w-md">
                  <div className="grid grid-cols-2 gap-3 font-mono-num">
                    <div className="p-3 rounded-lg bg-slate-900">
                      <div className="text-xs text-slate-400">{t('hud.balance')}</div>
                      <div className="text-base font-bold text-amber-400">
                        {formatCDF(player.balanceCDF)}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-900">
                      <div className="text-xs text-slate-400">{t('hud.savings')}</div>
                      <div className="text-base font-bold text-sky-400">
                        {formatCDF(player.bankSavingsCDF)}
                      </div>
                    </div>
                  </div>
                  <label className="block text-xs text-slate-300">
                    {t('inv.amount')}
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={bankAmount}
                      onChange={(e) => setBankAmount(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono-num text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runAction('/api/bank/transfer', {
                          direction: 'deposit',
                          amount: Number(bankAmount),
                        })
                      }
                      className="py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                    >
                      {t('inv.deposit')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction('/api/bank/transfer', {
                          direction: 'withdraw',
                          amount: Number(bankAmount),
                        })
                      }
                      className="py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                    >
                      {t('inv.withdraw')}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* MISSIONS */}
          {activeTab === 'missions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MISSIONS.map((m) => {
                const done = player.completedMissionIds.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border ${
                      done ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-slate-950 border-slate-800'
                    } flex flex-col justify-between gap-3`}
                  >
                    <div>
                      <div className="font-bold text-sm text-white">{t(m.titleKey)}</div>
                      <p className="text-xs text-slate-400 mt-1">{t(m.descKey)}</p>
                      <div className="text-xs text-amber-400 font-mono-num mt-2">
                        🏆 {formatCDF(m.rewardCDF)} · +{m.rewardRep} {t('hud.reputation')}
                      </div>
                    </div>
                    {done ? (
                      <span className="text-xs font-semibold text-emerald-400">
                        {t('missions.completed')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            '/api/missions/claim',
                            { missionId: m.id },
                            `+${formatCDF(m.rewardCDF)}`,
                          )
                        }
                        className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                      >
                        {t('missions.claim', { amount: m.rewardCDF.toLocaleString('en-US') })}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TUTORIAL */}
          {activeTab === 'tutorial' && (
            <div className="space-y-3 text-sm text-slate-200 leading-relaxed">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">{t('tutorial.step1')}</div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">{t('tutorial.step2')}</div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">{t('tutorial.step3')}</div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">{t('tutorial.step4')}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
