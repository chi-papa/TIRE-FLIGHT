import * as THREE from 'three';

function getStageHeight(z) {
  if (z <= 60) {
    const t = Math.max(0, z) / 60;
    return 45 * Math.pow(1 - t, 1.45) + 12 + Math.sin(t * Math.PI) * 1.2;
  } else {
    const dz = z - 60;
    // 0m〜320mまで滑らかな下り坂、320m以降は完全な水平
    const slopeLen = 320;
    if (dz < slopeLen) {
      const t = dz / slopeLen;
      return 8 - 0.46 * slopeLen * (t - 0.5 * t * t);
    }
    return 8 - 0.23 * slopeLen;
  }
}

function createSkyTexture(theme) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (theme === 'night') {
    grad.addColorStop(0.0, '#020617');
    grad.addColorStop(0.38, '#0b1936');
    grad.addColorStop(0.72, '#1e293b');
    grad.addColorStop(1.0, '#0f172a');
  } else if (theme === 'sunset') {
    grad.addColorStop(0.0, '#1e1b4b');
    grad.addColorStop(0.32, '#9a3412');
    grad.addColorStop(0.58, '#f97316');
    grad.addColorStop(0.78, '#fde68a');
    grad.addColorStop(1.0, '#78350f');
  } else if (theme === 'rain') {
    grad.addColorStop(0.0, '#1e293b');
    grad.addColorStop(0.42, '#475569');
    grad.addColorStop(0.76, '#94a3b8');
    grad.addColorStop(1.0, '#cbd5e1');
  } else {
    grad.addColorStop(0.0, '#061a40');
    grad.addColorStop(0.28, '#1049a8');
    grad.addColorStop(0.56, '#5cb2ff');
    grad.addColorStop(0.76, '#d9efff');
    grad.addColorStop(1.0, '#eef6ff');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // ナイター用オーロラ＆星空
  if (theme === 'night') {
    const aurora = ctx.createLinearGradient(120, 60, 880, 220);
    aurora.addColorStop(0.0, 'rgba(0,229,255,0)');
    aurora.addColorStop(0.35, 'rgba(16,185,129,0.28)');
    aurora.addColorStop(0.65, 'rgba(0,229,255,0.22)');
    aurora.addColorStop(1.0, 'rgba(99,102,241,0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 50, 1024, 170);

    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 240; i++) {
      ctx.fillRect(Math.random() * 1024, Math.random() * 230, 1.5, 1.5);
    }
  } else if (theme !== 'rain') {
    // 太陽＋レンズグロウ＋雲の帯
    const sunX = 700, sunY = theme === 'sunset' ? 245 : 150;
    const sun = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 175);
    sun.addColorStop(0.0, 'rgba(255,254,240,1)');
    sun.addColorStop(0.18, theme === 'sunset' ? 'rgba(255,165,65,0.75)' : 'rgba(255,244,210,0.7)');
    sun.addColorStop(0.55, theme === 'sunset' ? 'rgba(249,115,22,0.22)' : 'rgba(180,225,255,0.22)');
    sun.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 1024, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudLayer(theme) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tint = theme === 'sunset' ? '255, 200, 150' : theme === 'night' ? '148, 163, 184' : '255, 255, 255';
  const alpha = theme === 'rain' ? 0.55 : theme === 'night' ? 0.16 : 0.42;

  for (let i = 0; i < 52; i++) {
    const x = Math.random() * 1024;
    const y = 70 + Math.random() * 200;
    const rx = 50 + Math.random() * 100;
    const ry = 10 + Math.random() * 22;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, `rgba(${tint}, ${alpha})`);
    g.addColorStop(0.55, `rgba(${tint}, ${alpha * 0.35})`);
    g.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(1320, 32, 20),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false })
  );
}

