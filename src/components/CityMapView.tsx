import { useMemo, useState } from 'react';
import { CITIES, formatCDF } from '../shared/gameData';
import type {
  CityDefinition,
  CityId,
  PlayerProfile,
  PublicPlayerSummary,
  RideTierId,
} from '../shared/types';

type CityLandmark = CityDefinition['landmarks'][number];
type LandmarkZone = CityLandmark['zone'];

interface CityMapViewProps {
  variant: 'modal' | 'phone';
  player: PlayerProfile;
  remotePlayers?: PublicPlayerSummary[];
  insidePropertyId: string | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onTravelCity: (cityId: CityId) => void;
  onEnterHouse?: (propertyId: string) => void;
  onRequestRide?: (destId: string, tierId?: RideTierId) => void;
  onCloseParent?: () => void;
}

const DRC_CITY_COORDS: Record<CityId, { x: number; y: number }> = {
  matadi: { x: 16, y: 69 },
  kinshasa: { x: 25, y: 62 },
  kisangani: { x: 57, y: 27 },
  mbuji_mayi: { x: 52, y: 65 },
  goma: { x: 80, y: 43 },
  lubumbashi: { x: 72, y: 87 },
};

function toMapPct(val: number): number {
  return ((Math.max(-120, Math.min(120, val)) + 120) / 240) * 100;
}

