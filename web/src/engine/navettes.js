import { ANALYSE, ILES, VIVANTES, VOLCAN } from './scene.js';
import { fondre, lisser } from './rendu.js';
import { Ile } from './ile.js';

/* ───────── La navette : elle attend au bout du ponton et emmène le personnage d'une île à l'autre ─────────
   Chaque monde a la sienne. Le modèle regarde vers +z ; `place` : où l'on se tient, `assis` : à califourchon */
const QUAIS = { 0: 0.5, [ANALYSE]: 2.45, 3: 0.57, [VOLCAN]: 0.42 }, LONG = 2.3, NIVEAU = -0.5;
const MODELES_NAV = {
  /* Ciel : une mini-roquette qu'on chevauche */
  roquette: {
    nom: 'Mini-roquette', place: [0, -0.13, -0.12], assis: true, vole: true, quai: [1.0, 0.42, 1.3], fumee: 0xffe2c0,
    faire(I, g, P) {
      const T = I.T, at = I.at, blanc = at.lisse(0xf4e6c8, { roughness: 0.42 }), tourne = (q) => { const m = new T.LatheGeometry(q.map((v) => new T.Vector2(v[0], v[1])), 40); m.rotateX(Math.PI / 2); return m; };
      P(tourne([[0.11, -0.62], [0.17, -0.56], [0.225, -0.3], [0.245, 0.02], [0.225, 0.34], [0.19, 0.5]]), blanc); P(tourne([[0.192, 0.5], [0.15, 0.64], [0.085, 0.77], [0.001, 0.86]]), I.rouge); [[-0.44, 0.21], [0.48, 0.2]].forEach((q) => P(new T.TorusGeometry(q[1], 0.018, 8, 36), I.laiton, 0, 0, q[0])); P(tourne([[0.245, -0.08], [0.25, -0.02], [0.245, 0.04]]), I.rouge);
      const ai = new T.Shape(); ai.moveTo(0, 0.1); ai.lineTo(0.27, -0.14); ai.lineTo(0.25, -0.34); ai.lineTo(0, -0.22); ai.closePath(); const ag = new T.ExtrudeGeometry(ai, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); ag.translate(0.17, 0, -0.015); ag.rotateX(Math.PI / 2); [-0.5, Math.PI + 0.5, -Math.PI / 2].forEach((a) => { P(ag, I.rouge, 0, 0, -0.34).rotation.z = a; });
      const tu = P(tourne([[0.09, -0.6], [0.13, -0.66], [0.155, -0.76]]), I.fer); tu.material = I.cuivre; [-1, 1].forEach((c) => { const h = P(new T.CylinderGeometry(0.075, 0.075, 0.03, 24), I.laiton, c * 0.232, 0.03, 0.22); h.rotation.z = Math.PI / 2; const v = P(new T.CylinderGeometry(0.055, 0.055, 0.035, 24), I.feu, c * 0.235, 0.03, 0.22); v.rotation.z = Math.PI / 2; });
      P(new T.SphereGeometry(0.13, 20, 12), at.lisse(0x7a3b22, { roughness: 0.7 }), 0, 0.23, -0.12).scale.set(1.05, 0.34, 1.45); P(new T.CylinderGeometry(0.014, 0.014, 0.24, 8), I.fer, 0, 0.32, 0.2).rotation.x = 0.35; P(new T.CapsuleGeometry(0.02, 0.26, 4, 10), I.bois, 0, 0.43, 0.24).rotation.z = Math.PI / 2;
      const fl = [[0xff7a1e, 1.0, -0.98], [0xffd27a, 0.5, -0.86]].map((q) => I.lueur(q[0], q[1], g, 0, 0, q[2])); return (t, v) => { fl.forEach((s, i) => { s.scale.setScalar([1.0, 0.5][i] * (0.45 + v * 1.1) * (1 + Math.sin(t * (31 + i * 9)) * 0.1)); s.material.opacity = (0.3 + v * 0.7) * (0.85 + Math.sin(t * 23 + i) * 0.15); }); };
    },
  },
  /* Mer : une barque à voile */
  barque: {
    nom: 'Bateau', place: [0, 0.03, -0.5], vole: false, quai: [0.95, NIVEAU + 0.13, 1.75], fumee: 0xffffff,
    faire(I, g, P) {
      const T = I.T, at = I.at, plie = (geo, f) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); geo.computeVertexNormals(); return geo; }, fin = (z) => 1 - Math.pow(Math.max(0, z), 3) * 0.8 - Math.pow(Math.max(0, -z), 6) * 0.25, coque = (r, y) => (a, b, c) => [a * 0.46 * r * fin(c), b * y + Math.pow(Math.abs(c), 3) * 0.13, c * 1.04 * r];
      P(plie(new T.SphereGeometry(1, 40, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), coque(1, 0.36)), at.lisse(0xc2402c, { roughness: 0.55, side: T.DoubleSide }), 0, 0.22, 0); P(plie(new T.SphereGeometry(1, 40, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), coque(0.93, 0.26)), at.lisse(0x9a6532, { roughness: 0.8, side: T.DoubleSide }), 0, 0.225, 0);
      P(plie(new T.TorusGeometry(1, 0.045, 8, 60).rotateX(Math.PI / 2), (a, b, c) => [a * 0.45 * fin(c), b + Math.pow(Math.abs(c), 3) * 0.13, c * 1.02]), I.creme, 0, 0.225, 0); [-0.1, 0.5].forEach((z) => P(new T.BoxGeometry(0.78 - z * 0.2, 0.04, 0.16), I.bois, 0, 0.17, z)); P(new T.BoxGeometry(0.6, 0.03, 0.7), I.bois, 0, 0.03, -0.45);
      P(new T.CylinderGeometry(0.024, 0.034, 1.72, 10), I.bois, 0, 0.98, 0.22); P(new T.CylinderGeometry(0.016, 0.016, 0.98, 8), I.bois, 0, 0.5, 0.24).rotation.z = Math.PI / 2; P(new T.CylinderGeometry(0.014, 0.014, 0.66, 8), I.bois, 0, 1.68, 0.24).rotation.z = Math.PI / 2; P(new T.SphereGeometry(0.04, 12, 8), I.or3, 0, 1.87, 0.22);
      const tv = at.tex(256, 256, (x) => { x.fillStyle = '#f8efdb'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { x.fillStyle = '#c8442f'; x.fillRect(i * 64 + 32, 0, 32, 256); } x.fillStyle = '#e0b450'; x.beginPath(); x.arc(128, 128, 52, 0, 7); x.fill(); x.strokeStyle = '#8a5a1c'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#5a3a12'; x.font = '78px "Lilita One", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('M', 128, 134); }), vg = plie(new T.PlaneGeometry(1, 1, 16, 14), (a, b) => { const l = 0.94 - (b + 0.5) * 0.3; return [a * l, b * 1.16, Math.cos(a * Math.PI) * Math.cos(b * 2.6) * 0.2]; });
      const vo = P(vg, at.lisse(0xffffff, { map: tv, side: T.DoubleSide, roughness: 0.85 }), 0, 1.09, 0.26); vo.userData.vivant = true; const dr = P(plie(new T.PlaneGeometry(0.28, 0.15, 8, 1), (a, b) => [a + 0.14, b, Math.sin(a * 20) * 0.02]), at.lisse(0xe0b450, { side: T.DoubleSide }), 0, 1.79, 0.22); dr.userData.vivant = true; const la = I.lueur(0xffc45a, 0.5, g, 0, 0.5, 0.98); P(new T.SphereGeometry(0.045, 10, 8), I.feu, 0, 0.47, 0.96).castShadow = false; P(new T.CylinderGeometry(0.012, 0.012, 0.14, 6), I.fer, 0, 0.39, 0.96);
      return (t, v) => { vo.scale.z = 0.7 + v * 0.7 + Math.sin(t * 2.1) * 0.08; dr.rotation.y = 0.4 + Math.sin(t * 3.3) * 0.3; la.material.opacity = 0.4 + Math.sin(t * 5) * 0.05; };
    },
  },
  /* Oasis : un tapis volant. Il ondule dans le calcul des sommets */
  tapis: {
    nom: 'Tapis volant', place: [0, -0.24, -0.06], assis: true, vole: true, quai: [1.02, 0.22, 1.35], fumee: 0xffdc96,
    faire(I, g, P) {
      const T = I.T, at = I.at, onde = '{ float zW = transformed.z; transformed.y += sin(zW * 5.2 - uT * 3.6) * .035 * (.35 + abs(zW)) + abs(transformed.x) * abs(transformed.x) * .12; }', dessin = at.tex(384, 576, (x, w, h) => {
        x.fillStyle = '#a42a24'; x.fillRect(0, 0, w, h); [[14, '#f0bd4a'], [26, '#1f4f7a'], [58, '#f0bd4a'], [66, '#a42a24']].forEach((q) => { x.fillStyle = q[1]; x.fillRect(q[0], q[0], w - q[0] * 2, h - q[0] * 2); }); x.fillStyle = '#f6deb0'; for (let i = 0; i < 12; i++) [[42, i], [w - 42, i]].forEach((q) => { const Y = 62 + i * (h - 124) / 11; x.beginPath(); x.moveTo(q[0], Y - 11); x.lineTo(q[0] + 9, Y); x.lineTo(q[0], Y + 11); x.lineTo(q[0] - 9, Y); x.fill(); }); for (let i = 0; i < 7; i++) [42, h - 42].forEach((Y) => { const X = 76 + i * (w - 152) / 6; x.beginPath(); x.moveTo(X, Y - 9); x.lineTo(X + 11, Y); x.lineTo(X, Y + 9); x.lineTo(X - 11, Y); x.fill(); });
        x.translate(w / 2, h / 2); [[1, '#f0bd4a'], [0.86, '#1f4f7a'], [0.6, '#f6deb0'], [0.48, '#a42a24'], [0.22, '#f0bd4a']].forEach((q) => { x.fillStyle = q[1]; x.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, r = q[0] * (1 + Math.cos(a * 8) * 0.07); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 92 * r, Math.sin(a) * 158 * r); } x.fill(); }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((q) => { x.fillStyle = '#f0bd4a'; x.beginPath(); x.ellipse(q[0] * 92, q[1] * 184, 18, 24, 0, 0, 7); x.fill(); x.fillStyle = '#1f4f7a'; x.beginPath(); x.ellipse(q[0] * 92, q[1] * 184, 9, 13, 0, 0, 7); x.fill(); });
      }), ge = new T.BoxGeometry(1.0, 0.028, 1.5, 12, 1, 34), m = at.crochet(at.lisse(0xffffff, { map: dessin, roughness: 0.92 }), 'tapis', onde), fr = []; for (let i = 0; i < 15; i++) [-1, 1].forEach((c) => fr.push([new T.BoxGeometry(0.026, 0.02, 0.13, 1, 1, 3), 0xf6deb0, -0.45 + i * 0.0643, 0, c * 0.81]));
      P(ge, m).userData.vivant = true; P(I.souder(fr), at.crochet(at.lisse(0xffffff, { vertexColors: true, roughness: 0.9 }), 'tapisF', onde)).userData.vivant = true; const lu = I.lueur(0xffd070, 1.7, g, 0, -0.1, 0); return (t, v) => { lu.material.opacity = 0.16 + v * 0.3 + Math.sin(t * 2) * 0.03; };
    },
  },
  /* Banquise : un traîneau volant, sa hotte et ses grelots */
  traineau: {
    nom: 'Traîneau', place: [0, -0.06, 0.02], assis: true, vole: true, quai: [1.02, 0.3, 1.35], fumee: 0xeaf6ff,
    faire(I, g, P) {
      const T = I.T, at = I.at, V = (z, y) => new T.Vector2(z, y), rouge = at.lisse(0xc22f26, { roughness: 0.38 }), ver = at.lisse(0x8a1f1c, { roughness: 0.6 }), f = new T.Shape(); f.moveTo(-0.72, 0.02); f.lineTo(0.5, 0.02); f.bezierCurveTo(0.84, 0.04, 0.9, 0.34, 0.76, 0.5); f.bezierCurveTo(0.68, 0.56, 0.62, 0.48, 0.66, 0.42); f.bezierCurveTo(0.6, 0.22, 0.3, 0.2, 0.06, 0.2); f.bezierCurveTo(-0.3, 0.2, -0.46, 0.4, -0.62, 0.62); f.bezierCurveTo(-0.74, 0.7, -0.86, 0.6, -0.84, 0.46); f.closePath();
      const flanc = new T.ExtrudeGeometry(f, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 14 }); flanc.rotateY(-Math.PI / 2); [-0.27, 0.31].forEach((x) => P(flanc, rouge, x, -0.02, 0)); const bord = new T.TubeGeometry(new T.CatmullRomCurve3(f.getSpacedPoints(60).filter((q) => q.y > 0.17 || q.x > 0.55).slice(4, -3).map((q) => new T.Vector3(0, q.y, q.x))), 60, 0.018, 7); [-0.29, 0.29].forEach((x) => P(bord, I.or3, x, 0, 0));
      P(new T.BoxGeometry(0.56, 0.05, 1.24), ver, 0, 0.03, -0.1); P(new T.BoxGeometry(0.54, 0.42, 0.06), ver, 0, 0.3, -0.66).rotation.x = -0.24; P(new T.BoxGeometry(0.54, 0.09, 0.3), at.lisse(0xf5ead2, { roughness: 0.95 }), 0, 0.13, -0.16); const pr = P(new T.BoxGeometry(0.54, 0.3, 0.04), rouge, 0, 0.2, 0.66); pr.rotation.x = 0.35;
      const pat = new T.CatmullRomCurve3([[-0.84, -0.24], [0.2, -0.24], [0.66, -0.22], [0.92, -0.06], [0.94, 0.12], [0.8, 0.14]].map((q) => new T.Vector3(0, q[1], q[0]))); [-0.27, 0.27].forEach((x) => { P(new T.TubeGeometry(pat, 30, 0.026, 7), I.or3, x, 0, 0); [-0.5, 0.02, 0.46].forEach((z) => P(new T.CylinderGeometry(0.018, 0.018, 0.24, 7), I.laiton, x, -0.11, z)); });
      /* la hotte et ses paquets, derrière */
      P(I.boule(0.25, 3, 2), at.lisse(0x9a6a3a, { roughness: 0.95 }), 0, 0.34, -0.5).scale.set(1, 1.15, 0.8); [[-0.1, 0.62, -0.5, 0x2f86b8], [0.11, 0.6, -0.46, 0x6aa84a]].forEach((q) => { const b = P(new T.BoxGeometry(0.15, 0.15, 0.15), at.lisse(q[3], { roughness: 0.5 }), q[0], q[1], q[2]); b.rotation.set(0.3, 0.5, 0.2); const r = P(new T.BoxGeometry(0.155, 0.155, 0.035), I.or3, q[0], q[1], q[2]); r.rotation.copy(b.rotation); });
      const gr = [-0.2, -0.1, 0, 0.1, 0.2].map((x) => P(new T.SphereGeometry(0.032, 10, 8), I.or3, x, 0.36, 0.72)); gr.forEach((m) => { m.userData.vivant = true; }); const la = I.lueur(0xffd890, 0.9, g, 0, 0.5, 0.82); P(new T.SphereGeometry(0.05, 12, 8), I.feu, 0, 0.5, 0.78).castShadow = false; return (t, v) => { gr.forEach((m, i) => { m.position.y = 0.36 + Math.abs(Math.sin(t * (4 + v * 8) + i)) * 0.02 * (0.3 + v); }); la.material.opacity = 0.42 + v * 0.2 + Math.sin(t * 4) * 0.04; };
    },
  },
  /* Lave : un ptérodactyle sellé. Ses ailes battent dans le calcul des sommets */
  ptero: {
    nom: 'Ptérodactyle', place: [0, -0.07, -0.08], assis: true, vole: true, quai: [1.3, 0.55, 1.4], fumee: 0xffa060,
    faire(I, g, P) { const T = I.T, [geo, mat] = I.formePtero(), m = P(geo, mat); m.scale.setScalar(1.45); m.userData.vivant = true; P(new T.CapsuleGeometry(0.155, 0.16, 4, 16).rotateX(Math.PI / 2), I.rouge, 0, 0.03, -0.06).scale.set(1.05, 0.95, 1); [-0.19, 0.08].forEach((z) => P(new T.TorusGeometry(0.16, 0.014, 7, 26), I.or3, 0, 0.03, z)); P(new T.TorusGeometry(0.11, 0.012, 7, 22), I.cuivre, 0, 0.1, 0.5); return (t, v) => { m.rotation.x = -v * 0.08 + Math.sin(t * 1.6) * 0.03; }; },
  },
};

