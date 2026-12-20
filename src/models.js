// 3D-Modelle: Rentiere, Schlitten, Weihnachtsmann – alles prozedural aus three.js-Grundformen.
// Einheiten: Meter. Jedes Modell schaut in +Z-Richtung, +Y ist oben.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Texturen ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function furDraw(ctx, w, h, base = 200, spread = 55, len = 10) {
  ctx.fillStyle = `rgb(${base},${base},${base})`; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * w, y = Math.random() * h, v = base + (Math.random() - 0.5) * spread * 2;
    ctx.strokeStyle = `rgba(${v | 0},${v | 0},${v | 0},0.55)`; ctx.lineWidth = 1 + Math.random();
    const a = (Math.random() - 0.5) * 0.5, l = len * (0.5 + Math.random());
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
}
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,220,150,0.35)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.25, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let M = null; // Materialien (einmal angelegt)
function materials() {
  if (M) return M;
  const fur = canvasTex(256, 256, (c, w, h) => furDraw(c, w, h, 190, 60, 12), [3, 2]);
  const furFine = canvasTex(256, 256, (c, w, h) => furDraw(c, w, h, 225, 30, 6), [4, 4]);
  const burlap = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#bbb'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 4) { c.fillStyle = i % 8 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.12)'; c.fillRect(i, 0, 2, h); c.fillRect(0, i, w, 2); }
  }, [4, 4]);
  const wood = canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#999'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.12)`; c.beginPath(); const y = Math.random() * h; c.moveTo(0, y); c.bezierCurveTo(w / 3, y + 4, w * 2 / 3, y - 4, w, y); c.stroke(); }
  });
  const std = (o) => new THREE.MeshStandardMaterial(o);
  M = {
    deer: std({ color: 0x7a5232, map: fur, bumpMap: fur, bumpScale: 1.2, roughness: 0.95 }),
    deerDark: std({ color: 0x4a301c, map: fur, bumpMap: fur, bumpScale: 1.2, roughness: 0.95 }),
    deerLight: std({ color: 0xe4d6bd, map: fur, bumpMap: fur, bumpScale: 1.2, roughness: 1 }),
    deerBelly: std({ color: 0xb08d66, map: fur, bumpMap: fur, bumpScale: 1, roughness: 1 }),
    hoof: std({ color: 0x17110c, roughness: 0.5 }),
    antler: std({ color: 0xcdb791, roughness: 0.75, map: wood }),
    eye: std({ color: 0x050403, roughness: 0.08, metalness: 0.2 }),
    noseBlack: std({ color: 0x141010, roughness: 0.35 }),
    noseRed: std({ color: 0xff2a14, emissive: 0xff1a08, emissiveIntensity: 2.2, roughness: 0.3 }),
    leather: std({ color: 0x5a140e, roughness: 0.55 }),
    gold: std({ color: 0xe2b04a, metalness: 1, roughness: 0.28 }),
    lacquer: new THREE.MeshPhysicalMaterial({ color: 0x9a0d0b, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.35 }),
    lacquerInner: std({ color: 0x5e0a08, roughness: 0.6 }),
    velvetSeat: new THREE.MeshPhysicalMaterial({ color: 0x3d0b10, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xa03040), sheenRoughness: 0.5 }),
    coat: new THREE.MeshPhysicalMaterial({ envMapIntensity: 0.4, color: 0xb0141c, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xff6a6a), sheenRoughness: 0.45 }),
    whiteFur: std({ color: 0xf6f3ec, map: furFine, bumpMap: furFine, bumpScale: 1.5, roughness: 1 }),
    beard: std({ color: 0xf3f1ee, map: fur, bumpMap: fur, bumpScale: 2, roughness: 1 }),
    skin: std({ color: 0xf1b596, roughness: 0.7 }),
    cheek: std({ color: 0xec8f80, roughness: 0.7 }),
    black: std({ color: 0x141414, roughness: 0.35 }),
    glove: std({ color: 0x1d1a18, roughness: 0.55 }),
    sack: std({ color: 0x8c6a3f, map: burlap, bumpMap: burlap, bumpScale: 2, roughness: 1 }),
    lantern: std({ color: 0xffd890, emissive: 0xffc060, emissiveIntensity: 3 }),
    rein: new THREE.LineBasicMaterial({ color: 0x3a1d10 }),
  };
  return M;
}

