import { ANALYSE, VOLCAN } from './scene.js';
import { DEUX_PI, HASARD, lisser } from './rendu.js';
import { Ile } from './ile.js';

/* ───────── Ce qu'on touche sur les îles, et le film du volcan ─────────
   Une cible a un nom : « 0 », « 1 »… pour les repères d'une île, sinon « maison », « machine », « pio »… */
const OR = 0xffd070;
/* Le film du volcan : [seconde, œil, point visé], dans le repère de l'île. La première et la dernière vue sont calculées */
const PLANS = [
  [2.4, [3.9, 1.35, 14.2], [0, 2.25, -2.6]],
  [3.9, [2.25, 1.05, 11.2], [0, 4.05, -2.6]],
  [5.2, [-5.1, 3.3, 15.4], [0, 4.8, -2.6]],
  [7.2, [-8.4, 9.6, 20.35], [0, 3.6, -2.6]],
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
  /* Range une cible. o : { r, h, x, y, z } ou { boite, x, y, z } pour la zone, `etiq` pour la hauteur du nom, `aura`, `fin` pour un petit objet posé sur un grand */
  cibler(k, nom, o) {
    const T = this.T, pa = o.dans || this.G[k], z = new T.Mesh(o.boite ? new T.BoxGeometry(...o.boite) : new T.CylinderGeometry(o.r, o.r, o.h, 10), this.mCible || (this.mCible = new T.MeshBasicMaterial({ visible: false })));
    z.position.set(o.x, o.y, o.z); const e = pa.scale.y; z.userData = { nom: nom, vivant: true, h: (o.boite ? o.boite[1] : o.h) * e, r: (o.boite ? o.boite[0] / 2 : o.r) * e }; pa.add(z);
    const a = new T.Object3D(); a.position.set(o.x, o.etiq, o.z + (o.devant || 0)); a.userData.vivant = true; pa.add(a); this.plus[k][nom] = { zone: z, ancre: a, aura: o.aura || null, off: false, fin: !!o.fin }; if (o.fin) this.fins[k].push(z);
  },
  /* { zone, ancre, aura } d'une cible, ou null */
  cible(k, nom) {
    if (nom === 'pio') return this.cPio; const p = this.plus[k][nom]; if (p) return p; const i = Number(nom); if (nom === '' || !Number.isInteger(i)) return null;
    const z = this.zones[k].find((q) => q.userData.i === i); return z ? { zone: z, ancre: this.ancres[k][i] || null, aura: (this.auras[k] || {})[nom] || null } : null;
  },
  /* Le nom de ce qui est sous le doigt ou le curseur */
  nomSous(cx, cy) {
    const T = this.T, r = this.toile.getBoundingClientRect(), R = this.rayon || (this.rayon = new T.Raycaster()), k = this.actif; R.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1), this.cam);
    const l = this.zones[k].concat(Object.values(this.plus[k]).filter((c) => !c.off && !c.fin).map((c) => c.zone), this.cPio.zone), t = R.intersectObjects(l, false)[0], f = this.fins[k].length ? R.intersectObjects(this.fins[k], false)[0] : null; /* une médaille passe avant la place qui la porte */ if (f && (!t || f.distance < t.distance + 2)) return f.object.userData.nom; return t ? t.object.userData.nom || String(t.object.userData.i) : '';
  },
  /* La cible montrée : sa silhouette brille, un anneau s'allume à ses pieds */
  montrerCible(nom) {
    if (nom === this.vu) return; const a = this.auraVue; if (a) a.visible = false; this.vu = nom; const c = nom ? this.cible(this.actif, nom) : null; this.auraVue = c && c.aura; if (this.auraVue) this.auraVue.visible = true; this.cVue = c; if (this.lieu >= 0) this.vue.style.cursor = c ? 'pointer' : ''; if (this.fixe) this.lancer();
  },
  /* La caméra s'approche d'une cible et la suit. Sans nom, elle revient */
  approcher(nom, serre) {
    const c = nom ? this.cible(this.actif, nom) : null; if (!c) { this.suivie = null; this.dezoomer(); return; }
    const u = c.zone.userData, h = u.h || 1.6, r = u.r || 1; this.suivie = c; this.serreV = serre || Math.max(0.34, Math.min(0.72, Math.max(h * 1.05, r * 2) / 4.4)); this.elan = 0; if (this.fixe) this.lancer();
  },
  /* Place prise par un panneau, en pixels, à droite et en bas : l'île se décale pour rester visible */
  caler(droite, bas) { this.calX = droite / 2; this.calY = bas / 2; if (this.neuve && this.t < 1) { this.decX = this.calX; this.decY = this.calY || (this.large ? 0 : this.h * -0.085); this.cadre = -1; } if (this.fixe) this.lancer(); },
  /* Le nom choisi au clavier, s'il y en a un */
  clavier() { const f = document.activeElement; return f && this.vue.contains(f) && f.hasAttribute('data-c') && f.matches(':focus-visible') ? f.getAttribute('data-c') : ''; },
  /* Un seul nom à la fois : celui de l'objet sous le curseur, ou choisi au clavier. Il s'efface dès qu'on s'en va, et quand la fiche de l'objet est ouverte */
  ranger() {
    const M = this.voix || (this.voix = new WeakMap()), k = this.fixe ? 1 : 0.24;
    this.noms.forEach((n) => {
      const s = n.el.style, vise = n.c === this.vu && !n.el.classList.contains('choisi') ? n.o : 0, a0 = M.get(n.el) || 0, a = Math.abs(vise - a0) < 0.02 ? vise : a0 + (vise - a0) * k; M.set(n.el, a); s.opacity = a.toFixed(2); if (!a) return;
      const m = n.el.offsetWidth / 2 + 8, h = n.el.offsetHeight, x = Math.max(m, Math.min(this.w - m, (n.x * 0.5 + 0.5) * this.w)), y = Math.max(8, Math.min(this.h - h - 8, (-n.y * 0.5 + 0.5) * this.h - (n.sous ? 0 : h))); s.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,0)';
    });
  },
  /* À chaque image : la cible sous le curseur, la caméra qui suit, les lumières */
  veiller(dt) {
    const v = this.v3, f = this.fixe ? 1 : 1 - Math.exp(-dt * 7), dx = (this.calX - this.decX) * f, fa = (this.faceV - this.face) * (this.fixe ? 1 : f * 0.7), dy = ((this.calY || (this.large ? 0 : this.h * -0.085)) - this.decY) * f; if (Math.abs(dx) + Math.abs(dy) > 0.02) { this.decX += dx; this.decY += dy; this.cadre = -1; } this.face = Math.abs(fa) < 0.0004 ? this.faceV : this.face + fa;
    if (this.lieu >= 0 && !this.tr && !this.film && (this.fixe || this.tic % 3 === 0)) { const n = this.souris ? '' : this.clavier(); if (this.souris) this.montrerCible(this.nomSous(this.souris.x, this.souris.y)); else if (n || this.auClavier) this.montrerCible(n); this.auClavier = !!n; }
    if (this.suivie && !this.tr && this.lieu === this.actif) { this.suivie.zone.getWorldPosition(v); this.versV.set(v.x, v.y - (this.large ? 0.05 : 0.25), v.z); }
    if (this.mAura) this.mAura.uniforms.k.value = 0.85 + Math.sin(this.t * 4.2) * 0.25; const c = this.cVue, A = this.anneau, on = c && this.lieu >= 0 && !this.film ? 1 : 0; this.anneauK += (on - this.anneauK) * (this.fixe ? 1 : 1 - Math.exp(-dt * 12)); A.visible = this.anneauK > 0.02;
    if (c && c.zone.parent) { const u = c.zone.userData, h = (u.h || 1) * (c.zone.scale.y || 1), r = Math.min(1.5, u.r || 1.2); c.zone.getWorldPosition(v); A.position.set(v.x, v.y - h / 2 + 0.04, v.z); this.anneauR = r * 1.08; } A.scale.setScalar(this.anneauR * (0.8 + 0.2 * this.anneauK) * (1 + Math.sin(this.t * 4.2) * 0.02)); A.children.forEach((m, i) => { m.material.opacity = this.anneauK * [0.9, 0.42][i]; });
  },
  /* Pio, l'anneau de lumière, et les objets neufs de chaque île. Appelé une fois toutes les îles bâties */
  touches() {
    const T = this.T, P = this.pio.groupe, z = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 1.5, 10), this.mCible || (this.mCible = new T.MeshBasicMaterial({ visible: false }))), a = new T.Object3D(); z.position.y = 0.72; z.userData = { nom: 'pio', vivant: true, h: 1.5, r: 0.42 }; a.position.y = 1.62; P.add(z, a); this.cPio = { zone: z, ancre: a, aura: null };
    const A = this.anneau = new T.Group(), an = new T.Mesh(new T.TorusGeometry(1, 0.022, 8, 64), new T.MeshBasicMaterial({ color: OR, transparent: true, depthWrite: false })), d = new T.Mesh(new T.CircleGeometry(1.35, 40), new T.MeshBasicMaterial({ map: this.halo, color: OR, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); an.material.color.multiplyScalar(1.6); an.rotation.x = d.rotation.x = -Math.PI / 2; an.renderOrder = d.renderOrder = 4; A.add(an, d); A.visible = false; this.sc.add(A);
  },

  /* ── Le film du volcan : la caméra plonge, la terre gronde, puis tout saute ── */
  filmer() {
    if (this.film || !this.pret || this.fixe) return false; this.montrerCible(''); this.suivie = null; this.elan = 0; this.serre = this.serreV = 1; this.vers.set(0, 0, 0); this.versV.set(0, 0, 0); const o = this.cam.position.clone().add(this.place[this.actif]), c = this.vL.clone();
    this.lieu = VOLCAN; this.tr = null; this.migrer(VOLCAN); const P = this.place[VOLCAN], L = this.vueDe(VOLCAN, this.vE), fin = this.vE.sub(P);
    this.film = { t: 0, n: 0, l: [[0, o.sub(P).toArray(), c.sub(P).toArray()], ...PLANS, [FIN, [fin.x, fin.y + L * 0.45, fin.z + L * 0.88], fin.toArray()]] }; if (this.erup) this.erup.t = 60; return true;
  },
  couperFilm() { const F = this.film; if (F && F.t < 7.2) { F.t = 7.2; F.n = COUPS.length; } },
  /* Une image du film : passe par chaque plan sans à-coup (courbe d'Hermite), secoue, et fait cracher le volcan */
  tourner(dt) {
    const F = this.film, l = F.l; F.t = Math.min(FIN, F.t + dt); while (F.n < COUPS.length && F.t >= COUPS[F.n][0]) this.eruption(COUPS[F.n++][1]);
    let i = 0; while (i < l.length - 2 && F.t > l[i + 1][0]) i++; const a = l[i], b = l[i + 1], d = b[0] - a[0], u = (F.t - a[0]) / d, pente = (j, q, z) => { const p = l[j - 1], n = l[j + 1]; return p && n ? (n[q][z] - p[q][z]) / (n[0] - p[0]) : 0; }, h = (q, z) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[q][z] + (u3 - 2 * u2 + u) * d * pente(i, q, z) + (3 * u2 - 2 * u3) * b[q][z] + (u3 - u2) * d * pente(i + 1, q, z); };
    const o = this.cam.position.set(h(1, 0), h(1, 1), h(1, 2)), L = this.regard.set(h(2, 0), h(2, 1), h(2, 2)), dist = o.distanceTo(L), gronde = lisser(1, 4, F.t) * lisser(8.4, 7, F.t) * 0.5 + (this.secousse || 0) * 0.9; this.reveiller(F.t > 3.2 || this.eveilV > 0.5); o.x += Math.sin(this.t * 47) * gronde * 0.09; o.y += Math.sin(this.t * 59 + 1) * gronde * 0.075; this.secousse = (this.secousse || 0) * Math.exp(-dt * 3); this.cam.lookAt(L); this.vL.copy(L).add(this.place[VOLCAN]); this.dReel = dist; this.carte = Math.max(0, Math.min(1, Math.log(dist / this.dist) / Math.log(this.dm / this.dist))); this.cadrer(); this.semer(dt);
    if (F.t >= FIN) { this.film = null; this.carte = 0; if (this.erup) this.erup.t = 2.5; this.port.finFilm(); }
  },
});
