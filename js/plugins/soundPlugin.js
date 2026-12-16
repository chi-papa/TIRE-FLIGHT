const BGM_CANDIDATES = ['./bgm.mp3', './Bgm.mp3'];

export const soundPlugin = {
  name: 'soundPlugin',
  ctx: null,
  masterGain: null,
  noiseBuffer: null,
  loopsStarted: false,
  nodes: {},
  bgm: null,
  bgmIndex: 0,
  bgmStarted: false,
  bgmRequested: false,

  init(kernel) {
    this.bgmIndex = 0;
    this.bgm = new Audio(BGM_CANDIDATES[this.bgmIndex]);
    this.bgm.loop = true;
    this.bgm.volume = 0.0;
    this.bgm.preload = 'auto';

    this.bgm.addEventListener('error', () => {
      if (this.bgmIndex + 1 < BGM_CANDIDATES.length) {
        this.bgmIndex++;
        this.bgm.src = BGM_CANDIDATES[this.bgmIndex];
        this.bgm.load();
        if (this.bgmRequested) {
          this.bgmStarted = true;
          this.bgm.play().then(() => {
            this.fadeBgmTo(0.45, 1.2);
          }).catch(() => {
            this.bgmStarted = false;
          });
        }
      }
    });

    const unlock = () => {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = 0.35;
          this.masterGain.connect(this.ctx.destination);
          this.noiseBuffer = this.createNoiseBuffer(2.0);
          this.setupContinuousLoops();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      if (this.bgm && !this.bgmStarted) {
        this.bgmRequested = true;
        this.bgmStarted = true;
        this.bgm.play().then(() => {
          this.fadeBgmTo(0.45, 1.2);
        }).catch(() => {
          this.bgmStarted = false;
        });
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    kernel.on('tire:changed', () => this.playClick(540));
    kernel.on('tread:changed', () => this.playClick(680));
    kernel.on('aim:changed', () => this.playClick(780));
    kernel.on('gauge:locked', (p) => this.playGaugeLock(p?.power ?? 0.7));
    kernel.on('phase:takeoff', () => this.playTakeoff());
    kernel.on('phase:landing', (p) => this.playLanding(p?.clean ?? true));
    kernel.on('crowd:cheer', (p) => this.playCrowdCheer(p?.intensity ?? 1.0));
    kernel.on('run:scored', (res) => this.playResultJingle(res?.rank ?? 8));
  },

  safeTarget(param, value, time, timeConstant) {
    if (!param || !Number.isFinite(value) || !Number.isFinite(time)) return;
    param.setTargetAtTime(value, time, timeConstant);
  },

  fadeBgmTo(targetVol, durationSec) {
    if (!this.bgm) return;
    const startVol = this.bgm.volume;
    const startTime = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - startTime) / (durationSec * 1000));
      this.bgm.volume = startVol + (targetVol - startVol) * t;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },

  createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 3.2;
    }
    return buffer;
  },

  setupContinuousLoops() {
    if (this.loopsStarted || !this.ctx) return;
    this.loopsStarted = true;

    const snowSrc = this.ctx.createBufferSource();
    snowSrc.buffer = this.noiseBuffer;
    snowSrc.loop = true;
    const snowFilter = this.ctx.createBiquadFilter();
    snowFilter.type = 'bandpass';
    snowFilter.frequency.value = 1400;
    snowFilter.Q.value = 0.7;
    const snowGain = this.ctx.createGain();
    snowGain.gain.value = 0;
    snowSrc.connect(snowFilter).connect(snowGain).connect(this.masterGain);
    snowSrc.start();

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 480;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(windGain).connect(this.masterGain);
    windSrc.start();

    this.nodes = { snowFilter, snowGain, windFilter, windGain };
  },

  onReset() {
    if (!this.ctx || !this.loopsStarted) return;
    const now = this.ctx.currentTime;
    this.safeTarget(this.nodes.snowGain.gain, 0, now, 0.1);
    this.safeTarget(this.nodes.windGain.gain, 0, now, 0.1);
  },

  update(dt, state) {
    if (!this.ctx || !this.loopsStarted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const { phase, tire, wind } = state;

    const safeSpeed = Number.isFinite(tire.speedKmh) ? Math.max(0, tire.speedKmh) : 0;
    const safeWind = Number.isFinite(wind.speed) ? Math.max(0, wind.speed) : 0;
    const speedRatio = Math.min(1, safeSpeed / 140);

    const onSnow = (phase === 'APPROACH' || phase === 'LANDING') && tire.grounded && safeSpeed > 6;
    const targetSnowGain = onSnow ? speedRatio * 0.16 : 0;
    this.safeTarget(this.nodes.snowFilter.frequency, 900 + speedRatio * 1400, now, 0.06);
    this.safeTarget(this.nodes.snowGain.gain, targetSnowGain, now, 0.06);

    const inAir = phase === 'FLIGHT';
    const targetWindGain = inAir ? 0.05 + speedRatio * 0.18 + Math.min(0.08, safeWind * 0.012) : 0;
    this.safeTarget(this.nodes.windFilter.frequency, 320 + speedRatio * 680, now, 0.08);
    this.safeTarget(this.nodes.windGain.gain, targetWindGain, now, 0.08);
  },

  playClick(freq = 600) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.045);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  },

  playGaugeLock(power) {
    if (!this.ctx) return;
    const safePow = Number.isFinite(power) ? power : 0.7;
    const now = this.ctx.currentTime;
    const base = 440 + safePow * 340;
    [base, base * 1.25].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      g.gain.setValueAtTime(0.18, now + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.16);
      osc.connect(g).connect(this.masterGain);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.18);
    });
  },

  playTakeoff() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(350, now);
    filt.frequency.exponentialRampToValueAtTime(1600, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(filt).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.35);
  },

  playLanding(clean) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(clean ? 115 : 85, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    og.gain.setValueAtTime(clean ? 0.32 : 0.38, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(og).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = clean ? 1500 : 700;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(clean ? 0.22 : 0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(filt).connect(ng).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.28);
  },

  playCrowdCheer(intensity = 1.0) {
    if (!this.ctx) return;
    const safeInt = Number.isFinite(intensity) ? Math.min(1.5, Math.max(0.1, intensity)) : 1.0;
    const now = this.ctx.currentTime;
    const dur = 2.4;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(700, now);
    filt.frequency.linearRampToValueAtTime(1100, now + 0.55);
    filt.frequency.linearRampToValueAtTime(750, now + dur);
    filt.Q.value = 1.1;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24 * safeInt, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filt).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  },

  playResultJingle(rank) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = rank <= 3 ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 493.88, 587.33];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.42);
    });
  },
};