// ---------- Hilfen ----------
function mesh(geo, mat, pos, scale, rot) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.copy(pos);
  if (scale) m.scale.copy(scale);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}
const SPH = new THREE.SphereGeometry(1, 28, 20);
const SPH_LO = new THREE.SphereGeometry(1, 14, 10);
// glatter Rentier-Rumpf als Drehkörper
const TORSO = (() => {
  const prof = [[-0.86, 0], [-0.84, 0.1], [-0.78, 0.22], [-0.64, 0.31], [-0.45, 0.35], [-0.2, 0.33], [0.05, 0.33], [0.3, 0.37], [0.5, 0.37], [0.66, 0.3], [0.77, 0.18], [0.82, 0]];
  const g = new THREE.LatheGeometry(prof.map(([z, r]) => new THREE.Vector2(r, z)), 32);
  g.rotateX(Math.PI / 2); g.scale(0.88, 1.05, 1);
  // Brust etwas tiefer, Rücken gerade
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (y < 0) p.setY(i, y * (1 + 0.12 * Math.max(0, z))); }
  g.computeVertexNormals();
  return g;
})();
function ellipsoid(mat, pos, sx, sy, sz, rot, lo) { return mesh(lo ? SPH_LO : SPH, mat, pos, V(sx, sy, sz), rot); }

