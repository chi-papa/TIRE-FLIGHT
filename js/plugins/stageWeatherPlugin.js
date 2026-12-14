import * as THREE from 'three';

function getStageHeight(z) {
  if (z <= 60) {
    const t = Math.max(0, z) / 60;
    return 45 * Math.pow(1 - t, 1.45) + 12 + Math.sin(t * Math.PI) * 1.2;
  } else {
    const dz = z - 60;
    if (dz < 170) {
      return 8 - dz * 0.44 + Math.pow(dz / 170, 2.2) * 20;
    }
    // 230m以降：緩やかな谷底から上り坂（アウトラン）にして自然に減速停止させる
    const base = 8 - 170 * 0.44 + 20;
    const out = dz - 170;
    return base - 0.18 * out + 0.0016 * out * out;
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
    grad.addColorStop(0.45, '#0f172a');
    grad.addColorStop(0.75, '#1e293b');
    grad.addColorStop(1.0, '#0f172a');
  } else if (theme === 'sunset') {
    grad.addColorStop(0.0, '#1e1b4b');
    grad.addColorStop(0.35, '#9a3412');
    grad.addColorStop(0.62, '#f97316');
    grad.addColorStop(0.78, '#fde68a');
    grad.addColorStop(1.0, '#78350f');
  } else if (theme === 'rain') {
    grad.addColorStop(0.0, '#1e293b');
    grad.addColorStop(0.42, '#475569');
    grad.addColorStop(0.76, '#94a3b8');
    grad.addColorStop(1.0, '#cbd5e1');
  } else {
    grad.addColorStop(0.0, '#071f47');
    grad.addColorStop(0.3, '#1455b8');
    grad.addColorStop(0.58, '#68b5ff');
    grad.addColorStop(0.76, '#d9efff');
    grad.addColorStop(1.0, '#e8f3ff');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (theme !== 'rain') {
    const sunX = 700, sunY = theme === 'sunset' ? 250 : 155;
    const sun = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
    sun.addColorStop(0.0, theme === 'night' ? 'rgba(220,235,255,0.9)' : 'rgba(255,254,240,1)');
    sun.addColorStop(0.2, theme === 'sunset' ? 'rgba(255,160,60,0.7)' : 'rgba(255,244,210,0.65)');
    sun.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 1024, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSurfaceTexture(surface, isRain) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (surface === 'grass') {
    ctx.fillStyle = isRain ? '#1b4332' : '#2d6a4f';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#40916c' : '#143627';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
    }
  } else if (surface === 'rock') {
    ctx.fillStyle = '#57534e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const v = 65 + Math.floor(Math.random() * 60);
      ctx.fillStyle = `rgb(${v + 12},${v + 5},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
    }
  } else if (surface === 'ice') {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 12);
    }
  } else {
    ctx.fillStyle = '#f1f6fc';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = 232 + Math.floor(Math.random() * 23);
      ctx.fillStyle = `rgb(${v},${v + 2},${Math.min(255, v + 5)})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 120);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAlpineRange(theme) {
  const segs = 96;
  const rings = 5;
  const geo = new THREE.PlaneGeometry(1, 1, segs, rings);
  const pos = geo.attributes.position;
  const colors = [];
  const cRock = new THREE.Color(theme === 'sunset' ? 0x451a03 : 0x334155);
  const cMid = new THREE.Color(theme === 'grass' ? 0x3f6212 : 0x94a3b8);
  const cSnow = new THREE.Color(theme === 'sunset' ? 0xfed7aa : theme === 'night' ? 0x64748b : 0xf8fafc);

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5;
    const angle = u * Math.PI * 2;
    const radius = 520 + v * 380;

    const ridge =
      Math.sin(angle * 7 + 0.5) * 48 +
      Math.sin(angle * 15 + 1.8) * 28 +
      Math.cos(angle * 29) * 12;
    const peakFactor = Math.sin(v * Math.PI);
    const h = Math.max(-55, -55 + (120 + ridge) * peakFactor);

    pos.setXYZ(i, Math.cos(angle) * radius, h, Math.sin(angle) * radius + 280);

    const col = new THREE.Color();
    if (h > 30) col.copy(cSnow);
    else if (h > -5) col.copy(cMid).lerp(cSnow, (h + 5) / 35);
    else col.copy(cRock).lerp(cMid, Math.max(0, (h + 45) / 40));
    colors.push(col.r, col.g, col.b);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 })
  );
}

