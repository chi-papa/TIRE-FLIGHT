import { ICONS, FLAGS } from '../icons.js';

export const hudUiPlugin = {
  name: 'hudUiPlugin',
  gaugeDir: 1,

  init(kernel) {
    this.root = document.getElementById('ui-root');
    this.renderShell(kernel);
    this.bindInputs(kernel);

    kernel.on('game:reset', () => this.syncPhaseUI(kernel));
    kernel.on('run:scored', (res) => this.showResult(kernel, res));
  },

  renderShell(kernel) {
    this.root.innerHTML = `
      <!-- Top Broadcast Bar -->
      <div class="hud-top">
        <div class="broadcast-card hud-badge">
          <div class="flag-box">${FLAGS.JPN}</div>
          <span class="country-code">JPN</span>
          <span style="opacity:0.4">|</span>
          <span id="hud-weather-icon">${ICONS.weather_clear}</span>
          <div class="wind-arrow-wrap" id="hud-wind-arrow">${ICONS.wind_compass}</div>
          <span class="metric-val" id="hud-wind-val" style="font-size:1.05rem">0.0</span>
          <span class="metric-unit">m/s</span>
        </div>

        <div class="hud-metrics-row">
          <div class="broadcast-card metric-chip">
            ${ICONS.speed}
            <span class="metric-val" id="hud-speed">0</span>
            <span class="metric-unit">km/h</span>
          </div>
          <div class="broadcast-card metric-chip">
            ${ICONS.gyro}
            <span class="metric-val" id="hud-rpm">0</span>
            <span class="metric-unit">RPM</span>
          </div>
        </div>
      </div>

      <!-- Bottom Flight Instruments -->
      <div class="hud-bottom">
        <div class="broadcast-card gyro-instrument">
          <div class="gyro-ring-wrap" id="hud-gyro-ring">
            <div class="attitude-svg" id="hud-attitude">${ICONS.tire_standard}</div>
          </div>
          <div>
            <div class="metric-val" id="hud-pitch-val">0°</div>
            <div class="metric-unit">GYRO</div>
          </div>
        </div>

        <div class="broadcast-card distance-live">
          ${ICONS.flag}
          <span class="metric-val" id="hud-dist">0.0</span>
          <span class="metric-unit">m</span>
        </div>
      </div>

      <!-- Setup Panel (Icons Only) -->
      <div class="setup-panel interactive" id="panel-setup">
        <div class="setup-row">
          <div class="broadcast-card selector-group" id="sel-stages"></div>
          <div class="broadcast-card selector-group" id="sel-tires"></div>
          <div class="broadcast-card selector-group" id="sel-treads"></div>
        </div>
        <button class="start-btn" id="btn-start">${ICONS.play}</button>
      </div>

      <!-- Power Gauge -->
      <div class="broadcast-card gauge-overlay interactive hidden" id="panel-gauge">
        <div class="gauge-track">
          <div class="gauge-sweetspot" id="gauge-sweetspot"></div>
          <div class="gauge-cursor" id="gauge-cursor"></div>
        </div>
      </div>

      <!-- Result & Slide-in Leaderboard -->
      <div class="result-overlay interactive hidden" id="panel-result"></div>
    `;

    this.renderSelectors(kernel);

    document.getElementById('btn-start').addEventListener('click', () => {
      this.startGauge(kernel);
    });
  },

  renderSelectors(kernel) {
    const stWrap = document.getElementById('sel-stages');
    stWrap.innerHTML = kernel.registries.stages
      .map(
        (s) => `
      <button class="icon-btn ${s.id === kernel.state.stageId ? 'active' : ''}" data-stage="${s.id}" ${s.unlocked ? '' : 'disabled'}>
        ${s.unlocked ? ICONS.mountain : ICONS.lock}
        <span class="mini-num">${s.num}</span>
      </button>`
      )
      .join('');

    const tireWrap = document.getElementById('sel-tires');
    tireWrap.innerHTML = kernel.registries.tires
      .map(
        (t) => `
      <button class="icon-btn ${t.id === kernel.state.tireId ? 'active' : ''}" data-tire="${t.id}">
        ${ICONS[t.icon]}
      </button>`
      )
      .join('');

    const treadWrap = document.getElementById('sel-treads');
    treadWrap.innerHTML = kernel.registries.treads
      .map(
        (tr) => `
      <button class="icon-btn ${tr.id === kernel.state.treadId ? 'active' : ''}" data-tread="${tr.id}">
        ${ICONS[tr.icon]}
      </button>`
      )
      .join('');

    stWrap.querySelectorAll('button').forEach((btn) =>
      btn.addEventListener('click', () => {
        kernel.state.stageId = btn.dataset.stage;
        kernel.emit('stage:changed', kernel.state.stageId);
        this.renderSelectors(kernel);
      })
    );

    tireWrap.querySelectorAll('button').forEach((btn) =>
      btn.addEventListener('click', () => {
        kernel.state.tireId = btn.dataset.tire;
        kernel.emit('tire:changed', kernel.state.tireId);
        this.renderSelectors(kernel);
      })
    );

    treadWrap.querySelectorAll('button').forEach((btn) =>
      btn.addEventListener('click', () => {
        kernel.state.treadId = btn.dataset.tread;
        kernel.emit('tread:changed', kernel.state.treadId);
        this.renderSelectors(kernel);
      })
    );
  },

  startGauge(kernel) {
    if (kernel.state.phase !== 'SETUP') return;
    kernel.state.phase = 'GAUGE';
    kernel.state.gaugeValue = 0;
    this.gaugeDir = 1;

    const cfg = kernel.services.getCurrentTireConfig();
    const sweet = document.getElementById('gauge-sweetspot');
    const center = 0.82;
    const leftPct = Math.max(0, (center - cfg.sweetSpot / 2) * 100);
    sweet.style.left = `${leftPct}%`;
    sweet.style.width = `${cfg.sweetSpot * 100}%`;

    this.syncPhaseUI(kernel);
  },

  lockGauge(kernel) {
    if (kernel.state.phase !== 'GAUGE') return;
    const cfg = kernel.services.getCurrentTireConfig();
    const dist = Math.abs(kernel.state.gaugeValue - 0.82);
    const accuracy = Math.max(0, 1 - dist / (cfg.sweetSpot * 1.4));
    kernel.state.gaugePower = 0.45 + accuracy * 0.55;
    kernel.state.phase = 'APPROACH';
    kernel.emit('gauge:locked', { power: kernel.state.gaugePower });
    this.syncPhaseUI(kernel);
  },

  bindInputs(kernel) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (kernel.state.phase === 'SETUP') this.startGauge(kernel);
        else if (kernel.state.phase === 'GAUGE') this.lockGauge(kernel);
        else if (kernel.state.phase === 'RESULT') kernel.reset();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') kernel.state.input.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') kernel.state.input.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') kernel.state.input.up = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') kernel.state.input.down = true;
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') kernel.state.input.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') kernel.state.input.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') kernel.state.input.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') kernel.state.input.down = false;
    });

    document.getElementById('panel-gauge').addEventListener('pointerdown', () => this.lockGauge(kernel));
  },

  syncPhaseUI(kernel) {
    const p = kernel.state.phase;
    document.getElementById('panel-setup').classList.toggle('hidden', p !== 'SETUP');
    document.getElementById('panel-gauge').classList.toggle('hidden', p !== 'GAUGE');
    document.getElementById('panel-result').classList.toggle('hidden', p !== 'RESULT');
  },

  showResult(kernel, res) {
    this.syncPhaseUI(kernel);
    const wrap = document.getElementById('panel-result');
    const lbRows = kernel.state.leaderboard
      .map(
        (row, idx) => `
      <div class="lb-row ${row.isPlayer ? 'is-jpn' : ''}">
        <span class="lb-rank">#${idx + 1}</span>
        <div class="flag-box">${FLAGS[row.code] || ''}</div>
        <span class="country-code" style="font-size:0.95rem">${row.code}</span>
        <span class="lb-dist">${row.dist.toFixed(1)} m</span>
        <span class="lb-pts">${row.totalPts.toFixed(1)}</span>
      </div>`
      )
      .join('');

    wrap.innerHTML = `
      <div class="broadcast-card score-card">
        <div class="score-header">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="flag-box">${FLAGS.JPN}</div>
            <span class="country-code">JPN</span>
          </div>
          <span class="metric-val" style="color:var(--accent-gold)">#${res.rank}</span>
        </div>
        <div style="display:flex;align-items:baseline;justify-content:space-between">
          <span class="score-big">${res.distance.toFixed(1)}</span>
          <span class="metric-unit" style="font-size:1rem">m</span>
        </div>
        <div class="style-grid">
          <div class="style-cell">${ICONS.style_stability}<span class="val">${res.stabilityPts.toFixed(1)}</span></div>
          <div class="style-cell">${ICONS.style_form}<span class="val">${res.formPts.toFixed(1)}</span></div>
          <div class="style-cell">${ICONS.style_landing}<span class="val">${res.landingPts.toFixed(1)}</span></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--border-glass);padding-top:12px">
          <span class="metric-unit">TOTAL</span>
          <span class="metric-val" style="font-size:1.8rem">${res.totalPts.toFixed(1)} <span class="metric-unit">pts</span></span>
        </div>
        <button class="start-btn" id="btn-retry" style="justify-content:center;width:100%">${ICONS.retry}</button>
      </div>

      <div class="broadcast-card leaderboard-card">
        ${lbRows}
      </div>
    `;

    document.getElementById('btn-retry').addEventListener('click', () => kernel.reset());
  },

  update(dt, state, kernel) {
    if (state.phase === 'GAUGE') {
      const cfg = kernel.services.getCurrentTireConfig();
      state.gaugeValue += this.gaugeDir * cfg.gaugeSpeed * dt;
      if (state.gaugeValue >= 1) {
        state.gaugeValue = 1;
        this.gaugeDir = -1;
      } else if (state.gaugeValue <= 0) {
        state.gaugeValue = 0;
        this.gaugeDir = 1;
      }
      document.getElementById('gauge-cursor').style.left = `${state.gaugeValue * 100}%`;
    }

    document.getElementById('hud-speed').textContent = state.tire.speedKmh;
    document.getElementById('hud-rpm').textContent = state.tire.rpm;
    document.getElementById('hud-dist').textContent = state.tire.distance.toFixed(1);
    document.getElementById('hud-wind-val').textContent = state.wind.speed.toFixed(1);

    const windArrow = document.getElementById('hud-wind-arrow');
    windArrow.style.transform = `rotate(${(state.wind.dir * 180) / Math.PI}deg)`;
    windArrow.classList.toggle('wind-vibrate', state.wind.speed >= 3.0);

    const att = document.getElementById('hud-attitude');
    const rollDeg = Math.round((state.tire.roll * 180) / Math.PI);
    att.style.transform = `rotate(${rollDeg}deg)`;
    document.getElementById('hud-pitch-val').textContent = `${Math.round((state.tire.pitch * 180) / Math.PI)}°`;

    const ring = document.getElementById('hud-gyro-ring');
    if (state.phase === 'APPROACH') {
      const ch = state.tire.centerCharge || 0;
      const isGold = state.tire.onCenterLine && ch > 0.6;
      const col = isGold ? `255, 215, 0` : state.tire.onCenterLine ? `0, 229, 255` : `230, 0, 51`;
      ring.style.borderColor = `rgba(${col}, ${0.35 + ch * 0.65})`;
      ring.style.boxShadow = `0 0 ${Math.round(8 + ch * 24)}px rgba(${col}, ${0.4 + ch * 0.6})`;
    } else {
      const glow = Math.min(1, state.tire.rpm / 600);
      const isBuffed = (state.tire.gyroBuff || 0) >= 0.75 && state.phase === 'FLIGHT';
      const col = isBuffed ? `255, 215, 0` : `0, 229, 255`;
      ring.style.borderColor = `rgba(${col}, ${0.25 + glow * 0.75})`;
      ring.style.boxShadow = `0 0 ${Math.round(glow * 22)}px rgba(${col}, ${glow * 0.85})`;
    }
  },
};
