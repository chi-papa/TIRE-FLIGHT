import * as THREE from 'three';

function getBaseHeight(z) {
  if (z <= 60) {
    const t = Math.max(0, z) / 60;
    return 45 * Math.pow(1 - t, 1.45) + 12 + Math.sin(t * Math.PI) * 1.2;
  } else {
    const dz = z - 60;
    const slopeLen = 320;
    if (dz < slopeLen) {
      const t = dz / slopeLen;
      return 8 - 0.46 * slopeLen * (t - 0.5 * t * t);
    }
    return 8 - 0.23 * slopeLen;
  }
}

// 着地斜面以降の自然な凹凸＋コース外側の渓谷起伏
function getTerrainRelief(x, z, takeoffX, bumpAmp) {
  let yOff = 0;

  // 1. 着地斜面・ランディングバーン（z > 64）の心地よい凹凸
  if (z > 64 && bumpAmp > 0) {
    const fadeIn = Math.min(1, (z - 64) / 22);
    const dx = x - takeoffX;
    // スタンド付近（|dx| = 17..35）は観客の足元が浮かないよう抑えつつ、滑走面はしっかり凹凸を出す
    const standMask = Math.abs(dx) > 16.5 && Math.abs(dx) < 35.5 && z < 350 ? 0.15 : 1.0;
    const w1 = Math.sin(z * 0.082 + dx * 0.085) * 0.52;
    const w2 = Math.cos(z * 0.165 - dx * 0.13) * 0.28;
    const w3 = Math.sin(z * 0.032 + dx * 0.045) * 0.42;
    yOff += (w1 + w2 + w3) * bumpAmp * fadeIn * standMask;
  }

  // 2. コース外側（スタンドよりさらに外）の雄大な渓谷斜面・丘陵
  const refX = z <= 60 ? (Math.max(0, z) / 60) * takeoffX : takeoffX;
  const sideDist = Math.abs(x - refX);
  const valleyStart = z <= 65 ? 16 : 36;
  if (sideDist > valleyStart) {
    const s = sideDist - valleyStart;
    const ridge = Math.sin(z * 0.024 + x * 0.035) * 3.8 + Math.cos(z * 0.055 - x * 0.05) * 1.9;
    yOff += Math.pow(s, 1.32) * 0.095 + ridge * Math.min(1, s / 18);
  }

  return yOff;
}

