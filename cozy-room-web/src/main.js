import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  createSky,
  createStars,
  createFireflies,
  createIsland,
  createClouds,
  createWeather,
  createGodRays,
  makeGlowTexture,
} from './world.js';

const container = document.getElementById('canvas-container');
const loaderEl = document.getElementById('loader');
const toastEl = document.getElementById('toast');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastEl.classList.remove('show'), 1900);
}

// 1. Scene, Camera, Renderer
const scene = new THREE.Scene();

const INTRO_CAM_POS = new THREE.Vector3(12.2, 9.6, 12.2);
const DEFAULT_CAM_POS = new THREE.Vector3(6.3, 5.0, 6.3);
const DEFAULT_TARGET = new THREE.Vector3(-0.05, 0.85, 0.05);

const camera = new THREE.PerspectiveCamera(
  32,
  window.innerWidth / window.innerHeight,
  0.1,
  140
);
camera.position.copy(INTRO_CAM_POS);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// 2. Post-processing: 4x MSAA + GTAO + Subtle Bloom + Tilt-Shift DOF + OutputPass
const renderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth,
  window.innerHeight,
  { samples: 4, type: THREE.HalfFloatType }
);
const composer = new EffectComposer(renderer, renderTarget);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
composer.setSize(window.innerWidth, window.innerHeight);

composer.addPass(new RenderPass(scene, camera));

const gtaoPass = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
gtaoPass.blendIntensity = 0.55;
gtaoPass.updateGtaoMaterial({
  radius: 0.38,
  distanceExponent: 1.8,
  thickness: 0.8,
  scale: 1.0,
  samples: 12,
});
composer.addPass(gtaoPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.10,
  0.28,
  1.25
);
composer.addPass(bloomPass);

const bokehPass = new BokehPass(scene, camera, {
  focus: DEFAULT_CAM_POS.distanceTo(DEFAULT_TARGET),
  aperture: 0.00014,
  maxblur: 0.004,
});
bokehPass.enabled = true;
composer.addPass(bokehPass);

composer.addPass(new OutputPass());

// OrbitControls
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(DEFAULT_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.4;
controls.maxDistance = 18.0;
controls.maxPolarAngle = Math.PI * 0.52;
controls.minPolarAngle = 0.22;
controls.update();

// 3. World Environment (Sky, Stars, Fireflies, Floating Island, Clouds, Weather, God Rays)
const sky = createSky();
scene.add(sky.mesh);

const stars = createStars();
scene.add(stars);

const fireflies = createFireflies();
scene.add(fireflies.points);

const island = createIsland();
scene.add(island.group);

const clouds = createClouds();
scene.add(clouds.group);

const weather = createWeather();
scene.add(weather.points);

const godRays = createGodRays();
scene.add(godRays.group);

// 4. Real-time Lighting Rig
const hemiLight = new THREE.HemisphereLight(0xfffaf6, 0xe8d2cc, 1.25);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffe5bd, 2.5);
sunLight.position.set(3.2, 4.8, -5.2);
sunLight.target.position.set(-0.9, 0.4, 0.4);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 20;
const sBound = 4.5;
sunLight.shadow.camera.left = -sBound;
sunLight.shadow.camera.right = sBound;
sunLight.shadow.camera.top = sBound;
sunLight.shadow.camera.bottom = -sBound;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);
scene.add(sunLight.target);

const fillLight = new THREE.DirectionalLight(0xf6f0ff, 0.55);
fillLight.position.set(-4.5, 4.2, 4.5);
scene.add(fillLight);

const bounceLight = new THREE.DirectionalLight(0xffeadb, 0.35);
bounceLight.position.set(3.0, 1.5, 4.5);
scene.add(bounceLight);

