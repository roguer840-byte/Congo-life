// Procedural Web Audio API Congolese music synthesizer, radio stations & game SFX (zero external audio files)

export type CongoTrackId = 'rumba' | 'soukous' | 'ndombolo' | 'likembe' | 'gospel';

export interface CongoTrackInfo {
  id: CongoTrackId;
  title: string;
  artistTag: string;
  genre: string;
  cityTag: string;
  bpm: number;
  emoji: string;
}

export const CONGO_TRACKS: CongoTrackInfo[] = [
  {
    id: 'rumba',
    title: 'Kinshasa Sunset Rumba',
    artistTag: 'Orchestre Gombe',
    genre: 'Congolese Rumba',
    cityTag: 'Kinshasa',
    bpm: 104,
    emoji: '🎸',
  },
  {
    id: 'soukous',
    title: 'Matonge Sebene Fire',
    artistTag: 'Les Stars de Matonge',
    genre: 'Soukous Sebene',
    cityTag: 'Kinshasa · Matonge',
    bpm: 126,
    emoji: '🔥',
  },
  {
    id: 'ndombolo',
    title: 'Boulevard Ndombolo',
    artistTag: 'DJ Fleuve Congo',
    genre: 'Ndombolo Club',
    cityTag: 'Brazza & Kin',
    bpm: 132,
    emoji: '💃',
  },
  {
    id: 'likembe',
    title: 'Kivu Likembe Breeze',
    artistTag: 'Lac Kivu Acoustic',
    genre: 'Likembe & Acoustic',
    cityTag: 'Goma',
    bpm: 94,
    emoji: '🌿',
  },
  {
    id: 'gospel',
    title: 'Lubumbashi Praise Groove',
    artistTag: 'Chorale Katanga',
    genre: 'Congolese Gospel',
    cityTag: 'Lubumbashi',
    bpm: 114,
    emoji: '🎶',
  },
];

export interface CongoAudioState {
  muted: boolean;
  playing: boolean;
  trackId: CongoTrackId;
  musicVolume: number;
  partyMode: boolean;
}

interface TrackPattern {
  stepMs: number;
  // 32-step (2 bars of 16th notes) melodic patterns in MIDI note numbers (null = rest)
  lead: (number | null)[];
  rythm: (number | null)[];
  bass: (number | null)[];
  chords: (number[] | null)[]; // triggered on chord steps
  guitarBright: number;
  guitarTone: 'clean' | 'sebene' | 'likembe' | 'nylon';
  hasBrass: boolean;
  hasCongas: boolean;
  hasKick: boolean;
  hasLokole: boolean;
}