// 圧雪ストライプ＆質感を加えた高精細路面テクスチャ（スピード感が跳ね上がる）
function createSurfaceTexture(surface, isRain) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (surface === 'grass') {
    ctx.fillStyle = isRain ? '#1b4332' : '#2d6a4f';
    ctx.fillRect(0, 0, 256, 256);
    // 芝刈りストライプ
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 16, 256);
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#40916c' : '#143627';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
    }
  } else if (surface === 'rock') {
    ctx.fillStyle = '#57534e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = 65 + Math.floor(Math.random() * 64);
      ctx.fillStyle = `rgb(${v + 16},${v + 7},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
    }
  } else if (surface === 'ice') {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let x = 0; x < 256; x += 24) ctx.fillRect(x, 0, 6, 256);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 14);
    }
  } else {
    ctx.fillStyle = '#eef5fc';
    ctx.fillRect(0, 0, 256, 256);
    // スキー場特有の圧雪コーデュロイ模様
    ctx.fillStyle = 'rgba(186, 214, 245, 0.25)';
    for (let x = 0; x < 256; x += 16) ctx.fillRect(x, 0, 6, 256);
    for (let i = 0; i < 2800; i++) {
      const v = 232 + Math.floor(Math.random() * 23);
      ctx.fillStyle = `rgb(${v},${v + 2},${Math.min(255, v + 5)})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 180);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAlpineRange(theme) {
  const segs = 96;
  const rings = 5;
  const geo = new THREE.PlaneGeometry(1, 1, segs, rings);
  const pos = geo.attributes.position;
  const colors = [];
  const cRock = new THREE.Color(theme === 'sunset' ? 0x451a03 : theme === 'night' ? 0x0f172a : 0x334155);
  const cMid = new THREE.Color(theme === 'rain' ? 0x334155 : theme === 'sunset' ? 0x9a3412 : 0x64748b);
  const cSnow = new THREE.Color(theme === 'sunset' ? 0xfed7aa : theme === 'night' ? 0x64748b : 0xf8fafc);

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5;
    const angle = u * Math.PI * 2;
    const radius = 640 + v * 420;

    const ridge =
      Math.sin(angle * 7 + 0.5) * 58 +
      Math.sin(angle * 15 + 1.8) * 34 +
      Math.cos(angle * 29) * 16;
    const peakFactor = Math.sin(v * Math.PI);
    const h = Math.max(-90, -90 + (170 + ridge) * peakFactor);

    pos.setXYZ(i, Math.cos(angle) * radius, h, Math.sin(angle) * radius + 340);

    const col = new THREE.Color();
    if (h > 30) col.copy(cSnow);
    else if (h > -20) col.copy(cMid).lerp(cSnow, (h + 20) / 50);
    else col.copy(cRock).lerp(cMid, Math.max(0, (h + 75) / 55));
    colors.push(col.r, col.g, col.b);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 })
  );
}