// Mood Presets
const MOODS = {
  morning: {
    hemiSky: 0xfffaf6,
    hemiGround: 0xe6cfc8,
    hemiIntensity: 1.28,
    sunColor: 0xffe4bc,
    sunIntensity: 2.55,
    sunPos: new THREE.Vector3(3.2, 4.8, -5.2),
    fillColor: 0xf4efff,
    fillIntensity: 0.58,
    exposure: 1.04,
    bloomStrength: 0.10,
    dustColor: 0xfff3d4,
    dustOpacity: 0.72,
    lampPowerScale: 0.55,
    skyTop: 0x8fcbf2,
    skyHorizon: 0xffe6dc,
    skyBottom: 0xf3d3dc,
    cloudColor: 0xffffff,
    cloudEmissive: 0.18,
    starsOpacity: 0.0,
    firefliesOpacity: 0.0,
    godRayIntensity: 0.13,
  },
  golden: {
    hemiSky: 0xffe6d0,
    hemiGround: 0xc99684,
    hemiIntensity: 0.95,
    sunColor: 0xffa85c,
    sunIntensity: 3.1,
    sunPos: new THREE.Vector3(3.6, 3.0, -5.6),
    fillColor: 0xe8d5f5,
    fillIntensity: 0.42,
    exposure: 1.0,
    bloomStrength: 0.14,
    dustColor: 0xffd199,
    dustOpacity: 0.85,
    lampPowerScale: 0.75,
    skyTop: 0x6f74b8,
    skyHorizon: 0xffb38a,
    skyBottom: 0xd98aa0,
    cloudColor: 0xffdcc8,
    cloudEmissive: 0.14,
    starsOpacity: 0.15,
    firefliesOpacity: 0.35,
    godRayIntensity: 0.18,
  },
  night: {
    hemiSky: 0x45588c,
    hemiGround: 0x1a1d30,
    hemiIntensity: 0.44,
    sunColor: 0x7ea4f0,
    sunIntensity: 0.65,
    sunPos: new THREE.Vector3(3.0, 5.2, -5.0),
    fillColor: 0x445480,
    fillIntensity: 0.22,
    exposure: 0.92,
    bloomStrength: 0.18,
    dustColor: 0xffe4a8,
    dustOpacity: 0.42,
    lampPowerScale: 0.95,
    skyTop: 0x0b1026,
    skyHorizon: 0x222c54,
    skyBottom: 0x14182e,
    cloudColor: 0x3b4875,
    cloudEmissive: 0.04,
    starsOpacity: 1.0,
    firefliesOpacity: 1.0,
    godRayIntensity: 0.04,
  },
};

let currentMood = 'morning';
let targetMood = MOODS.morning;

// 5. Dust Particles inside room
function createDustParticles() {
  const count = 90;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 3.6;
    positions[i * 3 + 1] = 0.25 + Math.random() * 2.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 3.6;
    speeds[i] = 0.2 + Math.random() * 0.45;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.065,
    map: makeGlowTexture(),
    color: 0xfff3d4,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.userData.speeds = speeds;
  scene.add(points);
  return points;
}
const dustPoints = createDustParticles();

// 6. Interactive Registries & Intro State
const interactiveLamps = [];
const clickableMeshes = [];
const idlePlushParts = []; // { obj, baseY, phase, group }
const idlePlantParts = [];
const deskLiftParts = [];
const blindsSlats = []; // { obj, baseRotX }
const introItems = []; // { obj, basePos, baseScale, delay, dur }

let imacScreenMesh = null;
let imacLight = null;
let imacOn = true;
let blindsOpen = true;
let blindsFactor = 1.0; // 1.0 = open (light passes), 0.15 = closed

// Plushie jump state
const plushBounce = { peng: 0, owl: 0, fig: 0 };

// Electric desk state
const DESK_BASE_CM = 74;
let targetDeskOffset = 0.0;
let currentDeskOffset = 0.0;
const deskSlider = document.getElementById('desk-slider');
const deskLabel = document.getElementById('desk-height-label');

