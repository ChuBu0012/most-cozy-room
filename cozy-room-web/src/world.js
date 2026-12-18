import * as THREE from 'three';

// Room footprint half-size (Three.js X/Z). Particles never spawn inside it.
const ROOM_HALF = 2.3;
const ISLAND_RADIUS = 4.3;

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeGlowTexture() {
  return canvasTexture(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

function makeStreakTexture() {
  return canvasTexture(64, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s / 2 - 1.5, 2, 3, s - 4);
  });
}

// ---------- Sky dome ----------
export function createSky() {
  const uniforms = {
    uTop: { value: new THREE.Color(0x8fcbf2) },
    uHorizon: { value: new THREE.Color(0xffe6dc) },
    uBottom: { value: new THREE.Color(0xf3d3dc) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = mix(uHorizon, uTop, smoothstep(0.0, 0.75, h));
        c = mix(c, uBottom, smoothstep(0.0, -0.65, h));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

// ---------- Twinkling points (stars, fireflies) ----------
function createTwinklePoints({ positions, color, size, attenuate }) {
  const count = positions.length / 3;
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) phases[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uSize: { value: size },
      uAttenuate: { value: attenuate ? 1 : 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uSize;
      uniform float uAttenuate;
      uniform float uPixelRatio;
      varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vTw = 0.5 + 0.5 * sin(uTime * (1.2 + fract(aPhase * 7.3) * 2.6) + aPhase * 6.2831);
        float s = uSize * uPixelRatio;
        gl_PointSize = mix(s, s * (6.0 / -mv.z), uAttenuate);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uColor, a * a * (0.25 + 0.75 * vTw) * uOpacity);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

export function createStars() {
  const count = 900;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection();
    v.y = Math.abs(v.y) * 0.9 + 0.05;
    v.normalize().multiplyScalar(70);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  return createTwinklePoints({ positions: pos, color: 0xfff6e0, size: 3.2, attenuate: false });
}

export function createFireflies() {
  const count = 70;
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 1.2 + Math.random() * 3.4;
    const a = Math.random() * Math.PI * 2;
    base.set([Math.cos(a) * r, 0.15 + Math.random() * 2.2, Math.sin(a) * r], i * 3);
  }
  const points = createTwinklePoints({
    positions: base.slice(),
    color: 0xe9ff9a,
    size: 16,
    attenuate: true,
  });
  const attr = points.geometry.attributes.position;
  return {
    points,
    update(t) {
      for (let i = 0; i < count; i++) {
        const k = i * 1.37;
        attr.setXYZ(
          i,
          base[i * 3] + Math.sin(t * 0.45 + k) * 0.35,
          base[i * 3 + 1] + Math.sin(t * 0.7 + k * 1.9) * 0.18,
          base[i * 3 + 2] + Math.cos(t * 0.38 + k * 0.7) * 0.35
        );
      }
      attr.needsUpdate = true;
      points.material.uniforms.uTime.value = t;
    },
  };
}

// ---------- Floating island ----------
function bumpyRockGeometry(radius, height) {
  const geo = new THREE.ConeGeometry(radius, height, 48, 10, true);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x);
    const h = v.y / height;
    const n = 1 + 0.1 * Math.sin(a * 5 + h * 4) * Math.cos(a * 3 - h * 6) + 0.05 * Math.sin(a * 11 + h * 9);
    p.setXYZ(i, v.x * n, v.y, v.z * n);
  }
  geo.rotateX(Math.PI);
  geo.computeVertexNormals();
  return geo;
}

function clayMat(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}

function addPuff(group, pos, r, mat, squashY = 0.85) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);
  m.position.copy(pos);
  m.scale.y = squashY;
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function makeWaterMaterial(alphaFade) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float s = fract(vUv.y * 7.0 + uTime * 1.5 + sin(vUv.x * 18.0) * 0.08);
        float streak = smoothstep(0.0, 0.18, s) * smoothstep(0.65, 0.3, s);
        vec3 col = mix(vec3(0.52, 0.80, 0.96), vec3(0.96, 0.99, 1.0), 0.25 + streak * 0.6);
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float a = 0.88 * edge * ${alphaFade ? 'smoothstep(0.0, 0.45, vUv.y)' : '1.0'};
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