function createRivalFlagTexture(code, dist) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  const colors = { NOR: '#ba0c2f', AUT: '#ed2939', GER: '#ffce00', SLO: '#005da4', FIN: '#003580' };
  ctx.fillStyle = colors[code] || '#00e5ff';
  ctx.fillRect(0, 0, 26, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px sans-serif';
  ctx.fillText(code, 40, 58);
  ctx.fillStyle = '#00e5ff';
  ctx.font = '800 36px sans-serif';
  ctx.fillText(`${dist}m`, 40, 106);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const stageWeatherPlugin = {
  name: 'stageWeatherPlugin',
  envGroup: null,
  buffZoneGroup: null,
  cloudMesh: null,
  aimGroup: null,
  aimBeltMesh: null,
  aimCoreMesh: null,
  aimTargetRing: null,
  pennantMeshes: [],
  jumboCanvas: null,
  jumboCtx: null,
  jumboTex: null,
  lastScreenKey: '',

  init(kernel) {
    kernel.registries.stages = [
      { id: 'stage1', num: 1, unlocked: true, surface: 'snow', theme: 'snow', weather: 'clear', fogColor: 0xe6f2ff, trackSkew: 0.0, friction: 0.035, bounceMod: 0.85, rollResMod: 1.0, windDir: 0.35, windSpeed: 2.8, kPoint: 105, hillSize: 135, heightFn: getStageHeight },
      { id: 'stage2', num: 2, unlocked: true, surface: 'grass', theme: 'rain', weather: 'rain', fogColor: 0x64748b, trackSkew: 3.6, friction: 0.055, bounceMod: 1.05, rollResMod: 1.45, windDir: 1.45, windSpeed: 7.8, kPoint: 115, hillSize: 145, heightFn: getStageHeight },
      { id: 'stage3', num: 3, unlocked: true, surface: 'ice', theme: 'night', weather: 'snow', fogColor: 0x0f172a, trackSkew: -3.2, friction: 0.015, bounceMod: 0.95, rollResMod: 0.55, windDir: -0.95, windSpeed: 5.8, kPoint: 125, hillSize: 160, heightFn: getStageHeight },
      { id: 'stage4', num: 4, unlocked: true, surface: 'rock', theme: 'sunset', weather: 'clear', fogColor: 0x9a3412, trackSkew: 4.5, friction: 0.028, bounceMod: 1.45, rollResMod: 0.72, windDir: -1.65, windSpeed: 7.2, kPoint: 140, hillSize: 185, heightFn: getStageHeight },
    ];

    kernel.services.getCurrentStage = () =>
      kernel.registries.stages.find((s) => s.id === kernel.state.stageId) || kernel.registries.stages[0];

    kernel.services.getTerrainHeight = (x, z) => kernel.services.getCurrentStage().heightFn(z);

    kernel.services.getTrackCenterX = (z) => {
      const stage = kernel.services.getCurrentStage();
      const clampedZ = Math.max(0, Math.min(60, z));
      return (clampedZ / 60) * (stage.trackSkew || 0);
    };

    kernel.services.getTerrainNormal = (x, z) => {
      const eps = 0.25;
      const h1 = kernel.services.getTerrainHeight(x, z - eps);
      const h2 = kernel.services.getTerrainHeight(x, z + eps);
      return new THREE.Vector3(0, 2 * eps, h1 - h2).normalize();
    };

    // ライブ電光掲示板用キャンバスを1回だけ生成
    this.jumboCanvas = document.createElement('canvas');
    this.jumboCanvas.width = 512;
    this.jumboCanvas.height = 256;
    this.jumboCtx = this.jumboCanvas.getContext('2d');
    this.jumboTex = new THREE.CanvasTexture(this.jumboCanvas);
    this.jumboTex.colorSpace = THREE.SRGBColorSpace;

    this.envGroup = new THREE.Group();
    this.buffZoneGroup = new THREE.Group();
    kernel.scene.add(this.envGroup);
    kernel.scene.add(this.buffZoneGroup);

    this.buildEnvironment(kernel);
    this.rebuildBuffZone(kernel);

    kernel.on('stage:changed', () => {
      this.buildEnvironment(kernel);
      this.rebuildBuffZone(kernel);
      kernel.reset();
    });
    kernel.on('tire:changed', () => this.rebuildBuffZone(kernel));
    kernel.on('tread:changed', () => this.rebuildBuffZone(kernel));
  },

  drawJumboScreen(title, subtitle, accentColor = '#00e5ff') {
    const key = `${title}|${subtitle}|${accentColor}`;
    if (this.lastScreenKey === key) return;
    this.lastScreenKey = key;

    const ctx = this.jumboCtx;
    ctx.fillStyle = '#070e1d';
    ctx.fillRect(0, 0, 512, 256);

    // 斜めJPNレッド帯
    ctx.fillStyle = '#e60033';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(148, 0); ctx.lineTo(108, 256); ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    // ボトム発光バー
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 232, 512, 24);

    // 日の丸
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(26, 86, 76, 50);
    ctx.fillStyle = '#bc002d';
    ctx.beginPath();
    ctx.arc(64, 111, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px sans-serif';
    ctx.fillText(title, 160, 102);

    ctx.fillStyle = accentColor;
    ctx.font = '900 34px sans-serif';
    ctx.fillText(subtitle, 160, 158);

    this.jumboTex.needsUpdate = true;
  },

  rebuildBuffZone(kernel) {
    while (this.buffZoneGroup.children.length) this.buffZoneGroup.remove(this.buffZoneGroup.children[0]);
    const cfg = kernel.services.getCurrentTireConfig();
    const stage = kernel.services.getCurrentStage();
    const hw = cfg.buffHalfWidth;

    const geo = new THREE.PlaneGeometry(hw * 2, 60, 2, 60);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) + 30;
      const cx = kernel.services.getTrackCenterX(z);
      pos.setX(i, pos.getX(i) + cx);
      pos.setZ(i, z);
      pos.setY(i, stage.heightFn(z) + 0.06);
    }
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.buffZoneGroup.add(new THREE.Mesh(geo, zoneMat));

    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
    [-hw, hw].forEach((offset) => {
      const pts = [];
      for (let z = 0; z <= 60; z += 1.0) {
        pts.push(new THREE.Vector3(kernel.services.getTrackCenterX(z) + offset, stage.heightFn(z) + 0.1, z));
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05, 6, false), edgeMat);
      this.buffZoneGroup.add(tube);
    });
  },

  buildAimLaser() {
    this.aimGroup = new THREE.Group();

    const beltGeo = new THREE.PlaneGeometry(0.46, 58, 1, 48);
    beltGeo.rotateX(-Math.PI / 2);
    const beltMat = new THREE.MeshBasicMaterial({
      color: 0xff1e4d,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimBeltMesh = new THREE.Mesh(beltGeo, beltMat);

    const coreGeo = new THREE.PlaneGeometry(0.14, 58, 1, 48);
    coreGeo.rotateX(-Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimCoreMesh = new THREE.Mesh(coreGeo, coreMat);

    const ringGeo = new THREE.RingGeometry(0.45, 0.78, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff1e4d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.aimTargetRing = new THREE.Mesh(ringGeo, ringMat);

    this.aimGroup.add(this.aimBeltMesh, this.aimCoreMesh, this.aimTargetRing);
    this.envGroup.add(this.aimGroup);
  },

  buildEnvironment(kernel) {
    while (this.envGroup.children.length) this.envGroup.remove(this.envGroup.children[0]);
    this.pennantMeshes = [];
    const stage = kernel.services.getCurrentStage();
    const isRain = stage.weather === 'rain';

    const skyTex = createSkyTexture(stage.theme);
    this.envGroup.add(new THREE.Mesh(
      new THREE.SphereGeometry(1600, 36, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    ));

    this.cloudMesh = createCloudLayer(stage.theme);
    this.envGroup.add(this.cloudMesh);

    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, isRain ? 0.002 : stage.theme === 'night' ? 0.0017 : 0.0008);
    kernel.dirLight.intensity = isRain ? 0.95 : stage.theme === 'night' ? 0.95 : stage.theme === 'sunset' ? 2.4 : 2.1;
    kernel.dirLight.color.setHex(stage.theme === 'sunset' ? 0xffb36b : isRain || stage.theme === 'night' ? 0x93c5fd : 0xfff5e4);

    this.envGroup.add(createAlpineRange(stage.theme));

    // 広大な路面
    const surfTex = createSurfaceTexture(stage.surface, isRain);
    const worldGeo = new THREE.PlaneGeometry(240, 1200, 26, 400);
    worldGeo.rotateX(-Math.PI / 2);
    const wPos = worldGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const z = wPos.getZ(i) + 580;
      wPos.setZ(i, z);
      wPos.setY(i, stage.heightFn(z));
    }
    worldGeo.computeVertexNormals();
    const worldMat = new THREE.MeshStandardMaterial({
      map: surfTex,
      bumpMap: surfTex,
      bumpScale: stage.surface === 'rock' ? 0.14 : 0.03,
      roughness: isRain || stage.surface === 'ice' ? 0.14 : stage.surface === 'grass' ? 0.85 : 0.62,
      metalness: isRain ? 0.25 : stage.surface === 'ice' ? 0.16 : 0.04,
    });
    const worldMesh = new THREE.Mesh(worldGeo, worldMat);
    worldMesh.receiveShadow = true;
    this.envGroup.add(worldMesh);

    // コース外枠の架空ガイドライン
    const outerMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.55 });
    [-4.5, 4.5].forEach((offset) => {
      const pts = [];
      for (let z = 0; z <= 60; z += 1.0) {
        pts.push(new THREE.Vector3(kernel.services.getTrackCenterX(z) + offset, stage.heightFn(z) + 0.09, z));
      }
      this.envGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.055, 6, false), outerMat));
    });

    // カンテ先端（z=60）＋両脇のパイロ発光ゲート
    const takeoffX = kernel.services.getTrackCenterX(60);
    const takeoffY = stage.heightFn(60);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(10, 0.18, 0.55), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
    edge.position.set(takeoffX, takeoffY + 0.09, 60);
    this.envGroup.add(edge);

    const gateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.3 });
    [-5.4, 5.4].forEach((dx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.6, 0.65), gateMat);
      pillar.position.set(takeoffX + dx, takeoffY + 1.8, 60);
      this.envGroup.add(pillar);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
      beacon.position.set(takeoffX + dx, takeoffY + 3.7, 60);
      this.envGroup.add(beacon);
    });

    this.buildAimLaser();

    // 観客用スタジアム階段スタンド＋スポンサーバナー＋なびくスタジアムフラッグ
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const bannerColors = [0xe60033, 0x0284c7, 0x0f172a, 0xf8fafc, 0xffd700];
    const flagColors = [0xe60033, 0x00e5ff, 0xffd700, 0x10b981, 0xffffff];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7 });

    for (let z = 72; z < 342; z += 18) {
      const y = stage.heightFn(z);
      const bColor = bannerColors[Math.floor(z / 18) % bannerColors.length];
      const bMat = new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.35 });
      [-1, 1].forEach((side) => {
        for (let step = 0; step < 3; step++) {
          const stand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2 + step * 1.4, 17.6), standMat);
          stand.position.set(takeoffX + side * (20 + step * 4.2), y + step * 0.7 - 0.3, z + 9);
          stand.receiveShadow = true;
          this.envGroup.add(stand);
        }
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.5, 17.2), bMat);
        board.position.set(takeoffX + side * 17.5, y + 0.75, z + 9);
        this.envGroup.add(board);

        // スタンド上段に風になびく巨大フラッグを設置
        const fx = takeoffX + side * 30.8;
        const fy = y + 4.2;
        const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.5, 6), poleMat);
        fPole.position.set(fx, fy + 3.25, z + 9);
        this.envGroup.add(fPole);

        const clothGeo = new THREE.PlaneGeometry(3.2, 1.5);
        clothGeo.translate(1.6, 0, 0);
        const fMat = new THREE.MeshBasicMaterial({
          color: flagColors[(Math.floor(z / 18) + (side > 0 ? 2 : 0)) % flagColors.length],
          side: THREE.DoubleSide,
        });
        const pennant = new THREE.Mesh(clothGeo, fMat);
        pennant.position.set(fx, fy + 5.6, z + 9);
        pennant.userData.phase = z * 0.15 + side;
        this.envGroup.add(pennant);
        this.pennantMeshes.push(pennant);
      });
    }

    // 大型照明タワー＋ボリューメトリック光ビーム
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xbbeeff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: stage.theme === 'sunset' ? 0xffe4b5 : 0xcbeeff,
      transparent: true,
      opacity: stage.theme === 'night' ? 0.13 : 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    [100, 200, 310].forEach((z) => {
      const y = stage.heightFn(z);
      [-36, 36].forEach((x) => {
        const px = takeoffX + x;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 40, 8), towerMat);
        pole.position.set(px, y + 20, z);
        this.envGroup.add(pole);

        const head = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.8, 1.0), towerMat);
        head.position.set(px, y + 40, z);
        head.lookAt(takeoffX, y, z);
        this.envGroup.add(head);

        const led = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.0), ledMat);
        led.position.set(px + (x > 0 ? -0.6 : 0.6), y + 40, z);
        led.lookAt(takeoffX, y, z);
        this.envGroup.add(led);

        const halo = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), glowMat);
        halo.position.set(px + (x > 0 ? -0.8 : 0.8), y + 40, z);
        halo.lookAt(takeoffX, y, z);
        this.envGroup.add(halo);

        // 照明からの光のコーン（ビーム）
        const beamLen = 54;
        const beamGeo = new THREE.ConeGeometry(13, beamLen, 12, 1, true);
        beamGeo.translate(0, -beamLen * 0.5, 0);
        beamGeo.rotateX(-Math.PI / 2);
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(px, y + 39.5, z);
        beam.lookAt(takeoffX, y, z);
        this.envGroup.add(beam);
      });
    });

    // 大型ライブ電光掲示板
    const boardZ = 270;
    const boardY = stage.heightFn(boardZ);
    const boardX = takeoffX + 28;
    const boardGroup = new THREE.Group();
    boardGroup.position.set(boardX, boardY + 19, boardZ);
    boardGroup.rotation.y = Math.PI + 0.35;

    boardGroup.add(new THREE.Mesh(new THREE.BoxGeometry(32, 16.5, 1.6), gateMat));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(30.2, 15.0), new THREE.MeshBasicMaterial({ map: this.jumboTex }));
    screen.position.z = 0.85;
    boardGroup.add(screen);

    [-12, 12].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 24, 1.6), towerMat);
      leg.position.set(lx, -14, 0);
      boardGroup.add(leg);
    });
    this.envGroup.add(boardGroup);
    this.drawJumboScreen('WORLD CUP', `STAGE ${stage.num} • K-${stage.kPoint}`, '#00e5ff');

    // ライバル記録フラッグ
    const rivals = [
      { code: 'NOR', dist: 128.4 },
      { code: 'AUT', dist: 123.1 },
      { code: 'GER', dist: 118.5 },
      { code: 'SLO', dist: 114.2 },
      { code: 'FIN', dist: 108.9 },
    ];
    rivals.forEach((r, idx) => {
      const z = 60 + r.dist;
      const y = stage.heightFn(z);
      const side = idx % 2 === 0 ? -1 : 1;
      const x = takeoffX + side * 14.5;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6.8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      pole.position.set(x, y + 3.4, z);
      this.envGroup.add(pole);

      const flagMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 2.2),
        new THREE.MeshBasicMaterial({ map: createRivalFlagTexture(r.code, r.dist), side: THREE.DoubleSide })
      );
      flagMesh.position.set(x - side * 2.2, y + 5.5, z);
      this.envGroup.add(flagMesh);
    });

    // K点・ヒルサイズライン＋20m刻み距離マーカー
    for (let d = 20; d <= 360; d += 20) {
      const z = 60 + d;
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(32, 0.06, 0.22),
        new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.32 })
      );
      line.position.set(takeoffX, stage.heightFn(z) + 0.05, z);
      this.envGroup.add(line);
    }
    [
      { dist: stage.kPoint, color: 0xe60033 },
      { dist: stage.hillSize, color: 0x00e5ff },
    ].forEach((m) => {
      const z = 60 + m.dist;
      const line = new THREE.Mesh(new THREE.BoxGeometry(34, 0.16, 0.9), new THREE.MeshBasicMaterial({ color: m.color }));
      line.position.set(takeoffX, stage.heightFn(z) + 0.09, z);
      this.envGroup.add(line);
    });

    // コース外側の雪松林（スピード感と奥行き演出）
    const treeMat = new THREE.MeshStandardMaterial({
      color: stage.surface === 'rock' ? 0x423529 : 0x143d2c,
      flatShading: true,
      roughness: 0.9,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: stage.surface === 'grass' ? 0x2d6a4f : stage.surface === 'rock' ? 0x78716c : 0xf1f5f9,
      flatShading: true,
      roughness: 0.8,
    });
    for (let i = 0; i < 85; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 12 + Math.random() * 440;
      const x = takeoffX + side * (42 + Math.random() * 68);
      const y = stage.heightFn(z) - 1.2;
      const h = 6 + Math.random() * 7.5;
      const tree = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(h * 0.34, h, 6), treeMat);
      body.position.y = h * 0.5;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.21, h * 0.42, 6), capMat);
      cap.position.y = h * 0.82;
      tree.add(body, cap);
      tree.position.set(x, y, z);
      this.envGroup.add(tree);
    }
  },

  onReset(state, kernel) {
    const stage = kernel.services.getCurrentStage();
    state.wind.dir = stage.windDir + (Math.random() - 0.5) * 0.4;
    state.wind.speed = Math.max(0.5, +(stage.windSpeed + (Math.random() - 0.5) * 1.8).toFixed(1));
    this.drawJumboScreen('WORLD CUP', `STAGE ${stage.num} • K-${stage.kPoint}`, '#00e5ff');
  },

  update(dt, state, kernel) {
    if (this.cloudMesh) this.cloudMesh.rotation.y += dt * 0.006;

    // 風になびくスタジアム旗
    const now = performance.now() * 0.006;
    const flutter = 0.25 + Math.min(0.65, state.wind.speed * 0.08);
    for (let i = 0; i < this.pennantMeshes.length; i++) {
      const p = this.pennantMeshes[i];
      p.rotation.y = state.wind.dir + Math.sin(now * 1.8 + p.userData.phase) * flutter;
    }

    // ライブ電光ビジョン更新
    const stage = kernel.services.getCurrentStage();
    if (state.phase === 'APPROACH') {
      const spdStep = Math.floor(state.tire.speedKmh / 10) * 10;
      this.drawJumboScreen('APPROACH', `${spdStep} km/h`, state.tire.onCenterLine ? '#ffd700' : '#00e5ff');
    } else if (state.phase === 'FLIGHT') {
      const distStep = Math.floor(state.tire.distance / 5) * 5;
      if (state.tire.distance >= stage.kPoint) {
        this.drawJumboScreen('K-POINT OVER!', `${distStep} m ++`, '#ffd700');
      } else {
        this.drawJumboScreen('LIVE FLIGHT', `${distStep} m`, '#00e5ff');
      }
    } else if (state.phase === 'RESULT' && state.lastResult) {
      this.drawJumboScreen(`RANK #${state.lastResult.rank}`, `${state.lastResult.distance.toFixed(1)} m`, '#ffd700');
    }

    // SETUP / GAUGE の狙いレーザー
    if (this.aimGroup) {
      const showAim = state.phase === 'SETUP' || state.phase === 'GAUGE';
      this.aimGroup.visible = showAim;
      if (showAim) {
        const startX = state.tire.pos.x;
        const startZ = state.tire.pos.z;
        const tanX = Math.tan(state.tire.aimAngle);
        const endZ = 60;
        const lenZ = endZ - startZ;

        const updateStrip = (mesh, halfW, liftY) => {
          const pos = mesh.geometry.attributes.position;
          const segs = 48;
          for (let i = 0; i <= segs; i++) {
            const z = startZ + (i / segs) * lenZ;
            const cx = startX + (z - startZ) * tanX;
            const y = kernel.services.getTerrainHeight(cx, z) + liftY;
            pos.setXYZ(i * 2, cx - halfW, y, z);
            pos.setXYZ(i * 2 + 1, cx + halfW, y, z);
          }
          pos.needsUpdate = true;
        };

        updateStrip(this.aimBeltMesh, 0.24, 0.18);
        updateStrip(this.aimCoreMesh, 0.07, 0.21);

        const endX = startX + lenZ * tanX;
        const endY = kernel.services.getTerrainHeight(endX, endZ) + 0.24;
        this.aimTargetRing.position.set(endX, endY, endZ);
        const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.14;
        this.aimTargetRing.scale.set(pulse, 1, pulse);
      }
    }

    if (this.buffZoneGroup && this.buffZoneGroup.children[0]) {
      const mat = this.buffZoneGroup.children[0].material;
      if (state.phase === 'APPROACH' && state.tire.onCenterLine) {
        mat.color.setHex(0xffd700);
        mat.opacity = 0.48;
      } else {
        mat.color.setHex(0x00e5ff);
        mat.opacity = 0.32;
      }
    }
  },
};
