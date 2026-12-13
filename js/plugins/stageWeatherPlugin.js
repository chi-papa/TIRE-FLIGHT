import * as THREE from 'three';

// ジャンプ台の高さ関数: z=0(スタート) -> z=60(カンテ/踏切) -> z=60..280(ランディングバーン)
function getStage1Height(z) {
  if (z <= 60) {
    // アプローチ斜面（緩やかな曲線でカンテへ）
    const t = Math.max(0, z) / 60;
    return 45 * Math.pow(1 - t, 1.45) + 12 + Math.sin(t * Math.PI) * 1.2;
  } else {
    // ランディングバーン（z=60から落ち込み、z=220以降でフラットアウト）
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
        skyColor: 0x74b9ff,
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

    kernel.services.getTerrainHeight = (x, z) => {
      const stage = kernel.services.getCurrentStage();
      return stage.heightFn(z);
    };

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
    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, 0.0024);

    // 1. ジャンプ台＆ランディングバーンの3Dメッシュ生成
    const segZ = 220;
    const width = 26;
    const geo = new THREE.PlaneGeometry(width, 280, 12, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) + 140; // 0..280
      pos.setZ(i, z);
      const x = pos.getX(i);
      const halfW = z < 60 ? 4.5 : 13;
      const clampedX = (x / (width / 2)) * halfW;
      pos.setX(i, clampedX);
      pos.setY(i, stage.heightFn(z));
    }
    geo.computeVertexNormals();

    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf1f7ff,
      roughness: 0.65,
      metalness: 0.05,
    });
    const slopeMesh = new THREE.Mesh(geo, snowMat);
    slopeMesh.receiveShadow = true;
    kernel.scene.add(slopeMesh);

    // 2. K点・ヒルサイズライン（赤い距離マーカー）
    [
      { dist: stage.kPoint, color: 0xe60033 },
      { dist: stage.hillSize, color: 0x00a8ff },
    ].forEach((m) => {
      const z = 60 + m.dist;
      const y = stage.heightFn(z) + 0.08;
      const lineGeo = new THREE.BoxGeometry(25, 0.15, 0.9);
      const lineMat = new THREE.MeshBasicMaterial({ color: m.color });
      const line = new THREE.Mesh(lineGeo, lineMat);
      line.position.set(0, y, z);
      kernel.scene.add(line);
    });

    // 3. 遠景のアルプス雪山（ローポリ）
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, flatShading: true, roughness: 0.85 });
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
    // 毎回わずかに風向き・風速が揺らぐリアル演出
    state.wind.dir = stage.windDir + (Math.random() - 0.5) * 0.35;
    state.wind.speed = Math.max(0.5, +(stage.windSpeed + (Math.random() - 0.5) * 1.4).toFixed(1));
  },
};