// Zylinder zwischen zwei Punkten
function limb(a, b, r1, r2, mat, seg = 14) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CylinderGeometry(r2, r1, len, seg, 1);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}
function tube(points, r, mat, seg = 40, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, false), mat);
}
// sich verjüngender Schlauch (für Geweih)
function taperTube(points, r0, r1, mat, seg = 24) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, 1, 7, false);
  const pos = g.attributes.position, n = 8;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, r = r0 + (r1 - r0) * t, c = curve.getPointAt(t);
    for (let j = 0; j < n; j++) {
      const k = i * n + j, v = V(pos.getX(k), pos.getY(k), pos.getZ(k));
      v.sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// ---------- Rentier ----------
export function makeReindeer(isRudolph = false, glowTex) {
  const m = materials();
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const furMat = isRudolph ? m.deer : (Math.random() < 0.5 ? m.deer : m.deerDark);

  // Rumpf
  body.add(mesh(TORSO, furMat));
  body.add(ellipsoid(m.deerBelly, V(0, -0.13, 0.02), 0.25, 0.24, 0.6));
  body.add(ellipsoid(m.deerLight, V(0, 0.08, -0.78), 0.12, 0.1, 0.08)); // Schwanz/Spiegel
  // Hals mit heller Mähne
  body.add(taperTube([V(0, 0.05, 0.4), V(0, 0.3, 0.62), V(0, 0.55, 0.78), V(0, 0.7, 0.84)], 0.27, 0.11, furMat, 16));
  body.add(ellipsoid(m.deerLight, V(0, 0.2, 0.66), 0.17, 0.26, 0.17, [0.5, 0, 0]));
  body.add(ellipsoid(m.deerLight, V(0, 0.4, 0.75), 0.12, 0.2, 0.11, [0.6, 0, 0]));

  // Kopf
  const head = new THREE.Group(); head.position.set(0, 0.7, 0.86); head.rotation.x = 0.35; body.add(head);
  head.add(ellipsoid(furMat, V(0, 0, 0.04), 0.13, 0.14, 0.22));
  head.add(ellipsoid(furMat, V(0, -0.05, 0.24), 0.09, 0.095, 0.17));     // Schnauze
  head.add(ellipsoid(m.deerLight, V(0, -0.11, 0.26), 0.075, 0.045, 0.13)); // Kinn
  const nose = ellipsoid(isRudolph ? m.noseRed : m.noseBlack, V(0, -0.04, 0.4), isRudolph ? 0.06 : 0.045, isRudolph ? 0.055 : 0.035, isRudolph ? 0.05 : 0.03);
  head.add(nose);
  for (const s of [-1, 1]) {
    head.add(ellipsoid(m.eye, V(s * 0.105, 0.05, 0.1), 0.026, 0.024, 0.024));
    head.add(ellipsoid(furMat, V(s * 0.12, 0.13, -0.05), 0.035, 0.1, 0.05, [0, 0, -s * 0.9])); // Ohr
    // Geweih
    const beam = [V(s * 0.05, 0.13, -0.05), V(s * 0.15, 0.32, -0.13), V(s * 0.27, 0.55, -0.1), V(s * 0.3, 0.78, 0.03), V(s * 0.23, 0.95, 0.18)];
    head.add(taperTube(beam, 0.03, 0.012, m.antler));
    head.add(taperTube([V(s * 0.12, 0.27, -0.11), V(s * 0.12, 0.33, 0.02), V(s * 0.1, 0.36, 0.13)], 0.02, 0.008, m.antler, 10)); // Augspross
    head.add(taperTube([V(s * 0.24, 0.5, -0.11), V(s * 0.33, 0.6, -0.2), V(s * 0.38, 0.68, -0.25)], 0.018, 0.007, m.antler, 10));
    head.add(taperTube([V(s * 0.29, 0.7, -0.03), V(s * 0.38, 0.85, -0.05), V(s * 0.42, 0.95, -0.03)], 0.016, 0.006, m.antler, 10));
    head.add(taperTube([V(s * 0.27, 0.85, 0.09), V(s * 0.35, 0.98, 0.1), V(s * 0.38, 1.05, 0.13)], 0.014, 0.006, m.antler, 10));
  }

  // Geschirr
  const girth = mesh(new THREE.TorusGeometry(0.355, 0.022, 8, 40), m.leather, V(0, 0, 0.22), V(0.86, 1.0, 1));
  body.add(girth);
  const collar = mesh(new THREE.TorusGeometry(0.21, 0.03, 8, 32), m.leather, V(0, 0.33, 0.66), V(0.85, 1, 1), [0.75, 0, 0]);
  body.add(collar);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.65 + i * 0.175);
    body.add(ellipsoid(m.gold, V(Math.cos(a) * 0.19, 0.33 + Math.sin(a) * 0.25 * Math.cos(0.75), 0.64 + Math.sin(a) * 0.25 * Math.sin(0.75) * -1 + 0.04), 0.035, 0.035, 0.035, null, true));
  }
  body.add(ellipsoid(m.gold, V(0, 0.38, 0.2), 0.05, 0.05, 0.05, null, true)); // Ring für Zügel

  // Beine (Hüfte -> Knie -> Huf), animierbar
  const legs = [];
  const legDefs = [[-0.17, -0.12, 0.4, true], [0.17, -0.12, 0.4, true], [-0.16, -0.08, -0.48, false], [0.16, -0.08, -0.48, false]];
  for (const [x, y, z, front] of legDefs) {
    const hip = new THREE.Group(); hip.position.set(x, y, z); body.add(hip);
    hip.add(ellipsoid(furMat, V(0, -0.12, 0), 0.11, 0.22, front ? 0.13 : 0.17));
    hip.add(limb(V(0, -0.1, 0), V(0, -0.38, 0), 0.085, 0.055, furMat));
    const knee = new THREE.Group(); knee.position.set(0, -0.38, 0); hip.add(knee);
    knee.add(limb(V(0, 0, 0), V(0, -0.36, 0), 0.05, 0.038, m.deerDark));
    knee.add(limb(V(0, -0.3, 0), V(0, -0.38, 0), 0.05, 0.055, m.deerLight)); // heller Fesselbehang
    knee.add(ellipsoid(m.hoof, V(0, -0.42, 0.02), 0.055, 0.045, 0.075));
    legs.push({ hip, knee, front, phase: (x < 0 ? 0 : 0.35) + (front ? 0 : Math.PI) });
  }

  let glow = null, light = null;
  if (isRudolph) {
    glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(0.9, 0.9, 1); nose.add(glow);
    glow.position.set(0, 0, 0.2);
    light = new THREE.PointLight(0xff2010, 3, 5, 1.5); light.position.set(0, -0.1, 0.5); head.add(light);
  }
  root.userData = { body, head, legs, glow, light, nose, phase: Math.random() * 6 };
  root.scale.setScalar(1.05);
  return root;
}

