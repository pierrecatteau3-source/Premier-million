import { DEUX_PI } from './rendu.js';
import { MODELES_NAV, NIVEAU } from './navettes.js';
import { Chantier } from './chantier.js';
import { B, BOIS, FEN, OR, SOMBRE, dragon } from './batiments.js';

/* ───────── Les navettes des niveaux 2 et 3, et le carrosse du million. Même format que dans navettes.js ───────── */
const batir = (I, g, f) => { const C = new Chantier(I); f(C); C.finir(g); };
/* Des ailes ou des nageoires qui battent : tout ce qui dépasse `seuil` sur les côtés */
const battre = (I, cle, seuil, force, cadence) => I.at.crochet(I.at.lisse(0xffffff, { vertexColors: true, roughness: 0.62, side: I.T.DoubleSide }), 'bat' + cle, `{ float xB = max(0., abs(transformed.x) - ${seuil.toFixed(2)}); transformed.y += xB * (sin(uT * ${cadence.toFixed(1)}) * ${force.toFixed(2)} + .12); transformed.z -= xB * xB * cos(uT * ${cadence.toFixed(1)}) * .08; }`);
const selle = (C, y, z, c) => { C.boule(c ?? 0xb8452a, 0, y, z, 0.17, 0.06, 0.24, 12); C.boule(OR, 0, y - 0.015, z, 0.19, 0.045, 0.27, 12); };
const dragonNav = (nom, coul, sel, e) => ({ nom, place: [0, -0.08, -0.14], assis: true, vole: true, quai: [1.45, 0.62, 1.5], fumee: 0xffb070, faire(I, g) { const m = I.installer(g, I.modele('nav' + nom, (C) => C.dans(0, 0, 0, 0, e, () => dragon(C, coul, { aile: 0.82 }))), 0, 0, 0, 0, 1, battre(I, 'dragon', 0.2, 0.42, 5)); m.castShadow = true; batir(I, g, (C) => selle(C, 0.24 * e / 0.62, -0.12, sel)); return (t, v) => { m.rotation.x = -v * 0.1 + Math.sin(t * 1.5) * 0.03; }; } });
Object.assign(MODELES_NAV, {
  /* Prairie 2 : une montgolfière */
  montgolfiere: {
    nom: 'Montgolfière', place: [0, 0.06, 0], vole: true, quai: [1.05, 0.28, 1.5], fumee: 0xffe2c0,
    faire(I, g) {
      batir(I, g, (C) => { const o = 0xa8763e; C.rond(o, 0, 0, 0, 0.3, 0.38, 0.42, 12); [0.08, 0.22, 0.38].forEach((y) => C.tore(0x7a4a24, 0, y, 0, 0.32 + y * 0.18, 0.022, Math.PI / 2)); C.rond(SOMBRE, 0, 0.4, 0, 0.33, 0.33, 0.025, 12); [0.8, 2.34, 3.93, 5.5].forEach((a) => { C.tube(0xd8c296, [[Math.cos(a) * 0.36, 0.4, Math.sin(a) * 0.36], [Math.cos(a) * 0.36, 1.1, Math.sin(a) * 0.36], [Math.cos(a) * 0.42, 1.75, Math.sin(a) * 0.42]], 0.013, 0.013, 4, 4); C.boule(0xd9a441, Math.cos(a + 0.6) * 0.42, 0.2, Math.sin(a + 0.6) * 0.42, 0.06, 0.09, 0.06, 7); });
        for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * DEUX_PI, c = [0xc8372a, 0xf6e8c8, 0xe0a030][i % 3 === 2 && i % 2 ? 2 : i % 2]; const l = [[0.3, 1.72], [0.56, 1.95], [0.84, 2.3], [0.92, 2.65], [0.78, 3.0], [0.46, 3.26], [0.02, 3.34]].map(([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r]); C.tube(c, l, 0.13, 0.13, 12, 5); } C.boule(0xf6e8c8, 0, 2.5, 0, 0.84, 0.8, 0.84, 18); for (let i = 0; i < 16; i++) { const a = i / 16 * DEUX_PI; C.cone(0xd9a441, Math.cos(a) * 0.95, 2.42, Math.sin(a) * 0.95, 0.07, -0.16, 4); } C.tore(0xd9a441, 0, 2.44, 0, 0.96, 0.03, Math.PI / 2, 0, 0, 0, 30); C.rond(0x8a8a90, 0, 1.45, 0, 0.07, 0.1, 0.1, 8); });
      const f = I.lueur(0xffa040, 0.6, g, 0, 1.68, 0); return (t, v) => { f.scale.setScalar(0.4 + v * 0.5 + Math.sin(t * 17) * 0.05); f.material.opacity = 0.5 + v * 0.4; };
    },
  },
  dragonnet: dragonNav('Dragonnet', [0x3f9a78, 0xf0e0a8, 0x62c49a, 0xf6ecd0, 0xffd040], 0x8a3ac0, 0.62),
  dragonR: dragonNav('Dragon rouge', [0xa82818, 0xe8b060, 0xd8501c, 0x2a1c1c, 0xffd040], 0x2a1c1c, 0.7),
  /* Mer 2 : un petit galion */
  galion: {
    nom: 'Galion', place: [0, 0.3, -0.04], vole: false, quai: [1.05, NIVEAU + 0.1, 1.9], fumee: 0xffffff,
    faire(I, g) { batir(I, g, (C) => B.navire(C, 0, 0, 0, 0, 1.28, { mats: 2, voiles: 0x2a2530, pavillon: 0xc8372a, bois: 0x6e3c1e })); const la = I.lueur(0xffb050, 0.7, g, 0, 0.85, -1.2); return (t, v) => { la.material.opacity = 0.5 + v * 0.1 + Math.sin(t * 5) * 0.05; }; },
  },
  /* Mer 3 : une tortue géante */
  tortue: {
    nom: 'Tortue', place: [0, -0.02, -0.06], assis: true, vole: true, quai: [1.2, 0.3, 1.5], fumee: 0xbff4ff,
    faire(I, g) {
      const m = I.installer(g, I.modele('navTortue', (C) => { const p = 0x5aa878, e = 0x8a6a3a, v = 0xf0e2b0; C.boule(v, 0, -0.05, 0, 0.44, 0.12, 0.58, 14); C.boule(0x6e5228, 0, 0, 0, 0.5, 0.26, 0.64, 18); [[0, 0], [0, 0.34], [0, -0.34], [0.26, 0.17], [-0.26, 0.17], [0.26, -0.17], [-0.26, -0.17]].forEach(([x, z], i) => C.boule([0xc09a52, e, 0xa87e44][i % 3], x, 0.17 - (Math.abs(x) + Math.abs(z)) * 0.16, z, 0.15, 0.1, 0.16, 6)); C.tube(p, [[0, 0, 0.5], [0, 0.06, 0.72], [0, 0.14, 0.86]], 0.13, 0.12, 6, 8); C.boule(p, 0, 0.17, 0.96, 0.16, 0.14, 0.2, 12); [-1, 1].forEach((s) => { C.boule(0x1c1a18, s * 0.13, 0.22, 1.03, 0.035, 0, 0, 7); C.boule(p, s * 0.72, -0.02, 0.34, 0.42, 0.035, 0.15, 10); C.boule(p, s * 1.0, -0.02, 0.2, 0.24, 0.03, 0.1, 8); C.boule(p, s * 0.48, -0.03, -0.54, 0.22, 0.035, 0.13, 8); }); }), 0, 0, 0, 0, 1, battre(I, 'tortue', 0.42, 0.55, 2.6)); m.castShadow = true; batir(I, g, (C) => selle(C, 0.27, -0.06, 0x2f86b8)); return (t, v) => { m.rotation.x = Math.sin(t * 1.3) * 0.04 - v * 0.05; };
    },
  },
  /* Oasis 2 : une lampe magique et sa fumée */
  lampe: {
    nom: 'Lampe magique', place: [0, 0.1, -0.06], assis: true, vole: true, quai: [1.05, 0.34, 1.4], fumee: 0xb89cff,
    faire(I, g) {
      const o = I.or3; batir(I, g, (C) => { C.rond(o, 0, -0.16, 0, 0.2, 0.12, 0.08, 18); C.boule(o, 0, 0.12, 0, 0.4, 0.24, 0.56, 24); C.tore(0xb8452a, 0, 0.14, 0, 0.44, 0.03, Math.PI / 2, 0, 0, 0, 30); C.tube(o, [[0, 0.1, 0.46], [0, 0.14, 0.74], [0, 0.34, 0.94], [0, 0.42, 1.08]], 0.13, 0.055, 10, 9); C.tube(o, [[0, 0.24, -0.46], [0, 0.42, -0.72], [0, 0.2, -0.9], [0, 0.0, -0.66], [0, 0.04, -0.48]], 0.04, 0.035, 14, 7); for (let i = 0; i < 8; i++) { const a = i / 8 * DEUX_PI; C.cristal({ lum: [0xff4060, 0x40c0ff][i % 2], k: 1.2 }, Math.cos(a) * 0.37, 0.1, Math.sin(a) * 0.53, 0.035, 0.08); } selle(C, 0.36, -0.06, 0x5a3aa0); });
      const f = [0, 1, 2, 3].map(() => I.lueur(0xa890ff, 0.5, g, 0, 0, 0)); return (t, v) => f.forEach((s, i) => { const u = (t * 0.5 + i / 4) % 1; s.position.set(Math.sin(t * 2 + i * 2) * 0.1 * u, 0.48 + u * 0.55, 1.12 - u * 0.3 * (1 + v)); s.scale.setScalar(0.16 + u * 0.5); s.material.opacity = (1 - u) * 0.55; });
    },
  },
  /* Oasis 3 : la barque du soleil */
  solaire: {
    nom: 'Barque solaire', place: [0, 0.16, -0.12], vole: true, quai: [1.15, 0.26, 1.6], fumee: 0xffdc80,
    faire(I, g) {
      batir(I, g, (C) => { const o = I.or3; [[-0.2, 0.06], [-0.1, 0.0], [0, -0.02], [0.1, 0.0], [0.2, 0.06]].forEach(([x, y]) => C.tube(0xd8b45a, [[x * 0.2, 0.92, -1.12], [x * 0.5, 0.4, -1.0], [x, 0.12 + y, -0.6], [x * 1.25, 0.06 + y, 0], [x, 0.12 + y, 0.6], [x * 0.5, 0.42, 1.0], [x * 0.2, 1.05, 1.15]], 0.09, 0.07, 22, 8)); C.boite(0x8a5a2c, 0, 0.11, -0.05, 0.5, 0.05, 1.3); [-0.72, 0.72].forEach((z) => [0, 1, 2].forEach((i) => C.tore([0x1f6fa8, 0xc8372a, 0x1f6fa8][i], 0, 0.22 + i * 0.07, z + Math.sign(z) * i * 0.07, 0.2 - i * 0.03, 0.03, 0.5 * Math.sign(z), 0, 0, 0, 14))); C.rond(o, 0, 1.12, 1.08, 0.24, 0.24, 0.05, 26, Math.PI / 2); C.rond({ lum: 0xffb030, k: 1.8 }, 0, 1.12, 1.1, 0.18, 0.18, 0.05, 24, Math.PI / 2); [-1, 1].forEach((s) => C.tube(o, [[s * 0.1, 0.96, 1.1], [s * 0.34, 1.05, 1.1], [s * 0.3, 1.42, 1.1]], 0.03, 0.012, 8, 6)); C.boule(0x1f6fa8, 0, 0.98, -1.12, 0.11, 0.16, 0.1, 9); [[-0.27, -0.62], [0.27, -0.62], [-0.27, -0.28], [0.27, -0.28]].forEach(([x, z]) => C.rond(o, x, 0.14, z, 0.025, 0.025, 1.12, 7)); C.boite(0x1f6fa8, 0, 1.25, -0.45, 0.72, 0.05, 0.54); C.boite(o, 0, 1.3, -0.45, 0.76, 0.03, 0.58); });
      const l = I.lueur(0xffc040, 1.4, g, 0, 1.12, 1.16); return (t, v) => { l.material.opacity = 0.4 + v * 0.3 + Math.sin(t * 2) * 0.04; };
    },
  },
  /* Banquise 2 : une chouette des neiges */
  harfang: {
    nom: 'Chouette des neiges', place: [0, 0.03, -0.12], assis: true, vole: true, quai: [1.45, 0.5, 1.45], fumee: 0xeaf6ff,
    faire(I, g) {
      const m = I.installer(g, I.modele('navHarfang', (C) => { const b = 0xf6f8fc, r = 0xc3cedb, T = C.T; C.boule(b, 0, 0, -0.05, 0.3, 0.27, 0.52, 16); C.boule(b, 0, 0.2, 0.52, 0.26, 0.24, 0.23, 16); C.boule(0xffffff, 0, 0.17, 0.66, 0.2, 0.18, 0.12, 12); [-1, 1].forEach((s) => { C.boule(0xffc22e, s * 0.1, 0.23, 0.735, 0.062, 0, 0, 9); C.boule(0x14141a, s * 0.1, 0.23, 0.782, 0.033, 0, 0, 7); for (let i = 0; i < 7; i++) C.boule(i % 2 ? r : b, s * (0.42 + i * 0.16), 0.06, 0.1 - i * 0.045, 0.16, 0.03, 0.4 - i * 0.022, 8); for (let i = 0; i < 6; i++) C.boule(r, s * (0.4 + i * 0.15), 0.085, 0.28 - i * 0.04, 0.05, 0.02, 0.07, 6); C.boule(0xe0a030, s * 0.12, -0.24, 0.1, 0.07, 0.05, 0.12, 7); }); C.cone(0x2a2a30, 0, 0.19, 0.78, 0.04, 0.11, 6, 1.9); for (let i = 0; i < 9; i++) C.boule(r, ((i % 3) - 1) * 0.13, 0.2 - Math.abs((i % 3) - 1) * 0.04, -0.3 + Math.floor(i / 3) * -0.07, 0.035, 0.02, 0.04, 6); [-0.12, 0, 0.12].forEach((x) => C.boule(x ? b : r, x, 0.02, -0.66, 0.08, 0.025, 0.24, 8)); }), 0, 0, 0, 0, 1, battre(I, 'harfang', 0.28, 0.5, 5)); m.castShadow = true; batir(I, g, (C) => selle(C, 0.28, -0.12, 0x2f6fa8)); return (t, v) => { m.rotation.x = -v * 0.08 + Math.sin(t * 1.5) * 0.03; };
    },
  },
  /* Banquise 3 : un cygne taillé dans la glace */
  cygne: {
    nom: 'Cygne de glace', place: [0, 0.12, -0.2], assis: true, vole: true, quai: [1.15, 0.24, 1.5], fumee: 0xcdf0ff,
    faire(I, g) {
      batir(I, g, (C) => { const G = I.glace(), b = 0xeaf8ff; C.boule(G, 0, 0.1, -0.08, 0.42, 0.28, 0.72, 20); C.boule(b, 0, 0.27, -0.12, 0.3, 0.13, 0.46, 14); C.tube(G, [[0, 0.16, 0.5], [0, 0.48, 0.82], [0, 0.9, 0.74], [0, 1.16, 0.62], [0, 1.24, 0.84]], 0.17, 0.085, 18, 10); C.boule(G, 0, 1.24, 0.88, 0.12, 0.11, 0.15, 12); C.cone(OR, 0, 1.22, 0.99, 0.05, 0.19, 7, 1.7); [-1, 1].forEach((s) => { C.boule(0x10202e, s * 0.085, 1.28, 0.93, 0.022, 0, 0, 6); for (let i = 0; i < 6; i++) C.cristal(i % 2 ? b : G, s * (0.34 + i * 0.05), 0.08 + i * 0.05, 0.3 - i * 0.17, 0.1, 0.62 - i * 0.03, -0.75 - i * 0.06, 0, -s * 0.34); }); [-0.16, 0, 0.16].forEach((x) => C.cristal(G, x, 0.16, -0.6, 0.09, 0.46, -0.9)); C.tore(OR, 0, 1.38, 0.86, 0.085, 0.02, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i / 5 * DEUX_PI; C.cone(OR, Math.cos(a) * 0.085, 1.38, 0.86 + Math.sin(a) * 0.085, 0.022, 0.09, 4); } selle(C, 0.37, -0.2, 0x7a4ac0); });
      const l = I.lueur(0x8fe0ff, 1.9, g, 0, 0.3, 0); return (t, v) => { l.material.opacity = 0.18 + v * 0.25 + Math.sin(t * 1.9) * 0.03; };
    },
  },
  /* Lave 2 : un wagonnet lancé sur des braises */
  wagonnet: {
    nom: 'Wagonnet', place: [0, 0.2, -0.02], vole: true, quai: [1.0, 0.2, 1.4], fumee: 0xff8a3a,
    faire(I, g) {
      batir(I, g, (C) => { const f = 0x6a6672, s = 0x3a3742; [[-0.36, 0], [0.36, 0]].forEach(([x]) => { C.boite(f, x, 0.12, 0, 0.05, 0.5, 1.16, 0, 0, -Math.sign(x) * 0.14); [-0.4, 0, 0.4].forEach((z) => C.boite(s, x * 1.1, 0.12, z, 0.04, 0.5, 0.07, 0, 0, -Math.sign(x) * 0.14)); }); [-0.58, 0.58].forEach((z) => { C.boite(f, 0, 0.12, z, 0.8, 0.5, 0.05, 0, Math.sign(z) * 0.14); C.boite(s, 0, 0.36, z * 1.07, 0.84, 0.07, 0.05); }); C.boite(s, 0, 0.08, 0, 0.7, 0.08, 1.1); C.tube(0xc07a3a, [[-0.42, 0.62, -0.64], [-0.43, 0.62, 0], [-0.42, 0.62, 0.64]], 0.04, 0.04, 6, 6); C.tube(0xc07a3a, [[0.42, 0.62, -0.64], [0.43, 0.62, 0], [0.42, 0.62, 0.64]], 0.04, 0.04, 6, 6); C.tube(0xc07a3a, [[-0.42, 0.62, 0.64], [0, 0.63, 0.67], [0.42, 0.62, 0.64]], 0.04, 0.04, 6, 6); [[-0.38, -0.36], [0.38, -0.36], [-0.38, 0.36], [0.38, 0.36]].forEach(([x, z]) => { C.rond(s, x - 0.04, 0.02, z, 0.19, 0.19, 0.08, 16, 0, 0, -Math.PI / 2); C.tore({ lum: 0xff7a20, k: 1.6 }, x + Math.sign(x) * 0.05, 0.02, z, 0.13, 0.025, 0, Math.PI / 2); }); C.rond(s, 0, 0.44, 0.62, 0.11, 0.14, 0.12, 12, Math.PI / 2); C.rond(FEN, 0, 0.44, 0.735, 0.11, 0.11, 0.02, 12, Math.PI / 2); for (let i = 0; i < 6; i++) C.cristal({ lum: 0xff7a28, k: 1.3 }, -0.2 + (i % 3) * 0.2, 0.15, -0.3 - (i > 2 ? 0.15 : 0), 0.08, 0.26 + (i % 2) * 0.1, 0.1 * i, i); });
      const l = [-0.4, 0.4].map((z) => I.lueur(0xff6a1e, 0.9, g, 0, -0.1, z)); return (t, v) => l.forEach((q, i) => { q.scale.setScalar(0.8 + v * 0.7 + Math.sin(t * 13 + i) * 0.06); q.material.opacity = 0.35 + v * 0.45; });
    },
  },
  /* Le million : un carrosse d'or ailé */
  carrosse: {
    nom: 'Carrosse d\'or', place: [0, 0.3, 0.42], assis: true, vole: true, quai: [1.2, 0.3, 1.6], fumee: 0xffe08a,
    faire(I, g) {
      const o = I.or3, r = I.rouge; batir(I, g, (C) => { C.boule(o, 0, 0.52, -0.38, 0.42, 0.44, 0.46, 20); C.boule(r, 0, 0.5, -0.38, 0.435, 0.3, 0.4, 20); [-1, 1].forEach((s) => { C.boite(FEN, s * 0.42, 0.42, -0.38, 0.03, 0.26, 0.26); C.boite(o, s * 0.43, 0.54, -0.38, 0.035, 0.03, 0.28); C.boite(o, s * 0.43, 0.42, -0.38, 0.035, 0.26, 0.03); }); C.boite(o, 0, 0.08, 0, 0.5, 0.07, 1.3); C.boite(r, 0, 0.42, 0.36, 0.56, 0.1, 0.34); C.boite(o, 0, 0.14, 0.36, 0.5, 0.3, 0.3); C.boite(r, 0, 0.5, 0.18, 0.56, 0.3, 0.07); C.boite(o, 0, 0.14, 0.66, 0.6, 0.26, 0.05, 0, -0.35); [[-0.4, -0.5, 0.3], [0.4, -0.5, 0.3], [-0.36, 0.5, 0.22], [0.36, 0.5, 0.22]].forEach(([x, z, R]) => { C.tore(o, x, 0.1, z, R, 0.035, 0, Math.PI / 2, 0, 0, 26); for (let i = 0; i < 4; i++) C.boite(o, x, 0.1 - R, z, 0.03, R * 2, 0.03, 0, i * Math.PI / 4); C.boule(r, x, 0.1, z, 0.06, 0, 0, 8); }); for (let i = 0; i < 7; i++) { const a = i / 7 * DEUX_PI; C.cone(o, Math.cos(a) * 0.16, 0.93, -0.38 + Math.sin(a) * 0.16, 0.045, 0.2, 5); } C.rond(o, 0, 0.9, -0.38, 0.18, 0.17, 0.08, 14); C.boule({ lum: 0xff5060, k: 1.5 }, 0, 1.06, -0.38, 0.07, 0, 0, 8); [-1, 1].forEach((s) => { C.rond(BOIS, s * 0.33, 0.4, 0.66, 0.02, 0.02, 0.4, 5); C.boite(FEN, s * 0.33, 0.8, 0.66, 0.09, 0.12, 0.09); C.cone(o, s * 0.33, 0.92, 0.66, 0.09, 0.09, 4, 0, 0.78); }); });
      const ai = I.installer(g, I.modele('navAiles', (C) => { [-1, 1].forEach((s) => { for (let i = 0; i < 8; i++) C.boule(i % 2 ? 0xffe9a8 : 0xfffaf0, s * (0.5 + i * 0.13), 0.5 + i * 0.05, -0.5 - i * 0.05, 0.13, 0.025, 0.4 - i * 0.022, 8); }); }), 0, 0, 0, 0, 1, battre(I, 'carrosse', 0.4, 0.4, 4)); ai.castShadow = true; const l = I.lueur(0xffd060, 2.2, g, 0, 0.3, 0); return (t, v) => { l.material.opacity = 0.2 + v * 0.35 + Math.sin(t * 2.2) * 0.03; };
    },
  },
});
