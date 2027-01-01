import { ILES, VOLCAN } from './scene.js';
import { DEUX_PI, lisser } from './rendu.js';
import { Ile } from './ile.js';

/* ───────── La marche : on clique, le personnage y va en contournant ce qui le gêne ─────────
   Chaque île a une grille de cases libres. Chaque objet posé au sol déclare un mur : { x, z, r }.
   La montagne de l'Accueil a son propre chemin, une vis : on y entre par le bas et on suit ses pavés. */
const PAS = 0.16, VITE = 2.35;
const ecart = (a, b) => { let d = (b - a) % DEUX_PI; if (d > Math.PI) d -= DEUX_PI; if (d < -Math.PI) d += DEUX_PI; return d; };

Object.assign(Ile.prototype, {
  /* Un obstacle rond. `cle` permet de l'enlever avec l'objet */
  mur(k, x, z, r, cle) { (this.murs[k] || (this.murs[k] = [])).push({ x: x, z: z, r: r, cle: cle || '' }); this.grilles[k] = null; },
  oterMur(k, cle) { this.murs[k] = (this.murs[k] || []).filter((m) => m.cle !== cle); this.grilles[k] = null; },
  /* La hauteur du sol sous ses pieds */
  solY(k, x, z) {
    if (this.surQuai && this.surQuai(k, x, z)) return Math.max(0.16, this.sols[k].hau(x, z));
    if (k === 3) { const r = Math.hypot(x, z + 0.55); if (r < 2.1) return 0.08 + (r < 1.45 ? 0.375 : r < 1.75 ? 0.245 : 0.12); }
    return this.sols[k] ? this.sols[k].hau(x, z) : 0.1;
  },
  praticable(k, x, z, g) {
    if (this.surQuai(k, x, z)) return true; if (Math.hypot(x, z) > this.sols[k].bo((Math.atan2(z, x) + DEUX_PI) % DEUX_PI) - 0.42) return false;
    return (this.murs[k] || []).every((m) => { const r = m.r + g; return (x - m.x) * (x - m.x) + (z - m.z) * (z - m.z) > r * r; });
  },
  grille(k) {
    if (this.grilles[k]) return this.grilles[k]; const R = ILES[k].rayon + 2.2, n = Math.ceil(R * 2 / PAS) + 1, l = new Uint8Array(n * n), g = 0.19 * (this.tailles[k] || 1); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) l[j * n + i] = this.praticable(k, i * PAS - R, j * PAS - R, g) ? 1 : 0;
    return this.grilles[k] = { n: n, R: R, l: l };
  },
  /* La case libre la plus proche d'un point */
  libre(G, x, z) {
    const n = G.n, a = Math.round((x + G.R) / PAS), b = Math.round((z + G.R) / PAS); let m = -1, d = 1e9; for (let r = 0; r < n; r++) { for (let j = Math.max(0, b - r); j <= Math.min(n - 1, b + r); j++) for (let i = Math.max(0, a - r); i <= Math.min(n - 1, a + r); i++) { if (Math.max(Math.abs(i - a), Math.abs(j - b)) !== r || !G.l[j * n + i]) continue; const q = Math.hypot(i * PAS - G.R - x, j * PAS - G.R - z); if (q < d) { d = q; m = j * n + i; } } if (m >= 0 && r * PAS > d) break; } return m;
  },
  /* Le plus court chemin sur la grille, puis les détours inutiles sont gommés */
  chemin(k, x0, z0, x1, z1) {
    const G = this.grille(k), n = G.n, a = this.libre(G, x0, z0), b = this.libre(G, x1, z1); if (a < 0 || b < 0) return []; const X = (i) => (i % n) * PAS - G.R, Z = (i) => Math.floor(i / n) * PAS - G.R, cout = new Float32Array(n * n).fill(1e9), de = new Int32Array(n * n).fill(-1), vu = new Uint8Array(n * n), bi = b % n, bj = Math.floor(b / n), h = (i) => { const u = Math.abs(i % n - bi), v = Math.abs(Math.floor(i / n) - bj); return Math.max(u, v) + 0.414 * Math.min(u, v); };
    const T = [[h(a), a]], pousser = (f, i) => { T.push([f, i]); let c = T.length - 1; while (c) { const p = (c - 1) >> 1; if (T[p][0] <= T[c][0]) break; [T[p], T[c]] = [T[c], T[p]]; c = p; } }, tirer = () => { const s = T[0], q = T.pop(); if (T.length) { T[0] = q; let c = 0; for (;;) { let m = c; const g = c * 2 + 1; if (g < T.length && T[g][0] < T[m][0]) m = g; if (g + 1 < T.length && T[g + 1][0] < T[m][0]) m = g + 1; if (m === c) break; [T[m], T[c]] = [T[c], T[m]]; c = m; } } return s[1]; }; cout[a] = 0; let pres = a;
    while (T.length) { const i = tirer(); if (vu[i]) continue; vu[i] = 1; if (h(i) < h(pres)) pres = i; if (i === b) break; const x = i % n, y = Math.floor(i / n); for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { if ((!u && !v) || x + u < 0 || y + v < 0 || x + u >= n || y + v >= n) continue; const q = (y + v) * n + x + u; if (!G.l[q] || vu[q] || (u && v && !(G.l[y * n + x + u] && G.l[(y + v) * n + x]))) continue; const c = cout[i] + (u && v ? 1.414 : 1); if (c < cout[q]) { cout[q] = c; de[q] = i; pousser(c + h(q), q); } } }
    const l = []; for (let i = vu[b] ? b : pres; i >= 0; i = de[i]) l.unshift([X(i), Z(i)]); const droit = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(d / (PAS * 0.5)); for (let i = 1; i < m; i++) { const x = Math.round((p[0] + (q[0] - p[0]) * i / m + G.R) / PAS), z = Math.round((p[1] + (q[1] - p[1]) * i / m + G.R) / PAS); if (!G.l[z * n + x]) return false; } return true; };
    const s = [l[0]]; let i = 0; while (i < l.length - 1) { let j = l.length - 1; while (j > i + 1 && !droit(l[i], l[j])) j--; s.push(l[j]); i = j; } if (l.length && vu[b] && Math.hypot(x1 - X(b), z1 - Z(b)) < PAS) s[s.length - 1] = [x1, z1]; return s;
  },
  /* ── Aller quelque part. t : le point sur le chemin de la montagne, sinon null ── */
  partir(x, z, t, fin) {
    if (this.navige) return; const P = this.pio.groupe.position, k = this.actif, V = k === 0 && this.vis, r = []; let px = P.x, pz = P.z; this.fin = fin || null;
    if (V && this.haut !== null) { const bas = t === null || t === undefined ? V.bas : t, s = Math.sign(bas - this.haut), n = Math.ceil(Math.abs(bas - this.haut) / 0.11); for (let i = 1; i <= n; i++) { const q = this.haut + (bas - this.haut) * i / n; r.push({ p: V.point(q), t: q }); } if (!s && !n) r.push({ p: V.point(bas), t: bas }); if (t === null || t === undefined) { r.push({ p: V.pied(), t: null }); [px, , pz] = V.pied(); } }
    if (!V || this.haut === null || t === null || t === undefined) {
      if (V && t !== null && t !== undefined) { const e = V.pied(); this.chemin(k, px, pz, e[0], e[2]).slice(1).forEach((q) => r.push({ p: [q[0], null, q[1]], t: null })); const n = Math.ceil((t - V.bas) / 0.11); for (let i = 0; i <= n; i++) { const q = V.bas + (t - V.bas) * i / Math.max(1, n); r.push({ p: V.point(q), t: q }); } }
      else this.chemin(k, px, pz, x, z).slice(1).forEach((q) => r.push({ p: [q[0], null, q[1]], t: null }));
    }
    this.route = r; if (this.fixe && r.length) { const q = r[r.length - 1]; P.set(q.p[0], q.p[1] === null ? this.solY(k, q.p[0], q.p[2]) : q.p[1], q.p[2]); this.haut = q.t; this.route = []; this.lancer(); }
  },
  /* Un clic sur l'île : le point du sol, ou du chemin de la montagne. Rend vrai s'il peut y aller */
  marcherVers(cx, cy) {
    const T = this.T, k = this.actif, r = this.toile.getBoundingClientRect(), R = this.rayon || (this.rayon = new T.Raycaster()), G = this.G[k]; if (this.lieu < 0 || this.tr || this.film || this.navige || this.faceV || !this.sols[k]) return false; R.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1), this.cam); const V = k === 0 && this.vis, v = this.v3;
    if (V) { const q = R.intersectObject(V.relief, false)[0]; if (q) { G.worldToLocal(v.copy(q.point)); const t = V.pres(v); this.partir(0, 0, t); this.marquer(...V.point(t)); return true; } }
    let y = 0.12; for (let i = 0; i < 3; i++) { const o = R.ray.origin, d = R.ray.direction, u = (G.position.y + y * this.sites[k].scale.y - o.y) / d.y; if (u < 0) return false; v.copy(d).multiplyScalar(u).add(o); G.worldToLocal(v); if (Math.hypot(v.x, v.z) > ILES[k].rayon + 3.2 && !this.surQuai(k, v.x, v.z)) return false; y = this.solY(k, v.x, v.z); }
    const g = this.grille(k), i = this.libre(g, v.x, v.z); if (i < 0) return false; let x = v.x, z = v.z; if (!g.l[Math.round((z + g.R) / PAS) * g.n + Math.round((x + g.R) / PAS)]) { x = (i % g.n) * PAS - g.R; z = Math.floor(i / g.n) * PAS - g.R; } this.partir(x, z, null); this.marquer(x, this.solY(k, x, z), z); return true;
  },
  /* Il vient devant un objet, du côté du regard */
  rejoindre(nom, fin) {
    const k = this.actif; if (k === VOLCAN && nom[0] === 's') nom = String(this.stands.findIndex((s) => s.L.some((q) => 's' + q.n === nom))); const c = this.cible(k, nom); if (!c || nom === 'pio' || this.navige || this.faceV) return; const V = k === 0 && this.vis; if (V && V.reperes[nom] !== undefined) { this.partir(0, 0, V.reperes[nom], fin); return; }
    const v = this.v3, G = this.G[k]; c.zone.getWorldPosition(v); G.worldToLocal(v); const u = c.zone.userData, a = -G.rotation.y, d = (u.r || 0.6) / (G.scale.y || 1) + 0.42 * (this.tailles[k] || 1); let x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d; if (nom === 'navette') { const Q = this.quais[k]; x = Q.x + Math.sin(Q.r) * 1.35; z = Q.z + Math.cos(Q.r) * 1.35; } else if (k === VOLCAN) { if (/^[0-7]$/.test(nom)) { const w = Math.sign(v.x) * Math.atan2(Math.abs(v.x) / 5.6, (v.z + 0.6) / 4.2) * 0.44; x = v.x + Math.sin(w) * 1.25; z = v.z + Math.cos(w) * 1.25; } else { x = 0.1; z = 5.6; } } else if (k === 3) { if (/^\d+$/.test(nom)) { x = v.x * 0.5; z = (v.z + 0.55) * 0.5 - 0.55; } else { x = 0; z = -0.2; } } this.partir(x, z, null, fin);
  },
  /* Deux anneaux se referment là où il va */
  marquer(x, y, z) { const M = this.marque || (this.marque = this.faireMarque()); this.G[this.actif].add(M.g); M.g.position.set(x, y + 0.05, z); M.t = 0; if (this.fixe) M.g.visible = false; },
  faireMarque() { const T = this.T, g = new T.Group(), m = [0, 1].map((i) => { const a = new T.Mesh(new T.RingGeometry(0.8 - i * 0.05, 0.93 - i * 0.02, 40), new T.MeshBasicMaterial({ color: i ? 0xfff0c2 : 0xffc24a, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); a.rotation.x = -Math.PI / 2; a.renderOrder = 4; g.add(a); return a; }); g.userData.vivant = true; return { g: g, m: m, t: 9 }; },
  /* ── À chaque image : il avance, regarde où il va, puis se retourne vers nous ── */
  cheminer(t, dt) {
    const P = this.pio, g = P.groupe, k = this.actif, p = g.position, M = this.G[k]; const q = this.marque; if (q && q.g.visible !== q.t < 0.6) q.g.visible = q.t < 0.6; if (q && q.t < 0.6) { q.t += dt; q.m.forEach((m, i) => { const u = Math.min(1, Math.max(0, q.t / 0.55 - i * 0.18)); m.scale.setScalar(0.42 * (1 - u * 0.72)); m.material.opacity = u < 1 ? 1 - u * u : 0; }); }
    let reste = 0, l = this.route; if (l.length) { let o = [p.x, p.z]; l.forEach((n) => { reste += Math.hypot(n.p[0] - o[0], n.p[2] - o[1]); o = [n.p[0], n.p[2]]; }); }
    const but = l.length ? VITE * (1 + lisser(2.5, 6, reste) * 0.5) * (this.haut !== null ? 0.8 : 1) * lisser(-0.15, 0.55, reste) : 0; this.allure += (but - this.allure) * (1 - Math.exp(-dt * (but > this.allure ? 9 : 14))); let d = this.allure * dt, face = -M.rotation.y + 0.1;
    while (l.length && d > 0) { const n = l[0], dx = n.p[0] - p.x, dz = n.p[2] - p.z, e = Math.hypot(dx, dz); if (e > 0.004) this.capV = Math.atan2(dx, dz); if (e <= d + 0.012) { p.x = n.p[0]; p.z = n.p[2]; if (n.p[1] !== null) p.y = n.p[1]; this.haut = n.t; d -= e; l.shift(); } else { p.x += dx / e * d; p.z += dz / e * d; if (n.p[1] !== null) p.y += (n.p[1] - p.y) * Math.min(1, d / e); d = 0; } }
    if (this.route.length) { face = this.capV; this.repos = 0; } else { this.repos += dt; if (this.fin) { const f = this.fin; this.fin = null; f(); } } if (this.haut === null) { const y = this.solY(k, p.x, p.z); p.y += (y - p.y) * (dt ? 1 - Math.exp(-dt * 16) : 1); }
    this.cap += ecart(this.cap, face) * (dt ? 1 - Math.exp(-dt * (this.route.length ? 12 : 5)) : 1); this.foulee += dt * (4.2 + this.allure * 3.1); return Math.min(1, this.allure / 1.5);
  },
  /* Jambes et bras en cadence. f : 0 à l'arrêt, 1 en marche */
  cadencer(f) { const P = this.pio, s = Math.sin(this.foulee), c = P.lev ? 0 : f; const a = this.navige ? this.navige.assis || 0 : 0; P.jambes.forEach((j, i) => { j.rotation.x = (i ? 1 : -1) * s * 0.72 * c - a * 1.05; j.rotation.z = (i ? 1 : -1) * a * 0.55; }); P.corps.rotation.x = f * 0.09; P.corps.rotation.z = s * 0.035 * c; return Math.abs(Math.cos(this.foulee)) * 0.045 * c; },
  /* Où il se tient en arrivant sur une île */
  seuil(k) { const l = { 0: [-0.35, 3.25], 2: [0.1, 2.2], 3: [0, -0.35], 5: [0.1, 5.7] }[k] || [0, 2]; const i = this.libre(this.grille(k), l[0], l[1]), G = this.grille(k); return i < 0 ? l : [(i % G.n) * PAS - G.R, Math.floor(i / G.n) * PAS - G.R]; },
  poster() { const k = this.actif, s = this.seuil(k), p = this.pio.groupe.position; this.haut = null; this.route = []; p.set(s[0], this.solY(k, s[0], s[1]), s[1]); this.cap = -this.G[k].rotation.y; },
});
