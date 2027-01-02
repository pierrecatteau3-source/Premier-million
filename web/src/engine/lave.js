import { DEUX_PI, HASARD, bruitL, lisser } from './rendu.js';
import { Ile } from './ile.js';
import { NIVEAU } from './navettes.js';
import { L, PALIERS } from './paliers.js';
import { STYLES } from './montagne.js';
import { Chantier } from './chantier.js';
import { B } from './batiments.js';

/* ───────── La Lave : des îles de roche noire, et du feu dessous. Une seule grande idée par niveau, et de l'air autour.
   1. la mer de lave, ici ; 2. la grande forge, dans forge.js ; 3. le trésor du serpent-monde, dans serpent.js ───────── */
const NOIR = [0x3c343c, 0x332c35, 0x463c42, 0x2c2630], BRAISE = { lum: 0xff6a18, k: 2.2 }, VIF = { lum: 0xffb040, k: 2.4 };
Object.assign(Ile.prototype, {
  /* La croûte noire, et les fissures où la lave affleure */
  croute() {
    if (this.tCroute) return this.tCroute; const at = this.at, N = 512, K = 5, l = new Float32Array(N * N), pt = Array.from({ length: K * K }, () => [0.12 + at.h() * 0.76, 0.12 + at.h() * 0.76]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, X = (u + Math.sin(v * DEUX_PI * 3) * 0.012 + Math.sin(v * DEUX_PI * 11 + u * DEUX_PI * 2) * 0.006) * K, Y = (v + Math.sin(u * DEUX_PI * 4) * 0.012 + Math.sin(u * DEUX_PI * 13 + v * DEUX_PI) * 0.005) * K, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const q = pt[((j + m + K) % K) * K + (i + n + K) % K], d = Math.hypot(i + n + q[0] - X, j + m + q[1] - Y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } l[y * N + x] = b - a; }
    const tracer = (x, c, e) => { const k = document.createElement('canvas'); k.width = k.height = N; const q = k.getContext('2d'), im = q.createImageData(N, N); for (let i = 0; i < l.length; i++) { im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255 * c[3] * lisser(e, e * 0.45, l[i]); } q.putImageData(im, 0, 0); x.drawImage(k, 0, 0); };
    const t = at.trio(512, 512, (x) => { x.fillStyle = '#4c444c'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { const X = at.h() * 512, Y = at.h() * 512, R = 16 + at.h() * 60, g = x.createRadialGradient(X, Y, 0, X, Y, R), c = at.h() > 0.5 ? '112,100,112' : '30,24,30'; g.addColorStop(0, 'rgba(' + c + ',.5)'); g.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); } tracer(x, [14, 9, 12, 0.9], 0.11); at.grain(x, 512, 512, 2200, ['rgba(150,136,150,.2)', 'rgba(12,8,12,.3)'], 2, 7, 2); }, { force: 3.2, bruit: 0.5, ech: 2, grainC: 0.25, rug: [0.5, 0.95] });
    t.braise = at.tex(512, 512, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); tracer(x, [190, 40, 6, 0.4], 0.2); tracer(x, [232, 80, 12, 1], 0.085); tracer(x, [255, 182, 72, 1], 0.035); }); return this.tCroute = t;
  },
  /* Un sol de cendre et de basalte, sombre et mat ; joints : des dalles taillées */
  cendre(dalles) {
    const c = dalles ? 'tDalles' : 'tCendre'; if (this[c]) return this[c]; const at = this.at; return this[c] = at.trio(512, 512, (x, w) => {
      x.fillStyle = '#5b525c'; x.fillRect(0, 0, w, w); for (let i = 0; i < 130; i++) { const X = at.h() * w, Y = at.h() * w, R = 14 + at.h() * 70, g = x.createRadialGradient(X, Y, 0, X, Y, R), q = ['134,122,134', '44,38,46', '104,88,92', '74,64,80'][i % 4]; g.addColorStop(0, 'rgba(' + q + ',.42)'); g.addColorStop(1, 'rgba(' + q + ',0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); }
      if (dalles) { for (let j = 0; j < 8; j++) for (let i = -1; i < 7; i++) { const X = i * 80 + (j % 2) * 40, Y = j * 64; x.fillStyle = ['rgba(150,140,150,.20)', 'rgba(30,26,34,.26)', 'rgba(110,96,104,.16)'][Math.floor(at.h() * 3)]; x.fillRect(X + 3, Y + 3, 74, 58); x.strokeStyle = 'rgba(18,13,18,.85)'; x.lineWidth = 5; x.strokeRect(X, Y, 80, 64); } } else for (let i = 0; i < 60; i++) { let X = at.h() * w, Y = at.h() * w, a = at.h() * 6.3; x.strokeStyle = 'rgba(20,15,20,.55)'; x.lineWidth = 1 + at.h() * 2.5; x.beginPath(); x.moveTo(X, Y); for (let n = 0; n < 5; n++) { a += (at.h() - 0.5) * 1.5; X += Math.cos(a) * 20; Y += Math.sin(a) * 20; x.lineTo(X, Y); } x.stroke(); }
      at.grain(x, w, w, 3600, ['rgba(176,164,176,.18)', 'rgba(20,15,20,.24)'], 1, 4, 2);
    }, { force: 3, bruit: 0.55, ech: 2, grainC: 0.16, rug: [0.62, 1] });
  },
  solNoir(teinte, dalles) { const t = this.cendre(dalles), c = (m) => { const q = m.clone(); q.repeat.set(3.1, 3.1); q.needsUpdate = true; return q; }; return this.at.lisse(teinte, { map: c(t.map), normalMap: c(t.normalMap), roughnessMap: c(t.roughnessMap), roughness: 1 }); },
  /* La pente des îles : elle rougeoie là où elle plonge dans la lave */
  rivageNoir() { const t = this.croute(); return this.at.crochet(this.at.lisse(0xffffff, { map: t.map, normalMap: t.normalMap, roughness: 0.9, emissive: 0xffffff, emissiveMap: t.braise, emissiveIntensity: 0.55 }), 'rivage-noir', '', '{ float pR = smoothstep(-.9, 1.2, vUv.y * 0. + sin(vUv.x * 2.1 + uT * .5) * .5 + sin(vUv.y * 2.7 - uT * .4) * .5); totalEmissiveRadiance *= .35 + .9 * pR; }'); },
  os() { return this.mOs || (this.mOs = this.at.lisse(0xf0dfba, { roughness: 0.6 })); },
  coulee() { if (!this.mCoulee) (this.mCoulee = new this.T.MeshBasicMaterial({ toneMapped: false })).color.setRGB(2.1, 0.62, 0.08); return this.mCoulee; },
  /* La montagne : une croûte noire, et du feu dans les fissures */
  rocBraise(teinte, feu) { const t = this.croute(), m = this.at.mat(teinte, { map: t.map, normalMap: t.normalMap, roughness: 0.8, emissive: feu ?? 0xffffff, emissiveMap: t.braise, emissiveIntensity: 1.9 }); return this.at.crochet(m, 'roc-braise', '', '{ totalEmissiveRadiance *= .55 + .45 * sin(uT * 1.1 + vUv.y * 9. + vUv.x * 3.); }'); },
  /* Chez toi : une hutte de pierre tenue par deux défenses, la porte éclairée par le feu */
  maisonLave(g) {
    const T = this.T, at = this.at, P = (geo, m, x, y, z) => at.pose(geo, m, x, y, z, g), ro = at.mat(0x8a7c86, { map: this.croute().map, normalMap: this.croute().normalMap, roughness: 1 }), c = new T.SphereGeometry(0.84, 30, 18, 0, DEUX_PI, 0, Math.PI / 2), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = 1 + (bruitL(x * 20 + 60, z * 20 + y * 16 + 60) - 0.5) * 0.34; p.setXYZ(i, x * m, y * m * 1.15, z * m); } c.computeVertexNormals(); P(c, ro, 0, 0.02, -0.08);
    const ar = (l, h, e) => { const s = new T.Shape(), r = l / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath(); return new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: false, curveSegments: 14 }); }; P(ar(0.52, 0.72, 0.24), ro, 0, 0.02, 0.6); P(ar(0.38, 0.6, 0.02), this.mSombre, 0, 0.02, 0.84); P(ar(0.3, 0.52, 0.02), this.coulee(), 0, 0.02, 0.85).castShadow = false;
    const C = new Chantier(this); [-1, 1].forEach((s) => { C.tube(this.os(), [[s * 0.5, 0, 0.92], [s * 0.6, 0.55, 0.99], [s * 0.42, 0.95, 0.94], [s * 0.1, 1.1, 0.9]], 0.07, 0.018, 14, 9); C.boite(BRAISE, s * 0.56, 0.5, 0.5, 0.17, 0.2, 0.1, s * 0.8); C.rond(NOIR[1], s * 0.86, 0, 0.6, 0.1, 0.07, 0.5, 6); C.boule(VIF, s * 0.86, 0.56, 0.6, 0.07, 0.1, 0.07, 8); }); C.rond(NOIR[2], 0.34, 0.85, -0.3, 0.2, 0.13, 0.42, 9); C.boule(BRAISE, 0.34, 1.26, -0.3, 0.1, 0.04, 0.1, 8); [[-0.95, 0.35, 0.17], [-0.78, 0.7, 0.12], [0.98, 0.25, 0.15]].forEach((q, i) => C.roc(NOIR[i], q[0], 0.06, q[1], q[2], 0, 0, i)); C.finir(g); this.fumer(0, g, 0.34, 1.35, -0.3);
  },
  rideauBraise() { return this.tBraise || (this.tBraise = this.at.tex(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#1c0f22'); g.addColorStop(0.6, '#45142a'); g.addColorStop(1, '#a8361a'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const X = HASARD(i + 4) * 240 + 8, Y = HASARD(i + 40) * 236 + 12, r = 5 + HASARD(i + 80) * 9; [['#e8601c', 1], ['#ffc24a', 0.55]].forEach(([c, k]) => { x.fillStyle = c; x.beginPath(); x.moveTo(X, Y - r * 1.7 * k); x.quadraticCurveTo(X + r * 0.8 * k, Y - r * 0.2 * k, X + r * 0.45 * k, Y + r * 0.5 * k); x.quadraticCurveTo(X, Y + r * k, X - r * 0.45 * k, Y + r * 0.5 * k); x.quadraticCurveTo(X - r * 0.8 * k, Y - r * 0.2 * k, X, Y - r * 1.7 * k); x.fill(); }); } }, 3, 2)); },
  /* De la roche qui sort de la lave : colonnes, arches et aiguilles */
  recifs(C, l) { l.forEach((q, i) => { const [x, z, s, t] = q; if (this.loinDesIles(x, z) < 1.0 + s * 0.5) return; if (t === 1) { C.tube(NOIR[i % 4], [[x - 1.5 * s, NIVEAU - 0.4, z], [x - 1.2 * s, 1.0 * s, z + 0.1], [x, 1.75 * s, z], [x + 1.25 * s, 0.95 * s, z - 0.1], [x + 1.6 * s, NIVEAU - 0.4, z]], 0.42 * s, 0.36 * s, 14, 7); [-1.5, 1.6].forEach((d, n) => C.roc(NOIR[(i + n) % 4], x + d * s, NIVEAU, z, 0.72 * s, 0.42 * s, 0.62 * s, i + n)); } else if (t === 2) { C.cone(NOIR[i % 4], x, NIVEAU - 0.3, z, 0.62 * s, 2.9 * s, 7, 0.05, i); C.cone(NOIR[(i + 1) % 4], x + 0.55 * s, NIVEAU - 0.3, z + 0.2, 0.42 * s, 1.7 * s, 6, -0.06, i, -0.1); C.roc(NOIR[(i + 2) % 4], x - 0.4 * s, NIVEAU, z + 0.3 * s, 0.5 * s, 0.35 * s, 0.5 * s, i); } else B.orgues(C, x, NIVEAU, z, s * 1.15, i + 1, NOIR, 1.3); }); },
  /* Des dalles de pierre qui voyagent entre les îles. l : [xa, za, xb, zb, durée, taille] */
  dallesMobiles(g, l) {
    const mod = this.modele('dalle', (C) => { C.rond(NOIR[0], 0, -0.16, 0, 0.62, 0.72, 0.2, 8); C.rond(0x564c56, 0, 0.04, 0, 0.72, 0.66, 0.05, 8); C.cone(NOIR[3], 0, -0.16, 0, 0.5, -0.5, 7); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * DEUX_PI; C.boite(BRAISE, Math.cos(a) * 0.665, -0.08, Math.sin(a) * 0.665, 0.04, 0.05, 0.16, -a); } }), o = l.map((q) => this.installer(g, mod, q[0], 0, q[1], 0, q[5] || 1));
    this.vie(0, (t) => o.forEach((m, i) => { const q = l[i], c = (t / q[4] + i * 0.37) % 1, u = c < 0.5 ? c * 2 : 2 - c * 2, e = lisser(0.12, 0.88, u); m.position.set(q[0] + (q[2] - q[0]) * e, NIVEAU + 0.42 + Math.sin(t * 1.3 + i * 2) * 0.05, q[1] + (q[3] - q[1]) * e); m.rotation.y = i + Math.sin(t * 0.3 + i) * 0.15; }), 'decor');
  },
  /* De grands volcans à l'horizon. l : [x, z, rayon, hauteur] */
  volcansLointains(g, l) { const C = new Chantier(this, true), T = this.T; const c = []; l.forEach((q, n) => { const k = new T.CylinderGeometry(0.16, 1, 1, 18, 6, true).translate(0, 0.5, 0), p = k.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), m = (1 - 0.42 * Math.sin(v * Math.PI)) * (1 + (HASARD(Math.round(a * 8) + Math.round(v * 6) * 17 + n * 5) - 0.5) * 0.3); p.setX(i, p.getX(i) * m); p.setZ(i, p.getZ(i) * m); } const d = k.toNonIndexed(); d.computeVertexNormals(); C.g(d, NOIR[n % 4], q[0], NIVEAU - 0.5, q[1], 0, n, 0, q[2], q[3], q[2]); C.rond({ lum: 0xff8a20, k: 2.6 }, q[0], q[3] * 0.985 - 0.9, q[1], q[2] * 0.15, q[2] * 0.15, 0.1, 12); [-0.5, 0.35, 1.3].forEach((a, i) => { const pts = []; for (let j = 0; j <= 6; j++) { const v = 1 - j / 6 * (0.75 + i * 0.1), r = q[2] * (1 - 0.84 * v) * (1 - 0.42 * Math.sin(v * Math.PI)) * 1.05, w = a + Math.sin(j * 1.4 + n + i) * 0.13; pts.push([q[0] + Math.sin(w) * r, NIVEAU - 0.5 + v * q[3], q[1] + Math.cos(w) * r]); } C.tube({ lum: 0xff4a10, k: 1.5 }, pts, q[2] * 0.016, q[2] * 0.03, 12, 5); }); c.push([q[0], q[3] + 0.6, q[1], q[2] * 1.5, 0xff5a1e]); }); C.finir(g); this.halos(g, c, 0.55); },
});