export function animateReindeer(r, t) {
  const d = r.userData, w = 7.2, ph = t * w + d.phase;
  for (const l of d.legs) {
    const p = ph + l.phase;
    if (l.front) { l.hip.rotation.x = -0.55 - 0.55 * Math.sin(p); l.knee.rotation.x = 1.0 + 0.7 * Math.sin(p + 1.2); }
    else { l.hip.rotation.x = 0.45 + 0.55 * Math.sin(p); l.knee.rotation.x = -0.2 - 0.5 * Math.sin(p + 1.4); }
  }
  d.body.position.y = Math.sin(ph * 2) * 0.04;
  d.body.rotation.x = Math.sin(ph) * 0.06;
  d.head.rotation.x = 0.35 + Math.sin(ph + 0.8) * 0.06;
  if (d.glow) { const s = 0.75 + 0.2 * Math.sin(t * 5.5); d.glow.scale.set(s, s, 1); }
}

// ---------- Schlitten ----------
export function makeSleigh(glowTex) {
  const m = materials();
  const g = new THREE.Group();
  // Seitenprofil (x = Längsrichtung, y = Höhe)
  const s = new THREE.Shape();
  s.moveTo(-1.15, 0.0);
  s.lineTo(-1.2, 0.72);
  s.bezierCurveTo(-1.22, 0.95, -1.45, 1.02, -1.42, 0.86);
  s.bezierCurveTo(-1.4, 0.76, -1.28, 0.8, -1.3, 0.88);
  s.bezierCurveTo(-1.05, 1.08, -0.85, 0.9, -0.62, 0.62);
  s.bezierCurveTo(-0.4, 0.5, 0.2, 0.48, 0.55, 0.52);
  s.bezierCurveTo(0.85, 0.55, 0.95, 0.75, 1.0, 0.95);
  s.bezierCurveTo(1.05, 1.15, 1.32, 1.12, 1.3, 0.95);
  s.bezierCurveTo(1.28, 0.82, 1.15, 0.86, 1.18, 0.95);
  s.bezierCurveTo(1.1, 0.7, 1.02, 0.4, 0.85, 0.15);
  s.bezierCurveTo(0.75, 0.02, 0.6, 0.0, 0.45, 0.0);
  s.lineTo(-1.15, 0.0);
  const sideGeo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 24 });
  sideGeo.rotateY(-Math.PI / 2); // Profil-x -> Welt-z
  const W2 = 0.62;
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(sideGeo, m.lacquer);
    side.position.x = sx > 0 ? W2 + 0.06 : -W2;
    g.add(side);
    // Goldzierleiste entlang der Oberkante
    const pts = s.getPoints(40).filter(p => p.y > 0.05).map(p => V(sx * (W2 + 0.07), p.y, p.x));
    g.add(tube(pts, 0.018, m.gold, 160, 6));
    // Ornament (Goldkreis) auf der Seite
    g.add(mesh(new THREE.TorusGeometry(0.16, 0.014, 6, 32), m.gold, V(sx * (W2 + 0.075), 0.28, -0.35), null, [0, Math.PI / 2, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 24), m.gold, V(sx * (W2 + 0.075), 0.26, 0.35), null, [0, Math.PI / 2, 0]));
  }
  // Boden, Rückwand, Vorderwand, Sitz
  g.add(mesh(new THREE.BoxGeometry(W2 * 2, 0.06, 1.6), m.lacquerInner, V(0, 0.03, -0.35)));
  g.add(mesh(new THREE.BoxGeometry(W2 * 2, 0.8, 0.06), m.lacquer, V(0, 0.42, -1.17), null, [-0.08, 0, 0]));
  const prof = s.getPoints(40);
  for (const [cond, mat] of [[p => p.x > 0.5 && p.x < 0.99, m.lacquer], [p => p.x < -1.12 && p.y < 0.8, m.lacquer]]) {
    const fill = new THREE.ExtrudeGeometry(new THREE.Shape(prof.filter(cond)), { depth: W2 * 2, bevelEnabled: false, curveSegments: 24 });
    fill.rotateY(-Math.PI / 2);
    const f = new THREE.Mesh(fill, mat); f.position.x = W2; g.add(f);
  }
  g.add(mesh(new THREE.BoxGeometry(W2 * 2 - 0.02, 0.16, 0.6), m.velvetSeat, V(0, 0.32, -0.55)));
  g.add(mesh(new THREE.BoxGeometry(W2 * 2 - 0.02, 0.5, 0.12), m.velvetSeat, V(0, 0.58, -0.88), null, [-0.15, 0, 0]));
  // Kufen
  for (const sx of [-0.5, 0.5]) {
    const run = [V(sx, -0.22, -1.25), V(sx, -0.36, -1.32), V(sx, -0.42, -1.1), V(sx, -0.42, 0.6), V(sx, -0.38, 1.2), V(sx, -0.2, 1.55), V(sx, 0.08, 1.62), V(sx, 0.22, 1.5), V(sx, 0.16, 1.38)];
    g.add(tube(run, 0.035, m.gold, 120, 8));
    for (const z of [-0.95, -0.2, 0.55]) g.add(limb(V(sx, -0.42, z), V(sx * 1.08, 0.02, z + 0.08), 0.022, 0.022, m.gold, 8));
  }
  // Laterne vorne
  const lant = new THREE.Group(); lant.position.set(0.66, 0.98, 0.95); g.add(lant);
  lant.add(mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), m.gold, V(0, 0, 0)));
  lant.add(ellipsoid(m.lantern, V(0, 0, 0), 0.06, 0.07, 0.06));
  const lg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  lg.scale.set(0.7, 0.7, 1); lant.add(lg);
  const ll = new THREE.PointLight(0xffb060, 4, 6, 1.5); lant.add(ll);

  // Geschenkesack
  const sack = new THREE.Group(); sack.position.set(0, 0.45, -0.95); sack.rotation.x = -0.15; g.add(sack);
  sack.add(ellipsoid(m.sack, V(0, 0.12, 0), 0.5, 0.52, 0.36));
  sack.add(ellipsoid(m.sack, V(0, 0.55, 0.02), 0.28, 0.12, 0.2));
  sack.add(mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 20), m.leather, V(0, 0.56, 0.02), null, [Math.PI / 2, 0, 0]));
  const gifts = [[0x1f6fd1, 0xf5d04a, -0.12, 0.72, 0, 0.2, 0.3], [0x23a35b, 0xd8282a, 0.12, 0.7, -0.05, 0.18, -0.4], [0xd8366e, 0xffffff, 0.0, 0.82, 0.06, 0.16, 0.8], [0xf3e8d0, 0xc4161c, -0.28, 0.58, 0.12, 0.18, -0.2]];
  for (const [c1, c2, x, y, z, s0, ry] of gifts) {
    const box = makeGift(c1, c2, s0); box.position.set(x, y, z); box.rotation.set(0.2, ry, 0.15); sack.add(box);
  }

  const santa = makeSanta(); santa.position.set(0, 0.4, -0.45); g.add(santa);
  g.userData = { santa, lanternLight: ll };
  return g;
}

