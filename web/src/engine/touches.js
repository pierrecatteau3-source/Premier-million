import { ANALYSE, PILIERS, SCENE, VOLCAN } from './scene.js';
import { DEUX_PI, HASARD, bruitL, lisser } from './rendu.js';
import { hauteur, Ile } from './ile.js';

/* ───────── Ce qu'on touche sur les îles, la brume qui les cache, et le film du volcan ─────────
   Une cible a un nom : « 0 », « 1 »… pour les repères d'une île, sinon « maison », « pancarte », « pio »… */
const OR = 0xffd070;
/* Le film du volcan : [seconde, œil, point visé], dans le repère de l'île. La première et la dernière vue sont calculées */
const PLANS = [
  [2.4, [2.6, 0.9, 10.4], [0, 1.5, -0.8]],
  [3.9, [1.5, 0.7, 8.4], [0, 2.7, -0.8]],
  [5.2, [-3.4, 2.2, 11.2], [0, 3.2, -0.8]],
  [7.2, [-5.6, 6.4, 14.5], [0, 2.4, -0.8]],
];
const FIN = 9;
const COUPS = [[1.1, 0.3], [2.1, 0.45], [2.9, 0.6], [3.5, 0.75], [4.1, 2.2], [4.4, 1.6], [4.9, 1.3], [5.5, 1.8], [6.2, 1.2], [6.9, 1.6], [7.7, 1.0]];

