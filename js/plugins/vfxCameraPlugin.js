import * as THREE from 'three';

function createGlowSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.7, 'rgba(255,240,200,0.2)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const vfxCameraPlugin = {
  name: 'vfxCameraPlugin',
  crowdGroup: null,
  crowdMesh: null,
  crowdFlagMesh: null,
  crowdBasePos: [],
  cheerTimer: 0,
  kPointCheered: false,
  trailLine: null,
  bestFlag: null,
  contactShadow: null,
  gyroAuraMesh: null,
  sprayPoints: null,
  sprayData: [],
  confettiMesh: null,
  confettiData: [],
  pyroPoints: null,
  pyroData: [],
  flashPoints: null,
  flashData: [],
  weatherPoints: null,
  weatherData: [],
  windLines: null,
  windData: [],
  speedLines: null,
  speedData: [],
  glowTex: null,
  orbitAngle: 0,

  init(kernel) {
    this.glowTex = createGlowSpriteTexture();
    this.crowdGroup = new THREE.Group();
    kernel.scene.add(this.crowdGroup);

    this.buildCrowd(kernel);
    this.buildTrailAndFlag(kernel);
    this.buildContactShadow(kernel);
    this.buildGyroAura(kernel);
    this.buildSnowSpray(kernel);
    this.buildConfetti(kernel);
    this.buildPyroSparks(kernel);
    this.buildFlashStorm(kernel);
    this.buildWeatherParticles(kernel);
    this.buildWindRibbons(kernel);
    this.buildSpeedLines(kernel);

    kernel.on('crowd:cheer', (p) => {
      this.cheerTimer = Math.max(this.cheerTimer, 5.5 * (p?.intensity || 1));
      this.triggerConfetti(kernel.state.tire.pos);
      this.triggerPyro(kernel.state.tire.pos, kernel);
    });

    kernel.on('phase:takeoff', (p) => {
      const highBuff = (p?.gyroBuff || 0) >= 0.65;
      this.cheerTimer = Math.max(this.cheerTimer, highBuff ? 3.5 : 2.0);
      if (highBuff) {
        this.triggerPyro(kernel.state.tire.pos, kernel);
        kernel.emit('hype:banner', { text: 'MAX GYRO BOOST!!' });
      }
    });

    kernel.on('phase:landing', (p) => {
      if (p?.clean) {
        kernel.emit('hype:banner', { text: 'CLEAN LANDING!!' });
      }
    });

    kernel.on('stage:changed', () => {
      this.crowdGroup.position.x = kernel.services.getTrackCenterX(60);
    });
  },

  buildGyroAura(kernel) {
    const geo = new THREE.TorusGeometry(0.92, 0.06, 10, 32);
    geo.rotateY(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.gyroAuraMesh = new THREE.Mesh(geo, mat);
    kernel.scene.add(this.gyroAuraMesh);
  },

  buildContactShadow(kernel) {
    const geo = new THREE.CircleGeometry(0.85, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.58, depthWrite: false });
    this.contactShadow = new THREE.Mesh(geo, mat);
    kernel.scene.add(this.contactShadow);
  },

  buildSnowSpray(kernel) {
    const count = 100;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.sprayData.push({ life: 0, vx: 0, vy: 0, vz: 0 });
      positions[i * 3 + 1] = -999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff, map: this.glowTex, size: 1.1, transparent: true, opacity: 0.82, depthWrite: false,
    });
    this.sprayPoints = new THREE.Points(geo, mat);
    kernel.scene.add(this.sprayPoints);
  },

  buildConfetti(kernel) {
    const count = 260;
    const geo = new THREE.PlaneGeometry(0.42, 0.24);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.confettiMesh = new THREE.InstancedMesh(geo, mat, count);
    const colors = [0xe60033, 0xffd700, 0x00e5ff, 0xffffff, 0x10b981, 0xf97316];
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
      p.life = 3.2 + Math.random() * 2.0;
      p.x = origin.x + (Math.random() - 0.5) * 26;
      p.y = origin.y + 4 + Math.random() * 10;
      p.z = origin.z + (Math.random() - 0.5) * 26;
      p.vx = (Math.random() - 0.5) * 9;
      p.vy = 3.5 + Math.random() * 6.5;
      p.vz = (Math.random() - 0.5) * 9;
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;
    }
  },

  // スタジアムのパイロ花火／ゴールドスパーク
  buildPyroSparks(kernel) {
    const count = 180;
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);
    const palette = [0xffd700, 0xff4d73, 0x00e5ff, 0xffa500, 0xffffff];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      this.pyroData.push({ life: 0, vx: 0, vy: 0, vz: 0 });
      pos[i * 3 + 1] = -999;
      c.setHex(palette[i % palette.length]);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.2, map: this.glowTex, vertexColors: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.pyroPoints = new THREE.Points(geo, mat);
    kernel.scene.add(this.pyroPoints);
  },

  triggerPyro(origin, kernel) {
    const posAttr = this.pyroPoints.geometry.attributes.position;
    const takeoffX = kernel.services.getTrackCenterX(60);
    const baseZ = Math.max(60, Math.min(310, origin.z));
    const groundY = kernel.services.getTerrainHeight(takeoffX, baseZ);

    for (let i = 0; i < this.pyroData.length; i++) {
      const p = this.pyroData[i];
      const side = i % 2 === 0 ? -1 : 1;
      const sx = takeoffX + side * 16.5;
      const sz = baseZ + (Math.random() - 0.5) * 18;
      p.life = 1.2 + Math.random() * 1.1;
      posAttr.setXYZ(i, sx, groundY + 1.5, sz);
      p.vx = -side * (2 + Math.random() * 7) + (Math.random() - 0.5) * 5;
      p.vy = 14 + Math.random() * 16;
      p.vz = (Math.random() - 0.5) * 8;
    }
    posAttr.needsUpdate = true;
  },

  // 観客席で光りまくるカメラフラッシュ嵐
  buildFlashStorm(kernel) {
    const count = 85;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.flashData.push({ life: 0 });
      pos[i * 3 + 1] = -999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff, map: this.glowTex, size: 3.4, transparent: true, opacity: 0.92,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.flashPoints = new THREE.Points(geo, mat);
    this.crowdGroup.add(this.flashPoints);
  },

  buildWeatherParticles(kernel) {
    const count = 420;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 140;
      const y = Math.random() * 90 - 20;
      const z = Math.random() * 360;
      this.weatherData.push({ x, y, z });
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x; pos[i * 6 + 4] = y - 0.5; pos[i * 6 + 5] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    this.weatherPoints = new THREE.LineSegments(geo, mat);
    kernel.scene.add(this.weatherPoints);
  },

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

  buildSpeedLines(kernel) {
    const count = 75;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 4.5 + Math.random() * 9;
      this.speedData.push({ ox: Math.cos(ang) * rad, oy: Math.sin(ang) * rad, oz: Math.random() * 35 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 });
    this.speedLines = new THREE.LineSegments(geo, mat);
    kernel.scene.add(this.speedLines);
  },

  // 1,050人の熱狂する観客＋525本の応援フラッグ／ペンライト
  buildCrowd(kernel) {
    const count = 1050;
    const flagCount = 525;
    const bodyGeo = new THREE.CylinderGeometry(0.28, 0.42, 1.55, 6);
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    this.crowdMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, count);

    const flagGeo = new THREE.BoxGeometry(0.14, 1.35, 0.55);
    flagGeo.translate(0, 0.65, 0);
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.crowdFlagMesh = new THREE.InstancedMesh(flagGeo, flagMat, flagCount);

    const palette = [0xe60033, 0x00a8ff, 0xfbbf24, 0x10b981, 0xffffff, 0x6366f1, 0xf43f5e, 0xf97316];
    const flagPalette = [0xe60033, 0xffd700, 0x00e5ff, 0xffffff, 0xff2a55];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const step = i % 3;
      const z = 74 + (i / count) * 260;
      const x = side * (19.0 + step * 4.2 + (Math.random() - 0.5) * 2.3);
      const y = kernel.services.getTerrainHeight(x, z) + 1.5 + step * 1.4;
      const hasFlag = i % 2 === 0;
      this.crowdBasePos.push({
        x, y, z, side,
        hasFlag,
        flagIndex: hasFlag ? i >> 1 : -1,
        phase: Math.random() * Math.PI * 2,
      });

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.crowdMesh.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      this.crowdMesh.setColorAt(i, color);

      if (hasFlag) {
        dummy.position.set(x - side * 0.45, y + 0.4, z);
        dummy.updateMatrix();
        this.crowdFlagMesh.setMatrixAt(i >> 1, dummy.matrix);
        color.setHex(flagPalette[(i >> 1) % flagPalette.length]);
        this.crowdFlagMesh.setColorAt(i >> 1, color);
      }
    }

    this.crowdGroup.position.x = kernel.services.getTrackCenterX(60);
    this.crowdGroup.add(this.crowdMesh, this.crowdFlagMesh);
  },

  buildTrailAndFlag(kernel) {
    const lineGeo = new THREE.BufferGeometry();
    const lineMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.88 });
    this.trailLine = new THREE.Line(lineGeo, lineMat);
    kernel.scene.add(this.trailLine);

    this.bestFlag = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pole.position.y = 2.9;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.08), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
    cloth.position.set(1.2, 4.9, 0);
    this.bestFlag.add(pole, cloth);
    this.bestFlag.visible = false;
    kernel.scene.add(this.bestFlag);
  },

  onReset(state, kernel) {
    this.cheerTimer = 0;
    this.kPointCheered = false;
    this.orbitAngle = 0;
    this.trailLine.geometry.setFromPoints([]);
    const takeoffX = kernel.services.getTrackCenterX(60);
    this.crowdGroup.position.x = takeoffX;
    if (state.bestDistance > 0) {
      const z = 60 + state.bestDistance;
      this.bestFlag.position.set(takeoffX + 14, kernel.services.getTerrainHeight(takeoffX + 14, z), z);
      this.bestFlag.visible = true;
    }
  },

  update(dt, state, kernel) {
    const tp = state.tire.pos;
    const stage = kernel.services.getCurrentStage();
    const cfg = kernel.services.getCurrentTireConfig();
    const isRain = stage.weather === 'rain';

    // 飛行中にK点を超えた瞬間に大歓声＋花火＋ライブバナー！
    if (state.phase === 'FLIGHT' && !this.kPointCheered && state.tire.distance >= stage.kPoint) {
      this.kPointCheered = true;
      kernel.emit('crowd:cheer', { intensity: 1.25 });
      kernel.emit('hype:banner', { text: `K-POINT ${stage.kPoint}m OVER!!` });
    }

    // 1. 3Dジャイロオーラ（チャージ中＆飛行バフ中にタイヤ周囲で発光）
    if (this.gyroAuraMesh) {
      const charge = state.phase === 'APPROACH' ? state.tire.centerCharge : state.phase === 'FLIGHT' ? Math.min(1, state.tire.gyroBuff) : 0;
      const visible = charge > 0.12;
      this.gyroAuraMesh.visible = visible;
      if (visible) {
        this.gyroAuraMesh.position.copy(tp);
        this.gyroAuraMesh.rotation.set(0, state.tire.yaw, state.tire.roll);
        const s = (cfg.radius / 0.65) * (1.0 + charge * 0.28 + Math.sin(performance.now() * 0.02) * 0.06);
        this.gyroAuraMesh.scale.set(s, s, s);
        this.gyroAuraMesh.material.color.setHex(charge >= 0.65 ? 0xffd700 : cfg.rimColor);
        this.gyroAuraMesh.material.opacity = Math.min(0.85, charge * 0.8);
      }
    }

    // 2. 接地影
    if (this.contactShadow) {
      const groundY = kernel.services.getTerrainHeight(tp.x, tp.z);
      const normal = kernel.services.getTerrainNormal(tp.x, tp.z);
      const heightAbove = Math.max(0, tp.y - groundY - cfg.radius);

      this.contactShadow.position.set(tp.x, groundY + 0.06, tp.z);
      this.contactShadow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      const scale = Math.max(0.45, (cfg.radius / 0.65) + heightAbove * 0.05);
      this.contactShadow.scale.set(scale, 1, scale * 1.25);
      this.contactShadow.material.opacity = Math.max(0.06, 0.58 - heightAbove * 0.03);
    }

    // 3. 雪煙／水しぶき
    if (this.sprayPoints) {
      this.sprayPoints.material.color.setHex(isRain ? 0xcbd5e1 : 0xffffff);
      const posAttr = this.sprayPoints.geometry.attributes.position;
      const emitting = (state.phase === 'APPROACH' || state.phase === 'LANDING') && state.tire.grounded && state.tire.speedKmh > 12;
      let spawned = 0;
      for (let i = 0; i < this.sprayData.length; i++) {
        const p = this.sprayData[i];
        if (p.life <= 0) {
          if (emitting && spawned < 4) {
            p.life = 0.45 + Math.random() * 0.35;
            posAttr.setXYZ(i, tp.x + (Math.random() - 0.5) * cfg.width, tp.y - cfg.radius * 0.75, tp.z - 0.3);
            p.vx = (Math.random() - 0.5) * 2.8;
            p.vy = 2.0 + Math.random() * 3.0;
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

    // 4. 天候（雨・雪）パーティクル
    if (this.weatherPoints) {
      const posAttr = this.weatherPoints.geometry.attributes.position;
      const fallSpeed = isRain ? 38.0 : 4.8;
      const streakY = isRain ? 2.5 : 0.38;
      const wx = Math.sin(state.wind.dir) * state.wind.speed * (isRain ? 1.8 : 0.8);
      this.weatherPoints.material.opacity = isRain ? 0.65 : stage.weather === 'snow' ? 0.6 : 0.22;

      for (let i = 0; i < this.weatherData.length; i++) {
        const w = this.weatherData[i];
        w.x += wx * dt;
        w.y -= fallSpeed * dt;
        if (w.y < tp.y - 45) {
          w.y = tp.y + 45 + Math.random() * 25;
          w.x = tp.x + (Math.random() - 0.5) * 140;
          w.z = tp.z + (Math.random() - 0.5) * 220;
        }
        posAttr.setXYZ(i * 2, w.x, w.y, w.z);
        posAttr.setXYZ(i * 2 + 1, w.x - wx * 0.05, w.y + streakY, w.z);
      }
      posAttr.needsUpdate = true;
    }

    // 5. 風リボン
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

    // 6. スピード集中線
    if (this.speedLines) {
      const speedRatio = Math.max(0, (state.tire.speedKmh - 65) / 85);
      this.speedLines.material.opacity = Math.min(0.68, speedRatio * 0.62);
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

    // 7. 熱狂する1,050人の大観衆＋応援フラッグのメキシカンウェーブ＋近接興奮
    if (this.crowdMesh && this.crowdFlagMesh) {
      const dummy = new THREE.Object3D();
      const flagDummy = new THREE.Object3D();
      const now = performance.now() * 0.011;
      const inFlight = state.phase === 'FLIGHT';
      const isCheering = this.cheerTimer > 0;
      if (isCheering) this.cheerTimer = Math.max(0, this.cheerTimer - dt);

      const baseAmp = isCheering ? 1.65 : inFlight ? 0.85 : 0.22;
      const waveSpeed = isCheering ? 1.6 : 1.0;

      for (let i = 0; i < this.crowdBasePos.length; i++) {
        const b = this.crowdBasePos[i];
        // タイヤが近くを通過すると周囲の観客が爆発的に飛び跳ねる！
        const distToTire = Math.abs(b.z - tp.z);
        const proxBoost = distToTire < 42 ? (1 - distToTire / 42) * 1.45 : 0;
        const amp = baseAmp + proxBoost;

        // 観客席を奥へ駆け抜けるスタジアム・ウェーブ
        const wave = Math.abs(Math.sin(now * waveSpeed - b.z * 0.08 + b.phase * 0.35));
        const jump = wave * amp;

        dummy.position.set(b.x, b.y + jump, b.z);
        dummy.rotation.set(0, 0, Math.sin(now * 1.3 + b.phase) * (0.06 + amp * 0.07));
        dummy.updateMatrix();
        this.crowdMesh.setMatrixAt(i, dummy.matrix);

        if (b.hasFlag) {
          flagDummy.position.set(b.x - b.side * 0.42, b.y + jump + 0.55, b.z);
          flagDummy.rotation.set(
            Math.sin(now * 2.2 + b.phase) * (0.3 + amp * 0.38),
            0,
            b.side * (0.25 + Math.cos(now * 1.9 + b.phase) * (0.25 + amp * 0.25))
          );
          flagDummy.updateMatrix();
          this.crowdFlagMesh.setMatrixAt(b.flagIndex, flagDummy.matrix);
        }
      }
      this.crowdMesh.instanceMatrix.needsUpdate = true;
      this.crowdFlagMesh.instanceMatrix.needsUpdate = true;
    }

    // 8. 観客席のカメラフラッシュ嵐
    if (this.flashPoints) {
      const posAttr = this.flashPoints.geometry.attributes.position;
      const flashRate = this.cheerTimer > 0 ? 0.55 : state.phase === 'FLIGHT' ? 0.28 : 0.04;
      for (let i = 0; i < this.flashData.length; i++) {
        const f = this.flashData[i];
        if (f.life > 0) {
          f.life -= dt;
          if (f.life <= 0) posAttr.setY(i, -999);
        } else if (Math.random() < flashRate) {
          const b = this.crowdBasePos[Math.floor(Math.random() * this.crowdBasePos.length)];
          f.life = 0.06 + Math.random() * 0.08;
          posAttr.setXYZ(i, b.x - b.side * 0.6, b.y + 1.4, b.z);
        }
      }
      posAttr.needsUpdate = true;
    }

    // 9. パイロ花火／ゴールドスパーク更新
    if (this.pyroPoints) {
      const posAttr = this.pyroPoints.geometry.attributes.position;
      for (let i = 0; i < this.pyroData.length; i++) {
        const p = this.pyroData[i];
        if (p.life > 0) {
          p.life -= dt;
          p.vy -= 14.5 * dt;
          posAttr.setXYZ(i, posAttr.getX(i) + p.vx * dt, posAttr.getY(i) + p.vy * dt, posAttr.getZ(i) + p.vz * dt);
          if (p.life <= 0) posAttr.setY(i, -999);
        }
      }
      posAttr.needsUpdate = true;
    }

    // 10. 紙吹雪
    if (this.confettiMesh) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.confettiData.length; i++) {
        const p = this.confettiData[i];
        if (p.life > 0) {
          p.life -= dt;
          p.vy -= 3.8 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          p.rx += 5.5 * dt; p.ry += 4.5 * dt;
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

    // 11. 軌道トレイル
    if (state.currentTrail.length > 1) {
      this.trailLine.geometry.setFromPoints(state.currentTrail);
      this.trailLine.material.color.setHex(state.tire.gyroBuff >= 0.75 ? 0xffd700 : cfg.rimColor);
    }

    // 12. ダイナミックカメラ
    const cam = kernel.camera;
    const targetPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const takeoffX = kernel.services.getTrackCenterX(60);

    if (state.phase === 'SETUP' || state.phase === 'GAUGE') {
      // タイヤの立体造形・急斜面・バフゾーン・狙いレーザーが全部映える構図
      targetPos.set(tp.x + 1.4, tp.y + 3.8, tp.z - 6.6);
      lookTarget.set(takeoffX * 0.45, tp.y - 12.5, tp.z + 24);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 63, dt * 4);
    } else if (state.phase === 'APPROACH') {
      targetPos.set(tp.x + 1.2, tp.y + 3.0, tp.z - 6.8);
      lookTarget.set(tp.x + (takeoffX - tp.x) * 0.5, tp.y - 6.5, tp.z + 20);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 70, dt * 3);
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
