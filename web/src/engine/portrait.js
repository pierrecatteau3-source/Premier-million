import { Ile } from './ile.js';

/* ───────── Le personnage vu de près : la caméra à hauteur de visage pour l'habiller, et son portrait pour l'interface ───────── */
Ile.prototype.face = Ile.prototype.faceV = 0;
/* Les poses d'un combat. corps, tete : penchés en avant ; jambes, bras : avant puis arrière ; ecart : bras ouverts ; plie : genoux fléchis */
const POSES = {
  garde: { humeur: 'parle', corps: 0.14, tete: -0.06, jambes: [-0.42, 0.4], bras: [-1.5, -1.05], ecart: -0.16, plie: 0.02 },
  garde2: { humeur: 'parle', corps: 0.2, tete: -0.1, jambes: [-0.5, 0.48], bras: [-1.32, -1.28], ecart: -0.1, plie: 0.05 },
  gagne: { humeur: 'joie', corps: -0.08, tete: -0.14, jambes: [-0.12, 0.12], bras: [-2.85, -2.85], ecart: 0.35, plie: 0 },
  perd: { humeur: 'inquiet', corps: 0.34, tete: 0.42, jambes: [-0.16, 0.1], bras: [-0.5, -0.42], ecart: 0.04, plie: 0.02 },
};
Object.assign(Ile.prototype, {
  /* serre : 0,27 pour le visage, 0,5 pour le voir en entier. null : la caméra remonte */
  regarder(serre) { this.faceV = serre ? 1 : 0; if (serre) { this.route = []; if (this.actif === 3) this.partir(0, -0.35, null); this.approcher('pio', serre); } else this.dezoomer(); },
  /* Une image carrée de son visage, sur fond transparent */
  portrait(px, haut) {
    const N = px || 192, P = this.pio, v = this.v1, h = P.humeur, r = [P.tete.rotation.x, P.tete.rotation.z]; P.prendre('sourire'); P.tete.rotation.x = P.tete.rotation.z = 0; P.groupe.updateWorldMatrix(true, true); P.tete.getWorldPosition(v);
    const s = P.groupe.getWorldScale(this.v2).x; v.y += (haut ? 0.2 : 0.05) * s; const t = this.tirer(N * 2, N * 2, v, [0.3, 0.06, 1], (haut ? 3.7 : 2.5) * s); P.prendre(h); P.tete.rotation.x = r[0]; P.tete.rotation.z = r[1];
    const z = document.createElement('canvas'); z.width = z.height = N; const y = z.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(t, 0, 0, N, N); return z.toDataURL('image/png');
  },
  /* Le personnage en pied, comme dans un jeu de combat. cote : -1 à gauche, tourné vers la droite ; 1 à droite. pose : un nom de POSES */
  lutteur(pose, cote, l, h, haut) {
    const P = this.pio, A = POSES[pose], m = [P.corps, P.tete, ...P.jambes, ...P.bras], r = m.map((o) => o.rotation.toArray()), y = P.corps.position.y, H = P.humeur; P.prendre(A.humeur);
    /* le bras et la jambe d'attaque sont ceux du côté de l'adversaire */
    const [avant, arriere] = cote < 0 ? [1, 0] : [0, 1], tour = (o, x, z) => o.rotation.set(x, 0, z || 0); tour(P.corps, A.corps); tour(P.tete, A.tete); tour(P.jambes[avant], A.jambes[0]); tour(P.jambes[arriere], A.jambes[1]); tour(P.bras[avant], A.bras[0], (avant ? 1 : -1) * A.ecart); tour(P.bras[arriere], A.bras[1], (arriere ? 1 : -1) * A.ecart); P.corps.position.y = (P.lev || 0) - A.plie;
    P.groupe.updateWorldMatrix(true, true); const v = P.groupe.getWorldPosition(this.v1), s = P.groupe.getWorldScale(this.v2).x; v.y += (haut ? 1.0 : 0.84) * s; const t = this.tirer(l, h, v, [cote * 0.8, 0.02, 0.62], (haut ? 5.1 : 4.3) * s);
    m.forEach((o, i) => o.rotation.fromArray(r[i])); P.corps.position.y = y; P.prendre(H); return t.toDataURL('image/png');
  },
  /* Photographie le personnage seul, sur fond transparent. Il pose dans la scène même : mêmes lumières, mêmes matières, rien à recompiler.
     v : ce qu'on vise ; de : d'où l'on regarde, dans son repère */
  tirer(L, H, v, de, d) {
    const T = this.T, gl = this.rendu, P = this.pio, O = this.pose2 || (this.pose2 = { cam: new T.PerspectiveCamera(24, 1, 0.1, 30), rt: null, c: new T.Color() }), q = this.q; O.cam.layers.set(1); O.cam.aspect = L / H; O.cam.updateProjectionMatrix();
    if (!O.rt || O.rt.width !== L || O.rt.height !== H) { if (O.rt) O.rt.dispose(); O.rt = new T.WebGLRenderTarget(L, H, { type: T.HalfFloatType, samples: 4 }); } P.groupe.traverse((o) => o.layers.enable(1)); this.sc.traverse((o) => { if (o.isLight) o.layers.enable(1); });
    P.groupe.getWorldQuaternion(q); O.cam.position.set(de[0], de[1], de[2]).normalize().multiplyScalar(d).applyQuaternion(q).add(v); O.cam.lookAt(v); O.cam.updateMatrixWorld();
    const a = gl.getClearAlpha(), ombre = gl.shadowMap.autoUpdate; gl.getClearColor(O.c); gl.setClearColor(0, 0); gl.shadowMap.autoUpdate = false; gl.setRenderTarget(O.rt); gl.clear(); gl.render(this.sc, O.cam); const p = new Uint16Array(L * H * 4); gl.readRenderTargetPixels(O.rt, 0, 0, L, H, p); gl.setRenderTarget(null); gl.setClearColor(O.c, a); gl.shadowMap.autoUpdate = ombre;
    const t = document.createElement('canvas'), x = t.getContext('2d'); t.width = L; t.height = H; const im = x.createImageData(L, H), f = T.DataUtils.fromHalfFloat; for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const e = ((H - 1 - j) * L + i) * 4, k = (j * L + i) * 4, A = Math.min(1, f(p[e + 3])); for (let c = 0; c < 3; c++) { const l = A ? f(p[e + c]) / A * 1.35 : 0, m = l * (1 + l / 5) / (1 + l * 0.55); im.data[k + c] = 255 * Math.pow(Math.min(1, m), 1 / 2.2); } im.data[k + 3] = A * 255; } x.putImageData(im, 0, 0); return t;
  },
});