Object.assign(Ile.prototype, {
  angleQuai(k) { return k === VOLCAN ? Math.PI / 2 : QUAIS[k]; },
  /* Dans le repère du ponton : sur les planches ? */
  surQuai(k, x, z) { const Q = this.quais[k]; if (!Q) return false; const dx = x - Q.x, dz = z - Q.z, c = Math.cos(Q.r), s = Math.sin(Q.r), u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < 0.28 && v > -0.55 && v < LONG - 0.15; },
  ponton(k) {
    const T = this.T, a = this.angleQuai(k), R = this.sols[k].bo(a) - 0.3, g = new T.Group(), P = (geo, m, x, y, z, pa) => this.at.pose(geo, m, x, y, z, pa || g); g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.rotation.y = Math.PI / 2 - a; this.G[k].add(g); const n = 13; for (let i = 0; i < n; i++) { const m = P(new T.BoxGeometry(0.82 + (i % 3) * 0.03, 0.05, LONG / n - 0.025), this.bois, (i % 2 - 0.5) * 0.02, 0.13 + (i % 4 === 1 ? 0.006 : 0), (i + 0.5) * LONG / n); m.rotation.y = (i % 3 - 1) * 0.02; } [-0.3, 0.3].forEach((x) => P(new T.BoxGeometry(0.07, 0.07, LONG), this.ecorce, x, 0.075, LONG / 2));
    [0.5, 1.35, LONG - 0.08].forEach((z, i) => [-1, 1].forEach((c) => { P(new T.CylinderGeometry(0.055, 0.065, i ? 1.5 : 0.9, 9), this.ecorce, c * 0.42, i ? -0.45 : -0.15, z); if (i) P(new T.CylinderGeometry(0.06, 0.056, 0.05, 9), this.laiton, c * 0.42, 0.32, z); })); [-1, 1].forEach((c) => { const m = P(new T.CylinderGeometry(0.014, 0.014, LONG - 1.43, 5), this.linge, c * 0.42, 0.24, (1.35 + LONG - 0.08) / 2); m.rotation.x = Math.PI / 2; });
    const l = new T.Group(); l.position.set(-0.42, 0.3, LONG - 0.08); g.add(l); P(new T.CylinderGeometry(0.02, 0.026, 0.6, 7), this.fer, 0, 0.3, 0, l); P(new T.BoxGeometry(0.11, 0.14, 0.11), this.feu, 0, 0.64, 0, l).castShadow = false; P(new T.ConeGeometry(0.11, 0.1, 4), this.fer, 0, 0.76, 0, l).rotation.y = Math.PI / 4; this.lueur(0xffc45a, 0.8, l, 0, 0.64, 0); this.quais[k] = { g: g, x: Math.cos(a) * R, z: Math.sin(a) * R, r: Math.PI / 2 - a, a: a };
    this.cibler(k, 'navette', { dans: g, r: 0.62, h: 1.3, x: 1.0, y: 0.5, z: 1.5, etiq: 1.35 }); return g;
  },
  pontons() { const T = this.T; this.quais = {}; VIVANTES.forEach((k) => { const g = this.ponton(k); g.traverse((o) => { if (o.isSprite) o.userData.vivant = true; }); fondre(this.T, g); }); this.nav = new T.Group(); this.nav.userData.vivant = true; this.navs = {}; this.traine = Array.from({ length: 16 }, () => { const s = this.lueur(0xffffff, 0.4, this.sc, 0, 0, 0); s.material.blending = T.NormalBlending; s.visible = false; return { s: s, a: 9 }; }); this.traineN = 0; this.traineT = 0; this.armer(this.monde2.navette); },
  /* Change de navette avec le monde */
  armer(id) { const T = this.T, o = MODELES_NAV[id]; this.nav.clear(); if (!this.navs[id]) { const g = new T.Group(), P = (geo, m, x, y, z) => this.at.pose(geo, m, x || 0, y || 0, z || 0, g); this.navs[id] = { g: g, o: o, f: o.faire(this, g, P) }; fondre(this.T, g); } this.engin = this.navs[id]; this.nav.add(this.engin.g); this.garer(); },
  garer() { const k = this.actif, Q = this.quais[k], q = this.engin.o.quai; Q.g.add(this.nav); this.nav.position.set(...q); this.nav.rotation.set(0, this.engin.o.vole ? -0.5 : 0.06, 0); this.nav.scale.setScalar(Math.min(1.3, this.tailles[k])); },
  /* La navette au repos flotte ; en route, elle laisse une traînée */
  flotter(t, dt) {
    if (!this.nav) return; const e = this.engin, v = this.navige ? this.navige.v : 0; e.f(t, v); if (!this.navige) { const q = e.o.quai; /* elle s'efface pendant un film : la caméra passe tout près */ this.nav.visible = this.berce > 0.03; this.nav.scale.setScalar(Math.min(1.3, this.tailles[this.actif]) * Math.max(0.01, this.berce)); this.nav.position.y = q[1] + Math.sin(t * 1.5) * (e.o.vole ? 0.05 : 0.028); this.nav.rotation.x = Math.sin(t * 1.1) * 0.03; this.nav.rotation.z = Math.sin(t * 1.3 + 1) * (e.o.vole ? 0.03 : 0.05); }
    this.traine.forEach((q) => { if (q.a > 1) { if (q.s.visible) q.s.visible = false; return; } q.a += dt / (e.o.vole ? 1.1 : 1.7); q.s.scale.setScalar(q.t * (0.35 + q.a * 1.5)); q.s.material.opacity = (1 - q.a) * (e.o.vole ? 0.5 : 0.42); });
  },
  /* ── Le voyage : il saute dedans, elle file, il descend sur l'autre ponton ── */
  embarquer(de, k, dur) {
    const P = this.pio.groupe, n = this.navige = { t: 0, dur: dur, de: de, vers: k, v: 0, p0: P.position.clone(), q0: P.quaternion.clone(), deb: 0 }; this.haut = null; this.route = []; this.fin = null; this.allure = 0; this.G[k].attach(this.nav); n.s0 = this.nav.scale.x; if (this.copain) this.copain.g.visible = false;
    /* une route qui ne traverse aucune île */
    const T = this.T, q = this.engin.o.quai, pt = (i, z) => { const Q = this.quais[i]; Q.g.updateWorldMatrix(true, false); return Q.g.localToWorld(new T.Vector3(q[0], q[1], q[2] + z)); }; const A = pt(de, 0), B = pt(k, 0), a = pt(de, 3.2), b = pt(k, 3.2), L = new T.Vector3().subVectors(B, A), N = new T.Vector3(-L.z, 0, L.x).normalize(), haut = this.engin.o.vole ? 4.5 : 0, essai = (d) => { const c = [A, a.clone().addScaledVector(N, d), b.clone().addScaledVector(N, d), B]; c[1].y += haut; c[2].y += haut; return c; }, clair = (c) => { const C = new T.CubicBezierCurve3(...c), v = new T.Vector3(); for (let i = 2; i < 19; i++) { C.getPoint(i / 20, v); if (VIVANTES.some((j) => { const s = this.sites[j].position; return Math.hypot(v.x - s.x, v.z - s.z) < ILES[j].rayon + 0.8; })) return false; } return true; };
    n.courbe = 0; if (!haut) for (const d of [0, 3, -3, 6, -6, 9, -9, 13, -13, 18, -18, 25]) { if (clair(essai(d))) { n.courbe = d; break; } n.courbe = d; } n.essai = () => { const A = pt(de, 0), B = pt(k, 0), a = pt(de, 3.2), b = pt(k, 3.2), L = new T.Vector3().subVectors(B, A), N = new T.Vector3(-L.z, 0, L.x).normalize(), c = [A, a.addScaledVector(N, n.courbe), b.addScaledVector(N, n.courbe), B]; c[1].y += haut; c[2].y += haut; return new T.CubicBezierCurve3(...c); };
  },
  naviguer(t, dt) {
    const T = this.T, n = this.navige, g = this.pio.groupe, G = this.G[this.actif], N = this.nav, o = this.engin.o, v = this.v3, w = n.w || (n.w = new T.Vector3()), eu = n.e || (n.e = new T.Euler(0, 0, 0, 'YXZ')), M0 = 0.17, M1 = 0.86; n.t = this.fixe ? 1 : Math.min(1, n.t + dt / n.dur); const u = n.t, r = lisser(M0, M1, u), C = n.essai(); C.getPoint(r, v); C.getTangent(Math.max(0.001, Math.min(0.999, r)), w); G.updateWorldMatrix(true, false); const f = lisser(0, 0.12, r) * lisser(1, 0.88, r); n.v = f;
    const inv = this.m4.copy(G.matrixWorld).invert(); N.position.copy(v).applyMatrix4(inv); w.transformDirection(inv); const cap = Math.atan2(w.x, w.z), pi = -Math.atan2(w.y, Math.hypot(w.x, w.z)) * 0.75; eu.set(pi * f + Math.sin(t * 1.7) * 0.03, cap, Math.sin(t * 2.3) * 0.05, 'YXZ'); N.quaternion.setFromEuler(eu); const s = (this.tailles[n.de] + (this.tailles[n.vers] - this.tailles[n.de]) * r) * (1 + this.carte * 0.95); N.scale.setScalar(Math.max(0.001, s));
    const pl = w.set(...o.place).applyQuaternion(N.quaternion).multiplyScalar(s).add(N.position), m = lisser(0, M0, u), d = lisser(M1, 1, u); if (d > 0) { const Q = this.quais[n.vers], x = Q.x + Math.sin(Q.r) * 1.5, z = Q.z + Math.cos(Q.r) * 1.5; g.position.set(pl.x + (x - pl.x) * d, pl.y + (0.16 - pl.y) * d + Math.sin(d * Math.PI) * 0.7, pl.z + (z - pl.z) * d); eu.set(0, Q.r + Math.PI, 0, 'YXZ'); g.quaternion.copy(N.quaternion).slerp(this.q.setFromEuler(eu), d); } else if (m < 1) { g.position.lerpVectors(n.p0, pl, m); g.position.y += Math.sin(m * Math.PI) * 1.3; g.quaternion.copy(n.q0).slerp(N.quaternion, m); } else { g.position.copy(pl); g.quaternion.copy(N.quaternion); }
    n.assis = o.assis ? m * (1 - d) : 0; this.traineT -= dt; if (f > 0.3 && this.traineT < 0) { this.traineT = o.vole ? 0.045 : 0.08; const q = this.traine[this.traineN++ % this.traine.length]; q.a = 0; q.t = s * (o.vole ? 0.75 : 1.15); q.s.material.color.setHex(o.fumee); q.s.visible = true; q.s.position.copy(v); if (o.vole) q.s.position.addScaledVector(C.getTangent(Math.min(0.999, r), this.v1), -1.0 * s); else q.s.position.y += 0.02; }
    if (u >= 1) { const k = n.vers; this.navige = null; this.garer(); this.cap = this.quais[k].r + Math.PI; const q = this.seuil(k); this.haut = null; this.partir(q[0], q[1], null); if (this.copain) { this.copain.g.visible = true; this.copain.neuf = true; } } return 0;
  },
});

export { LONG, NIVEAU, MODELES_NAV };
