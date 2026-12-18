// The heart character: built entirely in code from the reference sheet. 1 unit = full height (shoes to top).
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = x => Math.min(1, Math.max(0, x)), lerp = (a, b, k) => a + (b - a) * k;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
export const C = { red: 0xe6281b, limb: 0x5c1a12, glove: 0xfff1e6, line: 0x35120b, pupil: 0x34150c, blush: 0xfa5446,
  tongue: 0xff6f63, shine: 0xffb9ae, sole: 0xf7e3cf, coral: 0xf98874, lace: 0xdf2f22, accent: 0xffae1f };

// ------------------------------------------------ heart surface
const CY = 0.64, NT = 720;
const half = [[0, .895], [.079, .945], [.137, .98], [.209, 1], [.31, .978], [.4, .91], [.447, .82], [.456, .735], [.418, .6], [.317, .47], [.18, .352], [.079, .274], [.034, .249], [0, .243]];
const R = new Float32Array(NT), Rs = new Float32Array(NT);
{
  const dense = new THREE.CatmullRomCurve3(half.map(p => V(p[0], p[1], 0)), false, 'centripetal').getPoints(1500);
  const tab = dense.map(p => [Math.atan2(p.x, p.y - CY), Math.hypot(p.x, p.y - CY)]);   // 0 = up, PI = down
  for (let i = 0; i < NT; i++) {
    let a = i / NT * Math.PI * 2; if (a > Math.PI) a = 2 * Math.PI - a;
    let b = tab[0]; for (const q of tab) if (Math.abs(q[0] - a) < Math.abs(b[0] - a)) b = q;
    R[i] = b[1];
  }
  for (let i = 0; i < NT; i++) {
    let s = 0, w = 0;
    for (let j = -120; j <= 120; j++) { const g = Math.exp(-j * j / (2 * 48 * 48)); s += g * R[(i + j + NT) % NT]; w += g; }
    Rs[i] = s / w;
  }
}
const at = (T, a) => { let f = a / (Math.PI * 2) * NT; f = ((f % NT) + NT) % NT; const i = f | 0; return lerp(T[i % NT], T[(i + 1) % NT], f - i); };
const rad = (a, r) => r * lerp(at(Rs, a), at(R, a), sstep(.3, 1, r));
const depth = y => .285 * lerp(.82, 1, sstep(.3, .68, y));
export function surfZ(x, y) {                          // front surface height above (x, y)
  const d = Math.hypot(x, y - CY), a = Math.atan2(x, y - CY); let lo = 0, hi = 1;
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (rad(a, m) < d) lo = m; else hi = m; }
  return depth(y) * Math.sqrt(Math.max(0, 1 - lo * lo));
}
function onSurf(x, y, off, out, o, side = 1) {
  const e = .004, z = surfZ(x, y), zx = (surfZ(x + e, y) - surfZ(x - e, y)) / (2 * e), zy = (surfZ(x, y + e) - surfZ(x, y - e)) / (2 * e);
  const l = off / Math.hypot(zx, zy, 1);
  out[o] = x - zx * l; out[o + 1] = y - zy * l; out[o + 2] = side * (z + l);
}
function gridGeo(nu, nv, wrapU, flip) {                 // indexed grid, positions filled in later
  const g = new THREE.BufferGeometry(), idx = [], cu = wrapU ? nu : nu + 1;
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) {
    const a = v * cu + u, b = v * cu + (u + 1) % cu, c = a + cu, d = b + cu;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cu * (nv + 1) * 3), 3));
  return g;
}
const commit = g => { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.boundingSphere = null; };

