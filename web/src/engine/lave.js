import { DEUX_PI, HASARD, bruitL, lisser } from './rendu.js';
import { Ile } from './ile.js';
import { NIVEAU } from './navettes.js';
import { LAC, TAILLE, TERRES, rond } from './terres.js';

/* ───────── La Lave : des îles de terre rousse au milieu d'une roche noire qui rougeoie, chacune dans son anneau de lave.
   Trois niveaux : orgues de basalte et ossements ; puis le lac de lave et ses dinosaures ; puis les petits volcans ───────── */
const TONS = { 0: 0xd99a6c, 2: 0xcf8a66, 3: 0xe0a06a, 5: 0xc78468 };
Object.assign(Ile.prototype, {
  /* La croûte noire, et les fissures où la lave affleure */
  croute() {
    if (this.tCroute) return this.tCroute; const at = this.at, N = 512, K = 5, l = new Float32Array(N * N), pt = Array.from({ length: K * K }, () => [0.12 + at.h() * 0.76, 0.12 + at.h() * 0.76]);
    /* des plaques qui se rejoignent d'un bord à l'autre de l'image : l'écart entre les deux plus proches dessine la fissure */
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, X = (u + Math.sin(v * DEUX_PI * 3) * 0.012 + Math.sin(v * DEUX_PI * 11 + u * DEUX_PI * 2) * 0.006) * K, Y = (v + Math.sin(u * DEUX_PI * 4) * 0.012 + Math.sin(u * DEUX_PI * 13 + v * DEUX_PI) * 0.005) * K, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const q = pt[((j + m + K) % K) * K + (i + n + K) % K], d = Math.hypot(i + n + q[0] - X, j + m + q[1] - Y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } l[y * N + x] = b - a; }
    const tracer = (x, c, e) => { const k = document.createElement('canvas'); k.width = k.height = N; const q = k.getContext('2d'), im = q.createImageData(N, N); for (let i = 0; i < l.length; i++) { im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255 * c[3] * lisser(e, e * 0.45, l[i]); } q.putImageData(im, 0, 0); x.drawImage(k, 0, 0); };
    const t = at.trio(512, 512, (x) => { x.fillStyle = '#564640'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { const X = at.h() * 512, Y = at.h() * 512, R = 16 + at.h() * 60, g = x.createRadialGradient(X, Y, 0, X, Y, R), c = at.h() > 0.5 ? '118,92,80' : '34,24,22'; g.addColorStop(0, 'rgba(' + c + ',.5)'); g.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); } tracer(x, [18, 10, 8, 0.9], 0.11); at.grain(x, 512, 512, 2200, ['rgba(160,130,116,.2)', 'rgba(14,8,8,.3)'], 2, 7, 2); }, { force: 3.2, bruit: 0.5, ech: 2, grainC: 0.25, rug: [0.55, 0.95] });
    t.braise = at.tex(512, 512, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); tracer(x, [190, 40, 6, 0.4], 0.2); tracer(x, [232, 80, 12, 1], 0.085); tracer(x, [255, 182, 72, 1], 0.035); }); return this.tCroute = t;
  },
  basalte() { if (this.mBasalte) return this.mBasalte; const g = this.galet; return this.mBasalte = this.at.mat(0x6e5f5e, { map: g.map, normalMap: g.normalMap, roughness: 0.85 }); },
  coulee() { if (!this.mCoulee) (this.mCoulee = new this.T.MeshBasicMaterial({ toneMapped: false })).color.setRGB(1.9, 0.5, 0.06); return this.mCoulee; },
  os() { return this.mOs || (this.mOs = this.at.lisse(0xf0dfba, { roughness: 0.6 })); },
  feuillesRousses() { if (this.mRousses) return this.mRousses; const F = this.F[0], o = { map: F.map, normalMap: F.normalMap, roughnessMap: F.roughnessMap, roughness: 1 }; return this.mRousses = [0xd2542c, 0xe88a34, 0xb23a2c, 0xf0ab48].map((c) => this.at.translucide(this.at.mat(c, o), 1.3, 0.85, 0.35, this.ventF)); },
  /* Un faisceau de colonnes à six pans */
  orgues(M, x, y, z, s, n) { const T = this.T, g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = n; M.add(g); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.19 * Math.sqrt(i) * 1.15, h = (1.5 - r * 1.25) * (0.75 + HASARD(i + n * 9) * 0.5); this.at.pose(new T.CylinderGeometry(0.185, 0.2, h, 6), this.basalte(), Math.cos(a) * r, h / 2 - 0.1, Math.sin(a) * r, g).rotation.y = i * 0.4; } },
  /* Une cage thoracique à demi enterrée, et son crâne */
  ossements(M, x, y, z, s, n) {
    const T = this.T, g = new T.Group(), P = (geo, a, b, c) => this.at.pose(geo, this.os(), a, b, c, g); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = n * 1.3; M.add(g); P(new T.CapsuleGeometry(0.055, 1.9, 4, 8), 0, 0.58, -0.1).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) { const r = 0.55 - Math.abs(i - 2) * 0.07; [-1, 1].forEach((c) => { const m = P(new T.TorusGeometry(r, 0.042, 7, 14, 2.3), c * 0.02, 0.58 - r * 0.96, -0.8 + i * 0.32); m.rotation.set(0, c > 0 ? 0 : Math.PI, 0.72); }); }
    const k = new T.Group(); k.position.set(0, 0.3, 1.35); g.add(k); const q = P(this.boule(0.3, n, 2), 0, 0, 0); k.add(q); q.scale.set(0.9, 0.85, 1.25); const b = P(new T.BoxGeometry(0.3, 0.16, 0.42), 0, 0, 0); k.add(b); b.position.set(0, -0.08, 0.38); [-1, 1].forEach((c) => { const o = this.at.pose(new T.SphereGeometry(0.075, 10, 8), this.fer, c * 0.17, 0.08, 0.24, k); o.scale.z = 0.7; const d = P(new T.ConeGeometry(0.06, 0.4, 7), 0, 0, 0); k.add(d); d.position.set(c * 0.16, 0.34, 0.02); d.rotation.x = 0.5; });
  },
  /* Un petit cône qui fume, sa lave au sommet et sur un flanc */
  volcanet(M, x, y, z, s, n) {
    const T = this.T, g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = n * 0.7; M.add(g); const c = new T.CylinderGeometry(0.34, 1.25, 1.5, 22, 7, true), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), v = (p.getY(i) + 0.75) / 1.5, k = (1 - 0.28 * Math.sin(v * Math.PI)) * (1 + (bruitL(Math.cos(a) * 20 + 60 + n * 9, Math.sin(a) * 20 + v * 24 + 60) - 0.5) * 0.45); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } c.computeVertexNormals(); this.at.pose(c, this.basalte(), 0, 0.68, 0, g);
    const l = this.coulee(); this.at.pose(new T.CircleGeometry(0.34, 18).rotateX(-Math.PI / 2), l, 0, 1.36, 0, g).castShadow = false; const f = new T.PlaneGeometry(0.24, 1.5, 3, 9), q = f.attributes.position; for (let i = 0; i < q.count; i++) { const v = q.getY(i) / 1.5 + 0.5, r = (0.34 + (1 - v) * 0.91) * (1 - 0.28 * Math.sin(v * Math.PI)) * 1.1, w = q.getX(i) * (1.5 - v * 0.6) / Math.max(0.35, r) + Math.sin(v * 7) * 0.13; q.setXYZ(i, Math.sin(w) * r, v * 1.44, Math.cos(w) * r); } this.at.pose(f, l, 0, 0, 0, g).castShadow = false;
    this.lueur(0xff6a1e, 2.6, g, 0, 1.5, 0).userData.vivant = true; const fu = [0, 1, 2].map(() => { const o = this.lueur(0x8a6a60, 0.6, g, 0, 0, 0); o.material.blending = T.NormalBlending; o.userData.vivant = true; return o; }); this.vie(0, (t) => fu.forEach((o, i) => { const u = (t * 0.16 + i / 3 + n * 0.2) % 1; o.position.set(Math.sin(u * 4 + n) * 0.14 + u * 0.3, 1.5 + u * 1.9, 0); o.scale.setScalar(0.5 + u * 1.4); o.material.opacity = 0.55 * (1 - u) * lisser(0, 0.15, u); }), 'terre');
  },
  /* Un arbre au feuillage de feu ; un sur trois est un palmier roux */
  arbreRoux(M, x, y, z, s, n) {
    const T = this.T, g = new T.Group(), F = this.feuillesRousses(), P = (geo, m, a, b, c) => this.at.pose(geo, m, a, b, c, g); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = n * 1.7; M.add(g);
    if (n % 3 === 0) { const V = (a, b, c) => new T.Vector3(a, b, c); P(new T.TubeGeometry(new T.QuadraticBezierCurve3(V(0, -0.05, 0), V(0.02, 0.7, 0), V(0.36, 1.25, 0)), 9, 0.062, 7), this.ecorce, 0, 0, 0); for (let i = 0; i < 8; i++) P(this.fronde(), F[i % 2], 0.36, 1.23, 0).rotation.set(i % 2 * 0.22, i * 0.785 + n, 0, 'YXZ'); return; }
    P(new T.CylinderGeometry(0.05, 0.11, 0.62, 7), this.ecorce, 0, 0.28, 0); [-1, 1].forEach((c) => { P(new T.CylinderGeometry(0.03, 0.05, 0.42, 6), this.ecorce, c * 0.13, 0.66, 0).rotation.z = -c * 0.62; }); P(this.boule(0.4, n), F[n % 4], 0, 1.02, 0); P(this.boule(0.3, n + 3), F[(n + 1) % 4], 0.32, 0.84, 0.1); P(this.boule(0.27, n + 5), F[(n + 2) % 4], -0.3, 0.86, -0.08);
  },
  /* Chez toi, sur la Lave : une hutte de pierre tenue par deux défenses, la porte éclairée par le feu */
  maisonLave(g) {
    const T = this.T, at = this.at, P = (geo, m, x, y, z) => at.pose(geo, m, x, y, z, g), ro = at.mat(0x8d7770, { map: this.roche.map, normalMap: this.roche.normalMap, roughness: 1 }), c = new T.SphereGeometry(0.84, 30, 18, 0, DEUX_PI, 0, Math.PI / 2), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = 1 + (bruitL(x * 20 + 60, z * 20 + y * 16 + 60) - 0.5) * 0.34; p.setXYZ(i, x * m, y * m * 1.15, z * m); } c.computeVertexNormals(); P(c, ro, 0, 0.02, -0.08);
    const ar = (l, h, e) => { const s = new T.Shape(), r = l / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath(); return new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: false, curveSegments: 14 }); }; P(ar(0.52, 0.72, 0.24), ro, 0, 0.02, 0.6); P(ar(0.38, 0.6, 0.02), this.mSombre, 0, 0.02, 0.84); P(ar(0.3, 0.52, 0.02), this.coulee(), 0, 0.02, 0.85).castShadow = false;
    [-1, 1].forEach((s) => { const d = new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(s * 0.5, 0, 0.92), new T.Vector3(s * 0.62, 0.75, 0.98), new T.Vector3(s * 0.1, 1.06, 0.9)), 14, 0.06, 9), q = d.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 - Math.floor(i / 10) / 14 * 0.75, w = Math.floor(i / 10) / 14, a = [(1 - w) * (1 - w) * 0.5 + 2 * w * (1 - w) * 0.62 + w * w * 0.1, 2 * w * (1 - w) * 0.75 + w * w * 1.06, (1 - w) * (1 - w) * 0.92 + 2 * w * (1 - w) * 0.98 + w * w * 0.9]; q.setXYZ(i, a[0] * s + (q.getX(i) - a[0] * s) * k, a[1] + (q.getY(i) - a[1]) * k, a[2] + (q.getZ(i) - a[2]) * k); } P(d, this.os(), 0, 0, 0); const f = P(new T.CircleGeometry(0.1, 16), this.coulee(), s * 0.56, 0.55, 0.56); f.rotation.y = s * 0.8; f.castShadow = false; });
    P(new T.CylinderGeometry(0.13, 0.19, 0.4, 9), ro, 0.34, 0.98, -0.3); P(new T.TorusGeometry(0.13, 0.035, 7, 16), this.basalte(), 0.34, 1.18, -0.3).rotation.x = Math.PI / 2; [[-0.95, 0.35, 0.17], [-0.78, 0.62, 0.12], [0.95, 0.3, 0.15]].forEach((q, i) => P(this.boule(q[2], i, 1), this.basalte(), q[0], 0.06, q[1]));
  },
  rideauBraise() { return this.tBraise || (this.tBraise = this.at.tex(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#2a0f12'); g.addColorStop(0.6, '#5c1714'); g.addColorStop(1, '#a8361a'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const X = HASARD(i + 4) * 240 + 8, Y = HASARD(i + 40) * 236 + 12, r = 5 + HASARD(i + 80) * 9; [['#e8601c', 1], ['#ffc24a', 0.55]].forEach(([c, k]) => { x.fillStyle = c; x.beginPath(); x.moveTo(X, Y - r * 1.7 * k); x.quadraticCurveTo(X + r * 0.8 * k, Y - r * 0.2 * k, X + r * 0.45 * k, Y + r * 0.5 * k); x.quadraticCurveTo(X, Y + r * k, X - r * 0.45 * k, Y + r * 0.5 * k); x.quadraticCurveTo(X - r * 0.8 * k, Y - r * 0.2 * k, X, Y - r * 1.7 * k); x.fill(); }); } }, 3, 2)); },
});

TERRES.lave = {
  ombre: 0x0c0505, source: 1.0, touffes: [0xc8562a, 0xe0943c, 0x8f4a2a], air: { n: 170, couleur: [1.9, 0.75, 0.18], vitesse: 0.5, taille: 0.06, brille: true },
  sol: (I, k) => I.at.lisse(TONS[k], I.gazon), plage: (I) => I.at.lisse(0x6e5a54, { map: I.croute().map, normalMap: I.croute().normalMap, roughness: 0.85 }), rideau: (I) => I.rideauBraise(),
  /* les fissures ne rougeoient que par endroits, et respirent */
  pays: (I) => I.matierePays('lave-pays', 0xffffff, I.croute(), { loin: [[0.40, 0.15, 0.09], [0.10, 0.06, 0.055]], roughness: 0.88, braise: I.croute().braise }, '{ vec2 pB = vUv; float fB = sin(pB.x * 1.9 + sin(pB.y * 1.3) * 2.2) * sin(pB.y * 1.6 + sin(pB.x * .9 + 2.) * 2.) * .5 + .5; totalEmissiveRadiance *= smoothstep(.45, .85, fB) * (.75 + .25 * sin(uT * .8 + pB.x * 3. + pB.y * 2.)); }'),
  /* des gradins de roche, puis des pics noirs à l'horizon */
  relief(x, z, d) { const n = bruitL(x * 2.4 + 130, z * 2.4 + 60) * 1.9, e = Math.floor(n * 4) / 4, f = (n * 4) % 1, g = e + lisser(0.35, 0.65, f) / 4, m = 1 - Math.abs(bruitL(x * 1.3 + 220, z * 1.3 + 20) * 2 - 1); return 0.3 * lisser(0.6, 2.4, d) + (g - 0.7) * (0.12 + 1.7 * lisser(1.5, 9, d)) * lisser(0, 3, d) + Math.pow(m, 4) * 17 * lisser(15, 48, d) + (bruitL(x * 16, z * 16) - 0.5) * 0.12; },
  rive: [[0.3, -1.0, 0], [1.0, -0.4, 0], [1.2, 0.02, 0], [1.4, 0.3, 0], [1.9, 0.38, 0.3], [2.6, 0.3, 1]],
  fosse: { bords: [1, 0.3, 0.05], fond: [1, 0.3, 0.05], ciel: [1, 0.5, 0.2], lave: 1 },
  plante: (I, ...a) => I.arbreRoux(...a), buisson: (I, g, x, y, z, t, n) => { if (n % 2) I.at.pose(I.boule(t * 1.5, n, 1), I.feuillesRousses()[n % 4], x, y + t * 0.35, z, g); else I.fougere(g, x, y, z, 0.3 + t, n); },
  peupler: [
    /* orgues de basalte, ossements et blocs */
    (I, g) => I.semerAutour(g, 10, (n) => HASARD(n + 11), (q, x, y, z, i, k, h) => {
      const e = I.tailleMax(x, z); if (i % 5 < 2) { const s = Math.min(1.1 + h * 0.8, e); if (s > 0.3) { I.orgues(q, x, y, z, s, i + k); I.tache(0, x + 0.7 * s, z - 0.35 * s, 1.1 * s, 0.6 * s); } } else if (i % 5 === 2 && e > 0.8) { I.ossements(q, x, y, z, 0.95, i + k); I.tache(0, x + 0.4, z - 0.2, 1.3, 0.8); } else [0, 1, 2].forEach((n) => { I.at.pose(I.boule(0.42 - n * 0.1, i + n * 3 + k, 1), I.basalte(), x + n * 0.5 - 0.4, y + 0.06, z + (n % 2) * 0.4, q); });
    }),
    /* le lac de lave, et trois dinosaures */
    (I, g, y, A) => {
      const T = I.T, X = A.x + LAC[0], Z = A.z + LAC[1], eau = new T.Mesh(rond(T, 4.5 * TAILLE), I.terre.eau); eau.position.set(X, NIVEAU - 0.12, Z); eau.scale.x = 1.15; eau.userData.vivant = true; g.add(eau); const lu = I.lueur(0xff5a1a, 9, g, X, NIVEAU + 0.5, Z); lu.userData.vivant = true; lu.material.opacity = 0.3;
      const mat = I.mDino || (I.mDino = I.at.lisse(0xffffff, { vertexColors: true, roughness: 0.6 })); [[3.9, 3.3, -2.2, 0, 2.5], [-1.9, 4.6, 2.6, 1, 2.1], [4.3, -2.6, -1.0, 2, 2.2]].forEach((q, i) => { const o = new T.Group(), x = X + q[0] * TAILLE, z = Z + q[1] * TAILLE, Y = y(x, z) - 0.05, m = I.at.pose(I.bebe(q[3]), mat, 0, 0, 0, o); m.userData.vivant = o.userData.vivant = true; o.position.set(x, Y, z); o.rotation.y = q[2]; o.scale.setScalar(q[4]); g.add(o); I.tache(1, x + 0.6, z - 0.3, 1.1, 0.7); I.vie(0, (t) => { o.position.y = Y + Math.abs(Math.sin(t * 1.5 + i * 2)) * 0.09; o.rotation.y = q[2] + Math.sin(t * 0.5 + i * 2) * 0.45; o.rotation.z = Math.sin(t * 1.5 + i * 2) * 0.05; }, 'terre'); });
      [[-3.9, 1.6, 1.6], [-4.2, -1.4, 1.3], [-1.4, -4.1, 1.5], [1.4, -4.1, 1.1], [1.0, 4.2, 1.0]].forEach((q, i) => { const a = X + q[0] * TAILLE, b = Z + q[1] * TAILLE; I.orgues(g, a, y(a, b) - 0.05, b, q[2], i + 1); I.tache(1, a + 0.7 * q[2], b - 0.35 * q[2], q[2], q[2] * 0.5); });
    },
    /* des petits volcans en activité */
    (I, g, y, A) => { [[-7.6, -10.0, 1.6], [-5.6, -13.4, 1.25], [7.9, -10.0, 1.65], [5.4, -13.3, 1.2]].forEach((q, i) => { const x = A.x + q[0], z = A.z + q[1]; I.tache(2, x + 1.5, z - 0.7, 3.0, 1.8); I.volcanet(g, x, y(x, z) - 0.1, z, q[2], i + 1); }); },
  ],
};
