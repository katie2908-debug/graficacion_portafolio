import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import foto1Url from './foto1.jpg';
import foto2Url from './foto2.jpg';

// --- REFERENCIAS DOM ---
const canvas = document.querySelector('#scene');
const minimapCanvas = document.querySelector('#minimap');
const minimapCtx = minimapCanvas.getContext('2d');

const btnFree = document.querySelector('#btn-free');
const btnTour = document.querySelector('#btn-tour');
const tourControls = document.querySelector('#tour-controls');
const btnTourPause = document.querySelector('#btn-tour-pause');
const btnTourExit = document.querySelector('#btn-tour-exit');

const btnInfo = document.querySelector('#btn-info');
const btnSound = document.querySelector('#btn-sound');
const btnFullscreen = document.querySelector('#btn-fullscreen');

const stationLabelEl = document.querySelector('#current-station-label');
const reticleEl = document.querySelector('#reticle');
const promptEl = document.querySelector('#interact-prompt');

const infoCard = document.querySelector('#info-card');
const closeCardBtn = document.querySelector('#close-card');
const cardTag = document.querySelector('#card-tag');
const cardTitle = document.querySelector('#card-title');
const cardSubtitle = document.querySelector('#card-subtitle');
const cardBody = document.querySelector('#card-body');
const cardHighlights = document.querySelector('#card-highlights');

const instCard = document.querySelector('#institutional-card');
const closeInstBtn = document.querySelector('#close-inst');

const img1El = document.querySelector('#logo-img-1');
const img2El = document.querySelector('#logo-img-2');
const ph1El = document.querySelector('#placeholder-1');
const ph2El = document.querySelector('#placeholder-2');

function applyHudImage(url, imgEl, phEl) {
  if (!imgEl || !url) return;
  imgEl.src = url;
  imgEl.onload = () => {
    imgEl.classList.remove('hidden');
    phEl?.classList.add('hidden');
  };
  imgEl.onerror = () => {
    imgEl.classList.add('hidden');
    phEl?.classList.remove('hidden');
  };
}

applyHudImage(foto1Url, img1El, ph1El);
applyHudImage(foto2Url, img2El, ph2El);

// --- ESCENA Y RENDERER ---
const scene = new THREE.Scene();
scene.background = new THREE.Color('#090514');
scene.fog = new THREE.FogExp2('#090514', 0.022);

const camera = new THREE.PerspectiveCamera(
  58,
  window.innerWidth / window.innerHeight,
  0.1,
  120
);
camera.position.set(0, 2.7, 13.5);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

// --- CONTROLES DE CÁMARA ---
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minPolarAngle = 0.22;
controls.minDistance = 2.0;
controls.maxDistance = 24;
controls.target.set(0, 2.0, -1.5);

// --- SONIDO AMBIENTAL SUAVE (WEB AUDIO API, SIN ARCHIVOS EXTERNOS) ---
let audioCtx = null;
let soundEnabled = false;
let ambientGain = null;

function toggleSound() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();

    ambientGain = audioCtx.createGain();
    ambientGain.gain.value = 0.0;
    ambientGain.connect(audioCtx.destination);

    // Acorde suave futurista en baja frecuencia
    [110, 164.81, 220].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const voiceGain = audioCtx.createGain();

      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;

      filter.type = 'lowpass';
      filter.frequency.value = 420;

      voiceGain.gain.value = 0.035 / (i + 1);

      osc.connect(filter);
      filter.connect(voiceGain);
      voiceGain.connect(ambientGain);
      osc.start();
    });
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  soundEnabled = !soundEnabled;
  if (ambientGain) {
    const now = audioCtx.currentTime;
    ambientGain.gain.cancelScheduledValues(now);
    ambientGain.gain.linearRampToValueAtTime(soundEnabled ? 0.45 : 0.0, now + 0.35);
  }

  btnSound.textContent = soundEnabled ? '🔊 Sonido' : '🔇 Sonido';
  btnSound.classList.toggle('active-sound', soundEnabled);
}

