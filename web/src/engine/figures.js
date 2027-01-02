import { ACIER, CORPS, L0, M0, OBJETS, PI, T0 } from './objets.js';
import { Ile } from './ile.js';

/* ───────── Les amis en 3D ─────────
   Il n'y a qu'un seul personnage vivant. Les autres sont des copies : il prend leur visage, leur tenue et leur pose le temps d'une empreinte,
   puis redevient lui-même. Une copie ne coûte que quelques objets ; ses bras restent libres ───────── */
/* corps, tete : penchés en avant ; jambes, bras : gauche puis droite, [avant, ouvert] ; plie : genoux fléchis */
const POSES = {
  assis: { humeur: 'sourire', corps: -0.05, tete: -0.04, jambes: [[-1.42, -0.16], [-1.42, 0.16]], bras: [[-0.62, -0.1], [-0.62, 0.1]], plie: 0 },
  garde: { humeur: 'parle', corps: 0.14, tete: -0.06, jambes: [[-0.34, -0.06], [0.3, 0.06]], bras: [[-1.42, 0.16], [-1.2, -0.16]], plie: 0.03 },
  statue: { humeur: 'joie', corps: 0, tete: -0.06, jambes: [[0, -0.1], [0, 0.1]], bras: [[0.1, -2.35], [-0.35, 0.5]], plie: 0 },
};
/* Le dessin d'une matière passe sur la copie, en plus petit */
const moitie = (at, t) => { const s = t.image, c = document.createElement('canvas'); c.width = Math.max(64, s.width / 2); c.height = Math.max(64, s.height / 2); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); const n = at.carte(c); n.repeat.copy(t.repeat); return n; };
/* Les chapeaux de la honte : posés sur la tête, `cache` range les cheveux */
const HONTES = {
  ane: (A) => ({ p: [0, 0.03, 0], r: [-0.14, 0, 0], cache: 1, parts: [[T0, A.hs(0.312), 0xa4988a, [0, 0.05, 0], [0, 0, 0], [1, 1.05, 1]], [T0, A.t(0.307, 0.034, 0, 44, 12), 0xd8cdbb, [0, 0.055, 0], [PI / 2, 0, 0]]].concat([-1, 1].flatMap((s) => {
    const oreille = (l, h, e) => A.plier(A.s(1, 22, 22), (x, y, z) => { const Y = y * h, pli = s > 0 ? Math.max(0, Y - h * 0.15) : 0; return [x * l * (1 - 0.28 * y) + pli * pli * 2.6, Y - pli * pli * 1.5, z * e + pli * pli * 0.9]; });
    return [[T0, oreille(0.088, 0.3, 0.042), 0x8f8375, [s * 0.15, 0.56, -0.02], [0.05, -s * 0.2, -s * 0.26]], [T0, oreille(0.052, 0.235, 0.03), 0xf0b2aa, [s * 0.15, 0.545, 0.008], [0.05, -s * 0.2, -s * 0.26]]];
  }), Array.from({ length: 7 }, (_, i) => [T0, A.f([[0, 0.34, 0.1 - i * 0.03], [(i % 2 - 0.5) * 0.05, 0.44, 0.13 - i * 0.03], [(i % 3 - 1) * 0.06, 0.47 - i * 0.004, 0.2 - i * 0.034]], 0.03, 0.9, 0.3), 0x3d3027])) }),
  ventouse: (A) => ({ p: [0.02, 0.235, -0.02], r: [-0.2, 0, -0.16], parts: [[L0, A.l([[0.198, 0], [0.208, 0.012], [0.2, 0.035], [0.168, 0.095], [0.1, 0.15], [0.05, 0.17], [0.045, 0.21], [0.001, 0.215]], 44), 0xc53b26], [L0, A.t(0.201, 0.013, 0, 44), 0xa82c1a, [0, 0.008, 0], [PI / 2, 0, 0]], [L0, A.c(0.024, 0.027, 0.56, 18), 0xd9a566, [0, 0.46, 0]], [L0, A.s(0.03, 16, 12), 0xd9a566, [0, 0.745, 0]], [L0, A.t(0.027, 0.006, 0, 20), 0xb98344, [0, 0.24, 0], [PI / 2, 0, 0]]] }),
  /* Un serre-tête, et un caca tout chaud posé dessus : ça fume, et les mouches sont déjà là */
  caca: (A) => { const B = [0x6b3f1d, 0x7a4a22, 0x5e3618], rond = (y, r, e, c, x = 0, z = 0) => [L0, A.t(r, e, 0, 40, 16), c, [x, y, z], [PI / 2, 0, 0], [1, 1, 1]];
    const mouche = (x, y, z, a) => [[L0, A.s(0.026, 14, 10), 0x1c1a22, [x, y, z], [0, a, 0], [1.35, 0.95, 0.95]], [L0, A.s(0.012, 10, 8), 0xd8332a, [x + Math.cos(a) * 0.03, y + 0.008, z - Math.sin(a) * 0.03 + 0.01]], ...[-1, 1].map((s) => [T0, A.s(0.022, 12, 8), 0xe8f2fa, [x - Math.cos(a) * 0.012, y + 0.028, z + s * 0.02], [s * 0.5, a, 0.5], [1.3, 0.16, 0.7]]), [M0, A.u([[0.02 + x * 0.3, 0.44, z * 0.3], [x * 0.75, 0.5 + (y - 0.5) * 0.6, z * 0.75], [x, y - 0.02, z]], 0.0042, 16, 5), 0x8a8f98]];
    return { p: [0, 0.02, 0], r: [-0.1, 0, 0.05], parts: [[L0, A.t(0.318, 0.019, PI, 60, 12), 0xf06aa0, [0, 0.0, 0], [0, 0, 0], [1, 1.02, 1.6]], [L0, A.s(0.15, 30, 20), B[2], [0, 0.345, 0], [0, 0, 0], [1.12, 0.36, 1.05]],
      rond(0.372, 0.104, 0.066, B[0]), rond(0.446, 0.076, 0.056, B[1], 0.006), rond(0.51, 0.047, 0.046, B[0], -0.004, 0.006), [L0, A.s(0.05, 24, 18), B[1], [0, 0.545, 0]], [L0, A.f([[0, 0.55, 0], [0.008, 0.605, 0.004], [0.05, 0.64, 0.012]], 0.036, 0.95, 0.06), B[0]],
      [L0, A.s(0.04, 16, 12), B[0], [0.13, 0.305, 0.12], [0, 0, 0], [0.8, 1.5, 0.7]], [L0, A.s(0.032, 16, 12), B[1], [-0.1, 0.3, 0.16], [0, 0, 0], [0.8, 1.7, 0.7]], ...[[0.09, 0.395, 0.135], [-0.12, 0.37, 0.1], [0.02, 0.46, 0.12], [-0.03, 0.4, 0.165]].map((q) => [L0, A.s(0.014, 10, 8), 0xf2c53a, q, [0, 0, 0], [1, 1.25, 0.8]]),
      ...[[-0.12, 0], [0.1, 1.6], [0.0, 3.1]].map(([x, d]) => [T0, A.u(Array.from({ length: 9 }, (_, i) => [x + Math.sin(i * 0.95 + d) * 0.022, 0.62 + i * 0.026, -0.05 + Math.cos(d) * 0.03]), 0.0095, 26, 7), 0x9ccb3c]), ...mouche(0.24, 0.6, 0.06, 0.4), ...mouche(-0.25, 0.66, 0.02, 2.6), ...mouche(0.13, 0.76, -0.1, 1.2)] }; },
  poulet: (A) => ({ p: [0, 0.255, -0.01], r: [-0.13, 0, -0.05], parts: [[M0, A.l([[0.001, 0], [0.19, 0], [0.3, 0.022], [0.305, 0.03], [0.19, 0.012], [0.001, 0.012]], 48), ACIER]].concat(Array.from({ length: 15 }, (_, i) => { const a = i * 0.419; return [T0, A.feuille(0.11, 0.085), [0x6f9a3c, 0x8fb552, 0x56802f][i % 3], [Math.sin(a) * 0.17, 0.02, Math.cos(a) * 0.17], [1.15, a, 0]]; }), [
    [L0, A.plier(A.s(0.19, 40, 28), (x, y, z) => [x * (1.02 - z * 0.7), y * 0.82 + Math.max(0, y) * 0.18 * (1 - Math.abs(x) * 5) + 0.15, z * 1.18]), 0xb96a26], [L0, A.s(0.07, 20, 14), 0xa85a1e, [-0.17, 0.15, -0.05], [0.3, 0, 0.5], [0.62, 0.8, 1.5]], [L0, A.s(0.07, 20, 14), 0xa85a1e, [0.17, 0.15, -0.05], [0.3, 0, -0.5], [0.62, 0.8, 1.5]]], [-1, 1].flatMap((s) => [
    [L0, A.plier(A.s(0.085, 26, 20), (x, y, z) => [x * (1 - y * 3.4), y * 1.5, z * (1 - y * 3.4)]), 0xc4762e, [s * 0.125, 0.2, 0.15], [0.95, 0, -s * 0.2]], [L0, A.c(0.016, 0.02, 0.12, 12), 0xf5e9d0, [s * 0.155, 0.3, 0.285], [0.95, 0, -s * 0.2]], [T0, A.s(0.028, 14, 10), 0xfff7e6, [s * 0.15, 0.33, 0.335]], [T0, A.s(0.028, 14, 10), 0xfff7e6, [s * 0.185, 0.335, 0.325]], [T0, A.t(0.03, 0.014, 0, 20), 0xffffff, [s * 0.15, 0.275, 0.25], [0.95 - PI / 2, 0, 0]]])) }),
};
const ETOILE = (r) => Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, k = i % 2 ? r * 0.44 : r; return [Math.cos(a) * k, Math.sin(a) * k]; });
Object.assign(Ile.prototype, {
  /* La ceinture du champion : du cuir, trois plaques d'or, une étoile */
  ceinture() {
    if (this.gCeint) return this.gCeint.clone(true); const A = this.outils(), plaque = (a, s) => { const x = Math.sin(a) * 0.226, z = Math.cos(a) * 0.19, r = (q) => [0, a, q || 0]; return [[M0, A.r(0.094 * s, 0.1 * s, 0.018, 0.005), 0xffcf4e, [x, 0, z], r()], [L0, A.c(0.026, 0.026, 0.02, 20), 0x1f5fb0, [x * 1.03, 0, z * 1.03], [PI / 2, 0, -a]], [M0, A.t(0.028, 0.005, 0, 24), 0xffe79a, [x * 1.045, 0, z * 1.045], r()]]; };
    const g = this.forger([[L0, A.tu(0.223, 0.219, 0.082, 56), 0x8e1626, [0, 0, 0], [0, 0, 0], [1, 1, 0.84]], [M0, A.t(0.223, 0.006, 0, 56, 6), 0xffcf4e, [0, 0.041, 0], [PI / 2, 0, 0], [1, 0.84, 1]], [M0, A.t(0.219, 0.006, 0, 56, 6), 0xffcf4e, [0, -0.041, 0], [PI / 2, 0, 0], [1, 0.84, 1]],
      [M0, A.c(0.112, 0.112, 0.02, 44), 0xffc93f, [0, 0, 0.197], [PI / 2, 0, 0], [1.08, 1, 1]], [M0, A.t(0.107, 0.011, 0, 44), 0xffe79a, [0, 0, 0.208], [0, 0, 0], [1.08, 1, 1]], [L0, A.c(0.078, 0.078, 0.014, 40), 0xb01c2e, [0, 0, 0.206], [PI / 2, 0, 0], [1.08, 1, 1]], [M0, A.x(ETOILE(0.066), 0.008, 0.004), 0xffe28a, [0, -0.003, 0.212]]].concat(Array.from({ length: 12 }, (_, i) => [M0, A.s(0.008, 8, 6), 0xfff0bd, [Math.sin(i * PI / 6) * 0.1, Math.cos(i * PI / 6) * 0.093, 0.215]]), plaque(0.84, 1), plaque(-0.84, 1), plaque(1.5, 0.8), plaque(-1.5, 0.8)));
    g.position.y = 0.455; g.rotation.x = 0.03; this.gCeint = g; return g.clone(true);
  },
  /* Un chapeau de la honte, prêt à poser sur une tête */
  bonnet(id) { const B = this.bonnets || (this.bonnets = {}); if (!B[id]) { const f = HONTES[id](this.outils()), g = B[id] = this.forger(f.parts); g.position.fromArray(f.p); g.rotation.set(...f.r); g.userData.cache = !!f.cache; } const c = B[id].clone(true); c.userData.cache = B[id].userData.cache; return c; },
  /* Un gant de boxe */
  gant(rouge, c) { const A = this.outils(), k = rouge ? 0xd02a22 : 0x1f63c0; return this.forger([[L0, A.plier(A.s(0.092, 26, 20), (x, y, z) => [x * 0.92, y * 1.12, z * (1 + Math.max(0, -y) * 1.6)]), k, [0, -0.05, 0.006]], [L0, A.s(0.04, 16, 12), k, [-c * 0.066, -0.03, 0.05], [0, 0, 0], [0.8, 1.35, 0.9]], [T0, A.c(0.062, 0.066, 0.055, 22), 0xfaf3e2, [0, 0.045, 0]], [T0, A.t(0.064, 0.008, 0, 22), k, [0, 0.045, 0], [PI / 2, 0, 0]]]); },
  /* Ce que le personnage porte par-dessus sa tenue : la ceinture, ou un chapeau de la honte. Rend de quoi l'enlever */
  parer(o) {
    const P = this.pio, l = [], mettre = (g, pa) => { g.traverse((m) => { m.userData.vivant = true; }); g.userData.objet = true; pa.add(g); l.push(g); }; if (o.ceinture) mettre(this.ceinture(), P.corps); if (o.bonnet) { const b = this.bonnet(o.bonnet); mettre(b, P.tete); if (b.userData.cache) P.meches.visible = false; }
    if (o.gants) P.bras.forEach((b, i) => { const c = i ? 1 : -1, g = this.gant(o.gants > 0, c); g.position.set(c * 0.06, -0.3, 0.004); g.rotation.z = c * 0.17; mettre(g, b); }); return () => l.forEach((g) => g.parent && g.parent.remove(g));
  },
  /* Ce qu'il porte pour de bon */
  decorerPio(o) { const cle = JSON.stringify(o); if (this.pareCle === cle) return; this.pareCle = cle; if (this.oterPare) this.oterPare(); this.pareO = o; this.moral = o.bonnet ? 'inquiet' : ''; if (o.bonnet) this.bonnet(o.bonnet); if (this.tenue) this.habiller(...this.tenue); this.ajusterPio(); this.oterPare = this.parer(o); if (this.fixe) this.lancer(); },
  /* Il prête son corps à quelqu'un le temps de f, puis redevient lui-même. o : { look: { avatar, worn }, ceinture, bonnet, gants } */
  preter(o, f) {
    const P = this.pio, avant = P.choix, tenue = this.tenue, H = P.humeur, pare = this.pareO; if (this.oterPare) this.oterPare(); if (this.oterGants) this.oterGants(); this.preteur = true; this.ajusterPio();
    P.refaire(o.look.avatar); this.habiller(tenue[0].map((v, i) => v && OBJETS[i].lieu >= CORPS), tenue[1], tenue[2], o.look.worn.map((id) => OBJETS.findIndex((q) => q.id === id)).filter((n) => n >= 0 && OBJETS[n].lieu < CORPS && !(o.bonnet && OBJETS[n].lieu === 0) && !(o.gants && OBJETS[n].lieu === 5))); const oter = this.parer(o), r = f(this);
    oter(); P.prendre(H); P.refaire(avant); this.habiller(...tenue); this.ajusterPio(); this.preteur = false; this.pareCle = ''; if (pare) this.decorerPio(pare); if (this.oterGants) this.oterGants = this.parer({ gants: this.coin[3] ? -1 : 1 }); return r;
  },
  /* L'empreinte. o : { look: { avatar, worn }, pose, ceinture, bonnet, gants } */
  figer(o) {
    const P = this.pio, A = POSES[o.pose], os = [P.corps, P.tete, ...P.jambes, ...P.bras], r = os.map((q) => q.rotation.toArray()), y = P.corps.position.y, e = P.corps.scale.toArray(); return this.preter(o, () => {
      P.prendre(o.humeur || A.humeur);
      const tour = (q, x, z) => q.rotation.set(x, 0, z || 0); tour(P.corps, A.corps); tour(P.tete, A.tete, o.penche || 0); P.jambes.forEach((j, i) => tour(j, ...A.jambes[i])); P.bras.forEach((b, i) => tour(b, ...A.bras[i])); P.corps.position.y = -A.plie; P.corps.scale.setScalar(1);
      const g = this.empreinte(); os.forEach((q, i) => q.rotation.fromArray(r[i])); P.corps.position.y = y; P.corps.scale.fromArray(e); return g;
    });
  },
  empreinte() {
    const T = this.T, P = this.pio, at = this.at, G = new T.Group(), copies = new Map(), teint = new Set([P.mats.pull, P.mats.manche, P.mats.bord, P.pant, P.peauTete]), clone = (m) => { let c = copies.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; if (teint.has(m)) { c.map = moitie(at, m.map); c.userData.propre = true; } at.mats.push(c); copies.set(m, c); } return c; };
    const uni = this.mFigure || (this.mFigure = at.lisse(0xffffff, { vertexColors: true, roughness: 0.6 })), cuirs = new Map([[P.mats.cuir, 0xf4f0e8], [P.mats.gomme, 0xb0702f], [P.mats.lacet, 0xd9d4ca]]), m4 = new T.Matrix4(), col = new T.Color();
    const mouler = (racine, sauf, pa) => {
      const inv = racine.matrixWorld.clone().invert(), lots = new Map(), voir = (o) => { if (!o.visible || sauf.includes(o)) return; if (o.isMesh && !o.isInstancedMesh && o.material.visible && o.geometry.attributes.normal && !o.material.isShaderMaterial) poser(o); o.children.forEach(voir); };
      const poser = (o) => {
        const m = o.material, c = cuirs.get(m), plat = c !== undefined || (!m.map && !m.vertexColors && !m.transparent) || (m.map && m.map === this.blancT && !m.vertexColors), cle = plat ? uni : m.vertexColors && m !== P.poil ? m : teint.has(m) || m === P.chev || m === P.poil ? clone(m) : m; let L = lots.get(cle); if (!L) lots.set(cle, L = { P: [], N: [], U: [], C: [], col: !!cle.vertexColors });
        const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)); const p = q.attributes, n = p.position.count; if (plat) col.copy(c !== undefined ? new T.Color().setHex(c) : m.color); for (let i = 0; i < n; i++) { L.P.push(p.position.getX(i), p.position.getY(i), p.position.getZ(i)); L.N.push(p.normal.getX(i), p.normal.getY(i), p.normal.getZ(i)); L.U.push(p.uv ? p.uv.getX(i) : 0, p.uv ? p.uv.getY(i) : 0); if (L.col) { if (plat) L.C.push(col.r, col.g, col.b); else if (p.color) L.C.push(p.color.getX(i), p.color.getY(i), p.color.getZ(i)); else L.C.push(1, 1, 1); } } q.dispose();
      };
      voir(racine); lots.forEach((L, m) => { const q = new T.BufferGeometry(), A = (k, a, n) => q.setAttribute(k, new T.Float32BufferAttribute(a, n)); A('position', L.P, 3); A('normal', L.N, 3); A('uv', L.U, 2); if (L.col) A('color', L.C, 3); const e = at.pose(q, m, 0, 0, 0, pa); e.userData.vivant = true; if (m.isMeshBasicMaterial || m.transparent) e.castShadow = false; });
    };
    P.groupe.updateWorldMatrix(true, true); mouler(P.groupe, P.bras, G); const inv = P.groupe.matrixWorld.clone().invert(); G.userData.bras = P.bras.map((b) => { const h = new T.Group(), d = new T.Group(); m4.multiplyMatrices(inv, b.matrixWorld).decompose(h.position, h.quaternion, h.scale); mouler(b, [], d); h.add(d); G.add(h); return d; });
    G.userData.vivant = true; G.userData.copies = [...copies.values()]; return G;
  },
  /* Retire une copie, et rend sa mémoire */
  defaireFigure(g) { if (g.parent) g.parent.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); g.userData.copies.forEach((m) => { if (m.userData.propre) m.map.dispose(); m.dispose(); const i = this.at.mats.indexOf(m); if (i >= 0) this.at.mats.splice(i, 1); }); },
});

export const BONNETS = Object.keys(HONTES);
