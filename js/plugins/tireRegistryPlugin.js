import * as THREE from 'three';

function createTreadBumpTexture(treadId) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (treadId === 'v_tread') {
    ctx.strokeStyle = '#101010';
    ctx.lineWidth = 14;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(12, y); ctx.lineTo(128, y + 22); ctx.lineTo(244, y);
      ctx.stroke();
    }
  } else if (treadId === 'block') {
    ctx.fillStyle = '#ffffff';
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 48) {
        ctx.fillRect(x + ((y / 32) % 2) * 16, y + 4, 30, 22);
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
  const bulge = width * 0.09;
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
    kernel.registries.tires = [
      {
        id: 'standard', icon: 'tire_standard',
        name: 'STANDARD', tag: '万能バランス型', accentCss: '#e2e8f0',
        radius: 0.65, width: 0.42, mass: 18, inertia: 7.5, restitution: 0.55,
        baseDrag: 0.018, rollRes: 0.018, liftBonus: 1.0, windSens: 1.0, torqueWobble: 1.0, steerResp: 1.0,
        buffWidthPct: 16, buffPower: 1.0, baseGaugeSpeed: 1.35, baseSweetSpot: 0.18,
        rimColor: 0xe2e8f0, stripeColor: 0xf8fafc, style: 'spoke',
        stats: { speed: 64, lift: 60, gyro: 60, bounce: 60 },
      },
      {
        id: 'racer', icon: 'tire_racer',
        name: 'RACER F1', tag: '低抵抗・高速スプリンター', accentCss: '#ff2a55',
        radius: 0.62, width: 0.34, mass: 12, inertia: 5.2, restitution: 0.48,
        baseDrag: 0.012, rollRes: 0.012, liftBonus: 1.15, windSens: 1.25, torqueWobble: 1.35, steerResp: 1.2,
        buffWidthPct: 10, buffPower: 1.35, baseGaugeSpeed: 1.8, baseSweetSpot: 0.12,
        rimColor: 0xe60033, stripeColor: 0xff1e4d, style: 'racer',
        stats: { speed: 88, lift: 72, gyro: 48, bounce: 48 },
      },
      {
        id: 'offroad', icon: 'tire_offroad',
        name: 'MONSTER', tag: '超高バウンド・強風に強い', accentCss: '#f59e0b',
        radius: 0.82, width: 0.64, mass: 32, inertia: 16.5, restitution: 0.72,
        baseDrag: 0.026, rollRes: 0.026, liftBonus: 0.9, windSens: 0.65, torqueWobble: 0.75, steerResp: 0.8,
        buffWidthPct: 24, buffPower: 0.85, baseGaugeSpeed: 1.05, baseSweetSpot: 0.24,
        rimColor: 0xf59e0b, stripeColor: 0xfbbf24, style: 'monster',
        stats: { speed: 48, lift: 46, gyro: 84, bounce: 96 },
      },
      {
        id: 'feather', icon: 'tire_feather',
        name: 'FEATHER', tag: '超軽量・爆速＆強風で激流', accentCss: '#38bdf8',
        radius: 0.60, width: 0.20, mass: 7.5, inertia: 3.4, restitution: 0.42,
        baseDrag: 0.010, rollRes: 0.010, liftBonus: 1.35, windSens: 1.65, torqueWobble: 1.65, steerResp: 1.45,
        buffWidthPct: 8, buffPower: 1.55, baseGaugeSpeed: 2.0, baseSweetSpot: 0.10,
        rimColor: 0x38bdf8, stripeColor: 0x38bdf8, style: 'carbon',
        stats: { speed: 98, lift: 86, gyro: 28, bounce: 40 },
      },
      {
        id: 'aero', icon: 'tire_aero',
        name: 'AERO DISC', tag: '滑空最強・横風を帆のように受ける', accentCss: '#00e5ff',
        radius: 0.68, width: 0.24, mass: 14, inertia: 8.2, restitution: 0.50,
        baseDrag: 0.008, rollRes: 0.013, liftBonus: 1.58, windSens: 1.85, torqueWobble: 1.2, steerResp: 1.05,
        buffWidthPct: 12, buffPower: 1.3, baseGaugeSpeed: 1.65, baseSweetSpot: 0.13,
        rimColor: 0x00e5ff, stripeColor: 0x00e5ff, style: 'dish',
        stats: { speed: 82, lift: 100, gyro: 62, bounce: 52 },
      },
      {
        id: 'flywheel', icon: 'tire_flywheel',
        name: 'FLYWHEEL', tag: '最強ジャイロ・安定の重戦車', accentCss: '#ffd700',
        radius: 0.74, width: 0.48, mass: 28, inertia: 23.0, restitution: 0.58,
        baseDrag: 0.019, rollRes: 0.015, liftBonus: 1.05, windSens: 0.55, torqueWobble: 1.15, steerResp: 0.65,
        buffWidthPct: 14, buffPower: 1.45, baseGaugeSpeed: 1.25, baseSweetSpot: 0.16,
        rimColor: 0xffd700, stripeColor: 0xffd700, style: 'weighted',
        stats: { speed: 58, lift: 68, gyro: 100, bounce: 68 },
      },
    ];

    kernel.registries.treads = [
      { id: 'slick', icon: 'tread_slick', name: 'SLICK', tag: '最速・雨×', gripMod: 0.72, wetGrip: 0.45, dragMod: 0.78, rollMod: 0.75, magnusMod: 0.75, massAdd: 0, buffPctMod: 0.75, buffPowMod: 1.2, sweetMod: 0.75, speedMod: 1.2 },
      { id: 'v_tread', icon: 'tread_v', name: 'V-TREAD', tag: '雨天排水◎', gripMod: 1.0, wetGrip: 1.18, dragMod: 1.0, rollMod: 1.0, magnusMod: 1.0, massAdd: 1.0, buffPctMod: 1.0, buffPowMod: 1.0, sweetMod: 1.0, speedMod: 1.0 },
      { id: 'block', icon: 'tread_block', name: 'BLOCK', tag: '揚力＆バフ幅UP', gripMod: 1.25, wetGrip: 1.25, dragMod: 1.22, rollMod: 1.35, magnusMod: 1.45, massAdd: 2.5, buffPctMod: 1.25, buffPowMod: 0.9, sweetMod: 1.22, speedMod: 0.88 },
      { id: 'spike', icon: 'tread_spike', name: 'SPIKE', tag: '氷雪グリップ最強', gripMod: 1.45, wetGrip: 0.95, dragMod: 1.15, rollMod: 1.15, magnusMod: 1.05, massAdd: 4.0, buffPctMod: 0.9, buffPowMod: 1.15, sweetMod: 0.88, speedMod: 1.1 },
    ];

    kernel.services.getCurrentTireConfig = () => {
      const t = kernel.registries.tires.find((x) => x.id === kernel.state.tireId) || kernel.registries.tires[0];
      const tr = kernel.registries.treads.find((x) => x.id === kernel.state.treadId) || kernel.registries.treads[1];
      const buffWidthPct = Math.round(Math.min(34, Math.max(5, t.buffWidthPct * tr.buffPctMod)));
      const buffHalfWidth = 4.5 * (buffWidthPct / 100);
      return {
        ...t,
        treadId: tr.id,
        treadName: tr.name,
        treadTag: tr.tag,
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
      color: cfg.style === 'carbon' ? 0x111827 : 0x1a1e24,
      roughness: cfg.treadId === 'slick' ? 0.24 : 0.72,
      metalness: cfg.style === 'carbon' ? 0.28 : 0.08,
      bumpMap,
      bumpScale: cfg.treadId === 'slick' ? 0.0 : 0.1,
    });

    // 1. 本体タイヤ断面
    const tireMesh = new THREE.Mesh(createProfiledTireGeometry(cfg.radius, cfg.width), rubberMat);
    tireMesh.castShadow = true;
    this.tireGroup.add(tireMesh);

    // 2. 背面からも個性がわかる「トレッド肩の発光ピンストライプ」
    const stripeMat = new THREE.MeshBasicMaterial({ color: cfg.stripeColor });
    const sideStripeGeo = new THREE.TorusGeometry(cfg.radius * 0.77, 0.026, 8, 36);
    sideStripeGeo.rotateY(Math.PI / 2);
    [-cfg.width * 0.52, cfg.width * 0.52].forEach((x) => {
      const s = new THREE.Mesh(sideStripeGeo, stripeMat);
      s.position.x = x;
      this.tireGroup.add(s);
    });

    // トレッド外周のセンターライン（後ろ姿で回転スピードが一目でわかる！）
    const shoulderGeo = new THREE.TorusGeometry(cfg.radius + 0.008, 0.016, 6, 36);
    shoulderGeo.rotateY(Math.PI / 2);
    [-cfg.width * 0.34, cfg.width * 0.34].forEach((x) => {
      const band = new THREE.Mesh(shoulderGeo, stripeMat);
      band.position.x = x;
      this.tireGroup.add(band);
    });

    // 3. ホイール＆個性別3Dパーツ
    const rimMat = new THREE.MeshStandardMaterial({ color: cfg.rimColor, metalness: 0.85, roughness: 0.18 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 });

    const rimGeo = new THREE.TorusGeometry(cfg.radius * 0.56, 0.045, 12, 32);
    rimGeo.rotateY(Math.PI / 2);
    [-cfg.width * 0.4, cfg.width * 0.4].forEach((x) => {
      const ring = new THREE.Mesh(rimGeo, rimMat);
      ring.position.x = x;
      this.tireGroup.add(ring);
    });

    if (cfg.style === 'dish') {
      // エアロ：円盤ディッシュ＋タービンブレード
      const dishGeo = new THREE.CylinderGeometry(cfg.radius * 0.58, cfg.radius * 0.58, cfg.width * 0.78, 32);
      dishGeo.rotateZ(Math.PI / 2);
      this.tireGroup.add(new THREE.Mesh(dishGeo, rimMat));

      const finMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (let i = 0; i < 6; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(cfg.width * 0.86, cfg.radius * 0.96, 0.03), finMat);
        fin.rotation.x = (i * Math.PI) / 6;
        this.tireGroup.add(fin);
      }
    } else {
      const hubGeo = new THREE.CylinderGeometry(cfg.radius * 0.22, cfg.radius * 0.22, cfg.width * 0.78, 16);
      hubGeo.rotateZ(Math.PI / 2);
      this.tireGroup.add(new THREE.Mesh(hubGeo, cfg.style === 'racer' ? rimMat : hubMat));

      const spokeCount = cfg.style === 'carbon' ? 3 : cfg.style === 'racer' ? 8 : 5;
      const spokeThick = cfg.style === 'carbon' ? 0.04 : 0.07;
      for (let i = 0; i < spokeCount; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(cfg.width * 0.48, cfg.radius * 1.08, spokeThick), rimMat);
        spoke.rotation.x = (i * Math.PI) / spokeCount;
        this.tireGroup.add(spoke);
      }

      // モンスター（オフロード）：外周にゴツい3Dブロック突起を18個配置
      if (cfg.style === 'monster') {
        const lugMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.9 });
        const lugGeo = new THREE.BoxGeometry(cfg.width * 0.86, 0.11, 0.16);
        for (let i = 0; i < 18; i++) {
          const a = (i * Math.PI * 2) / 18;
          const lug = new THREE.Mesh(lugGeo, lugMat);
          lug.position.set(0, Math.cos(a) * cfg.radius, Math.sin(a) * cfg.radius);
          lug.rotation.x = a;
          this.tireGroup.add(lug);
        }
      }

      // フライホイール：極厚ゴールドの外周ジャイロウェイト＋発光コア
      if (cfg.style === 'weighted') {
        const coreGlow = new THREE.Mesh(
          new THREE.CylinderGeometry(cfg.radius * 0.34, cfg.radius * 0.34, cfg.width * 0.84, 24).rotateZ(Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xffd700 })
        );
        this.tireGroup.add(coreGlow);

        const weightMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.92, roughness: 0.15 });
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI * 2) / 8;
          const w = new THREE.Mesh(new THREE.BoxGeometry(cfg.width * 0.82, 0.16, 0.16), weightMat);
          w.position.set(0, Math.cos(a) * cfg.radius * 0.56, Math.sin(a) * cfg.radius * 0.56);
          w.rotation.x = a;
          this.tireGroup.add(w);
        }
      }
    }

    // 4. 溝（トレッド）による立体ディテール差
    if (cfg.treadId === 'spike') {
      const pinMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.95, roughness: 0.1 });
      const pinGeo = new THREE.CylinderGeometry(0.015, 0.032, 0.11, 6);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        [-cfg.width * 0.28, cfg.width * 0.28].forEach((xOff) => {
          const pin = new THREE.Mesh(pinGeo, pinMat);
          pin.position.set(xOff, Math.cos(a) * (cfg.radius + 0.03), Math.sin(a) * (cfg.radius + 0.03));
          pin.rotation.x = a;
          this.tireGroup.add(pin);
        });
      }
    } else if (cfg.treadId === 'block' && cfg.style !== 'monster') {
      const blkMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.85 });
      const blkGeo = new THREE.BoxGeometry(cfg.width * 0.72, 0.06, 0.12);
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14;
        const blk = new THREE.Mesh(blkGeo, blkMat);
        blk.position.set(0, Math.cos(a) * cfg.radius, Math.sin(a) * cfg.radius);
        blk.rotation.x = a;
        this.tireGroup.add(blk);
      }
    }
  },
};