function setDeskHeightCm(cm, announce = false) {
  const clamped = Math.max(74, Math.min(112, Math.round(cm)));
  targetDeskOffset = (clamped - DESK_BASE_CM) / 100.0;
  deskSlider.value = String(clamped);
  deskLabel.textContent = `${clamped} cm`;
  if (announce) {
    showToast(`โต๊ะไฟฟ้า: ปรับระดับเป็น ${clamped} cm ⚡`);
  }
}

// Intro timeline
const INTRO_DURATION = 2.2;
let introElapsed = 0.0;
let introActive = false;

function startIntro() {
  introElapsed = 0.0;
  introActive = true;
  camera.position.copy(INTRO_CAM_POS);
  controls.target.copy(DEFAULT_TARGET);
  for (const item of introItems) {
    item.obj.scale.setScalar(0.001);
  }
  island.group.position.y = -1.4;
}

function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

// 7. Load Cozy_Room_Clay.glb
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/draco/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

gltfLoader.load(
  '/models/Cozy_Room_Clay.glb',
  (gltf) => {
    const root = gltf.scene;
    scene.add(root);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const lampBuckets = {
      orbDesk: { label: 'โคมไฟกลมบนโต๊ะ', meshes: [], basePower: 0.85, color: 0xffbe66, offset: [0.08, 0.08, 0.04] },
      orbLow: { label: 'โคมไฟกลมชั้นล่าง', meshes: [], basePower: 0.75, color: 0xffbe66, offset: [-0.04, 0.05, 0.14] },
      orbHigh: { label: 'โคมไฟกลมชั้นบน', meshes: [], basePower: 0.75, color: 0xffbe66, offset: [-0.04, 0.05, 0.14] },
      deskLamp: { label: 'โคมไฟตั้งโต๊ะ', meshes: [], basePower: 1.15, color: 0xffcf87, offset: [0.06, -0.06, 0.04] },
    };

    const isDeskLiftItem = (name) =>
      name === 'SM_Furn_Desk_Top' ||
      name.startsWith('SM_Furn_Desk_InnerLeg') ||
      name === 'SM_Furn_Desk_Crossbar' ||
      name === 'SM_Furn_Desk_Controller' ||
      name === 'SM_Furn_Desk_CtrlLED' ||
      name.startsWith('SM_Prop_iMac_') ||
      name === 'SM_Prop_Keyboard' ||
      name === 'SM_Prop_Mouse' ||
      name.startsWith('SM_Prop_Lamp_') ||
      name.startsWith('SM_Prop_Pen') ||
      name === 'SM_Prop_DeskNotebook' ||
      name.startsWith('SM_Prop_OrbDesk_') ||
      name.startsWith('SM_Plant_DeskSmall_');

    root.traverse((obj) => {
      if (!obj.isMesh) return;

      const isGlass = obj.name.includes('Glass');
      obj.castShadow = !isGlass;
      obj.receiveShadow = !isGlass;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && m.map) {
          m.map.anisotropy = maxAniso;
          m.map.needsUpdate = true;
        }
      }

      // Register staggered intro wave
      let delay = 0.2;
      if (obj.name.startsWith('SM_Room_') || obj.name.startsWith('SM_Floor_') || obj.name.startsWith('SM_Win_') || obj.name.startsWith('SM_Blinds_')) {
        delay = 0.05 + Math.random() * 0.25;
      } else if (obj.name.startsWith('SM_Furn_')) {
        delay = 0.35 + Math.random() * 0.35;
      } else if (obj.name.startsWith('SM_Prop_')) {
        delay = 0.65 + Math.random() * 0.45;
      } else if (obj.name.startsWith('SM_Plant_')) {
        delay = 0.95 + Math.random() * 0.45;
      }
      introItems.push({
        obj,
        basePos: obj.position.clone(),
        baseScale: obj.scale.clone(),
        delay,
        dur: 0.55,
      });

      if (isDeskLiftItem(obj.name)) {
        deskLiftParts.push({ obj, baseY: obj.position.y });
      }
      if (obj.name === 'SM_Furn_Desk_Controller' || obj.name === 'SM_Furn_Desk_CtrlLED') {
        obj.userData.isDeskController = true;
        clickableMeshes.push(obj);
      }

      // Venetian blinds slats
      if (obj.name.startsWith('SM_Blinds_Slat_')) {
        blindsSlats.push({ obj, baseRotX: obj.rotation.x });
        obj.userData.isBlind = true;
        clickableMeshes.push(obj);
      }

      // Lamps
      if (obj.name.startsWith('SM_Prop_OrbDesk')) {
        obj.material = obj.material.clone();
        lampBuckets.orbDesk.meshes.push(obj);
      } else if (obj.name.startsWith('SM_Prop_OrbShelfLow')) {
        obj.material = obj.material.clone();
        lampBuckets.orbLow.meshes.push(obj);
      } else if (obj.name.startsWith('SM_Prop_OrbShelfHigh')) {
        obj.material = obj.material.clone();
        lampBuckets.orbHigh.meshes.push(obj);
      } else if (obj.name.startsWith('SM_Prop_Lamp_Shade') || obj.name.startsWith('SM_Prop_Lamp_Bulb')) {
        obj.material = obj.material.clone();
        lampBuckets.deskLamp.meshes.push(obj);
      }

      // iMac screen clickable
      if (obj.name === 'SM_Prop_iMac_Screen') {
        obj.material = obj.material.clone();
        imacScreenMesh = obj;
        obj.userData.isImacScreen = true;
        clickableMeshes.push(obj);
      }

      // Plushies clickable + idle
      if (obj.name.startsWith('SM_Prop_Peng_')) {
        idlePlushParts.push({ obj, baseY: obj.position.y, phase: 0.0, group: 'peng' });
        obj.userData.plushGroup = 'peng';
        clickableMeshes.push(obj);
      } else if (obj.name.startsWith('SM_Prop_Owl_')) {
        idlePlushParts.push({ obj, baseY: obj.position.y, phase: 1.7, group: 'owl' });
        obj.userData.plushGroup = 'owl';
        clickableMeshes.push(obj);
      } else if (obj.name.startsWith('SM_Prop_ShelfFig_')) {
        idlePlushParts.push({ obj, baseY: obj.position.y, phase: 3.1, group: 'fig' });
        obj.userData.plushGroup = 'fig';
        clickableMeshes.push(obj);
      }

      if (obj.name.includes('Leaf') || obj.name.includes('VLeaf') || obj.name.includes('Crown')) {
        idlePlantParts.push({ obj, baseRotZ: obj.rotation.z, phase: Math.random() * Math.PI * 2 });
      }
    });

    // iMac subtle screen glow light
    if (imacScreenMesh) {
      const box = new THREE.Box3().setFromObject(imacScreenMesh);
      const center = box.getCenter(new THREE.Vector3());
      imacLight = new THREE.PointLight(0x8fc4ff, 0.45, 1.8, 2.0);
      imacLight.position.copy(center).add(new THREE.Vector3(0.18, 0.0, 0.0));
      imacLight.userData.baseY = imacLight.position.y;
      scene.add(imacLight);
    }

    // Lamp PointLights
    for (const [id, b] of Object.entries(lampBuckets)) {
      if (b.meshes.length === 0) continue;
      const box = new THREE.Box3();
      b.meshes.forEach((m) => box.expandByObject(m));
      const center = box.getCenter(new THREE.Vector3());

      const pLight = new THREE.PointLight(b.color, b.basePower, 2.8, 2.0);
      pLight.position.copy(center);
      if (b.offset) {
        pLight.position.x += b.offset[0];
        pLight.position.y += b.offset[1];
        pLight.position.z += b.offset[2];
      }
      scene.add(pLight);

      const lampEntry = {
        id,
        label: b.label,
        meshes: b.meshes,
        light: pLight,
        baseY: pLight.position.y,
        onDesk: id === 'orbDesk' || id === 'deskLamp',
        on: true,
        basePower: b.basePower,
      };
      interactiveLamps.push(lampEntry);
      b.meshes.forEach((m) => {
        m.userData.lampEntry = lampEntry;
        clickableMeshes.push(m);
      });
    }

    loaderEl.classList.add('hidden');
    startIntro();
  },
  undefined,
  (err) => {
    console.error('Failed to load GLB:', err);
    loaderEl.querySelector('span').textContent = 'โหลดโมเดลไม่สำเร็จ';
  }
);

