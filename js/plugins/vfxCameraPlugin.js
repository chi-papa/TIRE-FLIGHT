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
  ambientSnow: null,
  flashLight: null,
  orbitAngle: 0,

  init(kernel) {
    this.buildCrowd(kernel);
    this.buildTrailAndFlag(kernel);
    this.buildContactShadow(kernel);
    this.buildSnowSpray(kernel);
    this.buildConfetti(kernel);
    this.buildAmbientSnow(kernel);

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
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.contactShadow = new THREE.Mesh(geo, mat);
    kernel.scene.add(this.contactShadow);
  },

  buildSnowSpray(kernel) {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.sprayData.push({ life: 0, vx: 0, vy: 0, vz: 0 });
      positions[i * 3 + 1] = -999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.65,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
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

  buildAmbientSnow(kernel) {
    const count = 350;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = Math.random() * 80 - 20;
      pos[i * 3 + 2] = Math.random() * 480;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.55 });
    this.ambientSnow = new THREE.Points(geo, mat);
    kernel.scene.add(this.ambientSnow);
  },

  buildCrowd(kernel) {
    // 900人の大観衆を3段スタンドにぎっしり配置
    const count = 900;
    const geo = new THREE.BoxGeometry(0.68, 1.55, 0.58);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    this.crowdMesh = new THREE.InstancedMesh(geo, mat, count);

    const palette = [0xe60033, 0x00a8ff, 0xfbbf24, 0x10b981, 0xffffff, 0x6366f1, 0xf43f5e];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const step = i % 3; // 0, 1, 2段目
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
    if (state.bestDistance > 0) {
      const z = 60 + state.bestDistance;
      this.bestFlag.position.set(14, kernel.services.getTerrainHeight(14, z), z);
      this.bestFlag.visible = true;
    }
  },

  update(dt, state, kernel) {
    const tp = state.tire.pos;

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

    if (this.sprayPoints) {
      const posAttr = this.sprayPoints.geometry.attributes.position;
      const emitting = (state.phase === 'APPROACH' || state.phase === 'LANDING') && state.tire.speedKmh > 12;
      let spawned = 0;
      for (let i = 0; i < this.sprayData.length; i++) {
        const p = this.sprayData[i];
        if (p.life <= 0) {
          if (emitting && spawned < 3) {
            p.life = 0.45 + Math.random() * 0.35;
            posAttr.setXYZ(i, tp.x + (Math.random() - 0.5) * 0.5, tp.y - 0.5, tp.z - 0.3);
            p.vx = (Math.random() - 0.5) * 2.2;
            p.vy = 1.8 + Math.random() * 2.6;
            p.vz = -state.tire.vel.z * 0.25 + (Math.random() - 0.5);
            spawned++;
          } else {
            posAttr.setY(i, -999);
          }
        } else {
          p.life -= dt;
          p.vy -= 6.5 * dt;
          posAttr.setXYZ(
            i,
            posAttr.getX(i) + p.vx * dt,
            posAttr.getY(i) + p.vy * dt,
            posAttr.getZ(i) + p.vz * dt
          );
        }
      }
      posAttr.needsUpdate = true;
    }

    // 観客の大ウェーブ＆カメラフラッシュ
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

    if (this.confettiMesh) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.confettiData.length; i++) {
        const p = this.confettiData[i];
        if (p.life > 0) {
          p.life -= dt;
          p.vy -= 4.0 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.rx += 5 * dt;
          p.ry += 4 * dt;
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

    if (this.ambientSnow) {
      const posAttr = this.ambientSnow.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - 3.5 * dt;
        if (y < -45) y = 75;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    if (state.currentTrail.length > 1) {
      this.trailLine.geometry.setFromPoints(state.currentTrail);
      this.trailLine.material.color.setHex(state.tire.gyroBuff >= 0.75 ? 0xffd700 : 0x00e5ff);
    }

    const cam = kernel.camera;
    const targetPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();

    if (state.phase === 'SETUP' || state.phase === 'GAUGE') {
      targetPos.set(tp.x + 2.8, tp.y + 1.8, tp.z - 4.8);
      lookTarget.set(tp.x, tp.y - 3.2, tp.z + 18);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 60, dt * 4);
    } else if (state.phase === 'APPROACH') {
      targetPos.set(tp.x + 2.2, tp.y + 2.1, tp.z - 5.8);
      lookTarget.set(tp.x, tp.y - 2.6, tp.z + 16);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 68, dt * 3);
    } else if (state.phase === 'FLIGHT') {
      const sweep = Math.sin(Math.min(1.4, (state.tire.airTime || 0) * 0.45)) * 5.5;
      targetPos.set(tp.x + 8.5 + sweep, tp.y + 1.8, tp.z - 10.5);
      lookTarget.set(tp.x, tp.y - 1.2, tp.z + 12);
      cam.fov = THREE.MathUtils.lerp(cam.fov, 75, dt * 2.5);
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