STYLES.lave = { matiere: (I) => I.rocBraise(0xa79aa6), orne: (I, C, h) => { I.chutes(h.g, [[-1.25, 2.55, -0.55, -2.0, 0.34, 2.5, 0.75], [1.5, 1.7, -0.6, 1.9, 0.4, 1.7, 0.8]], { haut: [2.6, 1.1, 0.2], bas: [1.7, 0.32, 0.03], ecume: [3, 1.9, 0.6], lave: 1, vitesse: 0.5 }); } };
/* Ce qui pousse sur la roche : des arbres calcinés, des colonnes, des braises. Une place sur trois reste vide */
const planteNoire = (I, g, x, y, z, t, n) => { const C = I.lot(g); if (n % 3 === 1) B.orgues(C, x, y - 0.05, z, 0.42 + t * 0.34, n, NOIR, 1.5); else if (n % 3 === 2) B.mort(C, x, y, z, 0.62 + t * 0.42, n, 0x2a2228, BRAISE); };
const braises = (I, g, x, y, z, t, n) => { const C = I.lot(g); C.roc(NOIR[n % 4], x, y + t * 0.3, z, t * 1.5, t * 1.1, t * 1.4, n); C.roc(BRAISE, x + 0.02, y + t * 0.24, z + 0.02, t * 1.3, t * 0.9, t * 1.38, n + 3); };
const grandNoir = (I, g, x, y, z, s, n) => { const C = I.lot(g); B.mort(C, x, y, z, s * 1.05, n, 0x2a2228, BRAISE); }, petitNoir = (I, g, x, y, z, s, n) => braises(I, g, x, y, z, s * 0.45, n);