// 8. Raycaster for All Clickable Props
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

function updatePointer(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointermove', (e) => {
  updatePointer(e);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickableMeshes, false);
  renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
});

function toggleBlinds() {
  blindsOpen = !blindsOpen;
  document.getElementById('btn-blinds').classList.toggle('active', blindsOpen);
  showToast(blindsOpen ? 'มู่ลี่: เปิดรับแสงแดด 🪟' : 'มู่ลี่: ปิดม่านกรองแสง 🌑');
}

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 6) return;
  updatePointer(e);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickableMeshes, false);
  if (hits.length === 0) return;

  const hitObj = hits[0].object;
  if (hitObj.userData.isDeskController) {
    setDeskHeightCm(targetDeskOffset < 0.18 ? 110 : 74, true);
  } else if (hitObj.userData.isBlind) {
    toggleBlinds();
  } else if (hitObj.userData.isImacScreen) {
    imacOn = !imacOn;
    showToast(imacOn ? 'หน้าจอ iMac: เปิด 🖥️' : 'หน้าจอ iMac: พักหน้าจอ 💤');
  } else if (hitObj.userData.plushGroup) {
    const g = hitObj.userData.plushGroup;
    plushBounce[g] = 1.0;
    const names = { peng: 'น้องเพนกวิน 🐧', owl: 'น้องนกฮูก 🦉', fig: 'น้องฟิกเกอร์ ✨' };
    showToast(`${names[g]} เด้งดึ๋ง!`);
  } else if (hitObj.userData.lampEntry) {
    const entry = hitObj.userData.lampEntry;
    entry.on = !entry.on;
    showToast(`${entry.label}: ${entry.on ? 'เปิดไฟ ☀️' : 'ปิดไฟ 🌑'}`);
  }
});

