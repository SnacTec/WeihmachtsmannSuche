import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import { makeReindeer, makeSleigh, animateReindeer, animateSanta, makeGlowTexture, makeGift, GIFT_COLORS } from './models.js';

const $ = id => document.getElementById(id);
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
document.querySelectorAll('.app-version').forEach(el => el.textContent = APP_VERSION);
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Einstellungen ----------
const defaults = { delay: 7, size: 1.3, flight: 55, fov: 65, sound: true, voice: true };
const cfg = Object.assign({}, defaults);
try { Object.assign(cfg, JSON.parse(localStorage.getItem('wmd-cfg2') || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem('wmd-cfg2', JSON.stringify(cfg)); } catch (e) {} };
function bindSetting(id, key, fmt) {
  const el = $(id), val = $('val' + id.slice(3));
  if (el.type === 'checkbox') { el.checked = cfg[key]; el.onchange = () => { cfg[key] = el.checked; save(); }; return; }
  el.value = cfg[key];
  const upd = () => { cfg[key] = parseFloat(el.value); val.textContent = fmt(cfg[key]); save(); };
  el.oninput = upd; upd();
}
bindSetting('setDelay', 'delay', v => v + ' s');
bindSetting('setSize', 'size', v => v.toFixed(1) + '×');
bindSetting('setFlight', 'flight', v => v + ' s');
bindSetting('setFov', 'fov', v => v + '°');
bindSetting('setSound', 'sound');
bindSetting('setVoice', 'voice');
let taps = [];
$('title').addEventListener('click', () => {
  const now = performance.now();
  taps = taps.filter(t => now - t < 800); taps.push(now);
  if (taps.length >= 3) { taps = []; $('settings').classList.remove('hidden'); }
});
$('closeSettings').onclick = () => $('settings').classList.add('hidden');

// ---------- Renderer / Szene ----------
const glCanvas = $('gl'), hud = $('hud2d'), hctx = hud.getContext('2d');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.body.innerHTML = '<p style="padding:30px;font:18px sans-serif;color:#fff">Dieses Gerät unterstützt leider kein 3D (WebGL).</p>';
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.add(new THREE.HemisphereLight(0xd0e0ff, 0x4a3a2e, 1.8));
const moon = new THREE.DirectionalLight(0xe6eeff, 2.3); moon.position.set(-0.4, 1, 0.3); scene.add(moon);
const rim = new THREE.DirectionalLight(0x9fc0ff, 1.0); rim.position.set(0.5, 0.3, -1); scene.add(rim);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 5000);
scene.add(camera);

let W = 0, H = 0, DPR = 1;
function resize() {
  W = window.innerWidth; H = window.innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setSize(W, H, false);
  hud.width = W * DPR; hud.height = H * DPR; hctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  camera.aspect = W / H;
  updateFov();
}
function updateFov() {
  // cfg.fov gilt für die längere Bildschirmseite
  const long = Math.max(W, H), f = long / (2 * Math.tan(cfg.fov * DEG / 2));
  camera.fov = 2 * Math.atan(H / (2 * f)) / DEG;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// Sternenhimmel (nur wenn keine Kamera verfügbar ist)
const starGeo = new THREE.BufferGeometry(), starPos = [];
for (let i = 0; i < 1200; i++) {
  const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.05 - 0.05, Math.random() * 2 - 1).normalize().multiplyScalar(2000);
  starPos.push(v.x, v.y, v.z);
}
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.85 }));
stars.visible = false; scene.add(stars);

// ---------- Gespann ----------
const glowTex = makeGlowTexture();
const team = new THREE.Group(); team.visible = false; scene.add(team);
const sleigh = makeSleigh(glowTex); team.add(sleigh);
const deer = [];
const PAIRS = 4, FIRST = 3.6, GAP = 2.35, SIDE = 0.62;
for (let i = 0; i < PAIRS; i++) for (const side of [-1, 1]) {
  const d = makeReindeer(false, glowTex); team.add(d);
  deer.push({ obj: d, ahead: FIRST + i * GAP, side: side * SIDE, q: new THREE.Quaternion() });
}
const rudolph = makeReindeer(true, glowTex); team.add(rudolph);
deer.push({ obj: rudolph, ahead: FIRST + PAIRS * GAP + 0.3, side: 0, q: new THREE.Quaternion() });
const sleighQ = new THREE.Quaternion();

