import { DEUX_PI, HASARD, bruitL, lisser } from './rendu.js';
import { Ile } from './ile.js';
import { NIVEAU } from './navettes.js';
import { LAC, TAILLE, TERRES, rond } from './terres.js';

/* ───────── La Banquise : des îles de neige sur la glace, cernées d'eau sombre.
   Trois niveaux : sapins et icebergs ; puis le lac gelé et ses manchots ; puis le village d'igloos et ses drapeaux ───────── */
const TONS = { 0: 0xf2f6ff, 2: 0xe6f1ff, 3: 0xf3eefc, 5: 0xe3f1f8 };
Object.assign(Ile.prototype, {
  neige() {
    if (this.tNeige) return this.tNeige; const at = this.at; return this.tNeige = at.trio(512, 512, (x, w, H) => {
      x.fillStyle = '#e9f0f8'; x.fillRect(0, 0, w, H); for (let i = 0; i < 70; i++) { const X = at.h() * w, Y = at.h() * H, R = 24 + at.h() * 90, g = x.createRadialGradient(X, Y, 0, X, Y, R), c = at.h() > 0.5 ? '255,255,255' : '176,206,232'; g.addColorStop(0, 'rgba(' + c + ',.34)'); g.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); }
      at.grain(x, w, H, 2600, ['rgba(255,255,255,.6)', 'rgba(150,186,218,.16)'], 1, 2.5, 1.6);
    }, { force: 1.5, bruit: 0.55, ech: 2, grainC: 0.04, rug: [0.55, 0.95] });
  },
  /* La glace vive : bleue, lisse, taillée à facettes */
  glace() { return this.mGlace || (this.mGlace = this.at.mat(0xa6d8f0, { roughness: 0.16, metalness: 0.05, emissive: 0x2c7fa8, emissiveIntensity: 0.22 })); },
  poudreuse() { if (this.mPoudre) return this.mPoudre; const t = this.neige(); return this.mPoudre = this.at.lisse(0xf6f9ff, { map: t.map, normalMap: t.normalMap, roughness: 0.9 }); },
  sapinsVerts() { if (this.mSapin) return this.mSapin; const F = this.F[0], o = { map: F.map, normalMap: F.normalMap, roughness: 1 }; return this.mSapin = [0x5b9a86, 0x4a8a80].map((c) => this.at.translucide(this.at.mat(c, o), 0.8, 1.0, 0.9, this.ventF)); },
  /* Un sapin chargé de neige : chaque étage vert porte son manteau blanc */
  sapinNeige(M, x, y, z, s, n) {
    const T = this.T, at = this.at, g = new T.Group(), V = this.sapinsVerts()[n % 2], cone = (r, h, i) => { const c = new T.ConeGeometry(r, h, 12, 2), p = c.attributes.position; for (let v = 0; v < p.count; v++) { const m = 1 + (HASARD((v % 13) * 7 + i * 31 + n) - 0.5) * 0.26; p.setX(v, p.getX(v) * m); p.setZ(v, p.getZ(v) * m); } c.computeVertexNormals(); return c; };
    g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = n * 1.7; M.add(g); at.pose(new T.CylinderGeometry(0.05, 0.09, 0.46, 7), this.ecorce, 0, 0.2, 0, g);
    [[0.52, 0.6, 0.56], [0.42, 0.52, 0.9], [0.3, 0.46, 1.2]].forEach((u, i) => { at.pose(cone(u[0], u[1], i), V, 0, u[2], 0, g); at.pose(cone(u[0] * 0.84, u[1] * 0.74, i + 5), this.poudreuse(), 0, u[2] + u[1] * 0.17, 0, g); });
  },
  /* Un iceberg : deux ou trois blocs à facettes, coiffés de neige */
  iceberg(M, x, y, z, s, n) {
    const T = this.T, at = this.at, g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = n * 2.1; M.add(g);
    [[0, 0, 0.62, 1.5], [0.62, 0.2, 0.42, 0.85], [-0.5, 0.34, 0.36, 0.6]].slice(0, 2 + n % 2).forEach(([a, b, r, h], i) => { const q = new T.CylinderGeometry(r * 0.42, r, h, 6, 2), p = q.attributes.position; for (let v = 0; v < p.count; v++) { const k = 1 + (HASARD(Math.round(p.getX(v) * 90) + Math.round(p.getZ(v) * 70) + n * 13 + i) - 0.5) * 0.3; p.setXYZ(v, p.getX(v) * k + (p.getY(v) > 0 ? r * 0.2 : 0), p.getY(v) * (p.getY(v) > 0 ? k : 1), p.getZ(v) * k); } q.computeVertexNormals(); at.pose(q, this.glace(), a, h / 2 - 0.1, b, g).rotation.y = i * 1.3; const c = at.pose(this.boule(r * 0.58, n + i, 2), this.poudreuse(), a + r * 0.2, h - 0.1, b, g); c.scale.y = 0.34; });
  },
  /* Des briques de glace en rangs, pour les igloos */
  briques() { return this.mBriques || (this.mBriques = this.at.lisse(0xffffff, this.at.trio(256, 128, (x) => { x.fillStyle = '#9cc3dd'; x.fillRect(0, 0, 256, 128); for (let j = 0; j < 5; j++) for (let i = -1; i < 9; i++) { x.fillStyle = ['#f4f9ff', '#e6f1fb', '#dcebf8'][Math.floor(this.at.h() * 3)]; x.fillRect(i * 30 + (j % 2) * 15 + 1.5, j * 25.6 + 1.5, 27, 22.6); } }, { fois: 2, force: 3.4, bruit: 0.25, ech: 2, grainC: 0.05, rug: [0.5, 0.9] }))); },
  igloo(M, x, y, z, s, tour) {
    const T = this.T, at = this.at, g = new T.Group(), P = (geo, m, a, b, c) => at.pose(geo, m, a, b, c, g); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = tour; M.add(g); const b = this.briques();
    P(new T.SphereGeometry(0.8, 32, 14, 0, DEUX_PI, 0, Math.PI / 2), b, 0, 0, 0).scale.y = 0.92; const tu = P(new T.CylinderGeometry(0.34, 0.36, 0.5, 20, 1, true, Math.PI / 2, Math.PI), at.lisse(0xffffff, { map: b.map, normalMap: b.normalMap, side: T.DoubleSide }), 0, 0, 0.86); tu.rotation.set(-Math.PI / 2, 0, 0); P(new T.TorusGeometry(0.345, 0.055, 8, 24, Math.PI), this.poudreuse(), 0, 0, 1.11);
    P(new T.CircleGeometry(0.31, 20, 0, Math.PI), at.lisse(0x24384a, { roughness: 0.9 }), 0, 0, 1.0); P(new T.CircleGeometry(0.2, 18, 0, Math.PI), this.feu, 0, 0, 1.01).castShadow = false; for (let i = 0; i < 9; i++) { const a = i / 9 * DEUX_PI + 0.35; if (Math.sin(a) > 0.85) continue; P(this.boule(0.16, i, 1), this.poudreuse(), Math.cos(a) * 0.84, 0, Math.sin(a) * 0.84).scale.y = 0.5; } return g;
  },
  /* Chez toi, sur la Banquise : un grand igloo, son sapin, sa luge et son traîneau de bûches */
  maisonBanquise(g) {
    const T = this.T, at = this.at, P = (geo, m, x, y, z) => at.pose(geo, m, x, y, z, g); this.igloo(g, 0, 0.02, -0.1, 1.05, 0); P(new T.CylinderGeometry(0.06, 0.07, 0.42, 10), this.fer, 0.42, 0.86, -0.3); P(new T.ConeGeometry(0.1, 0.09, 10), this.fer, 0.42, 1.12, -0.3);
    P(new T.CylinderGeometry(0.016, 0.02, 1.5, 7), this.bois, -0.86, 0.75, 0.2); const f = new T.Shape(); f.moveTo(0, 0); f.lineTo(0.42, 0.11); f.lineTo(0, 0.24); P(new T.ShapeGeometry(f), at.lisse(0xc8372a, { side: T.DoubleSide }), -0.85, 1.24, 0.2); P(new T.SphereGeometry(0.035, 10, 8), this.or3, -0.86, 1.52, 0.2);
    [[0, 0.06], [0.14, 0.06], [0.07, 0.17]].forEach((q) => { P(new T.CylinderGeometry(0.065, 0.065, 0.36, 10), this.ecorce, 0.82 + q[0], q[1], 0.34).rotation.x = Math.PI / 2; }); [-1, 1].forEach((c) => { P(new T.CylinderGeometry(0.018, 0.022, 0.34, 6), this.fer, c * 0.52, 0.17, 1.14); P(new T.BoxGeometry(0.1, 0.13, 0.1), this.feu, c * 0.52, 0.4, 1.14).castShadow = false; P(new T.ConeGeometry(0.1, 0.08, 4), this.fer, c * 0.52, 0.5, 1.14).rotation.y = Math.PI / 4; });
  },
  /* Le rideau du théâtre : des flocons sur un bleu de nuit polaire */
  rideauNeige() { return this.tGivre || (this.tGivre = this.at.tex(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#174a73'); g.addColorStop(1, '#2f83a8'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#eaf6ff'; x.lineCap = 'round'; for (let i = 0; i < 20; i++) { const r = 6 + HASARD(i + 80) * 9; x.save(); x.translate(HASARD(i + 4) * 236 + 10, HASARD(i + 40) * 236 + 10); x.scale(0.72, 1); x.lineWidth = 2.4; for (let n = 0; n < 6; n++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, r); x.moveTo(0, r * 0.6); x.lineTo(r * 0.28, r * 0.86); x.moveTo(0, r * 0.6); x.lineTo(-r * 0.28, r * 0.86); x.stroke(); } x.restore(); } }, 3, 2)); },
  manchots(g, l) {
    const T = this.T, S = (r) => new T.SphereGeometry(r, 14, 10), n = 0x1d2633, b = 0xfaf7ee, o = 0xf09a2a, geo = this.souder([[S(0.2), n, 0, 0.3, 0, 0, 0, 0, 0.92, 1.4, 0.86], [S(0.17), b, 0, 0.27, 0.05, 0, 0, 0, 0.86, 1.36, 0.86], [S(0.135), n, 0, 0.64, 0.02], [S(0.07), b, 0.055, 0.64, 0.085, 0, 0, 0, 0.9, 1.1, 0.7], [S(0.07), b, -0.055, 0.64, 0.085, 0, 0, 0, 0.9, 1.1, 0.7], [S(0.02), 0x0c1016, 0.05, 0.665, 0.135], [S(0.02), 0x0c1016, -0.05, 0.665, 0.135], [new T.ConeGeometry(0.035, 0.12, 8), o, 0, 0.615, 0.18, Math.PI / 2, 0, 0], [S(0.07), o, 0.08, 0.02, 0.06, 0, 0, 0, 0.9, 0.35, 1.3], [S(0.07), o, -0.08, 0.02, 0.06, 0, 0, 0, 0.9, 0.35, 1.3], [S(0.1), n, 0.2, 0.34, 0, 0, 0, 0.35, 0.3, 1.6, 0.75], [S(0.1), n, -0.2, 0.34, 0, 0, 0, -0.35, 0.3, 1.6, 0.75]]);
    const m = new T.InstancedMesh(geo, this.mManchot || (this.mManchot = this.at.lisse(0xffffff, { vertexColors: true, roughness: 0.5 })), l.length), e = new T.Euler(0, 0, 0, 'YXZ'); m.frustumCulled = false; m.userData.vivant = true; g.add(m);
    /* ils se dandinent ; un sur trois glisse sur le ventre */
    this.vie(0, (t) => { l.forEach((q, i) => { const u = i % 3 === 2, w = t * (u ? 0.5 : 0.22) + i * 1.7, r = u ? q[3] : 0.35, x = q[0] + Math.cos(w) * r * 1.15, z = q[1] + Math.sin(w) * r, c = Math.atan2(-Math.sin(w), Math.cos(w)); m.setMatrixAt(i, this.m4.compose(this.v1.set(x, q[2] + (u ? 0.14 : 0), z), this.q.setFromEuler(u ? e.set(1.35, c, 0) : e.set(0, c, Math.sin(t * 6 + i) * 0.11)), this.v2.setScalar(1.25 + (i % 4) * 0.12))); }); m.instanceMatrix.needsUpdate = true; }, 'terre');
  },
});

TERRES.banquise = {
  ombre: 0x274a6a, source: 0.35, touffes: null, air: { n: 320, couleur: [0.96, 0.98, 1], vitesse: -0.55, taille: 0.085 },
  sol: (I, k) => { const t = I.neige(), c = (m) => { const q = m.clone(); q.repeat.set(3.1, 3.1); q.needsUpdate = true; return q; }; return I.at.lisse(TONS[k], { map: c(t.map), normalMap: c(t.normalMap), roughness: 0.9 }); },
  plage: (I) => I.at.lisse(0x8fcbe8, { normalMap: I.neige().normalMap, roughness: 0.22, emissive: 0x1f6d96, emissiveIntensity: 0.18 }), rideau: (I) => I.rideauNeige(),
  pays: (I) => I.matierePays('banquise', 0xe6eef8, I.neige(), { loin: [[0.66, 0.78, 0.88], [0.085, 0.095, 0.115]], roughness: 0.9 }),
  /* des congères basses, puis des montagnes blanches à l'horizon */
  relief(x, z, d) { const w = bruitL(x * 1.7 + 200, z * 1.7 + 30) * 2.2, q = 0.5 + 0.5 * Math.sin((x * 0.4 + z * 0.9) * 0.55 + w * 3), n = bruitL(x * 2.6 + 70, z * 2.6 + 190), m = 1 - Math.abs(bruitL(x * 1.15 + 20, z * 1.15 + 120) * 2 - 1); return 0.3 * lisser(0.6, 2.4, d) + (q * 0.5 + n * 0.9 - 0.35) * (0.1 + 1.3 * lisser(1.5, 10, d)) * lisser(0, 3, d) + Math.pow(m, 3) * 15 * lisser(15, 48, d) + (bruitL(x * 14, z * 14) - 0.5) * 0.05; },
  /* la glace casse net au bord de l'eau */
  rive: [[0.5, -1.1, 0], [1.22, -0.5, 0], [1.3, 0.3, 0], [1.42, 0.36, 0], [1.9, 0.38, 0.3], [2.6, 0.3, 1]],
  fosse: { bords: [0.10, 0.44, 0.58], fond: [0.012, 0.11, 0.20], ciel: [0.66, 0.80, 0.92], glacons: 1 },
  plante: (I, ...a) => I.sapinNeige(...a), buisson: (I, g, x, y, z, t, n) => { I.at.pose(I.boule(t * 1.7, n, 1), I.poudreuse(), x, y + t * 0.3, z, g).scale.y = 0.7; },
  peupler: [
    /* sapins, icebergs et congères */
    (I, g) => I.semerAutour(g, 10, (n) => HASARD(n + 3), (q, x, y, z, i, k, h) => {
      const e = I.tailleMax(x, z); if (i % 5 < 2) { const s = Math.min(1.5 + h * 0.7, e * 1.2); if (s > 0.5) { I.sapinNeige(q, x, y, z, s, i + k); I.tache(0, x + 0.9 * s, z - 0.45 * s, 1.0 * s, 0.5 * s); } } else if (i % 5 < 4) { const s = Math.min(1.0 + h * 1.1, e * 1.1); if (s > 0.3) { I.iceberg(q, x, y, z, s, i + k); I.tache(0, x + 0.7 * s, z - 0.35 * s, 1.2 * s, 0.7 * s); } } else [0, 1, 2].forEach((n) => { I.at.pose(I.boule(0.5 - n * 0.12, i + n * 3 + k, 2), I.poudreuse(), x + n * 0.5 - 0.4, y, z + (n % 2) * 0.4, q).scale.y = 0.5; });
    }),
    /* le lac gelé, et ses manchots */
    (I, g, y, A) => {
      const T = I.T, at = I.at, X = A.x + LAC[0], Z = A.z + LAC[1], Y = NIVEAU - 0.06, t = at.trio(512, 512, (x) => { x.fillStyle = '#9fd3ea'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 40; i++) { const a = at.h() * 512, b = at.h() * 512, r = 30 + at.h() * 90, d = x.createRadialGradient(a, b, 0, a, b, r), c = i % 2 ? '224,244,252' : '92,168,204'; d.addColorStop(0, 'rgba(' + c + ',.5)'); d.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = d; x.fillRect(0, 0, 512, 512); } x.strokeStyle = 'rgba(244,252,255,.8)'; for (let i = 0; i < 15; i++) { let a = at.h() * 512, b = at.h() * 512, w = at.h() * 6.3; x.lineWidth = 1.2 + at.h() * 2.4; x.beginPath(); x.moveTo(a, b); for (let n = 0; n < 8; n++) { w += (at.h() - 0.5) * 1.1; a += Math.cos(w) * 42; b += Math.sin(w) * 42; x.lineTo(a, b); } x.stroke(); } }, { force: 0.5, bruit: 0.4, ech: 2, grainC: 0.04, rug: [0.06, 0.3] }), eau = at.pose(rond(T, 4.6 * TAILLE), at.lisse(0xffffff, t), X, Y, Z, g), u = eau.geometry.attributes.uv, p = eau.geometry.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) * 0.14, p.getZ(i) * 0.14); eau.scale.x = 1.15; eau.userData.vivant = true;
      I.manchots(g, [[0.4, 0.9], [1.5, -0.8], [0, 0, 2.2], [-1.6, 1.3], [-0.9, -1.6], [0.2, 0.1, 1.5], [2.2, 0.9], [1.0, 2.1]].map((q) => [X + q[0] * TAILLE, Z + q[1] * TAILLE, Y, q[2] || 0]));
      [[-3.9, 1.6, 1.9], [-4.4, -0.8, 1.5], [-2.6, -3.5, 1.9], [0.6, -4.1, 1.6], [0.9, 4.1, 1.3]].forEach((q, i) => { const a = X + q[0] * TAILLE, b = Z + q[1] * TAILLE; if (i % 2) I.iceberg(g, a, y(a, b) - 0.05, b, q[2], i); else I.sapinNeige(g, a, y(a, b) - 0.05, b, q[2], i); I.tache(1, a + 0.9 * q[2], b - 0.45 * q[2], q[2], q[2] * 0.5); });
      /* le trou du pêcheur */
      { const a = X - 1.9, b = Z - 0.3; at.pose(new T.CylinderGeometry(0.34, 0.34, 0.03, 20), at.lisse(0x0e3a52, { roughness: 0.1 }), a, Y + 0.015, b, g); for (let i = 0; i < 9; i++) { const w = i / 9 * DEUX_PI; at.pose(I.boule(0.1, i, 1), I.poudreuse(), a + Math.cos(w) * 0.38, Y + 0.03, b + Math.sin(w) * 0.38, g); } at.pose(new T.BoxGeometry(0.36, 0.05, 0.26), I.bois, a - 0.75, Y + 0.26, b, g); [-0.13, 0.13].forEach((d) => at.pose(new T.BoxGeometry(0.05, 0.26, 0.22), I.bois, a - 0.75 + d, Y + 0.13, b, g)); at.pose(new T.CylinderGeometry(0.012, 0.016, 0.95, 6), I.bois, a - 0.35, Y + 0.42, b, g).rotation.z = -1.0; }
    },
    /* un village d'igloos, et des fanions de couleur entre deux mâts */
    (I, g, y, A) => {
      const T = I.T, at = I.at; [[-7.5, -9.8, 1.4, 0.6], [-7.7, -13.0, 1.2, 0.25], [7.8, -9.8, 1.45, -0.6]].forEach((q) => { const x = A.x + q[0], z = A.z + q[1]; I.tache(2, x + 1.1, z - 0.55, 2.0, 1.4); I.igloo(g, x, y(x, z) - 0.06, z, q[2], q[3]); });
      const C = [0xd2452c, 0xf0bd4a, 0x2f86b8, 0xf7efdc].map((c) => at.lisse(c, { side: T.DoubleSide, roughness: 0.9 })); [[-4.9, -10.2, -2.6, -12.0], [3.0, -12.0, 5.2, -10.4]].forEach((q) => { const a = new T.Vector3(A.x + q[0], 0, A.z + q[1]), b = new T.Vector3(A.x + q[2], 0, A.z + q[3]); [a, b].forEach((v) => { v.y = y(v.x, v.z); at.pose(new T.CylinderGeometry(0.05, 0.07, 3.2, 8), I.bois, v.x, v.y + 1.5, v.z, g); at.pose(new T.SphereGeometry(0.1, 12, 8), I.or3, v.x, v.y + 3.15, v.z, g); v.y += 2.95; }); const d = Math.atan2(-(b.z - a.z), b.x - a.x); for (let i = 1; i < 12; i++) { const u = i / 12, f = new T.Shape(); f.moveTo(-0.14, 0); f.lineTo(0.14, 0); f.lineTo(0, -0.36); const p = a.clone().lerp(b, u); at.pose(new T.ShapeGeometry(f), C[i % 4], p.x, p.y - Math.sin(u * Math.PI) * 0.55, p.z, g).rotation.y = d; } });
    },
  ],
};
