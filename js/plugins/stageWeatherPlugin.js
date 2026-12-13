import * as THREE from 'three';

function getStage1Height(z) {
  if (z <= 60) {
    const t = Math.max(0, z) / 60;
    return 45 * Math.pow(1 - t, 1.45) + 12 + Math.sin(t * Math.PI) * 1.2;
  } else {
    const dz = z - 60;
    if (dz < 170) {
      return 8 - dz * 0.44 + Math.pow(dz / 170, 2.2) * 20;
    }
    return 8 - 170 * 0.44 + 20;
  }
}

function createSkyDome() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#0a2e66');
  grad.addColorStop(0.35, '#1e6bd6');
  grad.addColorStop(0.62, '#82c4ff');
  grad.addColorStop(0.78, '#e3f2ff');
  grad.addColorStop(1.0, '#c8dff5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 太陽のグロウ
  const sun = ctx.createRadialGradient(340, 150, 4, 340, 150, 75);
  sun.addColorStop(0, 'rgba(255, 252, 235, 1)');
  sun.addColorStop(0.25, 'rgba(255, 240, 200, 0.55)');
  sun.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 24),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
}

function createSnowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e8f1fa';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const v = 225 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${v},${v + 3},${Math.min(255, v + 8)})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 36);
  return tex;
}