export function createIsland() {
  const group = new THREE.Group();
  const parts = [];
  const grass = clayMat(0xa3d98e);
  const grassDark = clayMat(0x86c579);
  const dirt = clayMat(0xd9a77f);
  const rock = clayMat(0xbc937b);

  // Grass top with rounded clay rim (top surface at y = -0.15, just under the room base)
  const top = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.15, 0.36, 72), grass);
  top.position.y = -0.33;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.18, 18, 120), grass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.33;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(4.12, 3.55, 0.62, 72), dirt);
  soil.position.y = -0.82;
  const under = new THREE.Mesh(bumpyRockGeometry(3.55, 3.3), rock);
  under.position.y = -1.13 - 1.65;
  for (const m of [top, rim, soil, under]) {
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
    parts.push(m);
  }

  // Tiny floating rocks beneath
  const floaters = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22 + Math.random() * 0.25, 1), rock);
    m.position.set(Math.cos(a) * (3.4 + Math.random()), -2.2 - Math.random() * 2.2, Math.sin(a) * (3.4 + Math.random()));
    m.castShadow = true;
    group.add(m);
    parts.push(m);
    floaters.push({ m, baseY: m.position.y, phase: Math.random() * 6 });
  }

  // Bushes around the rim (skip the waterfall side ~20deg)
  const bushAngles = [55, 75, 100, 125, 150, 175, 200, 230, 255, 285, 310, 335];
  for (const deg of bushAngles) {
    const a = THREE.MathUtils.degToRad(deg);
    const r = 3.6 + Math.random() * 0.25;
    const g = new THREE.Group();
    const c = new THREE.Vector3(Math.cos(a) * r, -0.12, Math.sin(a) * r);
    addPuff(g, c.clone().add(new THREE.Vector3(0, 0.18, 0)), 0.32, deg % 2 ? grass : grassDark);
    addPuff(g, c.clone().add(new THREE.Vector3(0.25, 0.1, 0.1)), 0.22, grassDark);
    addPuff(g, c.clone().add(new THREE.Vector3(-0.2, 0.08, -0.12)), 0.2, grass);
    group.add(g);
    parts.push(g);
  }

  // Flowers scattered on grass outside the room
  const petalColors = [0xffb3c7, 0xfff1a8, 0xffffff, 0xc9b8ff, 0xffc9a3];
  const flowerMats = petalColors.map((c) => clayMat(c, 0.7));
  const flowerGeo = new THREE.SphereGeometry(0.055, 12, 8);
  let placed = 0;
  while (placed < 70) {
    const a = Math.random() * Math.PI * 2;
    const r = 2.5 + Math.random() * 1.6;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x) < ROOM_HALF && Math.abs(z) < ROOM_HALF) continue;
    const f = new THREE.Mesh(flowerGeo, flowerMats[placed % flowerMats.length]);
    f.position.set(x, -0.11, z);
    f.castShadow = true;
    group.add(f);
    parts.push(f);
    placed++;
  }

  // Cute puffy trees (kept away from the sun side so they don't shade the room)
  const trunkMat = clayMat(0xb07f5c);
  const crownGreen = clayMat(0x8fd07c);
  const crownPink = clayMat(0xffbcd2);
  const treeSpots = [
    { deg: 140, r: 3.55, mat: crownPink, h: 1.15 },
    { deg: 100, r: 3.6, mat: crownGreen, h: 0.95 },
    { deg: 175, r: 3.5, mat: crownGreen, h: 0.8 },
  ];
  for (const s of treeSpots) {
    const a = THREE.MathUtils.degToRad(s.deg);
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * s.r, -0.15, Math.sin(a) * s.r);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, s.h, 12), trunkMat);
    trunk.position.y = s.h / 2;
    trunk.castShadow = true;
    g.add(trunk);
    addPuff(g, new THREE.Vector3(0, s.h + 0.2, 0), 0.42, s.mat, 0.9);
    addPuff(g, new THREE.Vector3(0.28, s.h + 0.05, 0.1), 0.3, s.mat, 0.9);
    addPuff(g, new THREE.Vector3(-0.24, s.h + 0.08, -0.12), 0.3, s.mat, 0.9);
    addPuff(g, new THREE.Vector3(0.02, s.h + 0.48, 0.05), 0.26, s.mat, 0.9);
    group.add(g);
    parts.push(g);
  }

  // Pond + stream + waterfall off the right-front edge
  const waterMats = [];
  const wa = THREE.MathUtils.degToRad(20);
  const out = new THREE.Vector3(Math.cos(wa), 0, Math.sin(wa));
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 40),
    new THREE.MeshStandardMaterial({ color: 0x8fd3f2, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.92 })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.copy(out.clone().multiplyScalar(3.0)).setY(-0.135);
  pond.receiveShadow = true;
  group.add(pond);
  parts.push(pond);

  const streamMat = makeWaterMaterial(false);
  waterMats.push(streamMat);
  const stream = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.0), streamMat);
  stream.rotation.x = -Math.PI / 2;
  stream.rotation.z = -wa + Math.PI / 2;
  stream.position.copy(out.clone().multiplyScalar(3.8)).setY(-0.13);
  group.add(stream);
  parts.push(stream);

  const fallMat = makeWaterMaterial(true);
  waterMats.push(fallMat);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 3.2), fallMat);
  fall.position.copy(out.clone().multiplyScalar(4.36)).setY(-0.15 - 1.6);
  fall.lookAt(fall.position.clone().add(out));
  group.add(fall);
  parts.push(fall);

  return {
    group,
    parts,
    update(t) {
      for (const w of waterMats) w.uniforms.uTime.value = t;
      for (const f of floaters) f.m.position.y = f.baseY + Math.sin(t * 0.8 + f.phase) * 0.12;
    },
  };
}