export default function CityMapView({
  variant,
  player,
  remotePlayers = [],
  insidePropertyId,
  t,
  onTravelCity,
  onEnterHouse,
  onRequestRide,
  onCloseParent,
}: CityMapViewProps) {
  const [mapMode, setMapMode] = useState<'city' | 'drc'>('city');
  const [zoneFilter, setZoneFilter] = useState<'all' | LandmarkZone>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<CityId>(player.cityId);

  const currentCity = CITIES.find((c) => c.id === player.cityId) || CITIES[0];
  const isPhone = variant === 'phone';

  const filteredLandmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentCity.landmarks.filter((lm) => {
      if (zoneFilter !== 'all' && lm.zone !== zoneFilter) return false;
      if (!q) return true;
      return t(lm.labelKey).toLowerCase().includes(q);
    });
  }, [currentCity, zoneFilter, searchQuery, t]);

  const selectedLandmark = useMemo(
    () => currentCity.landmarks.find((lm) => lm.id === selectedLandmarkId) || null,
    [currentCity, selectedLandmarkId],
  );

  const nearbyCitizens = useMemo(
    () => remotePlayers.filter((rp) => rp.id !== player.id && rp.cityId === player.cityId),
    [remotePlayers, player.id, player.cityId],
  );

  const playerDeg = 180 - ((player.position.yaw || 0) * 180) / Math.PI;

  const selectedCity = CITIES.find((c) => c.id === selectedCityId) || currentCity;
  const hasPrivateJet = player.vehicles.some((v) => v.modelId === 'private_jet');
  const selectedCityTicket = hasPrivateJet
    ? 0
    : player.activeVehicleId
      ? Math.round(selectedCity.travelCostCDF * 0.4)
      : selectedCity.travelCostCDF;

  return (
    <div className="space-y-3">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMapMode('city')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              mapMode === 'city'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {t('map.city_view')}
          </button>
          <button
            type="button"
            onClick={() => setMapMode('drc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              mapMode === 'drc'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {t('map.drc_view')}
          </button>
        </div>

        <span className="text-[11px] text-slate-400">{t('map.click_to_go')}</span>
      </div>

      {/* CITY STREET OVERVIEW MAP (NO GPS ROUTING) */}
      {mapMode === 'city' && (
        <>
          {/* Filter Chips & Search */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `🗺️ ${t('map.filter_all')}`],
                ['residential', `🏡 ${t('world.zone_residential')}`],
                ['market', `🧺 ${t('world.zone_market')}`],
                ['business', `🏦 ${t('world.zone_business')}`],
                ['park', `🌳 ${t('world.zone_park')}`],
              ] as const
            ).map(([zone, label]) => (
              <button
                key={zone}
                type="button"
                onClick={() => setZoneFilter(zone)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  zoneFilter === zone
                    ? 'bg-sky-600 text-white border-sky-400'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
            {!isPhone && (
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('map.search_placeholder')}
                className="ml-auto w-full sm:w-52 px-3 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500"
              />
            )}
          </div>

          {/* Static Vector City Map */}
          <div
            className={`relative w-full ${
              isPhone ? 'h-56' : 'h-72 sm:h-80'
            } rounded-xl border border-slate-700 overflow-hidden select-none`}
            style={{ backgroundColor: '#131d19' }}
          >
            {/* Subtle Urban District Shading */}
            <div
              className="absolute inset-x-0 top-[7%] bottom-[52%] opacity-20 pointer-events-none"
              style={{ backgroundColor: '#eab308' }}
            />
            <div
              className="absolute inset-x-0 top-[52%] bottom-0 opacity-15 pointer-events-none"
              style={{ backgroundColor: '#0284c7' }}
            />

            {/* Central & East Green Park Lawns */}
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg bg-emerald-800/75 border border-emerald-500/50 pointer-events-none"
              style={{
                left: `${toMapPct(0)}%`,
                top: `${toMapPct(24)}%`,
                width: '8%',
                height: '8%',
              }}
            />
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg bg-emerald-800/65 border border-emerald-500/40 pointer-events-none"
              style={{
                left: `${toMapPct(98)}%`,
                top: `${toMapPct(-26)}%`,
                width: '7%',
                height: '7%',
              }}
            />

            {/* North Congo River / Lake Kivu Shoreline */}
            <div
              className="absolute top-0 left-0 right-0 h-6 flex items-center justify-center border-b border-sky-300/40 pointer-events-none"
              style={{ backgroundColor: currentCity.palette.water }}
            >
              <span className="text-[10px] font-semibold text-sky-100 tracking-wide">
                🌊 {currentCity.id === 'goma' ? 'Lake Kivu' : 'Congo River'}
              </span>
            </div>

            {/* District Watermark Labels */}
            <span className="absolute top-7 left-2 text-[9px] font-bold uppercase tracking-wider text-amber-300/60 pointer-events-none">
              🏡 {t('world.zone_residential')}
            </span>
            <span className="absolute bottom-1.5 right-2 text-[9px] font-bold uppercase tracking-wider text-sky-300/60 pointer-events-none">
              🏦 {t('world.zone_business')}
            </span>

            {/* Asphalt Avenues + Dashed Yellow Centerlines */}
            {[-82, -50, -16, 16, 50, 82].map((rx) => (
              <div
                key={`mvx_${rx}`}
                className="absolute top-6 bottom-0 w-2 -translate-x-1/2 bg-slate-800 border-x border-slate-600/40 pointer-events-none flex justify-center"
                style={{ left: `${toMapPct(rx)}%` }}
              >
                <div className="w-px h-full border-l border-dashed border-amber-400/50" />
              </div>
            ))}
            {[-42, 0, 42].map((rz) => (
              <div
                key={`mhz_${rz}`}
                className="absolute left-0 right-0 h-2.5 -translate-y-1/2 bg-slate-800 border-y border-slate-600/40 pointer-events-none flex items-center"
                style={{ top: `${toMapPct(rz)}%` }}
              >
                <div className="h-px w-full border-t border-dashed border-amber-400/50" />
              </div>
            ))}

            {/* Real Congolese Street Labels */}
            {!isPhone && (
              <>
                <span
                  className="absolute -translate-y-1/2 left-2 px-1 rounded bg-slate-950/75 text-[9px] text-slate-300 pointer-events-none"
                  style={{ top: `${toMapPct(-42)}%` }}
                >
                  Av. Patrice Lumumba
                </span>
                <span
                  className="absolute -translate-y-1/2 left-2 px-1 rounded bg-slate-950/75 text-[9px] text-slate-300 pointer-events-none"
                  style={{ top: `${toMapPct(0)}%` }}
                >
                  Blvd du 30 Juin
                </span>
                <span
                  className="absolute -translate-y-1/2 left-2 px-1 rounded bg-slate-950/75 text-[9px] text-slate-300 pointer-events-none"
                  style={{ top: `${toMapPct(42)}%` }}
                >
                  Av. Kasaï
                </span>
              </>
            )}

            {/* Online Citizens in City */}
            {nearbyCitizens.map((rp) => (
              <div
                key={`citizen_${rp.id}`}
                title={`${rp.character.name} (${t('common.online')})`}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20 w-3 h-3 rounded-full bg-sky-400 border-2 border-white shadow pointer-events-none"
                style={{
                  left: `${toMapPct(rp.position.x)}%`,
                  top: `${toMapPct(rp.position.z)}%`,
                }}
              />
            ))}

            {/* Player Current Position */}
            {!insidePropertyId && (
              <div
                title={t('common.you')}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-30 flex items-center justify-center pointer-events-none"
                style={{
                  left: `${toMapPct(player.position.x)}%`,
                  top: `${toMapPct(player.position.z)}%`,
                }}
              >
                <div
                  className="w-6 h-6 rounded-full bg-amber-400 border-2 border-white shadow-lg flex items-center justify-center text-slate-950 text-[11px] font-black"
                  style={{ transform: `rotate(${playerDeg}deg)` }}
                >
                  ▲
                </div>
              </div>
            )}

            {/* Clickable Landmarks & Houses (Inspect only) */}
            {filteredLandmarks.map((lm) => {
              const isMine = Boolean(
                lm.propertyId &&
                  (player.housing.ownedPropertyIds.includes(lm.propertyId) ||
                    player.housing.rentedPropertyId === lm.propertyId),
              );
              const isSelected = selectedLandmarkId === lm.id;
              const zoneBg =
                lm.zone === 'residential'
                  ? isMine
                    ? 'bg-emerald-600 border-emerald-200 text-white'
                    : 'bg-amber-950/95 border-amber-400/80 text-amber-100'
                  : lm.zone === 'park'
                    ? 'bg-emerald-900/95 border-emerald-400 text-emerald-100'
                    : lm.zone === 'market'
                      ? 'bg-orange-950/95 border-orange-400/80 text-orange-100'
                      : 'bg-sky-950/95 border-sky-400/80 text-sky-100';

              return (
                <button
                  key={`pin_${lm.id}`}
                  type="button"
                  title={t(lm.labelKey)}
                  onClick={() => setSelectedLandmarkId(lm.id)}
                  style={{
                    left: `${toMapPct(lm.x)}%`,
                    top: `${toMapPct(lm.z)}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-1.5 py-0.5 rounded-md border text-[11px] font-semibold hover:scale-115 transition-transform shadow-md ${zoneBg} ${
                    isSelected ? 'ring-2 ring-amber-300 scale-115' : ''
                  }`}
                >
                  {lm.emoji}
                  {isMine ? '★' : ''}
                </button>
              );
            })}

            {/* Compass Rose (Top-Right inside Map) */}
            <div className="absolute top-8 right-2 w-7 h-7 rounded-full bg-slate-950/85 border border-slate-700 flex flex-col items-center justify-center text-[9px] font-bold text-amber-400 pointer-events-none">
              <span>N</span>
            </div>
          </div>

          {/* Selected Landmark Inspector Bar */}
          {selectedLandmark && (
            <div className="p-2.5 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                  <span>
                    {selectedLandmark.emoji} {t(selectedLandmark.labelKey)}
                  </span>
                  {selectedLandmark.propertyId &&
                    selectedLandmark.propertyId === player.housing.activePropertyId && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600/30 border border-emerald-400/50 text-[10px] text-emerald-300">
                        {t('ride.your_home_badge')}
                      </span>
                    )}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t(`world.zone_${selectedLandmark.zone}`)}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {selectedLandmark.propertyId &&
                  onEnterHouse &&
                  (player.housing.ownedPropertyIds.includes(selectedLandmark.propertyId) ||
                    player.housing.rentedPropertyId === selectedLandmark.propertyId) && (
                    <button
                      type="button"
                      onClick={() => {
                        onEnterHouse(selectedLandmark.propertyId!);
                        onCloseParent?.();
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                    >
                      {t('house.enter_home')}
                    </button>
                  )}
                {onRequestRide && !insidePropertyId && (
                  <button
                    type="button"
                    onClick={() => {
                      onRequestRide(selectedLandmark.id);
                      onCloseParent?.();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold"
                  >
                    {t('ride.ride_here')}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Landmark Quick Directory Grid */}
          <div className={`grid ${isPhone ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'} gap-1.5`}>
            {filteredLandmarks.map((lm) => {
              const isMine = Boolean(
                lm.propertyId &&
                  (player.housing.ownedPropertyIds.includes(lm.propertyId) ||
                    player.housing.rentedPropertyId === lm.propertyId),
              );
              const isSelected = selectedLandmarkId === lm.id;
              return (
                <button
                  key={lm.id}
                  type="button"
                  onClick={() => setSelectedLandmarkId(lm.id)}
                  className={`p-2 rounded-lg bg-slate-950 border text-left transition-colors flex items-center justify-between gap-1.5 ${
                    isSelected
                      ? 'border-amber-400 bg-slate-900'
                      : isMine
                        ? 'border-emerald-500/60 hover:border-emerald-400'
                        : 'border-slate-800 hover:border-amber-400/60'
                  }`}
                >
                  <span className="text-[11px] text-slate-200 truncate">
                    {lm.emoji} {t(lm.labelKey)}
                  </span>
                  {isMine && <span className="text-[10px] text-emerald-400 shrink-0">★</span>}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* DRC NATIONAL MAP (6 REAL CITIES) */}
      {mapMode === 'drc' && (
        <div className="space-y-3">
          <div
            className={`relative w-full ${
              isPhone ? 'h-56' : 'h-72 sm:h-80'
            } rounded-xl bg-slate-950 border border-slate-700 overflow-hidden select-none`}
          >
            {/* Stylized DRC Country Polygon + Curving Congo River */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
              <defs>
                <radialGradient id="drcGlow" cx="50%" cy="50%" r="60%">
                  <stop offset="0%" stopColor="#1e3a2f" />
                  <stop offset="100%" stopColor="#0f172a" />
                </radialGradient>
              </defs>
              <rect width="100" height="100" fill="#09111e" />
              {/* Simplified DRC Silhouette */}
              <polygon
                points="10,69 20,60 32,48 39,23 58,15 76,22 84,38 81,56 76,72 80,86 71,94 61,84 51,78 36,75 23,74"
                fill="url(#drcGlow)"
                stroke="#334155"
                strokeWidth="0.9"
              />
              {/* Curving Congo River */}
              <path
                d="M 11 70 Q 24 62 34 45 T 57 27 T 72 56"
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
              {/* Flight / Highway Connections */}
              {(
                [
                  ['matadi', 'kinshasa'],
                  ['kinshasa', 'kisangani'],
                  ['kinshasa', 'mbuji_mayi'],
                  ['kisangani', 'goma'],
                  ['mbuji_mayi', 'lubumbashi'],
                  ['goma', 'lubumbashi'],
                ] as [CityId, CityId][]
              ).map(([a, b]) => (
                <line
                  key={`${a}_${b}`}
                  x1={DRC_CITY_COORDS[a].x}
                  y1={DRC_CITY_COORDS[a].y}
                  x2={DRC_CITY_COORDS[b].x}
                  y2={DRC_CITY_COORDS[b].y}
                  stroke="#f59e0b"
                  strokeOpacity="0.35"
                  strokeWidth="0.55"
                  strokeDasharray="1.8 1.5"
                />
              ))}
            </svg>

            {/* City Pins on DRC Map */}
            {CITIES.map((city) => {
              const pos = DRC_CITY_COORDS[city.id];
              const isHere = city.id === player.cityId;
              const isSel = city.id === selectedCityId;
              return (
                <button
                  key={`drc_${city.id}`}
                  type="button"
                  onClick={() => setSelectedCityId(city.id)}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 px-2 py-1 rounded-lg border text-[11px] font-bold transition-transform hover:scale-110 shadow-lg flex items-center gap-1 ${
                    isHere
                      ? 'bg-emerald-600 border-emerald-200 text-white'
                      : isSel
                        ? 'bg-amber-500 border-amber-200 text-slate-950'
                        : 'bg-slate-900/95 border-slate-600 text-slate-100'
                  }`}
                >
                  <span>{city.emoji}</span>
                  <span className="hidden sm:inline">{t(city.nameKey)}</span>
                </button>
              );
            })}
          </div>

          {/* Selected City Travel Card */}
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-white">
                {selectedCity.emoji} {t(selectedCity.nameKey)}
              </div>
              <div className="text-xs text-slate-400">{t(selectedCity.taglineKey)}</div>
            </div>
            {selectedCity.id === player.cityId ? (
              <span className="text-xs font-bold text-emerald-400">📍 {t('world.current_city')}</span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onTravelCity(selectedCity.id);
                  setMapMode('city');
                }}
                className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
              >
                {hasPrivateJet
                  ? t('world.jet_free')
                  : `${t('common.travel')} · ${formatCDF(selectedCityTicket)}`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
