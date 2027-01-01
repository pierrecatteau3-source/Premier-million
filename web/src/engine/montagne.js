import { SCENE } from './scene.js';
import { DEUX_PI, bruitL, fondre, lisser } from './rendu.js';
import { DRAPEAUX, MONDES, mondeDe } from './mondes-liste.js';
import { Ile } from './ile.js';

/* ───────── La montagne du million : une vis qu'on gravit par son chemin, et quinze drapeaux. Quatorze le long du chemin, tous du côté
   d'où on regarde ; le dernier, c'est la couronne. Sa forme change avec le monde ───────── */
const C = [0.95, -2.35], Rb = 2.5, H = 4.0, N = 2.4, A0 = 2.5, FIN = N * DEUX_PI, HAUT = FIN * 0.9;
/* Écarts égaux le long du chemin, sur ses morceaux visibles de face */
const long = (t) => t - t * t / (2 * FIN), pour = (s) => FIN - Math.sqrt(FIN * FIN - 2 * FIN * s);
const TF = [[0.4, 2.72, 7], [5.42, 8.95, 6], [12.45, 12.45, 1]].flatMap(([a, b, n]) => Array.from({ length: n }, (_, i) => pour(long(a) + (long(b) - long(a)) * (n > 1 ? i / (n - 1) : 0))));
/* La coupe : un rond, ou un carré aux coins à peine ronds pour la pyramide */
const carre = (a) => { const x = Math.abs(Math.cos(a + 0.42)), y = Math.abs(Math.sin(a + 0.42)); return 0.85 / Math.pow(Math.pow(x, 9) + Math.pow(y, 9), 1 / 9); };
/* net : des marches franches, sans bosses ; pointe : un sommet d'or ; phare : un petit phare sous la couronne */
const STYLES = {
  defaut: { matiere: (I) => I.at.mat(0xffe6c4, I.roche) },
  mer: { matiere: (I) => I.strates('#eadcc2', ['255,250,236', '214,190,158', '240,214,190', '196,206,204']), phare: true },
  oasis: { coupe: carre, net: true, pointe: true, matiere: (I) => I.blocs() },
  banquise: { matiere: (I) => I.strates('#cfe3f2', ['255,255,255', '150,196,226', '226,240,250', '118,176,214'], { rug: [0.25, 0.8] }), chemin: (I) => I.briques() },
  lave: { matiere: (I) => I.rocBraise() },
};