// --- TEXTURAS PROCEDURALES DETALLADAS ---
function makeFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const bg = ctx.createRadialGradient(512, 512, 40, 512, 512, 700);
  bg.addColorStop(0, '#27174d');
  bg.addColorStop(0.55, '#17102e');
  bg.addColorStop(1, '#0e0a1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Losetas arquitectónicas sutiles
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Brillo especular moteado
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 1024;
    const y = (i * 137) % 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(56,189,248,0.025)';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWallBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 1400;
  c.height = 560;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 1400, 560);
  grad.addColorStop(0, '#1e1042');
  grad.addColorStop(0.5, '#2b165e');
  grad.addColorStop(1, '#180d36');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1400, 560);

  // Marco luminoso redondeado
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 1352, 512);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, 1324, 484);

  // Espacios reservados para logotipos oficiales (sin inventar logotipos)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(75, 75, 210, 120);
  ctx.fillRect(1115, 75, 210, 120);

  ctx.strokeStyle = 'rgba(216, 180, 254, 0.65)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(75, 75, 210, 120);
  ctx.strokeRect(1115, 75, 210, 120);
  ctx.setLineDash([]);

  ctx.fillStyle = '#e9d5ff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LOGO OFICIAL', 180, 128);
  ctx.fillText('TECNM', 180, 154);
  ctx.fillText('LOGO OFICIAL', 1220, 128);
  ctx.fillText('IT FELIPE CARRILLO PUERTO', 1220, 154);

  // Título principal del laboratorio
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('Laboratorio de Ingeniería', 700, 235);
  ctx.fillText('de Software y Desarrollo Web o Móvil', 700, 295);

  ctx.fillStyle = '#67e8f9';
  ctx.font = 'italic 26px sans-serif';
  ctx.fillText('Innovación  •  Tecnología  •  Futuro', 700, 355);

  ctx.fillStyle = '#d8b4fe';
  ctx.font = '20px sans-serif';
  ctx.fillText('Katie Elisabeth Córdova  |  Ing. en Sistemas Computacionales  |  3.º A', 700, 445);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCodeMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 380;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d091c';
  ctx.fillRect(0, 0, 640, 380);

  // Barra superior editor
  ctx.fillStyle = '#1e133b';
  ctx.fillRect(0, 0, 640, 34);
  ctx.fillStyle = '#c084fc';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('App.tsx — Frontend Studio', 20, 22);

  const lines = [
    ['#c084fc', 'import { useState } from "react";'],
    ['#38bdf8', 'export function LabModule() {'],
    ['#e2e8f0', '  const [active, setActive] = useState("Web");'],
    ['#a855f7', '  return ('],
    ['#67e8f9', '    <section className="ui-grid">'],
    ['#f472b6', '      <Dashboard mode={active} />'],
    ['#67e8f9', '    </section>'],
    ['#a855f7', '  );'],
    ['#38bdf8', '}'],
  ];

  ctx.font = '17px monospace';
  lines.forEach(([color, text], idx) => {
    ctx.fillStyle = '#64748b';
    ctx.fillText(String(idx + 1).padStart(2, '0'), 16, 68 + idx * 32);
    ctx.fillStyle = color;
    ctx.fillText(text, 52, 68 + idx * 32);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWebDemoTexture() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 380;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 640, 380);
  grad.addColorStop(0, '#31105e');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 380);

  // Tarjetas demo web
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(36, 40, 568, 120);
  ctx.fillRect(36, 185, 270, 150);
  ctx.fillRect(334, 185, 270, 150);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Web App Responsiva · UI/UX', 60, 92);

  ctx.fillStyle = '#67e8f9';
  ctx.font = '17px sans-serif';
  ctx.fillText('HTML5 · CSS3 · JS · React / Vite', 60, 126);

  ctx.fillStyle = '#e9d5ff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Componentes Reutilizables', 56, 222);
  ctx.fillText('Rendimiento y Accesibilidad', 354, 222);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGameScreenTexture() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 432;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 768, 432);
  grad.addColorStop(0, '#1e0b46');
  grad.addColorStop(0.6, '#4c1d95');
  grad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 432);

  // Horizonte de cuadrícula arcade
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 768; x += 48) {
    ctx.beginPath();
    ctx.moveTo(384, 210);
    ctx.lineTo(x, 432);
    ctx.stroke();
  }
  for (let y = 230; y <= 432; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(768, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DEMO VIDEOJUEGO & MÓVIL', 384, 95);

  ctx.fillStyle = '#f0abfc';
  ctx.font = '20px sans-serif';
  ctx.fillText('Controles táctiles, físicas en tiempo real y 60 FPS', 384, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTexture(label, accent = '#c084fc') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = 'rgba(22, 12, 48, 0.92)';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- ILUMINACIÓN MIXTA ---
const hemiLight = new THREE.HemisphereLight('#d8b4fe', '#1e1b4b', 0.85);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight('#f5f3ff', 1.75);
dirLight.position.set(10, 18, 12);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 48;
const shadowExtent = 18;
dirLight.shadow.camera.left = -shadowExtent;
dirLight.shadow.camera.right = shadowExtent;
dirLight.shadow.camera.top = shadowExtent;
dirLight.shadow.camera.bottom = -shadowExtent;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const centerGlowLight = new THREE.PointLight('#a855f7', 16, 18, 1.6);
centerGlowLight.position.set(0, 3.2, 0);
scene.add(centerGlowLight);

// --- MATERIALES COMPARTIDOS ---
const chromeMat = new THREE.MeshStandardMaterial({
  color: '#cbd5e1',
  metalness: 0.85,
  roughness: 0.2,
});

const darkMetalMat = new THREE.MeshStandardMaterial({
  color: '#1e1633',
  metalness: 0.7,
  roughness: 0.35,
});

const glassMat = new THREE.MeshPhysicalMaterial({
  color: '#e9d5ff',
  transparent: true,
  opacity: 0.24,
  roughness: 0.08,
  metalness: 0.1,
  transmission: 0.35,
});

const violetLedMat = new THREE.MeshStandardMaterial({
  color: '#c084fc',
  emissive: '#9333ea',
  emissiveIntensity: 2.2,
  roughness: 0.2,
});

const cyanLedMat = new THREE.MeshStandardMaterial({
  color: '#67e8f9',
  emissive: '#0284c7',
  emissiveIntensity: 2.0,
  roughness: 0.2,
});

// --- REGISTRO DE OBJETOS INTERACTIVOS ---
const interactables = [];
const selectableLights = [];

function registerInteractive(rootObj, infoData, accentLight = null) {
  rootObj.userData.info = infoData;
  if (accentLight) {
    rootObj.userData.accentLight = accentLight;
    selectableLights.push(accentLight);
  }
  rootObj.traverse((child) => {
    if (child.isMesh) {
      child.userData.interactiveRoot = rootObj;
    }
  });
  interactables.push(rootObj);
}

// --- ARQUITECTURA DEL LABORATORIO ---
const floorMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(18.5, 18.5, 0.6, 64),
  new THREE.MeshStandardMaterial({
    map: makeFloorTexture(),
    roughness: 0.24,
    metalness: 0.45,
  })
);
floorMesh.position.y = -0.3;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

// Anillo perimetral luminoso en el piso
const floorRing = new THREE.Mesh(
  new THREE.RingGeometry(16.8, 17.1, 64),
  violetLedMat
);
floorRing.rotation.x = -Math.PI / 2;
floorRing.position.y = 0.02;
scene.add(floorRing);

// Pared curva / arquitectónica posterior y muros laterales
const backWallGroup = new THREE.Group();
backWallGroup.position.set(0, 0, -13.5);

const wallMain = new THREE.Mesh(
  new THREE.BoxGeometry(26, 8.2, 0.5),
  new THREE.MeshStandardMaterial({ color: '#1b1236', roughness: 0.45, metalness: 0.35 })
);
wallMain.position.y = 4.1;
wallMain.castShadow = true;
wallMain.receiveShadow = true;
backWallGroup.add(wallMain);

// Panel de cristal superior
const glassUpper = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 0.14), glassMat);
glassUpper.position.set(0, 6.9, 0.28);
backWallGroup.add(glassUpper);

