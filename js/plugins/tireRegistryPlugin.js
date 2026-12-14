import * as THREE from 'three';

function createTreadBumpTexture(treadId) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (treadId === 'v_tread') {
    ctx.strokeStyle = '#181818';
    ctx.lineWidth = 12;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(16, y); ctx.lineTo(128, y + 20); ctx.lineTo(240, y);
      ctx.stroke();
    }
  } else if (treadId === 'block') {
    ctx.fillStyle = '#ffffff';
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 48) {
        ctx.fillRect(x + ((y / 32) % 2) * 16, y + 4, 28, 20);
      }
    }
  } else if (treadId === 'spike') {
    ctx.fillStyle = '#ffffff';
    for (let y = 16; y < 256; y += 28) {
      for (let x = 24; x < 256; x += 42) {
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  return tex;
}

function createProfiledTireGeometry(radius, width) {
  const hw = width * 0.5;
  const rimR = radius * 0.56;
  const bulge = width * 0.08;
  const pts = [
    new THREE.Vector2(rimR, -hw * 0.85),
    new THREE.Vector2(radius * 0.78, -hw - bulge),
    new THREE.Vector2(radius * 0.94, -hw * 0.92),
    new THREE.Vector2(radius, -hw * 0.65),
    new THREE.Vector2(radius, hw * 0.65),
    new THREE.Vector2(radius * 0.94, hw * 0.92),
    new THREE.Vector2(radius * 0.78, hw + bulge),
    new THREE.Vector2(rimR, hw * 0.85),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export const tireRegistryPlugin = {
  name: 'tireRegistryPlugin',
  tireGroup: null,

  init(kernel) {
    // buffWidthPct: ジャンプ台幅に対するバフ範囲の割合（％）、buffPower: 範囲内を通したときのジャイロ倍率
    kernel.registries.tires = [
      { id: 'standard', icon: 'tire_standard', radius: 0.65, width: 0.42, mass: 18, inertia: 7.5, restitution: 0.55, baseDrag: 0.018, rollRes: 0.018, liftBonus: 1.0, windSens: 1.0, torqueWobble: 1.0, steerResp: 1.0, buffWidthPct: 16, buffPower: 1.0, baseGaugeSpeed: 1.35, baseSweetSpot: 0.18, rimColor: 0xe2e8f0, style: 'spoke' },
      { id: 'racer', icon: 'tire_racer', radius: 0.62, width: 0.28, mass: 12, inertia: 5.2, restitution: 0.48, baseDrag: 0.012, rollRes: 0.012, liftBonus: 1.15, windSens: 1.25, torqueWobble: 1.35, steerResp: 1.2, buffWidthPct: 10, buffPower: 1.35, baseGaugeSpeed: 1.8, baseSweetSpot: 0.12, rimColor: 0xe60033, style: 'spoke' },
      { id: 'offroad', icon: 'tire_offroad', radius: 0.82, width: 0.62, mass: 32, inertia: 16.5, restitution: 0.68, baseDrag: 0.026, rollRes: 0.026, liftBonus: 0.9, windSens: 0.65, torqueWobble: 0.75, steerResp: 0.8, buffWidthPct: 24, buffPower: 0.85, baseGaugeSpeed: 1.05, baseSweetSpot: 0.24, rimColor: 0xf59e0b, style: 'spoke' },
      { id: 'feather', icon: 'tire_feather', radius: 0.60, width: 0.20, mass: 7.5, inertia: 3.4, restitution: 0.42, baseDrag: 0.010, rollRes: 0.010, liftBonus: 1.35, windSens: 1.65, torqueWobble: 1.65, steerResp: 1.45, buffWidthPct: 8, buffPower: 1.55, baseGaugeSpeed: 2.0, baseSweetSpot: 0.10, rimColor: 0x38bdf8, style: 'carbon' },
      { id: 'aero', icon: 'tire_aero', radius: 0.68, width: 0.24, mass: 14, inertia: 8.2, restitution: 0.50, baseDrag: 0.008, rollRes: 0.013, liftBonus: 1.55, windSens: 1.85, torqueWobble: 1.2, steerResp: 1.05, buffWidthPct: 12, buffPower: 1.3, baseGaugeSpeed: 1.65, baseSweetSpot: 0.13, rimColor: 0x00e5ff, style: 'dish' },
      { id: 'flywheel', icon: 'tire_flywheel', radius: 0.74, width: 0.46, mass: 28, inertia: 23.0, restitution: 0.58, baseDrag: 0.019, rollRes: 0.015, liftBonus: 1.05, windSens: 0.55, torqueWobble: 1.15, steerResp: 0.65, buffWidthPct: 14, buffPower: 1.45, baseGaugeSpeed: 1.25, baseSweetSpot: 0.16, rimColor: 0xffd700, style: 'weighted' },
    ];

    // 溝（トレッド）によってバフ幅と雨天排水グリップが可変
    kernel.registries.treads = [
      { id: 'slick', icon: 'tread_slick', gripMod: 0.72, wetGrip: 0.45, dragMod: 0.78, rollMod: 0.75, magnusMod: 0.75, massAdd: 0, buffPctMod: 0.75, buffPowMod: 1.2, sweetMod: 0.75, speedMod: 1.2 },
      { id: 'v_tread', icon: 'tread_v', gripMod: 1.0, wetGrip: 1.15, dragMod: 1.0, rollMod: 1.0, magnusMod: 1.0, massAdd: 1.0, buffPctMod: 1.0, buffPowMod: 1.0, sweetMod: 1.0, speedMod: 1.0 },
      { id: 'block', icon: 'tread_block', gripMod: 1.25, wetGrip: 1.25, dragMod: 1.22, rollMod: 1.35, magnusMod: 1.45, massAdd: 2.5, buffPctMod: 1.25, buffPowMod: 0.9, sweetMod: 1.22, speedMod: 0.88 },
      { id: 'spike', icon: 'tread_spike', gripMod: 1.45, wetGrip: 0.95, dragMod: 1.15, rollMod: 1.15, magnusMod: 1.05, massAdd: 4.0, buffPctMod: 0.9, buffPowMod: 1.15, sweetMod: 0.88, speedMod: 1.1 },
    ];

    kernel.services.getCurrentTireConfig = () => {
      const t = kernel.registries.tires.find((x) => x.id === kernel.state.tireId) || kernel.registries.tires[0];
      const tr = kernel.registries.treads.find((x) => x.id === kernel.state.treadId) || kernel.registries.treads[1];
      const buffWidthPct = Math.round(Math.min(34, Math.max(5, t.buffWidthPct * tr.buffPctMod)));
      // コース全幅 9.0m（±4.5m）に対する % から半幅（m）を算出
      const buffHalfWidth = 4.5 * (buffWidthPct / 100);
      return {
        ...t,
        treadId: tr.id,
        totalMass: t.mass + tr.massAdd,
        inertia: t.inertia + tr.massAdd * 0.5,
        grip: tr.gripMod,
        wetGrip: tr.wetGrip,
        drag: t.baseDrag * tr.dragMod,
        rollRes: t.rollRes * tr.rollMod,
        magnus: tr.magnusMod,
        buffWidthPct,
        buffHalfWidth,
        buffPower: t.buffPower * tr.buffPowMod,
        gaugeSpeed: t.baseGaugeSpeed * tr.speedMod,
        sweetSpot: Math.min(0.32, Math.max(0.07, t.baseSweetSpot * tr.sweetMod)),
      };
    };

    this.tireGroup = new THREE.Group();
    kernel.scene.add(this.tireGroup);
    kernel.services.getTireMesh = () => this.tireGroup;

    this.rebuildTireMesh(kernel);
    kernel.on('tire:changed', () => this.rebuildTireMesh(kernel));
    kernel.on('tread:changed', () => this.rebuildTireMesh(kernel));
  },

  rebuildTireMesh(kernel) {
    while (this.tireGroup.children.length) this.tireGroup.remove(this.tireGroup.children[0]);
    const cfg = kernel.services.getCurrentTireConfig();

    const bumpMap = createTreadBumpTexture(cfg.treadId);
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: cfg.treadId === 'slick' ? 0.28 : 0.72,
      metalness: 0.08,
      bumpMap,
      bumpScale: cfg.treadId === 'slick' ? 0.0 : 0.09,
    });

    const tireMesh = new THREE.Mesh(createProfiledTireGeometry(cfg.radius, cfg.width), rubberMat);
    tireMesh.castShadow = true;
    this.tireGroup.add(tireMesh);

    const rimMat = new THREE.MeshStandardMaterial({ color: cfg.rimColor, metalness: 0.88, roughness: 0.16 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 });

    const rimGeo = new THREE.TorusGeometry(cfg.radius * 0.56, 0.04, 12, 32);
    rimGeo.rotateY(Math.PI / 2);
    [-cfg.width * 0.38, cfg.width * 0.38].forEach((x) => {
      const ring = new THREE.Mesh(rimGeo, rimMat);
      ring.position.x = x;
      this.tireGroup.add(ring);
    });

    if (cfg.style === 'dish') {
      const dishGeo = new THREE.CylinderGeometry(cfg.radius * 0.56, cfg.radius * 0.56, cfg.width * 0.72, 32);
      dishGeo.rotateZ(Math.PI / 2);
      this.tireGroup.add(new THREE.Mesh(dishGeo, rimMat));
    } else {
      const hubGeo = new THREE.CylinderGeometry(cfg.radius * 0.2, cfg.radius * 0.2, cfg.width * 0.75, 16);
      hubGeo.rotateZ(Math.PI / 2);
      this.tireGroup.add(new THREE.Mesh(hubGeo, hubMat));

      const spokeCount = cfg.style === 'carbon' ? 3 : 5;
      for (let i = 0; i < spokeCount; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(cfg.width * 0.45, cfg.radius * 1.08, 0.06), rimMat);
        spoke.rotation.x = (i * Math.PI) / spokeCount;
        this.tireGroup.add(spoke);
      }

      if (cfg.style === 'weighted') {
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI * 2) / 6;
          const w = new THREE.Mesh(new THREE.BoxGeometry(cfg.width * 0.7, 0.14, 0.14), rimMat);
          w.position.set(0, Math.cos(ang) * cfg.radius * 0.48, Math.sin(ang) * cfg.radius * 0.48);
          this.tireGroup.add(w);
        }
      }
    }
  },
};
