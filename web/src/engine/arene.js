import { ARENE } from './scene.js';
import { DEUX_PI, HASARD, fondre, lisser } from './rendu.js';
import { BLANC, CREME, MARCHE, RANG, SOMBRE, STADES } from './arenes.js';
import { Chantier } from './chantier.js';
import { Ile } from './ile.js';

/* ───────── L'Arène : l'île des amis. Au milieu, le ring du défi en cours. Derrière, la statue du champion, et tout prend sa couleur.
   Sur les côtés, les gradins où chacun est assis ; devant, le tableau des paris et le gong qui lance un défi.
   Ce qui change d'un monde à l'autre est dans arenes.js ───────── */
const K = ARENE, RI = [0, 0.5], COTE = 1.16, HAUT = 0.46, ST = [0, -3.2], TA = [2.65, 2.75], GO = [-2.05, 2.5], TOURS = [[-2.45, -3.1], [2.45, -3.1]], TR = [[-3.0, -0.5, 1.12], [3.0, -0.5, -1.12]], BOIS = 0x9a6532;
/* Les places assises : gradin, rang, écart. On remplit d'abord celles qui se voient le mieux */
const PLACES = [[0, 1, 0.1], [1, 1, -0.1], [0, 0, 0.72], [1, 0, -0.72], [0, 2, -0.55], [1, 2, 0.55], [0, 0, -0.45], [1, 0, 0.45], [0, 2, 0.7], [1, 2, -0.7], [0, 1, -0.85], [1, 1, 0.85]];
const LETTRE = '"Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif';
const etoile = (x, cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.44 : r; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k); } x.closePath(); x.fill(); };
/* Un texte sur une ligne, réduit s'il déborde */
const tenir = (x, t, l, px) => { do { x.font = px + 'px ' + LETTRE; px -= 4; } while (x.measureText(t).width > l && px > 20); };
Object.assign(Ile.prototype, {
  arene() {
    const T = this.T, at = this.at, b = this.socle(K, { graine: 2, R: 4.74, H: 5.1, p: 0.62, cotes: 4, teinte: 0xe3efc2, roche: 0xffffff, plats: [[RI[0], RI[1], 2.45], [ST[0], ST[1], 1.35], [TR[0][0], TR[0][1], 1.5], [TR[1][0], TR[1][1], 1.5], [TA[0], TA[1], 1.0], [GO[0], GO[1], 0.6], ...TOURS.map((q) => [...q, 0.5])], sentiers: [[-2.9, 2.5, -1.6, 3.3, 0, 2.95], [0, 2.95, 1.2, 3.3, 2.1, 2.9]], nu: [[0, 3.4, 1.9], [-2.6, 2.6, 1.2], [0, -2, 1.4]], arbres: 5, feuilles: [0, 1, 0], herbes: [0x8c9640, 0xa7b04e, 0x73803a, 0xc9c069] }), M = b.M;
    /* les couleurs du champion : ces matières se repeignent quand la ceinture change de mains */
    const tissu = this.matieres()[0]; this.mCamp = at.lisse(0xc8442f, { map: tissu.map, normalMap: tissu.normalMap, roughness: 0.85 }); this.mCamp2 = at.lisse(0x8a2c1e, { map: tissu.map, normalMap: tissu.normalMap, roughness: 0.85 });
    this.tapisRing(M); this.plaque(M); this.faisceauxDe(M); this.gong(b); this.tableauParis(b); this.amisA = {}; this.etatA = {}; this.fileA = []; fondre(T, M);
    this.cibler(K, 'ring', { boite: [COTE * 2, 1.25, COTE * 2], x: RI[0], y: 0.75, z: RI[1], etiq: 2.15 }); this.cibler(K, 'statue', { r: 0.85, h: 2.9, x: ST[0], y: 1.55, z: ST[1], etiq: 3.0 });
    this.parMonde(M, (g, m) => this.stade(g, STADES[m.cle], b), (r) => { const c = this.plus[K]; c.gong.aura = r.gong; c.tableau.aura = r.tableau; this.mFaisceau.uniforms.c.value.set(...r.faisceau); });
    const mur = (x, z, r) => this.mur(K, x, z, r); [-0.8, 0, 0.8].forEach((x) => [-0.8, 0, 0.8].forEach((z) => mur(RI[0] + x, RI[1] + z, 0.52))); mur(ST[0], ST[1], 0.95); TR.forEach((q) => [-0.85, 0, 0.85].forEach((d) => mur(q[0] + Math.cos(q[2]) * d - Math.sin(q[2]) * 0.25, q[1] - Math.sin(q[2]) * d - Math.cos(q[2]) * 0.25, 0.72))); [-0.7, 0, 0.7].forEach((x) => mur(TA[0] + x * Math.cos(0.45), TA[1] + x * Math.sin(0.45), 0.28)); mur(GO[0], GO[1], 0.42); TOURS.forEach((q) => mur(q[0], q[1], 0.36));
    this.vie(K, (t, dt) => this.vivreArene(t, dt));
  },
  /* Tout ce qui change avec le monde. S : une arène de STADES */
  stade(g, S, b) {
    const T = this.T, C = new Chantier(this), c = COTE, ha = [], ici = (x, y, z, ry) => (h) => ha.push([x + Math.cos(ry) * h[0] + Math.sin(ry) * h[2], y + h[1], z - Math.sin(ry) * h[0] + Math.cos(ry) * h[2], h[3], h[4]]);
    const sol = this.at.pose(new T.CircleGeometry(2.3, 72), S.sol(this), RI[0], 0.128, RI[1], g); sol.rotation.x = -Math.PI / 2; sol.castShadow = false; for (let i = 0; i < 46; i++) { const a = i / 46 * DEUX_PI; C.dans(RI[0] + Math.sin(a) * 2.36, 0.08, RI[1] + Math.cos(a) * 2.36, a + (HASARD(i + 60) - 0.5) * 0.06, 1, () => S.cercle(C, a, i)); }
    /* le ring : l'estrade et sa jupe, quatre coins, trois cordes, un petit escalier */
    C.dans(RI[0], 0.1, RI[1], 0, 1, () => {
      const tour = (f) => [0, 1, 2, 3].forEach((i) => C.dans(0, 0, 0, i * Math.PI / 2, 1, f)); C.boite(S.estrade, 0, 0, 0, c * 2 + 0.06, HAUT - 0.03, c * 2 + 0.06); C.boite(BLANC, 0, HAUT - 0.03, 0, c * 2 + 0.1, 0.03, c * 2 + 0.1);
      tour(() => { C.boite(this.mCamp, 0, 0.03, c + 0.045, c * 2 + 0.12, HAUT - 0.1, 0.03); C.boite(S.filet, 0, HAUT - 0.075, c + 0.05, c * 2 + 0.16, 0.045, 0.045); C.boite(S.filet, 0, 0, c + 0.05, c * 2 + 0.14, 0.035, 0.04); });
      [[-1, 1, 0xc93226], [1, 1, 0x1f5fb8], [-1, -1, 0], [1, -1, 0]].forEach(([x, z, k]) => C.dans(x * (c - 0.06), HAUT, z * (c - 0.06), 0, 1, () => S.poteau(C, k)));
      [0.27, 0.48, 0.69].forEach((y, n) => tour(() => { const l = c - 0.07, e = 0.0165 * (S.grosse || 1), h = (u) => HAUT + y - (1 - u * u) * (S.grosse || S.chaine ? 0.04 : 0.018), m = S.cordes[n] || this.mCamp; if (S.chaine && n !== 1) for (let j = 0; j < 27; j++) { const u = (j + 0.5) / 13.5 - 1; C.tore(m, u * l, h(u), l, 0.034, 0.01, j % 2 ? Math.PI / 2 : 0, 0, 0, 0, 8); } else C.tube(m, Array.from({ length: 7 }, (_, j) => { const u = j / 3 - 1; return [u * l, h(u), l]; }), e, e, 8, 7); }));
      [0, 1, 2].forEach((i) => C.boite(typeof S.estrade === 'number' ? S.estrade : SOMBRE, -0.62, 0, c + 0.16 + (2 - i) * 0.15, 0.52, 0.12 + i * 0.115, 0.16)); [0, 1, 2].forEach((i) => C.boite(S.filet, -0.62, 0.105 + i * 0.115, c + 0.235 + (2 - i) * 0.15, 0.53, 0.022, 0.02));
    });
    /* les gradins, et un coussin par place */
    TR.forEach(([x, z, ry], n) => C.dans(x, 0.1, z, ry, 1, () => { S.gradin(C, this); PLACES.filter((p) => p[0] === n).forEach((p, i) => C.boite(i % 2 ? this.mCamp2 : CREME, p[2], 0.2 + p[1] * MARCHE, -p[1] * RANG, 0.36, 0.045, 0.32)); }));
    C.dans(ST[0], 0.08, ST[1], 0, 1, () => { C.rond(this.mCamp, 0, 0.26, 0, 0.64, 0.6, 0.42, 40); S.socle(C, this); });
    TOURS.forEach(([x, z]) => { const ry = Math.atan2(RI[0] - x, RI[1] - z), l = []; C.dans(x, 0.08, z, ry, 1, () => S.feu(C, this, l)); l.forEach(ici(x, 0.08, z, ry)); });
    C.finir(g); if (ha.length) this.halos(g, ha, 0.34);
    /* le gong et le tableau : leurs montants, chacun avec sa lueur au survol */
    const monter = (P, ry, s, f) => { const q = new T.Group(), D = new Chantier(this); q.position.set(P[0], b.hau(P[0], P[1]), P[1]); q.rotation.y = ry; q.scale.setScalar(s); g.add(q); f(D, ...S.cadre); D.finir(q); return this.aura(g, [q]); };
    const gong = monter(GO, 0.5, 1.08, (D, m, o) => { [-0.5, 0.5].forEach((x) => { D.boite(SOMBRE, x, 0, 0, 0.15, 0.08, 0.5); D.rond(m, x, 0.06, 0, 0.048, 0.04, 1.3, 12); D.rond(o, x, 0.08, 0, 0.056, 0.056, 0.05, 12); D.rond(o, x, 1.2, 0, 0.05, 0.05, 0.04, 12); }); D.tube(m, [[-0.76, 1.47, 0], [-0.5, 1.38, 0], [0, 1.36, 0], [0.5, 1.38, 0], [0.76, 1.47, 0]], 0.05, 0.05, 16, 8); D.boite(m, 0, 1.13, 0, 1.0, 0.045, 0.045); [-0.76, 0.76].forEach((x) => D.boule(o, x, 1.48, 0, 0.06, 0.06, 0.06, 12)); D.tube(BOIS, [[0.62, 0.1, 0.16], [0.6, 0.45, 0.1], [0.57, 0.78, 0.04]], 0.02, 0.018, 6, 7); D.boule(CREME, 0.565, 0.82, 0.035, 0.075, 0.085, 0.075, 14); });
    const tableau = monter(TA, -0.45, 1.06, (D, m, o) => { const l = 0.86; [-l, l].forEach((x, i) => { D.rond(m, x, 0, 0, 0.066, 0.052, 1.92, 10); for (let n = 0; n < 5; n++) { const a = n * 1.257 + i; D.roc(this.galet, x + Math.cos(a) * 0.13, 0.01, Math.sin(a) * 0.13, 0.06, 0.05, 0.06, n); } }); [0.36, 1.58].forEach((y) => D.boite(m, 0, y, 0, l * 2 + 0.12, 0.085, 0.11)); [-l + 0.05, l - 0.05].forEach((x) => D.boite(m, x, 0.4, 0, 0.08, 1.22, 0.1)); [-1, 1].forEach((s) => { D.boite(this.mCamp, 0, 1.79, s * 0.14, l * 2 + 0.5, 0.05, 0.36, 0, s * 0.62); D.boite(o, 0, 1.7, s * 0.28, l * 2 + 0.52, 0.03, 0.03); D.boule(o, s * (l + 0.29), 1.9, 0, 0.065, 0.065, 0.065, 12); }); D.rond(o, -(l + 0.28), 1.9, 0, 0.04, 0.04, l * 2 + 0.56, 10, 0, 0, -Math.PI / 2); });
    return { gong, tableau, faisceau: S.faisceau };
  },
  /* Du sable ratissé en cercles, de la couleur qu'on veut */
  sableRatisse(c) {
    const at = this.at, h = () => at.h(), M = this.mSables || (this.mSables = {}); return M[c] || (M[c] = at.lisse(0xffffff, { roughness: 1, map: at.tex(1024, 1024, (x) => { x.translate(512, 512); x.fillStyle = c; x.beginPath(); x.arc(0, 0, 512, 0, 7); x.fill(); for (let i = 0; i < 5200; i++) { const a = h() * 6.283, r = Math.sqrt(h()) * 505; x.fillStyle = ['rgba(90,60,30,.16)', 'rgba(255,240,205,.20)', 'rgba(140,100,60,.20)'][i % 3]; x.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2 + h() * 4, 2 + h() * 3); } x.lineCap = 'round'; for (let r = 250; r < 480; r += 13) { x.strokeStyle = 'rgba(70,44,20,.20)'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * 6.283, k = r + Math.sin(a * 9 + r * 0.05) * 3; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } x.stroke(); x.strokeStyle = 'rgba(255,246,218,.20)'; x.lineWidth = 2; x.stroke(); } }) }));
  },
  /* Le pont d'un navire : de longues planches calfatées */
  pontTex() { const h = () => this.at.h(); return this.tPont || (this.tPont = this.at.tex(1024, 1024, (x) => { const c = ['#9a7048', '#8a623c', '#a67c52', '#936a42']; for (let i = 0; i < 20; i++) { const y = i * 51.2, d = h() * 400; x.fillStyle = c[i % 4]; x.fillRect(0, y, 1024, 51.2); for (let j = 0; j < 14; j++) { x.fillStyle = j % 2 ? 'rgba(60,34,14,.10)' : 'rgba(255,226,176,.08)'; x.fillRect(h() * 900, y + h() * 46, 80 + h() * 300, 2 + h() * 3); } x.fillStyle = 'rgba(38,22,10,.7)'; x.fillRect(0, y, 1024, 4); [d, d + 512].forEach((X) => { x.fillRect(X, y, 4, 51); x.fillRect(X + 12, y + 12, 5, 5); x.fillRect(X + 12, y + 36, 5, 5); x.fillRect(X - 14, y + 12, 5, 5); x.fillRect(X - 14, y + 36, 5, 5); }); } })); },
  /* La toile du ring, peinte aux couleurs du champion */
  tapisRing(M) { const T = this.T, at = this.at, c = COTE, e = document.createElement('canvas'); e.width = e.height = 1024; this.toileRing = at.carte(e); const s = at.pose(new T.PlaneGeometry(c * 2 + 0.08, c * 2 + 0.08), at.lisse(0xffffff, { map: this.toileRing, roughness: 0.92 }), RI[0], 0.1 + HAUT + 0.002, RI[1], M); s.rotation.x = -Math.PI / 2; s.castShadow = false; },
  peindreRing(c) {
    const e = this.toileRing.image, x = e.getContext('2d'); x.fillStyle = '#efe3c6'; x.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 2600; i++) { x.fillStyle = i % 2 ? 'rgba(150,120,80,.07)' : 'rgba(255,255,246,.16)'; x.fillRect(HASARD(i) * 1024, HASARD(i + 5000) * 1024, 3 + HASARD(i + 9000) * 22, 2); }
    x.lineWidth = 64; x.strokeStyle = c; x.strokeRect(32, 32, 960, 960); x.lineWidth = 8; x.strokeStyle = '#e8b23c'; x.strokeRect(74, 74, 876, 876); x.beginPath(); x.arc(512, 512, 258, 0, 7); x.fillStyle = c; x.fill(); x.lineWidth = 12; x.stroke(); x.beginPath(); x.arc(512, 512, 226, 0, 7); x.lineWidth = 5; x.strokeStyle = 'rgba(255,246,220,.7)'; x.stroke(); x.fillStyle = '#fff6dc'; etoile(x, 512, 528, 176); this.toileRing.needsUpdate = true;
  },
  /* La plaque de la statue : un nom, et depuis quand */
  plaque(M) { const T = this.T, at = this.at; const e = document.createElement('canvas'); e.width = 1024; e.height = 375; this.plaqueT = at.carte(e); const g = new T.CylinderGeometry(0.655, 0.665, 0.3, 24, 1, true, -0.62, 1.24), m = at.pose(g, at.lisse(0xffffff, { map: this.plaqueT, roughness: 0.45, metalness: 0.15 }), ST[0], 0.08 + 0.48, ST[1], M); m.userData.vivant = true; m.castShadow = false; },
  graverPlaque(nom, dit) {
    const e = this.plaqueT.image, x = e.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 375); g.addColorStop(0, '#ffe9a6'); g.addColorStop(0.5, '#e8b23c'); g.addColorStop(1, '#c48a22'); x.fillStyle = g; x.fillRect(0, 0, 1024, 375); x.strokeStyle = '#7d5414'; x.lineWidth = 12; x.strokeRect(20, 20, 984, 335); x.fillStyle = '#4a2c0c'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; tenir(x, nom, 900, 210); x.fillText(nom, 512, 212); tenir(x, dit, 900, 88); x.fillText(dit, 512, 316); this.plaqueT.needsUpdate = true;
  },
  /* Les deux faisceaux qui éclairent le ring. Ils se voient à peine de jour, et s'ouvrent quand on se bat */
  faisceauxDe(M) {
    const T = this.T; this.faisceaux = []; TOURS.forEach(([x, z]) => { const ry = Math.atan2(RI[0] - x, RI[1] - z); const o = new T.Vector3(x + Math.sin(ry) * 0.25, 2.9, z + Math.cos(ry) * 0.25), v = new T.Vector3(RI[0], 0.6, RI[1]), l = o.distanceTo(v), g = new T.CylinderGeometry(0.22, 1.05, l, 30, 1, true).translate(0, -l / 2, 0), m = new T.Mesh(g, this.mFaisceau || (this.mFaisceau = new T.ShaderMaterial({ uniforms: { k: { value: 0 }, c: { value: new T.Vector3(1, 0.86, 0.56) } }, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, blending: T.AdditiveBlending, vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float k; uniform vec3 c; varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(c * f * pow(clamp(vY, 0., 1.), 1.6) * k, 1.); }' }))); m.position.copy(o); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), o.clone().sub(v).normalize()); m.userData.vivant = true; m.renderOrder = 6; M.add(m); this.faisceaux.push(m); });
  },
  /* Le gong : on le frappe pour lancer un défi */
  gong(b) {
    const T = this.T, g = new T.Group(); g.position.set(GO[0], b.hau(GO[0], GO[1]), GO[1]); g.rotation.y = 0.5; g.scale.setScalar(1.08); b.M.add(g);
    const s = this.gongD = new T.Group(); s.position.y = 1.15; s.userData.vivant = true; g.add(s); const D = new Chantier(this); [-0.2, 0.2].forEach((x) => D.tube(CREME, [[x, 0, 0], [x * 0.9, -0.1, 0], [x * 0.8, -0.2, 0]], 0.012, 0.012, 4, 5)); D.g(new T.LatheGeometry([[0, 0.075], [0.06, 0.07], [0.1, 0.03], [0.13, 0.022], [0.3, 0.014], [0.35, 0.0], [0.375, -0.03], [0.36, -0.05], [0, -0.02]].map((q) => new T.Vector2(...q)), 44), this.or3, 0, -0.5, 0, Math.PI / 2); D.g(new T.TorusGeometry(0.22, 0.008, 6, 44), 0xb57d1e, 0, -0.5, 0.02); D.g(new T.TorusGeometry(0.3, 0.008, 6, 44), 0xb57d1e, 0, -0.5, 0.015); D.finir(s); this.gongK = 0;
    this.cibler(K, 'gong', { dans: g, boite: [1.2, 1.5, 0.5], x: 0, y: 0.75, z: 0, etiq: 1.75 });
  },
  /* Le gong résonne */
  sonner() { this.gongK = 1; this.gongT = this.t; if (this.fixe) this.lancer(); },
  /* Le grand tableau : chaque pari du groupe, peint à la main */
  tableauParis(b) {
    const T = this.T, at = this.at, g = new T.Group(); g.position.set(TA[0], b.hau(TA[0], TA[1]), TA[1]); g.rotation.y = -0.45; g.scale.setScalar(1.06); b.M.add(g); const l = 0.86;
    const c = document.createElement('canvas'); c.width = 1200; c.height = 860; this.parisT = at.carte(c); const face = at.lisse(0xffffff, { map: this.parisT, roughness: 0.85, emissive: 0xffffff, emissiveMap: this.parisT, emissiveIntensity: 0.12 }), m = at.pose(new T.BoxGeometry(l * 2 - 0.08, 1.16, 0.05), [this.bois, this.bois, this.bois, this.bois, face, this.bois], 0, 1.01, 0, g); m.userData.vivant = true;
    this.cibler(K, 'tableau', { dans: g, boite: [2.1, 1.95, 0.5], x: 0, y: 0.97, z: 0, etiq: 2.15 });
  },
  /* l : [{ a, b, mise, titre }], a et b : { nom, img } */
  peindreParis(l) {
    const c = this.parisT.image, x = c.getContext('2d'), L = 1200, H = 860; x.fillStyle = '#26382e'; x.fillRect(0, 0, L, H); for (let i = 0; i < 900; i++) { x.fillStyle = i % 3 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.06)'; x.fillRect(HASARD(i) * L, HASARD(i + 900) * H, 30 + HASARD(i + 1800) * 190, 4); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffe9a6'; x.font = '132px ' + LETTRE; x.fillText('Les paris', L / 2, 128); x.strokeStyle = 'rgba(255,233,166,.55)'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(330, 202); x.quadraticCurveTo(600, 216, 870, 200); x.stroke();
    const rond = (p, cx, cy, r, k) => { x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = k; x.fill(); x.clip(); if (p.img) x.drawImage(p.img, cx - r, cy - r, r * 2, r * 2); x.restore(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.strokeStyle = '#fff2cf'; x.lineWidth = 7; x.stroke(); };
    l.slice(0, 4).forEach((q, i) => { const y = 300 + i * 148; if (q.titre) { x.fillStyle = 'rgba(232,178,60,.22)'; x.fillRect(36, y - 70, L - 72, 140); x.fillStyle = '#ffd35a'; x.font = '46px ' + LETTRE; } rond(q.a, 128, y, 58, '#a8402c'); rond(q.b, L - 128, y, 58, '#2c5ea8'); x.fillStyle = '#fff6dc'; x.textAlign = 'left'; tenir(x, q.a.nom, 250, 74); x.fillText(q.a.nom, 212, y + 4); x.textAlign = 'right'; tenir(x, q.b.nom, 250, 74); x.fillText(q.b.nom, L - 212, y + 4); x.textAlign = 'center'; x.fillStyle = '#ffd35a'; tenir(x, q.mise, 220, 76); x.fillText(q.mise, L / 2, y + 4); });
    if (!l.length) { x.fillStyle = '#fff6dc'; x.font = '84px ' + LETTRE; x.fillText('À qui le tour ?', L / 2, 470); } this.parisT.needsUpdate = true; if (this.fixe) this.lancer();
  },
  /* ── La photo scotchée sur la statue ── */
  /* Une photo au cadre blanc, un peu gondolée, tenue par deux bouts de scotch. img : une image, ou rien */
  scotcher(img) {
    const T = this.T, at = this.at, g = new T.Group(), W = 0.46, H = 0.534, bomber = (q, k) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) * p.getX(i) * k); q.computeVertexNormals(); return q; }, t = at.tex(500, 580, (x) => { x.fillStyle = '#fbf8f0'; x.fillRect(0, 0, 500, 580); const l = 452, h = 480, k = Math.max(l / img.width, h / img.height), w = l / k, v = h / k; x.drawImage(img, (img.width - w) / 2, (img.height - v) * 0.35, w, v, 24, 24, l, h); x.strokeStyle = 'rgba(40,30,20,.25)'; x.lineWidth = 2; x.strokeRect(24, 24, l, h); });
    const ph = at.pose(bomber(new T.PlaneGeometry(W, H, 12, 1), 0.75), at.lisse(0xffffff, { map: t, roughness: 0.5, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.14 }), 0, 0, 0, g);
    const s = this.scotchT || (this.scotchT = at.tex(128, 40, (x) => { x.clearRect(0, 0, 128, 40); x.beginPath(); x.moveTo(5, 0); for (let i = 0; i < 8; i++) { x.lineTo(i % 2 ? 6 : 0, i * 5.7); } x.lineTo(5, 40); x.lineTo(123, 40); for (let i = 7; i >= 0; i--) x.lineTo(i % 2 ? 122 : 128, i * 5.7); x.closePath(); x.fillStyle = 'rgba(240,222,160,.8)'; x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(8, 6, 112, 7); x.fillStyle = 'rgba(190,160,90,.25)'; x.fillRect(8, 30, 112, 4); })), ms = at.lisse(0xffffff, { map: s, transparent: true, roughness: 0.25, depthWrite: false, side: T.DoubleSide });
    [[-0.185, 0.25, 0.62], [0.19, 0.245, -0.7]].forEach(([x, y, a]) => { const m = at.pose(new T.PlaneGeometry(0.21, 0.07), ms, x, y, 0.012 - x * x * 0.75, g); m.rotation.z = a; m.rotation.y = x > 0 ? 0.28 : -0.28; m.castShadow = false; m.renderOrder = 2; }); g.traverse((m) => { m.userData.vivant = true; }); g.userData.fin = () => { t.dispose(); ph.geometry.dispose(); }; return g;
  },
  /* ── Ce que l'Arène montre ── */
  /* o : { champion : { nom, dit, look, photo, couleur, sombre } ou null, amis : [{ id, look, ceinture, bonnet }], duel : [id, id] ou null (« moi » : le personnage monte lui-même), paris : [{ a, b, mise, titre }] }
     Ne refait que ce qui a changé, un morceau à la fois : la page ne se fige pas */
  garnir(o) {
    this.voulu = o; const E = this.etatA, faire = (cle, v, f) => { const s = JSON.stringify(v); if (E[cle] === s) return; E[cle] = s; this.fileA = this.fileA.filter((q) => q.cle !== cle); this.fileA.push({ cle, f }); }, c = o.champion;
    faire('couleurs', c ? [c.couleur, c.sombre] : 0, () => { const k = c ? c.couleur : '#b8482f', d = c ? c.sombre : '#7c2c1c'; this.mCamp.color.set(k); this.mCamp2.color.set(d); this.peindreRing(k); }); faire('plaque', c ? [c.nom, c.dit] : 0, () => this.graverPlaque(c ? c.nom : 'À prendre', c ? c.dit : 'la ceinture attend')); faire('paris', o.paris.map((p) => [p.a.nom, p.b.nom, p.mise, !!p.titre, !!p.a.img, !!p.b.img]), () => this.peindreParis(o.paris));
    faire('statue', c ? c.look : 0, () => { if (this.statueF) this.defaireFigure(this.statueF); this.statueF = null; if (!c) return; const g = this.statueF = this.figer({ look: c.look, pose: 'statue', ceinture: 1 }); g.position.set(ST[0], 0.08 + 0.755, ST[1]); g.scale.setScalar(1.26); this.G[K].add(g); E.photo = ''; }); faire('photo', c ? [c.nom, c.photo ? c.photo.src.length + c.photo.src.slice(-40) : 0] : 0, () => { if (this.photoG) { if (this.photoG.parent) this.photoG.parent.remove(this.photoG); this.photoG.userData.fin(); this.photoG = null; } if (c && c.photo && this.statueF) { const g = this.photoG = this.scotcher(c.photo); g.position.set(0.01, 1.125, 0.33); g.rotation.set(-0.1, 0, -0.07); this.statueF.add(g); } });
    const assis = o.amis.filter((a) => !(o.duel || []).includes(a.id)); Object.keys(this.amisA).forEach((id) => { if (!assis.some((a) => a.id === id)) { this.amisA[id].fin(); delete this.amisA[id]; delete E['ami' + id]; } });
    o.amis.forEach((a, i) => { if (assis.includes(a)) faire('ami' + a.id, [a.look, a.ceinture, a.bonnet, i], () => { if (this.amisA[a.id]) this.amisA[a.id].fin(); this.amisA[a.id] = this.asseoir(K, a, i); }); });
    faire('duel', o.duel ? [o.duel, o.duel.map((id) => o.amis.find((a) => a.id === id) || 0)] : 0, () => this.opposer(o.duel ? o.duel.map((id) => o.amis.find((a) => a.id === id) || null) : null)); this.defiler();
  },
  defiler() { if (this.filant || this.mort) return; const q = this.fileA.shift(); if (!q) return; this.filant = true; setTimeout(() => { this.filant = false; if (this.mort) return; q.f(); if (this.fixe) this.lancer(); this.defiler(); }, 30); },
  /* Assoit un ami sur sa place, ou au coin du feu de l'Accueil */
  asseoir(k, a, i) {
    const g = this.figer({ look: a.look, pose: 'assis', ceinture: a.ceinture, bonnet: a.bonnet, penche: (HASARD(i + 3) - 0.5) * 0.16 }), e = 0.86; let x, y, z, ry; if (k === K) { const [n, r, d] = PLACES[i % PLACES.length], [gx, gz, a0] = TR[n]; x = gx + Math.cos(a0) * d - Math.sin(a0) * r * RANG; z = gz - Math.sin(a0) * d - Math.cos(a0) * r * RANG; y = 0.1 + 0.245 + r * MARCHE - 0.29 * e; ry = a0 * 0.5; } else { const q = [[0.95, 0.16, -1.2], [-0.95, 0.26, 1.15], [0.06, -0.96, 0.05]][i % 3]; x = -2.35 + q[0]; z = 3.35 + q[1]; y = 0.335 - 0.29 * e; ry = q[2]; }
    g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(e); this.G[k].add(g); const nom = 'ami-' + a.id; this.cibler(k, nom, { r: 0.36, h: 1.05, x, y: y + 0.85 * e, z, etiq: y + 1.52 * e, fin: 1 }); const c = this.plus[k][nom];
    return { g, y, n: i * 1.7 + 0.6, fin: () => { this.defaireFigure(g); this.fins[k] = this.fins[k].filter((q) => q !== c.zone); [c.zone, c.ancre].forEach((q) => q.parent && q.parent.remove(q)); if (this.plus[k][nom] === c) delete this.plus[k][nom]; } };
  },
  /* Le feu de camp de l'Accueil : les amis viennent s'y asseoir */
  veillee(l) { const V = this.veilleA || (this.veilleA = {}), E = this.etatA; Object.keys(V).forEach((id) => { if (!l.some((a) => a.id === id)) { V[id].fin(); delete V[id]; delete E['feu' + id]; } }); l.forEach((a, i) => { const s = JSON.stringify([a.look, a.ceinture, a.bonnet, i]); if (E['feu' + a.id] === s) return; E['feu' + a.id] = s; this.fileA.push({ cle: 'feu' + a.id, f: () => { if (V[a.id]) V[a.id].fin(); V[a.id] = this.asseoir(0, a, i); } }); }); if (!this.veilleV) { this.veilleV = true; this.vie(0, (t) => Object.values(V).forEach((q) => this.respirer(q, t, 0))); } this.defiler(); },
  /* Deux adversaires montent sur le ring. null : c'est au personnage lui-même d'y aller */
  opposer(l) {
    (this.boxeurs || []).forEach((q) => q.g && this.defaireFigure(q.g)); this.boxeurs = []; this.monte = false; if (!l) { if (this.surRing) this.descendre(); return; }
    l.forEach((a, i) => { const s = i ? 1 : -1, x = RI[0] + s * 0.5, z = RI[1] + 0.06; if (!a) { this.monte = true; this.coin = [x, z, -s * 0.84, i]; return; } const g = this.figer({ look: a.look, pose: 'garde', ceinture: a.ceinture, bonnet: a.bonnet, gants: i ? -1 : 1 }); g.position.set(x, 0.1 + HAUT, z); g.rotation.y = -s * 0.84; g.scale.setScalar(0.94); this.G[K].add(g); this.boxeurs.push({ g, s, x, z }); }); if (!this.monte && this.surRing) this.descendre();
  },
  /* Le personnage saute sur le ring, et en redescend dès qu'on l'envoie ailleurs */
  monter() { if (!this.monte || this.surRing || this.actif !== K || this.navige || this.tr) return; const P = this.pio.groupe.position; this.bond = { de: P.clone(), a: new this.T.Vector3(this.coin[0], 0.1 + HAUT, this.coin[1]) }; this.surRing = true; this.route = []; this.sauter(0.9, 1.5); this.oterGants = this.parer({ gants: this.coin[3] ? -1 : 1 }); if (this.tenue) this.habiller(...this.tenue); },
  descendre() { this.surRing = false; this.bond = null; if (this.oterGants) this.oterGants(); this.oterGants = null; if (this.tenue) this.habiller(...this.tenue); },
  respirer(q, t, joie) { const u = t * 1.9 + q.n, B = q.g.userData.bras, v = Math.max(0, Math.sin(t * 0.55 + q.n * 2.3) - 0.72) / 0.28, a = joie ? lisser(0, 0.4, v) : 0; q.g.position.y = q.y + Math.sin(u) * 0.006 + a * Math.abs(Math.sin(t * 7 + q.n)) * 0.07; q.g.rotation.z = Math.sin(t * 0.8 + q.n) * 0.025; B[0].rotation.x = Math.sin(u * 0.5) * 0.05 - a * (1.9 + Math.sin(t * 9) * 0.3); B[1].rotation.x = Math.sin(u * 0.5 + 1) * 0.05 - a * (1.9 + Math.cos(t * 9) * 0.3); },
  vivreArene(t, dt) {
    /* les amis respirent, et se lèvent parfois pour encourager */
    Object.values(this.amisA).forEach((q) => this.respirer(q, t, (this.boxeurs || []).length ? 1 : 0.0001));
    /* les boxeurs se tournent autour et se cherchent */
    const coup = (s) => Math.pow(Math.max(0, Math.sin(t * 1.55 + (s > 0 ? 0 : 2.1))), 14); (this.boxeurs || []).forEach((q) => { const c = coup(q.s), r = coup(-q.s), B = q.g.userData.bras, sa = Math.abs(Math.sin(t * 4.6 + q.s)); q.g.position.set(q.x - q.s * (c * 0.13 - r * 0.07), 0.1 + HAUT + sa * 0.028, q.z + Math.sin(t * 0.9) * 0.05 * q.s); q.g.rotation.set(0, -q.s * 0.84 + Math.sin(t * 1.3 + q.s) * 0.06, q.s * (c * -0.1 + r * 0.08)); B[q.s < 0 ? 1 : 0].rotation.set(-0.1 * sa - c * 0.35, 0, 0); B[q.s < 0 ? 0 : 1].rotation.x = -0.12 * (1 - sa); });
    /* le personnage, sur le ring */
    const P = this.pio, g = P.groupe; if (this.surRing) {
      if (this.actif !== K || this.navige || (this.route.length && this.saut >= 1)) this.descendre(); else { const [x, z, ry, i] = this.coin, s = i ? 1 : -1, u = this.bond ? this.saut : 1; if (this.bond) { g.position.lerpVectors(this.bond.de, this.bond.a, lisser(0, 1, u)); if (u >= 1) this.bond = null; } const c = coup(s), r = coup(-s), sa = Math.abs(Math.sin(t * 4.6 + s)), k = lisser(0.6, 1, u); if (!this.bond) g.position.set(x - s * (c * 0.13 - r * 0.07), 0.1 + HAUT + sa * 0.028, z); this.cap = ry; g.rotation.set(0, ry + Math.sin(t * 1.3 + s) * 0.06, s * (r * 0.08 - c * 0.1)); P.corps.rotation.x = 0.14 * k; const [av, ar] = s < 0 ? [1, 0] : [0, 1]; P.bras[av].rotation.set((-1.42 - c * 0.4) * k, 0, (av ? -0.16 : 0.16) * k); P.bras[ar].rotation.set((-1.2 - sa * 0.1) * k, 0, (ar ? -0.16 : 0.16) * k); P.jambes[av].rotation.x = -0.34 * k; P.jambes[ar].rotation.x = 0.3 * k; if (c > 0.5) P.prendre('parle'); }
    } else if (this.monte && this.actif === K && !this.navige && !this.tr && !this.film && this.auRing && !this.route.length && this.lieu === K) { this.auRing = false; this.monter(); }
    /* le gong, et les faisceaux */
    if (this.gongK > 0) { const a = t - this.gongT; this.gongK = Math.exp(-a * 1.1); this.gongD.rotation.x = Math.sin(a * 7) * 0.32 * this.gongK; this.gongD.position.x = Math.sin(a * 46) * 0.012 * this.gongK * this.gongK; if (this.gongK < 0.01) { this.gongK = 0; this.gongD.rotation.x = 0; } } if (this.mFaisceau) this.mFaisceau.uniforms.k.value = 0.17 + (this.boxeurs && this.boxeurs.length ? 0.12 : 0) + Math.sin(t * 0.9) * 0.015;
  },
});