// Leuchtpunkte, damit man ihn auch aus großer Entfernung sieht
const farGlowGold = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd890, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
const farGlowRed = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
team.add(farGlowGold, farGlowRed);

// Zügel
const reinGeo = new THREE.BufferGeometry();
const reinPos = new Float32Array(deer.length * 2 * 3 * 6);
reinGeo.setAttribute('position', new THREE.BufferAttribute(reinPos, 3));
const reins = new THREE.LineSegments(reinGeo, new THREE.LineBasicMaterial({ color: 0x2a160c }));
reins.frustumCulled = false; team.add(reins);

// ---------- Glitzer-Partikel ----------
const MAXP = 1600;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pSize = new Float32Array(MAXP), pAlpha = new Float32Array(MAXP);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));
const pMat = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 500 } },
  vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
    void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(aSize*uScale/-mv.z, 1.5, 64.0); }`,
  fragmentShader: `varying vec3 vC; varying float vA;
    void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p);
    float core=smoothstep(0.5,0.0,d); core*=core;
    float cross=max(0.0,1.0-abs(p.x)*14.0)*max(0.0,1.0-abs(p.y)*2.2)+max(0.0,1.0-abs(p.y)*14.0)*max(0.0,1.0-abs(p.x)*2.2);
    float a=(core+cross*0.6)*vA; if(a<0.01) discard; gl_FragColor=vec4(vC*a,a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
});
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);
const parts = [];
function emit(pos, n, spread, speed) {
  for (let i = 0; i < n && parts.length < MAXP; i++) {
    const r = Math.random(), col = r < 0.75 ? [1, 0.82, 0.45] : r < 0.88 ? [1, 1, 1] : [0.6, 0.8, 1];
    parts.push({
      p: pos.clone().add(new THREE.Vector3((Math.random() - .5) * spread, (Math.random() - .5) * spread, (Math.random() - .5) * spread)),
      v: new THREE.Vector3((Math.random() - .5) * speed, (Math.random() - .5) * speed - 0.3, (Math.random() - .5) * speed),
      life: 0, max: 1.2 + Math.random() * 1.8, size: 0.08 + Math.random() * 0.22, col
    });
  }
}
function updateParticles(dt) {
  let n = 0;
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.life += dt;
    if (q.life > q.max) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    q.v.multiplyScalar(0.98); q.v.y -= 0.25 * dt; q.p.addScaledVector(q.v, dt);
  }
  for (const q of parts) {
    const a = 1 - q.life / q.max, tw = 0.6 + 0.4 * Math.sin(q.life * 20 + q.size * 100);
    pPos[n * 3] = q.p.x; pPos[n * 3 + 1] = q.p.y; pPos[n * 3 + 2] = q.p.z;
    pCol[n * 3] = q.col[0]; pCol[n * 3 + 1] = q.col[1]; pCol[n * 3 + 2] = q.col[2];
    pSize[n] = q.size * (0.5 + a); pAlpha[n] = a * tw; n++;
  }
  pGeo.setDrawRange(0, n);
  for (const k of ['position', 'aColor', 'aSize', 'aAlpha']) pGeo.attributes[k].needsUpdate = true;
  pMat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * DEG / 2));
}