// 1. 高精細スカイドーム（絵画的グラデーション・太陽フレア・星空）
function createSkyTexture(theme) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (theme === 'night') {
    grad.addColorStop(0.0, '#01030d');
    grad.addColorStop(0.3, '#06132d');
    grad.addColorStop(0.62, '#11254a');
    grad.addColorStop(0.82, '#1f3b64');
    grad.addColorStop(1.0, '#091122');
  } else if (theme === 'sunset') {
    grad.addColorStop(0.0, '#120e30');
    grad.addColorStop(0.22, '#53194e');
    grad.addColorStop(0.44, '#be3633');
    grad.addColorStop(0.62, '#fb923c');
    grad.addColorStop(0.76, '#fef08a');
    grad.addColorStop(1.0, '#7c2d12');
  } else if (theme === 'rain') {
    grad.addColorStop(0.0, '#131d2c');
    grad.addColorStop(0.36, '#2d3f54');
    grad.addColorStop(0.66, '#5c728a');
    grad.addColorStop(0.84, '#94a8bd');
    grad.addColorStop(1.0, '#475569');
  } else {
    grad.addColorStop(0.0, '#041233');
    grad.addColorStop(0.22, '#0a3a8c');
    grad.addColorStop(0.46, '#287ce0');
    grad.addColorStop(0.67, '#8ad0ff');
    grad.addColorStop(0.8, '#e6f5ff');
    grad.addColorStop(1.0, '#cce4fa');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // 地平線の大気ブルーム
  const haze = ctx.createLinearGradient(0, 290, 0, 425);
  if (theme === 'sunset') {
    haze.addColorStop(0, 'rgba(255,215,140,0)');
    haze.addColorStop(0.5, 'rgba(255,195,120,0.52)');
    haze.addColorStop(1, 'rgba(255,145,80,0)');
  } else if (theme === 'night') {
    haze.addColorStop(0, 'rgba(56,189,248,0)');
    haze.addColorStop(0.5, 'rgba(30,74,135,0.38)');
    haze.addColorStop(1, 'rgba(15,23,42,0)');
  } else if (theme === 'rain') {
    haze.addColorStop(0, 'rgba(148,163,184,0)');
    haze.addColorStop(0.5, 'rgba(203,213,225,0.42)');
    haze.addColorStop(1, 'rgba(100,116,139,0)');
  } else {
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.5, 'rgba(235,248,255,0.62)');
    haze.addColorStop(1, 'rgba(200,228,255,0)');
  }
  ctx.fillStyle = haze;
  ctx.fillRect(0, 290, 1024, 135);

  // 繊細な高層巻雲
  ctx.strokeStyle = theme === 'sunset' ? 'rgba(255,225,180,0.22)' : theme === 'night' ? 'rgba(148,163,184,0.09)' : 'rgba(255,255,255,0.2)';
  for (let i = 0; i < 34; i++) {
    ctx.lineWidth = 2 + Math.random() * 5;
    ctx.beginPath();
    const sx = Math.random() * 1024;
    const sy = 75 + Math.random() * 185;
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 80, sy - 10 + Math.random() * 20, sx + 180 + Math.random() * 90, sy + Math.random() * 12);
    ctx.stroke();
  }

  if (theme === 'night') {
    for (let i = 0; i < 480; i++) {
      const sz = Math.random() < 0.16 ? 2.2 : 1.2;
      const a = 0.35 + Math.random() * 0.65;
      ctx.fillStyle = Math.random() < 0.22 ? `rgba(180,228,255,${a})` : `rgba(255,255,255,${a})`;
      ctx.fillRect(Math.random() * 1024, Math.random() * 270, sz, sz);
    }
    const mx = 680, my = 132;
    const moonGlow = ctx.createRadialGradient(mx, my, 4, mx, my, 105);
    moonGlow.addColorStop(0, 'rgba(245,250,255,1)');
    moonGlow.addColorStop(0.18, 'rgba(186,230,253,0.65)');
    moonGlow.addColorStop(0.5, 'rgba(96,165,250,0.18)');
    moonGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, 1024, 512);
  } else if (theme !== 'rain') {
    const sunX = 700, sunY = theme === 'sunset' ? 250 : 145;
    const sun = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 225);
    sun.addColorStop(0.0, 'rgba(255,255,248,1)');
    sun.addColorStop(0.14, theme === 'sunset' ? 'rgba(255,200,95,0.92)' : 'rgba(255,248,224,0.88)');
    sun.addColorStop(0.38, theme === 'sunset' ? 'rgba(249,115,22,0.4)' : 'rgba(180,228,255,0.34)');
    sun.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 1024, 512);

    const flare = ctx.createLinearGradient(sunX - 260, sunY, sunX + 260, sunY);
    flare.addColorStop(0, 'rgba(255,255,255,0)');
    flare.addColorStop(0.5, theme === 'sunset' ? 'rgba(255,220,160,0.48)' : 'rgba(225,248,255,0.42)');
    flare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = flare;
    ctx.fillRect(sunX - 260, sunY - 4, 520, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 2. ボリューム雲レイヤー
function createCloudLayer(theme, radius, opacityScale = 1.0) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tintTop = theme === 'sunset' ? '255, 220, 175' : theme === 'night' ? '148, 163, 184' : theme === 'rain' ? '156, 172, 190' : '255, 255, 255';
  const tintShadow = theme === 'sunset' ? '154, 52, 18' : theme === 'rain' ? '51, 65, 85' : '175, 205, 238';
  const alpha = (theme === 'rain' ? 0.62 : theme === 'night' ? 0.16 : 0.48) * opacityScale;

  for (let i = 0; i < 64; i++) {
    const x = Math.random() * 1024;
    const y = 72 + Math.random() * 195;
    const rx = 55 + Math.random() * 115;
    const ry = 12 + Math.random() * 26;

    const gs = ctx.createRadialGradient(x, y + ry * 0.35, 2, x, y + ry * 0.35, rx * 0.9);
    gs.addColorStop(0, `rgba(${tintShadow}, ${alpha * 0.45})`);
    gs.addColorStop(1, `rgba(${tintShadow}, 0)`);
    ctx.fillStyle = gs;
    ctx.beginPath();
    ctx.ellipse(x, y + ry * 0.35, rx * 0.9, ry * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, `rgba(${tintTop}, ${alpha})`);
    g.addColorStop(0.55, `rgba(${tintTop}, ${alpha * 0.35})`);
    g.addColorStop(1, `rgba(${tintTop}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 20),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false })
  );
}

// 3. 太陽から斜めに降り注ぐゴッドレイ（天使の梯子）
function createGodRays(theme, takeoffX) {
  const g = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const rgb = theme === 'sunset' ? '255, 205, 130' : theme === 'night' ? '125, 211, 252' : '235, 248, 255';
  const gradV = ctx.createLinearGradient(0, 0, 0, 512);
  gradV.addColorStop(0.0, `rgba(${rgb}, 0)`);
  gradV.addColorStop(0.25, `rgba(${rgb}, 0.24)`);
  gradV.addColorStop(0.75, `rgba(${rgb}, 0.1)`);
  gradV.addColorStop(1.0, `rgba(${rgb}, 0)`);
  ctx.fillStyle = gradV;
  ctx.fillRect(0, 0, 128, 512);

  // 左右エッジを柔らかくフェード
  ctx.globalCompositeOperation = 'destination-in';
  const gradH = ctx.createLinearGradient(0, 0, 128, 0);
  gradH.addColorStop(0.0, 'rgba(0,0,0,0)');
  gradH.addColorStop(0.5, 'rgba(0,0,0,1)');
  gradH.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradH;
  ctx.fillRect(0, 0, 128, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: theme === 'sunset' ? 0.65 : theme === 'night' ? 0.35 : 0.52,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });

  const configs = [
    { x: -110, y: 150, z: 360, w: 68, h: 460, rz: -0.32 },
    { x: -30, y: 165, z: 420, w: 85, h: 520, rz: -0.28 },
    { x: 60, y: 155, z: 390, w: 72, h: 480, rz: -0.30 },
    { x: 150, y: 145, z: 440, w: 92, h: 510, rz: -0.34 },
  ];
  configs.forEach((c) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.h), mat);
    plane.position.set(takeoffX + c.x, c.y, c.z);
    plane.rotation.z = c.rz;
    g.add(plane);
  });
  return g;
}

// 4. 山麓にきらめくアルプス氷河湖（遠景の美しい水面反射）
function createAlpineLake(theme) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (theme === 'sunset') {
    grad.addColorStop(0, '#581c4f');
    grad.addColorStop(0.5, '#c2410c');
    grad.addColorStop(1, '#fb923c');
  } else if (theme === 'night') {
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.5, '#0c274d');
    grad.addColorStop(1, '#0f3b5c');
  } else if (theme === 'rain') {
    grad.addColorStop(0, '#334155');
    grad.addColorStop(1, '#64748b');
  } else {
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#38bdf8');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 水面のきらめくさざ波ハイライト
  const shimmer = theme === 'sunset' ? 'rgba(254, 240, 138, 0.35)' : theme === 'night' ? 'rgba(125, 211, 252, 0.25)' : 'rgba(255, 255, 255, 0.3)';
  ctx.fillStyle = shimmer;
  for (let i = 0; i < 650; i++) {
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 22, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(720, 48),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.12,
      metalness: 0.45,
      transparent: true,
      opacity: 0.88,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -86, 690);
  return { mesh, tex };
}

// 5. 谷底に広がる雲海レイヤー
function createCloudSea(theme) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const col = theme === 'sunset' ? '255, 205, 160' : theme === 'night' ? '71, 95, 138' : theme === 'rain' ? '148, 163, 184' : '240, 248, 255';

  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 35 + Math.random() * 75;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(${col}, 0.34)`);
    g.addColorStop(0.6, `rgba(${col}, 0.12)`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: theme === 'night' ? 0.38 : 0.56,
      depthWrite: false,
      fog: true,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -79, 320);
  return { mesh, tex };
}

// 6. 空気中を舞うダイヤモンドダスト（光の粒）
function createDiamondDust(theme) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);

  const count = 260;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 160;
    pos[i * 3 + 1] = -30 + Math.random() * 110;
    pos[i * 3 + 2] = Math.random() * 440;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

  const color = theme === 'sunset' ? 0xfde68a : theme === 'night' ? 0x7dd3fc : 0xffffff;
  const mat = new THREE.PointsMaterial({
    color,
    map: tex,
    size: 1.35,
    transparent: true,
    opacity: theme === 'rain' ? 0.15 : 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

// 7. ナイター用・立体オーロラカーテン
function createAuroraCurtain() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  for (let x = 0; x < 512; x += 3) {
    const band = Math.sin(x * 0.045) * 0.5 + 0.5;
    const g = ctx.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0.0, 'rgba(16, 185, 129, 0)');
    g.addColorStop(0.25, `rgba(16, 185, 129, ${0.44 * band + 0.12})`);
    g.addColorStop(0.55, `rgba(0, 229, 255, ${0.34 * band})`);
    g.addColorStop(0.85, `rgba(129, 140, 248, ${0.2 * band})`);
    g.addColorStop(1.0, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.CylinderGeometry(620, 680, 250, 64, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 220, 320);
  mesh.rotation.y = Math.PI;
  return { mesh, tex };
}

// 8. 圧雪ストライプ＆質感を加えた高精細路面テクスチャ
function createSurfaceTexture(surface, isRain) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (surface === 'grass') {
    ctx.fillStyle = isRain ? '#204d39' : '#317254';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 16, 256);
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#489b74' : '#183d2c';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
    }
  } else if (surface === 'rock') {
    ctx.fillStyle = '#6b5b52';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2800; i++) {
      const v = 72 + Math.floor(Math.random() * 68);
      ctx.fillStyle = `rgb(${v + 20},${v + 8},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
    }
  } else if (surface === 'ice') {
    ctx.fillStyle = '#c2e9ff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    for (let x = 0; x < 256; x += 24) ctx.fillRect(x, 0, 6, 256);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 14);
    }
  } else {
    ctx.fillStyle = '#f3f8ff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(182, 212, 245, 0.28)';
    for (let x = 0; x < 256; x += 16) ctx.fillRect(x, 0, 6, 256);
    for (let i = 0; i < 2800; i++) {
      const v = 234 + Math.floor(Math.random() * 21);
      ctx.fillStyle = `rgb(${v},${v + 2},${Math.min(255, v + 5)})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 180);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 9. 2層アルプス大連峰（絵画的な光影＋大気遠近法）
