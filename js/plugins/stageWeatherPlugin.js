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

// 1. 高精細スカイドーム（太陽グロウ＋アルプスの澄んだ青空）
function createSkyDome() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#071f47');
  grad.addColorStop(0.28, '#1455b8');
  grad.addColorStop(0.55, '#68b5ff');
  grad.addColorStop(0.74, '#d9efff');
  grad.addColorStop(1.0, '#b8d4f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // 太陽とソフトなハロー
  const sunX = 700, sunY = 160;
  const sun = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
  sun.addColorStop(0.0, 'rgba(255, 254, 240, 1)');
  sun.addColorStop(0.15, 'rgba(255, 244, 210, 0.75)');
  sun.addColorStop(0.45, 'rgba(180, 225, 255, 0.25)');
  sun.addColorStop(1.0, 'rgba(180, 225, 255, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 1024, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(1100, 36, 24),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
}

// 2. ゆっくり流れる雲レイヤー（CanvasTexture）
function createCloudLayer() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 1024, 512);

  for (let i = 0; i < 48; i++) {
    const x = Math.random() * 1024;
    const y = 70 + Math.random() * 210;
    const rx = 45 + Math.random() * 95;
    const ry = 10 + Math.random() * 24;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    g.addColorStop(0.55, 'rgba(240, 248, 255, 0.16)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(950, 32, 20),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false })
  );
}

// 3. 雪面テクスチャ
function createSnowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eaf2fb';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 228 + Math.floor(Math.random() * 27);
    ctx.fillStyle = `rgb(${v},${v + 2},${Math.min(255, v + 6)})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 36);
  return tex;
}

// 4. 大型電光掲示板（CanvasTexture）
function createJumboScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // ダークネイビー背景＋斜めアクセント
  ctx.fillStyle = '#091122';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#e60033';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(150, 0);
  ctx.lineTo(110, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // シアンライン
  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(0, 236, 512, 20);

  // テキスト＆ロゴ風グラフィック
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('WORLD CUP', 165, 95);
  ctx.fillStyle = '#00e5ff';
  ctx.font = '800 30px sans-serif';
  ctx.fillText('ALPS ARENA  •  K-105', 165, 148);

  // 日の丸アイコン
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

// 5. プロシージャル・アルプス連峰（360度リング状）
function createAlpineRange() {
  const segs = 96;
  const rings = 5;
  const geo = new THREE.PlaneGeometry(1, 1, segs, rings);
  const pos = geo.attributes.position;
  const colors = [];
  const cRock = new THREE.Color(0x334155);
  const cMid = new THREE.Color(0x94a3b8);
  const cSnow = new THREE.Color(0xf8fafc);

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5; // 0..1 (角度)
    const v = pos.getY(i) + 0.5; // 0..1 (手前..奥)
    const angle = u * Math.PI * 2;
    const radius = 280 + v * 360;

    // 複数のサイン波を重ねて自然な稜線を生成
    const ridge =
      Math.sin(angle * 7 + 0.5) * 42 +
      Math.sin(angle * 15 + 1.8) * 24 +
      Math.cos(angle * 29) * 10;
    const peakFactor = Math.sin(v * Math.PI); // 中央リングが最も高い
    const h = Math.max(-55, -55 + (95 + ridge) * peakFactor);

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius + 120;
    pos.setXYZ(i, x, h, z);

    // 標高に応じた頂点カラー（岩肌→雪原）
    const col = new THREE.Color();
    if (h > 25) col.copy(cSnow);
    else if (h > -5) col.copy(cMid).lerp(cSnow, (h + 5) / 30);
    else col.copy(cRock).lerp(cMid, Math.max(0, (h + 45) / 40));
    colors.push(col.r, col.g, col.b);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
}

export const stageWeatherPlugin = {
  name: 'stageWeatherPlugin',
  cloudMesh: null,

  init(kernel) {
    kernel.registries.stages = [
      {
        id: 'stage1',
        num: 1,
        unlocked: true,
        weather: 'clear',
        fogColor: 0xd0e7ff,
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
    this.cloudMesh = createCloudLayer();
    kernel.scene.add(this.cloudMesh);
    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, 0.0014);

    // 周囲360度のアルプス連峰
    kernel.scene.add(createAlpineRange());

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
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.36, metalness: 0.14 });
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

    // 6. 観客用スタジアム階段スタンド＆スポンサー風バナーボード
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const bannerColors = [0xe60033, 0x0284c7, 0x0f172a, 0xf8fafc];
    for (let z = 75; z < 235; z += 16) {
      const y = stage.heightFn(z);
      const bColor = bannerColors[Math.floor(z / 16) % bannerColors.length];
      const bMat = new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.4 });
      [-1, 1].forEach((side) => {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(9, 2.5, 15.6), standMat);
        stand.position.set(side * 20, y - 0.4, z + 8);
        stand.receiveShadow = true;
        kernel.scene.add(stand);

        // コース脇バナーボード
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 15.2), bMat);
        board.position.set(side * 15.6, y + 0.65, z + 8);
        kernel.scene.add(board);
      });
    }

    // 7. 大型照明タワー（スタジアム左右に4基）
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    [105, 195].forEach((z) => {
      const y = stage.heightFn(z);
      [-28, 28].forEach((x) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.75, 34, 8), towerMat);
        pole.position.set(x, y + 17, z);
        kernel.scene.add(pole);

        const head = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.2, 0.9), towerMat);
        head.position.set(x, y + 34, z);
        head.lookAt(0, y, z);
        kernel.scene.add(head);

        const led = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.5), ledMat);
        led.position.set(x + (x > 0 ? -0.5 : 0.5), y + 34, z);
        led.lookAt(0, y, z);
        kernel.scene.add(led);
      });
    });

    // 8. 大型電光ビジョン（コース終端のスタジアム正面）
    const endZ = 252;
    const endY = stage.heightFn(endZ);
    const screenTex = createJumboScreenTexture();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(26, 13.5, 1.4), gateMat);
    frame.position.set(0, endY + 13, endZ);
    kernel.scene.add(frame);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(24.4, 12.2),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, endY + 13, endZ - 0.75);
    screen.rotation.y = Math.PI;
    kernel.scene.add(screen);

    [-10, 10].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 12, 1.4), pillarMat);
      leg.position.set(x, endY + 4, endZ);
      kernel.scene.add(leg);
    });

    // 9. 距離ライン（20mごと＋K点＋ヒルサイズ）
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

    // 10. 針葉樹林（コース外側の雪斜面）
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x164232, flatShading: true, roughness: 0.9 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, flatShading: true, roughness: 0.8 });
    for (let i = 0; i < 65; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 10 + Math.random() * 245;
      const x = side * (30 + Math.random() * 65);
      const y = stage.heightFn(z) - 2 + Math.random() * 6;
      const h = 5 + Math.random() * 6.5;
      const tree = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(h * 0.34, h, 6), treeMat);
      body.position.y = h * 0.5;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.21, h * 0.42, 6), snowCapMat);
      cap.position.y = h * 0.82;
      tree.add(body, cap);
      tree.position.set(x, y, z);
      kernel.scene.add(tree);
    }
  },

  onReset(state, kernel) {
    const stage = kernel.services.getCurrentStage();
    state.wind.dir = stage.windDir + (Math.random() - 0.5) * 0.35;
    state.wind.speed = Math.max(0.5, +(stage.windSpeed + (Math.random() - 0.5) * 1.4).toFixed(1));
  },

  update(dt) {
    // 雲レイヤーをゆっくり流す
    if (this.cloudMesh) {
      this.cloudMesh.rotation.y += dt * 0.008;
    }
  },
};
