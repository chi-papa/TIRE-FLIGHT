import * as THREE from 'three';

const PHYS = {
  GRAVITY: 15.5,              // 重力をマイルドにして滞空時間を大幅延長
  GYRO_PRECESSION: 0.55,
  LIFT_COEFF: 0.0145,         // 揚力を強化（滑空感アップ）
  MAGNUS_COEFF: 0.0068,       // 回転による浮き上がりを強化
  WIND_FACTOR: 0.16,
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
    state.tire.distance = 0;
    state.tire.speedKmh = 0;
    state.tire.onCenterLine = true;
    state.tire.centerCharge = 0;
    state.tire.gyroBuff = 0;
    state.tire.airTime = 0;
    state.tire.isGliding = false;
    state.tire.trickSpin = 0;
    state.tire.trickBonus = 0;
    this.wobblePhase = Math.random() * Math.PI * 2;
    this.syncMesh(state, kernel);
  },

  fixedUpdate(dt, state, kernel) {
    const cfg = kernel.services.getCurrentTireConfig();
    const stage = kernel.services.getCurrentStage();
    const t = state.tire;

    if (state.phase === 'APPROACH') {
      const normal = kernel.services.getTerrainNormal(t.pos.x, t.pos.z);
      const slopeTan = new THREE.Vector3(0, -normal.z, normal.y).normalize();
      const accel = 24.0 * Math.abs(slopeTan.y) * (0.95 + state.gaugePower * 0.48);
      t.vel.addScaledVector(slopeTan, accel * dt);
      t.vel.multiplyScalar(1 - stage.friction * (1.2 - cfg.grip * 0.2) * dt);

      const speedRatio = Math.min(1.5, t.vel.length() / 28);
      this.wobblePhase += dt * (4.2 + speedRatio * 5.0);

      const crossWind = Math.sin(state.wind.dir) * state.wind.speed * 0.85 * cfg.windSens;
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
      if (t.onCenterLine) {
        t.centerCharge = Math.min(1.0, t.centerCharge + dt * 0.52);
      } else {
        t.centerCharge = Math.max(0.0, t.centerCharge - dt * 0.45);
      }

      t.roll = THREE.MathUtils.lerp(t.roll, THREE.MathUtils.clamp(-t.vel.x * 0.06, -0.45, 0.45), dt * 8);
      const speed = t.vel.length();
      t.spinSpeed = (speed / cfg.radius) * (1 + t.centerCharge * 0.35);
      t.pitch = Math.atan2(slopeTan.y, slopeTan.z);

      if (t.pos.z >= PHYS.TAKEOFF_Z) {
        state.phase = 'FLIGHT';
        t.grounded = false;
        t.gyroBuff = t.centerCharge;

        // 滞空時間を楽しめるように上方向への打ち出しを強化
        t.spinSpeed *= 1 + t.gyroBuff * 0.65;
        t.vel.z *= 1 + t.gyroBuff * 0.14;
        t.vel.y = Math.max(t.vel.y, 7.5) + state.gaugePower * 8.5 + t.gyroBuff * 4.5;
        t.vel.x *= 0.3;

        kernel.emit('phase:takeoff', { speed: t.vel.length(), gyroBuff: t.gyroBuff });
        if (t.gyroBuff >= 0.85) {
          kernel.emit('crowd:cheer', { intensity: 0.7 });
        }
      }
    } else if (state.phase === 'FLIGHT') {
      t.airTime += dt;
      const angularMomentum = cfg.inertia * t.spinSpeed;
      const gyroFactor = Math.min(1.0, angularMomentum / 300);

      const pitchInput = (state.input.up ? 1 : 0) - (state.input.down ? 1 : 0);
      const rollInput = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);

      t.pitch = THREE.MathUtils.clamp(t.pitch + pitchInput * 1.35 * dt, -0.65, 0.65);
      t.roll = THREE.MathUtils.clamp(t.roll + rollInput * (1.5 - gyroFactor * 0.45) * dt, -0.85, 0.85);
      t.yaw -= t.roll * gyroFactor * PHYS.GYRO_PRECESSION * dt;

      // 空中トリック（Space長押しでジャイロ・スピン）
      if (state.input.trick) {
        t.trickSpin += dt * 7.5;
        t.trickBonus = Math.min(1.0, t.trickBonus + dt * 0.45);
      } else {
        // 離すと自動で正面へ綺麗に戻る
        const rem = t.trickSpin % (Math.PI * 2);
        t.trickSpin -= rem * Math.min(1, dt * 8);
      }

      if (gyroFactor < 0.4) {
        t.roll += (Math.random() - 0.5) * (0.45 - gyroFactor) * dt * 2.0;
      }

      // 滑空スイートアングル判定（ピッチ +0.12 ~ +0.36 rad 付近でベスト滑空）
      t.isGliding = t.pitch > 0.12 && t.pitch < 0.36 && Math.abs(t.roll) < 0.3;
      const glideBoost = t.isGliding ? 1.42 : 1.0;

      const speedSq = t.vel.lengthSq();
      const aoa = t.pitch;
      const buffLift = 1 + t.gyroBuff * 0.35;
      const lift = speedSq * PHYS.LIFT_COEFF * cfg.liftBonus * buffLift * glideBoost * Math.cos(aoa) * (1 - Math.abs(t.roll) * 0.55);
      const magnus = t.spinSpeed * t.vel.z * PHYS.MAGNUS_COEFF * cfg.magnus * (1 + t.gyroBuff * 0.4);
      const drag = speedSq * cfg.drag * (t.isGliding ? 0.72 : 1.0) * (1 + Math.abs(Math.sin(aoa)) * 0.7 + Math.abs(t.roll) * 0.45);

      const windX = Math.sin(state.wind.dir) * state.wind.speed * PHYS.WIND_FACTOR * cfg.windSens * (1.2 - gyroFactor * 0.55);
      const windZ = Math.cos(state.wind.dir) * state.wind.speed * PHYS.WIND_FACTOR;

      t.vel.x += (windX - Math.sin(t.yaw) * 4.0) * dt;
      t.vel.y += (-PHYS.GRAVITY + (lift + magnus) / cfg.totalMass) * dt;
      t.vel.z += (windZ - drag / cfg.totalMass) * dt;
      t.spinSpeed *= 1 - 0.028 * dt;

      t.pos.addScaledVector(t.vel, dt);
      state.currentTrail.push(t.pos.clone());

      // 芸術点メトリクス（滑空維持＆トリックボーナスを加味）
      state.metrics.stabilitySum += Math.max(0, 1 - Math.abs(t.roll) * 1.2) * (0.5 + gyroFactor * 0.5);
      state.metrics.stabilityCount++;
      const formTick = (t.isGliding ? 1.0 : Math.max(0, 1 - Math.abs(t.pitch - 0.22) * 1.5)) + t.trickBonus * 0.25;
      state.metrics.formSum += Math.min(1.0, formTick);
      state.metrics.formCount++;

      const groundY = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;
      if (t.pos.y <= groundY) {
        t.pos.y = groundY;
        state.phase = 'LANDING';
        t.grounded = true;

        // トリック中に着地すると失敗扱い
        const trickPenalty = state.input.trick ? 0.65 : 0;
        const rollAbs = Math.abs(t.roll) + trickPenalty;
        state.metrics.landingScore = Math.max(0, 1 - rollAbs * 1.35);
        state.metrics.cleanLanding = rollAbs < 0.26;
        t.trickSpin = 0;

        if (state.metrics.cleanLanding) {
          t.vel.y = Math.abs(t.vel.y) * cfg.restitution * 0.22;
          t.vel.z *= 0.96;
        } else {
          t.vel.multiplyScalar(0.35);
        }

        const landDist = Math.max(0, t.pos.z - PHYS.TAKEOFF_Z);
        kernel.emit('phase:landing', { distance: landDist, clean: state.metrics.cleanLanding });
        if (landDist >= stage.kPoint || state.metrics.cleanLanding) {
          kernel.emit('crowd:cheer', { intensity: landDist >= stage.kPoint ? 1.0 : 0.6 });
        }
      }
    } else if (state.phase === 'LANDING') {
      const normal = kernel.services.getTerrainNormal(t.pos.x, t.pos.z);
      const slopeTan = new THREE.Vector3(0, -normal.z, normal.y).normalize();
      const rollPenalty = state.metrics.cleanLanding ? 1.0 : 4.2;

      t.vel.addScaledVector(slopeTan, 24.0 * Math.abs(slopeTan.y) * 0.35 * dt);
      t.vel.multiplyScalar(1 - (0.42 * rollPenalty + stage.friction * 4) * dt);
      t.roll *= 1 - 3.0 * dt;
      t.pos.addScaledVector(t.vel, dt);
      t.pos.y = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;
      t.spinSpeed = t.vel.length() / cfg.radius;

      if (t.vel.length() < 0.65 || t.pos.z > 275) {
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
    mesh.rotation.set(state.tire.spinAngle, state.tire.yaw + state.tire.trickSpin, state.tire.roll);
  },
};