function createAlpineMountainLayer(theme, options) {
  const { radiusInner, radiusSpan, baseHeight, peakScale, segs, rings, seed, centerZ, isFar } = options;
  const geo = new THREE.PlaneGeometry(1, 1, segs, rings);
  const pos = geo.attributes.position;
  const colors = [];

  const cBase = new THREE.Color(
    theme === 'sunset' ? 0x3b1506 : theme === 'night' ? 0x09142b : theme === 'rain' ? 0x1e2d24 : 0x1e3f3b
  );
  const cRock = new THREE.Color(
    theme === 'sunset' ? 0x853118 : theme === 'night' ? 0x1e2e4a : theme === 'rain' ? 0x384b5c : 0x4b5e73
  );
  const cMid = new THREE.Color(
    theme === 'sunset' ? 0xd95f26 : theme === 'night' ? 0x475e7d : theme === 'rain' ? 0x6b8096 : 0x99b3cc
  );
  const cSnow = new THREE.Color(
    theme === 'sunset' ? 0xffe4c4 : theme === 'night' ? 0xa3bdd9 : theme === 'rain' ? 0xe0f0ff : 0xf8fbff
  );
  const cShade = new THREE.Color(theme === 'sunset' ? 0x3f1224 : theme === 'night' ? 0x071024 : 0x1b3c6e);
  const cAtmo = new THREE.Color(theme === 'sunset' ? 0xfb923c : theme === 'night' ? 0x11254a : theme === 'rain' ? 0x7a8fa6 : 0xbce0ff);

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5;
    const angle = u * Math.PI * 2;
    const radius = radiusInner + v * radiusSpan;

    const n1 = Math.abs(Math.sin(angle * 4 + seed)) * 0.55;
    const n2 = Math.abs(Math.cos(angle * 9 + seed * 1.7)) * 0.34;
    const n3 = Math.sin(angle * 19 + seed * 2.3) * 0.14;
    const n4 = Math.cos(angle * 37 + v * 5) * 0.06;

    let ridgeShape = Math.pow(Math.max(0, n1 + n2 + n3 + n4), theme === 'sunset' ? 1.12 : 1.48);
    if (theme === 'sunset') ridgeShape = Math.min(0.88, ridgeShape * 1.18);

    const peakEnvelope = Math.sin(v * Math.PI);
    const h = baseHeight + peakScale * (0.28 + ridgeShape) * peakEnvelope;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius + centerZ;
    pos.setXYZ(i, x, h, z);

    const col = new THREE.Color();
    const relH = (h - baseHeight) / peakScale;
    // 谷筋に雪渓を残す表現
    const gullySnow = n3 < -0.05 && relH > 0.3 ? 0.35 : 0;

    if (relH > 0.65) col.copy(cSnow);
    else if (relH > 0.42) col.copy(cMid).lerp(cSnow, (relH - 0.42) / 0.23);
    else if (relH > 0.18) col.copy(cRock).lerp(cMid, (relH - 0.18) / 0.24);
    else col.copy(cBase).lerp(cRock, Math.max(0, relH / 0.18));

    if (gullySnow > 0) col.lerp(cSnow, gullySnow);

    const sunDot = Math.cos(angle - 0.9);
    if (sunDot < 0) col.lerp(cShade, Math.min(0.42, -sunDot * 0.38));
    if (isFar) col.lerp(cAtmo, 0.32);

    colors.push(col.r, col.g, col.b);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
}

// 10. スタート背後の象徴的スキージャンプタワー（近代アーチ建築）
function buildStartTowerArch(stage) {
  const g = new THREE.Group();
  const baseY = getBaseHeight(0);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 });
  const accentMat = new THREE.MeshBasicMaterial({ color: 0xe60033 });

  // 優美なアーチゲート
  const archGeo = new THREE.TorusGeometry(6.8, 0.42, 10, 32, Math.PI);
  const arch = new THREE.Mesh(archGeo, steelMat);
  arch.position.set(0, baseY + 1.5, -3.5);
  g.add(arch);

  const glowArch = new THREE.Mesh(new THREE.TorusGeometry(6.3, 0.12, 8, 32, Math.PI), accentMat);
  glowArch.position.set(0, baseY + 1.5, -3.2);
  g.add(glowArch);

  // 両脇の支柱脚
  [-6.8, 6.8].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 14, 1.2), darkMat);
    leg.position.set(x, baseY - 5, -3.5);
    g.add(leg);
  });
  return g;
}

function createWindowTexture(lit) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 10; y < 118; y += 26) {
    for (let x = 10; x < 118; x += 26) {
      const on = lit ? Math.random() > 0.15 : Math.random() > 0.55;
      ctx.fillStyle = on ? (lit ? '#fde68a' : '#bae6fd') : '#1e293b';
      ctx.fillRect(x, y, 18, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildJudgeTower(takeoffX, stage, isLit) {
  const g = new THREE.Group();
  const baseZ = 82;
  const baseY = getBaseHeight(baseZ);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.3 });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xe60033 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: isLit ? 0xfef08a : 0x38bdf8,
    emissive: isLit ? 0xf59e0b : 0x0284c7,
    emissiveIntensity: isLit ? 0.85 : 0.25,
    roughness: 0.15,
    metalness: 0.7,
  });

  const core = new THREE.Mesh(new THREE.BoxGeometry(5.5, 28, 5.5), concreteMat);
  core.position.y = 14;
  core.castShadow = true;
  g.add(core);

  [14, 19, 24].forEach((h, idx) => {
    const w = 9.5 + idx * 1.4;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w, 3.6, 8.2), darkMat);
    cabin.position.set(1.5, h, 0);
    g.add(cabin);

    const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 2.2, 7.6), glassMat);
    win.position.set(1.5, h + 0.1, 0);
    g.add(win);

    const accent = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.32, 8.4), redMat);
    accent.position.set(1.5, h - 1.5, 0);
    g.add(accent);
  });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.8, 9.2), darkMat);
  roof.position.set(1.5, 26.2, 0);
  g.add(roof);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 9, 6), darkMat);
  antenna.position.set(1.5, 31, 0);
  g.add(antenna);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), redMat);
  beacon.position.set(1.5, 35.6, 0);
  g.add(beacon);

  g.position.set(takeoffX - 24, baseY - 2, baseZ);
  return g;
}

function buildBroadcastBlimp() {
  const blimp = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#e60033';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 106, 512, 22);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 42px sans-serif';
  ctx.fillText('TIRE CUP LIVE', 95, 78);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const bodyGeo = new THREE.SphereGeometry(1, 24, 16);
  bodyGeo.scale(14, 5.2, 5.2);
  blimp.add(new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.1 })));

  const finMat = new THREE.MeshStandardMaterial({ color: 0xe60033, roughness: 0.4 });
  const finH = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.25, 9.5), finMat);
  finH.position.set(-11, 0, 0);
  const finV = new THREE.Mesh(new THREE.BoxGeometry(5.5, 9.0, 0.25), finMat);
  finV.position.set(-11, 0, 0);
  blimp.add(finH, finV);

  const pod = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.0, 2.2), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  pod.position.set(1, -5.6, 0);
  blimp.add(pod);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  led.position.set(14.1, 0, 0);
  blimp.add(led);

  return { group: blimp, led };
}