// ---------- Clouds ----------
export function createClouds() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    emissive: 0xffffff,
    emissiveIntensity: 0.18,
  });
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    const puffs = 5 + Math.floor(Math.random() * 4);
    for (let j = 0; j < puffs; j++) {
      const r = 0.45 + Math.random() * 0.55;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
      m.position.set((j - puffs / 2) * 0.55 + Math.random() * 0.2, Math.random() * 0.35, (Math.random() - 0.5) * 0.6);
      m.scale.y = 0.75;
      c.add(m);
    }
    const s = 0.7 + Math.random() * 0.9;
    c.scale.setScalar(s);
    const entry = {
      c,
      radius: 7.5 + Math.random() * 7,
      angle: Math.random() * Math.PI * 2,
      y: -4.5 + Math.random() * 7.5,
      speed: (0.015 + Math.random() * 0.025) * (Math.random() < 0.5 ? 1 : -1),
    };
    group.add(c);
    clouds.push(entry);
  }
  return {
    group,
    mat,
    update(dt, t) {
      for (const e of clouds) {
        e.angle += e.speed * dt;
        e.c.position.set(Math.cos(e.angle) * e.radius, e.y + Math.sin(t * 0.3 + e.radius) * 0.15, Math.sin(e.angle) * e.radius);
        e.c.rotation.y = -e.angle;
      }
    },
  };
}