// 9. HUD Controls
document.querySelectorAll('.btn[data-mood]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mood = btn.dataset.mood;
    currentMood = mood;
    targetMood = MOODS[mood];
    document.body.dataset.mood = mood;
    document.querySelectorAll('.btn[data-mood]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    if (mood === 'night') {
      interactiveLamps.forEach((l) => (l.on = true));
    }
  });
});

document.querySelectorAll('.btn[data-weather]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const w = btn.dataset.weather;
    weather.setMode(w);
    document.querySelectorAll('.btn[data-weather]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const labels = { clear: 'อากาศแจ่มใส ☀️', rain: 'ฝนตกนอกหน้าต่าง 🌧️', snow: 'หิมะโปรยปราย ❄️' };
    showToast(labels[w]);
  });
});

deskSlider.addEventListener('input', (e) => setDeskHeightCm(Number(e.target.value), false));
document.getElementById('btn-desk-sit').addEventListener('click', () => setDeskHeightCm(74, true));
document.getElementById('btn-desk-stand').addEventListener('click', () => setDeskHeightCm(110, true));

document.getElementById('btn-blinds').addEventListener('click', toggleBlinds);

document.getElementById('btn-lamps').addEventListener('click', () => {
  const anyOn = interactiveLamps.some((l) => l.on);
  interactiveLamps.forEach((l) => (l.on = !anyOn));
  showToast(anyOn ? 'ปิดโคมไฟทั้งหมด 🌑' : 'เปิดโคมไฟทั้งหมด 💡');
});

