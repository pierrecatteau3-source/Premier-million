import { Ile } from './ile.js';

/* ───────── Le personnage vu de près : la caméra à hauteur de visage pour l'habiller, et son portrait pour l'interface ───────── */
Ile.prototype.face = Ile.prototype.faceV = 0;
Object.assign(Ile.prototype, {
  /* serre : 0,27 pour le visage, 0,5 pour le voir en entier. null : la caméra remonte */
  regarder(serre) { this.faceV = serre ? 1 : 0; if (serre) { this.route = []; if (this.actif === 3) this.partir(0, -0.35, null); this.approcher('pio', serre); } else this.dezoomer(); },
  /* Une image carrée de son visage, sur fond transparent. Il pose dans la scène même : mêmes lumières, mêmes matières, rien à recompiler */
  portrait(px) {
    const T = this.T, gl = this.rendu, P = this.pio, N = px || 192, O = this.pose2 || (this.pose2 = { cam: new T.PerspectiveCamera(24, 1, 0.1, 30), rt: null, c: new T.Color() }), v = this.v1, w = this.v2, q = this.q; O.cam.layers.set(1);
    if (!O.rt || O.rt.width !== N * 2) { if (O.rt) O.rt.dispose(); O.rt = new T.WebGLRenderTarget(N * 2, N * 2, { type: T.HalfFloatType, samples: 4 }); } P.groupe.traverse((o) => o.layers.enable(1)); this.sc.traverse((o) => { if (o.isLight) o.layers.enable(1); });
    const h = P.humeur, r = [P.groupe.rotation.x, P.tete.rotation.x, P.tete.rotation.z]; P.prendre('sourire'); P.tete.rotation.x = P.tete.rotation.z = 0; P.groupe.updateWorldMatrix(true, true); P.tete.getWorldPosition(v); P.groupe.getWorldQuaternion(q); const s = P.groupe.getWorldScale(w).x; v.y += 0.05 * s; O.cam.position.set(0.3, 0.06, 1).normalize().multiplyScalar(2.5 * s).applyQuaternion(q).add(v); O.cam.lookAt(v); O.cam.updateMatrixWorld();
    const a = gl.getClearAlpha(), ombre = gl.shadowMap.autoUpdate; gl.getClearColor(O.c); gl.setClearColor(0, 0); gl.shadowMap.autoUpdate = false; gl.setRenderTarget(O.rt); gl.clear(); gl.render(this.sc, O.cam); const M = N * 2, d = new Uint16Array(M * M * 4); gl.readRenderTargetPixels(O.rt, 0, 0, M, M, d); gl.setRenderTarget(null); gl.setClearColor(O.c, a); gl.shadowMap.autoUpdate = ombre; P.prendre(h); P.tete.rotation.x = r[1]; P.tete.rotation.z = r[2];
    const t = document.createElement('canvas'), x = t.getContext('2d'); t.width = t.height = M; const im = x.createImageData(M, M), f = T.DataUtils.fromHalfFloat; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const e = ((M - 1 - j) * M + i) * 4, k = (j * M + i) * 4, A = Math.min(1, f(d[e + 3])); for (let c = 0; c < 3; c++) { const l = A ? f(d[e + c]) / A * 1.35 : 0, m = l * (1 + l / 5) / (1 + l * 0.55); im.data[k + c] = 255 * Math.pow(Math.min(1, m), 1 / 2.2); } im.data[k + 3] = A * 255; } x.putImageData(im, 0, 0);
    const z = document.createElement('canvas'); z.width = z.height = N; const y = z.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(t, 0, 0, N, N); return z.toDataURL('image/png');
  },
});
