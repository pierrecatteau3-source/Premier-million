import { DEUX_PI, HASARD, bruitL, lisser } from './rendu.js';
import { Ile } from './ile.js';
import { ILES, VIVANTES } from './scene.js';
import { NIVEAU } from './navettes.js';
import { L, PALIERS } from './paliers.js';
import { STYLES } from './montagne.js';
import { Chantier, ECLAIRE } from './chantier.js';
import { B, SOMBRE } from './batiments.js';
import { TERRES } from './terres.js';
import { NOIR } from './lave.js';

/* ───────── La Lave, niveau 3 : le trésor du serpent-monde. Un serpent-dragon fait le tour de l'archipel, comme celui des Vikings
   fait le tour du monde. Au fond, sa tête et ses yeux ; sous les îles, des dunes d'or. Rien ne vole ───────── */
const OR = [0xffc22e, 0xf2b01e, 0xffd24a], VIOLET = 0x9a4cff, RUBIS = 0xff3a50, CORNE = 0xc8a878, PEAU = 0x1d4a44;
/* Les écailles : des losanges qui se recouvrent, et du feu qui passe lentement dessous. vU : le long, autour ; eB : le ventre */
const ECAILLES = `uniform float uT; uniform vec2 uE; uniform vec3 cP, cV; varying vec3 vN, vW; varying vec2 vU; varying float vD, vB;
  void main(){
    float a = vU.x * uE.x, b = vU.y * uE.y; vec2 i = floor(vec2(a + b, a - b)), q = fract(vec2(a + b, a - b)); float bo = min(min(q.x, q.y), min(1. - q.x, 1. - q.y)), h = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5), net = smoothstep(90., 30., vD), cr = q.x + q.y;
    float g = texture2D(tN, vW.xz * .05 + vW.y * .04).b; vec3 n = normalize(vN), c = cP * (.55 + .5 * h + .6 * g) * mix(1., .45 + .75 * cr * .6, net);
    c = mix(c, cV * (.6 + .5 * g) * (.7 + .3 * smoothstep(0., .12, fract(vU.x * uE.x * .5))), vB); n = normalize(n + (vec3(h, fract(h * 7.), fract(h * 13.)) - .5) * .35 * net * (1. - vB));
    c *= 1. - .6 * smoothstep(.13, .02, bo) * (1. - vB) * net; vec3 k = eclaire(c, n, vD, 0.); float fe = smoothstep(.055, .0, bo) * (1. - vB) * net, po = .07 + .93 * smoothstep(.45, .75, texture2D(tN, vec2(vU.x * .012 - uT * .006, vU.y * .3)).b); k += vec3(1.5, .34, .04) * fe * po * .7; gl_FragColor = vec4(k, 1.); }`;
