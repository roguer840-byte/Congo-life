import { useEffect, useState } from 'react';
import {
  CITIES,
  formatShiftHour,
  formatWorkDaysLabel,
  JOBS,
} from '../../shared/gameData';
import type { PlayerProfile, WorldEnvironmentState } from '../../shared/types';
import { audioEngine, type CongoAudioState } from '../../engine/audioEngine';
import {
  CITY_WEATHER_DATA,
  CONGO_RADIO_STATIONS,
  DRC_BIRTHDAYS_EVENTS,
  type AllPhoneAppId,
} from './phoneCatalog';

export function CameraGalleryApp({
  player,
  captureWorldPhoto,
  t,
  apiCall,
  onOpenApp,
  onToast,
}: {
  player: PlayerProfile;
  captureWorldPhoto?: () => string | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onOpenApp: (app: AllPhoneAppId) => void;
  onToast: (msg: string) => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);

  const photos = player.phonePhotos || [];
  const city = CITIES.find((c) => c.id === player.cityId) || CITIES[0];
  const cityLabel = t(city.nameKey);

  const handleCapture = () => {
    const snap = captureWorldPhoto?.();
    if (!snap) {
      onToast('3D Camera warming up — walk outdoors and try again!');
      return;
    }
    audioEngine.playClick();
    setPreviewUrl(snap);
    setCaption(`${cityLabel} Vibes 🇨🇩`);
  };

  const handleSavePhoto = async () => {
    if (!previewUrl || saving) return;
    setSaving(true);
    const res = await apiCall('/api/phone/photos', {
      action: 'save',
      dataUrl: previewUrl,
      caption: caption.trim() || `${cityLabel} Snapshot`,
    });
    setSaving(false);
    if (res?.ok) {
      setPreviewUrl(null);
      setCaption('');
      onToast('📸 Saved to Camera Gallery!');
    }
  };

  const handleShareToSocial = async (dataUrl: string, photoCaption: string) => {
    const res = await apiCall('/api/gist/create', {
      text: `📸 ${photoCaption} #CongoLife`,
      category: 'street',
      cityId: player.cityId,
      imageDataUrl: dataUrl,
    });
    if (res?.ok) {
      onToast('🗣️ Photo posted to Congo Social!');
      onOpenApp('social');
    }
  };

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-extrabold text-white">📷 3D World Camera</div>
            <div className="text-[10px] text-slate-400">
              Capture live views of {cityLabel} & your home
            </div>
          </div>
          <span className="text-[10px] font-mono-num text-emerald-300">{photos.length}/18 Saved</span>
        </div>

        {previewUrl ? (
          <div className="space-y-2">
            <img
              src={previewUrl}
              alt="Camera preview"
              className="w-full h-36 object-cover rounded-xl border border-slate-700"
            />
            <input
              type="text"
              value={caption}
              maxLength={80}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add photo caption..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSavePhoto}
                className="min-h-[40px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
              >
                {saving ? 'Saving...' : 'Save to Gallery'}
              </button>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="min-h-[40px] rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold"
              >
                Retake
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleCapture}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg"
          >
            <span>📸</span>
            <span>Take Photo Now</span>
          </button>
        )}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-300">Gallery ({photos.length})</div>
        {photos.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
            Your gallery is empty. Tap Take Photo Now to capture Congo Life!
          </div>
        ) : (
          photos.map((ph) => (
            <div key={ph.id} className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <img
                src={ph.dataUrl}
                alt={ph.caption}
                className="w-full h-36 object-cover rounded-xl"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{ph.caption}</div>
                  <div className="text-[10px] text-slate-400">
                    {(() => {
                      const cd = CITIES.find((c) => c.id === ph.cityId);
                      return cd ? t(cd.nameKey) : ph.cityId;
                    })()}
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleShareToSocial(ph.dataUrl, ph.caption)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-bold"
                  >
                    Share
                  </button>
                  <button
                    type="button"
                    onClick={() => apiCall('/api/phone/photos', { action: 'delete', photoId: ph.id })}
                    className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function CalendarApp({
  player,
  calendarInfo,
  t,
  apiCall,
  onToast,
}: {
  player: PlayerProfile;
  calendarInfo: { hour: number; dayOfWeek: number; dateKey: string };
  t: (key: string, vars?: Record<string, string | number>) => string;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [dateKey, setDateKey] = useState(calendarInfo.dateKey);
  const [timeLabel, setTimeLabel] = useState('14:00');
  const [category, setCategory] = useState<'personal' | 'work' | 'social'>('personal');

  const activeJob = player.job ? JOBS.find((j) => j.id === player.job!.jobId) : null;
  const appts = player.calendarAppointments || [];

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-blue-950/70 to-slate-900 border border-blue-500/30">
        <div className="text-[10px] font-bold text-sky-300 uppercase">Today • {calendarInfo.dateKey}</div>
        <div className="text-sm font-extrabold text-white mt-0.5">
          {activeJob
            ? `${activeJob.emoji} Shift: ${formatWorkDaysLabel(activeJob.workDays)} • ${formatShiftHour(
                activeJob.workingHours.start,
              )}–${formatShiftHour(activeJob.workingHours.end)}`
            : 'No Job Assigned — Open Jobs App to Apply'}
        </div>
      </div>

      <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
        <div className="text-xs font-bold text-white">+ Add Appointment</div>
        <input
          type="text"
          value={title}
          maxLength={60}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Meeting, delivery, date, shift reminder..."
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
        />
        <div className="grid grid-cols-3 gap-1.5">
          <input
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-white"
          />
          <input
            type="time"
            value={timeLabel}
            onChange={(e) => setTimeLabel(e.target.value)}
            className="px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-white"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-white"
          >
            <option value="personal">Personal</option>
            <option value="work">Work</option>
            <option value="social">Social</option>
          </select>
        </div>
        <button
          type="button"
          onClick={async () => {
            if (!title.trim()) return;
            const res = await apiCall('/api/phone/calendar', {
              action: 'add',
              title: title.trim(),
              dateLabel: dateKey,
              timeLabel,
              category,
            });
            if (res?.ok) {
              setTitle('');
              onToast('📅 Added to Calendar!');
            }
          }}
          className="w-full min-h-[40px] rounded-xl bg-sky-500 text-slate-950 text-xs font-bold"
        >
          Save Appointment
        </button>
      </div>

      {appts.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-emerald-300">My Appointments ({appts.length})</div>
          {appts.map((a) => (
            <div
              key={a.id}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-bold text-white">{a.title}</div>
                <div className="text-[10px] text-slate-400">
                  {a.dateLabel} • {a.timeLabel} • {a.category}
                </div>
              </div>
              <button
                type="button"
                onClick={() => apiCall('/api/phone/calendar', { action: 'delete', appointmentId: a.id })}
                className="min-h-[32px] px-2.5 rounded-lg bg-slate-800 text-[10px] text-slate-300"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-amber-300">Birthdays & City Events</div>
        {DRC_BIRTHDAYS_EVENTS.map((ev) => (
          <div key={ev.id} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between text-xs font-bold text-white">
              <span>{ev.title}</span>
              <span className="font-mono-num text-[10px] text-sky-300">{ev.time}</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">{ev.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CongoRadioApp() {
  const [audio, setAudio] = useState<CongoAudioState>(() => audioEngine.getState());

  useEffect(() => {
    return audioEngine.subscribe(setAudio);
  }, []);

  const currentStation =
    CONGO_RADIO_STATIONS.find((s) => s.trackId === audio.trackId) || CONGO_RADIO_STATIONS[0];

  return (
    <div className="space-y-3">
      <div className={`p-4 rounded-2xl bg-gradient-to-br ${currentStation.colorClass} text-white shadow-lg`}>
        <div className="flex items-center justify-between text-[11px] font-bold opacity-90">
          <span>📻 CONGO RADIO LIVE</span>
          <span className="font-mono-num">{currentStation.freq}</span>
        </div>
        <div className="text-lg font-extrabold mt-1">{currentStation.name}</div>
        <div className="text-xs opacity-90">{currentStation.tagline}</div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold">Host: {currentStation.showHost}</span>
          <button
            type="button"
            onClick={() => audioEngine.togglePlay()}
            className="min-h-[40px] px-4 rounded-xl bg-slate-950/85 text-white text-xs font-bold"
          >
            {audio.playing ? '⏸ Pause Radio' : '▶ Tune In Live'}
          </button>
        </div>
      </div>

      <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>Volume</span>
          <span className="font-mono-num">{Math.round(audio.musicVolume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(audio.musicVolume * 100)}
          onChange={(e) => audioEngine.setMusicVolume(Number(e.target.value) / 100)}
          className="w-full accent-amber-400"
        />
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-300">FM Presets</div>
        {CONGO_RADIO_STATIONS.map((st) => {
          const active = st.trackId === audio.trackId && audio.playing;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                audioEngine.selectTrack(st.trackId, true);
                if (!audioEngine.getState().playing) audioEngine.togglePlay();
              }}
              className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-2 ${
                active
                  ? 'bg-amber-500/15 border-amber-400/50 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold">
                  {st.freq} — {st.name}
                </div>
                <div className="text-[10px] text-slate-400">
                  {st.genre} • {st.showHost}
                </div>
              </div>
              <span className="text-sm">{active ? '🔊' : '▶'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WeatherApp({
  player,
  world,
  t,
}: {
  player: PlayerProfile;
  world: WorldEnvironmentState;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const curCity = CITIES.find((c) => c.id === player.cityId) || CITIES[0];
  const meta = CITY_WEATHER_DATA[curCity.id];
  const icon = world.weather === 'rain' ? '🌧️' : world.weather === 'cloudy' ? '⛅' : '☀️';
  const tempNow =
    meta.tempBase - (world.weather === 'rain' ? 4 : world.weather === 'cloudy' ? 2 : 0);

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-600/35 via-blue-900/50 to-slate-950 border border-sky-400/35 text-center space-y-1">
        <div className="text-xs font-bold text-sky-200">{t(curCity.nameKey)} • Live Meteo</div>
        <div className="text-4xl py-1">{icon}</div>
        <div className="text-3xl font-extrabold font-mono-num text-white">{tempNow}°C</div>
        <div className="text-xs font-semibold capitalize text-sky-200">{world.weather}</div>
        <p className="text-[11px] text-slate-300 pt-1">{meta.advisory}</p>
        <div className="grid grid-cols-2 gap-2 pt-2 text-[11px]">
          <div className="p-2 rounded-xl bg-slate-950/60 text-slate-200">
            💧 Humidity: <span className="font-mono-num font-bold">{meta.humidity}%</span>
          </div>
          <div className="p-2 rounded-xl bg-slate-950/60 text-slate-200">
            💨 Wind: <span className="font-mono-num font-bold">{meta.windKmh} km/h</span>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-300">DRC Cities Forecast</div>
        {CITIES.map((c) => {
          const d = CITY_WEATHER_DATA[c.id];
          const tCity =
            d.tempBase - (world.weather === 'rain' ? 3 : world.weather === 'cloudy' ? 1 : 0);
          return (
            <div
              key={c.id}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
            >
              <div>
                <div className="font-bold text-white">{t(c.nameKey)}</div>
                <div className="text-[10px] text-slate-400">{t(c.taglineKey)}</div>
              </div>
              <div className="font-mono-num font-bold text-sky-300">
                {icon} {tCity}°C
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PoliceEmergencyApp({
  player,
  apiCall,
  onToast,
}: {
  player: PlayerProfile;
  apiCall: (path: string, body?: unknown, method?: 'POST' | 'GET') => Promise<any>;
  onToast: (msg: string) => void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const reports = player.emergencyReports || [];

  const dispatch = async (service: 'police' | 'ambulance' | 'roadside') => {
    if (busy) return;
    setBusy(true);
    const res = await apiCall('/api/phone/emergency', {
      service,
      note: note.trim() || `${service.toUpperCase()} 112 Dispatch`,
    });
    setBusy(false);
    if (res?.ok) {
      setNote('');
      onToast(
        service === 'police'
          ? '🚓 Police patrol logged & dispatched!'
          : service === 'ambulance'
            ? '🚑 Paramedics treated you (+Energy)!'
            : '🧰 Roadside mechanic repaired your vehicle!',
      );
    }
  };

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-red-950/75 via-blue-950/60 to-slate-950 border border-red-500/40 space-y-2">
        <div className="text-xs font-extrabold text-red-200">🚨 DRC 112 Emergency Dispatch</div>
        <p className="text-[11px] text-slate-300">
          Contact Kinshasa Police, Medical Ambulance (+45% Energy), or Roadside Vehicle Tow.
        </p>
        <input
          type="text"
          value={note}
          maxLength={140}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Describe location or situation (optional)..."
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
        />
        <div className="grid grid-cols-1 gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => dispatch('police')}
            className="min-h-[44px] px-3 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-between"
          >
            <span>🚓 Police Patrol Report</span>
            <span className="text-[10px] opacity-90">FREE 112</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => dispatch('ambulance')}
            className="min-h-[44px] px-3 rounded-xl bg-red-600 text-white text-xs font-bold flex items-center justify-between"
          >
            <span>🚑 Medical Ambulance (+45% ⚡)</span>
            <span className="text-[10px] opacity-90">Up to 5,000 CDF</span>
          </button>
          <button
            type="button"
            disabled={busy || player.vehicles.length === 0}
            onClick={() => dispatch('roadside')}
            className="min-h-[44px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-between disabled:opacity-40"
          >
            <span>🧰 Roadside Vehicle Repair & Tow</span>
            <span className="text-[10px] opacity-90">Up to 4,000 CDF</span>
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-300">Recent 112 Dispatches ({reports.length})</div>
        {reports.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
            No emergency calls placed yet.
          </div>
        ) : (
          reports.slice(0, 8).map((r) => (
            <div key={r.id} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-0.5">
              <div className="text-xs font-bold text-white uppercase">
                {r.service === 'police' ? '🚓' : r.service === 'ambulance' ? '🚑' : '🧰'} {r.service}
              </div>
              <div className="text-[11px] text-emerald-300">{r.outcome}</div>
              <div className="text-[10px] text-slate-400">{r.note}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
