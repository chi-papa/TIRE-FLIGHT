import * as THREE from 'three';

export class GameKernel {
  constructor(container) {
    this.container = container;
    this.plugins = [];
    this.listeners = new Map();
    this.services = {};
    this.registries = {
      stages: [],
      tires: [],
      treads: [],
    };

    // Three.js Core
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1500);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Base Lighting
    this.hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x4b6584, 0.85);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    this.dirLight.position.set(80, 140, 60);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 500;
    const d = 160;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);

    // Shared State
    this.state = {
      phase: 'SETUP',
      stageId: 'stage1',
      tireId: 'standard',
      treadId: 'v_tread',
      gaugeValue: 0,
      gaugePower: 1.0,
      wind: { dir: 0.4, speed: 2.2 },
      tire: {
        pos: new THREE.Vector3(0, 46, 0),
        vel: new THREE.Vector3(),
        pitch: 0,
        roll: 0,
        yaw: 0,
        spinAngle: 0,
        spinSpeed: 0,
        rpm: 0,
        grounded: true,
        distance: 0,
        speedKmh: 0,
      },
      metrics: {
        stabilitySum: 0,
        stabilityCount: 0,
        formSum: 0,
        formCount: 0,
        landingScore: 0,
        cleanLanding: false,
      },
      bestDistance: 0,
      bestTrail: [],
      currentTrail: [],
      lastResult: null,
      leaderboard: [],
      input: { left: false, right: false, up: false, down: false },
    };

    this.accumulator = 0;
    this.fixedDt = 1 / 60;
    this.lastTime = 0;

    window.addEventListener('resize', () => this.onResize());
  }

  registerPlugin(plugin) {
    this.plugins.push(plugin);
  }

  on(event, callback) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(callback);
  }

  emit(event, payload) {
    const cbs = this.listeners.get(event);
    if (!cbs) return;
    for (const cb of cbs) cb(payload);
  }

  init() {
    for (const p of this.plugins) {
      if (p.init) p.init(this);
    }
    this.reset();
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  reset() {
    this.state.phase = 'SETUP';
    this.state.currentTrail = [];
    this.state.metrics = {
      stabilitySum: 0,
      stabilityCount: 0,
      formSum: 0,
      formCount: 0,
      landingScore: 0,
      cleanLanding: false,
    };
    for (const p of this.plugins) {
      if (p.onReset) p.onReset(this.state, this);
    }
    this.emit('game:reset', this.state);
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    this.accumulator += dt;
    while (this.accumulator >= this.fixedDt) {
      for (const p of this.plugins) {
        if (p.fixedUpdate) p.fixedUpdate(this.fixedDt, this.state, this);
      }
      this.accumulator -= this.fixedDt;
    }

    for (const p of this.plugins) {
      if (p.update) p.update(dt, this.state, this);
    }

    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