function buildGondolaLift(takeoffX, getHeight) {
  const g = new THREE.Group();
  const xLine = takeoffX - 62;
  const zStart = 18;
  const zEnd = 330;
  const pStart = new THREE.Vector3(xLine, getHeight(xLine, zStart) + 15, zStart);
  const pEnd = new THREE.Vector3(xLine, getHeight(xLine, zEnd) + 15, zEnd);

  const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.4 });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const groundY = getHeight(xLine, z);
    const cableY = THREE.MathUtils.lerp(pStart.y, pEnd.y, t);
    const h = Math.max(10, cableY - groundY + 2);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, h, 6), towerMat);
    pole.position.set(xLine, groundY + h * 0.5 - 1, z);
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.45, 0.45), towerMat);
    arm.position.set(xLine, cableY, z);
    g.add(arm);
  }

  [-2.2, 2.2].forEach((ox) => {
    const curve = new THREE.LineCurve3(
      new THREE.Vector3(pStart.x + ox, pStart.y, pStart.z),
      new THREE.Vector3(pEnd.x + ox, pEnd.y, pEnd.z)
    );
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.08, 4, false), cableMat));
  });

  const cabins = [];
  const colors = [0xe60033, 0x0284c7, 0xffd700, 0x10b981, 0xf97316, 0xe60033];
  for (let i = 0; i < 6; i++) {
    const cab = new THREE.Group();
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), towerMat);
    hanger.position.y = -1.2;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 2.0, 2.4),
      new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.35, metalness: 0.3 })
    );
    box.position.y = -2.8;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.9, 2.0), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    win.position.y = -2.5;
    cab.add(hanger, box, win);
    g.add(cab);
    cabins.push({ mesh: cab, t: (i % 3) / 3, dir: i < 3 ? 1 : -1, ox: i < 3 ? 2.2 : -2.2 });
  }

  return { group: g, cabins, pStart, pEnd };
}

function buildInstancedForest(takeoffX, stage, getHeight) {
  const g = new THREE.Group();
  const count = 340;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.95 });
  const leafColor = stage.surface === 'rock' ? 0x3f4a32 : stage.surface === 'grass' ? 0x1b4332 : 0x123a2b;
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, flatShading: true, roughness: 0.88 });
  const snowColor = stage.surface === 'grass' ? 0x2d6a4f : stage.surface === 'rock' ? 0x78716c : 0xf1f5f9;
  const snowMat = new THREE.MeshStandardMaterial({ color: snowColor, flatShading: true, roughness: 0.78 });

  const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.35, 2.2, 5), trunkMat, count);
  const lowMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 4.4, 6), leafMat, count);
  const midMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1.55, 3.8, 6), leafMat, count);
  const topMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.98, 2.8, 6), snowMat, count);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -10 + Math.random() * 540;
    const xDist = z < 65 ? 18 + Math.random() * 95 : 44 + Math.random() * 118;
    const x = takeoffX + side * xDist;
    const y = getHeight(x, z) - 0.8;
    const s = 0.75 + Math.random() * 1.25;
    const rot = Math.random() * Math.PI * 2;

    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, s, s);

    dummy.position.set(x, y + 1.1 * s, z);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 3.4 * s, z);
    dummy.updateMatrix();
    lowMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 5.7 * s, z);
    dummy.updateMatrix();
    midMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 7.6 * s, z);
    dummy.updateMatrix();
    topMesh.setMatrixAt(i, dummy.matrix);
  }

  g.add(trunkMesh, lowMesh, midMesh, topMesh);
  return g;
}

function buildInstancedRocks(takeoffX, stage, getHeight) {
  const count = 95;
  const rockColor = stage.surface === 'rock' ? 0x7c4a32 : stage.theme === 'night' ? 0x334155 : 0x64748b;
  const geo = new THREE.DodecahedronGeometry(2.2, 0);
  const mat = new THREE.MeshStandardMaterial({ color: rockColor, flatShading: true, roughness: 0.92 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 5 + Math.random() * 500;
    const xDist = z < 65 ? 16 + Math.random() * 55 : 40 + Math.random() * 95;
    const x = takeoffX + side * xDist;
    const y = getHeight(x, z) - 0.5;

    dummy.position.set(x, y, z);
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    dummy.scale.set(0.8 + Math.random() * 2.2, 0.6 + Math.random() * 1.4, 0.8 + Math.random() * 2.0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  return mesh;
}

function buildAlpineVillage(takeoffX, stage, isLit, getHeight) {
  const g = new THREE.Group();
  const count = 42;
  const wallMat = new THREE.MeshStandardMaterial({
    map: createWindowTexture(isLit),
    emissive: isLit ? 0xffb74d : 0x000000,
    emissiveIntensity: isLit ? 0.6 : 0,
    roughness: 0.75,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: stage.surface === 'snow' || stage.surface === 'ice' ? 0xe2e8f0 : 0x7c2d12,
    roughness: 0.8,
  });

  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(5.2, 3.6, 4.4), wallMat, count);
  const roofMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(4.2, 2.8, 4), roofMat, count);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = 250 + Math.random() * 300;
    const x = takeoffX + side * (58 + Math.random() * 115);
    const y = getHeight(x, z);
    const s = 0.85 + Math.random() * 0.75;
    const ry = Math.random() * Math.PI;

    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, ry, 0);
    dummy.position.set(x, y + 1.8 * s, z);
    dummy.updateMatrix();
    wallMesh.setMatrixAt(i, dummy.matrix);

    dummy.rotation.set(0, ry + Math.PI / 4, 0);
    dummy.position.set(x, y + 4.8 * s, z);
    dummy.updateMatrix();
    roofMesh.setMatrixAt(i, dummy.matrix);
  }

  g.add(wallMesh, roofMesh);
  return g;
}