// Tiras LED arquitectónicas en la pared
for (const x of [-10.5, -5.5, 5.5, 10.5]) {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.6, 0.08), violetLedMat);
  strip.position.set(x, 3.2, 0.3);
  backWallGroup.add(strip);
}

// Pared frontal con el nombre del laboratorio y espacios para logos oficiales
const bannerPanel = new THREE.Mesh(
  new THREE.BoxGeometry(11.5, 4.4, 0.25),
  new THREE.MeshStandardMaterial({
    map: makeWallBannerTexture(),
    roughness: 0.3,
    metalness: 0.15,
  })
);
bannerPanel.position.set(0, 4.3, 0.42);
bannerPanel.castShadow = true;
backWallGroup.add(bannerPanel);

scene.add(backWallGroup);

// Anillo superior decorativo en el techo
const ceilingRing = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.18, 16, 64), violetLedMat);
ceilingRing.rotation.x = Math.PI / 2;
ceilingRing.position.set(0, 8.2, -2.5);
scene.add(ceilingRing);

// --- PLANTAS DECORATIVAS PARA PROFUNDIDAD ---
function createPlant(x, z, scale = 1) {
  const plantGroup = new THREE.Group();
  plantGroup.position.set(x, 0, z);
  plantGroup.scale.setScalar(scale);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.75, 24), chromeMat);
  pot.position.y = 0.375;
  pot.castShadow = true;
  pot.receiveShadow = true;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.08, 20),
    new THREE.MeshStandardMaterial({ color: '#291d18', roughness: 0.9 })
  );
  soil.position.y = 0.72;
  plantGroup.add(soil);

  const leafMat = new THREE.MeshStandardMaterial({
    color: '#22c55e',
    roughness: 0.55,
    metalness: 0.05,
  });

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 6), leafMat);
    leaf.position.set(Math.cos(angle) * 0.28, 1.15, Math.sin(angle) * 0.28);
    leaf.rotation.z = -Math.cos(angle) * 0.45;
    leaf.rotation.x = Math.sin(angle) * 0.45;
    leaf.castShadow = true;
    plantGroup.add(leaf);
  }

  scene.add(plantGroup);
  return plantGroup;
}

createPlant(-13.5, -8.5, 1.15);
createPlant(13.5, -8.5, 1.15);
createPlant(-14.5, 3.5, 1.05);
createPlant(14.5, 3.5, 1.05);

// --- ZONA CENTRAL HOLOGRÁFICA Y TÓTEM INSTITUCIONAL ---
const centerHoloGroup = new THREE.Group();
centerHoloGroup.position.set(0, 0, 1.8);

const holoBase = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.25, 36), darkMetalMat);
holoBase.position.y = 0.125;
holoBase.receiveShadow = true;
centerHoloGroup.add(holoBase);

const holoRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.04, 16, 48), cyanLedMat);
holoRing.rotation.x = Math.PI / 2;
holoRing.position.y = 0.26;
centerHoloGroup.add(holoRing);

const holoGlobe = new THREE.Mesh(
  new THREE.SphereGeometry(0.85, 24, 24),
  new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#6366f1',
    emissiveIntensity: 0.9,
    wireframe: true,
  })
);
holoGlobe.position.y = 1.65;
centerHoloGroup.add(holoGlobe);

const holoCore = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.38, 1),
  new THREE.MeshStandardMaterial({
    color: '#e879f9',
    emissive: '#a855f7',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  })
);
holoCore.position.y = 1.65;
centerHoloGroup.add(holoCore);

scene.add(centerHoloGroup);

// Tótem institucional interactivo al frente
const totemGroup = new THREE.Group();
totemGroup.position.set(0, 0, 7.2);

const totemBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.7, 0.26), darkMetalMat);
totemBody.position.y = 1.35;
totemBody.castShadow = true;
totemGroup.add(totemBody);

const totemTrim = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.3), violetLedMat);
totemTrim.position.y = 2.68;
totemGroup.add(totemTrim);

const totemScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(1.95, 2.15),
  new THREE.MeshStandardMaterial({
    map: makeSignTexture('FICHA TÉCNICA · ISC 3.º A', '#38bdf8'),
    roughness: 0.25,
  })
);
totemScreen.position.set(0, 1.4, -0.14);
totemScreen.rotation.y = Math.PI;
totemGroup.add(totemScreen);

scene.add(totemGroup);
registerInteractive(totemGroup, {
  tag: 'IDENTIDAD INSTITUCIONAL',
  title: 'Ficha Técnica — Katie Elisabeth Córdova',
  subtitle: 'Ingeniería en Sistemas Computacionales · 3.º A',
  body: 'Asignatura: Entorno Virtual Interactivo 3D · Docente: Paloma Gongora Sabido. Haz clic en el botón "ℹ Ficha Técnica" para ver los espacios de logotipos oficiales.',
  highlights: [
    'Espacios reservados para logos de TecNM y del IT Felipe Carrillo Puerto',
    'Recorrido guiado o exploración libre por 3 estaciones especializadas',
  ],
  openInstitutional: true,
});

// --- ESTACIÓN 1: WEB Y FRONTEND ---
const station1 = new THREE.Group();
station1.position.set(-8.5, 0, -2.5);
station1.rotation.y = Math.PI * 0.22;

const sign1 = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, 0.8),
  new THREE.MeshBasicMaterial({ map: makeSignTexture('1. Web y Frontend', '#c084fc'), side: THREE.DoubleSide })
);
sign1.position.set(0, 3.6, -0.4);
station1.add(sign1);

// Escritorio tecnológico moderno
const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 1.7), chromeMat);
deskTop.position.y = 1.05;
deskTop.castShadow = true;
deskTop.receiveShadow = true;
station1.add(deskTop);

for (const lx of [-1.95, 1.95]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 1.45), darkMetalMat);
  leg.position.set(lx, 0.525, 0);
  leg.castShadow = true;
  station1.add(leg);
}

// LED morado debajo del escritorio
const underDeskLed = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.06, 1.4), violetLedMat);
underDeskLed.position.y = 0.95;
station1.add(underDeskLed);

// Torre de PC
const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.9), darkMetalMat);
pcTower.position.set(1.75, 0.48, 0.1);
pcTower.castShadow = true;
station1.add(pcTower);

const pcStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.04), cyanLedMat);
pcStrip.position.set(1.53, 0.5, 0.54);
station1.add(pcStrip);

// Monitor 1: Código
const monCode = new THREE.Mesh(
  new THREE.BoxGeometry(1.75, 1.05, 0.08),
  new THREE.MeshStandardMaterial({ map: makeCodeMonitorTexture(), roughness: 0.2 })
);
monCode.position.set(-0.85, 1.82, -0.35);
monCode.rotation.y = 0.18;
monCode.castShadow = true;
station1.add(monCode);

// Monitor 2: Página web demo
const monDemo = new THREE.Mesh(
  new THREE.BoxGeometry(1.75, 1.05, 0.08),
  new THREE.MeshStandardMaterial({ map: makeWebDemoTexture(), roughness: 0.2 })
);
monDemo.position.set(0.95, 1.82, -0.35);
monDemo.rotation.y = -0.18;
monDemo.castShadow = true;
station1.add(monDemo);

// Paneles flotantes de tecnologías
const techBadges = ['HTML', 'CSS', 'JS', 'Frameworks'];
const floatingTechMeshes = techBadges.map((label, idx) => {
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.34, 0.05),
    new THREE.MeshStandardMaterial({
      map: makeSignTexture(label, idx % 2 === 0 ? '#c084fc' : '#38bdf8'),
      roughness: 0.25,
    })
  );
  badge.position.set(2.45, 1.35 + idx * 0.45, 0.2);
  badge.userData.baseY = badge.position.y;
  badge.userData.phase = idx * 1.1;
  station1.add(badge);
  return badge;
});

