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

export const stageWeatherPlugin = {
  name: 'stageWeatherPlugin',

  init(kernel) {
    kernel.registries.stages = [
      {
        id: 'stage1',
        num: 1,
        unlocked: true,
        weather: 'clear',
        skyColor: 0x6ab0ff,
        fogColor: 0xcce7ff,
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
    kernel.scene.background = new THREE.Color(stage.skyColor);
    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, 0.002);

    // 1. ランディングバーン（z=60..280）
    const landGeo = new THREE.PlaneGeometry(28, 220, 12, 160);
    landGeo.rotateX(-Math.PI / 2);
    const lPos = landGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const z = lPos.getZ(i) + 170; // 60..280
      lPos.setZ(i, z);
      lPos.setY(i, stage.heightFn(z));
    }
    landGeo.computeVertexNormals();
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.72, metalness: 0.04 });
    const landMesh = new THREE.Mesh(landGeo, snowMat);
    landMesh.receiveShadow = true;
    kernel.scene.add(landMesh);

    // 2. ジャンプ台アプローチ（z=0..60）※少し濃い色と構造物でくっきり見せる
    const rampGeo = new THREE.PlaneGeometry(7.2, 60, 4, 60);
    rampGeo.rotateX(-Math.PI / 2);
    const rPos = rampGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const z = rPos.getZ(i) + 30; // 0..60
      rPos.setZ(i, z);
      rPos.setY(i, stage.heightFn(z));
    }
    rampGeo.computeVertexNormals();
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.45, metalness: 0.1 });
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    rampMesh.receiveShadow = true;
    kernel.scene.add(rampMesh);

    // 3. 助走レーンの2本のガイドライン＆両脇のサイドウォール（接地面の視認性UP）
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

      // 両脇サイドウォール
      [-3.7, 3.7].forEach((x) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, len + 0.05), railMat);
        wall.position.set(x, midY + 0.35, midZ);
        wall.rotation.x = pitch;
        wall.castShadow = true;
        kernel.scene.add(wall);
      });

      // 中央のタイヤ走行ガイドライン（2本）
      [-0.55, 0.55].forEach((x) => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, len + 0.02), trackLineMat);
        line.position.set(x, midY + 0.02, midZ);
        line.rotation.x = pitch;
        kernel.scene.add(line);
      });
    }

    // 4. カンテ（踏切先端 z=60）の赤いエッジ＆橋脚フレーム
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xe60033 });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 0.6), edgeMat);
    edge.position.set(0, stage.heightFn(60) - 0.1, 60);
    kernel.scene.add(edge);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.6 });
    [10, 26, 42, 58].forEach((z) => {
      const topY = stage.heightFn(z);
      const h = topY + 25;
      [-3.0, 3.0].forEach((x) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, h, 0.8), pillarMat);
        pillar.position.set(x, topY - h / 2, z);
        kernel.scene.add(pillar);
      });
    });

    // 5. ランディングバーンの距離ライン（20mごと＋K点＋ヒルサイズ）
    for (let d = 20; d <= 180; d += 20) {
      const z = 60 + d;
      const y = stage.heightFn(z) + 0.06;
      const mLine = new THREE.Mesh(
        new THREE.BoxGeometry(27, 0.08, 0.25),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.5 })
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
      const line = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.15, 0.9), new THREE.MeshBasicMaterial({ color: m.color }));
      line.position.set(0, y, z);
      kernel.scene.add(line);
    });

    // 6. 遠景のアルプス雪山
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, flatShading: true, roughness: 0.85 });
    for (let i = 0; i < 18; i++) {
      const r = 28 + Math.random() * 45;
      const h = 55 + Math.random() * 90;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mtnMat);
      const side = i % 2 === 0 ? -1 : 1;
      cone.position.set(side * (75 + Math.random() * 140), h * 0.25 - 45, 40 + i * 22);
      kernel.scene.add(cone);
    }
  },

  onReset(state, kernel) {
    const stage = kernel.services.getCurrentStage();
    state.wind.dir = stage.windDir + (Math.random() - 0.5) * 0.35;
    state.wind.speed = Math.max(0.5, +(stage.windSpeed + (Math.random() - 0.5) * 1.4).toFixed(1));
  },
};