// ---------- Geschenk ----------
export const GIFT_COLORS = [[0x1f6fd1, 0xf5d04a], [0x23a35b, 0xd8282a], [0xd8366e, 0xffffff], [0xf3e8d0, 0xc4161c], [0x7b3fc4, 0xf5d04a], [0xe8a21c, 0x1f6fd1]];
export function makeGift(c1, c2, s0) {
  const box = new THREE.Group();
  box.add(mesh(new THREE.BoxGeometry(s0, s0, s0), new THREE.MeshStandardMaterial({ color: c1, roughness: 0.45 })));
  const rib = new THREE.MeshStandardMaterial({ color: c2, roughness: 0.3, metalness: 0.3 });
  box.add(mesh(new THREE.BoxGeometry(s0 * 1.02, s0 * 1.02, s0 * 0.18), rib));
  box.add(mesh(new THREE.BoxGeometry(s0 * 0.18, s0 * 1.02, s0 * 1.02), rib));
  box.add(ellipsoid(rib, V(-s0 * 0.15, s0 * 0.55, 0), s0 * 0.25, s0 * 0.15, s0 * 0.12, [0, 0, 0.5], true));
  box.add(ellipsoid(rib, V(s0 * 0.15, s0 * 0.55, 0), s0 * 0.25, s0 * 0.15, s0 * 0.12, [0, 0, -0.5], true));
  return box;
}

