import { ILES, VIVANTES } from './scene.js';
import { DEUX_PI, HASARD, bruitL, fondre, lisser } from './rendu.js';
import { Ile } from './ile.js';
import { MONDES } from './mondes-liste.js';
import { NIVEAU } from './navettes.js';
import { TERRES } from './terres.js';

/* ───────── Ce qui entoure les îles. Le ciel est peint dans ciel.js, les pays de sable, de neige et de roche dans terres.js ; ici, le passage d'un monde à l'autre, les plages,
   et la mer : l'eau, et ce qui y vit ───────── */
/* Le trait de côte : là où le sable passe sous l'eau. Le calcul de l'eau refait exactement le même */
const COTE = 1.05, cote = (R, a, s) => R + COTE + 0.28 * Math.sin(2 * a + s) + 0.14 * Math.sin(5 * a + s * 2);
/* La lumière de chaque monde */
const JOURS = {
  ciel: { hemi: [0xffecd0, 0x8a5a34, 0.16], soleil: [0xffe2b4, 1.3], contre: [0xff9448, 0.8], ton: 0 },
  mer: { hemi: [0xcfe9ff, 0x9a8a62, 0.34], soleil: [0xfff0d2, 1.5], contre: [0xa6d8ff, 0.34], ton: 1 },
  oasis: { hemi: [0xe6f0ff, 0xd8a264, 0.34], soleil: [0xffefd6, 1.5], contre: [0xffd0a0, 0.36], ton: 0.55 },
  banquise: { hemi: [0xdcecff, 0x9dbcd6, 0.3], soleil: [0xfff0dc, 1.28], contre: [0x9fcfff, 0.5], ton: 1 },
  lave: { hemi: [0xffbe98, 0x6a2c1a, 0.24], soleil: [0xffcba0, 1.15], contre: [0xff5a22, 1.2], ton: 0 },
};