PALIERS.lave0 = {
  plat: true, pose: true, penche: 0.25, hausse: 2.1, lave: 0.2, fleurs: false, air: { n: 90, couleur: [2.2, 0.75, 0.16], vitesse: 0.4, taille: 0.055, brille: true },
  ciel: { tons: [[0.075, 0.05, 0.16], [0.21, 0.09, 0.25], [0.44, 0.15, 0.20], [0.66, 0.25, 0.17]], soleil: 0.35, nuages: 0.4, etoiles: 0.35 }, brume: [L(0.50, 0.19, 0.20), 30, 150],
  jour: { hemi: [0xb8a0ff, 0xff5a1e, 0.42], soleil: [0xffd6c0, 1.15], contre: [0xff6a28, 1.5], ton: 0.35 }, reflet: { haut: [0.26, 0.20, 0.34], bord: [0.52, 0.20, 0.16], bas: [0.62, 0.17, 0.05], soleil: [0.9, 0.72, 0.6], contre: [1.3, 0.5, 0.16], nuage: [0.2, 0.12, 0.2] },
  sol: (I, k) => I.solNoir({ 0: 0xd6cad8, 2: 0xcabfd4, 3: 0xdccad0, 5: 0xc4b8c8 }[k]), plage: (I) => I.rivageNoir(), touffes: [0x8a3a22, 0xc8622a, 0x5a3038], rideau: (I) => I.rideauBraise(), plante: planteNoire, buisson: braises, grand: grandNoir, petit: petitNoir, maison: (I, g) => I.maisonLave(g),
  decor(I, D) {
    const A = D.A, g = D.g, C = new Chantier(I, true), ici = (l) => l.map((q) => [A.x + q[0], A.z + q[1], ...q.slice(2)]);
    /* une grande arche d'où la lave coule, et quelques récifs. Le reste est à la mer */
    I.recifs(C, ici([[13.4, -21.5, 2.5, 1], [-12.2, -19.5, 1.7, 0], [-27, -15, 2.0, 2], [29, -12, 1.9, 0], [-9.6, -11.6, 0.9, 2], [14.2, 4.6, 1.1, 0]])); C.finir(g);
    I.chutes(g, [[A.x + 13.4, 4.1, A.z - 21.2, 0, 1.5, 4.5, 0.2]], { haut: [2.5, 1.0, 0.18], bas: [1.7, 0.34, 0.03], ecume: [2.8, 1.5, 0.45], lave: 1, vitesse: 0.4 }); I.halos(g, [[A.x + 13.4, 0.2, A.z - 20.4, 8, 0xff5a18]], 0.3);
    I.volcansLointains(g, ici([[-34, -56, 17, 15], [9, -70, 20, 18], [47, -54, 15, 12]]));
    I.bulles(g, ici([[-8.8, -6.4, 0.5], [11.2, 0.4, 0.36], [3.6, -12.4, 0.5], [-19.5, -18, 0.6], [20.5, -19.5, 0.6], [-9.6, 7.6, 0.4]]).filter((q) => I.loinDesIles(q[0], q[1]) > 0.9));
    I.dallesMobiles(g, [[-2.6, -9.6, -2.6, -14.6, 19, 1.05], [11.4, 0.2, 10.0, 6.4, 22, 0.95]].map((q) => [A.x + q[0], A.z + q[1], A.x + q[2], A.z + q[3], q[4], q[5]]));
  },
};

export { BRAISE, NOIR, VIF };