const spot1 = new THREE.SpotLight('#c084fc', 22, 14, Math.PI / 5, 0.55, 1.2);
spot1.position.set(-7.5, 6.2, 0.8);
spot1.target = deskTop;
spot1.castShadow = true;
scene.add(spot1);
scene.add(station1);

registerInteractive(
  station1,
  {
    tag: 'ESTACIÓN 1 · FRONTEND',
    title: 'Estación 1 — Web y Frontend',
    subtitle: 'HTML5 · CSS3 · JavaScript · Frameworks Modernos',
    body: 'Estación equipada con doble monitor (entorno de código y vista previa de aplicación web), iluminación morada inferior y paneles flotantes de tecnologías.',
    highlights: [
      'Arquitectura de componentes, diseño responsiva y experiencias interactivas',
      'Integración de interfaces limpias y conectadas a servicios web',
    ],
  },
  spot1
);

// --- ESTACIÓN 2: MÓVIL Y VIDEOJUEGOS ---
const station2 = new THREE.Group();
station2.position.set(0, 0, -7.8);

const sign2 = new THREE.Mesh(
  new THREE.PlaneGeometry(3.5, 0.8),
  new THREE.MeshBasicMaterial({ map: makeSignTexture('2. Móvil y Videojuegos', '#38bdf8'), side: THREE.DoubleSide })
);
sign2.position.set(0, 3.8, -0.5);
station2.add(sign2);

// Plataforma iluminada de la estación 2
const platform2 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.18, 40), darkMetalMat);
platform2.position.y = 0.09;
platform2.receiveShadow = true;
station2.add(platform2);

const ring2 = new THREE.Mesh(new THREE.RingGeometry(3.25, 3.42, 40), cyanLedMat);
ring2.rotation.x = -Math.PI / 2;
ring2.position.y = 0.19;
station2.add(ring2);

// Pedestal 1: Smartphone 3D
const pedMobile = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 1.15, 28), chromeMat);
pedMobile.position.set(-1.5, 0.65, 0.6);
pedMobile.castShadow = true;
station2.add(pedMobile);

const pedMobileLed = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.03, 12, 32), violetLedMat);
pedMobileLed.rotation.x = Math.PI / 2;
pedMobileLed.position.set(-1.5, 1.22, 0.6);
station2.add(pedMobileLed);

const phoneBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.46, 0.9, 0.06),
  new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.2 })
);
phoneBody.position.set(-1.5, 1.85, 0.6);
phoneBody.castShadow = true;
station2.add(phoneBody);

const phoneScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(0.4, 0.8),
  new THREE.MeshStandardMaterial({ map: makeWebDemoTexture(), roughness: 0.15 })
);
phoneScreen.position.set(-1.5, 1.85, 0.635);
station2.add(phoneScreen);

// Pedestal 2: Control de videojuegos
const pedGame = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 1.15, 28), chromeMat);
pedGame.position.set(1.5, 0.65, 0.6);
pedGame.castShadow = true;
station2.add(pedGame);

const pedGameLed = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.03, 12, 32), cyanLedMat);
pedGameLed.rotation.x = Math.PI / 2;
pedGameLed.position.set(1.5, 1.22, 0.6);
station2.add(pedGameLed);

const controllerGroup = new THREE.Group();
controllerGroup.position.set(1.5, 1.82, 0.6);

const ctrlCenter = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.34), darkMetalMat);
ctrlCenter.castShadow = true;
controllerGroup.add(ctrlCenter);

for (const side of [-1, 1]) {
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.46, 16), darkMetalMat);
  grip.position.set(side * 0.34, -0.14, 0.08);
  grip.rotation.x = 0.45;
  grip.rotation.z = -side * 0.25;
  grip.castShadow = true;
  controllerGroup.add(grip);
}

const dpad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.16), cyanLedMat);
dpad.position.set(-0.18, 0.13, 0);
controllerGroup.add(dpad);

for (const [bx, bz] of [
  [0.18, -0.05],
  [0.25, 0.02],
  [0.18, 0.09],
  [0.11, 0.02],
]) {
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), violetLedMat);
  btn.position.set(bx, 0.13, bz);
  controllerGroup.add(btn);
}

station2.add(controllerGroup);

// Pantalla grande de demostración de videojuego
const gameDisplay = new THREE.Mesh(
  new THREE.BoxGeometry(3.2, 1.8, 0.1),
  new THREE.MeshStandardMaterial({ map: makeGameScreenTexture(), roughness: 0.2 })
);
gameDisplay.position.set(0, 2.35, -1.25);
gameDisplay.castShadow = true;
station2.add(gameDisplay);

const spot2 = new THREE.SpotLight('#38bdf8', 22, 15, Math.PI / 4.5, 0.55, 1.2);
spot2.position.set(0, 6.6, -4.5);
spot2.target = platform2;
spot2.castShadow = true;
scene.add(spot2);
scene.add(station2);