Object.assign(Ile.prototype, {
  /* Dernière étape de la construction : le monde choisi se met en place */
  paysage() { this.changerMonde(this.monde2.id, this.niveauM, true); },
  /* Change de monde, même en cours de route : les îles ne bougent pas, tout le reste si */
  changerMonde(id, niveau, debut) {
    const m = MONDES[id] || MONDES.ciel, nv = niveau || 0, M = this.mer; if (!debut && m === this.monde2) { if (nv !== this.niveauM) { this.niveauM = nv; this.semerTerre(); this.montrerNiveaux(); if (this.fixe) this.lancer(); } return; }
    this.monde2 = m; this.niveauM = nv; const J = this.jour = JOURS[m.id], mer = m.id === 'mer', C = this.ciel.U;
    if (m.plat && !this.plages) this.batirPlages(); if (this.plages) this.plages.forEach((p) => { p.visible = m.plat; if (m.plat) p.material = this.sables[m.id] || (this.sables[m.id] = TERRES[m.id].plage(this)); }); if (mer && !M) this.batirMer(); else if (M) [M.g, M.pres, M.eau, ...M.coquilles].forEach((o) => { o.visible = mer; });
    this.terre = TERRES[m.id] ? this.terres[m.id] || this.batirTerre(m.id) : null; Object.values(this.terres).forEach((t) => { t.g.visible = t === this.terre; }); this.flocons(m.id); /* posée, la roche d'une île ne se voit pas */ this.dessous.concat(this.nuages, this.ilots).forEach((o) => { o.visible = !m.plat; });
    this.hemi.color.setHex(J.hemi[0]); this.hemi.groundColor.setHex(J.hemi[1]); this.soleil.color.setHex(J.soleil[0]); this.contre.color.setHex(J.contre[0]); ['mer', 'oasis', 'banquise', 'lave'].forEach((n) => { C[n].value = m.id === n ? 1 : 0; });
    if (!debut) { this.navige = null; this.themes.forEach((f) => f(m)); this.disposer(); this.cadrer(); this.semer(0); this.armer(m.navette); if (this.haut === null && !this.faceV) this.poster(); this.post.mo0 = null; if (this.fixe) this.lancer(); } else this.semerTerre();
  },
  /* Une plage autour de chaque île posée : du sable qui descend jusqu'à l'eau, ou jusqu'aux dunes */
  batirPlages() {
    const T = this.T; this.sables = { mer: this.at.lisse(0xffffff, this.sable()) }; this.plages = VIVANTES.map((k) => {
      const R = ILES[k].rayon, Na = 180, pr = [[0, 0.03], [0.22, -0.06], [0.5, -0.2], [0.78, -0.36], [1, NIVEAU], [1.35, -0.72], [2.1, -1.15], [3.2, -2.1]], p = [], u = [], d = []; for (let i = 0; i <= Na; i++) { const a = (i % Na) / Na * DEUX_PI, r0 = this.sols[k].bo(a) - 0.16, r1 = cote(R, a, k); pr.forEach((q, j) => { const r = r0 + (r1 - r0) * q[0], y = q[1] + (bruitL(Math.cos(a) * r * 9 + 90, Math.sin(a) * r * 9 + 90) - 0.5) * 0.09 * (q[0] && q[0] !== 1 ? 1 : 0); p.push(Math.cos(a) * r, y, Math.sin(a) * r); u.push(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); if (j < pr.length - 1 && i < Na) { const n = i * pr.length + j; d.push(n, n + pr.length, n + 1, n + 1, n + pr.length, n + pr.length + 1); } }); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(d); g.computeVertexNormals(); const m = this.at.pose(g, this.sables.mer, 0, 0, 0, this.G[k]); m.userData.vivant = true; return m;
    });
  },
  /* Chez toi, au bord de la mer : une cabane de pêcheur, sa bouée, ses rames et son filet */
  maisonMer(g) {
    const T = this.T, at = this.at, P = (geo, m, x, y, z) => at.pose(geo, m, x, y, z, g), pl = at.lisse(0xffffff, at.trio(128, 128, (x) => { x.fillStyle = '#e9f1f2'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 8; i++) { x.fillStyle = ['#f6fafa', '#dfeaec', '#eef5f5'][i % 3]; x.fillRect(0, i * 16, 128, 14.5); x.fillStyle = 'rgba(70,104,118,.6)'; x.fillRect(0, i * 16 + 14.5, 128, 1.5); } at.grain(x, 128, 128, 160, ['rgba(120,150,160,.2)', 'rgba(255,255,255,.4)'], 8, 40, 1.4); }, { fois: 2, force: 3, bruit: 0.2, grainC: 0.06, rug: [0.6, 0.95] })), bl = at.lisse(0x6fb4d8, { map: this.tuiles[0].map, normalMap: this.tuiles[0].normalMap, roughnessMap: this.tuiles[0].roughnessMap, side: T.DoubleSide }), mar = at.lisse(0x1f5f86, { roughness: 0.55 });
    P(new T.BoxGeometry(1.7, 0.07, 1.5), this.bois, 0, 0.12, 0.12); [[-0.78, -0.55], [0.78, -0.55], [-0.78, 0.8], [0.78, 0.8]].forEach((q) => P(new T.CylinderGeometry(0.05, 0.055, 0.3, 8), this.ecorce, q[0], 0.04, q[1])); P(new T.BoxGeometry(1.14, 0.74, 0.84), pl, 0, 0.52, -0.1); const to = this.toit(1.44, 1.12, 0.56, bl, pl); to.position.set(0, 0.88, -0.1); g.add(to); P(new T.BoxGeometry(0.5, 0.05, 0.26), this.bois, 0.16, 0.05, 1.0);
    P(new T.BoxGeometry(0.3, 0.52, 0.03), mar, 0.18, 0.42, 0.33); P(new T.SphereGeometry(0.02, 10, 8), this.or3, 0.28, 0.42, 0.36); P(new T.BoxGeometry(0.32, 0.28, 0.03), this.creme, -0.28, 0.58, 0.33); P(new T.BoxGeometry(0.25, 0.21, 0.03), this.feu, -0.28, 0.58, 0.342).castShadow = false; P(new T.BoxGeometry(0.02, 0.21, 0.012), this.creme, -0.28, 0.58, 0.362); P(new T.BoxGeometry(0.25, 0.02, 0.012), this.creme, -0.28, 0.58, 0.362); [-0.48, -0.08].forEach((x) => P(new T.BoxGeometry(0.07, 0.3, 0.02), mar, x, 0.58, 0.345));
    /* la bouée au pignon */
    { const y = 1.1, z = 0.4; for (let i = 0; i < 8; i++) P(new T.TorusGeometry(0.13, 0.042, 9, 8, Math.PI / 4), i % 2 ? this.creme : this.rouge, 0, y, z).rotation.z = i * Math.PI / 4; }
    [-0.68, -0.76].forEach((x, i) => { const r = P(new T.CylinderGeometry(0.017, 0.017, 1.15, 7), this.bois, x, 0.68, 0.1 + i * 0.14); r.rotation.z = 0.12; const p = P(new T.BoxGeometry(0.02, 0.3, 0.11), i ? this.rouge : mar, x - 0.07, 1.25, 0.1 + i * 0.14); p.rotation.z = 0.12; }); P(new T.CylinderGeometry(0.15, 0.13, 0.28, 14), this.bois, 0.68, 0.3, 0.52); P(new T.TorusGeometry(0.145, 0.012, 6, 20), this.fer, 0.68, 0.38, 0.52).rotation.x = Math.PI / 2; [[0.64, 0.45, 0.5], [0.72, 0.46, 0.55]].forEach((q) => { const f = P(new T.SphereGeometry(0.05, 12, 8), at.lisse(0x9fc4d4, { metalness: 0.5, roughness: 0.3 }), q[0], q[1], q[2]); f.scale.set(0.6, 1.9, 0.9); f.rotation.z = (q[0] - 0.68) * -6; });
  },
  rideauMer() { return this.tVagues || (this.tVagues = this.at.tex(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0f5f86'); g.addColorStop(1, '#1f93a8'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const X = i * 32 + (j % 2) * 16, Y = j * 32 + 24; x.strokeStyle = j % 3 ? 'rgba(232,248,250,.75)' : '#f2c14e'; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, 15, Math.PI, 0); x.stroke(); x.beginPath(); x.arc(X, Y, 8, Math.PI, 0); x.stroke(); } }, 3, 2)); },
  batirMer() {
    const T = this.T, at = this.at, v = (x) => ({ value: x }), M = this.mer = { g: new T.Group(), pres: new T.Group(), coquilles: [] }; M.g.userData.vivant = M.pres.userData.vivant = true; this.sc.add(M.g, M.pres);
    /* l'eau */
    M.I = [0, 1, 2, 3].map(() => new T.Vector4(0, 0, -50, 0)); const ge = new T.PlaneGeometry(1100, 1100), grain = this.ciel.bruit.clone(); grain.generateMipmaps = true; grain.minFilter = T.LinearMipmapLinearFilter; grain.anisotropy = 4; grain.needsUpdate = true; ge.rotateX(-Math.PI / 2);
    const eau = M.eau = new T.Mesh(ge, new T.ShaderMaterial({ uniforms: { tN: v(grain), tS: v(null), uT: at.U.uT, uO: at.U.uO, uF: at.U.uF, uD: v(new T.Vector2()), uI: v(M.I), uS: v([0, 1, 2, 3]), res: v(new T.Vector2(1, 1)) }, transparent: true, toneMapped: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D tN, tS; uniform float uT, uO, uF, uS[4]; uniform vec2 uD, res; uniform vec4 uI[4]; varying vec3 vW;
      float n(vec2 p){ return texture2D(tN, p).b; }
      float houle(vec2 p){ return n(p * .031 + vec2(uT * .0085, uT * .005)) * .56 + n(p * .077 + vec2(-uT * .012, uT * .009)) * .30 + n(p * .21 + vec2(uT * .021, -uT * .017)) * .14; }
      float large(vec2 p){ return n(p * .077 + vec2(-uT * .012, uT * .009)) * .36 + n(p * .21 + vec2(uT * .021, -uT * .017)) * .16; }
      void main(){
        vec2 P = vW.xz + uD; vec3 V = cameraPosition - vW; float loin = length(V); V /= loin; float d = 99., om = 0.;
        for (int i = 0; i < 4; i++) { vec2 q = vW.xz - uI[i].xy; float l = length(q) - uI[i].z; if (l > 11.) { d = min(d, l); continue; } float a = atan(q.y, q.x) + uI[i].w, R = uI[i].z + .28 * sin(2. * a + uS[i]) + .14 * sin(5. * a + uS[i] * 2.); d = min(d, length(q) - R); om = max(om, smoothstep(.7, -1.2, length(q - vec2(1.5, -.75)) - R + .5)); }
        float e = .16 + loin * .004, h = houle(P), h2 = large(P), hx = large(P + vec2(e, 0.)) - h2, hz = large(P + vec2(0., e)) - h2, fo = 1. / (1. + loin * .028), b = n(P * .16 + uT * .01), b2 = n(P * .43 - uT * .022); vec3 N = normalize(vec3(-hx / e * 1.3 * fo, 1., -hz / e * 1.3 * fo));
        float p = d + (b - .5) * 1.1; vec3 c = mix(vec3(.16, .60, .54), vec3(.035, .36, .43), smoothstep(-.1, 2.3, p)); c = mix(c, vec3(.010, .135, .235), smoothstep(1.4, 8.5, p)); c *= .80 + h * .48; c *= 1. - .22 * smoothstep(.50, .68, n(P * .0052 + uT * .0012));
        /* la lumière danse au fond, là où c'est peu profond */
        float ca = d > 2.6 ? 0. : pow(1. - abs(n(P * .11 + uT * .016) - n(P * .13 - uT * .014)) * 2.6, 9.); c += vec3(.30, .42, .30) * max(0., ca) * smoothstep(2.6, .2, d) * (1. - uO);
        c *= 1. - .40 * om * smoothstep(-.1, .2, d);
        vec3 r = reflect(-V, N); float fr = .025 + .975 * pow(1. - max(0., dot(N, V)), 5.); vec3 ciel = mix(vec3(.60, .80, .92), vec3(.16, .40, .74), smoothstep(0., .85, r.y)); ciel = mix(ciel, vec3(.12, .115, .12), uO); c = mix(c, ciel, fr * .9);
        /* éclats de soleil */
        float s = loin > 60. ? 0. : smoothstep(.70, .84, n(P * vec2(.52, 1.1) + uT * .05)) * smoothstep(.62, .78, n(P * vec2(.37, .83) - uT * .043)) * smoothstep(.52, .66, h); c += vec3(1.5, 1.35, 1.0) * s * fo * (1. - uO) * .55;
        /* écume : une frange qui va et vient, une vague qui arrive, quelques moutons au large */
        float w = .10 + .10 * sin(uT * .85 + b * 9.), f = smoothstep(.20, .02, abs(d - w) - (b2 - .42) * .34), u = fract(uT * .085 + b * .35), g = smoothstep(.11, .0, abs(d - 2.1 * (1. - u) - .25) - (b2 - .5) * .22) * smoothstep(0., .25, u) * smoothstep(1., .7, u); f = max(f * .92, g * .5); f = max(f, smoothstep(.69, .76, h) * smoothstep(.56, .70, b2) * (.22 + uO * .6) * smoothstep(3., 7., d) * smoothstep(95., 30., loin)); c = mix(c, mix(vec3(.93, .96, .94), vec3(.44, .43, .42), uO), clamp(f, 0., 1.));
        c = mix(c, c * vec3(.34, .31, .30) + vec3(.008), uO * .8) * (1. + uF * .7); c = mix(c, mix(vec3(.50, .74, .86), vec3(.14, .125, .12), uO), smoothstep(34., 210., loin) * .72);
        vec4 nu = texture2D(tS, gl_FragCoord.xy / res); c = mix(c, nu.rgb, nu.a); gl_FragColor = vec4(c, mix(1., mix(.30, 1., smoothstep(-.25, 1.5, d)), step(f, .6) * (1. - nu.a))); }` }));
    eau.position.y = NIVEAU; eau.renderOrder = -5; eau.frustumCulled = false; this.sc.add(eau);
    VIVANTES.forEach((k) => {
      const R = ILES[k].rayon, G = new T.Group(); G.userData.vivant = true; this.G[k].add(G); M.coquilles.push(G);
      /* coquillages, galets et étoiles de mer */
      const et = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 0.045 : 0.12; et[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const eg = new T.ExtrudeGeometry(et, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); eg.rotateX(-Math.PI / 2); const or = at.lisse(0xe87a4a, { roughness: 0.7 }); for (let i = 0; i < 16; i++) { const a = HASARD(i + k * 31) * DEUX_PI, r0 = this.sols[k].bo(a), r1 = cote(R, a, k), q = 0.35 + HASARD(i * 3 + k) * 0.4, r = r0 + (r1 - r0) * q; if (Math.cos(a - this.angleQuai(k)) > 0.97) continue; const y = -0.13 - (q - 0.35) * 0.55, m = i % 4 ? at.pose(this.boule(0.05 + HASARD(i + 7) * 0.09, i, 1), i % 4 === 1 ? this.creme : this.galet, Math.cos(a) * r, y, Math.sin(a) * r, G) : at.pose(eg, or, Math.cos(a) * r, y + 0.01, Math.sin(a) * r, G); m.rotation.y = i; } fondre(T, G);
    });
    /* au large : rochers coiffés d'un palmier, et trois voiles */
    const ro = at.mat(0xa08c78, { map: this.galet.map, normalMap: this.galet.normalMap, roughness: 1 }); M.rocs = [[-10.5, 3.2, 1], [11.5, -5.5, 1.3], [-9.5, -9, 0.9], [13, 5.5, 0.7]].map((q, i) => { const g = new T.Group(); g.position.set(q[0], NIVEAU, q[1]); g.scale.setScalar(q[2]); [[0, 0, 0.8], [0.8, 0.25, 0.5], [-0.65, 0.4, 0.42], [0.3, -0.6, 0.46]].forEach((c, n) => { at.pose(this.boule(c[2], n + i * 4, 2), ro, c[0], -0.1, c[1], g).scale.y = 0.72; }); if (i % 2 === 0) this.palmier(g, 0.05, 0.42, 0, 0.9, i); fondre(T, g); M.pres.add(g); return g; });
    const vo = at.lisse(0xfff6e2, { side: T.DoubleSide, roughness: 0.9 }); M.voiles = [[-30, -52, 0.35], [26, -66, -0.28], [58, -30, 0.22]].map((q, i) => { const g = new T.Group(), s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.9, 0.5, 0, 3); s.closePath(); at.pose(new T.ShapeGeometry(s, 8), vo, 0.06, 0.5, 0, g); const f = at.pose(new T.ShapeGeometry(s, 8), i ? this.creme : this.rouge, -0.06, 0.5, 0, g); f.scale.set(-0.72, 0.86, 1); const c = at.pose(new T.SphereGeometry(1, 16, 8, 0, DEUX_PI, Math.PI / 2, Math.PI / 2), this.rouge, 0, 0.45, 0, g); c.scale.set(1.35, 0.5, 0.36); g.scale.setScalar(1.25); g.userData = { x: q[0], z: q[1], v: q[2] }; M.g.add(g); return g; });
    /* mouettes et dauphins */
    const aile = (c) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([[0.03, 0.02, 0.1], [0.34, 0.05, 0.07], [0.03, 0.02, -0.08], [0.34, 0.05, 0.07], [0.3, 0.05, -0.06], [0.03, 0.02, -0.08], [0.34, 0.05, 0.07], [0.72, 0.02, -0.09], [0.3, 0.05, -0.06]].flatMap((p) => [p[0] * c, p[1], p[2]]), 3)); g.computeVertexNormals(); return g; }, S = (r) => new T.SphereGeometry(r, 10, 8);
    M.mouettes = new T.InstancedMesh(this.souder([[S(0.07), 0xffffff, 0, 0, 0, 0, 0, 0, 0.9, 0.85, 2.5], [S(0.055), 0xffffff, 0, 0.045, 0.17], [new T.ConeGeometry(0.018, 0.09, 6), 0xf0a030, 0, 0.035, 0.25, Math.PI / 2, 0, 0], [aile(1), 0xe9eef2], [aile(-1), 0xe9eef2], [new T.ConeGeometry(0.05, 0.14, 4), 0xdfe5ea, 0, 0, -0.2, -Math.PI / 2, 0, 0, 1.2, 1, 0.3]]), at.crochet(at.mat(0xffffff, { vertexColors: true, side: T.DoubleSide, roughness: 0.8 }), 'mouette', '{ float xM = abs(transformed.x), iM = float(gl_InstanceID) * 1.7, kM = .18 + .82 * smoothstep(-.2, .5, sin(uT * .6 + iM * 1.3)); transformed.y += max(0., xM - .03) * sin(uT * 8.5 + iM) * .7 * kM + xM * .22 * (1. - kM); }'), 7); M.mouettes.frustumCulled = false; M.mouettes.castShadow = true; M.pres.add(M.mouettes);
    const co = (c, g) => at.pose(g, c, 0, 0, 0, M.pres), gris = at.lisse(0x5f87a0, { roughness: 0.35 }); M.dauphins = [0, 1].map(() => { const g = new T.Group(); [[S(0.2), 0, 0, 0, 1, 1, 3.1, 0], [S(0.13), 0, -0.01, 0.52, 1, 0.9, 1.5, 0], [new T.ConeGeometry(0.05, 0.24, 8), 0, -0.03, 0.78, 1, 1, 1, Math.PI / 2], [new T.ConeGeometry(0.1, 0.28, 5), 0, 0.24, -0.06, 0.35, 1, 1, -0.5], [new T.ConeGeometry(0.17, 0.26, 4), 0, 0.02, -0.68, 1.5, 1, 0.25, Math.PI / 2]].forEach((q) => { const m = co(gris, q[0]); g.add(m); m.position.set(q[1], q[2], q[3]); m.scale.set(q[4], q[5], q[6]); m.rotation.x = q[7]; }); g.visible = false; M.pres.add(g); return g; }); M.ecl = [0, 1, 2, 3].map(() => { const s = this.lueur(0xffffff, 1, M.pres, 0, 0, 0); s.material.blending = T.NormalBlending; s.visible = false; return s; }); M.sautT = 2.5; M.saut = null;
  },
  /* La taille de l'image en cours, pour poser le nuage noir sur l'eau */
  tailleEau() { if (this.mer) this.mer.eau.material.uniforms.res.value.set(this.post.w, this.post.h); },
  /* À chaque image, tant qu'on est en mer */
  animerMonde(t, dt) {
    const M = this.mer, P = this.place[this.actif]; if (this.terre) this.terre.g.position.set(-P.x, 0, -P.z); if (!M || this.monde2.id !== 'mer') return; const U = M.eau.material.uniforms, v = this.v1, s = this.v2; U.uD.value.set(P.x, P.z); this.tailleEau(); U.tS.value = this.ciel.rt.texture; VIVANTES.forEach((k, i) => { const o = this.sites[k].position, e = this.sites[k].scale.x; M.I[i].set(o.x, o.z, this.sites[k].visible ? (ILES[k].rayon + COTE) * e : -60, this.G[k].rotation.y); U.uS.value[i] = k; });
    M.g.position.set(-P.x, 0, -P.z); M.voiles.forEach((g, i) => { const q = g.userData; g.position.set(q.x + ((t * q.v * 2 + 60) % 120) - 60, NIVEAU + Math.sin(t * 0.9 + i) * 0.08, q.z); g.rotation.set(0, q.v < 0 ? Math.PI : 0, Math.sin(t * 0.8 + i * 2) * 0.05); }); const pres = 1 - lisser(0.02, 0.25, this.carte); M.pres.visible = pres > 0.01; if (!M.pres.visible) return; const R = ILES[this.actif].rayon; M.rocs.forEach((g, i) => { const e = [1, 1.3, 0.9, 0.7][i] * pres; g.scale.setScalar(Math.max(0.001, e)); g.position.x = [-1, 1, -1, 1][i] * (R + [5.2, 6.6, 6.5, 7.4][i]); });
    const e = this.eM || (this.eM = new this.T.Euler(0, 0, 0, 'YXZ')); for (let i = 0; i < 7; i++) { const se = i % 3 === 1 ? -1 : 1, w = t * (0.2 + i * 0.016) * se + i * 1.9, r = R + 2.2 + (i % 4) * 1.5, y = 2.6 + (i % 3) * 0.85 + Math.sin(t * 0.5 + i * 2) * 0.3; M.mouettes.setMatrixAt(i, this.m4.compose(v.set(Math.cos(w) * r + 1.2, y, Math.sin(w) * r * 0.8), this.q.setFromEuler(e.set(-Math.cos(t * 0.5 + i * 2) * 0.1, Math.atan2(-Math.sin(w) * se, Math.cos(w) * 0.8 * se), -0.3 * se)), s.setScalar((0.8 + (i % 3) * 0.12) * pres))); } M.mouettes.instanceMatrix.needsUpdate = true;
    if (this.fixe) return; M.sautT -= dt; if (M.sautT < 0 && !M.saut) { const c = Math.random() < 0.5 ? -1 : 1; M.saut = { t: 0, x: c * (R + 2.9 + Math.random() * 2), z: -1 + Math.random() * 5, c: -c * (Math.random() < 0.5 ? 1 : -1) }; M.sautT = 6 + Math.random() * 6; }
    const q = M.saut; if (q) q.t += dt; M.dauphins.forEach((g, i) => { const u = q ? (q.t - i * 0.38) / 1.25 : -1; g.visible = u > 0 && u < 1; if (g.visible) { const x = (u - 0.5) * 3.1 * q.c; g.position.set(q.x + x, NIVEAU - 0.35 + Math.sin(u * Math.PI) * 1.45, q.z + i * 0.8); g.rotation.set((u - 0.5) * 2.1, q.c > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 'YXZ'); } [0.1, 0.9].forEach((k, n) => { const l = M.ecl[i * 2 + n], a = (u - k) / 0.55; l.visible = !!q && a > 0 && a < 1; if (!l.visible) return; l.position.set(q.x + (k - 0.5) * 3.1 * q.c, NIVEAU + 0.14 + a * 0.15, q.z + i * 0.8); l.scale.setScalar(0.5 + a * 1.3); l.material.opacity = (1 - a) * 0.75; }); }); if (q && q.t > 2.6) M.saut = null;
  },
});