function bodyGeo() {
  const nu = 180, nv = 110, g = gridGeo(nu, nv, true, true), p = g.attributes.position.array; let o = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const f = j / nv * Math.PI, a = i / nu * Math.PI * 2, r = rad(a, Math.max(1e-4, Math.sin(f))), y = CY + r * Math.cos(a);
    p[o++] = r * Math.sin(a); p[o++] = y; p[o++] = depth(y) * Math.cos(f);
  }
  commit(g); return g;
}
// soft felt fibres, mapped from three directions so nothing stretches
function feltMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round';
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.28, l = 8 + rnd() * 14, b = a + (rnd() - .5) * 3;
    g.strokeStyle = rnd() > .5 ? `rgba(255,255,255,${.1 + rnd() * .3})` : `rgba(0,0,0,${.08 + rnd() * .2})`; g.lineWidth = .8 + rnd() * 1.2;
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      const X = x + dx, Y = y + dy; if (X < -40 || X > 552 || Y < -40 || Y > 552) continue;
      g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * l, Y + Math.sin(a) * l, X + Math.cos(b) * l * 1.5, Y + Math.sin(b) * l * 1.5); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ color: C.red, roughness: .62 });
  m.onBeforeCompile = sh => {
    sh.uniforms.felt = { value: t };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D felt;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 bw = pow(abs(normalize(vON)), vec3(4.)); bw /= bw.x + bw.y + bw.z; vec3 q = vOP * 2.6;
      float fl = texture2D(felt, q.zy).r * bw.x + texture2D(felt, q.xz).r * bw.y + texture2D(felt, q.xy).r * bw.z;
      diffuseColor.rgb *= 1. + (fl - .5) * 1.15;`);
  };
  return m;
}
const mat = (color, roughness = .6, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

// ------------------------------------------------ flat shapes wrapped on the body (face, highlights)
const NA = 44, NR = 6;
class Patch {                                           // outline(t 0..1) -> [x, y]; domed a little
  constructor(parent, color, order, off, dome = 0, side = 1, rough = .5) {
    this.g = gridGeo(NA, NR, true, side > 0); this.off = off; this.dome = dome; this.side = side;
    this.m = new THREE.Mesh(this.g, mat(color, rough, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order * 2 }));
    this.m.renderOrder = order; parent.add(this.m);
  }
  set(cx, cy, outline) {
    const p = this.g.attributes.position.array; let o = 0;
    for (let j = 0; j <= NR; j++) {
      const r = 1 - j / NR * .999;
      for (let i = 0; i < NA; i++) {
        const q = outline(i / NA);
        onSurf(lerp(cx, q[0], r), lerp(cy, q[1], r), this.off + this.dome * Math.sqrt(1 - Math.min(1, r * r)), p, o, this.side); o += 3;
      }
    }
    commit(this.g);
  }
  ellipse(cx, cy, rx, ry) { this.set(cx, cy, t => { const a = t * 6.28318; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }); }
}
class Stroke {                                          // thick rounded line through 3 points
  constructor(parent, color, order, off, dome, side = 1) {
    this.g = gridGeo(8, 22, false, side < 0); this.off = off; this.dome = dome; this.side = side;
    this.m = new THREE.Mesh(this.g, mat(color, .5, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order * 2 }));
    this.m.renderOrder = order; parent.add(this.m);
  }
  set(a, b, c, w) {                                     // quadratic curve a -> c passing through b
    const k = [2 * b[0] - (a[0] + c[0]) / 2, 2 * b[1] - (a[1] + c[1]) / 2], p = this.g.attributes.position.array; let o = 0;
    for (let j = 0; j <= 22; j++) {
      const t = j / 22, q = i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * k[i] + t * t * c[i], d = i => 2 * (1 - t) * (k[i] - a[i]) + 2 * t * (c[i] - k[i]);
      const l = Math.hypot(d(0), d(1)), ww = w * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 5)), .5);
      for (let i = 0; i <= 8; i++) {
        const s = i / 4 - 1;
        onSurf(q(0) - d(1) / l * s * ww, q(1) + d(0) / l * s * ww, this.off + this.dome * Math.sqrt(1 - s * s) * (ww / w), p, o, this.side); o += 3;
      }
    }
    commit(this.g);
  }
}

// ------------------------------------------------ bendy tubes (arms, legs, fingers)
class Tube {
  constructor(parent, material, seg = 16, rd = 10) {
    this.seg = seg; this.rd = rd; this.g = gridGeo(rd, seg, true, true); this.m = new THREE.Mesh(this.g, material); this.m.frustumCulled = false; parent.add(this.m);
    this.b = new THREE.CubicBezierCurve3(V(), V(), V(), V());
  }
  set(P, r0, r1, round) {
    const b = this.b; b.v0.copy(P[0]); b.v1.copy(P[1]); b.v2.copy(P[2]); b.v3.copy(P[3]);
    const p = this.g.attributes.position.array, T = V(), N = V(), B = V(), q = V(); let o = 0;
    for (let j = 0; j <= this.seg; j++) {
      let t = j / this.seg, r = lerp(r0, r1, t);
      if (round) {
        const cap = this.seg - 5;
        if (j > cap) { const f = (j - cap) / 5 * Math.PI / 2; t = .84 + .16 * Math.sin(f); r = lerp(r0, r1, t) * Math.max(.02, Math.cos(f)); } else t = j / cap * .84;
      }
      b.getPoint(t, q); b.getTangent(Math.min(.999, Math.max(.001, t)), T);
      if (!j) { N.set(0, 0, 1); if (Math.abs(T.z) > .9) N.set(1, 0, 0); }
      N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
      for (let i = 0; i < this.rd; i++) {
        const a = i / this.rd * 6.28318, c = Math.cos(a) * r, s = Math.sin(a) * r;
        p[o++] = q.x + N.x * c + B.x * s; p[o++] = q.y + N.y * c + B.y * s; p[o++] = q.z + N.z * c + B.z * s;
      }
    }
    commit(this.g);
  }
}

// ------------------------------------------------ gloves. Local space: wrist at 0, fingers +y, palm faces +z, thumb at -x
const F = (...a) => a.map(p => V(...p));
const FINGERS = {                                       // [finger1, finger2, finger3, thumb], 4 curve points each
  open: [F([-.024, .08, 0], [-.032, .115, 0], [-.037, .145, .004], [-.04, .172, .014]), F([.004, .085, 0], [.007, .125, -.002], [.009, .155, .002], [.01, .184, .012]),
    F([.027, .07, 0], [.039, .1, 0], [.048, .128, .004], [.054, .152, .014]), F([-.018, .04, .006], [-.046, .056, .012], [-.062, .082, .014], [-.064, .112, .014])],
  kiss: [F([-.025, .08, 0], [-.028, .115, .002], [-.029, .145, .008], [-.027, .172, .02]), F([.002, .085, 0], [.003, .125, .002], [.004, .155, .008], [.004, .184, .022]),
    F([.027, .072, 0], [.032, .102, .002], [.034, .13, .008], [.032, .156, .02]), F([-.018, .04, .006], [-.044, .058, .012], [-.056, .082, .014], [-.058, .11, .016])],
  heart: null,                                          // filled in below from the hand-heart drawing
};
const basis = (y, z) => {
  const Y = V(...y).normalize(), Z = V(...z); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(Y, Z), Y, Z));
};
const pose = (w, y, z, e, f) => ({ w: V(...w), q: basis(y, z), e: V(...e), f: FINGERS[f] });
export const POSES = {                                  // for the hand on the viewer's right; the other arm is mirrored
  open: pose([.425, .458, .05], [.97, -.16, .16], [-.05, .22, 1], [.37, .43, .02], 'open'),
  up: pose([.45, .52, .08], [.75, .62, .1], [-.2, 0, 1], [.41, .43, .04], 'open'),
  kiss: pose([.158, .395, .375], [-.8, .62, -.12], [-.1, -.1, -1], [.47, .33, .2], 'kiss'),
  blow: pose([.24, .42, .5], [.42, .42, .8], [-.1, .9, -.35], [.47, .34, .22], 'kiss'),
};
{ // hand heart: drawn as one half of a heart in front of the body, then converted into glove space
  const w = [.178, .29, .4], y = [-.5, .86, 0], q = basis(y, [-.86, -.5, 0]), inv = q.clone().invert();
  const L = (...a) => a.map(p => V(p[0], p[1], p[2]).sub(V(...w)).applyQuaternion(inv).divideScalar(1.06));
  const finger = d => L([.14, .36, .4 + d], [.128, .462, .4 + d], [.022, .505, .4 + d], [.009, .392, .4 + d * .8]);
  FINGERS.heart = [finger(-.026), finger(0), finger(.026), L([.158, .352, .4], [.112, .325, .41], [.06, .292, .412], [-.008, .246, .412])];
  POSES.heart = { w: V(...w), q, e: V(.43, .33, .22), f: FINGERS.heart };
}
class Arm {
  constructor(parent, mirror, gloveMat, limbMat) {
    this.grp = new THREE.Group(); if (mirror) this.grp.scale.x = -1; parent.add(this.grp);
    this.tube = new Tube(this.grp, limbMat, 18, 12);
    this.hand = new THREE.Group(); this.hand.scale.setScalar(1.06); this.grp.add(this.hand);
    const palm = this.palm = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), gloveMat); palm.position.y = .066; this.hand.add(palm);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(.029, .0165, 14, 28), gloveMat); cuff.rotation.x = Math.PI / 2; cuff.position.y = .012; this.hand.add(cuff);
    this.f = [0, 1, 2, 3].map(() => new Tube(this.hand, gloveMat, 15, 12));
    this.S = V(.3, .505, 0); this.tmp = F([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]);
  }
  apply(a, b, k, sway = 0) {
    const w = this.hand.position.lerpVectors(a.w, b.w, k); w.y += sway; w.z += Math.sin(k * Math.PI) * .05;
    this.hand.quaternion.slerpQuaternions(a.q, b.q, k);
    const e = V().lerpVectors(a.e, b.e, k), y = V(0, 1, 0).applyQuaternion(this.hand.quaternion);
    this.tube.set([this.S, e, w.clone().addScaledVector(y, -.09), w.clone().addScaledVector(y, .012)], .03, .027);
    const hk = (a.f === FINGERS.heart ? 1 - k : 0) + (b.f === FINGERS.heart ? k : 0);
    this.palm.scale.set(lerp(.053, .042, hk), .056, lerp(.031, .027, hk));
    this.f.forEach((t, i) => {
      this.tmp.forEach((p, j) => p.lerpVectors(a.f[i][j], b.f[i][j], k));
      t.set(this.tmp, i === 3 ? .0235 : .0245, i === 3 ? .0215 : .0225, true);
    });
  }
}

// ------------------------------------------------ sneakers
function loft(len, wf, hf, y0, pow) {                   // rounded shape along z, flat underneath
  const nu = 40, nv = 40, g = gridGeo(nu, nv, true, true), p = g.attributes.position.array; let o = 0;
  for (let j = 0; j <= nv; j++) {
    const u = -Math.cos(j / nv * Math.PI), s = (u + 1) / 2, cap = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.7), 1 / 2.7);
    for (let i = 0; i < nu; i++) {
      const a = i / nu * 6.28318;
      p[o++] = wf(s) * cap * spow(Math.cos(a), pow);
      p[o++] = y0 + hf(s, cap) * spow(Math.sin(a), pow) * (Math.sin(a) < 0 && pow === 1 ? .1 : 1);
      p[o++] = u * len;
    }
  }
  commit(g); return g;
}
function shoe(M) {
  const s = new THREE.Group(), L = .112, wf = k => lerp(.05, .066, sstep(.2, .75, k)), hf = (k, c) => lerp(.082, .062, sstep(.3, .75, k)) * Math.pow(c, .8);
  s.add(new THREE.Mesh(loft(L * 1.04, k => wf(k) * 1.07, (k, c) => .0175 * Math.pow(c, .25), .0185, .45), M.sole));
  s.add(new THREE.Mesh(loft(L, wf, hf, .03, 1), M.glove));
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.037, .0125, 12, 28), M.coral); collar.rotation.x = Math.PI / 2 + .12; collar.position.set(0, .108, -.045); s.add(collar);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), M.glove); tongue.scale.set(.036, .034, .02); tongue.position.set(0, .107, -.001); tongue.rotation.x = -.6; s.add(tongue);
  for (const z0 of [.016, .04]) for (const sd of [-1, 1]) {   // two pairs of red straps meeting in the middle
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const x = i / 10 * .04, z = z0 + x * .28, u = z / L, k = (u + 1) / 2, c = Math.pow(1 - Math.abs(u) ** 2.7, 1 / 2.7), w = wf(k) * c;
      pts.push(V(sd * x, .03 + hf(k, c) * Math.sqrt(1 - (x / w) ** 2) + .001, z));
    }
    s.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .0058, 8), M.lace));
    const e = new THREE.Mesh(new THREE.SphereGeometry(.0058, 10, 8), M.lace); e.position.copy(pts[10]); s.add(e);
  }
  return s;
}

// ------------------------------------------------ the whole character
export class HeartCharacter extends THREE.Group {
  constructor() {
    super();
    const M = this.M = { felt: feltMaterial(), glove: mat(C.glove, .7), limb: mat(C.limb, .5), sole: mat(C.sole, .7), coral: mat(C.coral, .7), lace: mat(C.lace, .6) };
    const up = this.upper = new THREE.Group(); up.position.y = .24; this.add(up);
    const inr = this.inner = new THREE.Group(); inr.position.y = -.24; up.add(inr);
    this.body = new THREE.Mesh(bodyGeo(), M.felt); inr.add(this.body);
    for (const k of [1, -1]) {                          // painted highlights, front and back
      new Stroke(inr, C.shine, 1, .001, .001, k).set([-.352 * k, .842], [-.312 * k, .9], [-.243 * k, .934], .0155);
      new Patch(inr, C.shine, 1, .001, .001, k).ellipse(-.212 * k, .941, .0105, .0095);
      new Patch(inr, C.shine, 1, .001, .001, k).ellipse(-.37 * k, .805, .011, .013);
    }
    this.eyes = [-1, 1].map(s => ({ s, rim: new Patch(inr, C.line, 1, .0015, .004), white: new Patch(inr, 0xfffaf5, 2, .0055, .01, 1, .35), pupil: new Patch(inr, C.pupil, 3, .0155, .001, 1, .3),
      glint: new Patch(inr, 0xffffff, 4, .018, .001), lid: new Stroke(inr, C.line, 2, .002, .006), brow: new Stroke(inr, C.line, 1, .002, .008) }));
    for (const s of [-1, 1]) new Patch(inr, C.blush, 1, .001, .002).ellipse(s * .215, .558, .05, .029);
    this.mouthRim = new Patch(inr, C.line, 1, .0015, .001); this.mouthIn = new Patch(inr, 0x571710, 2, .003, .001); this.tongue = new Patch(inr, C.tongue, 3, .0045, .002);
    this.armR = new Arm(inr, false, M.glove, M.limb); this.armL = new Arm(inr, true, M.glove, M.limb);
    this.legs = [-1, 1].map(s => {
      const sh = shoe(M); sh.scale.setScalar(1.18); sh.position.set(s * .132, 0, .025); sh.rotation.y = s * .8; this.add(sh);
      return { s, sh, t: new Tube(this, M.limb, 10, 12) };
    });
    this.faceKey = ''; this.setFace({}); this.setLegs();
    this.armR.apply(POSES.open, POSES.open, 0); this.armL.apply(POSES.open, POSES.open, 0);
  }
  // open: eyes 0..1, kiss: smile->pucker 0..1, lookX/lookY: pupils, brow: lift
  setFace({ open = 1, openL = open, kiss = 0, lookX = 0, lookY = 0, brow = 0 }) {
    const key = [open, openL, kiss, lookX, lookY, brow].map(v => v.toFixed(3)).join(); if (key === this.faceKey) return; this.faceKey = key;
    for (const e of this.eyes) {
      const s = e.s, o = s < 0 ? openL : open, cx = s * .14, cy = .684, shut = o < .16;
      [e.rim, e.white, e.pupil, e.glint].forEach(p => { p.m.visible = !shut; }); e.lid.m.visible = shut;
      if (shut) e.lid.set([cx - .074, cy - .025], [cx, cy + .028], [cx + .074, cy - .025], .0105);
      else {
        const px = s * .096 + lookX, py = cy - .004 + lookY;
        e.rim.ellipse(cx, cy, .103, .118 * o + .003); e.white.ellipse(cx, cy, .096, .111 * o);
        e.pupil.ellipse(px, lerp(cy, py, o), .056, .074 * o); e.glint.ellipse(px - .031, lerp(cy, py + .031, o), .0125, .016 * o);
      }
      e.brow.set([s * .215, .836 + brow], [s * .165, .879 + brow * 1.15], [s * .112, .869 + brow], .0095);
    }
    const k = kiss, top = u => .571 - .016 * (1 - u * u);
    const smile = t => { const a = t * 6.28318, c = Math.cos(a), n = Math.sin(a), u = spow(c, .85); return n >= 0 ? [.08 * u, top(u)] : [.08 * u, .571 - .103 * Math.pow(-n, .85)]; };
    const puck = t => { const a = t * 6.28318; return [.027 * Math.cos(a), .53 + .03 * Math.sin(a)]; };
    const mix = grow => t => { const a = smile(t), b = puck(t), x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k), dy = y - .528, l = Math.hypot(x, dy) || 1; return [x + x / l * grow, y + dy / l * grow]; };
    this.mouthRim.set(0, .528, mix(.0045)); this.mouthIn.set(0, .528, mix(-.0035));
    this.tongue.m.visible = k < .35;
    if (k < .35) {
      const q = 1 - k * 2;
      this.tongue.set(0, .492, t => { const a = t * 6.28318, c = Math.cos(a), n = Math.sin(a); return [.05 * c * q, n >= 0 ? .492 + .02 * n * q : .492 - .0155 * Math.pow(-n, .8) * q]; });
    }
  }
  setLegs() {                                           // feet stay planted while the body moves
    this.upper.updateMatrix(); const m = this.upper.matrix;
    for (const l of this.legs) {
      const h = V(l.s * .085, .1, 0).applyMatrix4(m), ry = l.sh.rotation.y, c = Math.cos(ry), n = Math.sin(ry);
      const a = V(l.sh.position.x - n * .053, l.sh.position.y + .1, l.sh.position.z - c * .053);
      l.t.set([h, V(h.x, lerp(h.y, a.y, .4), h.z + .004), V(a.x, lerp(h.y, a.y, .7), a.z + .004), a], .033, .031);
    }
  }
}
// small puffy heart for the flying kisses
export function miniHeartGeo() {
  const nu = 40, nv = 18, g = gridGeo(nu, nv, true, true), p = g.attributes.position.array; let o = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const f = j / nv * Math.PI, a = i / nu * 6.28318, r = rad(a, Math.max(1e-3, Math.sin(f)));
    p[o++] = r * Math.sin(a); p[o++] = r * Math.cos(a); p[o++] = .24 * Math.cos(f);
  }
  commit(g); return g;
}