registerInteractive(
  station2,
  {
    tag: 'ESTACIÓN 2 · MÓVIL Y GAMING',
    title: 'Estación 2 — Móvil y Videojuegos',
    subtitle: 'Aplicaciones Móviles · Mecánicas, Físicas y Tiempo Real',
    body: 'Exhibición con dos pedestales iluminados (smartphone y control de videojuegos) acompañada de pantalla de demostración interactiva.',
    highlights: [
      'Diseño de interfaces móviles y adaptabilidad a distintos formatos',
      'Bucles de juego, animaciones continuas y respuesta a controles',
    ],
  },
  spot2
);

// --- ESTACIÓN 3: BACKEND Y BASES DE DATOS ---
const station3 = new THREE.Group();
station3.position.set(8.5, 0, -2.5);
station3.rotation.y = -Math.PI * 0.22;

const sign3 = new THREE.Mesh(
  new THREE.PlaneGeometry(3.6, 0.8),
  new THREE.MeshBasicMaterial({ map: makeSignTexture('3. Backend y Bases de Datos', '#a855f7'), side: THREE.DoubleSide })
);
sign3.position.set(0, 3.8, -0.3);
station3.add(sign3);

const platform3 = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.3, 0.18, 40), darkMetalMat);
platform3.position.y = 0.09;
platform3.receiveShadow = true;
station3.add(platform3);

const serverActivityLights = [];
for (const rx of [-1.45, -0.45]) {
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 0.85), darkMetalMat);
  rack.position.set(rx, 1.35, -0.2);
  rack.castShadow = true;
  rack.receiveShadow = true;
  station3.add(rack);

  // Luces LED de actividad en cada rack
  for (let row = 0; row < 6; row++) {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.05, 0.04),
      row % 2 === 0 ? cyanLedMat.clone() : violetLedMat.clone()
    );
    led.position.set(rx, 0.55 + row * 0.3, 0.24);
    led.userData.phase = row * 0.9 + (rx < 0 ? 0 : 1.5);
    station3.add(led);
    serverActivityLights.push(led);
  }
}

// Cilindros holográficos que representan bases de datos
const dbCylinders = [];
for (let i = 0; i < 3; i++) {
  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.34, 28),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#3b82f6',
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.72,
      roughness: 0.2,
    })
  );
  cyl.position.set(1.15, 0.85 + i * 0.62, 0.1);
  cyl.userData.baseY = cyl.position.y;
  cyl.userData.phase = i * 1.2;
  station3.add(cyl);
  dbCylinders.push(cyl);
}

// Líneas luminosas y paquetes que recorren las conexiones
const flowPackets = [];
const pktGeo = new THREE.SphereGeometry(0.08, 12, 12);
for (let i = 0; i < 6; i++) {
  const pkt = new THREE.Mesh(pktGeo, i % 2 === 0 ? cyanLedMat : violetLedMat);
  pkt.userData.offset = i / 6;
  station3.add(pkt);
  flowPackets.push(pkt);
}

const spot3 = new THREE.SpotLight('#a855f7', 22, 15, Math.PI / 5, 0.55, 1.2);
spot3.position.set(7.5, 6.4, 0.8);
spot3.target = platform3;
spot3.castShadow = true;
scene.add(spot3);
scene.add(station3);

registerInteractive(
  station3,
  {
    tag: 'ESTACIÓN 3 · BACKEND Y BD',
    title: 'Estación 3 — Backend y Bases de Datos',
    subtitle: 'Servidores · APIs · Persistencia · Arquitectura',
    body: 'Racks tecnológicos con indicadores de actividad, cilindros de base de datos y flujo animado de peticiones entre capas.',
    highlights: [
      'Diseño de APIs, lógica de servidor y seguridad de datos',
      'Modelado relacional y no relacional con alta disponibilidad',
    ],
  },
  spot3
);

// --- PARTÍCULAS AMBIENTALES DISCRETAS ---
const particleCount = 160;
const particlePositions = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  const radius = 2 + Math.random() * 14;
  const angle = Math.random() * Math.PI * 2;
  particlePositions[i * 3] = Math.cos(angle) * radius;
  particlePositions[i * 3 + 1] = 0.6 + Math.random() * 6.5;
  particlePositions[i * 3 + 2] = Math.sin(angle) * radius - 2;
}
const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
const particlePoints = new THREE.Points(
  particleGeo,
  new THREE.PointsMaterial({
    color: '#d8b4fe',
    size: 0.08,
    transparent: true,
    opacity: 0.65,
  })
);
scene.add(particlePoints);

// --- TARJETAS E INTERACCIÓN ---
function openInfoCard(data) {
  if (data.openInstitutional) {
    instCard.classList.remove('hidden');
    return;
  }
  cardTag.textContent = data.tag || 'INFORMACIÓN';
  cardTitle.textContent = data.title || '';
  cardSubtitle.textContent = data.subtitle || '';
  cardBody.textContent = data.body || '';
  cardHighlights.innerHTML = '';
  (data.highlights || []).forEach((item) => {
    const li = document.createElement('li');
    li.textContent = item;
    cardHighlights.appendChild(li);
  });
  infoCard.classList.remove('hidden');
}

