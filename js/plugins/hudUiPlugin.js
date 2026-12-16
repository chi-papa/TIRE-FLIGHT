import { ICONS, FLAGS } from '../icons.js';

export const hudUiPlugin = {
  name: 'hudUiPlugin',
  gaugeDir: 1,
  hypeTimer: null,

  init(kernel) {
    this.root = document.getElementById('ui-root');
    this.renderShell(kernel);
    this.bindInputs(kernel);

    kernel.on('game:reset', () => this.syncPhaseUI(kernel));
    kernel.on('phase:takeoff', () => this.syncPhaseUI(kernel));
    kernel.on('run:scored', (res) => this.showResult(kernel, res));
    kernel.on('stage:changed', () => this.updateWeatherIcon(kernel));
    kernel.on('hype:banner', (p) => this.showHypeBanner(p?.text || ''));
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
          <span class="metric-unit" id="hud-wind-label" style="font-weight:900">追い風</span>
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

      <!-- Live Hype Toast Banner -->
      <div class="hype-banner" id="hud-hype-banner"><span id="hud-hype-text"></span></div>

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

      <!-- Mobile Approach Steer Pads -->
      <div class="steer-pads hidden" id="panel-steer">
        <button class="steer-pad-btn" id="btn-steer-left">${ICONS.arrow_left}</button>
        <button class="steer-pad-btn" id="btn-steer-right">${ICONS.arrow_right}</button>
      </div>

      <!-- Setup Panel (Spec Card + Selectors + Aim Angle) -->
      <div class="setup-panel interactive" id="panel-setup">
        <div class="broadcast-card tire-spec-card" id="tire-spec-card">
          <div class="spec-head">
            <div class="spec-title-wrap">
              <span class="spec-name" id="spec-tire-name">STANDARD</span>
              <span class="spec-tag" id="spec-tire-tag">万能バランス型</span>
            </div>
            <span class="spec-tread-pill" id="spec-tread-pill">V-TREAD • 雨天排水◎</span>
          </div>
          <div class="spec-bars">
            <div class="spec-bar-item">
              <div class="spec-bar-label"><span>SPD</span><span id="spec-val-speed">64</span></div>
              <div class="spec-bar-track"><div class="spec-bar-fill" id="spec-bar-speed" style="width:64%"></div></div>
            </div>
            <div class="spec-bar-item">
              <div class="spec-bar-label"><span>LIFT</span><span id="spec-val-lift">60</span></div>
              <div class="spec-bar-track"><div class="spec-bar-fill" id="spec-bar-lift" style="width:60%"></div></div>
            </div>
            <div class="spec-bar-item">
              <div class="spec-bar-label"><span>GYRO</span><span id="spec-val-gyro">60</span></div>
              <div class="spec-bar-track"><div class="spec-bar-fill" id="spec-bar-gyro" style="width:60%"></div></div>
            </div>
            <div class="spec-bar-item">
              <div class="spec-bar-label"><span>BOUNCE</span><span id="spec-val-bounce">60</span></div>
              <div class="spec-bar-track"><div class="spec-bar-fill" id="spec-bar-bounce" style="width:60%"></div></div>
            </div>
          </div>
        </div>

        <div class="setup-row">
          <div class="broadcast-card selector-group" id="sel-stages"></div>
          <div class="broadcast-card selector-group" id="sel-tires"></div>
          <div class="broadcast-card selector-group" id="sel-treads"></div>
        </div>

        <div class="broadcast-card aim-bar">
          ${ICONS.aim_angle}
          <button class="icon-btn" id="btn-aim-left" style="width:36px;height:36px">${ICONS.arrow_left}</button>
          <span class="aim-readout" id="aim-angle-val">0°</span>
          <button class="icon-btn" id="btn-aim-right" style="width:36px;height:36px">${ICONS.arrow_right}</button>
          <div class="buff-pct-badge">
            ${ICONS.gyro}
            <span id="buff-width-val">16% ×1.0</span>
          </div>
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
    this.updateWeatherIcon(kernel);

    document.getElementById('btn-start').addEventListener('click', () => this.startGauge(kernel));
    document.getElementById('btn-aim-left').addEventListener('click', () => this.adjustAim(kernel, 1));
    document.getElementById('btn-aim-right').addEventListener('click', () => this.adjustAim(kernel, -1));

    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); kernel.state.input[key] = true; });
      el.addEventListener('pointerup', () => { kernel.state.input[key] = false; });
      el.addEventListener('pointerleave', () => { kernel.state.input[key] = false; });
    };
    bindHold('btn-steer-left', 'left');
    bindHold('btn-steer-right', 'right');
  },

  showHypeBanner(text) {
    const el = document.getElementById('hud-hype-banner');
    const txt = document.getElementById('hud-hype-text');
    if (!el || !txt || !text) return;
    txt.textContent = text;
    el.classList.add('show');
    clearTimeout(this.hypeTimer);
    this.hypeTimer = setTimeout(() => el.classList.remove('show'), 2100);
  },

  adjustAim(kernel, dir) {
    if (kernel.state.phase !== 'SETUP') return;
    const step = (2 * Math.PI) / 180;
    const maxAngle = (24 * Math.PI) / 180;
    kernel.state.tire.aimAngle = Math.max(-maxAngle, Math.min(maxAngle, kernel.state.tire.aimAngle + dir * step));
    this.updateAimUI(kernel);
    kernel.emit('aim:changed', kernel.state.tire.aimAngle);
  },

  updateAimUI(kernel) {
    const deg = Math.round((-kernel.state.tire.aimAngle * 180) / Math.PI);
    document.getElementById('aim-angle-val').textContent = `${deg > 0 ? '+' : ''}${deg}°`;

    const cfg = kernel.services.getCurrentTireConfig();
    document.getElementById('buff-width-val').textContent = `${cfg.buffWidthPct}% ×${cfg.buffPower.toFixed(1)}`;

    const card = document.getElementById('tire-spec-card');
    if (card && cfg.stats) {
      card.style.borderLeftColor = cfg.accentCss || '#00e5ff';
      document.getElementById('spec-tire-name').textContent = cfg.name;
      document.getElementById('spec-tire-name').style.color = cfg.accentCss || '#fff';
      document.getElementById('spec-tire-tag').textContent = cfg.tag;
      document.getElementById('spec-tread-pill').textContent = `${cfg.treadName} • ${cfg.treadTag}`;

      const stats = [
        ['speed', cfg.stats.speed],
        ['lift', cfg.stats.lift],
        ['gyro', cfg.stats.gyro],
        ['bounce', cfg.stats.bounce],
      ];
      stats.forEach(([key, val]) => {
        document.getElementById(`spec-val-${key}`).textContent = val;
        const fill = document.getElementById(`spec-bar-${key}`);
        fill.style.width = `${val}%`;
        fill.style.backgroundColor = cfg.accentCss || '#00e5ff';
      });
    }
  },

  updateWeatherIcon(kernel) {
    const stage = kernel.services.getCurrentStage();
    const iconKey = stage.weather === 'rain' ? 'weather_rain' : stage.weather === 'snow' ? 'weather_snow' : 'weather_clear';
    document.getElementById('hud-weather-icon').innerHTML = ICONS[iconKey];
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
      <button class="icon-btn ${t.id === kernel.state.tireId ? 'active' : ''}" data-tire="${t.id}" style="border-bottom:3px solid ${t.accentCss}">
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
        this.updateAimUI(kernel);
      })
    );

    treadWrap.querySelectorAll('button').forEach((btn) =>
      btn.addEventListener('click', () => {
        kernel.state.treadId = btn.dataset.tread;
        kernel.emit('tread:changed', kernel.state.treadId);
        this.renderSelectors(kernel);
        this.updateAimUI(kernel);
      })
    );

    this.updateAimUI(kernel);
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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (kernel.state.phase === 'SETUP') this.adjustAim(kernel, 1);
        else kernel.state.input.left = true;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (kernel.state.phase === 'SETUP') this.adjustAim(kernel, -1);
        else kernel.state.input.right = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') kernel.state.input.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') kernel.state.input.right = false;
    });

    document.getElementById('panel-gauge').addEventListener('pointerdown', () => this.lockGauge(kernel));
  },

  syncPhaseUI(kernel) {
    const p = kernel.state.phase;
    document.getElementById('panel-setup').classList.toggle('hidden', p !== 'SETUP');
    document.getElementById('panel-gauge').classList.toggle('hidden', p !== 'GAUGE');
    document.getElementById('panel-steer').classList.toggle('hidden', p !== 'APPROACH');
    document.getElementById('panel-result').classList.toggle('hidden', p !== 'RESULT');
    if (p === 'SETUP') this.updateAimUI(kernel);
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
        <div style="display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--border-glass);padding-top:10px">
          <span class="metric-unit">TOTAL</span>
          <span class="metric-val" style="font-size:1.75rem">${res.totalPts.toFixed(1)} <span class="metric-unit">pts</span></span>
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

    const isHeadwind = Math.cos(state.wind.dir) < 0;
    const windColor = isHeadwind ? '#ff4d73' : '#00e5ff';
    const windArrow = document.getElementById('hud-wind-arrow');
    windArrow.style.transform = `rotate(${isHeadwind ? 180 : 0}deg)`;
    windArrow.style.color = windColor;
    windArrow.classList.toggle('wind-vibrate', state.wind.speed >= 3.0);

    const windLabel = document.getElementById('hud-wind-label');
    if (windLabel) {
      windLabel.textContent = isHeadwind ? '向かい風' : '追い風';
      windLabel.style.color = windColor;
    }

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