// 順位色（1位ゴールド・2位シルバー・3位ブロンズ）付きライバルフラッグ
function createRivalFlagTexture(code, dist, rankNum) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = rankNum === 1 ? '#1e1605' : '#0f172a';
  ctx.fillRect(0, 0, 256, 128);

  const medalColor = rankNum === 1 ? '#ffd700' : rankNum === 2 ? '#e2e8f0' : rankNum === 3 ? '#f59e0b' : '#00e5ff';
  ctx.strokeStyle = medalColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  const colors = { NOR: '#ba0c2f', AUT: '#ed2939', GER: '#ffce00', SLO: '#005da4', FIN: '#003580', SUI: '#da291c', USA: '#b22234' };
  ctx.fillStyle = colors[code] || '#00e5ff';
  ctx.fillRect(8, 8, 22, 112);

  ctx.fillStyle = medalColor;
  ctx.font = '900 28px sans-serif';
  ctx.fillText(`#${rankNum}`, 186, 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(code, 42, 58);

  ctx.fillStyle = medalColor;
  ctx.font = '900 36px sans-serif';
  ctx.fillText(`${dist}m`, 42, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const stageWeatherPlugin = {
  name: 'stageWeatherPlugin',
  envGroup: null,
  buffZoneGroup: null,
  cloudMeshHigh: null,
  cloudMeshLow: null,
  cloudSeaTex: null,
  lakeTex: null,
  dustPoints: null,
  auroraObj: null,
  blimpObj: null,
  blimpAngle: 0,
  liftObj: null,
  aimGroup: null,
  aimBeltMesh: null,
  aimCoreMesh: null,
  aimTargetRing: null,
  pennantMeshes: [],
  jumboCanvas: null,
  jumboCtx: null,
  jumboTex: null,
  lastScreenKey: '',

  init(kernel) {
    // ステージ別の強敵ライバル・凹凸強度（bumpAmp）・K点／ヒルサイズ
    kernel.registries.stages = [
      {
        id: 'stage1', num: 1, unlocked: true, surface: 'snow', theme: 'snow', weather: 'clear',
        fogColor: 0xd9ecff, trackSkew: 0.0, bumpAmp: 0.85,
        friction: 0.035, bounceMod: 0.85, rollResMod: 1.0, tailwindChance: 0.6, windSpeed: 2.8,
        kPoint: 210, hillSize: 265, heightFn: getBaseHeight,
        rivals: [
          { code: 'NOR', dist: 318.5, style: 28.6 },
          { code: 'AUT', dist: 296.0, style: 27.9 },
          { code: 'GER', dist: 278.4, style: 27.1 },
          { code: 'SLO', dist: 261.2, style: 26.4 },
          { code: 'FIN', dist: 244.8, style: 25.5 },
          { code: 'SUI', dist: 226.5, style: 24.6 },
          { code: 'USA', dist: 208.0, style: 23.8 },
        ],
      },
      {
        id: 'stage2', num: 2, unlocked: true, surface: 'grass', theme: 'rain', weather: 'rain',
        fogColor: 0x64748b, trackSkew: 3.6, bumpAmp: 1.25,
        friction: 0.055, bounceMod: 1.05, rollResMod: 1.45, tailwindChance: 0.5, windSpeed: 7.4,
        kPoint: 195, hillSize: 245, heightFn: getBaseHeight,
        rivals: [
          { code: 'NOR', dist: 292.0, style: 28.4 },
          { code: 'AUT', dist: 274.5, style: 27.7 },
          { code: 'GER', dist: 256.8, style: 26.9 },
          { code: 'SLO', dist: 240.0, style: 26.0 },
          { code: 'FIN', dist: 222.5, style: 25.2 },
          { code: 'SUI', dist: 204.0, style: 24.4 },
          { code: 'USA', dist: 186.5, style: 23.5 },
        ],
      },
      {
        id: 'stage3', num: 3, unlocked: true, surface: 'ice', theme: 'night', weather: 'snow',
        fogColor: 0x0b152a, trackSkew: -3.2, bumpAmp: 0.65,
        friction: 0.015, bounceMod: 0.95, rollResMod: 0.55, tailwindChance: 0.5, windSpeed: 5.6,
        kPoint: 250, hillSize: 315, heightFn: getBaseHeight,
        rivals: [
          { code: 'NOR', dist: 376.0, style: 29.0 },
          { code: 'AUT', dist: 352.4, style: 28.2 },
          { code: 'GER', dist: 330.0, style: 27.5 },
          { code: 'SLO', dist: 308.5, style: 26.8 },
          { code: 'FIN', dist: 286.0, style: 25.9 },
          { code: 'SUI', dist: 264.2, style: 25.0 },
          { code: 'USA', dist: 242.0, style: 24.2 },
        ],
      },
      {
        id: 'stage4', num: 4, unlocked: true, surface: 'rock', theme: 'sunset', weather: 'clear',
        fogColor: 0xa8431b, trackSkew: 4.5, bumpAmp: 1.75,
        friction: 0.028, bounceMod: 1.45, rollResMod: 0.72, tailwindChance: 0.4, windSpeed: 6.8,
        kPoint: 265, hillSize: 335, heightFn: getBaseHeight,
        rivals: [
          { code: 'NOR', dist: 398.5, style: 29.2 },
          { code: 'AUT', dist: 372.0, style: 28.5 },
          { code: 'GER', dist: 346.5, style: 27.8 },
          { code: 'SLO', dist: 322.0, style: 27.0 },
          { code: 'FIN', dist: 298.4, style: 26.2 },
          { code: 'SUI', dist: 274.0, style: 25.3 },
          { code: 'USA', dist: 250.5, style: 24.4 },
        ],
      },
    ];

    kernel.services.getCurrentStage = () =>
      kernel.registries.stages.find((s) => s.id === kernel.state.stageId) || kernel.registries.stages[0];

    kernel.services.getTrackCenterX = (z) => {
      const stage = kernel.services.getCurrentStage();
      const clampedZ = Math.max(0, Math.min(60, z));
      return (clampedZ / 60) * (stage.trackSkew || 0);
    };

    // (x, z) に応じた凹凸込みの正確な高さを返す
    kernel.services.getTerrainHeight = (x, z) => {
      const stage = kernel.services.getCurrentStage();
      const takeoffX = stage.trackSkew || 0;
      return stage.heightFn(z) + getTerrainRelief(x, z, takeoffX, stage.bumpAmp || 0);
    };

    // (x, z) の3D法線ベクトル（凹凸の左右・前後の傾きを正確に反映）
    kernel.services.getTerrainNormal = (x, z) => {
      const eps = 0.35;
      const hx1 = kernel.services.getTerrainHeight(x - eps, z);
      const hx2 = kernel.services.getTerrainHeight(x + eps, z);
      const hz1 = kernel.services.getTerrainHeight(x, z - eps);
      const hz2 = kernel.services.getTerrainHeight(x, z + eps);
      return new THREE.Vector3(hx1 - hx2, 2 * eps, hz1 - hz2).normalize();
    };

    this.jumboCanvas = document.createElement('canvas');
    this.jumboCanvas.width = 512;
    this.jumboCanvas.height = 256;
    this.jumboCtx = this.jumboCanvas.getContext('2d');
    this.jumboTex = new THREE.CanvasTexture(this.jumboCanvas);
    this.jumboTex.colorSpace = THREE.SRGBColorSpace;

    this.envGroup = new THREE.Group();
    this.buffZoneGroup = new THREE.Group();
    kernel.scene.add(this.envGroup);
    kernel.scene.add(this.buffZoneGroup);

    this.buildEnvironment(kernel);
    this.rebuildBuffZone(kernel);

    kernel.on('stage:changed', () => {
      this.buildEnvironment(kernel);
      this.rebuildBuffZone(kernel);
      kernel.reset();
    });
    kernel.on('tire:changed', () => this.rebuildBuffZone(kernel));
    kernel.on('tread:changed', () => this.rebuildBuffZone(kernel));
  },

  drawJumboScreen(title, subtitle, accentColor = '#00e5ff') {
    const key = `${title}|${subtitle}|${accentColor}`;
    if (this.lastScreenKey === key) return;
    this.lastScreenKey = key;

    const ctx = this.jumboCtx;
    ctx.fillStyle = '#070e1d';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#e60033';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(148, 0); ctx.lineTo(108, 256); ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 232, 512, 24);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(26, 86, 76, 50);
    ctx.fillStyle = '#bc002d';
    ctx.beginPath();
    ctx.arc(64, 111, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px sans-serif';
    ctx.fillText(title, 160, 102);

    ctx.fillStyle = accentColor;
    ctx.font = '900 34px sans-serif';
    ctx.fillText(subtitle, 160, 158);

    this.jumboTex.needsUpdate = true;
  },

  rebuildBuffZone(kernel) {
    while (this.buffZoneGroup.children.length) this.buffZoneGroup.remove(this.buffZoneGroup.children[0]);
    const cfg = kernel.services.getCurrentTireConfig();
    const stage = kernel.services.getCurrentStage();
    const hw = cfg.buffHalfWidth;

    const geo = new THREE.PlaneGeometry(hw * 2, 60, 2, 60);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) + 30;
      const cx = kernel.services.getTrackCenterX(z);
      pos.setX(i, pos.getX(i) + cx);
      pos.setZ(i, z);
      pos.setY(i, stage.heightFn(z) + 0.06);
    }
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.buffZoneGroup.add(new THREE.Mesh(geo, zoneMat));

    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
    [-hw, hw].forEach((offset) => {
      const pts = [];
      for (let z = 0; z <= 60; z += 1.0) {
        pts.push(new THREE.Vector3(kernel.services.getTrackCenterX(z) + offset, stage.heightFn(z) + 0.1, z));
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05, 6, false), edgeMat);
      this.buffZoneGroup.add(tube);
    });
  },

  buildAimLaser() {
    this.aimGroup = new THREE.Group();

    const beltGeo = new THREE.PlaneGeometry(0.46, 58, 1, 48);
    beltGeo.rotateX(-Math.PI / 2);
    const beltMat = new THREE.MeshBasicMaterial({
      color: 0xff1e4d,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimBeltMesh = new THREE.Mesh(beltGeo, beltMat);

    const coreGeo = new THREE.PlaneGeometry(0.14, 58, 1, 48);
    coreGeo.rotateX(-Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimCoreMesh = new THREE.Mesh(coreGeo, coreMat);

    const ringGeo = new THREE.RingGeometry(0.45, 0.78, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff1e4d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.aimTargetRing = new THREE.Mesh(ringGeo, ringMat);

    this.aimGroup.add(this.aimBeltMesh, this.aimCoreMesh, this.aimTargetRing);
    this.envGroup.add(this.aimGroup);
  },

  buildEnvironment(kernel) {
    while (this.envGroup.children.length) this.envGroup.remove(this.envGroup.children[0]);
    this.pennantMeshes = [];
    this.auroraObj = null;

    const stage = kernel.services.getCurrentStage();
    const isRain = stage.weather === 'rain';
    const isLit = stage.theme === 'night' || stage.theme === 'sunset' || isRain;
    const takeoffX = kernel.services.getTrackCenterX(60);
    const getH = (x, z) => kernel.services.getTerrainHeight(x, z);

    // 1. スカイ・多層雲・ゴッドレイ・氷河湖・雲海・オーロラ・ダイヤモンドダスト
    const skyTex = createSkyTexture(stage.theme);
    this.envGroup.add(new THREE.Mesh(
      new THREE.SphereGeometry(1650, 36, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    ));

    this.cloudMeshHigh = createCloudLayer(stage.theme, 1420, 0.85);
    this.cloudMeshLow = createCloudLayer(stage.theme, 1180, 0.75);
    this.cloudMeshLow.rotation.y = 2.1;
    this.envGroup.add(this.cloudMeshHigh, this.cloudMeshLow);

    if (!isRain) {
      this.envGroup.add(createGodRays(stage.theme, takeoffX));
    }

    const lake = createAlpineLake(stage.theme);
    this.lakeTex = lake.tex;
    this.envGroup.add(lake.mesh);

    const cloudSea = createCloudSea(stage.theme);
    this.cloudSeaTex = cloudSea.tex;
    this.envGroup.add(cloudSea.mesh);

    this.dustPoints = createDiamondDust(stage.theme);
    this.envGroup.add(this.dustPoints);

    if (stage.theme === 'night') {
      this.auroraObj = createAuroraCurtain();
      this.envGroup.add(this.auroraObj.mesh);
    }

    // ライティング調整
    kernel.scene.fog = new THREE.FogExp2(stage.fogColor, isRain ? 0.0019 : stage.theme === 'night' ? 0.0013 : 0.00068);
    kernel.hemiLight.color.setHex(
      stage.theme === 'sunset' ? 0xffb36b : stage.theme === 'night' ? 0x38bdf8 : isRain ? 0x94a3b8 : 0xdbeafe
    );
    kernel.hemiLight.groundColor.setHex(stage.theme === 'sunset' ? 0x451a03 : stage.theme === 'night' ? 0x0f172a : 0x3b5270);
    kernel.hemiLight.intensity = stage.theme === 'night' ? 0.65 : isRain ? 0.85 : 1.08;
    kernel.dirLight.intensity = isRain ? 0.95 : stage.theme === 'night' ? 1.05 : stage.theme === 'sunset' ? 2.55 : 2.2;
    kernel.dirLight.color.setHex(stage.theme === 'sunset' ? 0xffa852 : isRain || stage.theme === 'night' ? 0x93c5fd : 0xfff8ea);

    // 2. 2層の壮大なアルプス連峰
    this.envGroup.add(
      createAlpineMountainLayer(stage.theme, {
        radiusInner: 490, radiusSpan: 340, baseHeight: -95, peakScale: 225,
        segs: 96, rings: 6, seed: 0.7, centerZ: 310, isFar: false,
      })
    );
    this.envGroup.add(
      createAlpineMountainLayer(stage.theme, {
        radiusInner: 840, radiusSpan: 490, baseHeight: -105, peakScale: 360,
        segs: 96, rings: 5, seed: 2.9, centerZ: 360, isFar: true,
      })
    );

    // 3. 凹凸＋頂点カラー陰影付きの高精細地形フィールド
    const surfTex = createSurfaceTexture(stage.surface, isRain);
    const worldGeo = new THREE.PlaneGeometry(340, 1200, 72, 340);
    worldGeo.rotateX(-Math.PI / 2);
    const wPos = worldGeo.attributes.position;
    const wCols = new Float32Array(wPos.count * 3);

    const cTrack = new THREE.Color(0xffffff);
    const cDip = new THREE.Color(
      stage.theme === 'sunset' ? 0xd4a38a : stage.theme === 'night' ? 0x9cb8d9 : stage.surface === 'grass' ? 0xc2d6c8 : 0xd4e6fa
    );
    const cSide = new THREE.Color(
      stage.theme === 'sunset' ? 0xb57a5c : stage.theme === 'night' ? 0x7a96b8 : stage.surface === 'grass' ? 0x9db8a4 : 0xdbeafe
    );
    const tmpCol = new THREE.Color();

    for (let i = 0; i < wPos.count; i++) {
      const x = wPos.getX(i) + takeoffX;
      const z = wPos.getZ(i) + 580;
      const baseY = stage.heightFn(z);
      const relY = getTerrainRelief(x, z, takeoffX, stage.bumpAmp || 0);
      wPos.setXYZ(i, x, baseY + relY, z);

      // 凹凸の谷に陰影、外側の渓谷斜面に自然なグラデーションを乗せる
      tmpCol.copy(cTrack);
      const sideAmt = Math.min(1, Math.max(0, (Math.abs(x - takeoffX) - 18) / 75));
      tmpCol.lerp(cSide, sideAmt * 0.65);
      if (relY < 0) {
        tmpCol.lerp(cDip, Math.min(0.85, -relY / Math.max(0.8, stage.bumpAmp || 1)));
      }
      wCols[i * 3] = tmpCol.r;
      wCols[i * 3 + 1] = tmpCol.g;
      wCols[i * 3 + 2] = tmpCol.b;
    }
    worldGeo.setAttribute('color', new THREE.BufferAttribute(wCols, 3));
    worldGeo.computeVertexNormals();

    const worldMat = new THREE.MeshStandardMaterial({
      map: surfTex,
      bumpMap: surfTex,
      bumpScale: stage.surface === 'rock' ? 0.16 : 0.035,
      vertexColors: true,
      roughness: isRain || stage.surface === 'ice' ? 0.14 : stage.surface === 'grass' ? 0.85 : 0.62,
      metalness: isRain ? 0.25 : stage.surface === 'ice' ? 0.16 : 0.04,
    });
    const worldMesh = new THREE.Mesh(worldGeo, worldMat);
    worldMesh.receiveShadow = true;
    this.envGroup.add(worldMesh);

    // 4. スタート背後の象徴的スキージャンプアーチ＆コース外枠ガイドライン
    this.envGroup.add(buildStartTowerArch(stage));

    const outerMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.55 });
    [-4.5, 4.5].forEach((offset) => {
      const pts = [];
      for (let z = 0; z <= 60; z += 1.0) {
        pts.push(new THREE.Vector3(kernel.services.getTrackCenterX(z) + offset, stage.heightFn(z) + 0.09, z));
      }
      this.envGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.055, 6, false), outerMat));
    });

    const takeoffY = stage.heightFn(60);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(10, 0.18, 0.55), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
    edge.position.set(takeoffX, takeoffY + 0.09, 60);
    this.envGroup.add(edge);

    const gateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.3 });
    [-5.4, 5.4].forEach((dx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.8, 0.65), gateMat);
      pillar.position.set(takeoffX + dx, takeoffY + 1.9, 60);
      this.envGroup.add(pillar);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), new THREE.MeshBasicMaterial({ color: 0xe60033 }));
      beacon.position.set(takeoffX + dx, takeoffY + 3.9, 60);
      this.envGroup.add(beacon);
    });

    this.buildAimLaser();

    // 5. ジャッジタワー・ゴンドラリフト・中継飛行船
    this.envGroup.add(buildJudgeTower(takeoffX, stage, isLit));

    this.liftObj = buildGondolaLift(takeoffX, getH);
    this.envGroup.add(this.liftObj.group);

    this.blimpObj = buildBroadcastBlimp();
    this.blimpObj.group.position.set(takeoffX + 45, 92, 220);
    this.envGroup.add(this.blimpObj.group);

    // 6. 観客用スタジアム階段スタンド＋屋根アーチ＋LEDリボン＋旗
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.35 });
    const ledRibbonMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const bannerColors = [0xe60033, 0x0284c7, 0x0f172a, 0xf8fafc, 0xffd700];
    const flagColors = [0xe60033, 0x00e5ff, 0xffd700, 0x10b981, 0xffffff];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7 });

    for (let z = 72; z < 342; z += 18) {
      const y = stage.heightFn(z);
      const bColor = bannerColors[Math.floor(z / 18) % bannerColors.length];
      const bMat = new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.35 });
      [-1, 1].forEach((side) => {
        for (let step = 0; step < 3; step++) {
          const stand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2 + step * 1.4, 17.6), standMat);
          stand.position.set(takeoffX + side * (20 + step * 4.2), y + step * 0.7 - 0.3, z + 9);
          stand.receiveShadow = true;
          this.envGroup.add(stand);
        }
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.5, 17.2), bMat);
        board.position.set(takeoffX + side * 17.5, y + 0.75, z + 9);
        this.envGroup.add(board);

        if (z >= 90 && z <= 270) {
          const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.5, 17.6), gateMat);
          backWall.position.set(takeoffX + side * 31.4, y + 5.8, z + 9);
          this.envGroup.add(backWall);

          const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.45, 17.6), roofMat);
          canopy.position.set(takeoffX + side * 27.2, y + 10.6, z + 9);
          canopy.rotation.z = side * -0.18;
          this.envGroup.add(canopy);

          const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.38, 17.2), ledRibbonMat);
          ribbon.position.set(takeoffX + side * 22.2, y + 9.65, z + 9);
          this.envGroup.add(ribbon);
        }

        const fx = takeoffX + side * 31.8;
        const fy = y + 4.2;
        const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 8.5, 6), poleMat);
        fPole.position.set(fx, fy + 4.25, z + 9);
        this.envGroup.add(fPole);

        const clothGeo = new THREE.PlaneGeometry(3.4, 1.6);
        clothGeo.translate(1.7, 0, 0);
        const fMat = new THREE.MeshBasicMaterial({
          color: flagColors[(Math.floor(z / 18) + (side > 0 ? 2 : 0)) % flagColors.length],
          side: THREE.DoubleSide,
        });
        const pennant = new THREE.Mesh(clothGeo, fMat);
        pennant.position.set(fx, fy + 7.5, z + 9);
        pennant.userData.phase = z * 0.15 + side;
        this.envGroup.add(pennant);
        this.pennantMeshes.push(pennant);
      });
    }

    // 7. 大型照明タワー＋光ビーム
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xbbeeff, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: stage.theme === 'sunset' ? 0xffe4b5 : 0xcbeeff,
      transparent: true,
      opacity: stage.theme === 'night' ? 0.15 : isRain ? 0.09 : 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    [100, 210, 320].forEach((z) => {
      const y = stage.heightFn(z);
      [-37, 37].forEach((x) => {
        const px = takeoffX + x;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 42, 8), towerMat);
        pole.position.set(px, y + 21, z);
        this.envGroup.add(pole);

        const head = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.8, 1.0), towerMat);
        head.position.set(px, y + 42, z);
        head.lookAt(takeoffX, y, z);
        this.envGroup.add(head);

        const led = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 3.0), ledMat);
        led.position.set(px + (x > 0 ? -0.6 : 0.6), y + 42, z);
        led.lookAt(takeoffX, y, z);
        this.envGroup.add(led);

        const halo = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), glowMat);
        halo.position.set(px + (x > 0 ? -0.8 : 0.8), y + 42, z);
        halo.lookAt(takeoffX, y, z);
        this.envGroup.add(halo);

        const beamLen = 58;
        const beamGeo = new THREE.ConeGeometry(14, beamLen, 12, 1, true);
        beamGeo.translate(0, -beamLen * 0.5, 0);
        beamGeo.rotateX(-Math.PI / 2);
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(px, y + 41.5, z);
        beam.lookAt(takeoffX, y, z);
        this.envGroup.add(beam);
      });
    });

    // 8. 大型ライブ電光掲示板
    const boardZ = 275;
    const boardY = stage.heightFn(boardZ);
    const boardX = takeoffX + 29;
    const boardGroup = new THREE.Group();
    boardGroup.position.set(boardX, boardY + 20, boardZ);
    boardGroup.rotation.y = Math.PI + 0.35;

    boardGroup.add(new THREE.Mesh(new THREE.BoxGeometry(33, 17, 1.6), gateMat));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(31.2, 15.4), new THREE.MeshBasicMaterial({ map: this.jumboTex }));
    screen.position.z = 0.85;
    boardGroup.add(screen);

    [-12, 12].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 25, 1.6), towerMat);
      leg.position.set(lx, -14.5, 0);
      boardGroup.add(leg);
    });
    this.envGroup.add(boardGroup);
    this.drawJumboScreen('WORLD CUP', `STAGE ${stage.num} • K-${stage.kPoint}`, '#00e5ff');

    // 9. 強敵ライバル記録フラッグ（ステージ別に連動・上位3位はメダル枠＆地面ライン付き）
    (stage.rivals || []).forEach((r, idx) => {
      const rankNum = idx + 1;
      const z = 60 + r.dist;
      const side = idx % 2 === 0 ? -1 : 1;
      const x = takeoffX + side * 14.8;
      const y = getH(x, z);

      const poleColor = rankNum === 1 ? 0xffd700 : 0xffffff;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, rankNum === 1 ? 8.2 : 6.8), new THREE.MeshStandardMaterial({ color: poleColor, metalness: 0.6 }));
      pole.position.set(x, y + (rankNum === 1 ? 4.1 : 3.4), z);
      this.envGroup.add(pole);

      const flagW = rankNum === 1 ? 5.2 : 4.4;
      const flagH = rankNum === 1 ? 2.6 : 2.2;
      const flagMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(flagW, flagH),
        new THREE.MeshBasicMaterial({ map: createRivalFlagTexture(r.code, r.dist, rankNum), side: THREE.DoubleSide })
      );
      flagMesh.position.set(x - side * (flagW * 0.5), y + (rankNum === 1 ? 6.6 : 5.5), z);
      this.envGroup.add(flagMesh);

      // 1位（NOR）の記録ラインはコースを横断する黄金ラインで可視化
      if (rankNum === 1) {
        const leaderLine = new THREE.Mesh(
          new THREE.BoxGeometry(34, 0.22, 0.95),
          new THREE.MeshBasicMaterial({ color: 0xffd700 })
        );
        leaderLine.position.set(takeoffX, getH(takeoffX, z) + 0.45, z);
        this.envGroup.add(leaderLine);
      }
    });

    // K点・ヒルサイズライン＋20m刻みマーカー
    for (let d = 20; d <= 460; d += 20) {
      const z = 60 + d;
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(32, 0.08, 0.24),
        new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.3 })
      );
      line.position.set(takeoffX, getH(takeoffX, z) + 0.35, z);
      this.envGroup.add(line);
    }
    [
      { dist: stage.kPoint, color: 0xe60033 },
      { dist: stage.hillSize, color: 0x00e5ff },
    ].forEach((m) => {
      const z = 60 + m.dist;
      const line = new THREE.Mesh(new THREE.BoxGeometry(34, 0.18, 0.9), new THREE.MeshBasicMaterial({ color: m.color }));
      line.position.set(takeoffX, getH(takeoffX, z) + 0.42, z);
      this.envGroup.add(line);
    });

    // 10. 高密度針葉樹林・巨岩・山麓シャレー村
    this.envGroup.add(buildInstancedForest(takeoffX, stage, getH));
    this.envGroup.add(buildInstancedRocks(takeoffX, stage, getH));
    this.envGroup.add(buildAlpineVillage(takeoffX, stage, isLit, getH));
  },

  onReset(state, kernel) {
    const stage = kernel.services.getCurrentStage();
    state.wind.dir = Math.random() < (stage.tailwindChance ?? 0.5) ? 0 : Math.PI;
    state.wind.speed = Math.max(0.8, +(stage.windSpeed + (Math.random() - 0.5) * 2.2).toFixed(1));
    this.drawJumboScreen('WORLD CUP', `STAGE ${stage.num} • K-${stage.kPoint}`, '#00e5ff');
  },

  update(dt, state, kernel) {
    const now = performance.now() * 0.001;

    if (this.cloudMeshHigh) this.cloudMeshHigh.rotation.y += dt * 0.004;
    if (this.cloudMeshLow) this.cloudMeshLow.rotation.y += dt * 0.0085;
    if (this.cloudSeaTex) {
      this.cloudSeaTex.offset.x += dt * 0.005;
      this.cloudSeaTex.offset.y += dt * 0.003;
    }
    if (this.lakeTex) {
      this.lakeTex.offset.x += dt * 0.004;
      this.lakeTex.offset.y += dt * 0.002;
    }
    if (this.dustPoints) {
      this.dustPoints.rotation.y = Math.sin(now * 0.15) * 0.05;
      this.dustPoints.position.y = Math.sin(now * 0.6) * 1.4;
    }

    if (this.auroraObj) {
      this.auroraObj.tex.offset.x += dt * 0.035;
      this.auroraObj.mesh.material.opacity = 0.58 + Math.sin(now * 1.1) * 0.18;
    }

    if (this.blimpObj) {
      this.blimpAngle += dt * 0.065;
      const takeoffX = kernel.services.getTrackCenterX(60);
      const bx = takeoffX + Math.cos(this.blimpAngle) * 115;
      const bz = 210 + Math.sin(this.blimpAngle) * 135;
      const by = 88 + Math.sin(now * 0.8) * 3.5;
      this.blimpObj.group.position.set(bx, by, bz);
      this.blimpObj.group.rotation.y = -this.blimpAngle - Math.PI / 2;
      this.blimpObj.led.visible = Math.sin(now * 5.0) > 0;
    }

    if (this.liftObj) {
      const { cabins, pStart, pEnd } = this.liftObj;
      for (let i = 0; i < cabins.length; i++) {
        const c = cabins[i];
        c.t += dt * 0.028 * c.dir;
        if (c.t > 1) c.t -= 1;
        if (c.t < 0) c.t += 1;
        c.mesh.position.set(
          pStart.x + c.ox,
          THREE.MathUtils.lerp(pStart.y, pEnd.y, c.t),
          THREE.MathUtils.lerp(pStart.z, pEnd.z, c.t)
        );
        c.mesh.rotation.z = Math.sin(now * 1.6 + i) * 0.04;
      }
    }

    const flutter = 0.22 + Math.min(0.55, state.wind.speed * 0.07);
    const baseYaw = Math.cos(state.wind.dir) >= 0 ? -Math.PI / 2 : Math.PI / 2;
    for (let i = 0; i < this.pennantMeshes.length; i++) {
      const p = this.pennantMeshes[i];
      p.rotation.y = baseYaw + Math.sin(now * 10.8 + p.userData.phase) * flutter;
    }

    const stage = kernel.services.getCurrentStage();
    if (state.phase === 'APPROACH') {
      const spdStep = Math.floor(state.tire.speedKmh / 10) * 10;
      this.drawJumboScreen('APPROACH', `${spdStep} km/h`, state.tire.onCenterLine ? '#ffd700' : '#00e5ff');
    } else if (state.phase === 'FLIGHT') {
      const distStep = Math.floor(state.tire.distance / 5) * 5;
      if (state.tire.distance >= stage.kPoint) {
        this.drawJumboScreen('K-POINT OVER!', `${distStep} m ++`, '#ffd700');
      } else {
        this.drawJumboScreen('LIVE FLIGHT', `${distStep} m`, '#00e5ff');
      }
    } else if (state.phase === 'RESULT' && state.lastResult) {
      this.drawJumboScreen(`RANK #${state.lastResult.rank}`, `${state.lastResult.distance.toFixed(1)} m`, '#ffd700');
    }

    if (this.aimGroup) {
      const showAim = state.phase === 'SETUP' || state.phase === 'GAUGE';
      this.aimGroup.visible = showAim;
      if (showAim) {
        const startX = state.tire.pos.x;
        const startZ = state.tire.pos.z;
        const tanX = Math.tan(state.tire.aimAngle);
        const endZ = 60;
        const lenZ = endZ - startZ;

        const updateStrip = (mesh, halfW, liftY) => {
          const pos = mesh.geometry.attributes.position;
          const segs = 48;
          for (let i = 0; i <= segs; i++) {
            const z = startZ + (i / segs) * lenZ;
            const cx = startX + (z - startZ) * tanX;
            const y = kernel.services.getTerrainHeight(cx, z) + liftY;
            pos.setXYZ(i * 2, cx - halfW, y, z);
            pos.setXYZ(i * 2 + 1, cx + halfW, y, z);
          }
          pos.needsUpdate = true;
        };

        updateStrip(this.aimBeltMesh, 0.24, 0.18);
        updateStrip(this.aimCoreMesh, 0.07, 0.21);

        const endX = startX + lenZ * tanX;
        const endY = kernel.services.getTerrainHeight(endX, endZ) + 0.24;
        this.aimTargetRing.position.set(endX, endY, endZ);
        const pulse = 1 + Math.sin(now * 8.0) * 0.14;
        this.aimTargetRing.scale.set(pulse, 1, pulse);
      }
    }

    if (this.buffZoneGroup && this.buffZoneGroup.children[0]) {
      const mat = this.buffZoneGroup.children[0].material;
      if (state.phase === 'APPROACH' && state.tire.onCenterLine) {
        mat.color.setHex(0xffd700);
        mat.opacity = 0.48;
      } else {
        mat.color.setHex(0x00e5ff);
        mat.opacity = 0.32;
      }
    }
  },
};
