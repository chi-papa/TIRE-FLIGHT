export const soundPlugin = {
  name: 'soundPlugin',
  ctx: null,
  masterGain: null,
  noiseBuffer: null,
  loopsStarted: false,
  nodes: {},

  init(kernel) {
    // ブラウザの自動再生ポリシー対策：初回操作で AudioContext を起動
    const unlock = () => {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.45;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(2.0);
        this.setupContinuousLoops();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    // カーネルイベント購読
    kernel.on('tire:changed', () => this.playClick(520));
    kernel.on('tread:changed', () => this.playClick(680));
    kernel.on('gauge:locked', (p) => this.playGaugeLock(p?.power ?? 0.7));
    kernel.on('phase:takeoff', () => this.playTakeoff());
    kernel.on('phase:landing', (p) => this.playLanding(p?.clean ?? true));
    kernel.on('crowd:cheer', (p) => this.playCrowdCheer(p?.intensity ?? 1.0));
    kernel.on('run:scored', (res) => this.playResultJingle(res?.rank ?? 8));
  },

  createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  },

  setupContinuousLoops() {
    if (this.loopsStarted || !this.ctx) return;
    this.loopsStarted = true;

    // 1. タイヤ回転うなり音（RPM連動）
    const rpmOsc = this.ctx.createOscillator();
    rpmOsc.type = 'sawtooth';
    rpmOsc.frequency.value = 50;
    const rpmFilter = this.ctx.createBiquadFilter();
    rpmFilter.type = 'lowpass';
    rpmFilter.frequency.value = 240;
    const rpmGain = this.ctx.createGain();
    rpmGain.gain.value = 0;
    rpmOsc.connect(rpmFilter).connect(rpmGain).connect(this.masterGain);
    rpmOsc.start();

    // 2. 雪面滑走音（ザーッという帯域ノイズ）
    const snowSrc = this.ctx.createBufferSource();
    snowSrc.buffer = this.noiseBuffer;
    snowSrc.loop = true;
    const snowFilter = this.ctx.createBiquadFilter();
    snowFilter.type = 'bandpass';
    snowFilter.frequency.value = 1200;
    snowFilter.Q.value = 0.8;
    const snowGain = this.ctx.createGain();
    snowGain.gain.value = 0;
    snowSrc.connect(snowFilter).connect(snowGain).connect(this.masterGain);
    snowSrc.start();

    // 3. 空中風切り音（ゴーッという風音）
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 1.4;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(windGain).connect(this.masterGain);
    windSrc.start();

    this.nodes = { rpmOsc, rpmFilter, rpmGain, snowFilter, snowGain, windFilter, windGain };
  },

  onReset() {
    if (!this.ctx || !this.loopsStarted) return;
    const now = this.ctx.currentTime;
    this.nodes.rpmGain.gain.setTargetAtTime(0, now, 0.08);
    this.nodes.snowGain.gain.setTargetAtTime(0, now, 0.08);
    this.nodes.windGain.gain.setTargetAtTime(0, now, 0.08);
  },

  update(dt, state) {
    if (!this.ctx || !this.loopsStarted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const { phase, tire, wind } = state;
    const speedRatio = Math.min(1, tire.speedKmh / 140);
    const rpmRatio = Math.min(1, tire.rpm / 900);

    // 回転うなり音（助走・空中・着地転がり中）
    const active = phase === 'APPROACH' || phase === 'FLIGHT' || phase === 'LANDING';
    const targetRpmGain = active ? 0.02 + rpmRatio * 0.14 : 0;
    this.nodes.rpmOsc.frequency.setTargetAtTime(45 + rpmRatio * 175, now, 0.05);
    this.nodes.rpmFilter.frequency.setTargetAtTime(180 + rpmRatio * 620, now, 0.05);
    this.nodes.rpmGain.gain.setTargetAtTime(targetRpmGain, now, 0.06);

    // 雪面滑走音（接地中のみ）
    const onSnow = (phase === 'APPROACH' || phase === 'LANDING') && tire.speedKmh > 5;
    const targetSnowGain = onSnow ? speedRatio * 0.24 : 0;
    this.nodes.snowFilter.frequency.setTargetAtTime(800 + speedRatio * 1800, now, 0.05);
    this.nodes.snowGain.gain.setTargetAtTime(targetSnowGain, now, 0.05);

    // 空中風切り音（飛行中メイン）
    const inAir = phase === 'FLIGHT';
    const targetWindGain = inAir ? 0.08 + speedRatio * 0.26 + Math.min(0.12, wind.speed * 0.02) : 0;
    this.nodes.windFilter.frequency.setTargetAtTime(280 + speedRatio * 750, now, 0.08);
    this.nodes.windGain.gain.setTargetAtTime(targetWindGain, now, 0.08);
  },

  // --- ワンショット効果音（SE） ---

  playClick(freq = 600) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 0.05);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  },

  playGaugeLock(power) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const base = 440 + power * 360;
    [base, base * 1.25].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      g.gain.setValueAtTime(0.22, now + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.18);
      osc.connect(g).connect(this.masterGain);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.2);
    });
  },

  playTakeoff() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.28);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  },

  playLanding(clean) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 低音インパクト
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(clean ? 130 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    og.gain.setValueAtTime(clean ? 0.38 : 0.45, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(og).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);

    // 雪の着地ノイズ
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = clean ? 1800 : 750;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(clean ? 0.28 : 0.38, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (clean ? 0.22 : 0.35));
    src.connect(filt).connect(ng).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.38);
  },

  playCrowdCheer(intensity = 1.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 2.6;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(650, now);
    filt.frequency.linearRampToValueAtTime(1150, now + 0.6);
    filt.frequency.linearRampToValueAtTime(780, now + dur);
    filt.Q.value = 1.1;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32 * intensity, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filt).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  },

  playResultJingle(rank) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // 表彰台（1〜3位）は明るい上昇ファンファーレ、それ以外は落ち着いたコード
    const notes = rank <= 3 ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 493.88, 587.33];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  },
};