Object.assign(Ile.prototype, {
  matEcailles(o) { return new this.T.ShaderMaterial({ uniforms: { ...this.lumLoin(), uE: { value: new this.T.Vector2(...o.maille) }, uR: { value: o.souffle || 0 }, cP: { value: new this.T.Color(PEAU) }, cV: { value: new this.T.Color(0xa8803c) } }, toneMapped: false, side: this.T.DoubleSide, vertexShader: 'attribute float ventre; uniform float uT, uR; varying vec3 vN, vW; varying vec2 vU; varying float vD, vB; void main(){ vU = uv; vB = ventre; vec3 p = position + normal * uR * sin(uT * .7 - uv.x * .09); vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(p, 1.)).xyz; vec4 m = modelViewMatrix * vec4(p, 1.); vD = length(m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: ECLAIRE + ECAILLES }); },
  /* Le corps : un tube qui suit `l`, [x, y, z, rayon], et sa crête */
  corpsSerpent(g, C, l) {
    const T = this.T, k = new T.CatmullRomCurve3(l.map((q) => new T.Vector3(q[0], q[1], q[2])), false, 'centripetal'), N = 260, M = 18, P = [], R = [], U = [], V = [], D = [], haut = new T.Vector3(0, 1, 0), long = k.getLength(), a = new T.Vector3(), t = new T.Vector3(), s = new T.Vector3(), u = new T.Vector3(), rayon = (v) => { const e = v * (l.length - 1), i = Math.min(l.length - 2, Math.floor(e)), f = e - i, c = f * f * (3 - 2 * f); return l[i][3] * (1 - c) + l[i + 1][3] * c; };
    for (let i = 0; i <= N; i++) {
      const v = i / N; k.getPoint(v, a); k.getTangent(v, t); s.crossVectors(t, haut).normalize(); u.crossVectors(s, t).normalize(); const r = rayon(v), x = v * long;
      for (let j = 0; j <= M; j++) { const w = j / M * DEUX_PI, c = Math.cos(w), d = Math.sin(w), e = d > 0 ? 1 : 0.86; P.push(a.x + (s.x * c + u.x * d * e) * r, a.y + (s.y * c + u.y * d * e) * r, a.z + (s.z * c + u.z * d * e) * r); R.push(s.x * c + u.x * d, s.y * c + u.y * d, s.z * c + u.z * d); U.push(x, j / M); V.push(lisser(-0.45, -0.7, d)); if (i < N && j < M) { const n = i * (M + 1) + j; D.push(n, n + M + 1, n + 1, n + 1, n + M + 1, n + M + 2); } }
      if (i % 3 === 1 && r > 0.5) C.g(C.T_crete || (C.T_crete = new T.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4).scale(0.34, 1, 1).translate(0, 0.42, 0).toNonIndexed()), CORNE, a.x + u.x * r * 0.94, a.y + u.y * r * 0.94, a.z + u.z * r * 0.94, 0, Math.atan2(t.x, t.z), 0, r * 0.5, r * (0.62 + (i % 2) * 0.18), r * 0.5);
    }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(R, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setAttribute('ventre', new T.Float32BufferAttribute(V, 1)); q.setIndex(D); const m = new T.Mesh(q, this.matEcailles({ maille: [0.62, 9], souffle: 0.12 })); m.userData.vivant = true; m.frustumCulled = false; g.add(m);
  },
  /* Un œil : une amande de feu, et une fente qui suit ce qu'elle regarde */
  oeilSerpent(pa, x, y, z, ry, rz, l, h) {
    const T = this.T, u = { tN: { value: this.grainTex }, uT: this.at.U.uT, uP: { value: 0 }, uF: { value: 1 } }, m = new T.Mesh(new T.SphereGeometry(1, 28, 18, 0, Math.PI, 0, Math.PI).rotateY(0), new T.ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D tN; uniform float uT, uP, uF; varying vec2 vP; void main(){ float am = (1. - vP.x * vP.x) * .92, y = vP.y; if (y > am * uF || y < -am * uF * .8) { gl_FragColor = vec4(.012, .02, .02, 1.); return; } vec2 q = vec2(vP.x - uP, y); float r = length(q * vec2(1., .9)), a = atan(q.y, q.x), f = texture2D(tN, vec2(a * .32, r * .12 + uT * .002)).b; vec3 c = mix(vec3(3.0, 2.0, .42), vec3(2.3, .62, .05), smoothstep(.12, .55, r + (f - .5) * .3)); c = mix(c, vec3(.9, .09, .01), smoothstep(.5, .95, r)); float fe = .115 * sqrt(max(0., 1. - q.y * q.y * 1.35)); c *= smoothstep(fe * .8, fe * 1.25, abs(q.x)); c *= .35 + .65 * smoothstep(0., .16, min(am * uF - y, y + am * uF * .8)); gl_FragColor = vec4(c, 1.); }` })); m.position.set(x, y, z); m.rotation.set(0, ry, rz, 'YXZ'); m.scale.set(l, h, 0.7); m.userData.vivant = true; pa.add(m); return u;
  },
  /* La tête, posée sur l'or, de face : le museau, les arcades, la gueule entrouverte sur son feu, les cornes */
  teteSerpent(pa) {
    const T = this.T, g = new T.Group(), C = new Chantier(this, true); g.userData.vivant = true; pa.add(g);
    /* de la pointe du museau à la nuque : [z, demi-largeur, hauteur, bas] */
    const loft = (l, sens, bosse) => {
      const k = new T.CatmullRomCurve3(l.map((q) => new T.Vector3(q[1], q[2], q[0]))), b = new T.CatmullRomCurve3(l.map((q) => new T.Vector3(q[3], 0, q[0]))), N = 54, M = 40, P = [], U = [], V = [], D = []; for (let i = 0; i <= N; i++) { const v = i / N, a = k.getPoint(v), e = b.getPoint(v).x; for (let j = 0; j <= M; j++) { const w = j / M * Math.PI, c = Math.cos(w), s = Math.sin(w), x = Math.sign(c) * Math.pow(Math.abs(c), 0.72) * a.x, y = Math.pow(s, 0.8) * a.y, d = bosse ? bosse(x, v, s) : 0; P.push(x, e + sens * y + d, a.z); U.push(v * 24, j / M * 0.5 + 0.02); V.push(sens < 0 ? 0.75 * s : 0); if (i < N && j < M) { const n = i * (M + 1) + j; D.push(n, n + M + 1, n + 1, n + 1, n + M + 1, n + M + 2); } } }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setAttribute('ventre', new T.Float32BufferAttribute(V, 1)); q.setIndex(D); q.computeVertexNormals(); if (sens < 0) { const o = q.attributes.normal; for (let i = 0; i < o.count; i++) o.setXYZ(i, -o.getX(i), -o.getY(i), -o.getZ(i)); } const m = new T.Mesh(q, this.matEcailles({ maille: [0.95, 15] })); m.userData.vivant = true; m.frustumCulled = false; return m;
    };
    const cloche = (x, c, e) => Math.exp(-((x - c) * (x - c)) / (e * e)), crane = loft([[10.2, 0.6, 0.4, 3.0], [9.9, 2.9, 2.1, 2.9], [8.4, 3.9, 3.0, 2.9], [5.6, 4.0, 3.1, 3.1], [3.0, 4.8, 3.9, 3.5], [0.8, 6.9, 5.4, 4.0], [-1.8, 8.3, 6.6, 4.1], [-5.5, 7.9, 6.6, 3.8], [-9.5, 6.0, 5.6, 3.4]], 1, (x, v, s) => s * (0.75 * cloche(Math.abs(x), 1.9, 0.9) * cloche(v, 0.1, 0.06) /* les narines */ + 0.55 * cloche(x, 0, 0.8) * lisser(0.14, 0.3, v) /* l'arête */ - 1.5 * cloche(Math.abs(x), 5.0, 1.5) * cloche(v, 0.46, 0.09) /* les orbites */ + 1.0 * cloche(Math.abs(x), 4.6, 2.0) * cloche(v, 0.62, 0.08)));
    const machoire = loft([[9.0, 0.6, 0.4, 1.9], [8.7, 2.7, 1.4, 1.9], [6.8, 3.6, 1.8, 2.0], [3.0, 4.4, 2.2, 2.3], [-0.5, 6.3, 2.8, 2.9], [-4, 7.4, 3.2, 3.5], [-8, 6.2, 3.2, 3.4]], -1); g.add(crane, machoire);
    [-1, 1].forEach((s) => {
      /* les arcades, froncées, puis les cornes qui s'ouvrent vers l'avant */
      C.tube(PEAU, [[s * 1.5, 7.3, 4.2], [s * 3.6, 8.7, 3.0], [s * 6.2, 10.2, 1.6], [s * 8.6, 11.0, -1.4]], 0.12, 1.05, 14, 8); [[4.4, 9.6, 2.6, 0.9], [6.2, 10.7, 1.5, 1.25], [7.9, 11.4, -0.2, 1.5]].forEach(([x, y, z, h]) => C.cone(CORNE, s * x, y - 0.2, z, 0.42, h, 5, -0.5, 0, -s * 0.35));
      C.tube(CORNE, [[s * 5.2, 9.9, -4], [s * 9.6, 12.4, -6.2], [s * 14.6, 12.9, -4.6], [s * 18.2, 11.0, -0.4], [s * 19.6, 8.2, 4.2]], 1.55, 0.1, 26, 9); C.boule(PEAU, s * 5.0, 9.7, -3.9, 1.95, 1.7, 1.9, 12); [0.14, 0.27, 0.4, 0.52].forEach((v, i) => C.tore(0x8a6c48, s * [7.5, 9.9, 12.3, 14.6][i], [11.35, 12.45, 12.9, 12.88][i], [-5.5, -6.2, -5.9, -4.6][i], 1.42 - v * 1.1, 0.12, 0, Math.PI / 2 - s * 0.05 * i, 0, 0, 12));
      C.tube(CORNE, [[s * 7.4, 6.4, -4], [s * 10.4, 6.6, -5.4], [s * 13.0, 5.4, -4.0]], 0.9, 0.06, 10, 7); C.tube(CORNE, [[s * 6.8, 4.4, -3], [s * 9.4, 3.9, -4], [s * 11.4, 2.6, -2.6]], 0.7, 0.05, 9, 6);
      /* les dents : de longs crocs devant, de plus petites derrière */
      [[0.9, 9.95, 0.9], [2.1, 9.5, 1.9], [3.1, 8.4, 1.1], [3.55, 7.2, 1.3], [3.7, 6.0, 0.9], [3.85, 4.8, 1.1], [4.3, 3.5, 0.8], [5.1, 2.2, 0.9], [5.9, 1.2, 0.7]].forEach(([x, z, h]) => C.cone(0xf4e6c4, s * x, 3.05 + (z < 3.6 ? 0.35 : 0), z - 0.15, 0.2 + h * 0.1, -h, 6)); [[1.5, 8.5, 0.9], [2.7, 7.6, 1.2], [3.3, 5.6, 0.8], [3.9, 3.9, 0.9]].forEach(([x, z, h]) => C.cone(0xf4e6c4, s * x, 1.85, z, 0.2 + h * 0.08, h, 6));
      C.boule(SOMBRE, s * 1.75, 5.0, 9.55, 0.55, 0.36, 0.4, 9);
    });
    for (let i = 0; i < 7; i++) C.cone(CORNE, 0, 7.0 + i * 0.62 + (i > 3 ? 0.5 : 0), 5.4 - i * 1.9, 0.36 + i * 0.05, 0.8 + i * 0.16, 4, -0.7); C.finir(g);
    const feu = this.brasier(g, 0, 1.7, 5.2, 7.4, 1.9), yeux = [-1, 1].map((s) => this.oeilSerpent(g, s * 5.15, 7.75, 2.15, s * 0.42, s * 0.3, 2.05, 1.5)); this.halos(g, [-1, 1].map((s) => [s * 5.3, 7.8, 3.6, 11, 0xffa028]), 0.34); this.halos(g, [[0, 2.6, 9.5, 9, 0xff5a18]], 0.26);
    /* deux filets de fumée sortent des narines */
    const fu = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => { const o = this.lueur(0x4a4048, 1, g, 0, 0, 0); o.material.blending = T.NormalBlending; o.material.color.setHex(0x3c343c); return [o, s, i / 3 + (s > 0 ? 0.15 : 0)]; }));
    return { g, anime: (t) => { const b = Math.sin(t * 0.7); g.position.y = g.userData.y + b * 0.12; g.rotation.x = b * 0.008; feu.uC.value = 0.35 + 0.35 * b; const p = Math.sin(t * 0.23) * 0.2 + Math.sin(t * 0.61) * 0.07, c = (t / 17) % 1, f = 1 - lisser(0.95, 0.972, c) * lisser(1, 0.978, c); yeux.forEach((u) => { u.uP.value = p; u.uF.value = Math.max(0.03, f); }); fu.forEach(([o, s, d]) => { const u = (t * 0.1 + d) % 1; o.position.set(s * (1.75 + u * 1.6), 5.1 + u * 4.2, 9.9 + u * 2.2); o.scale.setScalar(1.0 + u * 4.2); o.material.opacity = 0.42 * (1 - u) * lisser(0, 0.15, u); }); } };
  },
  /* Un tas de pièces d'or */
  monnaie() {
    if (this.tMonnaie) return this.tMonnaie; const at = this.at; return this.tMonnaie = at.trio(512, 512, (x, w) => {
      x.fillStyle = '#9a6210'; x.fillRect(0, 0, w, w); for (let i = 0; i < 1500; i++) { const X = at.h() * w, Y = at.h() * w, r = 9 + at.h() * 6, a = at.h() * 3.2, e = 0.45 + at.h() * 0.55, c = ['#ffd766', '#f6bd3a', '#e9a524', '#ffe694'][Math.floor(at.h() * 4)]; [-w, 0, w].forEach((dx) => [-w, 0, w].forEach((dy) => { const u = X + dx, v = Y + dy; if (u < -20 || u > w + 20 || v < -20 || v > w + 20) return; x.save(); x.translate(u, v); x.rotate(a); x.scale(1, e); x.fillStyle = '#7a480a'; x.beginPath(); x.arc(0, 1.6, r + 1.2, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(120,70,12,.7)'; x.lineWidth = 1.4; x.beginPath(); x.arc(0, 0, r * 0.68, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,246,200,.45)'; x.beginPath(); x.arc(-r * 0.25, -r * 0.25, r * 0.3, 0, 7); x.fill(); x.restore(); })); }
    }, { force: 3.4, bruit: 0.15, ech: 2, grainC: 0.1, rug: [0.3, 0.55] });
  },
  orBrut() { return this.mOrBrut || (this.mOrBrut = this.at.lisse(0xffc64a, { map: this.mPierre.map, normalMap: this.mPierre.normalMap, roughness: 0.34, metalness: 0.8, emissive: 0x6a3c06, emissiveIntensity: 0.35 })); },
});
/* Ce qui dépasse de l'or. n : lequel ; s : sa taille */
const tresor = (C, x, y, z, s, n, ry) => C.dans(x, y, z, ry ?? n * 1.9, s, () => {
  const o = OR[n % 3], f = 0xb87a18; if (n % 5 === 0) { /* un coffre ouvert */ C.boite(0x6a3018, 0, -0.1, 0, 1.5, 0.75, 0.95); [-0.6, 0.6].forEach((d) => C.boite(f, d, -0.1, 0.02, 0.14, 0.8, 0.98)); C.boite(f, 0, 0.6, 0, 1.56, 0.1, 1.0); C.boule(OR[0], 0, 0.66, 0, 0.66, 0.34, 0.4, 10); C.boite(0x6a3018, 0, 0.7, -0.55, 1.5, 0.75, 0.3, 0, -0.45); [[-0.3, RUBIS], [0.25, 0x40d890]].forEach(([d, c]) => C.cristal({ lum: c, k: 1.1 }, d, 0.9, 0.12, 0.11, 0.26, 0.5, d * 9)); }
  else if (n % 5 === 1) { /* une coupe */ C.rond(o, 0, -0.1, 0, 0.42, 0.3, 0.16, 12); C.rond(f, 0, 0.05, 0, 0.12, 0.1, 0.55, 8); C.rond(o, 0, 0.55, 0, 0.2, 0.56, 0.7, 14); C.rond(f, 0, 1.2, 0, 0.6, 0.6, 0.09, 14); for (let i = 0; i < 6; i++) C.boule({ lum: i % 2 ? RUBIS : 0x50a0ff, k: 0.9 }, Math.cos(i * 1.047) * 0.47, 0.95, Math.sin(i * 1.047) * 0.47, 0.08, 0, 0, 6); }
  else if (n % 5 === 2) { /* une épée plantée */ C.boite(0xc4ccd8, 0, -0.3, 0, 0.26, 2.3, 0.07, 0, 0.12, 0.1); C.dans(-0.2, 1.95, 0.24, 0, 1, () => { C.boite(o, 0, 0, 0, 1.0, 0.15, 0.2, 0, 0.12, 0.1); C.rond(0x5a2018, -0.02, 0.15, 0.02, 0.08, 0.08, 0.5, 7, 0.12, 0, 0.1); C.boule({ lum: RUBIS, k: 1.1 }, -0.08, 0.74, 0.1, 0.13, 0, 0, 8); }); }
  else if (n % 5 === 3) { /* une couronne */ C.rond(o, 0, -0.1, 0, 0.75, 0.8, 0.5, 14); for (let i = 0; i < 7; i++) { const a = i / 7 * DEUX_PI; C.cone(o, Math.cos(a) * 0.7, 0.35, Math.sin(a) * 0.7, 0.24, 0.62, 5); C.boule({ lum: i % 2 ? RUBIS : 0x40d890, k: 0.9 }, Math.cos(a) * 0.8, 0.18, Math.sin(a) * 0.8, 0.1, 0, 0, 7); } }
  else { /* un bouclier rond */ C.rond(0x7a2018, 0, 0.1, 0, 0.95, 0.95, 0.12, 16, 1.15); C.tore(o, 0, 0.16, 0.1, 0.92, 0.1, 1.15 + Math.PI / 2); C.boule(o, 0, 0.2, 0.12, 0.26, 0.22, 0.26, 10); }
});
TERRES.tresor = {
  ombre: 0x2a1204,
  pays: (I) => I.matierePays('tresor', 0xf0c468, I.monnaie(), { loin: [[0.016, 0.007, 0.012], [0.01, 0.005, 0.008]], roughness: 0.5, metal: 0.55, brume: [34, 96] }),
  /* des monceaux d'or : bas contre les îles, hauts sur les côtés */
  relief(x, z, d) { const a = bruitL(x * 2.6 + 200, z * 2.6 + 40), b = bruitL(x * 7 + 20, z * 7 + 300); return 0.22 * lisser(0.6, 2.4, d) + (Math.pow(a, 1.6) * 3.4 + (b - 0.5) * 0.7) * lisser(1.6, 9, d) + lisser(14, 60, d) * 2.2 + (bruitL(x * 21, z * 21) - 0.5) * 0.07; },
  rive: [[0.2, -1.0, 0], [0.9, -0.5, 0], [1.25, -0.02, 0], [1.55, 0.2, 0.05], [2.0, 0.28, 0.4], [2.6, 0.3, 1]],
  fosse: { bords: [1, 0.4, 0.05], fond: [1, 0.3, 0.03], ciel: [0, 0, 0], lave: 1 },
  peupler: [(I, g) => I.semerAutour(g, 3, (n) => HASARD(n + 11), (q, x, y, z, i, k, h) => { const s = Math.min(0.7 + h * 0.6, I.tailleMax(x, z) * 0.9); if (s < 0.35) return; const C = new Chantier(I, true); tresor(C, x, y, z, s, i + k * 2, h * 6); C.finir(q); I.tache(0, x + 0.2 * s, z - 0.1 * s, s, s * 0.8); })],
};

STYLES.lave2 = {
  matiere: (I) => I.rocBraise(0x8a78a0, 0xd060ff), chemin: (I) => I.orBrut(),
  orne: (I, C, h) => { for (let i = 0; i < 9; i++) { const t = [0.9, 1.9, 3.1, 3.7, 4.4, 5.0, 9.4, 10.2, 11.2][i], q = h.pas(t), r = q.r + (i < 2 ? -0.06 : 0.02); B.cristaux(C, Math.cos(q.a) * r, q.y - 0.45, Math.sin(q.a) * r, i < 2 ? 0.34 : 0.7 - (i > 5 ? 0.25 : 0), i, VIOLET, 1.5); } },
};
const pincee = (C, x, y, z, r, n) => { for (let i = 0; i < 8; i++) { const a = i * 2.4, e = r * Math.sqrt(i / 8); C.rond(OR[i % 3], x + Math.cos(a) * e, y + 0.02 + (i % 3) * 0.018, z + Math.sin(a) * e, 0.055, 0.055, 0.02, 8, HASARD(i + n) * 0.5); } };
PALIERS.lave2 = {
  ...PALIERS.lave0, penche: 0.2, hausse: 3.0, lave: undefined, terre: 'tresor', air: { n: 80, couleur: [2.2, 1.3, 0.4], vitesse: 0.25, taille: 0.05, brille: true },
  ciel: { tons: [[0.012, 0.010, 0.022], [0.022, 0.014, 0.032], [0.05, 0.02, 0.04], [0.11, 0.04, 0.045]], soleil: 0, nuages: 0, etoiles: 0 }, brume: [[0.014, 0.006, 0.012], 48, 118],
  jour: { hemi: [0xd8c0b0, 0xff9a30, 0.4], soleil: [0xffe4b0, 1.0], contre: [0xff9a40, 1.0], ton: 0.4 }, reflet: { haut: [0.14, 0.11, 0.16], bord: [0.40, 0.22, 0.10], bas: [0.70, 0.42, 0.10], soleil: [1.3, 0.95, 0.6], contre: [1.1, 0.6, 0.2], nuage: [0, 0, 0] },
  sol: (I, k) => I.solNoir({ 0: 0xb8a4d8, 2: 0xaa98d0, 3: 0xc2a4cc, 5: 0xa492c4 }[k]), touffes: [0xffc93c, 0xe0a020, 0xffe08a], herbe: 3, rideau: (I) => I.rideauBraise(),
  plante: (I, g, x, y, z, t, n) => { const C = I.lot(g), s = 0.6 + t * 0.45; if (n % 4 === 0) { C.boule(OR[0], x, y - 0.05, z, 0.42 * s, 0.2 * s, 0.4 * s, 9); pincee(C, x, y + 0.1 * s, z, 0.34 * s, n); tresor(C, x, y + 0.1 * s, z, 0.3 * s, n * 5); } else if (n % 4 === 2) { /* un œuf dans son nid */ for (let i = 0; i < 9; i++) { const a = i / 9 * DEUX_PI; C.tube(0x4a3424, [[x + Math.cos(a) * 0.34 * s, y + 0.04, z + Math.sin(a) * 0.34 * s], [x + Math.cos(a + 0.5) * 0.36 * s, y + 0.14, z + Math.sin(a + 0.5) * 0.36 * s], [x + Math.cos(a + 1) * 0.32 * s, y + 0.05, z + Math.sin(a + 1) * 0.32 * s]], 0.035, 0.02, 4, 4); } C.boule(0x2f7a6c, x, y + 0.3 * s, z, 0.21 * s, 0.3 * s, 0.21 * s, 12); for (let i = 0; i < 9; i++) { const a = i * 2.4; C.boule(0xffe6a0, x + Math.cos(a) * 0.19 * s, y + (0.16 + (i % 4) * 0.09) * s, z + Math.sin(a) * 0.19 * s, 0.03, 0, 0, 5); } } else if (n % 4 === 1) B.cristaux(C, x, y, z, 0.6 * s, n, VIOLET, 1.3); },
  buisson: (I, g, x, y, z, t, n) => { const C = I.lot(g); if (n % 3) pincee(C, x, y, z, t * 1.1, n); else B.cristaux(C, x, y, z, t * 2.2, n, VIOLET, 1.3); },
  grand: (I, g, x, y, z, s, n) => B.cristaux(I.lot(g), x, y, z, s, n, VIOLET, 1.3), petit: (I, g, x, y, z, s, n) => pincee(I.lot(g), x, y, z, 0.3 * s, n),
  maison: (I, g) => { /* dans la gueule d'un crâne de dragon */ const C = new Chantier(I), o = I.os(), b = 0xe6d3ab; C.boule(o, 0, 0.62, -0.25, 0.72, 0.62, 0.78, 18); C.boite(b, 0, 0.5, 0.45, 0.78, 0.26, 0.72, 0, 0.12); C.boite(b, 0, 0.66, 0.78, 0.5, 0.12, 0.2, 0, 0.2); C.boite(b, 0, 0, 0.35, 0.86, 0.12, 1.0); C.boite({ lum: 0xff7a28, k: 1.5 }, 0, 0.1, 0.3, 0.6, 0.42, 0.3); C.boite(SOMBRE, 0, 0.1, 0.44, 0.72, 0.44, 0.02); C.boite({ lum: 0xffa040, k: 1.9 }, 0, 0.1, 0.46, 0.3, 0.36, 0.02); [-1, 1].forEach((s) => { C.boule(SOMBRE, s * 0.36, 0.84, 0.22, 0.2, 0.17, 0.14, 10); C.boule({ lum: 0xff5a28, k: 2.4 }, s * 0.37, 0.84, 0.3, 0.1, 0.09, 0.07, 9); C.tube(b, [[s * 0.42, 1.05, -0.3], [s * 0.78, 1.45, -0.5], [s * 0.72, 1.9, -0.95]], 0.14, 0.02, 10, 8); C.tube(b, [[s * 0.6, 0.7, -0.5], [s * 0.95, 0.85, -0.75], [s * 1.02, 1.05, -1.1]], 0.1, 0.02, 8, 7); [0.3, 0.52, 0.74].forEach((z, i) => { C.cone(0xfff2d2, s * (0.34 - i * 0.03), 0.52, z, 0.055, -0.24 - (i === 2 ? 0.08 : 0), 6); C.cone(0xfff2d2, s * (0.36 - i * 0.03), 0.1, z + 0.08, 0.045, 0.17, 6); }); C.boule(SOMBRE, s * 0.13, 0.76, 0.84, 0.05, 0.035, 0.06, 7); }); for (let i = 0; i < 7; i++) { const a = i * 0.9; C.rond(0xffcc3c, Math.cos(a) * 0.9, 0.02, 0.5 + Math.sin(a) * 0.3, 0.07, 0.07, 0.03, 8); } C.finir(g); },
  decor(I, D) {
    const g = D.g, C = new Chantier(I, true); let x0 = 99, x1 = -99, z0 = 99, z1 = -99; VIVANTES.forEach((k) => { const p = I.place[k], R = ILES[k].rayon; x0 = Math.min(x0, p.x - R); x1 = Math.max(x1, p.x + R); z0 = Math.min(z0, p.z - R); z1 = Math.max(z1, p.z + R); });
    /* le serpent fait le tour de toutes les îles, où qu'elles soient : x de -1 à 1, z de 0 (derrière) à 1 (devant) */
    const X = (x0 + x1) / 2, l = (x1 - x0) / 2 + 11, F = z0 - 9.5, d = z1 + 9.5 - F; I.corpsSerpent(g, C, [[0, 7.2, -0.13, 4.2], [-0.16, 10.5, -0.2, 4.1], [-0.46, 12.0, -0.19, 4.0], [-0.72, 7.5, -0.1, 3.9], [-0.9, 1.6, 0.02, 3.8], [-1.04, 1.5, 0.18, 3.7], [-1.1, 4.0, 0.32, 3.6], [-1.08, 1.0, 0.5, 3.4], [-0.98, -0.8, 0.72, 3.1], [-0.66, -1.3, 0.93, 2.8], [0, -1.4, 1.02, 2.7], [0.66, -1.3, 0.93, 2.6], [0.98, -0.6, 0.72, 2.6], [1.08, 1.4, 0.5, 2.5], [1.1, 3.6, 0.34, 2.45], [1.02, 1.2, 0.18, 2.4], [0.92, 2.4, 0.04, 2.3], [0.74, 7.0, -0.07, 2.15], [0.56, 6.4, -0.06, 1.9], [0.45, 1.8, 0.0, 1.55], [0.38, 0.6, 0.06, 1.2], [0.31, 1.6, 0.1, 0.8], [0.27, 3.4, 0.1, 0.4], [0.28, 4.6, 0.08, 0.08]].map((q) => [X + q[0] * l, q[1] + NIVEAU, F + q[2] * d, q[3]]));
    const t = I.teteSerpent(g); t.g.position.set(X, 0, F); t.g.userData.y = NIVEAU + 1.4; I.vie(0, t.anime, 'decor');
    /* quelques trésors à sa taille, à demi enfouis */
    [[-0.52, 0.16, 3.0, 3, 0.3], [0.56, 0.2, 2.6, 0, -0.5], [-0.86, 0.36, 3.2, 2, 0.4]].forEach(([x, z, s, n, r]) => { const a = X + x * l, b = F + z * d; if (I.loinDesIles(a, b) > s * 0.8 + 1.5) tresor(C, a, I.surSol(a, b) - 0.25 * s, b, s, n, r); }); C.finir(g);
    /* au bord des îles, l'or déborde */
    VIVANTES.forEach((k) => { const q = new Chantier(I); I.tourIle(k, Math.round(ILES[k].rayon * 2.2), -0.05, (x, z, a, devant, i) => { if (i % 3 === 0) { q.boule(OR[i % 2], x, -0.06, z, 0.5, devant ? 0.16 : 0.3, 0.46, 9); pincee(q, x, devant ? 0.06 : 0.2, z, 0.3, i); if (i % 6 === 0) q.cristal({ lum: [RUBIS, 0x40d890][(i / 6) % 2], k: 1.1 }, x * 0.98, 0.1, z * 0.98, 0.07, 0.2, 0.5, i); } else q.roc(NOIR[i % 4], x, 0.0, z, 0.3, 0.2, 0.28, i); }); q.finir(D.ile(k)); });
  },
};
