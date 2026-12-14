import * as THREE from 'three';

function getStageHeight(z) {
  if (z <= 60) {
    const t = Math.max(0, z) / 60;
    return 45 * Math.pow(1 - t, 1.45) + 12 + Math.sin(t * Math.PI) * 1.2;
  } else {
    const dz = z - 60;
    if (dz < 170) return 8 - dz * 0.44 + Math.pow(dz / 170, 2.2) * 20;
    return 8 - 170 * 0.44 + 20;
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
  } else if (theme === 'grass') {
    grad.addColorStop(0.0, '#0369a1');
    grad.addColorStop(0.4, '#38bdf8');
    grad.addColorStop(0.72, '#e0f2fe');
    grad.addColorStop(1.0, '#bae6fd');
  } else {
    grad.addColorStop(0.0, '#071f47');
    grad.addColorStop(0.3, '#1455b8');
    grad.addColorStop(0.58, '#68b5ff');
    grad.addColorStop(0.76, '#d9efff');
    grad.addColorStop(1.0, '#b8d4f0');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // 太陽または月
  const sunX = 700, sunY = theme === 'sunset' ? 250 : 155;
  const sun = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
  sun.addColorStop(0.0, theme === 'night' ? 'rgba(220,235,255,0.9)' : 'rgba(255,254,240,1)');
  sun.addColorStop(0.2, theme === 'sunset' ? 'rgba(255,160,60,0.7)' : 'rgba(255,244,210,0.65)');
  sun.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 1024, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSurfaceTexture(surface) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (surface === 'grass') {
    ctx.fillStyle = '#2d6a4f';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#40916c' : '#1b4332';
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
    ctx.fillStyle = '#eaf2fb';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = 228 + Math.floor(Math.random() * 27);
      ctx.fillStyle = `rgb(${v},${v + 2},${Math.min(255, v + 6)})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 60);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const stageWeatherPlugin = {
  name: 'stageWeatherPlugin',
  envGroup: null,

  init(kernel) {
    // 全4ステージ解放（雪・芝・氷雪ナイター・岩盤）
    kernel.registries.stages = [
      { id: 'stage1', num: 1, unlocked: true, surface: 'snow', theme: 'snow', weather: 'clear', fogColor: 0xd0e7ff, friction: 0.035, bounceMod: 0.85, rollResMod: 1.0, windDir: 0.35, windSpeed: 2.6, kPoint: 105, hillSize: 135, heightFn: getStageHeight },
      { id: 'stage2', num: 2, unlocked: true, surface: 'grass', theme: 'grass', weather: 'clear', fogColor: 0xcbe8f6, friction: 0.055, bounceMod: 1.05, rollResMod: 1.45, windDir: 1.55, windSpeed: 7.8, kPoint: 115, hillSize: 145, heightFn: getStageHeight },
      { id: 'stage3', num: 3, unlocked: true, surface: 'ice', theme: 'night', weather: 'snow', fogColor: 0x0f172a, friction: 0.015, bounceMod: 0.95, rollResMod: 0.55, windDir: -0.9, windSpeed: 5.5, kPoint: 125, hillSize: 160, heightFn: getStageHeight },
      { id: 'stage4', num: 4, unlocked: true, surface: 'rock', theme: 'sunset', weather: 'clear', fogColor: 0x9a3412, friction: 0.028, bounceMod: 1.45, rollResMod: 0.72, windDir: 3.14, windSpeed: 6.4, kPoint: 140, hillSize: 185, heightFn: getStageHeight },
    ];

    kernel.services.getCurrentStage = () =>
      kernel.registries.stages.find((s) => s.id === kernel.state.stageId) || kernel.registries.stages[0];

    kernel.services.getTerrainHeight = (x, z) => kernel.services.getCurrentStage().heightFn(z);

    kernel.services.getTerrainNormal = (x, z) => {
      const eps = 0.25;
      const h1 = kernel.services.getTerrainHeight(x, z - eps);
      const h2 = kernel.services.getTerrainHeight(x, z + eps);
      return new THREE.Vector3(0, 2 * eps, h1 - h2).normalize();
    };

    this.envGroup = new THREE.Group();
    kernel.scene.add(this.envGroup);
    this.buildEnvironment(kernel);

    kernel.on('stage:changed', () => {
      this.buildEnvironment(kernel);
      kernel.reset();
    });
  },

  buildEnvironment(kernel) {
    while (this.envGroup.children.length) this.envGroup.remove(this.envGroup.children[0]);
    const stage = kernel.services.getCurrentStage();

    // スカイ＆IBL環境マップ更新
    const skyTex = createSkyTexture(stage.theme);
    kernel.updateEnvironmentMap(skyTex);
    this.envGroup.add(new THREE.Mesh(
      new THREE.SphereGeometry(1100, 36, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    ));
    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, stage.theme === 'night' ? 0.0022 : 0.0012);
    kernel.dirLight.intensity = stage.theme === 'night' ? 0.9 : stage.theme === 'sunset' ? 2.4 : 2.0;
    kernel.dirLight.color.setHex(stage.theme === 'sunset' ? 0xffb36b : stage.theme === 'night' ? 0x93c5fd : 0xfff5e4);

    // ランディングバーン（路面別テクスチャ）
    const surfTex = createSurfaceTexture(stage.surface);
    const landGeo = new THREE.PlaneGeometry(36, 500, 14, 240);
    landGeo.rotateX(-Math.PI / 2);
    const lPos = landGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const z = lPos.getZ(i) + 310;
      lPos.setZ(i, z);
      lPos.setY(i, stage.heightFn(z));
    }
    landGeo.computeVertexNormals();
    const landMat = new THREE.MeshStandardMaterial({
      map: surfTex,
      bumpMap: surfTex,
      bumpScale: stage.surface === 'rock' ? 0.14 : 0.04,
      roughness: stage.surface === 'ice' ? 0.18 : stage.surface === 'grass' ? 0.85 : 0.65,
      metalness: stage.surface === 'ice' ? 0.15 : 0.04,
    });
    const landMesh = new THREE.Mesh(landGeo, landMat);
    landMesh.receiveShadow = true;
    this.envGroup.add(landMesh);

    // ジャンプ台アプローチ
    const rampGeo = new THREE.PlaneGeometry(7.2, 60, 4, 60);
    rampGeo.rotateX(-Math.PI / 2);
    const rPos = rampGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const z = rPos.getZ(i) + 30;
      rPos.setZ(i, z);
      rPos.setY(i, stage.heightFn(z));
    }
    rampGeo.computeVertexNormals();
    const rampMesh = new THREE.Mesh(
      rampGeo,
      new THREE.MeshStandardMaterial({ color: stage.surface === 'rock' ? 0x78716c : 0xdbeafe, roughness: 0.35, metalness: 0.18 })
    );
    rampMesh.receiveShadow = true;
    this.envGroup.add(rampMesh);

    // 助走ガイドライン＆サイドウォール
    const railMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });
    const trackLineMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    for (let z = 0; z < 60; z += 1.5) {
      const y1 = stage.heightFn(z), y2 = stage.heightFn(z + 1.5);
      const dy = y2 - y1, len = Math.hypot(1.5, dy), pitch = Math.atan2(-dy, 1.5);
      const midY = (y1 + y2) * 0.5, midZ = z + 0.75;
      [-3.7, 3.7].forEach((x) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, len + 0.05), railMat);
        wall.position.set(x, midY + 0.35, midZ); wall.rotation.x = pitch; wall.castShadow = true;
        this.envGroup.add(wall);
      });
      [-0.55, 0.55].forEach((x) => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, len + 0.02), trackLineMat);
        line.position.set(x, midY + 0.02, midZ); line.rotation.x = pitch;
        this.envGroup.add(line);
      });
    }

    // カンテ先端＆橋脚
    const edge = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.38, 0.65), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
    edge.position.set(0, stage.heightFn(60) - 0.1, 60);
    this.envGroup.add(edge);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.5 });
    [10, 26, 42, 58].forEach((z) => {
      const topY = stage.heightFn(z), h = topY + 28;
      [-3.0, 3.0].forEach((x) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, h, 0.85), pillarMat);
        pillar.position.set(x, topY - h / 2, z);
        this.envGroup.add(pillar);
      });
    });

    // K点・ヒルサイズライン
    [
      { dist: stage.kPoint, color: 0xe60033 },
      { dist: stage.hillSize, color: 0x00e5ff },
    ].forEach((m) => {
      const z = 60 + m.dist;
      const line = new THREE.Mesh(new THREE.BoxGeometry(35.5, 0.16, 0.95), new THREE.MeshBasicMaterial({ color: m.color }));
      line.position.set(0, stage.heightFn(z) + 0.1, z);
      this.envGroup.add(line);
    });
  },

  onReset(state, kernel) {
    const stage = kernel.services.getCurrentStage();
    state.wind.dir = stage.windDir + (Math.random() - 0.5) * 0.4;
    state.wind.speed = Math.max(0.5, +(stage.windSpeed + (Math.random() - 0.5) * 1.8).toFixed(1));
  },
};