function highlightStationLight(targetLight) {
  selectableLights.forEach((light) => {
    light.intensity = light === targetLight ? 32 : 17;
  });
}

closeCardBtn.addEventListener('click', () => infoCard.classList.add('hidden'));
closeInstBtn.addEventListener('click', () => instCard.classList.add('hidden'));
btnInfo.addEventListener('click', () => instCard.classList.toggle('hidden'));
btnSound.addEventListener('click', toggleSound);

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

// --- NAVEGACIÓN DUAL (EXPLORACIÓN LIBRE + RECORRIDO GUIADO) ---
const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Escape') {
    infoCard.classList.add('hidden');
    instCard.classList.add('hidden');
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

let tourActive = false;
let tourPaused = false;
let tourElapsed = 0;
let lastShownStationIndex = -1;

const tourStops = [
  {
    name: 'Estación 1 · Web y Frontend',
    pos: new THREE.Vector3(-4.2, 2.5, 1.8),
    target: new THREE.Vector3(-8.5, 1.65, -2.5),
    light: spot1,
    info: interactables.find((g) => g === station1).userData.info,
  },
  {
    name: 'Estación 2 · Móvil y Videojuegos',
    pos: new THREE.Vector3(0, 2.8, -2.2),
    target: new THREE.Vector3(0, 1.75, -7.8),
    light: spot2,
    info: interactables.find((g) => g === station2).userData.info,
  },
  {
    name: 'Estación 3 · Backend y Bases de Datos',
    pos: new THREE.Vector3(4.2, 2.6, 1.8),
    target: new THREE.Vector3(8.5, 1.65, -2.5),
    light: spot3,
    info: interactables.find((g) => g === station3).userData.info,
  },
];

function activateFreeMode() {
  tourActive = false;
  tourPaused = false;
  controls.enabled = true;
  btnFree.classList.add('active');
  btnTour.classList.remove('active');
  tourControls.classList.add('hidden');
  btnTourPause.textContent = '⏸ Pausar';
  highlightStationLight(null);
}

function startTourMode() {
  tourActive = true;
  tourPaused = false;
  tourElapsed = 0;
  lastShownStationIndex = -1;
  controls.enabled = false;
  btnTour.classList.add('active');
  btnFree.classList.remove('active');
  tourControls.classList.remove('hidden');
  btnTourPause.textContent = '⏸ Pausar';
}

function toggleTourPause() {
  if (!tourActive) return;
  tourPaused = !tourPaused;
  btnTourPause.textContent = tourPaused ? '▶ Continuar' : '⏸ Pausar';
}

btnFree.addEventListener('click', activateFreeMode);
btnTour.addEventListener('click', startTourMode);
btnTourPause.addEventListener('click', toggleTourPause);
btnTourExit.addEventListener('click', activateFreeMode);

// --- RAYCASTING (HOVER + CLIC) ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hoveredGroup = null;

function setPointerFromEvent(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

renderer.domElement.addEventListener('pointermove', (e) => {
  setPointerFromEvent(e);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, true);
  hoveredGroup = hits.length ? hits[0].object.userData.interactiveRoot : null;

  const isHovering = Boolean(hoveredGroup);
  renderer.domElement.style.cursor = isHovering ? 'pointer' : 'grab';
  reticleEl.classList.toggle('hovering', isHovering);
  promptEl.classList.toggle('hidden', !isHovering);
  if (isHovering && hoveredGroup.userData.info?.title) {
    promptEl.textContent = `Clic: ${hoveredGroup.userData.info.title}`;
  }
});

renderer.domElement.addEventListener('click', (e) => {
  setPointerFromEvent(e);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, true);
  if (hits.length) {
    const root = hits[0].object.userData.interactiveRoot;
    if (root?.userData?.info) {
      openInfoCard(root.userData.info);
      if (root.userData.accentLight) {
        highlightStationLight(root.userData.accentLight);
      }
    }
  }
});

// --- MINIMAPA ---
function drawMinimap() {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  minimapCtx.clearRect(0, 0, w, h);

  const toMapX = (wx) => w * 0.5 + (wx / 17) * (w * 0.42);
  const toMapY = (wz) => h * 0.58 + (wz / 16) * (h * 0.36);

  // Contorno del laboratorio
  minimapCtx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
  minimapCtx.lineWidth = 1.5;
  minimapCtx.strokeRect(10, 10, w - 20, h - 20);

  // Estaciones
  const spots = [
    { x: -8.5, z: -2.5, color: '#c084fc' },
    { x: 0, z: -7.8, color: '#38bdf8' },
    { x: 8.5, z: -2.5, color: '#a855f7' },
  ];
  spots.forEach((s) => {
    minimapCtx.fillStyle = s.color;
    minimapCtx.beginPath();
    minimapCtx.arc(toMapX(s.x), toMapY(s.z), 5, 0, Math.PI * 2);
    minimapCtx.fill();
  });

  // Posición de la cámara
  minimapCtx.fillStyle = '#ffffff';
  minimapCtx.beginPath();
  minimapCtx.arc(toMapX(camera.position.x), toMapY(camera.position.z), 4, 0, Math.PI * 2);
  minimapCtx.fill();
}

