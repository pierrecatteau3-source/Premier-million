import { ANALYSE, ILES, VIVANTES } from './scene.js';
import { DEUX_PI, lisser } from './rendu.js';
import { Ile } from './ile.js';

/* ───────── La caméra ne traverse rien ─────────
   Pour chaque monde, on relève une fois la hauteur de tout ce qui est solide, vu du dessus : le pays d'un côté, chaque île de l'autre, puisqu'elles tournent.
   Avant de poser la caméra, on sait donc de combien la lever pour passer au-dessus. Un trajet connu d'avance se lève en douceur, avant l'obstacle.
   leve : de combien elle est levée ; pivot : l'île qui se remet de face ; berce : son léger balancement, coupé pendant un film, comme la navette au ponton ───────── */
const CALQUE = 3, VIDE = -90, PAYS = { n: 400, s: 150 }, UNE = { n: 96, s: 8.6 }, MARGE = 1.1, PAS = 120;
/* L'angle d'une île qui pivote, u de 0 à 1 : départ et arrivée en douceur */
export const angleDe = (q, u) => q.de + q.e * u * u * u * (u * (u * 6 - 15) + 10);
const lire = (R, x, z) => { if (!R) return VIDE; const i = Math.floor((x + R.s) / (2 * R.s) * R.n), j = Math.floor((R.s - z) / (2 * R.s) * R.n); return i < 0 || j < 0 || i >= R.n || j >= R.n ? VIDE : R.h[j * R.n + i]; };
Object.assign(Ile.prototype, { relief: null, leve: 0, pivot: null, berce: 1 });
Object.assign(Ile.prototype, {
  /* Une carte des hauteurs, carrée, de côté 2 s, autour du centre de `racines[0]` ou du monde */
  relever(racines, repere, { n, s }) {
    const T = this.T, gl = this.rendu, O = this.oeilHaut || (this.oeilHaut = { cam: new T.OrthographicCamera(-1, 1, 1, -1, 1, 140), m: new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float vY; void main(){ vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\nvec4 w = modelMatrix * p; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY, 0., 0., 1.); }' }), c: new T.Color() }), c = O.cam;
    const vus = []; racines.forEach((r) => r.traverseVisible((o) => { if (o.isMesh && !o.geometry.isInstancedBufferGeometry && [].concat(o.material).every((m) => m.visible && !m.transparent)) { o.layers.enable(CALQUE); vus.push(o); } }));
    c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); c.layers.set(CALQUE); c.position.set(0, 100, 0); c.rotation.set(-Math.PI / 2, 0, 0); c.updateMatrix(); if (repere) { repere.updateWorldMatrix(true, false); c.matrix.premultiply(repere.matrixWorld); } c.matrixAutoUpdate = false; c.matrixWorldNeedsUpdate = true; c.updateMatrixWorld(true);
    const rt = new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, magFilter: T.NearestFilter, minFilter: T.NearestFilter }), a = gl.getClearAlpha(), ombre = gl.shadowMap.autoUpdate, fond = this.sc.background; gl.getClearColor(O.c); gl.shadowMap.autoUpdate = false; this.sc.background = null; this.sc.overrideMaterial = O.m; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(this.sc, c);
    const d = new Uint16Array(n * n * 4); gl.readRenderTargetPixels(rt, 0, 0, n, n, d); gl.setRenderTarget(null); gl.setClearColor(O.c, a); gl.shadowMap.autoUpdate = ombre; this.sc.background = fond; this.sc.overrideMaterial = null; rt.dispose(); vus.forEach((o) => o.layers.disable(CALQUE));
    const h = new Float32Array(n * n), f = T.DataUtils.fromHalfFloat; for (let i = 0; i < n * n; i++) h[i] = d[i * 4 + 3] ? f(d[i * 4]) : VIDE; return { h, n, s };
  },
  /* Le relevé du monde en place */
  arpenter() {
    this.semer(0); this.animerMonde(this.t, 0); const pays = [this.terre && this.terre.g, this.dec && this.dec.g].filter(Boolean);
    this.relief = { pays: pays.length ? this.relever(pays, pays[0], PAYS) : null, iles: [] }; VIVANTES.forEach((k) => { const s = this.sites[k], v = s.visible; s.visible = true; this.relief.iles[k] = this.relever([this.G[k]], this.G[k], UNE); s.visible = v; });
  },
  /* La hauteur de ce qui est solide en un point de la scène. `loin` : sans les îles */
  hauteurA(x, z, loin) {
    const R = this.relief, P = this.place[this.actif]; let h = lire(R.pays, x + P.x, z + P.z); if (loin) return h;
    for (const k of VIVANTES) { const s = this.sites[k]; if (!s.visible) continue; const X = x - s.position.x, Z = z - s.position.z; if (X * X + Z * Z > UNE.s * UNE.s) continue; const a = this.G[k].rotation.y, c = Math.cos(a), q = Math.sin(a), v = lire(R.iles[k], X * c - Z * q, X * q + Z * c); if (v > h) h = v; } return h;
  },
  /* La hauteur qu'il faut à la caméra, en o, pour voir L : elle ne touche rien, et aucun décor tout proche ne la bouche. `ample` : ni les bords de l'image */
  hauteurMin(o, L, ample) {
    const dx = o.x - L.x, dz = o.z - L.z, D = Math.hypot(dx, dz), bord = ILES[this.actif].rayon + 3.5; let y = VIDE; if (D < 0.5) return y; const ux = dx / D, uz = dz / D;
    for (let s = D + 1.2; s > Math.max(0, D - 12); s -= 0.4) { const x = L.x + ux * s, z = L.z + uz * s, pres = s > D - 2.4; for (const q of pres ? (ample ? [-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35] : [-0.9, 0, 0.9]) : ample && s > D - 8 ? [-0.3 * (D - s), 0, 0.3 * (D - s)] : [0]) { const X = x - uz * q, Z = z + ux * q; if (!pres && Math.hypot(X, Z) < bord) continue; const h = this.hauteurA(X, Z, !pres); if (h < VIDE / 2) continue; if (pres) y = Math.max(y, h + MARGE); else if (h > L.y) y = Math.max(y, L.y + (h + 0.3 - L.y) * D / s); } } return y;
  },
  /* Un trajet vu d'avance. pose(u, o, L) : où est la caméra, et ce qu'elle regarde, de 0 à 1. Rend de combien la lever, à chaque pas */
  prevoir(pose, ample) {
    const T = this.T, o = new T.Vector3(), L = new T.Vector3(), b = [], large = PAS * 0.2; for (let i = 0; i <= PAS; i++) { pose(i / PAS, o, L); b.push(Math.max(0, this.hauteurMin(o, L, ample) - o.y)); }
    return b.map((_, i) => b.reduce((m, v, j) => { const d = Math.abs(i - j) / large; return d < 1 ? Math.max(m, v * (d < 0.25 ? 1 : lisser(1, 0.25, d))) : m; }, 0));
  },
  /* Lève la caméra, et garde la même visée. `plan` : ce que `prevoir` a rendu, et où on en est */
  lever(dt, plan, u) {
    const o = this.cam.position, L = this.regard; let v; if (plan) { const x = Math.max(0, Math.min(1, u)) * PAS, i = Math.min(PAS - 1, Math.floor(x)); v = plan[i] + (plan[i + 1] - plan[i]) * (x - i); } else v = Math.max(0, this.hauteurMin(o, L) - o.y) * (1 - this.face);
    this.leve += (v - this.leve) * (this.fixe || !dt ? 1 : 1 - Math.exp(-dt * (plan ? 30 : 7))); if (this.leve < 0.002) this.leve = 0; o.y += this.leve; this.vise = 0.9884 * (o.y - L.y) / (o.distanceTo(L) || 1); this.cam.lookAt(L);
  },
  /* L'île active tourne jusqu'à cet angle, par le plus court chemin */
  pivoter(a, duree) { const d = this.lacet, e = ((a - d + Math.PI) % DEUX_PI + DEUX_PI) % DEUX_PI - Math.PI; this.elan = 0; this.pivot = Math.abs(e) < 0.01 ? null : { k: this.actif, de: d, e, t: 0, duree }; if (this.fixe && this.pivot) { this.lacet = d + e; this.pivot = null; } },
  /* Tourne l'île active si cet endroit est derrière, pour qu'il soit de face */
  montrerFace(objet) { const v = this.G[this.actif].worldToLocal(objet.getWorldPosition(this.v3)), a = Math.atan2(v.x, v.z), ecart = Math.cos(a + this.G[this.actif].rotation.y); if (Math.hypot(v.x, v.z) > 0.6 && ecart < 0.5) this.pivoter(-a, 1.1); },
  tournerIles(dt, t) {
    const q = this.pivot; if (q) { q.t = Math.min(1, q.t + dt / q.duree); this.lac[q.k] = angleDe(q, q.t); if (q.t >= 1 || q.k !== this.actif) this.pivot = null; } this.berce += ((this.film ? 0 : 1) - this.berce) * (1 - Math.exp(-dt * 3));
    this.G.forEach((g, i) => { g.rotation.y = this.lac[i] + Math.sin(t * 0.22 + i * 1.7 * (i === ANALYSE ? 0 : 1)) * 0.13 * this.berce; });
  },
});
