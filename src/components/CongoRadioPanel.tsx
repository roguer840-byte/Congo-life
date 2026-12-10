import { useEffect, useState } from 'react';
import { CONGO_TRACKS, audioEngine, type CongoAudioState } from '../engine/audioEngine';

interface CongoRadioPanelProps {
  t: (key: string, vars?: Record<string, string | number>) => string;
  compact?: boolean;
}

export default function CongoRadioPanel({ t, compact = false }: CongoRadioPanelProps) {
  const [audioState, setAudioState] = useState<CongoAudioState>(() => audioEngine.getState());

  useEffect(() => {
    return audioEngine.subscribe(setAudioState);
  }, []);

  const currentTrack =
    CONGO_TRACKS.find((tr) => tr.id === audioState.trackId) || CONGO_TRACKS[0];

  return (
    <div className="space-y-3">
      {/* Now Playing Card */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-950/90 via-slate-900 to-amber-950/60 border border-emerald-500/40 shadow-lg space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-2xl shrink-0">
              {currentTrack.emoji}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                {audioState.playing ? `🔊 ${t('music.now_playing')}` : `⏸️ ${t('music.paused')}`}
              </div>
              <div className="text-sm font-extrabold text-white truncate">
                {currentTrack.title}
              </div>
              <div className="text-[11px] text-amber-200/90 truncate">
                {currentTrack.artistTag} · {currentTrack.genre} · {currentTrack.bpm} BPM
              </div>
            </div>
          </div>

          {/* Simple musical visualizer bars */}
          <div className="flex items-end gap-0.5 h-6 pt-1 shrink-0" aria-hidden="true">
            {[14, 22, 18, 24].map((h, i) => (
              <span
                key={i}
                className={`w-1 rounded-full bg-amber-400 transition-all duration-300 ${
                  audioState.playing ? 'animate-pulse' : 'opacity-30'
                }`}
                style={{
                  height: audioState.playing ? `${h}px` : '6px',
                  animationDelay: `${i * 120}ms`,
                }}
              />
            ))}
          </div>
        </div>

        {audioState.partyMode && (
          <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-[11px] font-semibold text-amber-200">
            {t('music.party_auto')}
          </div>
        )}

        {/* Playback Controls */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              audioEngine.prevTrack();
            }}
            className="min-h-[40px] px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
          >
            {t('music.prev')}
          </button>
          <button
            type="button"
            onClick={() => audioEngine.togglePlay()}
            className={`min-h-[40px] px-2 rounded-xl border text-xs font-extrabold transition-colors ${
              audioState.playing
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400'
            }`}
          >
            {audioState.playing ? t('music.pause') : t('music.play')}
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              audioEngine.nextTrack();
            }}
            className="min-h-[40px] px-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
          >
            {t('music.next')}
          </button>
        </div>

        {/* Volume Slider */}
        <div className="flex items-center gap-2.5 pt-0.5">
          <span className="text-[11px] font-semibold text-slate-300 whitespace-nowrap">
            🔉 {t('music.volume')}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(audioState.musicVolume * 100)}
            onChange={(e) => audioEngine.setMusicVolume(Number(e.target.value) / 100)}
            aria-label={t('music.volume')}
            className="flex-1 accent-emerald-400 h-1.5 cursor-pointer"
          />
          <span className="font-mono-num text-[11px] font-bold text-amber-300 w-9 text-right">
            {Math.round(audioState.musicVolume * 100)}%
          </span>
        </div>
      </div>

      {/* Station List */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
          📻 {t('music.stations')}
        </div>
        <div className={compact ? 'space-y-1.5' : 'grid grid-cols-1 sm:grid-cols-2 gap-2'}>
          {CONGO_TRACKS.map((track) => {
            const active = track.id === audioState.trackId;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => audioEngine.selectTrack(track.id, true)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-emerald-500/20 border-emerald-400/70 text-white shadow'
                    : 'bg-slate-950/80 hover:bg-slate-900 border-slate-800 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl shrink-0">{track.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{track.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {track.genre} · {track.cityTag}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded shrink-0 ${
                    active && audioState.playing
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {active && audioState.playing ? '▶ LIVE' : `${track.bpm} BPM`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