export const stageWeatherPlugin = {
  name: 'stageWeatherPlugin',

  init(kernel) {
    kernel.registries.stages = [
      {
        id: 'stage1',
        num: 1,
        unlocked: true,
        weather: 'clear',
        fogColor: 0xd4e9ff,
        friction: 0.035,
        windDir: 0.35,
        windSpeed: 2.4,
        kPoint: 105,
        hillSize: 135,
        heightFn: getStage1Height,
      },
      { id: 'stage2', num: 2, unlocked: false, weather: 'clear', friction: 0.04, windDir: 1.5, windSpeed: 7.5, kPoint: 115, heightFn: getStage1Height },
      { id: 'stage3', num: 3, unlocked: false, weather: 'snow', friction: 0.015, windDir: -0.8, windSpeed: 5.0, kPoint: 125, heightFn: getStage1Height },
      { id: 'stage4', num: 4, unlocked: false, weather: 'clear', friction: 0.03, windDir: 3.14, windSpeed: 6.2, kPoint: 160, heightFn: getStage1Height },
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

    this.buildEnvironment(kernel);
  },

  buildEnvironment(kernel) {
    const stage = kernel.services.getCurrentStage();
    kernel.scene.add(createSkyDome());
    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, 0.0016);

    const snowTex = createSnowTexture();

    // 1. ランディングバーン（z=60..280）
    const landGeo = new THREE.PlaneGeometry(32, 220, 14, 160);
    landGeo.rotateX(-Math.PI / 2);
    const lPos = landGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const z = lPos.getZ(i) + 170;
      lPos.setZ(i, z);
      lPos.setY(i, stage.heightFn(z));
    }
    landGeo.computeVertexNormals();
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      map: snowTex,
      bumpMap: snowTex,
      bumpScale: 0.04,
      roughness: 0.68,
      metalness: 0.04,
    });
    const landMesh = new THREE.Mesh(landGeo, snowMat);
    landMesh.receiveShadow = true;
    kernel.scene.add(landMesh);

    // 2. ジャンプ台アプローチ（z=0..60）
    const rampGeo = new THREE.PlaneGeometry(7.2, 60, 4, 60);
    rampGeo.rotateX(-Math.PI / 2);
    const rPos = rampGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const z = rPos.getZ(i) + 30;
      rPos.setZ(i, z);
      rPos.setY(i, stage.heightFn(z));
    }
    rampGeo.computeVertexNormals();
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.38, metalness: 0.12 });
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    rampMesh.receiveShadow = true;
    kernel.scene.add(rampMesh);

    // 3. スタートゲート（国際大会風アーチ）
    const startY = stage.heightFn(0);
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.35 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe60033, roughness: 0.35 });
    [-3.6, 3.6].forEach((x) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 0.8), gateMat);
      post.position.set(x, startY + 2.6, 0);
      post.castShadow = true;
      kernel.scene.add(post);
    });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.1, 1.0), gateMat);
    topBar.position.set(0, startY + 5.2, 0);
    kernel.scene.add(topBar);
    const accentBar = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.28, 1.06), redMat);
    accentBar.position.set(0, startY + 4.9, 0);
    kernel.scene.add(accentBar);

    // 4. 助走レーンのガイドライン＆サイドウォール
    const railMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
    const trackLineMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
    for (let z = 0; z < 60; z += 1.5) {
      const y1 = stage.heightFn(z);
      const y2 = stage.heightFn(z + 1.5);
      const dy = y2 - y1;
      const len = Math.hypot(1.5, dy);
      const pitch = Math.atan2(-dy, 1.5);
      const midY = (y1 + y2) * 0.5;
      const midZ = z + 0.75;

      [-3.7, 3.7].forEach((x) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, len + 0.05), railMat);
        wall.position.set(x, midY + 0.35, midZ);
        wall.rotation.x = pitch;
        wall.castShadow = true;
        kernel.scene.add(wall);
      });

      [-0.55, 0.55].forEach((x) => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, len + 0.02), trackLineMat);
        line.position.set(x, midY + 0.02, midZ);
        line.rotation.x = pitch;
        kernel.scene.add(line);
      });
    }

    // 5. カンテ先端＆橋脚フレーム
    const edge = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.38, 0.65), redMat);
    edge.position.set(0, stage.heightFn(60) - 0.1, 60);
    kernel.scene.add(edge);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.55 });
    [10, 26, 42, 58].forEach((z) => {
      const topY = stage.heightFn(z);
      const h = topY + 28;
      [-3.0, 3.0].forEach((x) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, h, 0.85), pillarMat);
        pillar.position.set(x, topY - h / 2, z);
        kernel.scene.add(pillar);
      });
    });

    // 6. 観客用スタジアム階段スタンド（両脇）
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    for (let z = 75; z < 235; z += 16) {
      const y = stage.heightFn(z);
      [-1, 1].forEach((side) => {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(9, 2.5, 15.6), standMat);
        stand.position.set(side * 20, y - 0.4, z + 8);
        stand.receiveShadow = true;
        kernel.scene.add(stand);
      });
    }

    // 7. 距離ライン（20mごと＋K点＋ヒルサイズ）
    for (let d = 20; d <= 180; d += 20) {
      const z = 60 + d;
      const y = stage.heightFn(z) + 0.06;
      const mLine = new THREE.Mesh(
        new THREE.BoxGeometry(31, 0.08, 0.25),
        new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 })
      );
      mLine.position.set(0, y, z);
      kernel.scene.add(mLine);
    }
    [
      { dist: stage.kPoint, color: 0xe60033 },
      { dist: stage.hillSize, color: 0x00a8ff },
    ].forEach((m) => {
      const z = 60 + m.dist;
      const y = stage.heightFn(z) + 0.1;
      const line = new THREE.Mesh(new THREE.BoxGeometry(31.5, 0.16, 0.95), new THREE.MeshBasicMaterial({ color: m.color }));
      line.position.set(0, y, z);
      kernel.scene.add(line);
    });

    // 8. 針葉樹林（コース外側の雪斜面）
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x1e4d3b, flatShading: true, roughness: 0.9 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, flatShading: true, roughness: 0.8 });
    for (let i = 0; i < 42; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 20 + Math.random() * 230;
      const x = side * (28 + Math.random() * 48);
      const y = stage.heightFn(z) - 2 + Math.random() * 6;
      const h = 5 + Math.random() * 5;
      const tree = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(h * 0.35, h, 6), treeMat);
      body.position.y = h * 0.5;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.2, h * 0.4, 6), snowCapMat);
      cap.position.y = h * 0.82;
      tree.add(body, cap);
      tree.position.set(x, y, z);
      kernel.scene.add(tree);
    }

    // 9. 雪を被ったアルプス岩山（2トーン表現）
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, flatShading: true, roughness: 0.9 });
    const peakMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true, roughness: 0.75 });
    for (let i = 0; i < 20; i++) {
      const r = 34 + Math.random() * 50;
      const h = 70 + Math.random() * 110;
      const side = i % 2 === 0 ? -1 : 1;
      const mtn = new THREE.Group();
      const base = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), rockMat);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.44, 6), peakMat);
      peak.position.y = h * 0.29;
      mtn.add(base, peak);
      mtn.position.set(side * (95 + Math.random() * 160), h * 0.2 - 55, 30 + i * 24);
      kernel.scene.add(mtn);
    }
  },

  onReset(state, kernel) {
    const stage = kernel.services.getCurrentStage();
    state.wind.dir = stage.windDir + (Math.random() - 0.5) * 0.35;
    state.wind.speed = Math.max(0.5, +(stage.windSpeed + (Math.random() - 0.5) * 1.4).toFixed(1));
  },
};
