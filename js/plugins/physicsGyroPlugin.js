import * as THREE from 'three';

const PHYS = {
  GRAVITY: 24.0,
  GYRO_STABILITY: 0.14,
  GYRO_PRECESSION: 0.65,
  LIFT_COEFF: 0.0085,
  MAGNUS_COEFF: 0.0042,
  WIND_FACTOR: 0.18,
  TAKEOFF_Z: 60,
};

export const physicsGyroPlugin = {
  name: 'physicsGyroPlugin',

  onReset(state, kernel) {
    const cfg = kernel.services.getCurrentTireConfig();
    const y0 = kernel.services.getTerrainHeight(0, 2) + cfg.radius;
    state.tire.pos.set(0, y0, 2);
    state.tire.vel.set(0, 0, 0);
    state.tire.pitch = 0;
    state.tire.roll = 0;
    state.tire.yaw = 0;
    state.tire.spinSpeed = 0;
    state.tire.rpm = 0;
    state.tire.grounded = true;
    state.tire.distance = 0;
    state.tire.speedKmh = 0;
    this.syncMesh(state, kernel);
  },

  fixedUpdate(dt, state, kernel) {
    const cfg = kernel.services.getCurrentTireConfig();
    const stage = kernel.services.getCurrentStage();
    const t = state.tire;

    if (state.phase === 'APPROACH') {
      // 斜面に沿って加速
      const normal = kernel.services.getTerrainNormal(t.pos.x, t.pos.z);
      const slopeTan = new THREE.Vector3(0, -normal.z, normal.y).normalize();
      const accel = PHYS.GRAVITY * Math.abs(slopeTan.y) * (0.95 + state.gaugePower * 0.48);
      t.vel.addScaledVector(slopeTan, accel * dt);
      t.vel.multiplyScalar(1 - stage.friction * (1.2 - cfg.grip * 0.2) * dt);

      t.pos.addScaledVector(t.vel, dt);
      const groundY = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;
      t.pos.y = groundY;

      const speed = t.vel.length();
      t.spinSpeed = speed / cfg.radius;
      t.pitch = Math.atan2(slopeTan.y, slopeTan.z);

      // カンテ（踏切）通過
      if (t.pos.z >= PHYS.TAKEOFF_Z) {
        state.phase = 'FLIGHT';
        t.grounded = false;
        // 踏切アップリフト（ゲージパワー連動）
        t.vel.y = Math.max(t.vel.y, 4.5) + state.gaugePower * 7.5;
        kernel.emit('phase:takeoff', { speed: t.vel.length() });
      }
    } else if (state.phase === 'FLIGHT') {
      // ジャイロ角運動量 L = I * omega
      const angularMomentum = cfg.inertia * t.spinSpeed;
      const gyroFactor = Math.min(1.0, angularMomentum / 320);

      // プレイヤー入力による姿勢制御（ジャイロが強いほど安定しつつ歳差運動が発生）
      const pitchInput = (state.input.up ? 1 : 0) - (state.input.down ? 1 : 0);
      const rollInput = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);

      t.pitch = THREE.MathUtils.clamp(t.pitch + pitchInput * 1.4 * dt, -0.7, 0.7);
      t.roll = THREE.MathUtils.clamp(t.roll + rollInput * (1.6 - gyroFactor * 0.5) * dt, -0.9, 0.9);
      // ジャイロ歳差運動：ロール傾きに応じてヨー方向へ滑らかに旋回
      t.yaw -= t.roll * gyroFactor * PHYS.GYRO_PRECESSION * dt;

      // 回転が落ちるとジャイロ安定が弱まり微振動
      if (gyroFactor < 0.45) {
        t.roll += (Math.random() - 0.5) * (0.5 - gyroFactor) * dt * 2.5;
      }

      // 空力（迎角による揚力・空気抵抗＋マグヌス効果）
      const speedSq = t.vel.lengthSq();
      const aoa = t.pitch;
      const lift = speedSq * PHYS.LIFT_COEFF * Math.cos(aoa) * (1 - Math.abs(t.roll) * 0.6);
      const magnus = t.spinSpeed * t.vel.z * PHYS.MAGNUS_COEFF * cfg.magnus;
      const drag = speedSq * cfg.drag * (1 + Math.abs(Math.sin(aoa)) * 0.8 + Math.abs(t.roll) * 0.5);

      // 風の影響
      const windX = Math.sin(state.wind.dir) * state.wind.speed * PHYS.WIND_FACTOR * (1.2 - gyroFactor * 0.5);
      const windZ = Math.cos(state.wind.dir) * state.wind.speed * PHYS.WIND_FACTOR;

      t.vel.x += (windX - Math.sin(t.yaw) * 4.5) * dt;
      t.vel.y += (-PHYS.GRAVITY + (lift + magnus) / cfg.totalMass) * dt;
      t.vel.z += (windZ - drag / cfg.totalMass) * dt;
      t.spinSpeed *= 1 - 0.04 * dt;

      t.pos.addScaledVector(t.vel, dt);
      state.currentTrail.push(t.pos.clone());

      // 芸術点メトリクス収集
      state.metrics.stabilitySum += Math.max(0, 1 - Math.abs(t.roll) * 1.2) * (0.5 + gyroFactor * 0.5);
      state.metrics.stabilityCount++;
      state.metrics.formSum += Math.max(0, 1 - Math.abs(t.pitch - 0.15) * 1.6);
      state.metrics.formCount++;

      // 着地判定
      const groundY = kernel.services.getTerrainHeight(t.pos.x, t.pos.z) + cfg.radius;
      if (t.pos.y <= groundY) {
        t.pos.y = groundY;
        state.phase = 'LANDING';
        t.grounded = true;

        // 垂直着地判定（ロール角が小さいほどクリーン着地＆ロールアウトが伸びる）
        const rollAbs = Math.abs(t.roll);
        state.metrics.landingScore = Math.max(0, 1 - rollAbs * 1.35);
        state.metrics.cleanLanding = rollAbs < 0.25;

        if (state.metrics.cleanLanding) {
          t.vel.y = Math.abs(t.vel.y) * cfg.restitution * 0.25;
          t.vel.z *= 0.96;
        } else {
          // 横に寝て着地 → スリップ急減速
          t.vel.multiplyScalar(0.35);
        }

        const landDist = Math.max(0, t.pos.z - PHYS.TAKEOFF_Z);
        kernel.emit('phase:landing', { distance: landDist, clean: state.metrics.cleanLanding });
        if (landDist >= stage.kPoint || state.metrics.cleanLanding) {
          kernel.emit('crowd:cheer', { intensity: landDist >= stage.kPoint ? 1.0 : 0.6 });
        }
      }
    } else if (state.phase === 'LANDING') {
      // 着地後の転がり（ロールアウト）
      const normal = kernel.services.getTerrainNormal(t.pos.x, t.pos.z);
      const slopeTan = new THREE.Vector3(0, -normal.z, normal.y).normalize();
      const rollPenalty = state.metrics.cleanLanding ? 1.0 : 4.2;

      t.vel.addScaledVector(slopeTan, PHYS.GRAVITY * Math.abs(slopeTan.y) * 0.35 * dt);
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
    mesh.rotation.set(state.tire.spinAngle, state.tire.yaw, state.tire.roll);
  },
};