// ---------- Ausrichtung des Handys ----------
// Sensor-Welt: x = Osten, y = Norden, z = oben. three.js-Welt: x = Osten, y = oben, z = Süden.
function matFromEuler(a, b, g) {
  const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  return [cA * cG - sA * sB * sG, -cB * sA, cA * sG + cG * sA * sB,
          cG * sA + cA * sB * sG, cA * cB, sA * sG - cA * cG * sB,
          -cB * sG, sB, cB * cG];
}
let targetR = matFromEuler(0, 105 * DEG, 0), R = targetR.slice();
let haveSensor = false, dragMode = false, yaw = 0, pitch = 25 * DEG;
function onOrient(e) {
  if (e.beta == null || e.gamma == null) return;
  haveSensor = true;
  targetR = matFromEuler((e.alpha || 0) * DEG, e.beta * DEG, e.gamma * DEG);
}
function orthonormalize(m) {
  const n = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  let x = n([m[0], m[3], m[6]]), y = [m[1], m[4], m[7]];
  const d = x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  y = n([y[0] - d * x[0], y[1] - d * x[1], y[2] - d * x[2]]);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
let dragging = false, lx = 0, ly = 0;
glCanvas.addEventListener('pointerdown', e => { if (dragMode) { dragging = true; lx = e.clientX; ly = e.clientY; } });
window.addEventListener('pointermove', e => {
  if (!dragging) return;
  const f = H / (2 * Math.tan(camera.fov * DEG / 2));
  yaw -= (e.clientX - lx) / f; pitch = clamp(pitch + (e.clientY - ly) / f, -80 * DEG, 85 * DEG);
  lx = e.clientX; ly = e.clientY;
});
window.addEventListener('pointerup', () => dragging = false);
function screenAngle() {
  if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle * DEG;
  return (window.orientation || 0) * DEG;
}
const toThree = (x, y, z) => new THREE.Vector3(x, z, -y);
const _m4 = new THREE.Matrix4();
function updateCamera(dt) {
  if (dragMode && !haveSensor) targetR = matFromEuler(-yaw, 90 * DEG + pitch, 0);
  const k = haveSensor ? Math.min(1, dt * 14) : 1;
  for (let i = 0; i < 9; i++) R[i] += (targetR[i] - R[i]) * k;
  R = orthonormalize(R);
  const dx = toThree(R[0], R[3], R[6]), dy = toThree(R[1], R[4], R[7]), dz = toThree(R[2], R[5], R[8]);
  const th = screenAngle(), c = Math.cos(th), s = Math.sin(th);
  const sx = dx.clone().multiplyScalar(c).addScaledVector(dy, -s);
  const sy = dx.clone().multiplyScalar(s).addScaledVector(dy, c);
  _m4.makeBasis(sx, sy, dz);
  camera.quaternion.setFromRotationMatrix(_m4);
  camera.updateMatrixWorld();
}
function cameraDir() { return new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); }