function updateStationIndicator() {
  const px = camera.position.x;
  const pz = camera.position.z;
  if (pz < -4.2 && Math.abs(px) < 5.5) {
    stationLabelEl.textContent = 'Estación 2 · Móvil y Videojuegos';
  } else if (px < -4.2) {
    stationLabelEl.textContent = 'Estación 1 · Web y Frontend';
  } else if (px > 4.2) {
    stationLabelEl.textContent = 'Estación 3 · Backend y Bases de Datos';
  } else {
    stationLabelEl.textContent = 'Zona Central · Bienvenida';
  }
}

// --- BUCLE PRINCIPAL ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();

  // 1. Animaciones matemáticas continuas
  holoGlobe.rotation.y = t * 0.55;
  holoGlobe.position.y = 1.65 + Math.sin(t * 1.8) * 0.08;
  holoCore.rotation.y = -t * 1.1;
  holoCore.rotation.x = Math.cos(t * 0.9) * 0.4;
  ceilingRing.rotation.z = t * 0.12;

  centerGlowLight.intensity = 15 + Math.sin(t * 2.4) * 3.5;

  floatingTechMeshes.forEach((badge) => {
    badge.position.y = badge.userData.baseY + Math.sin(t * 2.2 + badge.userData.phase) * 0.06;
  });

  phoneBody.position.y = 1.85 + Math.sin(t * 2.1) * 0.06;
  phoneScreen.position.y = phoneBody.position.y;
  controllerGroup.rotation.y = Math.sin(t * 1.2) * 0.25;
  controllerGroup.position.y = 1.82 + Math.cos(t * 2.0) * 0.05;

  serverActivityLights.forEach((led) => {
    const pulse = (Math.sin(t * 5.0 + led.userData.phase) + 1) * 0.5;
    led.material.emissiveIntensity = 0.8 + pulse * 2.2;
  });

  dbCylinders.forEach((cyl) => {
    cyl.position.y = cyl.userData.baseY + Math.sin(t * 2.3 + cyl.userData.phase) * 0.07;
    cyl.rotation.y = t * 0.65;
  });

  flowPackets.forEach((pkt) => {
    const u = (t * 0.35 + pkt.userData.offset) % 1;
    const angle = u * Math.PI * 2;
    pkt.position.set(
      Math.cos(angle) * 1.35,
      0.55 + u * 1.9,
      Math.sin(angle) * 1.35 + 0.1
    );
  });

  particlePoints.rotation.y = t * 0.03;

  // Resaltado sutil al pasar el cursor
  interactables.forEach((group) => {
    const targetScale = group === hoveredGroup ? 1.025 : 1.0;
    group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.14);
  });

  // 2. Navegación dual
  if (tourActive) {
    if (!tourPaused) {
      tourElapsed += dt;
    }
    const segmentDuration = 5.2;
    const totalDuration = segmentDuration * tourStops.length;
    const wrapped = tourElapsed % totalDuration;
    const idx = Math.floor(wrapped / segmentDuration);
    const nextIdx = (idx + 1) % tourStops.length;
    const alpha = (wrapped % segmentDuration) / segmentDuration;
    const smooth = alpha * alpha * (3 - 2 * alpha);

    camera.position.lerpVectors(tourStops[idx].pos, tourStops[nextIdx].pos, smooth);
    controls.target.lerpVectors(tourStops[idx].target, tourStops[nextIdx].target, smooth);
    stationLabelEl.textContent = `Recorrido: ${tourStops[idx].name}`;

    if (idx !== lastShownStationIndex && alpha > 0.25) {
      lastShownStationIndex = idx;
      highlightStationLight(tourStops[idx].light);
      openInfoCard(tourStops[idx].info);
    }
  } else {
    const moveSpeed = 6.2 * dt;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 0) forward.normalize();

    const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();
    const deltaMove = new THREE.Vector3();

    if (keys.has('KeyW') || keys.has('ArrowUp')) deltaMove.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) deltaMove.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) deltaMove.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) deltaMove.sub(right);

    if (deltaMove.lengthSq() > 0) {
      deltaMove.normalize().multiplyScalar(moveSpeed);
      const nextPos = camera.position.clone().add(deltaMove);
      // Colisiones básicas con límites del laboratorio
      const radialDist = Math.hypot(nextPos.x, nextPos.z + 2);
      if (radialDist < 15.2 && nextPos.z > -11.5 && nextPos.z < 14.5) {
        camera.position.copy(nextPos);
        controls.target.add(deltaMove);
      }
    }

    controls.update();
    updateStationIndicator();
  }

  drawMinimap();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();