const STORAGE_MUTED_KEY = 'congolife_audio_muted_v2';
const STORAGE_TRACK_KEY = 'congolife_music_track';
const STORAGE_VOL_KEY = 'congolife_music_volume';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Authentic Congolese I - IV - V - IV progressions & interlocking 16th-note sebene lines
const TRACK_PATTERNS: Record<CongoTrackId, TrackPattern> = {
  // Classic Congolese Rumba in G major (G - C - D - C) — swaying, lyrical dual-guitar melody
  rumba: {
    stepMs: 144, // ~104 BPM 16th notes
    guitarBright: 2400,
    guitarTone: 'clean',
    hasBrass: false,
    hasCongas: true,
    hasKick: true,
    hasLokole: true,
    // Bar 1: Gmaj -> Cmaj | Bar 2: Dmaj -> Cmaj
    lead: [
      79, null, 76, 79, 83, null, 81, 79,
      76, null, 72, 76, 79, null, 76, 74,
      78, null, 74, 78, 81, null, 79, 78,
      76, 79, 81, null, 79, 76, 74, null,
    ],
    rythm: [
      67, null, 71, null, 67, 71, 74, null,
      72, null, 76, null, 72, 76, 79, null,
      69, null, 74, null, 69, 74, 78, null,
      72, null, 76, null, 74, null, 71, null,
    ],
    bass: [
      43, null, null, 43, null, null, 47, null,
      48, null, null, 48, null, null, 52, null,
      50, null, null, 50, null, null, 54, null,
      48, null, null, 52, 50, null, 47, null,
    ],
    chords: [
      [55, 59, 62], null, null, null, null, null, null, null,
      [55, 60, 64], null, null, null, null, null, null, null,
      [57, 62, 66], null, null, null, null, null, null, null,
      [55, 60, 64], null, null, null, null, null, null, null,
    ],
  },

  // Matonge Soukous Sebene in C major (C - F - G - F) — bright cascading sebene guitar cycles
  soukous: {
    stepMs: 119, // ~126 BPM 16th notes
    guitarBright: 3400,
    guitarTone: 'sebene',
    hasBrass: true,
    hasCongas: true,
    hasKick: true,
    hasLokole: true,
    lead: [
      84, 79, 76, 79, 84, 79, 83, 79,
      81, 77, 72, 77, 81, 84, 81, 77,
      83, 79, 74, 79, 83, 86, 83, 79,
      81, 77, 72, 77, 79, 81, 79, 76,
    ],
    rythm: [
      null, 64, 67, null, 64, null, 67, null,
      null, 65, 69, null, 65, null, 69, null,
      null, 67, 71, null, 67, null, 71, null,
      null, 65, 69, null, 67, null, 64, null,
    ],
    bass: [
      48, null, 48, 52, 55, null, 52, null,
      41, null, 41, 45, 48, null, 45, null,
      43, null, 43, 47, 50, null, 47, null,
      41, null, 45, null, 43, null, 47, null,
    ],
    chords: [
      [60, 64, 67], null, null, null, null, null, null, null,
      [60, 65, 69], null, null, null, null, null, null, null,
      [59, 62, 67], null, null, null, null, null, null, null,
      [60, 65, 69], null, null, null, [59, 62, 67], null, null, null,
    ],
  },

  // Energetic Ndombolo Club groove in F major — driving percussion, brass stabs & infectious hook
  ndombolo: {
    stepMs: 113, // ~132 BPM 16th notes
    guitarBright: 3600,
    guitarTone: 'sebene',
    hasBrass: true,
    hasCongas: true,
    hasKick: true,
    hasLokole: true,
    lead: [
      77, null, 81, 84, 81, null, 79, 77,
      82, null, 86, 82, 81, 79, 77, null,
      84, 81, 79, 84, 81, 79, 76, 79,
      82, null, 81, 79, 77, null, 81, null,
    ],
    rythm: [
      65, null, 69, null, 72, null, 69, null,
      70, null, 74, null, 70, null, 69, null,
      67, null, 72, null, 76, null, 72, null,
      70, null, 74, null, 72, null, 69, null,
    ],
    bass: [
      41, null, 41, null, 48, null, 41, 45,
      46, null, 46, null, 50, null, 46, null,
      48, null, 48, null, 52, null, 48, 43,
      46, null, 48, null, 41, null, 45, null,
    ],
    chords: [
      [65, 69, 72], null, null, null, null, null, [65, 69, 72], null,
      [65, 70, 74], null, null, null, null, null, null, null,
      [64, 67, 72], null, null, null, null, null, [64, 67, 72], null,
      [65, 70, 74], null, null, null, [64, 67, 72], null, null, null,
    ],
  },

  // Kivu Likembe & Acoustic Guitar in D major — gentle thumb-piano chimes & warm nylon chords
  likembe: {
    stepMs: 159, // ~94 BPM 16th notes
    guitarBright: 2100,
    guitarTone: 'likembe',
    hasBrass: false,
    hasCongas: true,
    hasKick: false,
    hasLokole: true,
    lead: [
      74, null, 78, 81, null, 86, 81, 78,
      79, null, 83, 86, null, 83, 79, null,
      81, null, 85, 88, null, 85, 81, 78,
      79, 78, 74, null, 76, null, 74, null,
    ],
    rythm: [
      62, 66, 69, null, 66, 69, 74, null,
      67, 71, 74, null, 71, 74, 79, null,
      69, 73, 76, null, 73, 76, 81, null,
      67, 71, 74, null, 69, 73, 66, null,
    ],
    bass: [
      50, null, null, null, 54, null, 50, null,
      43, null, null, null, 47, null, 43, null,
      45, null, null, null, 49, null, 45, null,
      43, null, null, null, 45, null, 50, null,
    ],
    chords: [
      [57, 62, 66], null, null, null, null, null, null, null,
      [59, 62, 67], null, null, null, null, null, null, null,
      [57, 61, 64], null, null, null, null, null, null, null,
      [59, 62, 67], null, null, null, [57, 61, 64], null, null, null,
    ],
  },

  // Lubumbashi Gospel Sebene in Eb major — uplifting choir-organ chords & joyful praise guitar
  gospel: {
    stepMs: 131, // ~114 BPM 16th notes
    guitarBright: 3000,
    guitarTone: 'clean',
    hasBrass: true,
    hasCongas: true,
    hasKick: true,
    hasLokole: true,
    lead: [
      75, null, 79, 82, 87, null, 84, 82,
      80, null, 75, 80, 84, null, 82, 80,
      82, null, 79, 82, 86, null, 84, 82,
      80, 82, 84, null, 82, 79, 75, null,
    ],
    rythm: [
      63, null, 67, 70, null, 67, 70, null,
      68, null, 72, 75, null, 72, 75, null,
      70, null, 74, 77, null, 74, 77, null,
      68, null, 72, null, 70, null, 67, null,
    ],
    bass: [
      39, null, 39, 43, 46, null, 43, null,
      44, null, 44, 48, 51, null, 48, null,
      46, null, 46, 50, 53, null, 50, null,
      44, null, 48, null, 46, null, 43, null,
    ],
    chords: [
      [58, 63, 67], null, null, null, null, null, null, null,
      [60, 63, 68], null, null, null, null, null, null, null,
      [58, 62, 65], null, null, null, null, null, null, null,
      [60, 63, 68], null, null, null, [58, 62, 65], null, null, null,
    ],
  },
};

class CongoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private guitarDelay: DelayNode | null = null;
  private rainGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private playing = false;
  private trackId: CongoTrackId = 'rumba';
  private prePartyTrackId: CongoTrackId | null = null;
  private musicVolume = 0.72;
  private partyMode = false;

  private loopTimer: number | null = null;
  private stepIdx = 0;
  private listeners = new Set<(state: CongoAudioState) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedMute = window.localStorage.getItem(STORAGE_MUTED_KEY);
        if (savedMute === '1') this.muted = true;
        const savedTrack = window.localStorage.getItem(STORAGE_TRACK_KEY) as CongoTrackId | null;
        if (savedTrack && savedTrack in TRACK_PATTERNS) {
          this.trackId = savedTrack;
        }
        const savedVol = Number(window.localStorage.getItem(STORAGE_VOL_KEY));
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          this.musicVolume = savedVol;
        }
      } catch {
        // ignore storage access issues
      }
    }
  }

  public getState(): CongoAudioState {
    return {
      muted: this.muted,
      playing: this.playing && !this.muted,
      trackId: this.trackId,
      musicVolume: this.musicVolume,
      partyMode: this.partyMode,
    };
  }

  public getCurrentTrack(): CongoTrackInfo {
    return CONGO_TRACKS.find((t) => t.id === this.trackId) || CONGO_TRACKS[0];
  }

  public subscribe(listener: (state: CongoAudioState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private persistPreferences() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_MUTED_KEY, this.muted ? '1' : '0');
      window.localStorage.setItem(STORAGE_TRACK_KEY, this.trackId);
      window.localStorage.setItem(STORAGE_VOL_KEY, String(this.musicVolume));
    } catch {
      // ignore storage errors
    }
  }

  public unlockFromGesture() {
    if (this.muted) return;
    this.init();
    if (!this.playing && this.ctx && this.ctx.state === 'running') {
      this.startAmbience();
    } else if (this.ctx) {
      this.ctx
        .resume()
        .then(() => {
          if (!this.muted && !this.playing) {
            this.startAmbience();
          }
        })
        .catch(() => {});
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.persistPreferences();
    if (!this.muted) {
      this.init();
      this.startAmbience();
    } else {
      this.stopAmbience();
    }
    this.emit();
    return this.muted;
  }

  public setMuted(mute: boolean) {
    if (this.muted === mute) return;
    this.toggleMute();
  }

  public togglePlay(): boolean {
    if (this.muted || !this.playing) {
      this.muted = false;
      this.persistPreferences();
      this.init();
      this.startAmbience();
    } else {
      this.stopAmbience();
    }
    this.emit();
    return this.playing;
  }

  public selectTrack(trackId: CongoTrackId, autoPlay = true) {
    if (!(trackId in TRACK_PATTERNS)) return;
    this.trackId = trackId;
    this.stepIdx = 0;
    this.persistPreferences();
    if (autoPlay) {
      this.muted = false;
      this.persistPreferences();
      this.init();
      this.stopAmbience();
      this.startAmbience();
    } else if (!this.muted && this.playing) {
      this.stopAmbience();
      this.startAmbience();
    }
    this.emit();
  }

  public nextTrack() {
    const idx = CONGO_TRACKS.findIndex((t) => t.id === this.trackId);
    const next = CONGO_TRACKS[(idx + 1) % CONGO_TRACKS.length];
    this.selectTrack(next.id, true);
  }

  public prevTrack() {
    const idx = CONGO_TRACKS.findIndex((t) => t.id === this.trackId);
    const prev = CONGO_TRACKS[(idx - 1 + CONGO_TRACKS.length) % CONGO_TRACKS.length];
    this.selectTrack(prev.id, true);
  }

  public setMusicVolume(vol: number) {
    const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
    this.musicVolume = clamped;
    this.persistPreferences();
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(clamped * 0.42, this.ctx.currentTime, 0.05);
    }
    this.emit();
  }

  public setPartyMode(enabled: boolean) {
    if (this.partyMode === enabled) return;
    this.partyMode = enabled;
    if (enabled) {
      if (this.trackId !== 'soukous' && this.trackId !== 'ndombolo') {
        this.prePartyTrackId = this.trackId;
        this.trackId = 'ndombolo';
      }
    } else if (this.prePartyTrackId) {
      this.trackId = this.prePartyTrackId;
      this.prePartyTrackId = null;
    }
    if (!this.muted && this.playing) {
      this.stopAmbience();
      this.startAmbience();
    }
    this.emit();
  }

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.masterComp) {
      this.masterComp = this.ctx.createDynamicsCompressor();
      this.masterComp.threshold.value = -16;
      this.masterComp.knee.value = 18;
      this.masterComp.ratio.value = 4;
      this.masterComp.attack.value = 0.004;
      this.masterComp.release.value = 0.16;
      this.masterComp.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume * 0.42;
      this.musicBus.connect(this.masterComp);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.6;
      this.sfxBus.connect(this.masterComp);

      // Subtle Congolese studio slapback/chorus delay for guitars & likembe
      this.guitarDelay = this.ctx.createDelay(0.5);
      this.guitarDelay.delayTime.value = 0.175;
      const delayFb = this.ctx.createGain();
      delayFb.gain.value = 0.19;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2100;
      const delayOut = this.ctx.createGain();
      delayOut.gain.value = 0.24;

      this.guitarDelay.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(this.guitarDelay);
      delayFilter.connect(delayOut);
      delayOut.connect(this.musicBus);

      // Reusable 1-second white-noise buffer for shakers, snares & rain
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
  }

  private startAmbience() {
    if (!this.ctx || this.loopTimer !== null || this.muted) return;
    const pattern = TRACK_PATTERNS[this.trackId];
    const intervalMs = this.partyMode ? Math.max(96, Math.round(pattern.stepMs * 0.92)) : pattern.stepMs;
    this.playing = true;
    this.loopTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      this.triggerStep(TRACK_PATTERNS[this.trackId]);
    }, intervalMs);
    this.emit();
  }

  private stopAmbience() {
    if (this.loopTimer !== null) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.playing = false;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
    }
    this.emit();
  }

  private triggerStep(pat: TrackPattern) {
    if (!this.ctx || !this.musicBus) return;
    const step = this.stepIdx % 32;
    const barLoop = Math.floor(this.stepIdx / 32);
    this.stepIdx++;
    const now = this.ctx.currentTime;

    // 1. Congolese Lead Guitar / Likembe Melody
    const leadMidi = pat.lead[step];
    if (leadMidi !== null) {
      // Subtle octaves / variation every 2nd bar cycle for lively human phrasing
      const variationShift = barLoop % 4 === 3 && step >= 24 ? 12 : 0;
      const freq = midiToFreq(leadMidi + (variationShift === 12 && leadMidi < 79 ? 12 : 0));
      if (pat.guitarTone === 'likembe') {
        this.playLikembeNote(freq, now, 0.28, 0.17);
      } else {
        this.playGuitarNote(freq, now, pat.guitarTone === 'sebene' ? 0.19 : 0.26, 0.15, pat.guitarBright);
      }
    }

    // 2. Interlocking Mi-Solo / Rhythm Guitar
    const rhythmMidi = pat.rythm[step];
    if (rhythmMidi !== null) {
      const freq = midiToFreq(rhythmMidi);
      if (pat.guitarTone === 'likembe') {
        this.playLikembeNote(freq, now, 0.22, 0.11);
      } else {
        this.playGuitarNote(freq, now, 0.16, 0.095, pat.guitarBright * 0.78);
      }
    }

    // 3. Warm Electric Bass
    const bassMidi = pat.bass[step];
    if (bassMidi !== null) {
      this.playBassNote(midiToFreq(bassMidi), now, 0.24, 0.24);
    }

    // 4. Brass Stabs / Organ Pad
    const chord = pat.chords[step];
    if (chord) {
      if (pat.hasBrass && (this.partyMode || step === 0 || step === 16 || step === 22)) {
        this.playBrassChord(chord, now, this.partyMode ? 0.16 : 0.28, this.partyMode ? 0.08 : 0.055);
      } else {
        this.playOrganPad(chord, now, 0.75, 0.045);
      }
    }

    // 5. Congolese Percussion Section (Kick, Congas/Tumbadora, Lokole, Shaker)
    if (pat.hasKick) {
      if (step % 4 === 0 || (this.partyMode && step % 8 === 6)) {
        this.playKick(now, this.partyMode ? 0.28 : 0.21);
      }
    }
    if (pat.hasCongas) {
      // Classic Congolese Rumba/Soukous tumbadora pattern
      if (step % 8 === 3 || step % 8 === 6) {
        this.playConga(now, 195, 0.14);
      } else if (step % 8 === 7) {
        this.playConga(now, 275, 0.1);
      }
    }
    if (pat.hasLokole) {
      // 3-2 clave / lokole wooden slit drum rhythm
      if (step % 16 === 0 || step % 16 === 3 || step % 16 === 6 || step % 16 === 10 || step % 16 === 12) {
        this.playLokole(now, step % 16 === 6 ? 980 : 790, 0.065);
      }
    }
    // Crisp 16th-note shaker pulse
    if (step % 2 === 0 || this.partyMode) {
      this.playShaker(now, step % 4 === 2 ? 0.048 : 0.025);
    }
  }

  private playGuitarNote(freq: number, now: number, dur: number, vol: number, brightHz: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 1.003, now); // subtle chorus shimmer

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(brightHz, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, brightHz * 0.32), now + dur);

    const mix1 = this.ctx.createGain();
    const mix2 = this.ctx.createGain();
    mix1.gain.value = 0.72;
    mix2.gain.value = 0.28;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc1.connect(mix1);
    osc2.connect(mix2);
    mix1.connect(filter);
    mix2.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);
    if (this.guitarDelay) env.connect(this.guitarDelay);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.03);
    osc2.stop(now + dur + 0.03);
  }

  private playLikembeNote(freq: number, now: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicBus) return;
    const fund = this.ctx.createOscillator();
    const tine = this.ctx.createOscillator();
    fund.type = 'sine';
    tine.type = 'sine';
    fund.frequency.setValueAtTime(freq, now);
    tine.frequency.setValueAtTime(freq * 2.98, now);

    const fEnv = this.ctx.createGain();
    fEnv.gain.setValueAtTime(0.0001, now);
    fEnv.gain.linearRampToValueAtTime(vol, now + 0.006);
    fEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const tEnv = this.ctx.createGain();
    tEnv.gain.setValueAtTime(0.0001, now);
    tEnv.gain.linearRampToValueAtTime(vol * 0.32, now + 0.003);
    tEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    fund.connect(fEnv);
    tine.connect(tEnv);
    fEnv.connect(this.musicBus);
    tEnv.connect(this.musicBus);
    if (this.guitarDelay) fEnv.connect(this.guitarDelay);

    fund.start(now);
    tine.start(now);
    fund.stop(now + dur + 0.02);
    tine.stop(now + 0.06);
  }

  private playBassNote(freq: number, now: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private playOrganPad(midis: number[], now: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    filter.connect(env);
    env.connect(this.musicBus);

    for (const m of midis) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  }

  private playBrassChord(midis: number[], now: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.linearRampToValueAtTime(2200, now + 0.03);
    filter.frequency.exponentialRampToValueAtTime(850, now + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    filter.connect(env);
    env.connect(this.musicBus);

    for (const m of midis) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(m), now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    }
  }

  private playKick(now: number, vol: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.11);
    env.gain.setValueAtTime(vol, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(env);
    env.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  private playConga(now: number, pitchHz: number, vol: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchHz * 1.18, now);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.85, now + 0.09);
    env.gain.setValueAtTime(vol, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(env);
    env.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private playLokole(now: number, pitchHz: number, vol: number) {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz, now);
    env.gain.setValueAtTime(vol, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    osc.connect(env);
    env.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  private playShaker(now: number, vol: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5400;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vol, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    src.connect(hp);
    hp.connect(env);
    env.connect(this.musicBus);
    src.start(now);
    src.stop(now + 0.04);
  }

  public setWeatherRain(isRain: boolean) {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    if (isRain && !this.rainGain) {
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.25;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.04;
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      noise.start();
      this.rainGain = gain;
    } else if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(isRain ? 0.04 : 0.0001, this.ctx.currentTime, 0.3);
    }
  }

  public playCoinSound() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.09, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.25);
    });
  }

  public playDoorOpen() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCashRegister() {
    this.playCoinSound();
  }

  public playCook() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(392, now);
    osc.frequency.setValueAtTime(493.88, now + 0.08);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playShower() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.2;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now);
  }

  public playClick() {
    if (this.muted) return;
    this.init();
    if (!this.ctx || !this.sfxBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.045, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.06);
  }
}

export const audioEngine = new CongoAudioEngine();
