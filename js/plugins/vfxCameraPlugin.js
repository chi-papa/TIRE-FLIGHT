import * as THREE from 'three';

export const vfxCameraPlugin = {
  name: 'vfxCameraPlugin',
  crowdMesh: null,
  crowdBasePos: [],
  cheerTimer: 0,
  trailLine: null,
  bestFlag: null,
  contactShadow: null,
  sprayPoints: null,
  sprayData: [],
  confettiMesh: null,
  confettiData: [],
  weatherPoints: null,
  windLines: null,
  windData: [],
  speedLines: null,
  speedData: [],
  flashLight: null,
  orbitAngle: 0,

  init(kernel) {
    this.buildCrowd(kernel);
    this.buildTrailAndFlag(kernel);
    this.buildContactShadow(kernel);
    this.buildSnowSpray(kernel);
    this.buildConfetti(kernel);
    this.buildWeatherParticles(kernel);
    this.buildWindRibbons(kernel);
    this.buildSpeedLines(kernel);

    this.flashLight = new THREE.PointLight(0xffffff, 0, 70);
    kernel.scene.add(this.flashLight);

    kernel.on('crowd:cheer', (p) => {
      this.cheerTimer = 5.0 * (p?.intensity || 1);
      this.triggerConfetti(kernel.state.tire.pos);
    });
    kernel.on('phase:takeoff', () => {
      this.cheerTimer = Math.max(this.cheerTimer, 1.8);
    });
  },

  buildContactShadow(kernel) {
    const geo = new THREE.CircleGeometry(0.85, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.58, depthWrite: false });
    this.contactShadow = new THREE.Mesh(geo, mat);
    kernel.scene.add(this.contactShadow);
  },

  buildSnowSpray(kernel) {
    const count = 95;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.sprayData.push({ life: 0, vx: 0, vy: 0, vz: 0 });
      positions[i * 3 + 1] = -999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.65, transparent: true, opacity: 0.85, depthWrite: false });
    this.sprayPoints = new THREE.Points(geo, mat);
    kernel.scene.add(this.sprayPoints);
  },

  buildConfetti(kernel) {
    const count = 220;
    const geo = new THREE.PlaneGeometry(0.38, 0.22);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.confettiMesh = new THREE.InstancedMesh(geo, mat, count);
    const colors = [0xe60033, 0xffd700, 0x00e5ff, 0xffffff, 0x10b981];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      this.confettiData.push({ life: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0 });
      c.setHex(colors[i % colors.length]);
      this.confettiMesh.setColorAt(i, c);
    }
    kernel.scene.add(this.confettiMesh);
  },

  triggerConfetti(origin) {
    for (const p of this.confettiData) {
      p.life = 2.8 + Math.random() * 1.8;
      p.x = origin.x + (Math.random() - 0.5) * 20;
      p.y = origin.y + 4 + Math.random() * 8;
      p.z = origin.z + (Math.random() - 0.5) * 20;
      p.vx = (Math.random() - 0.5) * 8;
      p.vy = 3 + Math.random() * 6;
      p.vz = (Math.random() - 0.5) * 8;
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;
    }
  },

  // 雨・雪の天候パーティクル（LineSegmentsで雨筋と雪片を切り替え）
  buildWeatherParticles(kernel) {
    const count = 450;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 140;
      const y = Math.random() * 90 - 20;
      const z = Math.random() * 360;
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x; pos[i * 6 + 4] = y - 0.5; pos[i * 6 + 5] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    this.weatherPoints = new THREE.LineSegments(geo, mat);
    kernel.scene.add(this.weatherPoints);
  },

  // 3D風のエフェクト（風向き・風速を可視化する流れる風リボン）
  buildWindRibbons(kernel) {
    const count = 110;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      this.windData.push({
        x: (Math.random() - 0.5) * 90,
        y: Math.random() * 55 - 10,
        z: Math.random() * 280,
        len: 3.5 + Math.random() * 4.5,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xbbeeff, transparent: true, opacity: 0.42 });
    this.windLines = new THREE.LineSegments(geo, mat);
    kernel.scene.add(this.windLines);
  },

  // スピード集中線エフェクト
  buildSpeedLines(kernel) {
    const count = 75;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 4.5 + Math.random() * 9;
      this.speedData.push({
        ox: Math.cos(ang) * rad,
        oy: Math.sin(ang) * rad,
        oz: Math.random() * 35,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 });
    this.speedLines = new THREE.LineSegments(geo, mat);
    kernel.scene.add(this.speedLines);
  },

  buildCrowd(kernel) {
    const count = 900;
    const geo = new THREE.BoxGeometry(0.68, 1.55, 0.58);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    this.crowdMesh = new THREE.InstancedMesh(geo, mat, count);

    const palette = [0xe60033, 0x00a8ff, 0xfbbf24, 0x10b981, 0xffffff, 0x6366f1, 0xf43f5e];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const step = i % 3;
      const z = 74 + (i / count) * 176;
      const x = side * (19.0 + step * 4.2 + (Math.random() - 0.5) * 2.2);
      const y = kernel.services.getTerrainHeight(x, z) + 1.5 + step * 1.4;
      this.crowdBasePos.push({ x, y, z, phase: z * 0.12 + Math.random() * 0.8 });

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
    const lineMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.85 });
    this.trailLine = new THREE.Line(lineGeo, lineMat);
    kernel.scene.add(this.trailLine);

    this.bestFlag = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.5), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pole.position.y = 2.75;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.08), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
    cloth.position.set(1.1, 4.6, 0);
    this.bestFlag.add(pole, cloth);
    this.bestFlag.visible = false;
    kernel.scene.add(this.bestFlag);
  },

  onReset(state, kernel) {
    this.cheerTimer = 0;
    this.orbitAngle = 0;
    this.trailLine.geometry.setFromPoints([]);
    const takeoffX = kernel.services.getTrackCenterX(60);
    if (state.bestDistance > 0) {
      const z = 60 + state.bestDistance;
      this.bestFlag.position.set(takeoffX + 14, kernel.services.getTerrainHeight(takeoffX + 14, z), z);
      this.bestFlag.visible = true;
    }
  },

  update(dt, state, kernel) {
    const tp = state.tire.pos;
    const stage = kernel.services.getCurrentStage();
    const isRain = stage.weather === 'rain';

    // 1. 接地影
    if (this.contactShadow) {
      const groundY = kernel.services.getTerrainHeight(tp.x, tp.z);
      const normal = kernel.services.getTerrainNormal(tp.x, tp.z);
      const heightAbove = Math.max(0, tp.y - groundY - 0.65);

      this.contactShadow.position.set(tp.x, groundY + 0.06, tp.z);
      this.contactShadow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      const scale = Math.max(0.4, 1.0 + heightAbove * 0.05);
      this.contactShadow.scale.set(scale, 1, scale * 1.25);
      this.contactShadow.material.opacity = Math.max(0.06, 0.58 - heightAbove * 0.03);
    }

    // 2. 雪煙／水しぶきパーティクル
    if (this.sprayPoints) {
      this.sprayPoints.material.color.setHex(isRain ? 0xcbd5e1 : 0xffffff);
      const posAttr = this.sprayPoints.geometry.attributes.position;
      const emitting = (state.phase === 'APPROACH' || state.phase === 'LANDING') && state.tire.speedKmh > 12;
      let spawned = 0;
      for (let i = 0; i < this.sprayData.length; i++) {
        const p = this.sprayData[i];
        if (p.life <= 0) {
          if (emitting && spawned < 4) {
            p.life = 0.45 + Math.random() * 0.35;
            posAttr.setXYZ(i, tp.x + (Math.random() - 0.5) * 0.5, tp.y - 0.5, tp.z - 0.3);
            p.vx = (Math.random() - 0.5) * 2.5;
            p.vy = 2.0 + Math.random() * 2.8;
            p.vz = -state.tire.vel.z * 0.25 + (Math.random() - 0.5);
            spawned++;
          } else {
            posAttr.setY(i, -999);
          }
        } else {
          p.life -= dt;
          p.vy -= 7.0 * dt;
          posAttr.setXYZ(i, posAttr.getX(i) + p.vx * dt, posAttr.getY(i) + p.vy * dt, posAttr.getZ(i) + p.vz * dt);
        }
      }
      posAttr.needsUpdate = true;
    }

    // 3. 雨・雪パーティクル更新
    if (this.weatherPoints) {
      const posAttr = this.weatherPoints.geometry.attributes.position;
      const fallSpeed = isRain ? 36.0 : 4.5;
      const streakY = isRain ? 2.4 : 0.35;
      const wx = Math.sin(state.wind.dir) * state.wind.speed * (isRain ? 1.8 : 0.8);
      this.weatherPoints.material.opacity = isRain ? 0.65 : stage.weather === 'snow' ? 0.6 : 0.25;

      for (let i = 0; i < 450; i++) {
        let x = posAttr.getX(i) + wx * dt;
        let y = posAttr.getY(i) - fallSpeed * dt;
        let z = posAttr.getZ(i);
        if (y < -45) {
          y = 75;
          x = tp.x + (Math.random() - 0.5) * 140;
          z = tp.z + (Math.random() - 0.5) * 220;
        }
        posAttr.setXYZ(i * 2, x, y, z);
        posAttr.setXYZ(i * 2 + 1, x - wx * 0.05, y + streakY, z);
      }
      posAttr.needsUpdate = true;
    }

    // 4. 風のエフェクト（風向き・強さに応じて空間を流れる風の線）
    if (this.windLines) {
      const posAttr = this.windLines.geometry.attributes.position;
      const vx = Math.sin(state.wind.dir) * state.wind.speed * 5.2;
      const vz = Math.cos(state.wind.dir) * state.wind.speed * 5.2;
      const dirNorm = new THREE.Vector3(vx, 0, vz);
      const speedMag = dirNorm.length();
      if (speedMag > 0.01) dirNorm.divideScalar(speedMag);
      this.windLines.material.opacity = Math.min(0.65, 0.18 + state.wind.speed * 0.055);

      for (let i = 0; i < this.windData.length; i++) {
        const w = this.windData[i];
        w.x += vx * dt;
        w.z += vz * dt;
        if (Math.abs(w.x - tp.x) > 55) w.x = tp.x - Math.sign(vx || 1) * 50;
        if (Math.abs(w.z - tp.z) > 95) w.z = tp.z + (Math.random() - 0.5) * 160;
        const len = w.len * (0.6 + state.wind.speed * 0.14);
        posAttr.setXYZ(i * 2, w.x, w.y, w.z);
        posAttr.setXYZ(i * 2 + 1, w.x - dirNorm.x * len, w.y, w.z - dirNorm.z * len);
      }
      posAttr.needsUpdate = true;
    }

    // 5. スピードライン演出（高速時にカメラ周辺を駆け抜ける）
    if (this.speedLines) {
      const speedRatio = Math.max(0, (state.tire.speedKmh - 65) / 85);
      this.speedLines.material.opacity = Math.min(0.65, speedRatio * 0.6);
      if (speedRatio > 0.02) {
        const posAttr = this.speedLines.geometry.attributes.position;
        const cam = kernel.camera;
        for (let i = 0; i < this.speedData.length; i++) {
          const s = this.speedData[i];
          s.oz -= (45 + speedRatio * 75) * dt;
          if (s.oz < 2) s.oz = 34;
          const p1 = new THREE.Vector3(s.ox, s.oy, -s.oz).applyMatrix4(cam.matrixWorld);
          const p2 = new THREE.Vector3(s.ox, s.oy, -(s.oz + 4.5 * speedRatio)).applyMatrix4(cam.matrixWorld);
          posAttr.setXYZ(i * 2, p1.x, p1.y, p1.z);
          posAttr.setXYZ(i * 2 + 1, p2.x, p2.y, p2.z);
        }
        posAttr.needsUpdate = true;
      }
    }

    // 6. 観客の大ウェーブ＆カメラフラッシュ
    if (this.crowdMesh) {
      const dummy = new THREE.Object3D();
      const t = performance.now() * 0.01;
      const inFlight = state.phase === 'FLIGHT';
      const amp = this.cheerTimer > 0 ? 1.55 : inFlight ? 0.65 : 0.14;
      if (this.cheerTimer > 0) {
        this.cheerTimer = Math.max(0, this.cheerTimer - dt);
        if (Math.random() < 0.5) {
          const b = this.crowdBasePos[Math.floor(Math.random() * this.crowdBasePos.length)];
          this.flashLight.position.set(b.x, b.y + 3, b.z);
          this.flashLight.intensity = 28;
        } else {
          this.flashLight.intensity *= 0.55;
        }
      } else {
        this.flashLight.intensity = 0;
      }

      for (let i = 0; i < this.crowdBasePos.length; i++) {
        const b = this.crowdBasePos[i];
        const jump = Math.abs(Math.sin(t + b.phase)) * amp;
        dummy.position.set(b.x, b.y + jump, b.z);
        dummy.updateMatrix();
        this.crowdMesh.setMatrixAt(i, dummy.matrix);
      }
      this.crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // 7. 紙吹雪
    if (this.confettiMesh) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.confettiData.length; i++) {
        const p = this.confettiData[i];
        if (p.life > 0) {
          p.life -= dt;
          p.vy -= 4.0 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          p.rx += 5 * dt; p.ry += 4 * dt;
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rx, p.ry, 0);
        } else {
          dummy.position.set(0, -999, 0);
        }
        dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, dummy.matrix);
      }
      this.confettiMesh.instanceMatrix.needsUpdate = true;
    }

    // 8. 軌道トレイル
    if (state.currentTrail.length > 1) {
      this.trailLine.geometry.setFromPoints(state.currentTrail);
      this.trailLine.material.color.setHex(state.tire.gyroBuff >= 0.75 ? 0xffd700 : 0x00e5ff);
    }

    // 9. カメラ制御（斜めコースにも対応）
    const cam = kernel.camera;
    const targetPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const takeoffX = kernel.services.getTrackCenterX(60);

    if (state.phase === 'SETUP' || state.phase === 'GAUGE') {
      targetPos.set(tp.x + 2.4, tp.y + 2.2, tp.z - 4.8);
      lookTarget.set(takeoffX * 0.45, tp.y - 3.0, tp.z + 20);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 60, dt * 4);
    } else if (state.phase === 'APPROACH') {
      targetPos.set(tp.x + 2.2, tp.y + 2.1, tp.z - 5.8);
      lookTarget.set(tp.x + (takeoffX - tp.x) * 0.4, tp.y - 2.6, tp.z + 16);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 68, dt * 3);
    } else if (state.phase === 'FLIGHT') {
      const sweep = Math.sin(Math.min(1.4, (state.tire.airTime || 0) * 0.45)) * 5.5;
      targetPos.set(tp.x + 8.5 + sweep, tp.y + 1.8, tp.z - 10.5);
      lookTarget.set(tp.x, tp.y - 1.2, tp.z + 12);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 76, dt * 2.5);
    } else if (state.phase === 'LANDING') {
      targetPos.set(tp.x + 9.5, tp.y + 3.8, tp.z - 11.5);
      lookTarget.set(tp.x, tp.y - 0.5, tp.z + 6);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 62, dt * 3);
    } else if (state.phase === 'RESULT') {
      this.orbitAngle += dt * 0.35;
      targetPos.set(tp.x + Math.sin(this.orbitAngle) * 16, tp.y + 7, tp.z + Math.cos(this.orbitAngle) * 16);
      lookTarget.set(tp.x, tp.y + 0.5, tp.z);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 54, dt * 2);
    }

    cam.position.lerp(targetPos, Math.min(1, dt * 6));
    cam.lookAt(lookTarget);
    cam.updateProjectionMatrix();
  },
};
