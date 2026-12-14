// Hybrid Sound Engine for Earphone-First & iOS Safari Compatible Listening:
// - Uses static ASSET_MANIFEST (zero 404 HEAD requests)
// - Synchronous audio.play() inside user gesture call stack for iOS Safari compliance
// - True 1.5s BGM crossfade & fade-in with seamless loop
// - Multi-channel round-robin SFX pool with currentTime = 0 for rapid taps (volume 0.85)
// - Seamless Web Audio API fallback when MP3 samples are not configured

import { ASSET_MANIFEST } from './assetManifest.js';

const BGM_VOLUME = 0.25;
const SFX_VOLUME = 0.65;
const CROSSFADE_MS = 1500;
const SFX_POOL_SIZE = 6;

// Space x Mood specific ambient BGM mapping (100% real MP3s, distinct per mood)
const MOOD_BGM_MAP = {
  nature: {
    angry: { url: './public/assets/audio/fire_ambience.mp3', volume: 0.26 },
    heavy: { url: './public/assets/audio/relaxing_stream.mp3', volume: 0.36 },
    anxious: { url: './public/assets/audio/gentle_rain.mp3', volume: 0.45 },
    rest: { url: './public/assets/audio/forest_morning.mp3', volume: 0.3 },
  },
  stoic: {
    angry: { url: './public/assets/audio/fire_ambience.mp3', volume: 0.26 },
    heavy: { url: './public/assets/audio/relaxing_stream.mp3', volume: 0.36 },
    anxious: { url: './public/assets/audio/gentle_rain.mp3', volume: 0.45 },
    rest: { url: './public/assets/audio/forest_morning.mp3', volume: 0.3 },
  },
  buddhism: {
    angry: { url: './public/assets/audio/temple_moktak.mp3', volume: 0.28 },
    heavy: { url: './public/assets/audio/gentle_rain.mp3', volume: 0.48 },
    anxious: { url: './public/assets/audio/temple_stillness.mp3', volume: 0.28 },
    rest: { url: './public/assets/audio/singing_bowl_ambient.mp3', volume: 0.35, startAt: 2.2, fadeInMs: 600 },
  },
  zen: {
    angry: { url: './public/assets/audio/singing_bowl_ambient.mp3', volume: 0.35, startAt: 2.2, fadeInMs: 600 },
    heavy: { url: './public/assets/audio/relaxing_stream.mp3', volume: 0.36 },
    anxious: { url: './public/assets/audio/temple_stillness.mp3', volume: 0.28 },
    rest: { url: './public/assets/audio/pure_meditation.mp3', volume: 0.28 },
  },
  christian: {
    angry: { url: './public/assets/audio/church_bell.mp3', volume: 0.26 },
    heavy: { url: './public/assets/audio/minimal_piano.mp3', volume: 0.26 },
    anxious: { url: './public/assets/audio/chapel_choir.mp3', volume: 0.24 },
    rest: { url: './public/assets/audio/uplifting_pad.mp3', volume: 0.24 },
  },
  catholic: {
    angry: { url: './public/assets/audio/cathedral_hymn.mp3', volume: 0.22 },
    heavy: { url: './public/assets/audio/cathedral_clock.mp3', volume: 0.25 },
    anxious: { url: './public/assets/audio/cathedral_strings.mp3', volume: 0.24 },
    rest: { url: './public/assets/audio/cathedral_organ.mp3', volume: 0.24 },
  },
};

class MindPauseSoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isMuted = false;
    this.ambientNodes = [];
    this.bgmAudio = null;
    this.currentBgmUrl = null;
    this.currentBgmTargetVol = BGM_VOLUME;
    this.activeFades = new Map();
    this.currentAmbient = null;
    this.sfxPools = new Map();
    this.sfxTimers = new WeakMap();
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
    if (this.bgmAudio) {
      this._clearFade(this.bgmAudio);
      this.bgmAudio.muted = this.isMuted;
      this.bgmAudio.volume = this.isMuted ? 0 : this.currentBgmTargetVol;
    }
    return this.isMuted;
  }

  _clearFade(audio) {
    const timer = this.activeFades.get(audio);
    if (timer) {
      clearInterval(timer);
      this.activeFades.delete(audio);
    }
  }

  _fadeAudio(audio, fromVol, toVol, durationMs, onDone) {
    this._clearFade(audio);
    const steps = Math.max(1, Math.round(durationMs / 50));
    let step = 0;
    audio.muted = this.isMuted;
    try {
      audio.volume = this.isMuted ? 0 : Math.max(0, Math.min(1, fromVol));
    } catch {}

    const timer = setInterval(() => {
      step += 1;
      const ratio = Math.min(1, step / steps);
      const eased = ratio * ratio * (3 - 2 * ratio);
      const nextVol = fromVol + (toVol - fromVol) * eased;
      try {
        audio.volume = this.isMuted ? 0 : Math.max(0, Math.min(1, nextVol));
      } catch {}

      if (step >= steps) {
        clearInterval(timer);
        this.activeFades.delete(audio);
        if (typeof onDone === 'function') onDone();
      }
    }, 50);

    this.activeFades.set(audio, timer);
  }

  _stopSynthNodes() {
    for (const node of this.ambientNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        node.disconnect();
      } catch {}
    }
    this.ambientNodes = [];
  }

  _fadeOutAndDisposeBgm(audio, fadeMs) {
    if (!audio) return;
    const startVol = this.isMuted ? 0 : audio.volume;
    if (startVol <= 0.002 || fadeMs <= 0) {
      this._clearFade(audio);
      try {
        audio.pause();
        audio.src = '';
      } catch {}
      return;
    }
    this._fadeAudio(audio, startVol, 0, fadeMs, () => {
      try {
        audio.pause();
        audio.src = '';
      } catch {}
    });
  }

  stopAmbient(fadeMs = 600) {
    this._stopSynthNodes();
    if (this.bgmAudio) {
      const oldAudio = this.bgmAudio;
      this.bgmAudio = null;
      this._fadeOutAndDisposeBgm(oldAudio, fadeMs);
    }
    this.currentBgmUrl = null;
    this.currentAmbient = null;
  }

  _getSfxPool(url) {
    let entry = this.sfxPools.get(url);
    if (!entry) {
      const channels = Array.from({ length: SFX_POOL_SIZE }, () => {
        const a = new Audio(url);
        a.preload = 'auto';
        return a;
      });
      entry = { channels, cursor: 0 };
      this.sfxPools.set(url, entry);
    }
    return entry;
  }

  _tryPlayRealSfx(sfxKey, volume = SFX_VOLUME, maxDurationMs = 0) {
    if (this.isMuted) return true;
    const url = ASSET_MANIFEST.sfx[sfxKey];
    if (!url) return false;

    const pool = this._getSfxPool(url);
    const ch = pool.channels[pool.cursor];
    pool.cursor = (pool.cursor + 1) % pool.channels.length;

    const prevTimer = this.sfxTimers.get(ch);
    if (prevTimer) {
      clearTimeout(prevTimer);
      this.sfxTimers.delete(ch);
    }
    this._clearFade(ch);

    try {
      ch.pause();
      ch.currentTime = 0;
    } catch {}
    ch.muted = this.isMuted;
    try {
      ch.volume = this.isMuted ? 0 : volume;
    } catch {}
    ch.play().catch(() => {});

    if (maxDurationMs > 0) {
      const fadeMs = Math.min(600, Math.floor(maxDurationMs * 0.35));
      const holdMs = Math.max(200, maxDurationMs - fadeMs);
      const t = setTimeout(() => {
        this.sfxTimers.delete(ch);
        if (!ch.paused) {
          this._fadeAudio(ch, ch.volume, 0, fadeMs, () => {
            try {
              ch.pause();
              ch.currentTime = 0;
            } catch {}
          });
        }
      }, holdMs);
      this.sfxTimers.set(ch, t);
    }
    return true;
  }

  // Synchronous startAmbient so iOS Safari allows playback directly inside tap gesture
  startAmbient(lang, assetKey, fallbackType, emotionId = null) {
    this.init();
    const signature = `${lang}:${assetKey}:${emotionId || 'home'}:${fallbackType}`;
    if (this.currentAmbient === signature && (this.bgmAudio || this.ambientNodes.length > 0)) {
      return;
    }

    const moodCfg = emotionId && MOOD_BGM_MAP[assetKey] && MOOD_BGM_MAP[assetKey][emotionId];
    const spaceCfg = ASSET_MANIFEST.spaceBgm[lang] && ASSET_MANIFEST.spaceBgm[lang][assetKey];
    const chosen = moodCfg || spaceCfg || null;

    if (chosen && chosen.synth) {
      this.currentAmbient = signature;
      const prevBgm = this.bgmAudio;
      this.bgmAudio = null;
      this.currentBgmUrl = null;
      this._stopSynthNodes();
      if (prevBgm) {
        this._fadeOutAndDisposeBgm(prevBgm, CROSSFADE_MS);
      }
      this._startSynthAmbient(chosen.synth);
      return;
    }

    const chosenUrl = chosen ? chosen.url : null;
    const targetVol = chosen && typeof chosen.volume === 'number' ? chosen.volume : BGM_VOLUME;
    const startAt = chosen && typeof chosen.startAt === 'number' ? chosen.startAt : 0;
    const fadeInMs = chosen && typeof chosen.fadeInMs === 'number' ? chosen.fadeInMs : CROSSFADE_MS;

    // Keep seamless playback if resolved track is already active
    if (chosenUrl && chosenUrl === this.currentBgmUrl && this.bgmAudio && !this.bgmAudio.paused) {
      this.currentAmbient = signature;
      this.currentBgmTargetVol = targetVol;
      if (!this.isMuted && Math.abs(this.bgmAudio.volume - targetVol) > 0.03) {
        this._fadeAudio(this.bgmAudio, this.bgmAudio.volume, targetVol, 500);
      }
      return;
    }

    this.currentAmbient = signature;

    // Crossfade out previous BGM over 1.5s
    const prevBgm = this.bgmAudio;
    this.bgmAudio = null;
    this.currentBgmUrl = null;
    this._stopSynthNodes();
    if (prevBgm) {
      this._fadeOutAndDisposeBgm(prevBgm, CROSSFADE_MS);
    }

    if (chosenUrl) {
      const audio = new Audio(chosenUrl);
      audio.loop = true;
      audio.preload = 'auto';
      audio.muted = this.isMuted;
      try {
        audio.volume = 0;
      } catch {}
      this.bgmAudio = audio;
      this.currentBgmUrl = chosenUrl;
      this.currentBgmTargetVol = targetVol;

      if (startAt > 0) {
        audio.addEventListener(
          'loadedmetadata',
          () => {
            try {
              if (audio.duration && startAt < audio.duration - 1) {
                audio.currentTime = startAt;
              }
            } catch {}
          },
          { once: true }
        );
      }

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (this.bgmAudio !== audio) return;
            if (startAt > 0 && audio.currentTime < startAt - 0.2) {
              try {
                audio.currentTime = startAt;
              } catch {}
            }
            this._fadeAudio(audio, 0, targetVol, fadeInMs);
          })
          .catch(() => {
            if (this.bgmAudio === audio) {
              this.bgmAudio = null;
              this.currentBgmUrl = null;
              this._startSynthAmbient(fallbackType);
            }
          });
      } else {
        this._fadeAudio(audio, 0, targetVol, fadeInMs);
      }
      return;
    }

    this._startSynthAmbient(fallbackType);
  }

  _startSynthAmbient(type) {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;

    if (type === 'rainFire') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
        data[i] *= 2.3;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 580;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 1.5);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start();
      this.ambientNodes.push(noise, filter, gain);
      return;
    }

    const chordMap = {
      temple: [146.83, 220.0, 293.66],
      zen: [174.61, 261.63, 349.23],
      piano: [130.81, 196.0, 246.94, 329.63],
      chapel: [110.0, 164.81, 220.0, 261.63],
    };
    const freqs = chordMap[type] || chordMap.temple;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = type === 'chapel' ? 420 : 680;
    lp.connect(this.masterGain);
    this.ambientNodes.push(lp);

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.048 : 0.018, ctx.currentTime + 1.5);
      osc.connect(gain);
      gain.connect(lp);
      osc.start();
      this.ambientNodes.push(osc, gain);
    });
  }

  playMoktak() {
    this.init();
    if (this.isMuted) return;
    if (this._tryPlayRealSfx('moktak', SFX_VOLUME)) return;
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const freqs = [520, 1045, 1620];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.14);
      const amp = i === 0 ? 0.55 : i === 1 ? 0.22 : 0.08;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19 - i * 0.03);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    });
  }

  playSingingBowl() {
    this.init();
    if (this.isMuted) return;
    if (this._tryPlayRealSfx('singingbowl', SFX_VOLUME)) return;
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const partials = [
      { f: 256, a: 0.34, d: 3.8 },
      { f: 258.2, a: 0.17, d: 3.6 },
      { f: 718, a: 0.11, d: 2.6 },
      { f: 1380, a: 0.04, d: 1.6 },
    ];
    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.a, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + p.d);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.d + 0.05);
    });
  }

  playFireRelease() {
    this.init();
    if (this.isMuted) return;
    if (this._tryPlayRealSfx('fire', SFX_VOLUME, 2400)) return;
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 1.4);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.9);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  playBeadClick() {
    this.init();
    if (this.isMuted) return;
    if (this._tryPlayRealSfx('bead', SFX_VOLUME)) return;
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.05);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playChime(_lang = 'ko', volume = SFX_VOLUME) {
    this.init();
    if (this.isMuted) return;
    if (this._tryPlayRealSfx('bell', volume)) return;
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = now + i * 0.12;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.65);
    });
  }
}

export const soundEngine = new MindPauseSoundEngine();