Object.assign(Ile.prototype, {
  /* ── Cibles ── */
  /* Une matière dorée, plus vive sur les bords, posée par-dessus l'objet montré */
  matAura() {
    const T = this.T; if (this.mAura) return this.mAura;
    return this.mAura = new T.ShaderMaterial({
      uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; void main(){ vec4 m = modelViewMatrix * vec4(position + normal * .014, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float k; varying vec3 vN, vV; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6); gl_FragColor = vec4(vec3(1., .72, .28) * (.16 + f * 1.05) * k, 1.); }',
    });
  },
  /* La silhouette dorée d'un ou de plusieurs groupes, invisible tant qu'on ne les montre pas. À appeler avant `fondre` */
  aura(parent, groupes) {
    const T = this.T, gs = [], m4 = new T.Matrix4(), inv = parent.updateWorldMatrix(true, true) || parent.matrixWorld.clone().invert(); let n = 0;
    groupes.forEach((g) => g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.normal) return; const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)); n += q.attributes.position.count; gs.push(q); }));
    const p = new Float32Array(n * 3), v = new Float32Array(n * 3); let k = 0; gs.forEach((q) => { p.set(q.attributes.position.array, k); v.set(q.attributes.normal.array, k); k += q.attributes.position.count * 3; q.dispose(); });
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('normal', new T.BufferAttribute(v, 3));
    const m = new T.Mesh(G, this.matAura()); m.visible = false; m.renderOrder = 5; m.userData.vivant = true; parent.add(m); return m;
  },
  /* Range une cible. o : { r, h, x, y, z } ou { boite, x, y, z } pour la zone, `etiq` pour la hauteur du nom, `aura` */
  cibler(k, nom, o) {
    const T = this.T, pa = o.dans || this.G[k], z = new T.Mesh(o.boite ? new T.BoxGeometry(...o.boite) : new T.CylinderGeometry(o.r, o.r, o.h, 10), this.mCible || (this.mCible = new T.MeshBasicMaterial({ visible: false })));
    z.position.set(o.x, o.y, o.z); const e = pa.scale.y; z.userData = { nom: nom, vivant: true, h: (o.boite ? o.boite[1] : o.h) * e, r: (o.boite ? o.boite[0] / 2 : o.r) * e }; pa.add(z);
    const a = new T.Object3D(); a.position.set(o.x, o.etiq, o.z + (o.devant || 0)); a.userData.vivant = true; pa.add(a); this.plus[k][nom] = { zone: z, ancre: a, aura: o.aura || null };
  },
  /* { zone, ancre, aura } d'une cible, ou null */
  cible(k, nom) {
    if (nom === 'pio') return this.cPio; const p = this.plus[k][nom]; if (p) return p; const i = Number(nom); if (nom === '' || !Number.isInteger(i)) return null;
    const z = k === ANALYSE ? this.cols[i] && this.cols[i].zone : this.zones[k].find((q) => q.userData.i === i); return z ? { zone: z, ancre: this.ancres[k][i] || null, aura: (this.auras[k] || {})[nom] || null } : null;
  },
  /* Le nom de ce qui est sous le doigt ou le curseur */
  nomSous(cx, cy) {
    const T = this.T, r = this.toile.getBoundingClientRect(), R = this.rayon || (this.rayon = new T.Raycaster()), k = this.actif; R.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1), this.cam);
    const l = (k === ANALYSE ? this.cols.map((c) => c.zone) : this.zones[k]).concat(Object.values(this.plus[k]).map((c) => c.zone), this.cPio.zone), t = R.intersectObjects(l, false)[0]; return t ? t.object.userData.nom || String(t.object.userData.i) : '';
  },
  /* La cible montrée : sa silhouette brille, un anneau s'allume à ses pieds */
  montrerCible(nom) {
    if (nom === this.vu) return; const a = this.auraVue; if (a) a.visible = false; this.vu = nom; const c = nom ? this.cible(this.actif, nom) : null; this.auraVue = c && c.aura; if (this.auraVue) this.auraVue.visible = true; this.cVue = c; if (this.lieu >= 0) this.vue.style.cursor = c ? 'pointer' : ''; if (this.fixe) this.lancer();
  },
  /* Fait briller plusieurs cibles l'une après l'autre, sans leur nom : voilà ce qui se touche */
  visiter(noms) { this.visite = this.fixe ? null : { l: noms, t: 0 }; },
  /* La caméra s'approche d'une cible et la suit. Sans nom, elle revient */
  approcher(nom, serre) {
    const c = nom ? this.cible(this.actif, nom) : null; if (!c) { this.suivie = null; this.dezoomer(); return; }
    const u = c.zone.userData, h = u.h || 1.6, r = u.r || 1; this.suivie = c; this.serreV = serre || Math.max(0.34, Math.min(0.72, Math.max(h * 1.05, r * 2) / 4.4)); this.elan = 0; if (this.fixe) this.lancer();
  },
  /* Place prise par un panneau, en pixels, à droite et en bas : l'île se décale pour rester visible */
  caler(droite, bas) { this.calX = droite / 2; this.calY = bas / 2; if (this.fixe) this.lancer(); },
  /* Le nom choisi au clavier, s'il y en a un */
  clavier() { const f = document.activeElement; return f && this.vue.contains(f) && f.hasAttribute('data-c') && f.matches(':focus-visible') ? f.getAttribute('data-c') : ''; },
  /* Un seul nom à la fois : celui de l'objet sous le curseur, ou choisi au clavier. Il s'efface dès qu'on s'en va, et quand la fiche de l'objet est ouverte */
  ranger() {
    const M = this.voix || (this.voix = new WeakMap()), k = this.fixe ? 1 : 0.24;
    this.noms.forEach((n) => {
      const s = n.el.style, vise = n.c === this.vu && !this.visite && !n.el.classList.contains('choisi') ? n.o : 0, a0 = M.get(n.el) || 0, a = Math.abs(vise - a0) < 0.02 ? vise : a0 + (vise - a0) * k; M.set(n.el, a); s.opacity = a.toFixed(2); if (!a) return;
      const m = n.el.offsetWidth / 2 + 8, h = n.el.offsetHeight, x = Math.max(m, Math.min(this.w - m, (n.x * 0.5 + 0.5) * this.w)), y = Math.max(8, Math.min(this.h - h - 8, (-n.y * 0.5 + 0.5) * this.h - (n.sous ? 0 : h))); s.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,0)';
    });
  },
  /* À chaque image : la cible sous le curseur, la caméra qui suit, les lumières */
  veiller(dt) {
    const v = this.v3, f = this.fixe ? 1 : 1 - Math.exp(-dt * 7), dx = (this.calX - this.decX) * f, dy = ((this.calY || (this.large ? 0 : this.h * -0.085)) - this.decY) * f; if (Math.abs(dx) + Math.abs(dy) > 0.02) { this.decX += dx; this.decY += dy; this.cadre = -1; }
    const V = this.visite; if (V && !this.tr && this.lieu >= 0) { V.t += dt; const i = Math.floor(V.t / 0.4); this.montrerCible(V.l[i] || ''); if (i >= V.l.length) this.visite = null; }
    else if (this.lieu >= 0 && !this.tr && !this.film && (this.fixe || this.tic % 3 === 0)) { const n = this.souris ? '' : this.clavier(); if (this.souris) this.montrerCible(this.nomSous(this.souris.x, this.souris.y)); else if (n || this.auClavier) this.montrerCible(n); this.auClavier = !!n; }
    if (this.suivie && !this.tr && this.lieu === this.actif) { this.suivie.zone.getWorldPosition(v); this.versV.set(v.x, v.y - (this.large ? 0.05 : 0.25), v.z); }
    if (this.mAura) this.mAura.uniforms.k.value = 0.85 + Math.sin(this.t * 4.2) * 0.25; const c = this.cVue, A = this.anneau, on = c && this.lieu >= 0 && !this.film ? 1 : 0; this.anneauK += (on - this.anneauK) * (this.fixe ? 1 : 1 - Math.exp(-dt * 12)); A.visible = this.anneauK > 0.02;
    if (c && c.zone.parent) { const u = c.zone.userData, h = (u.h || 1) * (c.zone.scale.y || 1), r = Math.min(1.5, u.r || 1.2); c.zone.getWorldPosition(v); A.position.set(v.x, v.y - h / 2 + 0.04, v.z); this.anneauR = r * 1.08; } A.scale.setScalar(this.anneauR * (0.8 + 0.2 * this.anneauK) * (1 + Math.sin(this.t * 4.2) * 0.02)); A.children.forEach((m, i) => { m.material.opacity = this.anneauK * [0.9, 0.42][i]; });
    this.suivreCime(this.fixe ? 0 : dt); this.brumer2(dt);
  },
  /* Pio, l'anneau de lumière, et les objets neufs de chaque île. Appelé une fois toutes les îles bâties */
  touches() {
    const T = this.T, P = this.pio.groupe, z = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 1.5, 10), this.mCible || (this.mCible = new T.MeshBasicMaterial({ visible: false }))), a = new T.Object3D(); z.position.y = 0.72; z.userData = { nom: 'pio', vivant: true, h: 1.5, r: 0.42 }; a.position.y = 1.62; P.add(z, a); this.cPio = { zone: z, ancre: a, aura: null };
    const A = this.anneau = new T.Group(), an = new T.Mesh(new T.TorusGeometry(1, 0.022, 8, 64), new T.MeshBasicMaterial({ color: OR, transparent: true, depthWrite: false })), d = new T.Mesh(new T.CircleGeometry(1.35, 40), new T.MeshBasicMaterial({ map: this.halo, color: OR, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); an.material.color.multiplyScalar(1.6); an.rotation.x = d.rotation.x = -Math.PI / 2; an.renderOrder = d.renderOrder = 4; A.add(an, d); A.visible = false; this.sc.add(A);
    this.pancarte(); this.machine(); this.semerBrume();
  },

  /* ── Analyse : la grande pancarte au milieu du village, plantée dans le sol. Elle montre la vraie répartition ── */
  pancarte() {
    const T = this.T, at = this.at, X = 0.86, Z = -0.28, E = 1.12, R = 0.32, g = new T.Group(), P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || g), y0 = hauteur(X, Z); g.position.set(X, y0, Z); g.rotation.y = R; g.scale.setScalar(E); g.userData.vivant = true; this.monde.add(g);
    const sol = (x, z) => (hauteur(X + (x * Math.cos(R) + z * Math.sin(R)) * E, Z + (z * Math.cos(R) - x * Math.sin(R)) * E) - y0) / E;
    [-0.66, 0.66].forEach((x, i) => { const s = sol(x, 0), h = 1.5 - s + 0.25; P(new T.CylinderGeometry(0.052, 0.07, h, 9), this.ecorce, x, 1.5 - h / 2, 0); for (let n = 0; n < 5; n++) { const a = n * 1.257 + i, r = 0.045 + HASARD(n * 7 + i * 31) * 0.035, bx = x + Math.cos(a) * 0.115, bz = Math.sin(a) * 0.115; P(this.boule(r, n + i * 5, 1), this.galet, bx, sol(bx, bz) + r * 0.35, bz).rotation.y = n; } });
    const c = this.toilePan = document.createElement('canvas'); c.width = 1024; c.height = 640; const tex = this.texPan = at.carte(c), face = at.lisse(0xffffff, { map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 });
    P(new T.BoxGeometry(1.26, 0.79, 0.05), [this.bois, this.bois, this.bois, this.bois, face, face], 0, 0.95, 0); [0.53, 1.37].forEach((y) => P(new T.BoxGeometry(1.36, 0.075, 0.1), this.bois, 0, y, 0)); [-0.62, 0.62].forEach((x) => P(new T.BoxGeometry(0.07, 0.86, 0.09), this.bois, x, 0.95, 0));
    [-1, 1].forEach((s) => { const m = P(new T.BoxGeometry(1.74, 0.045, 0.25), this.ecorce, 0, 1.515, s * 0.095); m.rotation.x = s * 0.62; }); P(new T.CylinderGeometry(0.034, 0.034, 1.78, 8), this.or3, 0, 1.6, 0).rotation.z = Math.PI / 2;
    const au = this.aura(g, [g]); this.cibler(ANALYSE, 'pancarte', { dans: g, boite: [1.7, 1.62, 0.5], x: 0, y: 0.8, z: 0, etiq: 1.76, aura: au }); this.peindrePancarte(); if (document.fonts) document.fonts.load('80px "Lilita One"').then(() => { if (!this.mort) this.peindrePancarte(); }, () => {});
  },
  /* Les parts réelles des quatre piliers, de 0 à 1. La pancarte n'est repeinte que si elles changent */
  afficher(parts) { const m = parts.map((p) => Math.round(p * 100)).join(); if (m === this.motPan) return; this.motPan = m; this.partsPan = parts.slice(); if (this.toilePan) this.peindrePancarte(); },
  peindrePancarte() {
    const x = this.toilePan.getContext('2d'), L = 1024, H = 640, p = this.partsPan || [0, 0, 0, 0], max = Math.max(0.01, ...p), police = (t) => { x.font = t + 'px "Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif'; };
    x.fillStyle = '#efd8a4'; x.fillRect(0, 0, L, H); for (let i = 0; i < 700; i++) { x.fillStyle = i % 3 ? 'rgba(120,76,32,.07)' : 'rgba(255,255,240,.14)'; x.fillRect(HASARD(i) * L, HASARD(i + 900) * H, 20 + HASARD(i + 1800) * 120, 2.5); } x.fillStyle = 'rgba(92,54,20,.32)'; [160, 320, 480].forEach((y) => x.fillRect(0, y, L, 3));
    x.textBaseline = 'alphabetic'; x.fillStyle = '#4a2c12'; x.textAlign = 'center'; police(104); x.fillText('Analyse', L / 2, 124); x.fillStyle = '#4a2c12'; x.fillRect(70, 540, L - 140, 9);
    PILIERS.forEach((q, i) => {
      const cx = 170 + i * 228, h = p[i] > 0 ? Math.max(12, 300 * p[i] / max) : 0, l = 150; if (h) { x.fillStyle = '#' + q.teinte.toString(16).padStart(6, '0'); x.fillRect(cx - l / 2, 540 - h, l, h); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(cx - l / 2, 540 - h, l, Math.min(12, h)); x.strokeStyle = 'rgba(60,32,10,.65)'; x.lineWidth = 6; x.strokeRect(cx - l / 2, 540 - h, l, h); } else { x.strokeStyle = 'rgba(74,44,18,.45)'; x.lineWidth = 5; x.setLineDash([16, 12]); x.strokeRect(cx - l / 2, 480, l, 57); x.setLineDash([]); }
      x.fillStyle = '#4a2c12'; police(62); x.fillText(Math.round(p[i] * 100) + ' %', cx, (h || 60) > 292 ? 540 - h + 74 : 540 - (h || 60) - 16); police(50); x.fillText(q.nom === 'Immobilier' ? 'Immo' : q.nom, cx, 606);
    }); this.texPan.needsUpdate = true; if (this.fixe) this.lancer();
  },
  /* ── Analyse : la machine à voyager dans le temps, une grande horloge ouverte sur un tourbillon ── */
  machine() {
    const T = this.T, at = this.at, g = new T.Group(), P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || g), X = 3.4, Z = 1.35, sols = Array.from({ length: 17 }, (_, i) => i ? hauteur(X + Math.cos(i * 0.3927) * 0.68, Z + Math.sin(i * 0.3927) * 0.68) : hauteur(X, Z)), y0 = Math.max(...sols) - 0.03, bas = y0 - Math.min(...sols) + 0.12; g.position.set(X, y0, Z); g.rotation.y = 0.12; g.userData.vivant = true; this.monde.add(g);
    P(new T.CylinderGeometry(0.62, 0.72, 0.11 + bas, 40), this.mPierre, 0, 0.11 - (0.11 + bas) / 2, 0); P(new T.CylinderGeometry(0.5, 0.54, 0.1, 40), this.laiton, 0, 0.15, 0); const c = new T.Group(); c.position.y = 0.82; g.add(c); P(new T.TorusGeometry(0.52, 0.075, 14, 56), this.laiton, 0, 0, 0, c); P(new T.TorusGeometry(0.42, 0.025, 10, 48), this.cuivre, 0, 0, 0.04, c);
    for (let i = 0; i < 12; i++) { const a = i / 12 * DEUX_PI, m = P(new T.BoxGeometry(0.03, i % 3 ? 0.06 : 0.11, 0.03), i % 3 ? this.creme : this.or3, Math.sin(a) * 0.52, Math.cos(a) * 0.52, 0.075, c); m.rotation.z = -a; } [-1, 1].forEach((s) => { P(new T.CylinderGeometry(0.05, 0.07, 0.7, 10), this.cuivre, s * 0.56, 0.48, 0); P(new T.SphereGeometry(0.075, 12, 8), this.feu, s * 0.56, 0.88, 0).castShadow = false; });
    const au = this.aura(g, [g]), tour = new T.Mesh(new T.CircleGeometry(0.44, 40), new T.ShaderMaterial({ uniforms: { uT: at.U.uT, v: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, vertexShader: 'varying vec2 p; void main(){ p = position.xy / .44; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uT, v; varying vec2 p; void main(){ float r = length(p), a = atan(p.y, p.x), s = sin(a * 3. + r * 11. - uT * (2. + v * 7.)) * .5 + .5, c = sin(a * 5. - r * 17. + uT * (3. + v * 9.)) * .5 + .5; vec3 k = mix(vec3(.10, .22, .50), vec3(1.5, .95, .32), s * .55 + c * .25 + (1. - r) * .35); gl_FragColor = vec4(k * (.55 + v * .8), smoothstep(1., .86, r) * .92); }' })); tour.position.set(0, 0, 0.0); tour.userData.vivant = true; c.add(tour);
    const aig = [[0.3, 0.035, 0.5], [0.4, 0.024, 3.0]].map((q) => { const h = new T.Group(); h.position.z = 0.06; h.userData.vivant = true; c.add(h); P(new T.BoxGeometry(q[1], q[0], 0.02), this.or3, 0, q[0] / 2, 0, h).userData.vivant = true; return { h: h, v: q[2] }; }), lu = this.lueur(0xffc861, 1.9, c, 0, 0, 0.1);
    this.cibler(ANALYSE, 'machine', { dans: g, r: 0.66, h: 1.5, x: 0, y: 0.75, z: 0, etiq: 1.62, aura: au }); let elan = 0; this.vie(ANALYSE, (t, dt) => { elan += ((this.futurVise > 0 ? 1 : 0) - elan) * (1 - Math.exp(-dt * 2)); tour.material.uniforms.v.value = elan; aig.forEach((o) => { o.h.rotation.z -= dt * o.v * (0.4 + elan * 9); }); lu.material.opacity = 0.22 + elan * 0.4 + Math.sin(t * 2.3) * 0.05; });
  },
  /* ── Patrimoine : un ballon encore à plat, pour le prochain placement ── */
  aGonfler(b, X, Z) {
    const T = this.T, at = this.at, k = 1, g = new T.Group(), P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || g); g.position.set(X, b.hau(X, Z), Z); g.rotation.y = -0.35; g.userData.vivant = true; b.g.add(g);
    P(new T.CylinderGeometry(0.2, 0.16, 0.26, 16), this.bois, -0.5, 0.15, 0.1); P(new T.TorusGeometry(0.2, 0.026, 8, 22), this.laiton, -0.5, 0.28, 0.1).rotation.x = Math.PI / 2; P(new T.CylinderGeometry(0.02, 0.028, 0.72, 7), this.ecorce, 0.62, 0.36, 0.42);
    const pl = at.tex(128, 128, (x) => { x.fillStyle = '#c98f4e'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#5a3416'; x.lineWidth = 9; x.strokeRect(5, 5, 118, 118); x.strokeStyle = '#fff3cf'; x.lineWidth = 20; x.lineCap = 'round'; x.beginPath(); x.moveTo(64, 34); x.lineTo(64, 94); x.moveTo(34, 64); x.lineTo(94, 64); x.stroke(); }), f = at.lisse(0xffffff, { map: pl, roughness: 0.85 }), pa = P(new T.BoxGeometry(0.42, 0.4, 0.05), [this.bois, this.bois, this.bois, this.bois, f, this.bois], 0.62, 0.78, 0.44); pa.rotation.set(-0.08, 0.2, 0.05);
    /* la toile étalée : une galette plissée qui respire */
    const ge = new T.SphereGeometry(0.62, 48, 16), p = ge.attributes.position, co = [], c1 = new T.Color(0xf6e6c0), c2 = new T.Color(0xc9502c), n = 12; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), m = 1 + 0.07 * Math.sin(a * n) + (bruitL(a * 24 + 90, 14) - 0.5) * 0.35; p.setXYZ(i, x * m, Math.max(0, y) * (0.9 + 0.25 * Math.sin(a * n + 1)), z * m); const q = Math.floor((a / DEUX_PI + 0.5) * n) % 2 ? c1 : c2; co.push(q.r, q.g, q.b); } ge.setAttribute('color', new T.Float32BufferAttribute(co, 3)); ge.computeVertexNormals();
    const t = P(ge, at.lisse(0xffffff, { vertexColors: true, roughness: 0.75, side: T.DoubleSide }), 0.14, 0.03, 0); t.scale.y = 0.32; const au = this.aura(g, [g]); this.cibler(k, 'gonfler', { dans: g, r: 0.8, h: 0.9, x: 0.05, y: 0.45, z: 0.1, etiq: 1.12, aura: au });
    this.vie(k, (s) => { const v = this.vu === 'gonfler' ? 0.62 + Math.sin(s * 5) * 0.05 : 0.32 + Math.sin(s * 1.3) * 0.05; t.scale.y += (v - t.scale.y) * 0.08; });
  },
  /* ── Patrimoine : le tableau de vol, comme sur un aérodrome. Une ligne par ballon : sa part, et s'il monte ou descend ── */
  tableau(b, X, Z) {
    const T = this.T, at = this.at, k = 1, g = new T.Group(), P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || g); g.position.set(X, b.hau(X, Z), Z); g.rotation.y = -0.22; g.userData.vivant = true; b.g.add(g);
    [-0.6, 0.6].forEach((x) => { P(new T.CylinderGeometry(0.045, 0.06, 1.6, 9), this.ecorce, x, 0.72, -0.03); P(new T.CylinderGeometry(0.13, 0.16, 0.12, 10), this.mPierre, x, 0.04, -0.03); });
    const c = this.toileTab = document.createElement('canvas'); c.width = 1024; c.height = 720; const tex = this.texTab = at.carte(c), face = at.lisse(0xffffff, { map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.24 });
    P(new T.BoxGeometry(1.36, 0.956, 0.06), [this.bois, this.bois, this.bois, this.bois, face, this.bois], 0, 0.98, 0.02); [0.49, 1.47].forEach((y) => P(new T.BoxGeometry(1.48, 0.07, 0.11), this.laiton, 0, y, 0.02)); [-0.7, 0.7].forEach((x) => P(new T.BoxGeometry(0.07, 0.98, 0.1), this.bois, x, 0.98, 0.02)); [-0.42, 0.42].forEach((x) => { P(new T.CylinderGeometry(0.018, 0.018, 0.2, 7), this.fer, x, 1.55, 0.08).rotation.x = 0.7; P(new T.SphereGeometry(0.055, 12, 8), this.feu, x, 1.6, 0.17).castShadow = false; });
    const au = this.aura(g, [g]); this.cibler(k, 'tableau', { dans: g, boite: [1.55, 1.65, 0.45], x: 0, y: 0.82, z: 0, etiq: 1.78, aura: au }); if (document.fonts) document.fonts.load('80px "Lilita One"').then(() => { if (!this.mort) this.peindreTableau(); }, () => {});
  },
  peindreTableau() {
    if (!this.toileTab) return; const x = this.toileTab.getContext('2d'), L = 1024, H = 720, l = SCENE.ballons.slice(0, 6), max = Math.max(0.01, ...l.map((o) => o.taille)), police = (t) => { x.font = t + 'px "Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif'; };
    x.fillStyle = '#2b2015'; x.fillRect(0, 0, L, H); x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = '#f8dd8c'; police(96); x.fillText('Portefeuille', L / 2, 74); x.fillStyle = '#c8943a'; x.fillRect(50, 132, L - 100, 8);
    if (!l.length) { x.fillStyle = '#d6c595'; police(64); x.fillText('Aucun ballon', L / 2, 420); }
    l.forEach((o, i) => { const y = 192 + i * 92, c = '#' + PILIERS[o.p].teinte.toString(16).padStart(6, '0'), bas = o.gain < -0.0005; x.fillStyle = '#3f2f1d'; x.fillRect(60, y - 30, 600, 60); x.fillStyle = c; x.fillRect(60, y - 30, Math.max(16, 600 * o.taille / max), 60); x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(60, y - 30, Math.max(16, 600 * o.taille / max), 9);
      x.fillStyle = bas ? '#ff7a5c' : '#a9d47e'; x.beginPath(); const d = bas ? 1 : -1; x.moveTo(720, y + 26 * d); x.lineTo(692, y - 20 * d); x.lineTo(748, y - 20 * d); x.closePath(); x.fill(); x.fillStyle = '#f5ead0'; x.textAlign = 'right'; police(62); x.fillText(Math.round(o.taille * 100) + ' %', 972, y + 4); });
    this.texTab.needsUpdate = true; if (this.fixe) this.lancer();
  },
  /* ── Réglages : le coffre blindé, pour les sauvegardes et le compte ── */
  blinde(b, X, Z) {
    const T = this.T, at = this.at, k = 4, g = new T.Group(), P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || g), A = at.lisse(0x5d6f7a, { metalness: 0.6, roughness: 0.38 }), B = at.lisse(0x9fb4c0, { metalness: 0.7, roughness: 0.28 }); g.position.set(X, b.hau(X, Z), Z); g.rotation.y = 0.28; g.userData.vivant = true; b.g.add(g);
    P(new T.BoxGeometry(0.86, 0.08, 0.74), this.mPierre, 0, 0.03, 0); P(new T.BoxGeometry(0.7, 0.74, 0.58), A, 0, 0.46, 0); [[-0.33, 0.12], [0.33, 0.12], [-0.33, 0.8], [0.33, 0.8]].forEach((q) => P(new T.BoxGeometry(0.1, 0.1, 0.62), this.laiton, q[0], q[1], 0)); P(new T.BoxGeometry(0.54, 0.58, 0.04), B, 0, 0.46, 0.3); P(new T.TorusGeometry(0.15, 0.022, 10, 30), this.laiton, 0, 0.48, 0.33); [0.28, 0.64].forEach((y) => P(new T.CylinderGeometry(0.025, 0.025, 0.12, 8), this.laiton, -0.28, y, 0.33));
    const au = this.aura(g, [g]), ro = new T.Group(); ro.position.set(0, 0.48, 0.35); ro.userData.vivant = true; g.add(ro); for (let i = 0; i < 3; i++) { const m = P(new T.CylinderGeometry(0.014, 0.014, 0.34, 6), this.or3, 0, 0, 0, ro); m.rotation.z = i * Math.PI / 3; } P(new T.SphereGeometry(0.04, 12, 8), this.or3, 0, 0, 0.01, ro);
    this.cibler(k, 'coffre', { dans: g, r: 0.56, h: 1.0, x: 0, y: 0.5, z: 0, etiq: 1.06, aura: au }); this.vie(k, (t, dt) => { ro.rotation.z += dt * (this.vu === 'coffre' ? 2.4 : Math.sin(t * 0.5) * 0.25); });
  },

  /* ── La brume : une île fermée est un nuage. Quand elle s'ouvre, elle monte et le nuage s'écarte ── */
  semerBrume() {
    const T = this.T, at = this.at, tex = at.tex(128, 128, (x) => { for (let i = 0; i < 26; i++) { const a = at.h() * 6.28, r = Math.sqrt(at.h()) * 30, X = 64 + Math.cos(a) * r, Y = 64 + Math.sin(a) * r * 0.72, R = 16 + at.h() * 18, g = x.createRadialGradient(X, Y - R * 0.3, 0, X, Y, R), v = 205 + Math.floor(at.h() * 50); g.addColorStop(0, 'rgba(' + [v, v, v] + ',.30)'); g.addColorStop(1, 'rgba(' + [v, v, v] + ',0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); } });
    this.bancs = [1, ANALYSE, 3].map((k) => {
      const g = new T.Group(), mats = [0xe7c79a, 0xc49a6c, 0xf3dcb4].map((c, i) => new T.SpriteMaterial({ map: tex, color: c, transparent: true, depthWrite: false, rotation: i * 1.9 + k })); this.sites[k].add(g);
      const l = Array.from({ length: 26 }, (_, i) => { const s = new T.Sprite(mats[i % 3]), a = i * 2.4 + k, r = 4.4 * Math.sqrt((i + 0.5) / 26), y = -1.5 + HASARD(i * 3 + k) * 3.1 - r * 0.12; s.renderOrder = 7; g.add(s); return { s: s, x: Math.cos(a) * r, y: y, z: Math.sin(a) * r * 0.8, t: 3.6 + HASARD(i + k * 7) * 2.6, p: i * 1.3 }; }); return { k: k, g: g, mats: mats, l: l };
    });
  },
  /* Quelles îles sont encore dans la brume, et si le volcan se laisse voir. `vite` : sans animation */
  voiler(fermees, volcan, vite) { this.brumeV = this.sites.map((s, k) => fermees.includes(k) ? 1 : 0); this.fumeeV = volcan ? 1 : 0; if (vite || this.fixe) { this.brumeK = this.brumeV.slice(); this.fumeeK = this.fumeeV; } if (this.fixe) this.lancer(); },
  brumer2(dt) {
    const v = this.fixe ? 1 : dt; this.brumeV.forEach((b, k) => { const d = b - this.brumeK[k]; this.brumeK[k] = Math.abs(d) < v / 2.8 ? b : this.brumeK[k] + Math.sign(d) * v / 2.8; }); this.fumeeK += (this.fumeeV - this.fumeeK) * (this.fixe ? 1 : 1 - Math.exp(-dt * 0.9));
    (this.bancs || []).forEach((q) => { const b = this.brumeK[q.k], e = b * b * (3 - 2 * b), ici = this.carte > 0.004 || !!this.tr || this.film; q.g.visible = b > 0.005 && ici; if (!q.g.visible) return; q.mats.forEach((m, i) => { m.opacity = (0.92 - i * 0.12) * Math.min(1, e * 1.25); m.rotation = i * 1.9 + this.t * 0.03 * (i % 2 ? 1 : -1); }); const o = 1 + (1 - e) * 1.15; q.l.forEach((c) => { c.s.position.set(c.x * o + Math.sin(this.t * 0.35 + c.p) * 0.28, c.y + (1 - e) * 0.8 + Math.sin(this.t * 0.5 + c.p) * 0.12, c.z * o); c.s.scale.set(c.t * 1.25 * (1 + (1 - e) * 0.35), c.t * (1 + (1 - e) * 0.35), 1); }); });
  },
  /* De combien une île est encore enfoncée dans la brume */
  creux(k) { const b = this.brumeK[k]; return b ? b * b * 3.4 : 0; },

  /* ── Le film du volcan : la caméra plonge, la terre gronde, puis tout saute ── */
  filmer() {
    if (this.film || !this.pret || this.fixe) return false; this.montrerCible(''); this.suivie = null; this.elan = 0; this.serre = this.serreV = 1; this.vers.set(0, 0, 0); this.versV.set(0, 0, 0); const o = this.cam.position.clone().add(this.place[this.actif]), c = this.vL.clone();
    this.lieu = VOLCAN; this.tr = null; this.migrer(VOLCAN); const P = this.place[VOLCAN], L = this.vueDe(VOLCAN, new this.T.Vector3()), fin = this.vE.copy(P); fin.y += this.large ? 0.55 : 1.15; fin.sub(P);
    this.film = { t: 0, n: 0, l: [[0, o.sub(P).toArray(), c.sub(P).toArray()], ...PLANS, [FIN, [fin.x, fin.y + L * 0.45, fin.z + L * 0.88], fin.toArray()]] }; if (this.erup) this.erup.t = 60; return true;
  },
  couperFilm() { const F = this.film; if (F && F.t < 7.2) { F.t = 7.2; F.n = COUPS.length; } },
  /* Une image du film : passe par chaque plan sans à-coup (courbe d'Hermite), secoue, et fait cracher le volcan */
  tourner(dt) {
    const F = this.film, l = F.l; F.t = Math.min(FIN, F.t + dt); while (F.n < COUPS.length && F.t >= COUPS[F.n][0]) this.eruption(COUPS[F.n++][1]);
    let i = 0; while (i < l.length - 2 && F.t > l[i + 1][0]) i++; const a = l[i], b = l[i + 1], d = b[0] - a[0], u = (F.t - a[0]) / d, pente = (j, q, z) => { const p = l[j - 1], n = l[j + 1]; return p && n ? (n[q][z] - p[q][z]) / (n[0] - p[0]) : 0; }, h = (q, z) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[q][z] + (u3 - 2 * u2 + u) * d * pente(i, q, z) + (3 * u2 - 2 * u3) * b[q][z] + (u3 - u2) * d * pente(i + 1, q, z); };
    const o = this.cam.position.set(h(1, 0), h(1, 1), h(1, 2)), L = this.regard.set(h(2, 0), h(2, 1), h(2, 2)), dist = o.distanceTo(L), gronde = lisser(1, 4, F.t) * lisser(8.4, 7, F.t) * 0.5 + (this.secousse || 0) * 0.9; o.x += Math.sin(this.t * 47) * gronde * 0.09; o.y += Math.sin(this.t * 59 + 1) * gronde * 0.075; this.secousse = (this.secousse || 0) * Math.exp(-dt * 3); this.cam.lookAt(L); this.vL.copy(L).add(this.place[VOLCAN]); this.dReel = dist; this.carte = Math.max(0, Math.min(1, Math.log(dist / this.dist) / Math.log(this.dm / this.dist))); this.cadrer(); this.semer(dt);
    if (F.t >= FIN) { this.film = null; this.carte = 0; if (this.erup) this.erup.t = 2.5; this.port.finFilm(); }
  },
});