// ---------- Audio ----------
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function beep(freq, dur, vol = 0.08, type = 'square') {
  if (!cfg.sound) return; const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function bell(vol) {
  if (!cfg.sound || vol < 0.001) return; const a = audio(); if (!a) return;
  const t = a.currentTime + Math.random() * 0.03, f0 = 2300 + Math.random() * 900;
  [1, 2.76, 5.4].forEach((m, i) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = f0 * m;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * [1, 0.4, 0.15][i], t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35 / (i + 1));
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.4);
  });
}
function chime() { [1318, 1568, 2093, 2637].forEach((f, i) => setTimeout(() => beep(f, 0.5, 0.07, 'sine'), i * 110)); }
function say(text) {
  if (!cfg.voice || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE'; u.pitch = 0.2; u.rate = 0.8;
    const vs = speechSynthesis.getVoices();
    const v = vs.find(v => /^de/i.test(v.lang) && /male|mann|Yannick|Markus|Hans|Stefan|Martin|Viktor/i.test(v.name)) || vs.find(v => /^de/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) {}
}

// ---------- Flugbahn ----------
let path = null; // { curve, L, sTab, tTab, Tsim }
const pathMarks = {};
function buildPath() {
  const dir = cameraDir();
  let az = Math.atan2(dir.x, -dir.z), el = Math.asin(clamp(dir.y, -1, 1));
  el = clamp(el, 8 * DEG, 40 * DEG);
  const a = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const f = new THREE.Vector3(Math.sin(az), 0, -Math.cos(az)), up = new THREE.Vector3(0, 1, 0);
  const r = new THREE.Vector3().crossVectors(f, up);
  const C = a.clone().multiplyScalar(40);
  const L = (x, y, z) => C.clone().addScaledVector(r, x * 0.75).addScaledVector(f, y * 0.7).addScaledVector(up, z * 0.8);
  const A = (x, z, d) => a.clone().multiplyScalar(d).addScaledVector(r, x).addScaledVector(up, z);
  const far = (dAz, dEl, d) => new THREE.Vector3(Math.sin(az + dAz) * Math.cos(el + dEl), Math.sin(el + dEl), -Math.cos(az + dAz) * Math.cos(el + dEl)).multiplyScalar(d);
  const pts = [
    far(0, 2 * DEG, 650), far(-1 * DEG, 1 * DEG, 330),
    L(-6, 30, 6), L(-26, 10, 2), L(-22, -12, -4), L(8, -16, -5), L(36, -6, 0), L(38, 24, 6), L(8, 40, 9),
    L(-30, 30, 5), L(-42, 2, 0), L(-24, -14, -4), L(14, -16, -4), L(42, 0, 4),
    // Finale: weit hinaus, dann frontal auf den Betrachter zu …
    L(44, 50, 8), L(10, 85, 10), A(0, 0, 60), A(0, 0, 32), A(0, 0, 19),
    // … kurz davor in einer steigenden Kurve hochziehen, abdrehen und nach oben im Himmel verschwinden
    A(1, 2.5, 15), A(4, 6, 15), A(6, 10, 19), far(13 * DEG, 10 * DEG, 45), far(15 * DEG, 12 * DEG, 110),
    far(16 * DEG, 13 * DEG, 300), far(16 * DEG, 14 * DEG, 800), far(16 * DEG, 14 * DEG, 1400)
  ];
  pathMarks.final = pts.length; // nur informativ
  for (const p of pts) p.y = Math.max(p.y, 4);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 6000;
  const Ltot = curve.getLength();
  // Geschwindigkeit: nah langsam, in der Ferne schnell
  const sTab = [0], tTab = [0];
  let s = 0, t = 0;
  const tmp = new THREE.Vector3();
  while (s < Ltot) {
    curve.getPointAt(Math.min(1, s / Ltot), tmp);
    const v = 10 + 0.45 * Math.max(0, tmp.length() - 55);
    s += v * 0.02; t += 0.02; sTab.push(Math.min(s, Ltot)); tTab.push(t);
  }
  path = { curve, L: Ltot, sTab, tTab, Tsim: t };
}
function sAtTime(treal) {
  const ts = clamp(treal / cfg.flight, 0, 1) * path.Tsim, i = Math.min(path.tTab.length - 2, Math.floor(ts / 0.02));
  const k = clamp((ts - path.tTab[i]) / 0.02, 0, 1);
  return path.sTab[i] + (path.sTab[i + 1] - path.sTab[i]) * k;
}
const _up = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _q = new THREE.Quaternion();
// Position + Ausrichtung (mit Schräglage in Kurven) an Bogenlänge s
function poseAt(s, speed, outPos, outQ) {
  const L = path.L, u = clamp(s / L, 0, 1), ds = 2;
  path.curve.getPointAt(u, outPos);
  path.curve.getTangentAt(u, _z);
  path.curve.getTangentAt(clamp((s - ds) / L, 0, 1), _t1);
  path.curve.getTangentAt(clamp((s + ds) / L, 0, 1), _t2);
  _x.crossVectors(_up, _z).normalize();
  _y.crossVectors(_z, _x);
  const curv = _t2.sub(_t1).divideScalar(2 * ds);
  const aLat = speed * speed * curv.dot(_x);
  const bank = -clamp(Math.atan(aLat / 9.81), -0.55, 0.55);
  const c = Math.cos(bank), sn = Math.sin(bank);
  const xb = _x.clone().multiplyScalar(c).addScaledVector(_y, sn);
  const yb = _x.clone().multiplyScalar(-sn).addScaledVector(_y, c);
  _m4.makeBasis(xb, yb, _z);
  outQ.setFromRotationMatrix(_m4);
}

// ---------- Ablauf ----------
let state = 'idle', scanStart = 0, flyStart = 0, lastBeep = 0, nextJingle = 0, saidHo = false, saidBye = false;
let cameraOk = false, prevS = 0, flightTime = 0;
const statusEl = $('status'), subEl = $('sub'), hintEl = $('hint'), btn = $('searchBtn'), prog = $('progress');

$('startBtn').onclick = async () => {
  audio();
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') await DeviceOrientationEvent.requestPermission();
  } catch (e) {}
  window.addEventListener('deviceorientation', onOrient, true);
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    const v = $('video'); v.srcObject = stream; await v.play().catch(() => {});
    cameraOk = true;
  } catch (e) { cameraOk = false; $('video').classList.add('hidden'); }
  stars.visible = !cameraOk;
  if (!cameraOk) { renderer.setClearColor(0x050c22, 1); document.body.classList.add('nocam'); }
  try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) {}
  $('intro').classList.add('hidden'); $('hud').classList.remove('hidden');
  chime();
  setTimeout(() => { if (!haveSensor) { dragMode = true; if (!cameraOk) hintEl.dataset.info = 'Kein Bewegungssensor – zum Umsehen wischen'; } }, 1200);
};
btn.onclick = () => { if (state === 'idle' || state === 'done') startScan(); };