// ---------- Weather (rain / snow around the island, never inside the room) ----------
export function createWeather() {
  const count = 1800;
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const spawn = (i, anyHeight) => {
    let x;
    let z;
    do {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 9;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    } while (Math.abs(x) < ROOM_HALF && Math.abs(z) < ROOM_HALF);
    pos[i * 3] = x;
    pos[i * 3 + 1] = anyHeight ? -5 + Math.random() * 12 : 7;
    pos[i * 3 + 2] = z;
  };
  for (let i = 0; i < count; i++) {
    spawn(i, true);
    seeds[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rainTex = makeStreakTexture();
  const snowTex = makeGlowTexture();
  const mat = new THREE.PointsMaterial({
    size: 0.16,
    map: rainTex,
    color: 0xdbe9ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let mode = 'clear';

  return {
    points,
    setMode(next) {
      mode = next;
      if (next === 'rain') {
        mat.map = rainTex;
        mat.size = 0.18;
        mat.color.set(0xd5e4ff);
      } else if (next === 'snow') {
        mat.map = snowTex;
        mat.size = 0.1;
        mat.color.set(0xffffff);
      }
      mat.needsUpdate = true;
    },
    update(dt, t, k) {
      const targetOpacity = mode === 'clear' ? 0 : mode === 'rain' ? 0.75 : 0.95;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, k);
      if (mat.opacity < 0.01) return;
      const fallSpeed = mode === 'snow' ? 0.7 : 7.5;
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        let x = pos[i * 3];
        let y = pos[i * 3 + 1] - fallSpeed * (0.8 + s * 0.4) * dt;
        let z = pos[i * 3 + 2];
        if (mode === 'snow') {
          x += Math.sin(t * 0.8 + s * 20) * 0.25 * dt;
          z += Math.cos(t * 0.6 + s * 17) * 0.25 * dt;
        } else {
          x -= 0.6 * dt;
        }
        const onIsland = x * x + z * z < ISLAND_RADIUS * ISLAND_RADIUS;
        if ((onIsland && y < -0.12) || y < -6) {
          spawn(i, false);
          continue;
        }
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- Volumetric-looking god rays through the window ----------
export function createGodRays() {
  const group = new THREE.Group();
  const windowCenter = new THREE.Vector3(0.415, 1.51, -1.97);
  const L = 4.4;
  const beams = [];
  const make = (w, h, strength) => {
    const geo = new THREE.BoxGeometry(w, h, L);
    geo.translate(0, 0, L / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffe2b0) },
        uIntensity: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: new THREE.Vector3(w, h, L) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        uniform vec3 uSize;
        varying vec3 vLocal;
        void main() {
          float zN = clamp(vLocal.z / uSize.z, 0.0, 1.0);
          float fall = pow(1.0 - zN, 1.7) * smoothstep(0.0, 0.06, zN);
          float ex = 1.0 - smoothstep(0.5, 1.0, abs(vLocal.x) / (uSize.x * 0.5));
          float ey = 1.0 - smoothstep(0.5, 1.0, abs(vLocal.y) / (uSize.y * 0.5));
          float yN = vLocal.y / uSize.y + 0.5;
          float stripe = 0.3 + 0.7 * smoothstep(0.2, 0.8, fract(yN * 11.0));
          float blinds = mix(1.0, stripe, step(0.55, yN));
          float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + vLocal.z * 1.7 + vLocal.x * 2.3);
          gl_FragColor = vec4(uColor, uIntensity * fall * ex * ey * blinds * shimmer);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(windowCenter);
    mesh.renderOrder = 5;
    group.add(mesh);
    beams.push({ mesh, mat, strength });
  };
  make(1.45, 1.06, 1.0);
  make(2.1, 1.55, 0.45);

  const dir = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  return {
    group,
    update(t, sunPos, sunTarget, color, intensity) {
      dir.subVectors(sunTarget, sunPos).normalize();
      lookTarget.copy(windowCenter).add(dir);
      for (const b of beams) {
        b.mesh.lookAt(lookTarget);
        b.mat.uniforms.uTime.value = t;
        b.mat.uniforms.uColor.value.copy(color);
        b.mat.uniforms.uIntensity.value = intensity * b.strength;
      }
    },
  };
}