const btnDof = document.getElementById('btn-dof');
btnDof.addEventListener('click', () => {
  bokehPass.enabled = !bokehPass.enabled;
  btnDof.classList.toggle('active', bokehPass.enabled);
  showToast(bokehPass.enabled ? 'Depth of Field: เปิด 📷' : 'Depth of Field: ปิด');
});

let resettingCam = false;
document.getElementById('btn-reset').addEventListener('click', () => {
  resettingCam = true;
});
document.getElementById('btn-replay').addEventListener('click', () => {
  resettingCam = false;
  startIntro();
  showToast('เล่น Intro ใหม่อีกครั้ง 🎬');
});
controls.addEventListener('start', () => {
  resettingCam = false;
  introActive = false;
});

// 9B. Image & Video Export (PNG Snapshot + 360° Turntable Video)
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

document.getElementById('btn-snapshot').addEventListener('click', () => {
  composer.render();
  renderer.domElement.toBlob((blob) => {
    if (!blob) {
      showToast('ไม่สามารถบันทึกรูปภาพได้');
      return;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadBlob(blob, `cozy-room-${currentMood}-${stamp}.png`);
    showToast('บันทึกรูปภาพ PNG เรียบร้อย 📸');
  }, 'image/png');
});

const btnRecord = document.getElementById('btn-record');
const RECORD_DURATION = 6.0;
let recorder = null;
let recordChunks = [];
let isRecording = false;
let recordElapsed = 0;
let recordStartOffset = new THREE.Vector3();

function pickVideoMime() {
  const candidates = [
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
      return c;
    }
  }
  return { mime: '', ext: 'webm' };
}

function stopVideoRecording() {
  if (!isRecording || !recorder) return;
  isRecording = false;
  controls.enabled = true;
  btnRecord.classList.remove('recording');
  btnRecord.textContent = '🎥 วิดีโอ';
  if (recorder.state !== 'inactive') {
    recorder.stop();
  }
}

btnRecord.addEventListener('click', () => {
  if (isRecording) {
    stopVideoRecording();
    return;
  }
  if (typeof MediaRecorder === 'undefined' || !renderer.domElement.captureStream) {
    showToast('เบราว์เซอร์นี้ไม่รองรับการบันทึกวิดีโอ');
    return;
  }

  const { mime, ext } = pickVideoMime();
  const stream = renderer.domElement.captureStream(30);
  recordChunks = [];
  recorder = mime
    ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 })
    : new MediaRecorder(stream);

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordChunks.push(e.data);
  };
  recorder.onstop = () => {
    const blob = new Blob(recordChunks, { type: mime || 'video/webm' });
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadBlob(blob, `cozy-room-${currentMood}-${stamp}.${ext}`);
    showToast(`บันทึกวิดีโอ .${ext} เรียบร้อย 🎥`);
  };

  resettingCam = false;
  introActive = false;
  recordStartOffset.subVectors(camera.position, controls.target);
  recordElapsed = 0;
  isRecording = true;
  controls.enabled = false;
  btnRecord.classList.add('recording');
  recorder.start(200);
  showToast('กำลังอัดวิดีโอหมุนรอบห้อง 360° (6 วินาที)...');
});

