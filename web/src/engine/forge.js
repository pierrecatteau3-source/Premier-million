import { DEUX_PI, HASARD, lisser } from './rendu.js';
import { Ile } from './ile.js';
import { ILES, VIVANTES } from './scene.js';
import { NIVEAU } from './navettes.js';
import { L, PALIERS } from './paliers.js';
import { STYLES } from './montagne.js';
import { Chantier } from './chantier.js';
import { B, SOMBRE } from './batiments.js';
import { BRAISE, NOIR, VIF } from './lave.js';

/* ───────── La Lave, niveau 2 : la grande forge. Une forge taillée dans la montagne ferme tout l'horizon : une porte incandescente,
   un marteau géant qui tombe lentement, et deux forgerons de pierre. Des ponts de pierre mènent aux îles, et rien d'autre ───────── */
const FER = [0x4a4650, 0x3a3740, 0x5a5560], PIERRE = [0x3a343e, 0x2f2a34, 0x443d48], TOMBE = 7;
/* Un pan de mur percé d'une porte aux angles coupés. L, H : dehors ; l, h : dedans ; e : épaisseur */
const pans = (l, h) => [[-l / 2, 0], [-l / 2, h * 0.62], [-l * 0.28, h], [l * 0.28, h], [l / 2, h * 0.62], [l / 2, 0]];
const cadre = (T, L2, H, l, h, e) => { const s = new T.Shape(); [...pans(L2, H), ...pans(l, h).reverse()].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); return new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }); };
Object.assign(Ile.prototype, {
  ferForge() { return this.mForge || (this.mForge = this.at.lisse(0x77717c, { map: this.mPierre.map, normalMap: this.mPierre.normalMap, roughness: 0.5, metalness: 0.55 })); },
  /* Le feu derrière la porte : blanc au ras du sol, rouge sombre en haut. uC : l'éclat d'un coup de marteau */
  brasier(pa, x, y, z, l, h) {
    const T = this.T, u = { tN: { value: this.grainTex }, uT: this.at.U.uT, uC: { value: 0 } }, m = new T.Mesh(new T.PlaneGeometry(l, h), new T.ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D tN; uniform float uT, uC; varying vec2 vU; float n(vec2 p){ return texture2D(tN, p).b; }
      void main(){ vec2 p = vU * vec2(.34, .22); float w = n(p * .8 + vec2(0., -uT * .012)), f = n(p + vec2(w * .12, -uT * .028)) * .6 + n(p * 2.3 + vec2(w * .1, -uT * .05)) * .4, t = (1. - vU.y) * .95 + (f - .5) * .75 + uC * .16; vec3 c = mix(vec3(.20, .018, .006), vec3(1.25, .17, .015), smoothstep(.10, .48, t)); c = mix(c, vec3(2.2, .72, .07), smoothstep(.46, .86, t)); c = mix(c, vec3(2.9, 1.75, .45), smoothstep(.86, 1.2, t)); gl_FragColor = vec4(c * (.9 + uC * .35), 1.); }` })); m.position.set(x, y + h / 2, z); m.userData.vivant = true; pa.add(m); return u;
  },
  /* Un forgeron nain, taillé dans la roche, les deux mains sur son marteau */
  forgeron(C, x, y, z, ry, s) {
    C.dans(x, y, z, ry, s, () => {
      const [a, b, c] = PIERRE, o = FER[2]; C.boite(b, 0, 0, 0, 6.4, 0.7, 4.8); C.boite(a, 0, 0.7, 0, 5.6, 0.6, 4.2);
      [-1, 1].forEach((d) => { C.boite(b, d * 1.05, 1.3, 0.35, 1.5, 0.7, 2.2); C.boite(a, d * 1.0, 1.9, 0, 1.35, 1.6, 1.5); });
      C.rond(c, 0, 3.0, 0, 2.5, 1.95, 1.6, 8, 0, 0.39); C.boite(o, 0, 2.3, 1.55, 1.5, 2.2, 0.35, 0, -0.06); C.rond(o, 0, 4.4, 0, 2.15, 2.15, 0.4, 8, 0, 0.39); C.boite(BRAISE, 0, 4.42, 1.98, 0.55, 0.36, 0.3);
      C.rond(c, 0, 4.7, 0, 1.95, 2.5, 2.1, 8, 0, 0.39); [-1, 1].forEach((d) => { C.roc(a, d * 2.6, 6.5, 0, 1.25, 1.0, 1.3, 2); C.rond(o, d * 2.65, 6.9, 0, 1.3, 0.7, 0.55, 7); C.tube(c, [[d * 2.75, 6.3, 0.1], [d * 2.9, 4.9, 0.8], [d * 1.6, 4.3, 2.1], [d * 0.45, 4.75, 2.6]], 0.72, 0.5, 8, 7); C.boite(a, d * 0.45, 4.35, 2.65, 0.8, 0.85, 0.9); });
      /* la tête : un casque, une grande barbe, et deux braises au fond des yeux */
      C.boite(a, 0, 6.9, 0.35, 1.7, 1.5, 1.6); C.boite(b, 0, 7.15, 1.18, 0.42, 0.75, 0.4); [-1, 1].forEach((d) => { C.boite(SOMBRE, d * 0.48, 7.45, 1.1, 0.5, 0.3, 0.16); C.boite({ lum: 0xff8a28, k: 2.6 }, d * 0.48, 7.5, 1.14, 0.3, 0.16, 0.14); C.boite(c, d * 0.5, 7.78, 1.16, 0.68, 0.2, 0.4, 0, 0, d * 0.22); });
      [[-0.78, 2.0, 0.55], [-0.4, 2.7, 0.62], [0, 3.1, 0.66], [0.4, 2.7, 0.62], [0.78, 2.0, 0.55]].forEach(([d, h, r]) => C.cone(c, d, 7.2, 1.05 + (1 - Math.abs(d)) * 0.22, r, -h, 5)); C.boite(c, 0, 6.95, 1.36, 1.5, 0.34, 0.5);
      C.rond(o, 0, 8.1, 0.3, 1.32, 1.18, 0.5, 8, 0, 0.39); C.rond(a, 0, 8.6, 0.3, 1.18, 0.35, 1.05, 8, 0, 0.39); C.boite(o, 0, 8.1, 0.3, 0.3, 1.75, 2.5); [-1, 1].forEach((d) => C.tube(o, [[d * 1.15, 8.4, 0.3], [d * 2.0, 8.8, 0.3], [d * 2.15, 9.9, 0.4]], 0.34, 0.06, 7, 6));
      /* son marteau, la tête au sol */
      C.rond(o, 0, 1.6, 2.75, 0.3, 0.3, 4.2, 7); C.boite(b, 0, 1.3, 2.75, 3.1, 1.5, 1.7); [-1, 1].forEach((d) => C.boite(o, d * 1.45, 1.2, 2.75, 0.45, 1.7, 1.9)); C.boite(BRAISE, 0, 1.95, 3.62, 1.5, 0.14, 0.1);
    });
  },
});

STYLES.lave1 = {
  matiere: (I) => I.at.mat(0x7c7480, { map: I.mPierre.map, normalMap: I.mPierre.normalMap, roughness: 0.9 }), chemin: (I) => I.ferForge(), net: true,
  orne: (I, C, h) => { [[3.5, 0.5, 1.15], [4.35, 0.46, 1.5], [10.0, 0.3, 1.0], [11.1, 0.28, 1.15]].forEach(([t, r, H], i) => { const q = h.pas(t), R = q.r - 0.25; B.tour(C, Math.cos(q.a) * R, q.y - 0.5, Math.sin(q.a) * R, r * 0.72, H + 0.5, { mur: FER[i % 2], cor: NOIR[1], fen: BRAISE, n: 8, toit: i % 2 ? 0x2c2630 : undefined, drap: i % 2 ? 0xc8321c : undefined }); }); for (let t = 0.2; t < h.FIN * 0.9; t += 0.16 / Math.max(0.5, h.pas(t).r / 1.6)) { const q = h.pas(t); C.boite(FER[2], Math.cos(q.a) * (q.r + 0.02), q.y - 0.02, Math.sin(q.a) * (q.r + 0.02), 0.07, 0.1, 0.07, -q.a); } B.percees(C, h, BRAISE, NOIR[3], 0.95); },
};
PALIERS.lave1 = {
  ...PALIERS.lave0, penche: 0.2, hausse: 2.9, lave: 0.2, air: { n: 110, couleur: [2.6, 1.1, 0.25], vitesse: 0.8, taille: 0.05, brille: true },
  ciel: { tons: [[0.03, 0.03, 0.05], [0.07, 0.05, 0.08], [0.22, 0.08, 0.07], [0.60, 0.22, 0.08]], soleil: 0, nuages: 0.6, etoiles: 0 }, brume: [L(0.34, 0.13, 0.09), 40, 150],
  jour: { hemi: [0x9aa0c8, 0xff6a1e, 0.36], soleil: [0xffc8a0, 0.95], contre: [0xff5a18, 1.9], ton: 0.15 }, reflet: { haut: [0.15, 0.13, 0.17], bord: [0.62, 0.24, 0.09], bas: [0.80, 0.24, 0.06], soleil: [0.75, 0.5, 0.34], contre: [1.7, 0.6, 0.16], nuage: [0.1, 0.06, 0.05] },
  sol: (I, k) => I.solNoir({ 0: 0xb9b2c0, 2: 0xb0a8ba, 3: 0xc4b4b4, 5: 0xaaa2b0 }[k], true), touffes: null,
  plante: (I, g, x, y, z, t, n) => { const C = I.lot(g), s = 0.6 + t * 0.4; if (n % 4 === 1) { /* un brasero */ C.rond(FER[1], x, y, z, 0.16 * s, 0.07 * s, 0.14, 6); C.rond(FER[1], x, y + 0.1, z, 0.05, 0.05, 0.6 * s, 6); C.rond(FER[0], x, y + 0.66 * s, z, 0.1 * s, 0.26 * s, 0.2 * s, 8); C.roc(BRAISE, x, y + 0.86 * s, z, 0.2 * s, 0.12 * s, 0.2 * s, n); C.cone(VIF, x, y + 0.86 * s, z, 0.1 * s, 0.34 * s, 6); } else if (n % 4 === 2) { /* l'enclume et ses lingots */ C.rond(0x5a3a22, x, y, z, 0.22 * s, 0.2 * s, 0.34 * s, 9); C.boite(FER[2], x, y + 0.34 * s, z, 0.2 * s, 0.14 * s, 0.16 * s); C.boite(FER[2], x, y + 0.46 * s, z, 0.5 * s, 0.13 * s, 0.22 * s, n); C.boite(BRAISE, x, y + 0.585 * s, z, 0.3 * s, 0.045 * s, 0.07 * s, n + 0.5); [0, 1, 2].forEach((i) => C.boite(0xd9a441, x + 0.34 * s, y + i * 0.07, z + 0.1, 0.26 * s, 0.07, 0.12 * s, i % 2 * 0.5)); } else if (n % 4 === 3) { /* un râtelier d'épées */ C.boite(0x5a3a22, x, y + 0.52 * s, z, 0.7 * s, 0.05, 0.06); [-0.3, 0.3].forEach((d) => C.boite(0x5a3a22, x + d * s, y, z, 0.05, 0.56 * s, 0.06)); [-0.2, 0, 0.2].forEach((d) => { C.boite(0xb8bcc8, x + d * s, y + 0.06, z + 0.05, 0.05, 0.56 * s, 0.015, 0, -0.1); C.boite(0xd9a441, x + d * s, y + 0.6 * s, z - 0.01, 0.15 * s, 0.035, 0.03); C.boite(SOMBRE, x + d * s, y + 0.62 * s, z - 0.02, 0.03, 0.12, 0.03); }); } },
  maison: (I, g) => { /* l'atelier : deux cheminées, et la porte du four */ const C = new Chantier(I); C.boite(I.ferForge(), 0, 0, 0, 1.3, 0.78, 1.0); C.boite(FER[1], 0, 0.78, 0, 1.42, 0.08, 1.12); C.toit(0x2c2630, 0, 0.84, 0, 1.36, 0.5, 1.06); [[-0.42, 1.5], [0.4, 1.15]].forEach(([x, h], i) => { C.rond(NOIR[2], x, 0.3, -0.25, 0.17, 0.12, h, 10); C.rond(FER[0], x, 0.25 + h, -0.25, 0.15, 0.15, 0.1, 10); C.boule(BRAISE, x, 0.34 + h, -0.25, 0.1, 0.04, 0.1, 8); I.fumer(0, g, x, 0.4 + h, -0.25); }); C.rond(SOMBRE, 0.16, 0.34, 0.5, 0.27, 0.27, 0.05, 16, Math.PI / 2); C.rond(BRAISE, 0.16, 0.34, 0.53, 0.22, 0.22, 0.04, 16, Math.PI / 2); [-0.13, 0, 0.13].forEach((d) => C.boite(FER[1], 0.16 + d, 0.13, 0.575, 0.03, 0.42, 0.02)); C.boite(BRAISE, -0.38, 0.36, 0.495, 0.18, 0.22, 0.03); C.finir(g); },
  decor(I, D) {
    const A = D.A, g = D.g, T = I.T, C = new Chantier(I, true), X = A.x, Z = A.z - 50, Y = NIVEAU - 0.4, [p0, p1, p2] = PIERRE;
    /* la montagne, en gradins de part et d'autre de la porte */
    [-1, 1].forEach((d) => {
      [[18.5, 15, 24, 9, p1], [32, 14, 15.5, 8, p2], [46, 16, 11.5, 8, p0], [64, 24, 8, 8, p1]].forEach(([x, l, h, e, m], i) => {
        C.boite(m, X + d * x, Y, Z - 4.5 - i * 0.8, l, h, e); C.boite(m, X + d * x, Y, Z - 2.6 - i * 0.8, l + 0.6, h * 0.28, e); C.boite(FER[1], X + d * x, Y + h - 1.1, Z + 0.15 - i * 0.8, l + 0.5, 0.6, 0.9);
        /* des fentes hautes et étroites, où le feu se devine */
        for (let j = 0, n = i > 2 ? 4 : 3; j < n; j++) { const u = X + d * (x + (j - (n - 1) / 2) * (i > 2 ? 5 : 3.4)), H = h * 0.34; if (i === 0) break; C.boite(SOMBRE, u, Y + h * 0.42, Z - 0.35 - i * 0.8, 1.0, H, 0.5); C.boite(BRAISE, u, Y + h * 0.45, Z - 0.2 - i * 0.8, 0.42, H * 0.84, 0.5); }
      });
      /* des contreforts, du plus haut au plus bas */
      [[25.4, 20], [39, 14], [54.4, 10.5]].forEach(([x, h], i) => { C.boite(p0, X + d * x, Y, Z + 0.4 - i * 0.8, 2.6, h, 5); C.boite(p2, X + d * x, Y, Z + 2.2 - i * 0.8, 3.2, h * 0.6, 3.4); C.boite(FER[0], X + d * x, Y + h * 0.6, Z + 2.2 - i * 0.8, 3.5, 0.5, 3.7); });
      I.forgeron(C, X + d * 16.6, Y, Z + 5.4, -d * 0.16, 1.42);
    });
    /* la porte : trois cadres l'un dans l'autre, et un trait de feu entre eux */
    [[30, 21, 22.6, 15.6, 3.4, p0, 0], [22.6, 15.6, 22, 15.2, 2.5, { lum: 0xff6a18, k: 1.7 }, 0], [22, 15.2, 18.4, 13, 2.9, p2, 0], [18.4, 13, 17.9, 12.7, 1.6, { lum: 0xff7a20, k: 1.9 }, 0], [17.9, 12.7, 16.4, 11.8, 2.1, p1, 0]].forEach(([a, b, c, d, e, m]) => C.g(cadre(T, a, b, c, d, e), m, X, Y, Z - 2.2));
    for (let i = 0; i < 4; i++) C.boite(p1, X, Y - 0.1, Z + 1.2 + i * 1.1, 19 + i * 1.6, 1.7 - i * 0.4, 1.3);
    /* l'enclume, noire devant le feu */
    C.boite(p1, X, Y + 0.9, Z - 1.6, 6, 1.1, 3); C.boite(FER[1], X, Y + 2.0, Z - 1.6, 3.6, 1.3, 2.0); C.boite(FER[0], X, Y + 3.3, Z - 1.6, 7.4, 1.5, 2.5); C.cone(FER[0], X + 3.6, Y + 4.15, Z - 1.6, 0.75, 3, 6, 0, 0, -Math.PI / 2); C.boite({ lum: 0xffb040, k: 2.6 }, X, Y + 4.8, Z - 1.5, 3.8, 0.34, 1.1);
    /* des ponts de pierre tout droits d'une île à l'autre, un brasero à chaque bout */
    const feux = []; I.relier(0.55, (a, b) => { B.pont(C, [a[0], 0.02, a[1]], [b[0], 0.02, b[1]], { m: p2, sol: FER[0], l: 1.5, bombe: 0, pile: 1.2, bas: 0.2 }); const d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; [[a, 0.5], [b, -0.5]].forEach(([q, e]) => [-1, 1].forEach((c) => { const x = q[0] + u[0] * e - u[1] * c * 0.95, z = q[1] + u[1] * e + u[0] * c * 0.95; C.boite(p1, x, NIVEAU - 0.5, z, 0.5, 1.5, 0.5, Math.atan2(u[0], u[1])); C.rond(FER[1], x, 0.92 + NIVEAU, z, 0.2, 0.34, 0.24, 8); C.cone(VIF, x, 1.12 + NIVEAU, z, 0.2, 0.5, 6); feux.push([x, 1.3 + NIVEAU, z, 1.5, 0xff7a28]); })); });
    I.recifs(C, [[-28, -16, 1.9, 0], [29, -15, 1.9, 0]].map((q) => [A.x + q[0], A.z + q[1], q[2], q[3]])); C.finir(g);
    /* le métal en fusion, qui coule des deux côtés jusqu'à la mer */
    I.chutes(g, [-1, 1].map((d) => [X + d * 32, Y + 12.4, Z + 0.4, 0, 2.6, 12.4, 0.6]), { haut: [2.4, 0.95, 0.15], bas: [1.7, 0.34, 0.03], ecume: [2.7, 1.4, 0.4], lave: 1, vitesse: 0.5 });
    const feu = I.brasier(g, X, Y, Z - 2.4, 17, 12), lu = I.halos(g, [[X, Y + 6, Z - 2.2, 34, 0xff5a18], [X - 32, Y + 1, Z + 3, 12, 0xff5a18], [X + 32, Y + 1, Z + 3, 12, 0xff5a18]], 0.3).material.uniforms.f; I.halos(g, feux, 0.4);
    /* le marteau : il monte lentement, il tombe d'un coup, et les étincelles jaillissent */
    const bas = Y + 5.15, ma = I.installer(g, I.modele('marteau', (Q) => { Q.boite(FER[1], 0, 0, 0, 5.6, 2.9, 2.7); [-1, 1].forEach((d) => { Q.boite(FER[2], d * 2.35, -0.1, 0, 0.9, 3.1, 2.9); }); Q.boite(FER[2], 0, 1.1, 0, 4.2, 0.5, 2.85); Q.boite(BRAISE, 0, -0.02, 0, 3.6, 0.1, 2.6); Q.rond(FER[0], 0, 2.9, 0, 0.62, 0.62, 12, 8); [3.1, 4.6, 6.1].forEach((y) => Q.rond(FER[2], 0, y, 0, 0.82, 0.82, 0.35, 8)); }), X, bas, Z - 1.5), ph = HASARD(2);
    I.gerbes(g, [[X, bas, Z - 0.6, 11, TOMBE]], { n: 130, debut: [3.4, 2.1, 0.6], fin: [1.8, 0.3, 0.03], dure: 1.5, poids: 9, taille: 0.34, large: 0.95, bref: 0.16 });
    I.vie(0, (t) => { const u = (t / TOMBE + ph) % 1, k = Math.exp(-u * 11); ma.position.y = bas + (u < 0.07 ? 0 : u < 0.8 ? lisser(0.07, 0.8, u) * 3.6 : u < 0.91 ? 3.6 : (1 - Math.pow((u - 0.91) / 0.09, 2)) * 3.6); feu.uC.value = k; lu.value = 0.3 + k * 0.16; }, 'decor');
    /* au bord des îles : un muret de pierre, et quelques braseros */
    VIVANTES.forEach((k) => { const q = new Chantier(I), ha = [], n = Math.round(ILES[k].rayon * 3.2); I.tourIle(k, n, -0.12, (x, z, a, devant, i) => { if (i % 7 === 3) { q.rond(FER[1], x, -0.05, z, 0.16, 0.12, devant ? 0.3 : 0.55, 6); q.rond(FER[0], x, devant ? 0.22 : 0.46, z, 0.12, 0.2, 0.16, 8); q.cone(VIF, x, devant ? 0.34 : 0.58, z, 0.12, 0.28, 6); ha.push([x, devant ? 0.45 : 0.7, z, 0.9, 0xff7a28]); } else q.boite(NOIR[i % 3], x, -0.1, z, 0.3, devant ? 0.22 : 0.34, ILES[k].rayon * DEUX_PI / n * 0.97, -a); }); q.finir(D.ile(k)); I.halos(D.ile(k), ha, 0.4); });
  },
};