function startScan() {
  audio();
  state = 'scanning'; scanStart = performance.now(); lastBeep = 0;
  btn.classList.add('hidden'); prog.classList.remove('hidden');
  statusEl.classList.remove('found'); statusEl.style.color = '';
}
const scanMessages = [[0, 'Kalibriere Antenne …'], [0.15, 'Suche magische Signale …'], [0.35, 'Rentier-Spuren erkannt!'],
  [0.55, 'Signal von Rudolphs Nase empfangen!'], [0.75, 'Weihnachtsmann kommt näher …'], [0.92, 'Gleich … nicht bewegen!']];
function updateScan(now) {
  const p = Math.min(1, (now - scanStart) / (cfg.delay * 1000));
  prog.firstElementChild.style.width = (p * 100).toFixed(1) + '%';
  let msg = scanMessages[0][1];
  for (const [t, m] of scanMessages) if (p >= t) msg = m;
  statusEl.textContent = msg;
  const km = Math.max(0, (1 - p) * 120);
  subEl.textContent = `Entfernung: ${km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km'} · Signal ${Math.round(20 + p * 79)}%`;
  if (now - lastBeep > 900 - 780 * p) { lastBeep = now; beep(900 + p * 900, 0.07, 0.06); }
  if (p >= 1) startFlight(now);
}
function startFlight(now) {
  state = 'flying'; flyStart = now; prog.classList.add('hidden');
  buildPath(); prevS = 0; saidHo = false; saidBye = false;
  team.visible = true; team.scale.setScalar(1); team.userData.vanished = false; team.children.forEach(c => c.visible = true);
  giftsDropped = 0; lastGift = now; prevSleigh.set(0, 0, 0);
  statusEl.textContent = '🎅 WEIHNACHTSMANN GEORTET! 🎅'; statusEl.classList.add('found'); subEl.textContent = '';
  chime();
  if (navigator.vibrate) navigator.vibrate([120, 60, 120, 60, 300]);
  nextJingle = now + 400;
  // sofort richtig platzieren
  placeTeam(0, 0, true);
}
function finish() {
  state = 'done'; team.visible = false;
  statusEl.textContent = 'Der Weihnachtsmann ist weitergeflogen! 🎄'; statusEl.classList.remove('found'); statusEl.style.color = '#ffd76a';
  subEl.textContent = 'Er hat dich gesehen – sei schön brav!';
  btn.textContent = '🔍 Nochmal suchen'; btn.classList.remove('hidden');
}

const _p = new THREE.Vector3(), _hand = new THREE.Vector3(), _ring = new THREE.Vector3();
function placeTeam(t, dt, snap) {
  const s = sAtTime(t), speed = dt > 0 ? (s - prevS) / dt : 11;
  prevS = s;
  const sc = cfg.size;
  poseAt(s, speed, _p, _q);
  sleigh.position.copy(_p); sleigh.scale.setScalar(sc);
  if (dt > 0 && prevSleigh.lengthSq() > 0) sleighVel.subVectors(_p, prevSleigh).divideScalar(dt);
  prevSleigh.copy(_p);
  if (snap) sleighQ.copy(_q); else sleighQ.slerp(_q, Math.min(1, dt * 6));
  sleigh.quaternion.copy(sleighQ);
  for (const d of deer) {
    poseAt(s + d.ahead * sc, speed, _p, _q);
    if (snap) d.q.copy(_q); else d.q.slerp(_q, Math.min(1, dt * 6));
    d.obj.quaternion.copy(d.q);
    d.obj.position.copy(_p).add(new THREE.Vector3(d.side * sc, 0.45 * sc, 0).applyQuaternion(d.q));
    d.obj.scale.setScalar(1.05 * sc);
  }
  team.updateMatrixWorld(true);
  // Zügel: von den Händen zu jedem Rentier
  const hands = sleigh.userData.santa.userData.hands;
  let n = 0;
  deer.forEach((d, i) => {
    sleigh.userData.santa.localToWorld(_hand.copy(hands[d.side < 0 ? 0 : 1]));
    d.obj.localToWorld(_ring.set(0, 0.38, 0.2));
    reinPos.set([_hand.x, _hand.y, _hand.z, _ring.x, _ring.y, _ring.z], n); n += 6;
  });
  reinGeo.setDrawRange(0, n / 3);
  reinGeo.attributes.position.needsUpdate = true;
  // Leuchtpunkte für große Entfernung
  const dist = sleigh.position.length();
  const fade = clamp((dist - 70) / 120, 0, 1);
  farGlowGold.position.copy(sleigh.position); farGlowGold.scale.setScalar(4 + dist * 0.025);
  farGlowGold.material.opacity = 0.15 + 0.85 * fade;
  rudolph.userData.nose.getWorldPosition(farGlowRed.position);
  farGlowRed.scale.setScalar(1 + dist * 0.012); farGlowRed.material.opacity = fade;
  return dist;
}