function createJumboScreenTexture(stage) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#091122';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#e60033';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(110, 256); ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(0, 236, 512, 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('WORLD CUP', 165, 95);
  ctx.fillStyle = '#00e5ff';
  ctx.font = '800 30px sans-serif';
  ctx.fillText(`STAGE ${stage.num}  •  K-${stage.kPoint}`, 165, 148);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(28, 86, 76, 50);
  ctx.fillStyle = '#bc002d';
  ctx.beginPath();
  ctx.arc(66, 111, 15, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  ctx.fillRect(0, 0, 24, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px sans-serif';
  ctx.fillText(code, 38, 60);
  ctx.fillStyle = '#00e5ff';
  ctx.font = '800 34px sans-serif';
  ctx.fillText(`${dist}m`, 38, 106);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const stageWeatherPlugin = {
  name: 'stageWeatherPlugin',
  envGroup: null,
  buffZoneGroup: null,
  aimGroup: null,
  aimBeltMesh: null,
  aimCoreMesh: null,
  aimTargetRing: null,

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
      opacity: 0.3,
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

    // くっきり見える太い3Dレーザー帯（外側の赤い発光帯＋中央の白い芯）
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

    // カンテ地点のターゲットリング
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
    const stage = kernel.services.getCurrentStage();
    const isRain = stage.weather === 'rain';

    const skyTex = createSkyTexture(stage.theme);
    this.envGroup.add(new THREE.Mesh(
      new THREE.SphereGeometry(1400, 36, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    ));
    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, isRain ? 0.0022 : stage.theme === 'night' ? 0.0018 : 0.00095);
    kernel.dirLight.intensity = isRain ? 0.95 : stage.theme === 'night' ? 0.9 : stage.theme === 'sunset' ? 2.4 : 2.0;
    kernel.dirLight.color.setHex(stage.theme === 'sunset' ? 0xffb36b : isRain || stage.theme === 'night' ? 0x93c5fd : 0xfff5e4);

    this.envGroup.add(createAlpineRange(stage.theme));

    // 広大な路面（z = -20 .. 860 まで連続生成して途切れを完全防止）
    const surfTex = createSurfaceTexture(stage.surface, isRain);
    const worldGeo = new THREE.PlaneGeometry(200, 880, 26, 360);
    worldGeo.rotateX(-Math.PI / 2);
    const wPos = worldGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const z = wPos.getZ(i) + 420;
      wPos.setZ(i, z);
      wPos.setY(i, stage.heightFn(z));
    }
    worldGeo.computeVertexNormals();
    const worldMat = new THREE.MeshStandardMaterial({
      map: surfTex,
      bumpMap: surfTex,
      bumpScale: stage.surface === 'rock' ? 0.14 : 0.03,
      roughness: isRain || stage.surface === 'ice' ? 0.14 : stage.surface === 'grass' ? 0.85 : 0.65,
      metalness: isRain ? 0.25 : stage.surface === 'ice' ? 0.15 : 0.03,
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

    const takeoffX = kernel.services.getTrackCenterX(60);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(10, 0.16, 0.55), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
    edge.position.set(takeoffX, stage.heightFn(60) + 0.09, 60);
    this.envGroup.add(edge);

    // 3D狙いレーザー構築
    this.buildAimLaser();

    // 観客用スタジアム階段スタンド
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const bannerColors = [0xe60033, 0x0284c7, 0x0f172a, 0xf8fafc];
    for (let z = 72; z < 288; z += 18) {
      const y = stage.heightFn(z);
      const bColor = bannerColors[Math.floor(z / 18) % bannerColors.length];
      const bMat = new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.4 });
      [-1, 1].forEach((side) => {
        for (let step = 0; step < 3; step++) {
          const stand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2 + step * 1.4, 17.6), standMat);
          stand.position.set(takeoffX + side * (20 + step * 4.2), y + step * 0.7 - 0.3, z + 9);
          stand.receiveShadow = true;
          this.envGroup.add(stand);
        }
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 17.2), bMat);
        board.position.set(takeoffX + side * 17.5, y + 0.7, z + 9);
        this.envGroup.add(board);
      });
    }

    // 大型照明タワー
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xbbeeff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    [100, 200, 300].forEach((z) => {
      const y = stage.heightFn(z);
      [-35, 35].forEach((x) => {
        const px = takeoffX + x;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 38, 8), towerMat);
        pole.position.set(px, y + 19, z);
        this.envGroup.add(pole);

        const head = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 1.0), towerMat);
        head.position.set(px, y + 38, z);
        head.lookAt(takeoffX, y, z);
        this.envGroup.add(head);

        const led = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.8), ledMat);
        led.position.set(px + (x > 0 ? -0.6 : 0.6), y + 38, z);
        led.lookAt(takeoffX, y, z);
        this.envGroup.add(led);

        const halo = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), glowMat);
        halo.position.set(px + (x > 0 ? -0.8 : 0.8), y + 38, z);
        halo.lookAt(takeoffX, y, z);
        this.envGroup.add(halo);
      });
    });

    // 大型電光掲示板（コース右斜め前に配置し、大ジャンプでもぶつからない設計）
    const boardZ = 270;
    const boardY = stage.heightFn(boardZ);
    const boardX = takeoffX + 26;
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.35 });
    const screenTex = createJumboScreenTexture(stage);

    const boardGroup = new THREE.Group();
    boardGroup.position.set(boardX, boardY + 18, boardZ);
    boardGroup.rotation.y = Math.PI + 0.35;

    boardGroup.add(new THREE.Mesh(new THREE.BoxGeometry(30, 15.5, 1.6), gateMat));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(28.2, 14.0), new THREE.MeshBasicMaterial({ map: screenTex }));
    screen.position.z = 0.85;
    boardGroup.add(screen);

    [-11, 11].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 22, 1.6), towerMat);
      leg.position.set(lx, -13, 0);
      boardGroup.add(leg);
    });
    this.envGroup.add(boardGroup);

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

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6.5), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      pole.position.set(x, y + 3.25, z);
      this.envGroup.add(pole);

      const flagMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 2.1),
        new THREE.MeshBasicMaterial({ map: createRivalFlagTexture(r.code, r.dist), side: THREE.DoubleSide })
      );
      flagMesh.position.set(x - side * 2.1, y + 5.3, z);
      this.envGroup.add(flagMesh);
    });

    // K点・ヒルサイズライン
    [
      { dist: stage.kPoint, color: 0xe60033 },
      { dist: stage.hillSize, color: 0x00e5ff },
    ].forEach((m) => {
      const z = 60 + m.dist;
      const line = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 0.85), new THREE.MeshBasicMaterial({ color: m.color }));
      line.position.set(takeoffX, stage.heightFn(z) + 0.08, z);
      this.envGroup.add(line);
    });
  },

  onReset(state, kernel) {
    const stage = kernel.services.getCurrentStage();
    state.wind.dir = stage.windDir + (Math.random() - 0.5) * 0.4;
    state.wind.speed = Math.max(0.5, +(stage.windSpeed + (Math.random() - 0.5) * 1.8).toFixed(1));
  },

  update(dt, state, kernel) {
    // SETUP / GAUGE 中に3D狙いレーザー帯をリアルタイム更新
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
        mat.opacity = 0.45;
      } else {
        mat.color.setHex(0x00e5ff);
        mat.opacity = 0.3;
      }
    }
  },
};