// 10. Animation Loop
const clock = new THREE.Clock();
const tmpColor = new THREE.Color();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();
  const lerpK = 1 - Math.exp(-dt * 4.5);

  // Cinematic Intro (camera fly-in + staggered bounce-assembly)
  if (introActive) {
    introElapsed += dt;
    const camT = Math.min(1, introElapsed / INTRO_DURATION);
    camera.position.lerpVectors(INTRO_CAM_POS, DEFAULT_CAM_POS, easeOutCubic(camT));
    controls.target.copy(DEFAULT_TARGET);

    const islT = Math.min(1, introElapsed / 1.1);
    island.group.position.y = THREE.MathUtils.lerp(-1.4, 0.0, easeOutBack(islT));

    for (const item of introItems) {
      const p = THREE.MathUtils.clamp((introElapsed - item.delay) / item.dur, 0, 1);
      const s = p <= 0 ? 0.001 : Math.max(0.001, easeOutBack(p));
      item.obj.scale.copy(item.baseScale).multiplyScalar(s);
    }

    if (introElapsed >= INTRO_DURATION) {
      introActive = false;
      island.group.position.y = 0;
      for (const item of introItems) item.obj.scale.copy(item.baseScale);
    }
  }

  // Smooth mood transitions (Lights, Sky, Clouds, Stars, Fireflies)
  hemiLight.color.lerp(tmpColor.setHex(targetMood.hemiSky), lerpK);
  hemiLight.groundColor.lerp(tmpColor.setHex(targetMood.hemiGround), lerpK);
  hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetMood.hemiIntensity, lerpK);

  blindsFactor = THREE.MathUtils.lerp(blindsFactor, blindsOpen ? 1.0 : 0.22, lerpK * 1.4);
  const targetSunIntensity = targetMood.sunIntensity * (currentMood === 'night' ? 1.0 : blindsFactor);
  sunLight.color.lerp(tmpColor.setHex(targetMood.sunColor), lerpK);
  sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, targetSunIntensity, lerpK);
  sunLight.position.lerp(targetMood.sunPos, lerpK);

  fillLight.color.lerp(tmpColor.setHex(targetMood.fillColor), lerpK);
  fillLight.intensity = THREE.MathUtils.lerp(fillLight.intensity, targetMood.fillIntensity, lerpK);

  renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, targetMood.exposure, lerpK);
  bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, targetMood.bloomStrength, lerpK);

  sky.uniforms.uTop.value.lerp(tmpColor.setHex(targetMood.skyTop), lerpK);
  sky.uniforms.uHorizon.value.lerp(tmpColor.setHex(targetMood.skyHorizon), lerpK);
  sky.uniforms.uBottom.value.lerp(tmpColor.setHex(targetMood.skyBottom), lerpK);

  clouds.mat.color.lerp(tmpColor.setHex(targetMood.cloudColor), lerpK);
  clouds.mat.emissiveIntensity = THREE.MathUtils.lerp(clouds.mat.emissiveIntensity, targetMood.cloudEmissive, lerpK);

  stars.material.uniforms.uTime.value = t;
  stars.material.uniforms.uOpacity.value = THREE.MathUtils.lerp(
    stars.material.uniforms.uOpacity.value,
    targetMood.starsOpacity,
    lerpK
  );

  fireflies.points.material.uniforms.uOpacity.value = THREE.MathUtils.lerp(
    fireflies.points.material.uniforms.uOpacity.value,
    targetMood.firefliesOpacity,
    lerpK
  );
  fireflies.update(t);

  // World updates (waterfall, floating rocks, clouds, weather, god rays)
  island.update(t);
  clouds.update(dt, t);
  weather.update(dt, t, lerpK);
  godRays.update(
    t,
    sunLight.position,
    sunLight.target.position,
    sunLight.color,
    targetMood.godRayIntensity * blindsFactor
  );

  // Dust particles
  dustPoints.material.color.lerp(tmpColor.setHex(targetMood.dustColor), lerpK);
  dustPoints.material.opacity = THREE.MathUtils.lerp(dustPoints.material.opacity, targetMood.dustOpacity, lerpK);
  const posAttr = dustPoints.geometry.attributes.position;
  const speeds = dustPoints.userData.speeds;
  for (let i = 0; i < posAttr.count; i++) {
    let y = posAttr.getY(i) + speeds[i] * dt * 0.14;
    const x = posAttr.getX(i) + Math.sin(t * 0.6 + i) * dt * 0.03;
    if (y > 2.55) y = 0.25;
    posAttr.setXY(i, x, y);
  }
  posAttr.needsUpdate = true;

  // Venetian blinds tilt animation
  const targetBlindTilt = blindsOpen ? 0.0 : -0.85;
  for (const b of blindsSlats) {
    b.obj.rotation.x = THREE.MathUtils.lerp(b.obj.rotation.x, b.baseRotX + targetBlindTilt, lerpK * 1.8);
  }

  // Electric desk lift
  currentDeskOffset = THREE.MathUtils.lerp(currentDeskOffset, targetDeskOffset, lerpK * 1.15);
  for (const part of deskLiftParts) {
    part.obj.position.y = part.baseY + currentDeskOffset;
  }

  // Interactive lamps
  for (const lamp of interactiveLamps) {
    if (lamp.onDesk) lamp.light.position.y = lamp.baseY + currentDeskOffset;
    const targetP = lamp.on ? lamp.basePower * targetMood.lampPowerScale : 0.0;
    lamp.light.intensity = THREE.MathUtils.lerp(lamp.light.intensity, targetP, lerpK * 1.8);
    const targetEmit = lamp.on ? (currentMood === 'night' ? 1.35 : 0.9) : 0.0;
    for (const m of lamp.meshes) {
      if (m.name.includes('Globe') || m.name.includes('Bulb')) {
        m.material.emissiveIntensity = THREE.MathUtils.lerp(m.material.emissiveIntensity, targetEmit, lerpK * 1.8);
      }
    }
  }

  // iMac screen ON/OFF
  if (imacScreenMesh && imacScreenMesh.material) {
    const targetScr = imacOn ? (currentMood === 'night' ? 1.1 : 0.45) : 0.0;
    imacScreenMesh.material.emissiveIntensity = THREE.MathUtils.lerp(imacScreenMesh.material.emissiveIntensity, targetScr, lerpK * 1.5);
    if (imacLight) {
      imacLight.position.y = imacLight.userData.baseY + currentDeskOffset;
      imacLight.intensity = THREE.MathUtils.lerp(imacLight.intensity, imacOn ? (currentMood === 'night' ? 0.55 : 0.25) : 0.0, lerpK * 1.5);
    }
  }

  // Plushie idle + click bounce jump!
  for (const g of ['peng', 'owl', 'fig']) {
    plushBounce[g] = Math.max(0, plushBounce[g] - dt * 2.4);
  }
  for (const p of idlePlushParts) {
    const b = plushBounce[p.group] || 0;
    const jump = Math.sin(b * Math.PI) * 0.12;
    const idle = Math.sin(t * 2.2 + p.phase) * 0.0045;
    p.obj.position.y = p.baseY + idle + jump;
  }

  // Plant leaf sway
  for (const lf of idlePlantParts) {
    lf.obj.rotation.z = lf.baseRotZ + Math.sin(t * 1.4 + lf.phase) * 0.025;
  }

  // Turntable 360° orbit during video recording
  if (isRecording) {
    recordElapsed += dt;
    const p = Math.min(1, recordElapsed / RECORD_DURATION);
    const angle = p * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    camera.position.set(
      controls.target.x + recordStartOffset.x * cos - recordStartOffset.z * sin,
      controls.target.y + recordStartOffset.y,
      controls.target.z + recordStartOffset.x * sin + recordStartOffset.z * cos
    );
    const rem = Math.max(1, Math.ceil(RECORD_DURATION - recordElapsed));
    btnRecord.textContent = `🔴 อัดอยู่ ${rem}s`;
    if (recordElapsed >= RECORD_DURATION) {
      stopVideoRecording();
    }
  }

  // Smooth camera reset & dynamic DOF focus
  if (resettingCam) {
    camera.position.lerp(DEFAULT_CAM_POS, lerpK * 1.4);
    controls.target.lerp(DEFAULT_TARGET, lerpK * 1.4);
    if (camera.position.distanceTo(DEFAULT_CAM_POS) < 0.02) resettingCam = false;
  }
  if (bokehPass.enabled) {
    bokehPass.uniforms.focus.value = camera.position.distanceTo(controls.target);
  }

  controls.update();
  composer.render();
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  gtaoPass.setSize(window.innerWidth, window.innerHeight);
  bokehPass.uniforms.aspect.value = camera.aspect;
});
