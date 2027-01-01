import { CHAUVE, CRETE, LONGUE, RASE, TROIS_JOURS, barbe, bord, coiffure, masqueBarbe, matieresCheveux } from './cheveux.js';
import { HASARD, fondre } from './rendu.js';
import { AVATAR, IRIS, TEINTS, TISSUS, TOILES, TONS_CHEVEUX, avatar } from './visages.js';

/* ───────── Pio, ou celui que chacun se dessine ───────── */
const rvb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), mele = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), rgba = (c, o) => 'rgba(' + c.join() + ',' + o + ')', NOIR = [0, 0, 0];
/* Yeux : largeur, hauteur, taille de l'iris, penché, cils. Sourcils : épaisseur, montée, pente, arc */
const OEIL = [[1, 1, 1, 0, 0], [0.92, 1.3, 1.14, 0, 0], [1.04, 0.8, 1, 0.13, 0], [1.06, 0.62, 0.86, 0.04, 0], [1.02, 1.1, 1.06, 0.05, 1], [1.17, 1.34, 1.3, 0, 0]], SOURCIL = [[0.8, 0, 0, 2], [1.35, -2, 0, 0], [0.42, -4, 0, 4], [0.7, -24, 4, 12], [1.05, 2, 18, -8]];
/* Tête : menton, joues, largeur, longueur du bas du visage. Nez : largeur, hauteur, avancée */
const TETE = [[0.2, 0, 0.94, 1.07], [0.07, 0.03, 1.0, 1.0], [0.05, 0.085, 0.95, 1.05], [0.3, 0, 0.87, 1.15], [0.1, 0.14, 0.95, 1.03]], LENEZ = [[1, 1, 1], [0.74, 0.8, 0.72], [1.2, 1.25, 1.45], [1.5, 1.0, 1.05]];
/* L'écusson du sweat, cousu après la teinture */
function ecusson(x, w, H) { const ex = w * 0.565, ey = H * 0.4; x.fillStyle = '#c8943a'; x.beginPath(); x.ellipse(ex, ey, 21, 36, 0, 0, 7); x.fill(); x.strokeStyle = '#fbe3a0'; x.lineWidth = 3; x.stroke(); x.save(); x.translate(ex, ey); x.scale(0.58, 1); x.strokeStyle = '#3a240e'; x.lineWidth = 6.5; x.beginPath(); x.arc(3, 0, 16, 0.85, 5.43); x.stroke(); x.beginPath(); x.moveTo(-21, -5); x.lineTo(5, -5); x.moveTo(-21, 6); x.lineTo(3, 6); x.stroke(); x.restore(); }
/* Le visage est peint sur la sphère de la tête : 2048 × 1024, le nez au point (512, 512). */
function peindreVisage(x, W, humeur, h, a) {
  const k = W / 2048; x.setTransform(k, 0, 0, k, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round';
  const PE = rvb(TEINTS[a.teint]), clair = mele(PE, [255, 240, 215], 0.42), rose = mele(PE, [226, 72, 56], 0.55), creux = mele(PE, [60, 20, 12], 0.5), K = rvb(TONS_CHEVEUX[a.ton]), KF = mele(K, NOIR, 0.38), KC = mele(K, [255, 222, 190], 0.34);
  const halo = (cx, cy, r, c) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  x.fillStyle = TEINTS[a.teint]; x.fillRect(0, 0, 2048, 1024);
  halo(512, 400, 330, rgba(clair, 0.6)); halo(512, 560, 120, rgba(clair, 0.5));
  [-1, 1].forEach((c) => { halo(512 + c * 205, 590, a.detail === 3 ? 140 : 125, rgba(a.detail === 3 ? mele(PE, [236, 60, 70], 0.7) : rose, a.detail === 3 ? 0.72 : 0.36)); halo(512 + c * 122, 478, 100, rgba(creux, 0.3)); halo(512 + c * 40, 545, 46, rgba(creux, 0.22)); });
  halo(512, 590, 60, rgba(creux, 0.45));
  for (let i = 0; i < 2600; i++) { x.fillStyle = h() > 0.5 ? rgba(clair, 0.12) : rgba(creux, 0.1); x.fillRect(90 + h() * 850, 300 + h() * 560, 3, 3); }
  /* cheveux peints : tempes, nuque et dessus du crâne */
  const poil = (px, py, a, l, c, e) => { x.strokeStyle = c; x.lineWidth = e; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); };
  if (a.detail === 1) for (let i = 0; i < 46; i++) { const c = i % 2 ? 1 : -1, px = 512 + c * (18 + h() * 225), py = 540 + h() * 78 + Math.abs(px - 512) * 0.08; x.fillStyle = rgba(mele(PE, [120, 50, 20], 0.55), 0.5 + h() * 0.3); x.beginPath(); x.ellipse(px, py, 4 + h() * 4, 3.5 + h() * 3.5, 0, 0, 7); x.fill(); }
  const court = a.coupe === RASE || a.coupe === CRETE, H0 = (v) => 512 - v * 1024 / 180, X0 = (v) => 512 + v * 2048 / 360;
  if (a.coupe !== CHAUVE) {
    /* le cuir chevelu, vu à travers les cheveux : un ton fondu, puis des poils fins qui adoucissent la bordure */
    const zo = new Path2D(); zo.moveTo(X0(-270), -60); for (let v = -270; v <= 270; v += 5) { const w = ((v + 540) % 360) - 180; zo.lineTo(X0(v), H0(bord(w) + 2)); } zo.lineTo(X0(270), -60); zo.closePath(); const fond = mele(KF, PE, court ? 0.34 : 0.14); x.shadowColor = rgba(fond, 0.9); x.shadowBlur = 30 * k; x.fillStyle = rgba(fond, court ? 0.7 : 0.94); x.fill(zo); x.shadowBlur = 0;
    for (let i = 0; i < 1500; i++) { const w = h() * 360 - 180, v = bord(w) + 5 - h() * 7, px = (X0(w) + 2048) % 2048, avant = Math.abs(w) < 55; poil(px, H0(v), avant ? -1.57 + w / 90 + (h() - 0.5) * 0.7 : 1.57 + (h() - 0.5) * 0.5, 9 + h() * 11, rgba(h() > 0.7 ? KC : KF, 0.28), 1.8); }
  }
  /* la barbe : un voile sous le duvet, et de tout petits poils pour trois jours */
  if (a.barbe) {
    const m = masqueBarbe(a.barbe), jours = a.barbe === TROIS_JOURS, voile = mele(mele(KF, PE, jours ? 0.45 : 0.3), [90, 88, 104], 0.12); for (let j = 420; j < 932; j += 8) for (let i = 0; i < 1024; i += 8) { const v = m(i, j); if (v > 0.03) { x.fillStyle = rgba(voile, v * (jours ? 0.3 : 0.66)); x.fillRect(i, j, 8, 8); } }
    for (let i = 0, n = jours ? 9000 : 3000; i < n; i++) { const px = 30 + h() * 964, py = 430 + h() * 460; if (h() > m(px, py)) continue; poil(px, py, Math.PI / 2 - (px - 512) / 800 + (h() - 0.5) * 0.9, 3.5 + h() * 4.5, rgba(h() > 0.75 ? mele(KC, PE, 0.3) : KF, jours ? 0.42 : 0.5), 1.7); }
  }
  /* bouche */
  const B = { sourire: [84, 640, 660, 704], parle: [60, 642, 650, 730], inquiet: [56, 684, 654, 690], joie: [100, 630, 656, 736], clin: [84, 640, 660, 704] }[humeur], bo = new Path2D(), by = B[1];
  const ml = a.bouche === 1 ? 0.66 : a.bouche === 2 ? 0.8 : 1, clos = a.bouche === 2 && (humeur === 'sourire' || humeur === 'clin'); B[0] *= ml; if (a.bouche === 1) { B[2] = by + (B[2] - by) * 0.8; B[3] = by + (B[3] - by) * 0.78; }
  halo(512, by + 30, 135, rgba(mele(clair, rose, 0.35), a.barbe === LONGUE ? 0.3 : 0.55));
  if (clos) { x.strokeStyle = rgba(mele(PE, [90, 22, 18], 0.8), 0.95); x.lineWidth = 11; x.beginPath(); x.moveTo(512 - B[0], by + 2); x.quadraticCurveTo(512, by + 62, 512 + B[0], by + 2); x.stroke(); x.strokeStyle = rgba(rose, 0.55); x.lineWidth = 9; x.beginPath(); x.moveTo(512 - B[0] * 0.5, by + 46); x.quadraticCurveTo(512, by + 62, 512 + B[0] * 0.5, by + 46); x.stroke(); }
  else {
  bo.moveTo(512 - B[0], by); bo.quadraticCurveTo(512, 2 * B[2] - by, 512 + B[0], by); bo.bezierCurveTo(512 + B[0] * 0.72, B[3] + 12, 512 - B[0] * 0.72, B[3] + 12, 512 - B[0], by); bo.closePath();
  x.strokeStyle = '#b9604a'; x.lineWidth = 17; x.stroke(bo); x.fillStyle = '#4b1712'; x.fill(bo);
  x.save(); x.clip(bo);
  if (humeur === 'inquiet') { x.fillStyle = '#fff7ea'; x.fillRect(440, 640, 150, 70); x.strokeStyle = 'rgba(110,60,50,.6)'; x.lineWidth = 5; x.beginPath(); x.moveTo(440, 680); x.lineTo(590, 680); x.stroke(); }
  else {
    if (humeur !== 'sourire' && humeur !== 'clin') { x.fillStyle = '#d0665a'; x.beginPath(); x.ellipse(512, B[3] + 8, B[0] * 0.62, 30, 0, 0, 7); x.fill(); }
    x.fillStyle = '#fff9ee'; x.beginPath(); x.moveTo(512 - B[0], by - 20); x.lineTo(512 + B[0], by - 20); x.lineTo(512 + B[0], by); const bas = humeur === 'sourire' || humeur === 'clin' ? B[3] - 6 : B[2] + 24; x.quadraticCurveTo(512, 2 * bas - by, 512 - B[0], by); x.fill();
  }
  x.strokeStyle = 'rgba(150,110,90,.2)'; x.lineWidth = 2.5; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(512 + i * 20, by - 10); x.lineTo(512 + i * 19, B[3] - 6); x.stroke(); } if (a.bouche === 3) { x.fillStyle = '#4b1712'; x.beginPath(); x.moveTo(505, by); x.lineTo(519, by); x.lineTo(516, B[3]); x.lineTo(508, B[3]); x.fill(); } x.restore(); }
  if (a.detail === 2) { x.fillStyle = rgba(mele(PE, [50, 20, 10], 0.75), 0.95); x.beginPath(); x.arc(654, 618, 9, 0, 7); x.fill(); }
  x.strokeStyle = rgba(mele(PE, [60, 22, 14], 0.85), 0.85); x.lineWidth = 7; [-1, 1].forEach((c) => { x.beginPath(); x.moveTo(512 + c * (B[0] - 2), by); x.quadraticCurveTo(512 + c * (B[0] + 13), by - 3, 512 + c * (B[0] + 16), by - 13); x.stroke(); });
  if (!clos) { x.strokeStyle = rgba(clair, 0.5); x.lineWidth = 5; x.beginPath(); x.moveTo(474, B[3] + 15); x.quadraticCurveTo(512, B[3] + 21, 550, B[3] + 15); x.stroke(); }
  /* yeux et sourcils */
  const ferme = humeur === 'clin' || humeur === 'joie', OE = OEIL[a.yeux], SO = SOURCIL[a.sourcils], IR = rvb(IRIS[a.iris]);
  [-1, 1].forEach((c) => {
    x.save(); x.translate(512 + c * 122, 500); x.scale(c, 1); x.save(); x.rotate(-OE[3]); x.scale(OE[0], ferme ? 1 : OE[1]); const haut = () => { x.moveTo(-56, 10); x.bezierCurveTo(-38, -40, 26, -50, 60, -6); };
    if (ferme) { x.strokeStyle = '#20110b'; x.lineWidth = 12; x.beginPath(); x.moveTo(-54, 12); if (humeur === 'joie') x.quadraticCurveTo(0, -42, 56, 8); else x.quadraticCurveTo(0, 34, 58, 2); x.stroke(); }
    else {
      const o = new Path2D(); o.moveTo(-56, 10); o.bezierCurveTo(-38, -40, 26, -50, 60, -6); o.bezierCurveTo(40, 32, -24, 38, -56, 10); o.closePath(); x.fillStyle = '#fffaf1'; x.fill(o); x.save(); x.clip(o);
      const iy = humeur === 'inquiet' ? -8 : -3, ir = (humeur === 'inquiet' ? 24 : 31) * OE[2]; x.save(); x.scale(1 / OE[0], 1 / OE[1]); const g = x.createRadialGradient(0, iy + 10, 3, 0, iy, ir); g.addColorStop(0, rgba(mele(IR, [255, 226, 160], 0.38), 1)); g.addColorStop(0.62, rgba(IR, 1)); g.addColorStop(1, rgba(mele(IR, NOIR, 0.62), 1)); x.fillStyle = g; x.beginPath(); x.arc(0, iy, ir, 0, 7); x.fill(); x.fillStyle = '#0e0705'; x.beginPath(); x.arc(0, iy, ir * 0.5, 0, 7); x.fill(); x.restore();
      x.strokeStyle = 'rgba(70,36,24,.38)'; x.lineWidth = 20; x.beginPath(); haut(); x.stroke(); x.save(); x.scale(1 / OE[0], 1 / OE[1]); x.fillStyle = '#fff'; x.beginPath(); x.arc(-10 * c * OE[2], iy - 11 * OE[2], 9 * OE[2], 0, 7); x.fill(); x.fillStyle = 'rgba(255,240,215,.8)'; x.beginPath(); x.arc(10 * c * OE[2], iy + 11 * OE[2], 4.5 * OE[2], 0, 7); x.fill(); x.restore(); x.restore();
      x.strokeStyle = '#1b0e09'; x.lineWidth = OE[4] ? 15 : 11; x.beginPath(); haut(); x.lineTo(68, -12); x.stroke(); if (OE[4]) { x.lineWidth = 7; [[58, -8, 86, -28], [44, -24, 66, -50], [26, -34, 40, -62]].forEach((q) => { x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q[2], q[3]); x.stroke(); }); } x.strokeStyle = rgba(creux, 0.55); x.lineWidth = 4.5; x.beginPath(); x.moveTo(-44, -26); x.bezierCurveTo(-22, -60, 28, -66, 62, -28); x.stroke(); x.beginPath(); x.moveTo(-40, 26); x.quadraticCurveTo(4, 46, 48, 20); x.stroke();
    }
    x.restore(); const le = SO[1] - Math.max(0, OE[1] - 1) * 40, d = (humeur === 'inquiet' ? [-116, -74] : humeur === 'joie' ? [-100, -104] : [-90, -91]).map((v, i) => v + le + (i ? -SO[2] * 0.4 : SO[2])), ep = SO[0];
    const so = new Path2D(); so.moveTo(-76, d[0] + 10 - 16 * ep); so.quadraticCurveTo(10, d[1] - 21 - 15 * ep - SO[3], 84, d[1] + 22); so.quadraticCurveTo(14, d[1] - 21 + 15 * ep - SO[3], -72, d[0] + 10 + 16 * ep); so.closePath(); x.fillStyle = rgba(KF, 0.62); x.shadowColor = rgba(KF, 0.6); x.shadowBlur = 9 * k; x.fill(so); x.shadowBlur = 0;
    for (let i = 0; i < 150; i++) { const u = h(), px = -74 + u * 150, py = d[0] + (d[1] - d[0]) * u + 4 - Math.sin(u * 3.1) * (12 + SO[3]) + (h() - 0.5) * 22 * ep; poil(px, py, -0.5 + u * 0.7, 10 * Math.min(1.1, 0.4 + ep * 0.6), h() > 0.72 ? rgba(KC, 0.4) : rgba(mele(KF, NOIR, 0.2), 0.62), 2); }
    x.restore();
  });
}
class Pio {
  constructor(at, res, choix) {
    const T = at.T, g = this.groupe = new T.Group(), L = (c, o) => at.lisse(c, o), corps = this.corps = new T.Group(); g.add(corps);
    const P = (geo, m, x, y, z, pa) => at.pose(geo, m, x, y, z, pa || corps), S = (r) => new T.SphereGeometry(r, 24, 18), h = () => at.h();
    /* matières */
    const maille = (x, w, H) => { x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, w, H); x.lineCap = 'round'; for (let j = 0; j < 58; j++) for (let i = 0; i < 52; i++) { const X = (i + 0.5) * w / 52, Y = (j + 0.5) * H / 58; x.lineWidth = 4; x.strokeStyle = '#e8e8e8'; x.beginPath(); x.moveTo(X - 3.6, Y - 4); x.lineTo(X, Y + 3); x.lineTo(X + 3.6, Y - 4); x.stroke(); } }, tissu = (f) => at.trio(512, 512, (x, w, H) => { x.fillStyle = '#a7a9ae'; x.fillRect(0, 0, w, H); at.grain(x, w, H, 15000, ['rgba(226,228,232,.34)', 'rgba(96,99,106,.3)', 'rgba(150,152,158,.5)'], 3, 11, 1.2); if (f) f(x, w, H); }, { haut: maille, force: 2.6, bruit: 0.18, grainC: 0.1, rug: [0.82, 1] });
    const cote = at.trio(64, 64, (x) => { x.fillStyle = '#9c9ea4'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(70,72,78,.65)'; x.fillRect(i * 8, 0, 3, 64); x.fillStyle = 'rgba(232,234,238,.35)'; x.fillRect(i * 8 + 4, 0, 2, 64); } }, { force: 3, rx: 7, rug: [0.8, 1] });
    const plis = (x, w, H) => { x.lineCap = 'round'; [[0.28, 0.72, 0.42, 0.86], [0.72, 0.72, 0.58, 0.86], [0.32, 0.55, 0.24, 0.8], [0.68, 0.55, 0.76, 0.8], [0.44, 0.9, 0.56, 0.9]].forEach((a) => { x.shadowColor = 'rgba(58,60,68,.8)'; x.shadowBlur = 14; x.strokeStyle = 'rgba(70,72,80,.38)'; x.lineWidth = 7; x.beginPath(); x.moveTo(a[0] * w, a[1] * H); x.quadraticCurveTo((a[0] + a[2]) / 2 * w, (a[1] + 0.09) * H, a[2] * w, a[3] * H); x.stroke(); x.shadowColor = 'rgba(240,242,246,.7)'; x.strokeStyle = 'rgba(238,240,244,.2)'; x.lineWidth = 5; x.beginPath(); x.moveTo(a[0] * w, a[1] * H - 13); x.quadraticCurveTo((a[0] + a[2]) / 2 * w, (a[1] + 0.09) * H - 13, a[2] * w, a[3] * H - 13); x.stroke(); }); x.shadowBlur = 0; };
    const pull = L(0xffffff, tissu((x, w, H) => { plis(x, w, H); }));
    const manche = L(0xffffff, tissu((x, w, H) => { [0.4, 0.55, 0.72].forEach((v, i) => { x.shadowColor = 'rgba(52,54,62,.8)'; x.shadowBlur = 12; x.strokeStyle = 'rgba(66,68,76,.42)'; x.lineWidth = 8; x.beginPath(); x.moveTo(0, v * H); x.bezierCurveTo(w * 0.3, (v + 0.06) * H, w * 0.6, (v - 0.05) * H, w, (v + 0.02 * i) * H); x.stroke(); }); x.shadowBlur = 0; })), bord = L(0xffffff, cote);
    const pant = L(0xffffff, at.trio(256, 256, (x, w, H) => { x.fillStyle = '#2b292b'; x.fillRect(0, 0, w, H); x.strokeStyle = 'rgba(120,114,112,.17)'; x.lineWidth = 1; for (let i = -64; i < 64; i++) { x.beginPath(); x.moveTo(i * 5, 0); x.lineTo(i * 5 + H, H); x.stroke(); } x.fillStyle = 'rgba(176,168,162,.36)'; x.fillRect(126, 0, 3, H); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(130, 0, 5, H); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 5; [180, 206, 228].forEach((y) => { x.beginPath(); x.moveTo(70, y); x.quadraticCurveTo(128, y + 14, 190, y - 3); x.stroke(); }); }, { force: 2.2, rug: [0.68, 0.95] }));
    const peau = at.translucide(L(0xe2a47b, { roughness: 0.55 }), 0.2, 0.07, 0.04), cuir = L(0xffffff, at.trio(128, 128, (x) => { x.fillStyle = '#f4f0e8'; x.fillRect(0, 0, 128, 128); }, { force: 3, bruit: 1, ech: 2, grainC: 0.03, rug: [0.32, 0.6] })), gomme = L(0xb0702f, { roughness: 0.8 }), lacet = L(0xd9d4ca, { roughness: 0.9 });
    /* jambes et baskets */
    this.jambes = [];
    [-1, 1].forEach((c) => {
      const ja = new T.Group(); ja.position.set(c * 0.092, 0.4, 0); ja.userData.vivant = true; corps.add(ja); this.jambes.push(ja);
      P(new T.CylinderGeometry(0.092, 0.076, 0.34, 20, 1, false, Math.PI), pant, 0, -0.15, 0, ja); P(new T.CylinderGeometry(0.077, 0.084, 0.03, 20), pant, 0, -0.315, 0, ja);
      const b = new T.Group(); b.position.set(c * 0.005, -0.4, 0.035); b.rotation.y = c * 0.16; ja.add(b);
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
    /* le visage : une humeur, une image. Seule celle qu'on montre est peinte tout de suite */
    this.res = res; this.faces = {}; this.sales = {}; ['sourire', 'parle', 'inquiet', 'joie', 'clin'].forEach((n) => { const c = document.createElement('canvas'); c.width = res; c.height = res / 2; this.faces[n] = at.carte(c); this.sales[n] = true; });
    const zone = (x, f) => { x.save(); x.scale(0.5, 0.5); x.fillStyle = f; x.beginPath(); x.moveTo(-60, -40); x.lineTo(2110, -40); x.lineTo(2110, 660); x.quadraticCurveTo(1540, 700, 1010, 640); x.lineTo(990, 560); x.lineTo(912, 560); x.quadraticCurveTo(905, 420, 850, 352); x.quadraticCurveTo(700, 300, 512, 312); x.quadraticCurveTo(320, 300, 174, 352); x.quadraticCurveTo(118, 420, 112, 560); x.lineTo(-60, 660); x.closePath(); x.fill(); x.restore(); }, traits = (x, n, x0, x1, y0, y1, a, l) => { for (let i = 0; i < n; i++) { const px = x0 + h() * (x1 - x0), py = y0 + h() * (y1 - y0), an = a + (h() - 0.5) * 0.6; x.strokeStyle = h() > 0.5 ? 'rgba(235,235,235,.6)' : 'rgba(40,40,40,.6)'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke(); } };
    /* visage : pores, poils de barbe et brillance différente du front, du nez et de la barbe */
    const relief = at.trio(1024, 512, (x, w, H) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, H); }, { force: 1.3, bruit: 0.1, haut: (x, w, H) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, H); at.grain(x, w, H, 9000, ['rgba(60,60,60,.3)', 'rgba(210,210,210,.25)'], 1, 2, 1.2); traits(x, 1500, 20, 492, 318, 425, Math.PI / 2, 5); traits(x, 1600, 480, 1024, 150, 330, 1.5, 12); }, brille: (x, w, H) => { x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, w, H); const l = (a, b, r, c) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }; l(256, 200, 90, 'rgba(92,92,92,.9)'); l(256, 262, 34, 'rgba(80,80,80,.9)'); l(256, 385, 190, 'rgba(210,210,210,.75)'); } });
    this.peauTete = at.translucide(L(0xffffff, { map: this.faces.sourire, normalMap: relief.normalMap, roughnessMap: relief.roughnessMap, roughness: 1 }), 0.16, 0.06, 0.035); this.humeur = 'sourire';
    this.peau = peau; this.oreille = at.translucide(L(0xcf8a62, { roughness: 0.6 }), 0.6, 0.16, 0.08);
    Object.assign(this, matieresCheveux(at)); this.crane = new T.Group(); this.crane.userData.vivant = true; tete.add(this.crane);
    /* meches : le dessus, rangé sous un chapeau ; bas : ce qui dépasse toujours */
    this.meches = new T.Group(); this.bas = new T.Group(); this.bas.userData.vivant = true; tete.add(this.meches, this.bas);
    /* casque doré */
    const casque = this.casque = new T.Group(); casque.visible = false; casque.position.y = 0.03; casque.rotation.x = -0.2; tete.add(casque); const or = L(0xffcf4a, { metalness: 0.5, roughness: 0.26, emissive: 0x9a6210, emissiveIntensity: 0.25 });
    P(new T.SphereGeometry(0.302, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), or, 0, 0.098, -0.008, casque); P(new T.CylinderGeometry(0.352, 0.36, 0.028, 36), or, 0, 0.102, 0.03, casque).scale.z = 1.07; const cre = P(new T.TorusGeometry(0.296, 0.028, 10, 28, Math.PI), or, 0, 0.106, -0.008, casque); cre.rotation.y = Math.PI / 2; tete.userData.vivant = casque.userData.vivant = this.meches.userData.vivant = true; const ec = P(new T.CylinderGeometry(0.062, 0.062, 0.02, 24), L(0xfff0c2, { metalness: 0.3, roughness: 0.3 }), 0, 0.23, 0.268, casque); ec.rotation.x = Math.PI / 2 - 0.45; this.bras.forEach((b) => { b.userData.vivant = true; });
    [corps, tete, casque].concat(this.bras, this.jambes).forEach((q) => fondre(T, q)); this.mats = { pull: pull, manche: manche, bord: bord, cuir: cuir, gomme: gomme, lacet: lacet }; this.pant = pant; this.bruts = [pull, manche, bord, pant].map((m) => { const s = m.map.image, c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c; }); this.pose = ''; this.lev = 0; this.at = at; this.refaire(choix || AVATAR); this.pieces = []; corps.traverse((o) => { if (o.isMesh) Object.keys(this.mats).forEach((k) => { if (o.material === this.mats[k]) this.pieces.push([o, k]); }); });
  }
  prendre(n) { if (n === this.humeur) return; this.humeur = n; if (this.sales[n]) this.peindre(n); this.peauTete.map = this.faces[n]; }
  peindre(n) { const t = this.faces[n]; let i = 7; this.sales[n] = false; peindreVisage(t.image.getContext('2d'), this.res, n, () => HASARD(i++), this.choix); t.needsUpdate = true; }
  /* Redessine le personnage : seulement ce qui a changé */
  refaire(choix) {
    const a = avatar(choix), v = this.choix, diff = (...l) => !v || l.some((c) => v[c] !== a[c]); this.choix = a;
    if (diff('teint')) { this.peau.color.set(TEINTS[a.teint]); this.oreille.color.set(TEINTS[a.teint]).multiplyScalar(0.82); } if (diff('ton')) { this.chev.color.set(TONS_CHEVEUX[a.ton]); this.poil.color.set(TONS_CHEVEUX[a.ton]).multiplyScalar(1.5); }
    if (diff('teint', 'nez', 'detail', 'coupe', 'ton', 'barbe', 'yeux', 'iris', 'sourcils', 'bouche')) { Object.keys(this.sales).forEach((n) => { this.sales[n] = true; }); this.peindre(this.humeur); clearTimeout(this.plusTard); const l = Object.keys(this.sales), suite = () => { const n = l.find((q) => this.sales[q]); if (!n) return; this.peindre(n); this.plusTard = setTimeout(suite, 120); }; this.plusTard = setTimeout(suite, 500); }
    if (diff('forme', 'nez', 'coupe', 'barbe')) this.modeler(); if (diff('haut')) this.teindre(0, a.haut ? TISSUS[a.haut] : ''); if (diff('bas')) this.teindre(1, a.bas ? TOILES[a.bas] : '');
  }
  /* La couleur d'origine d'un tissu multiplie sa maille : les plis restent visibles */
  teindre(bas, c) {
    (bas ? [[this.pant, 3]] : [[this.mats.pull, 0], [this.mats.manche, 1], [this.mats.bord, 2]]).forEach(([m, i]) => { const t = m.map.image, x = t.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.drawImage(this.bruts[i], 0, 0); if (c) { x.globalCompositeOperation = 'screen'; x.fillStyle = bas ? '#b4b4b4' : '#6e6e6e'; x.fillRect(0, 0, t.width, t.height); x.globalCompositeOperation = 'multiply'; x.fillStyle = c; x.fillRect(0, 0, t.width, t.height); } x.globalCompositeOperation = 'source-over'; if (!bas && !i) ecusson(x, t.width, t.height); m.map.needsUpdate = true; });
  }
  vider(g) { g.children.slice().forEach((o) => { o.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); g.remove(o); }); }
  /* La tête, le nez, les oreilles, les cheveux et la barbe longue */
  modeler() {
    const T = this.at.T, a = this.choix, C = this.crane, F = TETE[a.forme], N = LENEZ[a.nez], P = (geo, m, x, y, z, pa) => this.at.pose(geo, m, x, y, z, pa || C), S = (r) => new T.SphereGeometry(r, 24, 18); [C, this.meches, this.bas].forEach((g) => this.vider(g));
    const gt = new T.SphereGeometry(0.27, 48, 36), pt = gt.attributes.position; for (let i = 0; i < pt.count; i++) { let X = pt.getX(i), y = pt.getY(i), z = pt.getZ(i); const u = y / 0.27, b = Math.max(0, -u), j = F[1] * Math.exp(-Math.pow((u + 0.42) / 0.3, 2)); X *= (1 - F[0] * b * b) * (1 + j); z *= (1 - 0.1 * b * b) * (1 + j * 0.45); if (z > 0) z += 0.014 * Math.exp(-((u + 0.78) * (u + 0.78)) * 14); y *= u < 0 ? F[3] : 1; pt.setXYZ(i, X * F[2], y, z * 0.95); } gt.computeVertexNormals(); P(gt, this.peauTete, 0, 0, 0);
    const lo = F[2] / 0.94; [-1, 1].forEach((c) => { const o = P(S(0.054), this.peau, c * 0.254 * lo, -0.012, -0.012); o.scale.set(0.42, 1.08, 0.74); o.rotation.y = c * 0.35; P(S(0.034), this.oreille, c * 0.269 * lo, -0.008, 0.004).scale.set(0.4, 1.1, 0.7); });
    const ne = new T.Group(); ne.position.set(0, -0.02, 0.236); ne.scale.set(N[0], N[1], N[2]); C.add(ne); P(S(0.032), this.peau, 0, -0.032, 0.023, ne).scale.set(1.02, 0.82, 0.95); [-1, 1].forEach((c) => P(S(0.0185), this.peau, c * 0.024, -0.038, 0.014, ne).scale.set(1, 0.82, 1)); P(new T.CapsuleGeometry(0.0155, 0.055, 6, 10), this.peau, 0, 0.012, 0.014, ne).rotation.x = -0.24;
    fondre(T, C); coiffure(this.at, a.coupe, lo, F, this); barbe(this.at, a.barbe, F, this);
  }
  /* Change l'étoffe du pull ou le cuir des chaussures ; ce qui n'est pas donné revient d'origine */
  vetir(m) { this.pieces.forEach((p) => { p[0].material = m[p[1]] || this.mats[p[1]]; }); }
  coiffer(oui) { this.casque.visible = oui; this.meches.visible = !oui; }
}

export { peindreVisage, Pio };
