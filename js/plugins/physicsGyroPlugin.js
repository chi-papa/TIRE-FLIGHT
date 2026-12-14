import * as THREE from 'three';

const PHYS = {
  GRAVITY: 15.8,
  GYRO_PRECESSION: 0.55,
  LIFT_COEFF: 0.0145,
  MAGNUS_COEFF: 0.0068,
  WIND_BASE_FORCE: 8.5, // 風の基本力（質量で割るため軽いタイヤほど大きく流される）
  TAKEOFF_Z: 60,
  CENTER_LINE_HALF_WIDTH: 0.58,
};

export const physicsGyroPlugin = {
  name: 'physicsGyroPlugin',
  wobblePhase: 0,

  onReset(state, kernel) {
    const cfg = kernel.services.getCurrentTireConfig();
    const y0 = kernel.services.getTerrainHeight(0, 2) + cfg.radius;
    state.tire.pos.set(0, y0, 2);
    state.tire.vel.set(0, 0, 0);
    state.tire.pitch = 0;
    state.tire.roll = 0;
    state.tire.yaw = 0;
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

    // 質量に反比例する風の影響（軽いタイヤほど大きく流される）
    const massWindFactor = 18.0 / cfg.totalMass;

    if (state.phase === 'APPROACH') {
      const normal = kernel.services.getTerrainNormal(t.pos.x, t.pos.z);
      const slopeTan = new THREE.Vector3(0, -normal.z, normal.y).normalize();
      const accel = 24.0 * Math.abs(slopeTan.y) * (0.95 + state.gaugePower * 0.48);
      t.vel.addScaledVector(slopeTan, accel * dt);
      t.vel.multiplyScalar(1 - stage.friction * (1.2 - cfg.grip * 0.2) * dt);

      const speedRatio = Math.min(1.5, t.vel.length() / 28);
      this.wobblePhase += dt * (4.2 + speedRatio * 5.0);

      const crossWind = Math.sin(state.wind.dir) * state.wind.speed * 0.9 * cfg.windSens * massWindFactor;
      const roadBump = (Math.sin(this.wobblePhase) + Math.sin(this.wobblePhase * 2.3) * 0.5) * 3.8 * speedRatio;
      const overTorque = Math.max(0, state.gaugePower - 0.65) * 3.2;
      const torqueKick = Math.cos(this.wobblePhase * 3.1) * overTorque * 6.5 * cfg.torqueWobble * speedRatio;

      const steerInput = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
      const steerForce = steerInput * 13.5 * cfg.steerResp * (0.6 + cfg.grip * 0.4);

      t.vel.x += (crossWind + roadBump + torqueKick + steerForce) * dt;
      t.vel.x *= 1 - 2.6 * dt;

      t.pos.addScaledVector(t.vel, dt);
      t.pos.x = THREE.MathUtils.clamp(t.pos.x, -3.1, 3.1);
      t.pos.y = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;

      t.onCenterLine = Math.abs(t.pos.x) <= PHYS.CENTER_LINE_HALF_WIDTH;
      t.centerCharge = t.onCenterLine
        ? Math.min(1.0, t.centerCharge + dt * 0.52)
        : Math.max(0.0, t.centerCharge - dt * 0.45);

      t.roll = THREE.MathUtils.lerp(t.roll, THREE.MathUtils.clamp(-t.vel.x * 0.06, -0.45, 0.45), dt * 8);
      t.spinSpeed = (t.vel.length() / cfg.radius) * (1 + t.centerCharge * 0.35);
      t.pitch = Math.atan2(slopeTan.y, slopeTan.z);

      if (t.pos.z >= PHYS.TAKEOFF_Z) {
        state.phase = 'FLIGHT';
        t.grounded = false;
        t.gyroBuff = t.centerCharge;
        t.spinSpeed *= 1 + t.gyroBuff * 0.65;
        t.vel.z *= 1 + t.gyroBuff * 0.14;
        t.vel.y = Math.max(t.vel.y, 7.5) + state.gaugePower * 8.5 + t.gyroBuff * 4.5;
        t.vel.x *= 0.3;
        kernel.emit('phase:takeoff', { speed: t.vel.length(), gyroBuff: t.gyroBuff });
      }
    } else if (state.phase === 'FLIGHT') {
      t.airTime += dt;
      const gyroFactor = Math.min(1.0, (cfg.inertia * t.spinSpeed) / 300);

      const pitchInput = (state.input.up ? 1 : 0) - (state.input.down ? 1 : 0);
      const rollInput = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);

      t.pitch = THREE.MathUtils.clamp(t.pitch + pitchInput * 1.35 * dt, -0.65, 0.65);
      t.roll = THREE.MathUtils.clamp(t.roll + rollInput * (1.5 - gyroFactor * 0.45) * dt, -1.1, 1.1);
      t.yaw -= t.roll * gyroFactor * PHYS.GYRO_PRECESSION * dt;

      if (gyroFactor < 0.4) {
        t.roll += (Math.random() - 0.5) * (0.45 - gyroFactor) * dt * 2.2;
      }

      t.isGliding = t.pitch > 0.12 && t.pitch < 0.36 && Math.abs(t.roll) < 0.3;
      const glideBoost = t.isGliding ? 1.42 : 1.0;

      const speedSq = t.vel.lengthSq();
      const lift = speedSq * PHYS.LIFT_COEFF * cfg.liftBonus * (1 + t.gyroBuff * 0.35) * glideBoost * Math.cos(t.pitch) * (1 - Math.abs(t.roll) * 0.55);
      const magnus = t.spinSpeed * t.vel.z * PHYS.MAGNUS_COEFF * cfg.magnus * (1 + t.gyroBuff * 0.4);
      const drag = speedSq * cfg.drag * (t.isGliding ? 0.72 : 1.0) * (1 + Math.abs(Math.sin(t.pitch)) * 0.7 + Math.abs(t.roll) * 0.45);

      // 質量に反比例する強い風の影響
      const windAccelX = (Math.sin(state.wind.dir) * state.wind.speed * PHYS.WIND_BASE_FORCE * cfg.windSens) / cfg.totalMass;
      const windAccelZ = (Math.cos(state.wind.dir) * state.wind.speed * PHYS.WIND_BASE_FORCE * 0.7) / cfg.totalMass;

      t.vel.x += (windAccelX * (1.25 - gyroFactor * 0.45) - Math.sin(t.yaw) * 4.0) * dt;
      t.vel.y += (-PHYS.GRAVITY + (lift + magnus) / cfg.totalMass) * dt;
      t.vel.z += (windAccelZ - drag / cfg.totalMass) * dt;
      t.spinSpeed *= 1 - 0.028 * dt;

      t.pos.addScaledVector(t.vel, dt);
      state.currentTrail.push(t.pos.clone());

      state.metrics.stabilitySum += Math.max(0, 1 - Math.abs(t.roll) * 1.2) * (0.5 + gyroFactor * 0.5);
      state.metrics.stabilityCount++;
      state.metrics.formSum += t.isGliding ? 1.0 : Math.max(0, 1 - Math.abs(t.pitch - 0.22) * 1.5);
      state.metrics.formCount++;

      // 初回着地 → バウンド開始
      const groundY = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;
      if (t.pos.y <= groundY) {
        t.pos.y = groundY;
        state.phase = 'LANDING';

        const rollAbs = Math.abs(t.roll);
        state.metrics.landingScore = Math.max(0, 1 - rollAbs * 1.35);
        state.metrics.cleanLanding = rollAbs < 0.28;

        // 路面×タイヤの反発係数でリアルに跳ねる
        const bounceCoeff = Math.min(0.82, cfg.restitution * stage.bounceMod);
        const impactVy = Math.abs(t.vel.y);
        t.vel.y = impactVy > 2.2 ? impactVy * bounceCoeff : 0;
        t.grounded = t.vel.y === 0;

        // 大きく傾いて着地すると転倒（こける）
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
        // バウンド滞空中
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
        // 接地転がり（転がり抵抗＋転倒判定）
        const gyroStab = Math.min(1.0, (cfg.inertia * t.spinSpeed) / 140);
        if (!t.toppled) {
          // 回転が落ちて傾くと不安定になり転倒する
          const tiltTorque = Math.sin(t.roll) * (1.8 - gyroStab * 1.5);
          t.roll += tiltTorque * dt;
          if (Math.abs(t.roll) > 0.95) {
            t.toppled = true;
          }
        } else {
          // 転倒後は横にパタンと倒れる（±90度）
          const targetRoll = t.roll >= 0 ? Math.PI / 2 : -Math.PI / 2;
          t.roll = THREE.MathUtils.lerp(t.roll, targetRoll, Math.min(1, dt * 8));
        }

        // 転がり抵抗（路面×タイヤ）vs 転倒スリップ摩擦
        const rollResistance = t.toppled
          ? 2.8 + stage.friction * 18
          : (cfg.rollRes * stage.rollResMod * 16) + stage.friction * 5;

        t.vel.addScaledVector(slopeTan, PHYS.GRAVITY * Math.abs(slopeTan.y) * (t.toppled ? 0.15 : 0.45) * dt);
        t.vel.multiplyScalar(Math.max(0, 1 - rollResistance * dt));
        t.pos.addScaledVector(t.vel, dt);
        t.pos.y = groundY;
        t.spinSpeed = t.toppled ? t.spinSpeed * (1 - 4 * dt) : t.vel.length() / cfg.radius;
      }

      if ((t.grounded && t.vel.length() < 0.65) || t.pos.z > 540) {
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
