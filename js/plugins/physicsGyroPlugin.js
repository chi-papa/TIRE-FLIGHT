import * as THREE from 'three';

const PHYS = {
  GRAVITY: 15.8,
  GYRO_PRECESSION: 0.55,
  LIFT_COEFF: 0.0145,
  MAGNUS_COEFF: 0.0068,
  WIND_BASE_FORCE: 8.5,
  TAKEOFF_Z: 60,
  MAX_UP_ACCEL: 15.8 * 0.58, // 揚力＋マグナス力の上限（重力を超えて発散しないように制御）
  MAX_GYRO_BUFF: 1.6,
};

export const physicsGyroPlugin = {
  name: 'physicsGyroPlugin',
  wobblePhase: 0,

  onReset(state, kernel) {
    const cfg = kernel.services.getCurrentTireConfig();
    const startZ = 2;
    const startX = kernel.services.getTrackCenterX(startZ);
    const y0 = kernel.services.getTerrainHeight(startX, startZ) + cfg.radius;
    state.tire.pos.set(startX, y0, startZ);
    state.tire.vel.set(0, 0, 0);
    state.tire.pitch = 0;
    state.tire.roll = 0;
    state.tire.yaw = state.tire.aimAngle;
    state.tire.spinAngle = 0;
    state.tire.spinSpeed = 0;
    state.tire.rpm = 0;
    state.tire.grounded = true;
    state.tire.toppled = false;
    state.tire.distance = 0;
    state.tire.speedKmh = 0;
    state.tire.onCenterLine = true;
    state.tire.centerCharge = 0;
    state.tire.gyroBuff = 0;
    state.tire.airTime = 0;
    state.tire.isGliding = false;
    this.wobblePhase = Math.random() * Math.PI * 2;
    this.syncMesh(state, kernel);
  },

  fixedUpdate(dt, state, kernel) {
    const cfg = kernel.services.getCurrentTireConfig();
    const stage = kernel.services.getCurrentStage();
    const t = state.tire;

    if (state.phase === 'SETUP' || state.phase === 'GAUGE') {
      t.yaw = t.aimAngle;
      this.syncMesh(state, kernel);
      return;
    }

    const isRain = stage.weather === 'rain';
    const effectiveGrip = isRain ? cfg.grip * cfg.wetGrip : cfg.grip;

    if (state.phase === 'APPROACH') {
      const normal = kernel.services.getTerrainNormal(t.pos.x, t.pos.z);
      const slopeTan = new THREE.Vector3(0, -normal.z, normal.y).normalize();

      const accel = 24.0 * Math.abs(slopeTan.y) * (0.95 + state.gaugePower * 0.48);
      t.vel.z += slopeTan.z * accel * dt;
      t.vel.y += slopeTan.y * accel * dt;
      t.vel.x += Math.sin(t.aimAngle) * accel * 0.85 * dt;
      t.vel.multiplyScalar(Math.max(0, 1 - stage.friction * (1.2 - effectiveGrip * 0.2) * dt));

      const speedRatio = Math.min(1.5, t.vel.length() / 28);
      this.wobblePhase += dt * (4.2 + speedRatio * 5.0);

      // スタート〜踏切までは風の影響なし（路面うねり・オーバートルク・ステアのみ）
      const rainSlip = isRain ? (1.4 - cfg.wetGrip * 0.35) : 1.0;
      const roadBump = (Math.sin(this.wobblePhase) + Math.sin(this.wobblePhase * 2.3) * 0.5) * 3.4 * speedRatio * rainSlip;
      const overTorque = Math.max(0, state.gaugePower - 0.65) * 3.0;
      const torqueKick = Math.cos(this.wobblePhase * 3.1) * overTorque * 6.0 * cfg.torqueWobble * speedRatio;

      const steerInput = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
      const steerForce = steerInput * 13.0 * cfg.steerResp * (0.55 + effectiveGrip * 0.45);

      t.vel.x += (roadBump + torqueKick + steerForce) * dt;
      t.vel.x *= Math.max(0, 1 - 2.3 * dt);

      t.pos.addScaledVector(t.vel, dt);

      const centerX = kernel.services.getTrackCenterX(t.pos.z);
      t.pos.x = THREE.MathUtils.clamp(t.pos.x, centerX - 4.4, centerX + 4.4);
      t.pos.y = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;

      const offsetFromCenter = Math.abs(t.pos.x - centerX);
      t.onCenterLine = offsetFromCenter <= cfg.buffHalfWidth;
      if (t.onCenterLine) {
        const precision = 1 - (offsetFromCenter / cfg.buffHalfWidth) * 0.35;
        t.centerCharge = Math.min(1.0, t.centerCharge + dt * 0.56 * precision);
      } else {
        t.centerCharge = Math.max(0.0, t.centerCharge - dt * 0.45);
      }

      t.yaw = THREE.MathUtils.lerp(t.yaw, Math.atan2(t.vel.x, Math.max(1, t.vel.z)), dt * 6);
      t.roll = THREE.MathUtils.lerp(t.roll, THREE.MathUtils.clamp(-t.vel.x * 0.05, -0.42, 0.42), dt * 8);
      t.spinSpeed = (t.vel.length() / cfg.radius) * (1 + t.centerCharge * 0.32 * cfg.buffPower);
      t.pitch = Math.atan2(slopeTan.y, slopeTan.z);

      if (t.pos.z >= PHYS.TAKEOFF_Z) {
        state.phase = 'FLIGHT';
        t.grounded = false;
        t.gyroBuff = Math.min(PHYS.MAX_GYRO_BUFF, t.centerCharge * cfg.buffPower);
        t.spinSpeed = Math.min(200, t.spinSpeed * (1 + t.gyroBuff * 0.5));
        t.vel.z = Math.min(55, t.vel.z * (1 + t.gyroBuff * 0.12));
        t.vel.y = Math.max(t.vel.y, 7.0) + state.gaugePower * 7.5 + t.gyroBuff * 3.5;
        t.vel.x *= 0.45;
        kernel.emit('phase:takeoff', { speed: t.vel.length(), gyroBuff: t.gyroBuff });
      }
    } else if (state.phase === 'FLIGHT') {
      t.airTime += dt;
      const gyroFactor = Math.min(1.0, (cfg.inertia * t.spinSpeed) / 300);

      t.yaw -= t.roll * gyroFactor * PHYS.GYRO_PRECESSION * dt;
      if (gyroFactor < 0.55) {
        t.roll += (Math.random() - 0.5) * (0.6 - gyroFactor) * dt * 2.4;
      }

      t.isGliding = t.gyroBuff >= 0.7 && Math.abs(t.roll) < 0.3;
      const glideBoost = t.isGliding ? 1.32 : 1.0;

      // 揚力・マグナス力は水平前進速度のみから計算し、上限キャップで発散を完全防止
      const forwardV = Math.max(0, Math.min(70, t.vel.z));
      const liftAccel =
        (forwardV * forwardV * PHYS.LIFT_COEFF * cfg.liftBonus * (1 + t.gyroBuff * 0.25) * glideBoost *
          Math.cos(t.pitch) * Math.max(0.2, 1 - Math.abs(t.roll) * 0.55)) / cfg.totalMass;
      const magnusAccel =
        (t.spinSpeed * forwardV * PHYS.MAGNUS_COEFF * cfg.magnus * (1 + t.gyroBuff * 0.25)) / cfg.totalMass;
      const upAccel = Math.min(PHYS.MAX_UP_ACCEL, Math.max(0, liftAccel + magnusAccel));

      // ジャンプ後から風の影響を受ける（質量が軽いタイヤほど大きく流される）
      const windAccelX = (Math.sin(state.wind.dir) * state.wind.speed * PHYS.WIND_BASE_FORCE * cfg.windSens) / cfg.totalMass;
      const windAccelZ = (Math.cos(state.wind.dir) * state.wind.speed * PHYS.WIND_BASE_FORCE * 0.7) / cfg.totalMass;

      t.vel.x += (windAccelX * (1.25 - gyroFactor * 0.45) - Math.sin(t.yaw) * 4.0) * dt;
      t.vel.y += (-PHYS.GRAVITY + upAccel) * dt;
      t.vel.z += windAccelZ * dt;

      // 3軸すべてに安全な乗算減衰で空気抵抗を適用（速度反転・発散を防止）
      const speed = t.vel.length();
      const dragRate = Math.min(
        2.5,
        (speed * cfg.drag * (t.isGliding ? 0.78 : 1.0) * (1 + Math.abs(Math.sin(t.pitch)) * 0.6 + Math.abs(t.roll) * 0.45)) / cfg.totalMass
      );
      t.vel.multiplyScalar(Math.max(0, 1 - dragRate * dt));
      t.spinSpeed *= Math.max(0, 1 - 0.028 * dt);

      t.pos.addScaledVector(t.vel, dt);
      state.currentTrail.push(t.pos.clone());

      state.metrics.stabilitySum += Math.max(0, 1 - Math.abs(t.roll) * 1.2) * (0.5 + gyroFactor * 0.5);
      state.metrics.stabilityCount++;
      state.metrics.formSum += t.isGliding ? 1.0 : Math.max(0, 1 - Math.abs(t.roll) * 1.3);
      state.metrics.formCount++;

      const groundY = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;
      if (t.pos.y <= groundY) {
        t.pos.y = groundY;
        state.phase = 'LANDING';

        const rollAbs = Math.abs(t.roll);
        state.metrics.landingScore = Math.max(0, 1 - rollAbs * 1.35);
        state.metrics.cleanLanding = rollAbs < 0.28;

        const bounceCoeff = Math.min(0.82, cfg.restitution * stage.bounceMod);
        const impactVy = Math.abs(t.vel.y);
        t.vel.y = impactVy > 2.2 ? impactVy * bounceCoeff : 0;
        t.grounded = t.vel.y === 0;

        if (rollAbs > 0.65) {
          t.toppled = true;
          t.vel.z *= 0.45;
        } else if (!state.metrics.cleanLanding) {
          t.vel.z *= 0.78;
          t.roll += (t.roll >= 0 ? 1 : -1) * 0.25;
        }

        const landDist = Math.max(0, t.pos.z - PHYS.TAKEOFF_Z);
        kernel.emit('phase:landing', { distance: landDist, clean: state.metrics.cleanLanding });
        if (landDist >= stage.kPoint || state.metrics.cleanLanding) {
          kernel.emit('crowd:cheer', { intensity: landDist >= stage.kPoint ? 1.0 : 0.6 });
        }
      }
    } else if (state.phase === 'LANDING') {
      const groundY = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + (t.toppled ? cfg.width * 0.5 : cfg.radius);
      const normal = kernel.services.getTerrainNormal(t.pos.x, t.pos.z);
      const slopeTan = new THREE.Vector3(0, -normal.z, normal.y).normalize();

      if (!t.grounded) {
        t.vel.y -= PHYS.GRAVITY * dt;
        t.pos.addScaledVector(t.vel, dt);
        if (t.pos.y <= groundY) {
          t.pos.y = groundY;
          const bounceCoeff = Math.min(0.82, cfg.restitution * stage.bounceMod) * (t.toppled ? 0.35 : 0.85);
          if (Math.abs(t.vel.y) > 2.0) {
            t.vel.y = Math.abs(t.vel.y) * bounceCoeff;
            kernel.emit('phase:landing', { distance: t.distance, clean: !t.toppled });
          } else {
            t.vel.y = 0;
            t.grounded = true;
          }
        }
      } else {
        const gyroStab = Math.min(1.0, (cfg.inertia * t.spinSpeed) / 140);
        if (!t.toppled) {
          const tiltTorque = Math.sin(t.roll) * (1.8 - gyroStab * 1.5);
          t.roll += tiltTorque * dt;
          if (Math.abs(t.roll) > 0.95) t.toppled = true;
        } else {
          const targetRoll = t.roll >= 0 ? Math.PI / 2 : -Math.PI / 2;
          t.roll = THREE.MathUtils.lerp(t.roll, targetRoll, Math.min(1, dt * 8));
        }

        const slopeAccel = -PHYS.GRAVITY * slopeTan.y * (t.toppled ? 0.18 : 0.55);
        const rollResistance = t.toppled
          ? 2.8 + stage.friction * 18
          : (cfg.rollRes * stage.rollResMod * 16) + stage.friction * 5;

        t.vel.addScaledVector(slopeTan, slopeAccel * dt);
        t.vel.multiplyScalar(Math.max(0, 1 - rollResistance * dt));

        const speedNow = t.vel.length();
        const constBrake = (t.toppled ? 8.5 : 1.8 * stage.rollResMod) * dt;
        if (speedNow > constBrake) {
          t.vel.multiplyScalar((speedNow - constBrake) / speedNow);
        } else {
          t.vel.set(0, 0, 0);
        }

        t.pos.addScaledVector(t.vel, dt);
        t.pos.y = groundY;
        t.spinSpeed = t.toppled ? t.spinSpeed * (1 - 4 * dt) : Math.max(0, t.vel.z) / cfg.radius;
      }

      if ((t.grounded && t.vel.length() < 0.65) || t.pos.z > 1100) {
        t.vel.set(0, 0, 0);
        t.spinSpeed = 0;
        state.phase = 'RESULT';
        if (state.tire.distance > state.bestDistance) {
          state.bestDistance = state.tire.distance;
          state.bestTrail = [...state.currentTrail];
        }
        kernel.emit('run:finished', { distance: state.tire.distance });
      }
    }

    // 万が一の非有限値をガード
    if (!Number.isFinite(t.vel.x)) t.vel.x = 0;
    if (!Number.isFinite(t.vel.y)) t.vel.y = 0;
    if (!Number.isFinite(t.vel.z)) t.vel.z = 0;
    if (!Number.isFinite(t.spinSpeed)) t.spinSpeed = 0;

    t.spinAngle += t.spinSpeed * dt;
    t.rpm = Math.round((t.spinSpeed * 60) / (Math.PI * 2));
    t.speedKmh = Math.round(t.vel.length() * 3.6);
    t.distance = Math.max(0, +(t.pos.z - PHYS.TAKEOFF_Z).toFixed(1));
    this.syncMesh(state, kernel);
  },

  syncMesh(state, kernel) {
    const mesh = kernel.services.getTireMesh();
    if (!mesh) return;
    mesh.position.copy(state.tire.pos);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(state.tire.spinAngle, state.tire.yaw, state.tire.roll);
  },
};