Object.assign(Ile.prototype, {
  montagne(b) {
    const T = this.T, at = this.at, k = 0, ma = new T.Group(), mo = this.mont = { coupe: () => 1 }; ma.position.set(C[0], 0.04, C[1]); b.M.add(ma); const pas = (t) => { const a = A0 - t; return { a: a, r: Rb * (1 - t / FIN) * mo.coupe(a), y: H * t / FIN + 0.135 }; };
    /* le relief : une marche étroite, puis une paroi */
    const relief = (net) => {
      const pl = net ? 0.78 : 0.56, g = (f) => f < 0.09 ? f / 0.09 * pl : pl + (f - 0.09) / 0.91 * (1 - pl), Na = 144, Ny = 52, p = [], u = [], d = []; for (let j = 0; j <= Ny; j++) for (let i = 0; i <= Na; i++) { const a = (i % Na) / Na * DEUX_PI, th = ((A0 - a) % DEUX_PI + DEUX_PI) % DEUX_PI / DEUX_PI, y = j / Ny * H, s = N * y / H - th, n = Math.floor(s), f = s - n, r = Math.max(0.02, Rb * mo.coupe(a) * (1 - (n + g(f) + th) / N) * (1 + (bruitL(a * 40.7437 * 2, y * 40 + 60) - 0.5) * (net ? 0.05 : 0.3) * lisser(0.12, 0.4, f) * lisser(1.02, 0.8, f))); p.push(Math.cos(a) * r, y, Math.sin(a) * r); u.push(net ? i / Na * 12 : i / Na * 5, y * (net ? 0.9 : 0.3)); if (j < Ny && i < Na) { const q = j * (Na + 1) + i; d.push(q, q + Na + 1, q + 1, q + 1, q + Na + 1, q + Na + 2); } }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); q.setIndex(d); q.computeVertexNormals(); return q;
    };
    /* le chemin pavé qui monte */
    const chemin = () => { const p = [], u = [], d = [], n = 210; for (let i = 0; i <= n; i++) { const t = i / n * FIN * 0.955, q = pas(t), l = Math.min(0.5, q.r * 0.7), c = Math.cos(q.a), s = Math.sin(q.a); [[q.r - l, q.y, 0], [q.r + 0.035, q.y, 1], [q.r + 0.035, q.y, 1], [q.r + 0.05, q.y - 0.2, 1.4]].forEach((e) => { p.push(c * e[0], e[1], s * e[0]); u.push(t * q.r * 0.42, e[2] * 0.21); }); if (i < n) { const m = i * 4; d.push(m, m + 1, m + 4, m + 1, m + 5, m + 4, m + 2, m + 3, m + 6, m + 3, m + 7, m + 6); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(d); g.computeVertexNormals(); return g; };
    const re = at.pose(new T.BufferGeometry(), this.mPierre, 0, 0, 0, ma), ch = at.pose(new T.BufferGeometry(), this.mPierre, 0, 0, 0, ma); re.userData.vivant = ch.userData.vivant = true;
    /* un même tissu pour tous les drapeaux, qui ondule en s'éloignant de la hampe */
    const tissu = at.crochet(at.lisse(0xffffff, { vertexColors: true, side: T.DoubleSide, roughness: 0.78 }), 'drapeau', '{ float eD = uv.x; transformed.z += sin(uT * 3.1 - eD * 5.2 + uv.y * 9.) * .055 * eD; transformed.y -= eD * eD * .03; }', '{ totalEmissiveRadiance += diffuseColor.rgb * .34 * (1. - uO * .7); }'), or = new T.Color(0xffc93c), blanc = new T.Color(0xfff1d2);
    const coudre = (l) => { const p = [], n = [], u = [], c = [], d = [], X = 9; l.forEach((f, j) => { const o = p.length / 3, co = Math.cos(-0.25), si = Math.sin(-0.25); for (let i = 0; i <= X; i++) for (let y = 0; y < 2; y++) { const e = i / X, x = e * 0.48 * f.s, q = f.on ? (i < 2 ? or : f.c) : i < 2 || i === X ? f.c : blanc; p.push(f.x + x * co, f.y + (0.56 + y * 0.3) * f.s, f.z - x * si * -1); n.push(-si, 0, co); u.push(e, j * 0.7); c.push(q.r, q.g, q.b); if (i < X && !y) { const k2 = o + i * 2; d.push(k2, k2 + 2, k2 + 1, k2 + 1, k2 + 2, k2 + 3); } } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(d); return g; };
    const point = (t) => { const q = pas(t), r = q.r - 0.2; return [C[0] + Math.cos(q.a) * r, 0.05 + q.y, C[1] + Math.sin(q.a) * r]; }, pied = (i) => { const q = pas(TF[i]), r = q.r - Math.min(0.36, q.r * 0.44); return [Math.cos(q.a) * r, q.y, Math.sin(q.a) * r]; };
    /* { n : drapeaux plantés, part : avancée vers le suivant, cache : aucun drapeau montré } */
    mo.refaire = () => {
      const E = SCENE.etapes, n = Math.max(0, Math.min(DRAPEAUX, E.n || 0)), rep = [0.1, ...TF, HAUT], ici = E.cache ? 0 : rep[n] + ((rep[n + 1] || HAUT) - rep[n]) * Math.max(0, Math.min(1, E.part || 0)); if (mo.dy) this.defaire(mo.dy, 'mont'); const dy = mo.dy = new T.Group(), P = (g, m, x, y, z, pa) => at.pose(g, m, x, y, z, pa || dy); dy.userData.vivant = true; ma.add(dy);
      /* bornes allumées jusqu'où tu es arrivé */
      for (let t = 0.05; t < FIN * 0.94;) { const q = pas(t), on = t <= ici; P(new T.SphereGeometry(on ? 0.042 : 0.03, 8, 6), on ? this.feu : this.creme, Math.cos(q.a) * q.r, q.y + 0.03, Math.sin(q.a) * q.r).castShadow = false; t += 0.24 / Math.max(0.35, q.r); }
      if (!E.cache) { const l = TF.map((t, i) => { const q = pied(i), s = i === 13 ? 0.8 : 1, on = i < n; P(new T.CylinderGeometry(0.016, 0.022, 0.9 * s, 7), on ? this.laiton : this.bois, q[0], q[1] + 0.45 * s, q[2]); P(new T.SphereGeometry(0.036, 10, 8), on ? this.or3 : this.creme, q[0], q[1] + 0.92 * s, q[2]); return { x: q[0], y: q[1], z: q[2], s: s, on: on, c: new T.Color(MONDES[mondeDe(i + 1).id].teinte) }; }); P(coudre(l), tissu, 0, 0, 0).userData.vivant = true; }
      /* le camp du moment */
      if (ici > 0.5) { const q = pas(ici - 0.3), te = P(new T.ConeGeometry(0.2, 0.26, 4), this.rouge, Math.cos(q.a) * (q.r - 0.2), q.y + 0.13, Math.sin(q.a) * (q.r - 0.2)); te.rotation.y = 0.5; te.scale.z = 0.8; }
      fondre(T, dy); for (let i = 0; i < DRAPEAUX; i++) { const c = this.plus[k]['d' + i]; if (!c) continue; c.off = !!E.cache && i < DRAPEAUX - 1; if (i === DRAPEAUX - 1) continue; const q = pied(i); c.zone.position.set(C[0] + q[0] + 0.16, q[1] + 0.52, C[1] + q[2]); c.ancre.position.set(C[0] + q[0] + 0.16, q[1] + 1.08, C[1] + q[2]); }
    };
    /* le sommet : la couronne t'attend */
    const P = (g, m, x, y, z) => at.pose(g, m, x, y, z, ma); mo.socle = P(new T.CylinderGeometry(0.2, 0.3, 0.3, 8), this.laiton, 0, H + 0.05, 0); mo.pointe = P(new T.ConeGeometry(0.42, 0.5, 4, 1).rotateY(Math.PI / 4 - 0.42), this.or3, 0, H - 0.02, 0); mo.socle.userData.vivant = mo.pointe.userData.vivant = true; mo.pointe.visible = false;
    const co = this.couronne(0.34); co.position.set(0, H + 0.62, 0); co.userData.vivant = true; ma.add(co); fondre(T, co); const lu = this.lueur(0xffd070, 2.4, ma, 0, H + 0.62, 0), ra = new T.Mesh(this.cone(0.5, 0.2, 1.7), new T.MeshBasicMaterial({ map: this.voile, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); ra.position.y = H + 1.0; ra.userData.vivant = true; ma.add(ra); this.vie(k, (t) => { co.rotation.y = t * 0.7; co.position.y = H + 0.62 + Math.sin(t * 1.5) * 0.05; lu.material.opacity = 0.5 + Math.sin(t * 2.1) * 0.1; });
    for (let i = 0; i < DRAPEAUX - 1; i++) this.cibler(k, 'd' + i, { r: 0.27, h: 0.98, x: 0, y: 0, z: 0, etiq: 1 }); this.cibler(k, 'd' + (DRAPEAUX - 1), { r: 0.48, h: 1.1, x: C[0], y: H + 0.55, z: C[1], etiq: H + 1.3 });
    const mats = {}, ph = new T.Group(); ph.userData.vivant = true; ma.add(ph); this.phare(ph, H); this.selon((m) => { const s = STYLES[m.id] || STYLES.defaut, c = s.coupe || (() => 1); if (mo.style === s) return; const refaire = !mo.style || !!mo.style.net !== !!s.net; mo.style = s; mo.coupe = c; if (refaire) { re.geometry.dispose(); ch.geometry.dispose(); re.geometry = relief(!!s.net); ch.geometry = chemin(); } re.material = mats[m.id] || (mats[m.id] = s.matiere(this)); ch.material = s.chemin ? s.chemin(this) : this.mPierre; mo.pointe.visible = !!s.pointe; ph.visible = !!s.phare; mo.socle.visible = !s.pointe && !s.phare; if (mo.dy) mo.refaire(); });
    mo.refaire(); mo.place = (i) => { if (i >= DRAPEAUX - 1) return [C[0], H + 0.8, C[1]]; const q = pied(i); return [C[0] + q[0] + 0.2, q[1] + 0.8, C[1] + q[2]]; };
    /* la montagne se gravit par son chemin : on y entre par le bas, à gauche */
    const bas = 0.16, entree = [C[0] + Math.cos(A0) * (Rb + 0.42), 0, C[1] + Math.sin(A0) * (Rb + 0.42)], reperes = {}; entree[1] = b.hau(entree[0], entree[2]); TF.forEach((t, i) => { reperes['d' + i] = Math.max(bas, t - 0.3 / Math.max(0.5, pas(t).r)); }); reperes['d' + (DRAPEAUX - 1)] = HAUT;
    this.vis = { relief: re, bas: bas, point: point, pied: () => entree, pres: (v) => { let m = bas, d = 1e9; for (let t = bas; t <= HAUT; t += 0.06) { const p = point(t), e = (p[0] - v.x) * (p[0] - v.x) + (p[1] - v.y) * (p[1] - v.y) * 1.6 + (p[2] - v.z) * (p[2] - v.z); if (e < d) { d = e; m = t; } } return m; }, reperes: reperes };
    this.mur(k, C[0], C[1], Rb - 0.02);
    this.joie = this.poudre(this.G[0], 70, { papier: true, taille: 0.2, dure: 2.6, poids: 3.4, frein: 1.5, dir: (h) => { const a = h() * 6.283, r = 0.5 + h() * 2.0; return [Math.cos(a) * r, 1.8 + h() * 3.0, Math.sin(a) * r]; } }); this.vie(k, (t, dt) => this.joie.avancer(dt));
  },
  /* Un drapeau vient d'être planté : des confettis à sa couleur */
  celebrer(i) { if (!this.mont || this.fixe) return; const p = this.mont.place(i), c = new this.T.Color(i >= DRAPEAUX - 1 ? 0xffc93c : MONDES[mondeDe(i + 1).id].teinte); [[c.r, c.g, c.b], [1, 0.58, 0.06], [0.95, 0.92, 0.84], [0.72, 0.06, 0.05]].forEach((q, n) => this.joie.tirer(p[0], p[1], p[2], q, n * 0.12)); this.sauter(1.5, 1.9); },
  /* Un petit phare rayé : il porte la couronne */
  phare(g, H) { const T = this.T, P = (geo, m, y) => this.at.pose(geo, m, 0, y, 0, g), blanc = this.at.lisse(0xfbf4e6, { roughness: 0.6 }), r = (y) => 0.27 - y * 0.16; for (let i = 0; i < 4; i++) P(new T.CylinderGeometry(r(i * 0.13 + 0.13), r(i * 0.13), 0.13, 24), i % 2 ? blanc : this.rouge, H - 0.2 + i * 0.13); P(new T.CylinderGeometry(0.25, 0.22, 0.04, 24), this.laiton, H + 0.28); P(new T.CylinderGeometry(0.11, 0.11, 0.13, 16), this.feu, H + 0.36).castShadow = false; P(new T.ConeGeometry(0.17, 0.11, 20), this.rouge, H + 0.47); },
  /* Une roche en couches, aux couleurs du monde */
  strates(fond, couches, o) { const at = this.at; return at.mat(0xffffff, at.trio(512, 512, (x, w, h) => { x.fillStyle = fond; x.fillRect(0, 0, w, h); for (let y = 0; y < h;) { const e = 12 + at.h() * 34; x.fillStyle = 'rgba(' + couches[Math.floor(at.h() * couches.length)] + ',.6)'; x.beginPath(); x.moveTo(0, y); for (let i = 0; i <= 16; i++) x.lineTo(i * 32, y + Math.sin(i * 0.785 + y) * 7); for (let i = 16; i >= 0; i--) x.lineTo(i * 32, y + e + Math.sin(i * 0.785 + y * 2) * 8); x.fill(); y += e; } at.grain(x, w, h, 1300, ['rgba(255,255,255,.2)', 'rgba(60,40,30,.12)'], 2, 9, 3); }, { force: 5, bruit: 0.5, ech: 2, grainC: 0.18, rug: [0.6, 1], ...o })); },
  /* La montagne de la Lave : une croûte noire, et du feu dans les fissures */
  rocBraise() { const t = this.croute(), m = this.at.mat(0xb9a29a, { map: t.map, normalMap: t.normalMap, roughness: 0.85, emissive: 0xffffff, emissiveMap: t.braise, emissiveIntensity: 1.5 }); return this.at.crochet(m, 'roc-braise', '', '{ totalEmissiveRadiance *= .62 + .38 * sin(uT * 1.1 + vUv.y * 9. + vUv.x * 3.); }'); },
  /* De gros blocs de pierre blonde, rang par rang */
  blocs() { if (this.mBlocs) return this.mBlocs; const at = this.at; return this.mBlocs = at.mat(0xffffff, at.trio(256, 256, (x) => { x.fillStyle = '#c99a58'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 8; j++) for (let i = -1; i < 7; i++) { x.fillStyle = ['#edcf95', '#e3c084', '#f2d8a4', '#dab374'][Math.floor(at.h() * 4)]; x.fillRect(i * 42 + (j % 2) * 21 + 1.5, j * 32 + 1.5, 39, 29); } at.grain(x, 256, 256, 500, ['rgba(140,92,40,.16)', 'rgba(255,246,216,.3)'], 2, 9, 1.6); }, { fois: 2, force: 3, bruit: 0.3, ech: 2, grainC: 0.14, rug: [0.78, 1] })); },
});

export { C as MONT };