function updateFlight(now, dt) {
  const t = (now - flyStart) / 1000;
  if (t > 3 && statusEl.classList.contains('found')) { statusEl.classList.remove('found'); statusEl.textContent = ''; }
  if (t >= cfg.flight) return finish();
  const dist = placeTeam(t, dt, false);
  const at = now / 1000;
  for (const d of deer) animateReindeer(d.obj, at);
  animateSanta(sleigh.userData.santa, at);
  // Glitzerspur hinter den Kufen
  const rate = Math.round(120 * dt * 60 / 60 + Math.random());
  for (const sx of [-0.5, 0.5]) emit(sleigh.localToWorld(_p.set(sx, -0.42, -1.25)), Math.ceil(rate / 2), 0.25, 0.6);
  if (Math.random() < dt * 20) emit(rudolph.localToWorld(_p.set(0, -0.8, -0.3)), 1, 0.4, 0.4);
  if (now > nextJingle) {
    const vol = 0.07 * clamp(45 / dist, 0.03, 1.2);
    const n = 2 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) setTimeout(() => bell(vol), i * 70);
    nextJingle = now + 200 + Math.random() * 250;
  }
  if (!saidHo && dist < 55) { saidHo = true; say('Ho ho ho!'); }
  if (!saidBye && t > cfg.flight * 0.6 && dist < 24) { saidBye = true; say('Ho ho ho! Frohe Weihnachten!'); }
  // Geschenke abwerfen (beim nahen Vorbeiflug, nicht im Finale)
  if (t > 6 && t < cfg.flight * 0.68 && dist < 48 && now - lastGift > 4500 && giftsDropped < 5) dropGift(now, dt);
  // Am Ende: als Stern verglühen
  const endFade = clamp((cfg.flight - t) / 2.5, 0, 1);
  farGlowGold.material.opacity *= endFade; farGlowRed.material.opacity *= endFade;
  if (t > cfg.flight - 2.5 && !team.userData.vanished) {
    team.userData.vanished = true;
    emit(sleigh.position.clone(), 120, 4, 10);
    [2093, 2637, 3136, 4186].forEach((f, i) => setTimeout(() => beep(f, 0.6, 0.05, 'sine'), i * 90));
  }
  if (t > cfg.flight - 1.2) team.children.forEach(c => { if (c !== farGlowGold && c !== farGlowRed) c.visible = false; });
}

// ---------- Fallende Geschenke ----------
const gifts = [];
let giftsDropped = 0, lastGift = 0;
const prevSleigh = new THREE.Vector3(), sleighVel = new THREE.Vector3();
function dropGift(now) {
  lastGift = now; giftsDropped++;
  const [c1, c2] = GIFT_COLORS[(Math.random() * GIFT_COLORS.length) | 0];
  const g = makeGift(c1, c2, 0.85 * cfg.size);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc860, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  glow.scale.setScalar(2.6 * cfg.size); g.add(glow);
  sleigh.localToWorld(g.position.set(0, 0.9, -1.0));
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(sleigh.quaternion);
  const v = sleighVel.clone().multiplyScalar(0.55).addScaledVector(side, (Math.random() - 0.5) * 3).add(new THREE.Vector3(0, 2.5, 0));
  g.userData = { v, spin: new THREE.Vector3(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 3 - 1.5), age: 0 };
  scene.add(g); gifts.push(g);
  [1568, 1318, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.35, 0.05, 'sine'), i * 120));
  if (!statusEl.classList.contains('found')) {
    statusEl.textContent = '🎁 Er hat ein Geschenk fallen lassen!'; statusEl.style.color = '#ffd76a';
    setTimeout(() => { if (statusEl.textContent.startsWith('🎁')) statusEl.textContent = ''; }, 2500);
  }
}
function updateGifts(dt) {
  for (let i = gifts.length - 1; i >= 0; i--) {
    const g = gifts[i], d = g.userData;
    d.age += dt;
    d.v.y -= 6 * dt;                    // etwas langsamer als echte Schwerkraft – sieht magischer aus
    d.v.multiplyScalar(1 - 0.35 * dt);  // Luftwiderstand
    g.position.addScaledVector(d.v, dt);
    g.rotation.x += d.spin.x * dt; g.rotation.y += d.spin.y * dt; g.rotation.z += d.spin.z * dt;
    if (Math.random() < dt * 25) emit(g.position, 1, 0.3, 0.3);
    if (d.age > 9 || g.position.y < -25) { scene.remove(g); gifts.splice(i, 1); }
  }
}

