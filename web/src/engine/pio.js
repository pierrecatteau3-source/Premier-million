import { HASARD, fondre } from './rendu.js';

/* ───────── Pio ───────── */
function meche(T, pts, large, plat, base) {
  const co = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), N = 14, M = 9, pos = [], uv = [], idx = [], P = new T.Vector3(), D = new T.Vector3(), O = new T.Vector3(), S = new T.Vector3();
  for (let i = 0; i <= N; i++) {
    const t = i / N; co.getPoint(t, P); co.getTangent(t, D); O.copy(P).addScaledVector(D, -P.dot(D)).normalize(); S.crossVectors(D, O).normalize(); const r = large * Math.pow(Math.max(0, Math.sin(Math.PI * ((base || 0.1) + (1 - (base || 0.1)) * t))), 0.7);
    for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r * plat; pos.push(P.x + S.x * c + O.x * s, P.y + S.y * c + O.y * s, P.z + S.z * c + O.z * s); uv.push(j / M, t); if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* Le visage est peint sur la sphère de la tête : 2048 × 1024, le nez au point (512, 512). */
function peindreVisage(x, W, humeur, h) {
  const k = W / 2048; x.setTransform(k, 0, 0, k, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round';
  const halo = (cx, cy, r, c) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  x.fillStyle = '#e2a47b'; x.fillRect(0, 0, 2048, 1024);
  halo(512, 400, 330, 'rgba(255,208,168,.6)'); halo(512, 560, 120, 'rgba(255,205,165,.45)');
  [-1, 1].forEach((c) => { halo(512 + c * 205, 590, 125, 'rgba(222,96,72,.34)'); halo(512 + c * 122, 478, 100, 'rgba(140,70,42,.3)'); halo(512 + c * 40, 545, 46, 'rgba(150,78,48,.22)'); });
  halo(512, 590, 60, 'rgba(110,50,30,.42)');
  for (let i = 0; i < 2600; i++) { x.fillStyle = h() > 0.5 ? 'rgba(255,225,195,.10)' : 'rgba(150,80,50,.09)'; x.fillRect(90 + h() * 850, 300 + h() * 560, 3, 3); }
  /* cheveux peints : tempes, nuque et dessus du crâne */
  const poil = (px, py, a, l, c, e) => { x.strokeStyle = c; x.lineWidth = e; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); };
  x.fillStyle = '#15100e'; x.shadowColor = '#15100e'; x.shadowBlur = 26 * k;
  x.beginPath(); x.moveTo(-60, -40); x.lineTo(2110, -40); x.lineTo(2110, 660); x.quadraticCurveTo(1540, 700, 1010, 640); x.lineTo(990, 560); x.lineTo(912, 560); x.quadraticCurveTo(905, 420, 850, 352); x.quadraticCurveTo(700, 300, 512, 312); x.quadraticCurveTo(320, 300, 174, 352); x.quadraticCurveTo(118, 420, 112, 560); x.lineTo(34, 560); x.lineTo(14, 640); x.lineTo(-60, 660); x.closePath(); x.fill(); x.shadowBlur = 0;
  for (let i = 0; i < 1500; i++) { const px = 950 + h() * 1130; poil(px % 2048, 330 + h() * 300, 1.4 + h() * 0.4, 26, h() > 0.7 ? 'rgba(96,80,70,.5)' : 'rgba(8,5,4,.6)', 3); }
  /* barbe courte */
  const barbe = new Path2D(); barbe.moveTo(84, 470); barbe.bezierCurveTo(122, 580, 170, 690, 296, 690); barbe.bezierCurveTo(366, 690, 372, 622, 424, 603); barbe.quadraticCurveTo(470, 578, 512, 594); barbe.quadraticCurveTo(554, 578, 600, 603); barbe.bezierCurveTo(652, 622, 658, 690, 728, 690); barbe.bezierCurveTo(854, 690, 902, 580, 940, 470); barbe.lineTo(1000, 640); barbe.quadraticCurveTo(860, 850, 512, 872); barbe.quadraticCurveTo(164, 850, 24, 640); barbe.closePath();
  x.shadowColor = 'rgba(70,42,30,.8)'; x.shadowBlur = 34 * k; x.fillStyle = 'rgba(74,46,33,.5)'; x.fill(barbe); x.shadowBlur = 0;
  for (let i = 0; i < 7000; i++) { const px = 20 + h() * 984, py = 460 + h() * 410; if (!x.isPointInPath(barbe, px * k, py * k)) continue; const a = Math.PI / 2 + (px - 512) / 900 + (h() - 0.5) * 0.7; poil(px, py, a, 7 + h() * 10, h() > 0.76 ? 'rgba(176,122,88,.5)' : 'rgba(26,15,11,.56)', 2.3); }
  /* bouche */
  const B = { sourire: [84, 640, 660, 704], parle: [60, 642, 650, 730], inquiet: [56, 684, 654, 690], joie: [100, 630, 656, 736], clin: [84, 640, 660, 704] }[humeur], bo = new Path2D(), by = B[1];
  halo(512, by + 30, 135, 'rgba(226,150,112,.55)');
  bo.moveTo(512 - B[0], by); bo.quadraticCurveTo(512, 2 * B[2] - by, 512 + B[0], by); bo.bezierCurveTo(512 + B[0] * 0.72, B[3] + 12, 512 - B[0] * 0.72, B[3] + 12, 512 - B[0], by); bo.closePath();
  x.strokeStyle = '#b9604a'; x.lineWidth = 17; x.stroke(bo); x.fillStyle = '#4b1712'; x.fill(bo);
  x.save(); x.clip(bo);
  if (humeur === 'inquiet') { x.fillStyle = '#fff7ea'; x.fillRect(440, 640, 150, 70); x.strokeStyle = 'rgba(110,60,50,.6)'; x.lineWidth = 5; x.beginPath(); x.moveTo(440, 680); x.lineTo(590, 680); x.stroke(); }
  else {
    if (humeur !== 'sourire' && humeur !== 'clin') { x.fillStyle = '#d0665a'; x.beginPath(); x.ellipse(512, B[3] + 8, B[0] * 0.62, 30, 0, 0, 7); x.fill(); }
    x.fillStyle = '#fff9ee'; x.beginPath(); x.moveTo(512 - B[0], by - 20); x.lineTo(512 + B[0], by - 20); x.lineTo(512 + B[0], by); const bas = humeur === 'sourire' || humeur === 'clin' ? B[3] - 6 : B[2] + 24; x.quadraticCurveTo(512, 2 * bas - by, 512 - B[0], by); x.fill();
  }
  x.strokeStyle = 'rgba(150,110,90,.2)'; x.lineWidth = 2.5; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(512 + i * 20, by - 10); x.lineTo(512 + i * 19, B[3] - 6); x.stroke(); } x.restore();
  x.strokeStyle = 'rgba(70,32,22,.85)'; x.lineWidth = 7; [-1, 1].forEach((c) => { x.beginPath(); x.moveTo(512 + c * (B[0] - 2), by); x.quadraticCurveTo(512 + c * (B[0] + 13), by - 3, 512 + c * (B[0] + 16), by - 13); x.stroke(); });
  x.strokeStyle = 'rgba(255,190,160,.5)'; x.lineWidth = 5; x.beginPath(); x.moveTo(474, B[3] + 15); x.quadraticCurveTo(512, B[3] + 21, 550, B[3] + 15); x.stroke();
  /* yeux et sourcils */
  const ferme = humeur === 'clin' || humeur === 'joie';
  [-1, 1].forEach((c) => {
    x.save(); x.translate(512 + c * 122, 500); x.scale(c, 1); const haut = () => { x.moveTo(-56, 10); x.bezierCurveTo(-38, -40, 26, -50, 60, -6); };
    if (ferme) { x.strokeStyle = '#20110b'; x.lineWidth = 12; x.beginPath(); x.moveTo(-54, 12); if (humeur === 'joie') x.quadraticCurveTo(0, -42, 56, 8); else x.quadraticCurveTo(0, 34, 58, 2); x.stroke(); }
    else {
      const o = new Path2D(); o.moveTo(-56, 10); o.bezierCurveTo(-38, -40, 26, -50, 60, -6); o.bezierCurveTo(40, 32, -24, 38, -56, 10); o.closePath(); x.fillStyle = '#fffaf1'; x.fill(o); x.save(); x.clip(o);
      const iy = humeur === 'inquiet' ? -8 : -3, ir = humeur === 'inquiet' ? 24 : 31, g = x.createRadialGradient(0, iy + 10, 3, 0, iy, ir); g.addColorStop(0, '#b87a3c'); g.addColorStop(0.62, '#6e3f1c'); g.addColorStop(1, '#2c160a'); x.fillStyle = g; x.beginPath(); x.arc(0, iy, ir, 0, 7); x.fill(); x.fillStyle = '#0e0705'; x.beginPath(); x.arc(0, iy, ir * 0.5, 0, 7); x.fill();
      x.strokeStyle = 'rgba(70,36,24,.38)'; x.lineWidth = 20; x.beginPath(); haut(); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(-10 * c, iy - 11, 9, 0, 7); x.fill(); x.fillStyle = 'rgba(255,240,215,.8)'; x.beginPath(); x.arc(10 * c, iy + 11, 4.5, 0, 7); x.fill(); x.restore();
      x.strokeStyle = '#1b0e09'; x.lineWidth = 11; x.beginPath(); haut(); x.lineTo(68, -12); x.stroke(); x.strokeStyle = 'rgba(130,66,42,.55)'; x.lineWidth = 4.5; x.beginPath(); x.moveTo(-44, -26); x.bezierCurveTo(-22, -60, 28, -66, 62, -28); x.stroke(); x.beginPath(); x.moveTo(-40, 26); x.quadraticCurveTo(4, 46, 48, 20); x.stroke();
    }
    const d = humeur === 'inquiet' ? [-116, -74] : humeur === 'joie' ? [-100, -104] : [-80, -92];
    const so = new Path2D(); so.moveTo(-76, d[0] - 6); so.quadraticCurveTo(10, d[1] - 36, 84, d[1] + 22); so.quadraticCurveTo(14, d[1] - 6, -72, d[0] + 26); so.closePath(); x.fillStyle = '#17100d'; x.strokeStyle = '#17100d'; x.lineWidth = 7; x.fill(so); x.stroke(so);
    for (let i = 0; i < 90; i++) { const u = h(), px = -74 + u * 152, py = d[0] + (d[1] - d[0]) * u + 4 - Math.sin(u * 3.1) * 12 + (h() - 0.5) * 22; poil(px, py, -0.5 + u * 0.7, 16, h() > 0.6 ? 'rgba(90,66,54,.6)' : 'rgba(10,6,5,.8)', 2.6); }
    x.restore();
  });
}
class Pio {
  constructor(at, res) {
    const T = at.T, g = this.groupe = new T.Group(), L = (c, o) => at.lisse(c, o), corps = this.corps = new T.Group(); g.add(corps);
    const P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || corps), S = (r) => new T.SphereGeometry(r, 24, 18), h = () => at.h();
    /* matières */
    const maille = (x, w, H) => { x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, w, H); x.lineCap = 'round'; for (let j = 0; j < 58; j++) for (let i = 0; i < 52; i++) { const X = (i + 0.5) * w / 52, Y = (j + 0.5) * H / 58; x.lineWidth = 4; x.strokeStyle = '#e8e8e8'; x.beginPath(); x.moveTo(X - 3.6, Y - 4); x.lineTo(X, Y + 3); x.lineTo(X + 3.6, Y - 4); x.stroke(); } }, tissu = (f) => at.trio(512, 512, (x, w, H) => { x.fillStyle = '#a7a9ae'; x.fillRect(0, 0, w, H); at.grain(x, w, H, 15000, ['rgba(226,228,232,.34)', 'rgba(96,99,106,.3)', 'rgba(150,152,158,.5)'], 3, 11, 1.2); if (f) f(x, w, H); }, { haut: maille, force: 2.6, bruit: 0.18, grainC: 0.1, rug: [0.82, 1] });
    const cote = at.trio(64, 64, (x) => { x.fillStyle = '#9c9ea4'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(70,72,78,.65)'; x.fillRect(i * 8, 0, 3, 64); x.fillStyle = 'rgba(232,234,238,.35)'; x.fillRect(i * 8 + 4, 0, 2, 64); } }, { force: 3, rx: 7, rug: [0.8, 1] });
    const plis = (x, w, H) => { x.lineCap = 'round'; [[0.28, 0.72, 0.42, 0.86], [0.72, 0.72, 0.58, 0.86], [0.32, 0.55, 0.24, 0.8], [0.68, 0.55, 0.76, 0.8], [0.44, 0.9, 0.56, 0.9]].forEach((a) => { x.shadowColor = 'rgba(58,60,68,.8)'; x.shadowBlur = 14; x.strokeStyle = 'rgba(70,72,80,.38)'; x.lineWidth = 7; x.beginPath(); x.moveTo(a[0] * w, a[1] * H); x.quadraticCurveTo((a[0] + a[2]) / 2 * w, (a[1] + 0.09) * H, a[2] * w, a[3] * H); x.stroke(); x.shadowColor = 'rgba(240,242,246,.7)'; x.strokeStyle = 'rgba(238,240,244,.2)'; x.lineWidth = 5; x.beginPath(); x.moveTo(a[0] * w, a[1] * H - 13); x.quadraticCurveTo((a[0] + a[2]) / 2 * w, (a[1] + 0.09) * H - 13, a[2] * w, a[3] * H - 13); x.stroke(); }); x.shadowBlur = 0; };
    const pull = L(0xffffff, tissu((x, w, H) => { plis(x, w, H); const ex = w * 0.565, ey = H * 0.4; x.fillStyle = '#c8943a'; x.beginPath(); x.ellipse(ex, ey, 21, 36, 0, 0, 7); x.fill(); x.strokeStyle = '#fbe3a0'; x.lineWidth = 3; x.stroke(); x.save(); x.translate(ex, ey); x.scale(0.58, 1); x.strokeStyle = '#3a240e'; x.lineWidth = 6.5; x.beginPath(); x.arc(3, 0, 16, 0.85, 5.43); x.stroke(); x.beginPath(); x.moveTo(-21, -5); x.lineTo(5, -5); x.moveTo(-21, 6); x.lineTo(3, 6); x.stroke(); x.restore(); }));
    const manche = L(0xffffff, tissu((x, w, H) => { [0.4, 0.55, 0.72].forEach((v, i) => { x.shadowColor = 'rgba(52,54,62,.8)'; x.shadowBlur = 12; x.strokeStyle = 'rgba(66,68,76,.42)'; x.lineWidth = 8; x.beginPath(); x.moveTo(0, v * H); x.bezierCurveTo(w * 0.3, (v + 0.06) * H, w * 0.6, (v - 0.05) * H, w, (v + 0.02 * i) * H); x.stroke(); }); x.shadowBlur = 0; })), bord = L(0xffffff, cote);
    const pant = L(0xffffff, at.trio(256, 256, (x, w, H) => { x.fillStyle = '#2b292b'; x.fillRect(0, 0, w, H); x.strokeStyle = 'rgba(120,114,112,.17)'; x.lineWidth = 1; for (let i = -64; i < 64; i++) { x.beginPath(); x.moveTo(i * 5, 0); x.lineTo(i * 5 + H, H); x.stroke(); } x.fillStyle = 'rgba(176,168,162,.36)'; x.fillRect(126, 0, 3, H); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(130, 0, 5, H); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 5; [180, 206, 228].forEach((y) => { x.beginPath(); x.moveTo(70, y); x.quadraticCurveTo(128, y + 14, 190, y - 3); x.stroke(); }); }, { force: 2.2, rug: [0.68, 0.95] }));
    const peau = at.translucide(L(0xe2a47b, { roughness: 0.55 }), 0.2, 0.07, 0.04), cuir = L(0xffffff, at.trio(128, 128, (x) => { x.fillStyle = '#f4f0e8'; x.fillRect(0, 0, 128, 128); }, { force: 3, bruit: 1, ech: 2, grainC: 0.03, rug: [0.32, 0.6] })), gomme = L(0xb0702f, { roughness: 0.8 }), lacet = L(0xd9d4ca, { roughness: 0.9 });
    /* jambes et baskets */
    [-1, 1].forEach((c) => {
      P(new T.CylinderGeometry(0.092, 0.076, 0.34, 20, 1, false, Math.PI), pant, c * 0.092, 0.25, 0); P(new T.CylinderGeometry(0.077, 0.084, 0.03, 20), pant, c * 0.092, 0.085, 0);
      const b = new T.Group(); b.position.set(c * 0.097, 0, 0.035); b.rotation.y = c * 0.16; corps.add(b);
      P(new T.CylinderGeometry(0.088, 0.092, 0.036, 24), gomme, 0, 0.018, 0, b).scale.set(0.92, 1, 1.5); P(new T.CylinderGeometry(0.087, 0.087, 0.012, 24), cuir, 0, 0.041, 0, b).scale.set(0.92, 1, 1.49);
      P(S(0.086), cuir, 0, 0.055, 0.004, b).scale.set(0.9, 0.66, 1.44); const la = P(S(0.045), cuir, 0, 0.098, 0.018, b); la.scale.set(0.85, 0.5, 1.2); la.rotation.x = 0.35;
      [0.04, 0.062, 0.084].forEach((z, i) => { const l = P(new T.CapsuleGeometry(0.0062, 0.052, 3, 6), lacet, 0, 0.112 - i * 0.0085, z, b); l.rotation.z = Math.PI / 2 + (i % 2 ? 0.2 : -0.2); });
    });
    P(S(0.168), pant, 0, 0.4, 0).scale.set(1.06, 0.62, 0.8);
    /* sweat */
    const buste = P(new T.LatheGeometry([[0.03, 0.375], [0.178, 0.375], [0.196, 0.41], [0.207, 0.46], [0.208, 0.53], [0.206, 0.61], [0.204, 0.68], [0.192, 0.735], [0.158, 0.782], [0.104, 0.813], [0.07, 0.822]].map((p) => new T.Vector2(p[0], p[1])), 44, Math.PI), pull, 0, 0, 0); buste.scale.z = 0.8;
    const our = P(new T.CylinderGeometry(0.202, 0.186, 0.052, 40, 1, true), bord, 0, 0.388, 0); our.scale.z = 0.8;
    const col = P(new T.TorusGeometry(0.093, 0.0175, 10, 36), bord, 0, 0.817, 0.004); col.rotation.x = Math.PI / 2 + 0.1; col.scale.y = 0.88; P(new T.CylinderGeometry(0.076, 0.084, 0.12, 20), peau, 0, 0.85, 0);
    this.bras = [-1, 1].map((c) => {
      const b = new T.Group(); b.position.set(c * 0.17, 0.716, 0); corps.add(b); const m = P(new T.CapsuleGeometry(0.07, 0.185, 8, 18), manche, c * 0.03, -0.115, 0, b); m.rotation.z = c * 0.17; m.scale.z = 0.95;
      const p = P(new T.CylinderGeometry(0.06, 0.055, 0.05, 20), bord, c * 0.054, -0.256, 0, b); p.rotation.z = c * 0.17; const ma = new T.Group(); ma.position.set(c * 0.062, -0.306, 0.004); ma.rotation.z = c * 0.17; b.add(ma);
      P(S(0.047), peau, 0, 0, 0, ma).scale.set(0.78, 1, 0.92); [-1.5, -0.5, 0.5, 1.5].forEach((f) => { P(new T.CapsuleGeometry(0.0128, 0.03, 4, 8), peau, 0.002 * c, -0.048 + Math.abs(f) * 0.004, f * 0.0195, ma).rotation.x = -f * 0.05; }); const po = P(new T.CapsuleGeometry(0.0135, 0.026, 4, 8), peau, -c * 0.026, -0.016, 0.034, ma); po.rotation.set(-0.5, 0, c * 0.3); return b;
    });
    /* tête */
    const tete = this.tete = new T.Group(); tete.position.y = 1.09; corps.add(tete);
    const gt = new T.SphereGeometry(0.27, 48, 36), pt = gt.attributes.position; for (let i = 0; i < pt.count; i++) { let X = pt.getX(i), y = pt.getY(i), z = pt.getZ(i); const u = y / 0.27, b = Math.max(0, -u); X *= 1 - 0.2 * b * b; z *= 1 - 0.1 * b * b; if (z > 0) z += 0.014 * Math.exp(-((u + 0.78) * (u + 0.78)) * 14); y *= u < 0 ? 1.07 : 1; pt.setXYZ(i, X * 0.94, y, z * 0.95); } gt.computeVertexNormals();
    this.faces = {}; ['sourire', 'parle', 'inquiet', 'joie', 'clin'].forEach((n) => { this.faces[n] = at.tex(res, res / 2, (x) => { let i = 7; peindreVisage(x, res, n, () => HASARD(i++)); }); });
    const zone = (x, f) => { x.save(); x.scale(0.5, 0.5); x.fillStyle = f; x.beginPath(); x.moveTo(-60, -40); x.lineTo(2110, -40); x.lineTo(2110, 660); x.quadraticCurveTo(1540, 700, 1010, 640); x.lineTo(990, 560); x.lineTo(912, 560); x.quadraticCurveTo(905, 420, 850, 352); x.quadraticCurveTo(700, 300, 512, 312); x.quadraticCurveTo(320, 300, 174, 352); x.quadraticCurveTo(118, 420, 112, 560); x.lineTo(-60, 660); x.closePath(); x.fill(); x.restore(); }, traits = (x, n, x0, x1, y0, y1, a, l) => { for (let i = 0; i < n; i++) { const px = x0 + h() * (x1 - x0), py = y0 + h() * (y1 - y0), an = a + (h() - 0.5) * 0.6; x.strokeStyle = h() > 0.5 ? 'rgba(235,235,235,.6)' : 'rgba(40,40,40,.6)'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke(); } };
    /* visage : pores, poils de barbe et brillance différente du front, du nez et de la barbe */
    const relief = at.trio(1024, 512, (x, w, H) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, H); }, { force: 1.3, bruit: 0.1, haut: (x, w, H) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, H); at.grain(x, w, H, 9000, ['rgba(60,60,60,.3)', 'rgba(210,210,210,.25)'], 1, 2, 1.2); traits(x, 1500, 20, 492, 318, 425, Math.PI / 2, 5); traits(x, 1600, 480, 1024, 150, 330, 1.5, 12); }, brille: (x, w, H) => { x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, w, H); const l = (a, b, r, c) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }; l(256, 200, 90, 'rgba(92,92,92,.9)'); l(256, 262, 34, 'rgba(80,80,80,.9)'); l(256, 385, 190, 'rgba(210,210,210,.75)'); zone(x, '#7a7a7a'); } });
    this.peauTete = at.translucide(L(0xffffff, { map: this.faces.sourire, normalMap: relief.normalMap, roughnessMap: relief.roughnessMap, roughness: 1 }), 0.16, 0.06, 0.035); P(gt, this.peauTete, 0, 0, 0, tete); this.humeur = 'sourire';
    const oreille = at.translucide(L(0xcf8a62, { roughness: 0.6 }), 0.6, 0.16, 0.08); [-1, 1].forEach((c) => { const o = P(S(0.054), peau, c * 0.254, -0.012, -0.012, tete); o.scale.set(0.42, 1.08, 0.74); o.rotation.y = c * 0.35; P(S(0.034), oreille, c * 0.269, -0.008, 0.004, tete).scale.set(0.4, 1.1, 0.7); });
    P(S(0.032), peau, 0, -0.052, 0.259, tete).scale.set(1.02, 0.82, 0.95); [-1, 1].forEach((c) => P(S(0.0185), peau, c * 0.024, -0.058, 0.25, tete).scale.set(1, 0.82, 1)); const ar = P(new T.CapsuleGeometry(0.0155, 0.055, 6, 10), peau, 0, -0.008, 0.25, tete); ar.rotation.x = -0.24;
    /* cheveux */
    const fibre = at.trio(256, 256, (x, w, H) => { x.fillStyle = '#110d0c'; x.fillRect(0, 0, w, H); for (let i = 0; i < 240; i++) { const X = h() * w, v = h(); x.strokeStyle = v > 0.72 ? 'rgba(104,90,82,.36)' : v > 0.4 ? 'rgba(48,39,36,.5)' : 'rgba(5,3,3,.65)'; x.lineWidth = 1 + h() * 2.4; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + h() * 12 - 6, H * 0.3, X + h() * 12 - 6, H * 0.6, X + h() * 16 - 8, H); x.stroke(); } const l = x.createLinearGradient(0, H * 0.3, 0, H * 0.72); l.addColorStop(0, 'rgba(190,164,146,0)'); l.addColorStop(0.5, 'rgba(180,160,150,.17)'); l.addColorStop(1, 'rgba(190,164,146,0)'); x.fillStyle = l; x.fillRect(0, 0, w, H); }, { force: 4.5, bruit: 0.12, grainC: 0.05, rug: [0.3, 0.52] });
    const chev = L(0xffffff, fibre), R = Math.PI / 180, sp = (la, lo, r) => [r * Math.cos(la * R) * Math.sin(lo * R), r * Math.sin(la * R), r * Math.cos(la * R) * Math.cos(lo * R)];
    const cal = P(new T.SphereGeometry(0.278, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.4), chev, 0, 0.004, -0.012, tete); cal.rotation.x = -0.32;
    this.meches = new T.Group(); tete.add(this.meches); const M = (pts, l, p, b) => P(meche(T, pts, l, p || 0.5, b), chev, 0, 0, 0, this.meches);
    for (let i = 0; i < 9; i++) { const a = -58 + i * 14, j = h() * 7, v = 0.022 * Math.sin(i * 2.1), u = Math.cos((i - 4.6) * 0.36) * 0.035; M([sp(38 + j * 0.5 + (i % 2) * 3, a, 0.258), sp(47, a - 2, 0.318 + v), sp(60, a + 8 + j, 0.352 + v + u), sp(76, a + 40, 0.364 + v + u), sp(72 - j, a + 96, 0.352)], 0.058 + h() * 0.016, 0.55, 0.05); }
    for (let i = 0; i < 5; i++) { const a = -34 + i * 17, v = h() * 0.02; M([sp(44, a, 0.262), sp(53, a + 6, 0.335 + v), sp(64, a + 26, 0.376 + v), sp(66, a + 62, 0.384 + v)], 0.044, 0.5, 0.05); }
    for (let i = 0; i < 7; i++) { const a = -84 + i * 27, j = h() * 8; M([sp(56, a, 0.27), sp(73, a + 8, 0.345), sp(83, a + 55, 0.366), sp(70 - j, a + 118, 0.348)], 0.078, 0.5); }
    for (let i = 0; i < 11; i++) { const a = 98 + i * 16.4; M([sp(66, a, 0.27), sp(44, a + 3, 0.312), sp(20, a + 8, 0.312), sp(-6 - h() * 12, a + 11, 0.288 + h() * 0.02)], 0.07, 0.46); }
    [-1, 1].forEach((c) => { for (let i = 0; i < 4; i++) { const a = c * (62 + i * 15); M([sp(50, a, 0.268), sp(35, a + c * 3, 0.302), sp(19, a + c * 6, 0.299), sp(4 + i * 2, a + c * 5, 0.272)], 0.05, 0.42); } });
    M([sp(52, 22, 0.33), sp(45, 31, 0.344), sp(32, 34, 0.322), sp(21, 29, 0.298)], 0.021, 0.6); M([sp(60, -34, 0.33), sp(64, -52, 0.366), sp(56, -70, 0.374), sp(44, -80, 0.372)], 0.032, 0.6); M([sp(64, 62, 0.33), sp(60, 78, 0.362), sp(48, 90, 0.376), sp(37, 95, 0.384)], 0.034, 0.6); M([sp(78, 30, 0.34), sp(80, 80, 0.38), sp(68, 104, 0.4), sp(57, 108, 0.408)], 0.03, 0.6);
    /* casque doré */
    const casque = this.casque = new T.Group(); casque.visible = false; casque.position.y = 0.03; casque.rotation.x = -0.2; tete.add(casque); const or = L(0xffcf4a, { metalness: 0.5, roughness: 0.26, emissive: 0x9a6210, emissiveIntensity: 0.25 });
    P(new T.SphereGeometry(0.302, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), or, 0, 0.098, -0.008, casque); P(new T.CylinderGeometry(0.352, 0.36, 0.028, 36), or, 0, 0.102, 0.03, casque).scale.z = 1.07; const cre = P(new T.TorusGeometry(0.296, 0.028, 10, 28, Math.PI), or, 0, 0.106, -0.008, casque); cre.rotation.y = Math.PI / 2; tete.userData.vivant = casque.userData.vivant = this.meches.userData.vivant = true; const ec = P(new T.CylinderGeometry(0.062, 0.062, 0.02, 24), L(0xfff0c2, { metalness: 0.3, roughness: 0.3 }), 0, 0.23, 0.268, casque); ec.rotation.x = Math.PI / 2 - 0.45; this.bras.forEach((b) => { b.userData.vivant = true; });
    [corps, tete, casque, this.meches].concat(this.bras).forEach((q) => fondre(T, q)); this.mats = { pull: pull, manche: manche, bord: bord, cuir: cuir, gomme: gomme, lacet: lacet }; this.pose = ''; this.lev = 0; this.pieces = []; corps.traverse((o) => { if (o.isMesh) Object.keys(this.mats).forEach((k) => { if (o.material === this.mats[k]) this.pieces.push([o, k]); }); });
  }
  prendre(n) { if (n === this.humeur) return; this.humeur = n; this.peauTete.map = this.faces[n]; }
  /* Change l'étoffe du pull ou le cuir des chaussures ; ce qui n'est pas donné revient d'origine */
  vetir(m) { this.pieces.forEach((p) => { p[0].material = m[p[1]] || this.mats[p[1]]; }); }
  coiffer(oui) { this.casque.visible = oui; this.meches.visible = !oui; }
}

export { meche, peindreVisage, Pio };