// ---------- Weihnachtsmann (sitzend) ----------
export function makeSanta() {
  const m = materials();
  const s = new THREE.Group();
  // Beine
  for (const x of [-0.17, 0.17]) {
    s.add(limb(V(x, 0.05, -0.05), V(x, 0.06, 0.42), 0.14, 0.12, m.coat));
    s.add(limb(V(x, 0.06, 0.42), V(x, -0.3, 0.55), 0.115, 0.1, m.coat));
    s.add(mesh(new THREE.TorusGeometry(0.1, 0.045, 8, 20), m.whiteFur, V(x, -0.24, 0.53), null, [Math.PI / 2 + 0.35, 0, 0]));
    s.add(ellipsoid(m.black, V(x, -0.36, 0.62), 0.1, 0.09, 0.17));
  }
  // Rumpf
  s.add(ellipsoid(m.coat, V(0, 0.45, -0.02), 0.36, 0.42, 0.32));
  s.add(ellipsoid(m.coat, V(0, 0.3, 0.1), 0.34, 0.3, 0.3)); // Bauch
  s.add(mesh(new THREE.TorusGeometry(0.33, 0.065, 10, 40), m.whiteFur, V(0, 0.08, 0.02), V(1.05, 0.95, 1), [Math.PI / 2, 0, 0]));
  s.add(mesh(new THREE.TorusGeometry(0.33, 0.04, 8, 40), m.black, V(0, 0.3, 0.06), V(1.06, 1.0, 1), [Math.PI / 2, 0, 0]));
  s.add(mesh(new THREE.BoxGeometry(0.15, 0.12, 0.04), m.gold, V(0, 0.3, 0.41)));
  s.add(mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), m.black, V(0, 0.3, 0.415)));
  s.add(ellipsoid(m.whiteFur, V(0, 0.52, 0.27), 0.07, 0.3, 0.06, [-0.25, 0, 0]));
  // Arme (halten die Zügel)
  const hands = [];
  for (const sx of [-1, 1]) {
    const sh = V(sx * 0.32, 0.68, -0.02), el = V(sx * 0.4, 0.42, 0.22), ha = V(sx * 0.2, 0.5, 0.52);
    s.add(ellipsoid(m.coat, sh, 0.14, 0.14, 0.14));
    s.add(limb(sh, el, 0.12, 0.1, m.coat));
    s.add(ellipsoid(m.coat, el, 0.1, 0.1, 0.1));
    s.add(limb(el, ha, 0.1, 0.085, m.coat));
    const cuff = mesh(new THREE.TorusGeometry(0.085, 0.04, 8, 18), m.whiteFur, ha.clone().lerp(el, 0.12));
    cuff.lookAt(s.localToWorld(el.clone())); s.add(cuff);
    s.add(ellipsoid(m.glove, ha.clone().add(V(-sx * 0.02, 0, 0.06)), 0.075, 0.07, 0.09));
    hands.push(ha.clone().add(V(-sx * 0.02, 0, 0.1)));
  }
  // Kopf
  const h = new THREE.Group(); h.position.set(0, 0.98, 0.02); s.add(h);
  h.add(ellipsoid(m.skin, V(0, 0.02, 0), 0.19, 0.21, 0.19));
  h.add(ellipsoid(m.skin, V(-0.185, 0.02, -0.01), 0.04, 0.06, 0.035));
  h.add(ellipsoid(m.skin, V(0.185, 0.02, -0.01), 0.04, 0.06, 0.035));
  h.add(ellipsoid(m.beard, V(0, -0.14, 0.07), 0.24, 0.24, 0.18));
  h.add(ellipsoid(m.beard, V(0, -0.33, 0.1), 0.19, 0.2, 0.14));
  h.add(ellipsoid(m.beard, V(0, -0.47, 0.1), 0.11, 0.12, 0.09));
  h.add(ellipsoid(m.beard, V(-0.17, -0.02, -0.06), 0.09, 0.16, 0.12));
  h.add(ellipsoid(m.beard, V(0.17, -0.02, -0.06), 0.09, 0.16, 0.12));
  h.add(ellipsoid(m.beard, V(0, 0.0, -0.1), 0.18, 0.17, 0.12)); // Haar hinten
  for (const sx of [-1, 1]) {
    h.add(ellipsoid(m.beard, V(sx * 0.075, -0.05, 0.19), 0.09, 0.04, 0.05, [0, -sx * 0.4, sx * 0.3]));  // Schnurrbart
    h.add(ellipsoid(m.cheek, V(sx * 0.1, 0.01, 0.15), 0.055, 0.045, 0.04));
    h.add(ellipsoid(m.eye, V(sx * 0.065, 0.07, 0.17), 0.022, 0.018, 0.015));
    h.add(ellipsoid(m.beard, V(sx * 0.07, 0.12, 0.165), 0.05, 0.018, 0.02, [0, 0, -sx * 0.15]));       // Augenbraue
  }
  h.add(ellipsoid(m.cheek, V(0, 0.0, 0.2), 0.045, 0.045, 0.045)); // Nase
  // Mütze (nach hinten gebogen)
  const hatGeo = new THREE.CylinderGeometry(0.015, 0.2, 0.6, 24, 16, true);
  const p = hatGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = (y + 0.3) / 0.6;
    p.setY(i, y * (1 - 0.35 * t) + 0.3 * 0.35 * 0);
    p.setZ(i, p.getZ(i) - 0.32 * t * t);
    p.setY(i, p.getY(i) - 0.15 * t * t * t);
  }
  hatGeo.computeVertexNormals();
  const hat = new THREE.Mesh(hatGeo, m.coat); hat.position.set(0, 0.33, -0.04); h.add(hat);
  h.add(ellipsoid(m.coat, V(0, 0.15, -0.02), 0.2, 0.12, 0.2));
  h.add(mesh(new THREE.TorusGeometry(0.19, 0.06, 10, 36), m.whiteFur, V(0, 0.13, -0.02), V(1, 1, 1), [Math.PI / 2 + 0.12, 0, 0]));
  const pom = ellipsoid(m.whiteFur, V(0, 0.26, -0.37), 0.07, 0.07, 0.07); h.add(pom);
  s.userData = { head: h, hands, pom };
  return s;
}

export function animateSanta(s, t) {
  const d = s.userData;
  d.head.rotation.y = Math.sin(t * 0.7) * 0.35;
  d.head.rotation.x = Math.sin(t * 1.1) * 0.05;
  s.position.y = 0.4 + Math.sin(t * 3.1) * 0.015;
}
