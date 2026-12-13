import * as THREE from 'three';

export const vfxCameraPlugin = {
  name: 'vfxCameraPlugin',
  crowdMesh: null,
  crowdBasePos: [],
  cheerTimer: 0,
  trailLine: null,
  bestFlag: null,
  orbitAngle: 0,

  init(kernel) {
    this.buildCrowd(kernel);
    this.buildTrailAndFlag(kernel);
    kernel.on('crowd:cheer', (p) => {
      this.cheerTimer = 4.0 * (p?.intensity || 1);
    });
  },

  buildCrowd(kernel) {
    const count = 260;
    const geo = new THREE.BoxGeometry(0.65, 1.5, 0.55);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
    this.crowdMesh = new THREE.InstancedMesh(geo, mat, count);

    const palette = [0xe60033, 0x00a8ff, 0xfbbf24, 0x10b981, 0xffffff, 0x6366f1];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 75 + (i / count) * 165;
      const x = side * (16 + Math.random() * 8);
      const y = kernel.services.getTerrainHeight(x, z) + 0.8 + Math.random() * 1.5;
      this.crowdBasePos.push({ x, y, z, phase: Math.random() * Math.PI * 2 });

      dummy.position.set(x, y, z);
      dummy.updateMatrix();
      this.crowdMesh.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      this.crowdMesh.setColorAt(i, color);
    }
    kernel.scene.add(this.crowdMesh);
  },

  buildTrailAndFlag(kernel) {
    const lineGeo = new THREE.BufferGeometry();
    const lineMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.75 });
    this.trailLine = new THREE.Line(lineGeo, lineMat);
    kernel.scene.add(this.trailLine);

    // 自己ベスト地点の3Dフラッグ
    this.bestFlag = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.5), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pole.position.y = 2.25;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 0.08), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
    cloth.position.set(0.9, 3.8, 0);
    this.bestFlag.add(pole, cloth);
    this.bestFlag.visible = false;
    kernel.scene.add(this.bestFlag);
  },

  onReset(state, kernel) {
    this.cheerTimer = 0;
    this.orbitAngle = 0;
    this.trailLine.geometry.setFromPoints([]);
    if (state.bestDistance > 0) {
      const z = 60 + state.bestDistance;
      this.bestFlag.position.set(11, kernel.services.getTerrainHeight(11, z), z);
      this.bestFlag.visible = true;
    }
  },

  update(dt, state, kernel) {
    // 1. 観客のウェーブ＆ジャンプ演出
    if (this.crowdMesh) {
      const dummy = new THREE.Object3D();
      const t = performance.now() * 0.008;
      const amp = this.cheerTimer > 0 ? 1.15 : 0.08;
      if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);

      for (let i = 0; i < this.crowdBasePos.length; i++) {
        const b = this.crowdBasePos[i];
        const jump = Math.abs(Math.sin(t + b.phase)) * amp;
        dummy.position.set(b.x, b.y + jump, b.z);
        dummy.updateMatrix();
        this.crowdMesh.setMatrixAt(i, dummy.matrix);
      }
      this.crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. 軌道トレイル更新
    if (state.currentTrail.length > 1) {
      this.trailLine.geometry.setFromPoints(state.currentTrail);
    }

    // 3. 中継風ダイナミックカメラ
    const tp = state.tire.pos;
    const cam = kernel.camera;
    const targetPos = new THREE.Vector3();

    if (state.phase === 'SETUP' || state.phase === 'GAUGE') {
      targetPos.set(tp.x + 3.8, tp.y + 2.2, tp.z - 5.2);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 55, dt * 4);
    } else if (state.phase === 'APPROACH') {
      targetPos.set(tp.x + 2.4, tp.y + 2.6, tp.z - 7.5);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 65, dt * 3);
    } else if (state.phase === 'FLIGHT') {
      targetPos.set(tp.x + 8.5, tp.y + 3.2, tp.z - 11.5);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 74, dt * 2.5);
    } else if (state.phase === 'LANDING') {
      targetPos.set(tp.x + 11, tp.y + 4.5, tp.z - 13);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 62, dt * 3);
    } else if (state.phase === 'RESULT') {
      this.orbitAngle += dt * 0.35;
      targetPos.set(tp.x + Math.sin(this.orbitAngle) * 16, tp.y + 7, tp.z + Math.cos(this.orbitAngle) * 16);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 54, dt * 2);
    }

    cam.position.lerp(targetPos, Math.min(1, dt * 6));
    cam.lookAt(tp.x, tp.y + 0.5, tp.z + 4);
    cam.updateProjectionMatrix();
  },
};
