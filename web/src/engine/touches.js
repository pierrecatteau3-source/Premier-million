import { ANALYSE, PILIERS, VOLCAN } from './scene.js';
import { DEUX_PI, HASARD, bruitL, lisser } from './rendu.js';
import { Ile } from './ile.js';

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
    if (nom === this.vu) return; const a = this.auraVue; if (a) a.visible = false; this.vu = nom; const c = nom ? this.cible(this.actif, nom) : null; this.auraVue = c && c.aura; if (this.auraVue) this.auraVue.visible = true; this.cVue = c; if (this.lieu >= 0) this.vue.style.cursor = c ? 'pointer' : '';
    const r = this.port.reperes(); for (let i = 0; i < r.length; i++) r[i].setAttribute('data-vise', nom && r[i].getAttribute('data-c') === nom ? '1' : '0'); if (this.fixe) this.lancer();
  },
  /* Fait briller plusieurs cibles l'une après l'autre : voilà ce qui se touche */
  visiter(noms) { this.visite = this.fixe ? null : { l: noms, t: 0 }; },
  /* La caméra s'approche d'une cible et la suit. Sans nom, elle revient */
  approcher(nom, serre) {
    const c = nom ? this.cible(this.actif, nom) : null; if (!c) { this.suivie = null; this.dezoomer(); return; }
    const u = c.zone.userData, h = u.h || 1.6, r = u.r || 1; this.suivie = c; this.serreV = serre || Math.max(0.34, Math.min(0.72, Math.max(h * 1.05, r * 2) / 4.4)); this.elan = 0; if (this.fixe) this.lancer();
  },
  /* Place prise par un panneau, en pixels, à droite et en bas : l'île se décale pour rester visible */
  caler(droite, bas) { this.calX = droite / 2; this.calY = bas / 2; if (this.fixe) this.lancer(); },
  /* Les noms ne se couvrent jamais, et laissent le titre lisible : le moins important se décale un peu, ou s'efface.
     L'objet reste touchable, et son nom revient sous le curseur ou au clavier */
  ranger() {
    const L = this.noms, M = this.decale || (this.decale = new WeakMap()), calcul = this.fixe || this.tic % 12 === 0, foc = document.activeElement, k = this.fixe ? 1 : 0.16;
    L.forEach((n) => { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; const m = n.w / 2 + 6; n.x = Math.max(m, Math.min(this.w - m, (n.x * 0.5 + 0.5) * this.w)); n.y = (-n.y * 0.5 + 0.5) * this.h - (n.sous ? 0 : n.h); if (!n.sous) n.y = Math.max(8, n.y); let e = M.get(n.el); if (!e) M.set(n.el, e = { d: 0, dv: 0, a: 1, av: 1, neuf: true }); n.e = e; if (n.c === this.vu || n.el === foc || n.el.classList.contains('choisi')) n.rang = -1; });
    if (calcul) {
      const pris = [], ti = this.vue.parentElement.querySelector('.titre'), libre = (n, d, g) => !pris.some((q) => n.x - n.w / 2 < q.x1 + g && n.x + n.w / 2 > q.x0 - g && n.y + d < q.y1 + g && n.y + d + n.h > q.y0 - g);
      if (ti && this.serre > 0.8) { const o = this.vue.getBoundingClientRect(); [...ti.children].forEach((c) => { const r = c.getClientRects().length ? c.getBoundingClientRect() : null; if (r && r.height) { const g = document.createRange(); g.selectNodeContents(c); const t = g.getBoundingClientRect(); pris.push({ x0: t.left - o.left, x1: t.right - o.left, y0: t.top - o.top, y1: t.bottom - o.top }); } }); }
      L.slice().sort((a, b) => a.rang - b.rang).forEach((n) => {
        const e = n.e, max = n.h * 1.15; let d = libre(n, e.dv, -2) && e.av ? e.dv : null; if (d === null || libre(n, 0, 6)) { const l = [0]; pris.forEach((q) => l.push(q.y0 - 5 - n.h - n.y, q.y1 + 5 - n.y)); l.sort((a, b) => Math.abs(a) - Math.abs(b)); d = l.find((x) => Math.abs(x) <= max && libre(n, x, 3)); }
        if (d === undefined && n.rang < 0) d = 0; e.av = d === undefined ? 0 : 1; if (d !== undefined) { e.dv = d; pris.push({ x0: n.x - n.w / 2, x1: n.x + n.w / 2, y0: n.y + d, y1: n.y + d + n.h }); } if (e.neuf) { e.neuf = false; e.d = e.dv; e.a = e.av; }
      });
    }
    L.forEach((n) => { const e = n.e, s = n.el.style; e.d += (e.dv - e.d) * k; e.a += (e.av - e.a) * k; const o = n.o * e.a; s.transform = 'translate(' + n.x.toFixed(1) + 'px,' + (n.y + e.d).toFixed(1) + 'px) translate(-50%,0)'; s.opacity = o.toFixed(2); s.visibility = n.o < 0.05 ? 'hidden' : 'visible'; s.pointerEvents = o < 0.4 ? 'none' : ''; });
  },
  /* À chaque image : la cible sous le curseur, la caméra qui suit, les lumières */
  veiller(dt) {
    const v = this.v3, f = this.fixe ? 1 : 1 - Math.exp(-dt * 7), dx = (this.calX - this.decX) * f, dy = ((this.calY || (this.large ? 0 : this.h * -0.085)) - this.decY) * f; if (Math.abs(dx) + Math.abs(dy) > 0.02) { this.decX += dx; this.decY += dy; this.cadre = -1; }
    const V = this.visite; if (V && !this.tr && this.lieu >= 0) { V.t += dt; const i = Math.floor(V.t / 0.4); this.montrerCible(V.l[i] || ''); if (i >= V.l.length) this.visite = null; }
    else if (this.souris && this.lieu >= 0 && !this.tr && !this.film && this.tic % 3 === 0) this.montrerCible(this.sourisNom === null ? this.nomSous(this.souris.x, this.souris.y) : this.sourisNom);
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

  /* ── Analyse : la grande pancarte au milieu du village, toujours tournée vers toi ── */
  pancarte() {
    const T = this.T, at = this.at, g = new T.Group(), P = (geo, m, x, y, z) => at.pose(geo, m, x, y, z, g); g.position.set(0.2, 0.1, -0.42); g.scale.setScalar(1.5); g.userData.vivant = true; this.monde.add(g);
    const tex = at.tex(512, 320, (x) => {
      x.fillStyle = '#f3dfb0'; x.fillRect(0, 0, 512, 320); at.grain(x, 512, 320, 900, ['rgba(120,76,32,.07)', 'rgba(255,255,240,.12)'], 6, 60, 1.5); x.strokeStyle = '#7a4a20'; x.lineWidth = 12; x.strokeRect(6, 6, 500, 308);
      x.fillStyle = '#4a2c12'; x.fillRect(52, 262, 408, 7); [96, 150, 122, 196].forEach((h, i) => { x.fillStyle = '#' + PILIERS[i].teinte.toString(16).padStart(6, '0'); x.fillRect(74 + i * 100, 262 - h, 66, h); x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(74 + i * 100, 262 - h, 66, 9); x.strokeStyle = 'rgba(60,32,10,.6)'; x.lineWidth = 4; x.strokeRect(74 + i * 100, 262 - h, 66, h); });
      x.strokeStyle = '#a8331f'; x.lineWidth = 11; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(62, 196); x.lineTo(186, 128); x.lineTo(290, 150); x.lineTo(438, 48); x.stroke(); x.beginPath(); x.moveTo(396, 42); x.lineTo(442, 44); x.lineTo(434, 90); x.stroke();
    });
    [-0.6, 0.6].forEach((x) => { P(new T.CylinderGeometry(0.05, 0.065, 1.5, 9), this.ecorce, x, 0.75, 0); P(new T.SphereGeometry(0.08, 12, 8), this.or3, x, 1.54, 0); });
    const face = at.lisse(0xffffff, { map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 }), pl = P(new T.BoxGeometry(1.42, 0.89, 0.07), [this.bois, this.bois, this.bois, this.bois, face, this.bois], 0, 0.98, 0.05); pl.rotation.x = -0.1; const to = P(new T.BoxGeometry(1.62, 0.07, 0.24), this.ecorce, 0, 1.48, 0.0); to.rotation.x = -0.1;
    const au = this.aura(g, [g]); this.cibler(ANALYSE, 'pancarte', { dans: g, boite: [1.6, 1.55, 0.5], x: 0, y: 0.8, z: 0, etiq: 1.72, aura: au }); this.vie(ANALYSE, () => { g.rotation.y = -this.monde.rotation.y; });
  },
  /* ── Analyse : la machine à voyager dans le temps, une grande horloge ouverte sur un tourbillon ── */
  machine() {
    const T = this.T, at = this.at, g = new T.Group(), P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || g), X = 3.4, Z = 1.35; g.position.set(X, 0.08, Z); g.userData.vivant = true; this.monde.add(g);
    P(new T.CylinderGeometry(0.62, 0.68, 0.12, 40), this.mPierre, 0, 0.05, 0); P(new T.CylinderGeometry(0.5, 0.54, 0.1, 40), this.laiton, 0, 0.15, 0); const c = new T.Group(); c.position.y = 0.82; g.add(c); P(new T.TorusGeometry(0.52, 0.075, 14, 56), this.laiton, 0, 0, 0, c); P(new T.TorusGeometry(0.42, 0.025, 10, 48), this.cuivre, 0, 0, 0.04, c);
    for (let i = 0; i < 12; i++) { const a = i / 12 * DEUX_PI, m = P(new T.BoxGeometry(0.03, i % 3 ? 0.06 : 0.11, 0.03), i % 3 ? this.creme : this.or3, Math.sin(a) * 0.52, Math.cos(a) * 0.52, 0.075, c); m.rotation.z = -a; } [-1, 1].forEach((s) => { P(new T.CylinderGeometry(0.05, 0.07, 0.7, 10), this.cuivre, s * 0.56, 0.48, 0); P(new T.SphereGeometry(0.075, 12, 8), this.feu, s * 0.56, 0.88, 0).castShadow = false; });
    const au = this.aura(g, [g]), tour = new T.Mesh(new T.CircleGeometry(0.44, 40), new T.ShaderMaterial({ uniforms: { uT: at.U.uT, v: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, vertexShader: 'varying vec2 p; void main(){ p = position.xy / .44; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uT, v; varying vec2 p; void main(){ float r = length(p), a = atan(p.y, p.x), s = sin(a * 3. + r * 11. - uT * (2. + v * 7.)) * .5 + .5, c = sin(a * 5. - r * 17. + uT * (3. + v * 9.)) * .5 + .5; vec3 k = mix(vec3(.10, .22, .50), vec3(1.5, .95, .32), s * .55 + c * .25 + (1. - r) * .35); gl_FragColor = vec4(k * (.55 + v * .8), smoothstep(1., .86, r) * .92); }' })); tour.position.set(0, 0, 0.0); tour.userData.vivant = true; c.add(tour);
    const aig = [[0.3, 0.035, 0.5], [0.4, 0.024, 3.0]].map((q) => { const h = new T.Group(); h.position.z = 0.06; h.userData.vivant = true; c.add(h); P(new T.BoxGeometry(q[1], q[0], 0.02), this.or3, 0, q[0] / 2, 0, h).userData.vivant = true; return { h: h, v: q[2] }; }), lu = this.lueur(0xffc861, 1.9, c, 0, 0, 0.1);
    this.cibler(ANALYSE, 'machine', { dans: g, r: 0.66, h: 1.5, x: 0, y: 0.75, z: 0, etiq: 1.62, aura: au }); let elan = 0; this.vie(ANALYSE, (t, dt) => { elan += ((this.futurVise > 0 ? 1 : 0) - elan) * (1 - Math.exp(-dt * 2)); tour.material.uniforms.v.value = elan; aig.forEach((o) => { o.h.rotation.z -= dt * o.v * (0.4 + elan * 9); }); lu.material.opacity = 0.22 + elan * 0.4 + Math.sin(t * 2.3) * 0.05; g.rotation.y = -this.monde.rotation.y * 0.7 - 0.35; });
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