// ---------- 2D-Anzeigen (Fadenkreuz, Radar, Pfeil) ----------
function drawReticle() {
  const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.16;
  hctx.strokeStyle = 'rgba(61,220,132,0.75)'; hctx.lineWidth = 2; hctx.shadowColor = 'rgba(61,220,132,0.8)'; hctx.shadowBlur = 8;
  hctx.beginPath(); hctx.arc(cx, cy, r, 0, 7); hctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    hctx.beginPath(); hctx.moveTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10)); hctx.lineTo(cx + Math.cos(a) * (r + 14), cy + Math.sin(a) * (r + 14)); hctx.stroke();
  }
  hctx.beginPath(); hctx.arc(cx, cy, 3, 0, 7); hctx.stroke(); hctx.shadowBlur = 0;
}
function drawScanner(now) {
  const cx = W / 2, cy = H / 2, R0 = Math.min(W, H) * 0.32, a = now / 400, p = Math.min(1, (now - scanStart) / (cfg.delay * 1000));
  hctx.save(); hctx.shadowColor = 'rgba(61,220,132,0.9)'; hctx.shadowBlur = 10; hctx.strokeStyle = 'rgba(61,220,132,0.8)'; hctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) { hctx.beginPath(); hctx.arc(cx, cy, R0 * i / 3, 0, 7); hctx.stroke(); }
  hctx.beginPath(); hctx.moveTo(cx - R0, cy); hctx.lineTo(cx + R0, cy); hctx.moveTo(cx, cy - R0); hctx.lineTo(cx, cy + R0); hctx.stroke();
  hctx.shadowBlur = 0;
  if (hctx.createConicGradient) {
    const sw = hctx.createConicGradient(a, cx, cy);
    sw.addColorStop(0, 'rgba(61,220,132,0)'); sw.addColorStop(0.85, 'rgba(61,220,132,0)'); sw.addColorStop(1, 'rgba(61,220,132,0.45)');
    hctx.fillStyle = sw; hctx.beginPath(); hctx.arc(cx, cy, R0, 0, 7); hctx.fill();
  }
  hctx.strokeStyle = 'rgba(160,255,200,0.95)'; hctx.lineWidth = 2.5;
  hctx.beginPath(); hctx.moveTo(cx, cy); hctx.lineTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); hctx.stroke();
  if (p > 0.3) {
    const bx = cx + Math.cos(2.2) * R0 * (1 - p) * 0.9, by = cy - Math.sin(2.2) * R0 * (1 - p) * 0.9;
    const blink = 0.5 + 0.5 * Math.sin(now / (120 - p * 70));
    hctx.fillStyle = `rgba(255,50,40,${0.5 + blink * 0.5})`; hctx.shadowColor = 'red'; hctx.shadowBlur = 18;
    hctx.beginPath(); hctx.arc(bx, by, 6 + p * 4, 0, 7); hctx.fill();
  }
  hctx.restore();
}
const ARROW_MSG = 'Da lang! Folge dem Pfeil!';
function drawArrow(now) {
  const target = new THREE.Vector3().copy(sleigh.position).lerp(rudolph.position, 0.4);
  const cs = target.clone().applyMatrix4(camera.matrixWorldInverse);
  const ndc = target.clone().project(camera);
  const behind = cs.z > 0;
  const x = (ndc.x + 1) / 2 * W, y = (1 - ndc.y) / 2 * H;
  const visible = v => { const c = v.clone().applyMatrix4(camera.matrixWorldInverse); if (c.z > 0) return false; const n = v.clone().project(camera); return Math.abs(n.x) < 0.92 && Math.abs(n.y) < 0.85; };
  const inView = visible(sleigh.position) || visible(rudolph.position) || visible(target);
  if (inView) { if (statusEl.textContent === ARROW_MSG) statusEl.textContent = ''; return; }
  let dx = behind ? cs.x : x - W / 2, dy = behind ? -cs.y : y - H / 2;
  if (Math.hypot(dx, dy) < 1e-6) dx = 1;
  const ang = Math.atan2(dy, dx), m = 46;
  const sc = Math.min((W / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), (H / 2 - m - 60) / Math.abs(Math.sin(ang) || 1e-6));
  const ax = W / 2 + Math.cos(ang) * sc, ay = H / 2 + Math.sin(ang) * sc, pulse = 1 + 0.15 * Math.sin(now / 125);
  hctx.save(); hctx.translate(ax, ay);
  hctx.fillStyle = 'rgba(224,50,47,0.9)'; hctx.beginPath(); hctx.arc(0, 0, 26 * pulse, 0, 7); hctx.fill();
  hctx.strokeStyle = '#ffd76a'; hctx.lineWidth = 2.5; hctx.stroke();
  hctx.font = '26px sans-serif'; hctx.textAlign = 'center'; hctx.textBaseline = 'middle'; hctx.fillText('🎅', 0, 1);
  hctx.rotate(ang); hctx.fillStyle = '#ffd76a';
  hctx.beginPath(); hctx.moveTo(40 * pulse, 0); hctx.lineTo(28 * pulse, -10); hctx.lineTo(28 * pulse, 10); hctx.closePath(); hctx.fill();
  hctx.restore();
  if (!statusEl.classList.contains('found')) { statusEl.textContent = ARROW_MSG; statusEl.style.color = '#ffd76a'; }
}

// ---------- Hauptschleife ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  updateCamera(dt);
  if (state === 'scanning') updateScan(now);
  else if (state === 'flying') updateFlight(now, dt);
  updateGifts(dt);
  updateParticles(dt);
  renderer.render(scene, camera);

  hctx.clearRect(0, 0, W, H);
  const dir = cameraDir(), el = Math.asin(clamp(dir.y, -1, 1)), az = (Math.atan2(dir.x, -dir.z) / DEG + 360) % 360;
  if (state !== 'flying') hintEl.textContent = el < 8 * DEG ? '☝️ Halte das Gerät höher in den Himmel!' : (state === 'scanning' ? 'Schön ruhig halten …' : (hintEl.dataset.info || ''));
  else hintEl.textContent = '';
  if (state === 'scanning') drawScanner(now);
  else if (state === 'idle' || state === 'done') drawReticle();
  else if (state === 'flying' && team.visible) drawArrow(now);
  $('readout').textContent = `AZ ${az.toFixed(0).padStart(3, '0')}° · EL ${(el / DEG).toFixed(0)}°`;
}
resize();
requestAnimationFrame(frame);

document.addEventListener('visibilitychange', () => { if (!document.hidden && actx) actx.resume(); });

// ---------- Web-App (offline / Startbildschirm) ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Test-Zugang (nur mit ?test in der Adresse)
if (/[?&]test\b/.test(location.search)) {
  window.__wmd = {
    jump(t) { flyStart = performance.now() - t * 1000; },
    look(yawDeg, pitchDeg) { yaw = yawDeg * DEG; pitch = pitchDeg * DEG; },
    lookAtSanta() { const v = sleigh.position.clone().lerp(rudolph.position, 0.4).normalize(); yaw = Math.atan2(v.x, -v.z); pitch = Math.asin(v.y); },
    get state() { return state; },
    info() { const c = sleigh.position; return [Math.round(c.length()), Math.round(Math.atan2(c.x, -c.z) / DEG), Math.round(Math.asin(c.y / c.length()) / DEG)]; },
    gift() { const g = gifts[gifts.length - 1]; if (!g) return null; const v = g.position.clone().normalize(); yaw = Math.atan2(v.x, -v.z); pitch = Math.asin(v.y) - 0.05; return g.userData.age; },
    yawNow() { return yaw / DEG; }, pitchNow() { return pitch / DEG; },
  };
}
