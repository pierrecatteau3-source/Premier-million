import { HASARD } from './rendu.js';

/* ───────── Cheveux et barbe : des mèches fines qui suivent un sens de coiffage, et un duvet pour tout ce qui est court ─────────
   Repères sur la tête : la, hauteur en degrés (90 au sommet) ; a, tour de tête en degrés (0 devant, 90 côté, 180 derrière) */
const R = Math.PI / 180, { sin, cos, max, min, abs, hypot, pow, exp, floor } = Math, doux = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const COURT = 1, RASE = 2, BOUCLE = 4, AFRO = 5, CRETE = 11, CHAUVE = 12, TROIS_JOURS = 1, COURTE = 2, MOUSTACHE = 3, BOUC = 4, LONGUE = 5;

/* Une mèche : un ruban bombé, large à la racine, fin à la pointe. bout : 0 pointu, 1 coupé net. u0 : sa bande dans l'image des fibres */
function meche(T, pts, large, plat, base, o) {
  const co = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), N = (o && o.n) || 14, M = (o && o.m) || 9, u0 = (o && o.u0) || 0, du = o ? 0.17 : 1, bout = (o && o.bout) || 0, b = base || 0.1, pos = [], uv = [], idx = [], P = new T.Vector3(), D = new T.Vector3(), O = new T.Vector3(), S = new T.Vector3();
  for (let i = 0; i <= N; i++) {
    const t = i / N; co.getPoint(t, P); co.getTangent(t, D); O.copy(P).addScaledVector(D, -P.dot(D)).normalize(); S.crossVectors(D, O).normalize(); const r = bout && i === N ? 0 : large * pow(max(0, sin(Math.PI * (b + (1 - b) * t * (1 - bout * 0.3)))), 0.7);
    for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, c = cos(a) * r, s = sin(a) * r * plat; pos.push(P.x + S.x * c + O.x * s, P.y + S.y * c + O.y * s, P.z + S.z * c + O.z * s); uv.push(u0 + j / M * du, t); if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* Réunit des morceaux en un seul maillage, sans dupliquer les points */
function reunir(T, l) { const n = l.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = []; let k = 0; l.forEach((g) => { const q = g.index.array; P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); U.set(g.attributes.uv.array, k * 2); for (let i = 0; i < q.length; i++) I.push(q[i] + k); k += g.attributes.position.count; }); const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(I); return G; }

/* La naissance des cheveux, du front à la nuque en passant par la patte et l'oreille */
const BORD = [[0, 39], [26, 39.5], [46, 37], [58, 26], [67, 6], [73, -5], [82, -6], [88, 9], [106, 10], [118, -8], [138, -23], [180, -27]];
const bord = (a) => { const v = abs(a); let i = 1; while (i < BORD.length - 1 && BORD[i][0] < v) i++; const p = BORD[i - 1], q = BORD[i]; return p[1] + (q[1] - p[1]) * doux(0, 1, (v - p[0]) / (q[0] - p[0])); };
/* Forme de la tête : le point de la peau dans une direction. F : menton, joues, largeur, bas du visage */
const surface = (F) => (x, y, z) => { const b = max(0, -y), j = F[1] * exp(-pow((y + 0.42) / 0.3, 2)); let Z = 0.27 * z * (1 - 0.1 * b * b) * (1 + j * 0.45); if (Z > 0) Z += 0.014 * exp(-((y + 0.78) * (y + 0.78)) * 14); return [0.27 * x * (1 - F[0] * b * b) * (1 + j) * F[2], 0.27 * y * (y < 0 ? F[3] : 1), Z * 0.95]; };

/* ── Masque de la barbe, dans le dessin du visage (2048 × 1024, nez en 512) : où ça pousse, de 0 à 1, bords fondus ── */
const LM = 256, HM = 128, masques = {};
function masqueBarbe(n) {
  if (masques[n]) return masques[n]; const c = document.createElement('canvas'); c.width = LM; c.height = HM; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(LM / 1024, LM / 1024); x.fillStyle = '#fff'; const rond = (X, Y, rx, ry, an) => { x.beginPath(); x.ellipse(X, Y, rx, ry, an || 0, 0, 7); x.fill(); };
  /* Le masque ne couvre que le devant : 1024 de large, de 420 à 932 en hauteur */
  x.translate(0, -420);
  if (n !== MOUSTACHE && n !== BOUC) { x.beginPath(); x.moveTo(98, 440); x.bezierCurveTo(128, 560, 190, 656, 300, 664); x.bezierCurveTo(366, 664, 384, 628, 426, 604); x.quadraticCurveTo(470, 584, 512, 596); x.quadraticCurveTo(554, 584, 598, 604); x.bezierCurveTo(640, 628, 658, 664, 724, 664); x.bezierCurveTo(834, 656, 896, 560, 926, 440); x.lineTo(985, 450); x.quadraticCurveTo(975, 640, 905, 740); x.quadraticCurveTo(760, 880, 512, 884); x.quadraticCurveTo(264, 880, 119, 740); x.quadraticCurveTo(49, 640, 39, 450); x.closePath(); x.fill(); }
  else { rond(462, 612, 66, 17, -0.2); rond(562, 612, 66, 17, 0.2); if (n === BOUC) { rond(512, 800, 92, 66); rond(512, 742, 26, 18); [-1, 1].forEach((s) => rond(512 + s * 112, 690, 17, 78, s * 0.18)); } }
  x.globalCompositeOperation = 'destination-out'; rond(512, 672, 104, 46); const p = x.getImageData(0, 0, LM, HM).data; let A = new Float32Array(LM * HM); for (let i = 0; i < A.length; i++) A[i] = p[i * 4 + 3] / 255;
  const r = n === MOUSTACHE || n === BOUC ? 2 : 4; for (let t = 0; t < 2; t++) [[1, 0], [0, 1]].forEach(([dx, dy]) => { const B = new Float32Array(A.length); for (let j = 0; j < HM; j++) for (let i = 0; i < LM; i++) { let s = 0; for (let k = -r; k <= r; k++) s += A[max(0, min(HM - 1, j + dy * k)) * LM + max(0, min(LM - 1, i + dx * k))]; B[j * LM + i] = s / (2 * r + 1); } A = B; });
  return (masques[n] = (X, Y) => { const i = floor(X / 4), j = floor((Y - 420) / 4); return i < 0 || j < 0 || i >= LM || j >= HM ? 0 : A[j * LM + i]; });
}

/* ── Duvet : des couches de poils très fins. Chaque poil traverse les couches en penchant, comme une vraie barbe courte ── */
function imagesDuvet(at) {
  const W = 512, n = 88, H = new Uint8ClampedArray(W * W * 4), C = new Uint8ClampedArray(W * W * 4), e = W / n; for (let i = 0; i < W * W; i++) { H[i * 4 + 3] = C[i * 4 + 3] = 255; C[i * 4] = C[i * 4 + 1] = C[i * 4 + 2] = 150; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = j * n + i, cx = (i + 0.1 + HASARD(s) * 0.8) * e, cy = (j + 0.1 + HASARD(s + 7777) * 0.8) * e, ht = 0.56 + 0.44 * HASARD(s + 333), r = 3.3 + HASARD(s + 99) * 1.1, l = 150 + 105 * HASARD(s + 4321); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const X = floor(cx) + x, Y = floor(cy) + y, d = hypot(X + 0.5 - cx, Y + 0.5 - cy) / r; if (d > 1.15) continue; const v = 255 * ht * (1 - 0.5 * d * d), k = (((Y + W) % W) * W + ((X + W) % W)) * 4; if (v > H[k]) { H[k] = H[k + 1] = H[k + 2] = v; C[k] = C[k + 1] = C[k + 2] = l; } } }
  const c = (d, brut) => { const q = document.createElement('canvas'); q.width = q.height = W; q.getContext('2d').putImageData(new ImageData(d, W, W), 0, 0); return at.carte(q, 1, 1, brut); }; return { map: c(C), alphaMap: c(H, true) };
}
/* o : point(x, y, z), ou(a, la) de 0 à 1, long(a, la), penche(x, y, z), zone [a0, a1, la0, la1], pas en degrés, couches, maille : poils par tour de tête, sombre : ton à la racine */
function duvet(T, o) {
  const [a0, a1, l0, l1] = o.zone, na = Math.ceil((a1 - a0) / o.pas), nl = Math.ceil((l1 - l0) / o.pas), P = [], U = [], C = [], N = [], I = [], K = o.couches, G = [];
  for (let j = 0; j <= nl; j++) for (let i = 0; i <= na; i++) { const a = a0 + (a1 - a0) * i / na, la = l0 + (l1 - l0) * j / nl, x = cos(la * R) * sin(a * R), y = sin(la * R), z = cos(la * R) * cos(a * R), m = o.ou(a, la); G.push({ x: x, y: y, z: z, m: m, p: o.point(x, y, z), l: o.long(a, la), w: o.penche ? o.penche(x, y, z) : [0, 0, 0], u: a / 360 * o.maille, v: la / 360 * o.maille * (o.etire || 1) }); }
  for (let k = 0; k < K; k++) { const f = (k + 0.4) / K, d = P.length / 3; G.forEach((g) => { const l = g.l * f, e = g.l * f * f; P.push(g.p[0] + g.x * l + g.w[0] * e, g.p[1] + g.y * l + g.w[1] * e, g.p[2] + g.z * l + g.w[2] * e); N.push(g.x, g.y, g.z); U.push(g.u, g.v); const t = o.sombre + (1 - o.sombre) * f; C.push(t, t, t, g.m * (1.04 - 0.5 * f)); });
    for (let j = 0; j < nl; j++) for (let i = 0; i < na; i++) { const q = j * (na + 1) + i, s = [q, q + 1, q + na + 1, q + na + 2]; if (max(...s.map((v) => G[v].m)) < 0.45) continue; I.push(d + s[0], d + s[1], d + s[2], d + s[1], d + s[3], d + s[2]); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}
/* Les deux matières : les mèches longues et le duvet. Le dessin reste doux : ce sont les mèches qui font le relief */
function matieresCheveux(at) {
  const h = () => at.h(), fibre = at.trio(512, 256, (x, w, H) => {
    x.fillStyle = '#b4b4b4'; x.fillRect(0, 0, w, H); for (let i = 0; i < 22; i++) { const X = h() * w, l = 20 + h() * 46, g = x.createLinearGradient(X - l, 0, X + l, 0), c = h() > 0.5 ? '255,255,255' : '40,40,40'; g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(0.5, 'rgba(' + c + ',.16)'); g.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = g; x.fillRect(X - l, 0, l * 2, H); }
    for (let i = 0; i < 620; i++) { const X = h() * w; x.strokeStyle = h() > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(30,30,30,.15)'; x.lineWidth = 0.7 + h() * 1.1; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + h() * 6 - 3, H * 0.3, X + h() * 6 - 3, H * 0.6, X + h() * 8 - 4, H); x.stroke(); }
    const l = x.createLinearGradient(0, H, 0, 0); l.addColorStop(0, 'rgba(0,0,0,.5)'); l.addColorStop(0.28, 'rgba(0,0,0,.16)'); l.addColorStop(0.6, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(255,255,255,.14)'); x.fillStyle = l; x.fillRect(0, 0, w, H);
  }, { force: 1.5, bruit: 0.06, grainC: 0.03, rug: [0.42, 0.62] });
  return { chev: at.lisse(0xffffff, fibre), poil: at.lisse(0xffffff, Object.assign({ vertexColors: true, alphaTest: 0.5, roughness: 0.72 }, imagesDuvet(at))) };
}

/* ── Les coupes ── */
function coiffure(at, n, lo, F, ou) {
  const T = at.T, { chev, poil, crane, meches, bas } = ou; const lots = new Map(), garde = (g, pa) => { if (!lots.has(pa)) lots.set(pa, []); lots.get(pa).push(g); return g; }; let gr = 400 + n * 977; const h = () => HASARD(gr++), po = surface(F), sp = (la, a, r) => [r * cos(la * R) * sin(a * R) * lo, r * sin(la * R), r * cos(la * R) * cos(a * R) * 0.965];
  const M = (pts, l, p, b, o, pa) => garde(meche(T, pts, l, p || 0.42, b, Object.assign({ n: 9, m: 5, u0: h() * 0.83 }, o)), pa || meches), W = (geo, x, y, z, pa, rx) => { if (rx) geo.rotateX(rx); return garde(geo.translate(x, y, z), pa || meches); };
  const pelage = (o, pa) => { const m = at.pose(duvet(T, Object.assign({ point: po, zone: [-180, 180, -36, 90], pas: 5, couches: 7, maille: 5, sombre: 0.5 }, o)), poil, 0, 0, 0, pa || crane); m.castShadow = false; m.userData.vivant = true; return m; };
  /* Le volume sous les mèches : il suit la naissance des cheveux et s'amincit vers elle */
  const volume = (ep, pa) => { const g = new T.SphereGeometry(1, 60, 34), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), la = Math.asin(max(-1, min(1, y))) / R, a = Math.atan2(x, z) / R, k = doux(0, 16, la - bord(a)), r = la < bord(a) - 1 ? 0.235 : 0.259 + ep(la, a) * k; p.setXYZ(i, x * r * lo, y * r, z * r * 0.965); u.setXY(i, a / 40, 0.16); } g.computeVertexNormals(); return W(g, 0, 0, 0, pa || crane); };
  /* Des mèches semées sur le crâne, qui poussent dans un sens donné */
  const pousse = (o, pa) => { const E = o.pas || 8; for (let i = 0; i < o.n; i++) { const y = 1 - (i + 0.5) / o.n * 1.5, r0 = Math.sqrt(max(0, 1 - y * y)), b = i * 2.39996 + (h() - 0.5) * 0.12, q = { la: Math.asin(y) / R, a: Math.atan2(sin(b), cos(b)) / R, s: h() - 0.5, g: h() }; if (q.la < bord(q.a) + (o.marge || 2) || (o.ou && !o.ou(q))) continue; let d = [sin(b) * r0, y, cos(b) * r0]; const L = o.long(q) * (0.82 + 0.36 * h()), pts = [];
    for (let k = 0; k <= E; k++) { const u = k / E, r = o.leve(q, u), P = [d[0] * r * lo, d[1] * r, d[2] * r * 0.965]; if (o.plus) o.plus(P, q, u); pts.push(P); let t = o.sens(q, d, u); const e = t[0] * d[0] + t[1] * d[1] + t[2] * d[2]; t = t.map((v, j) => v - d[j] * e); const l = hypot(t[0], t[1], t[2]) || 1; d = d.map((v, j) => v + t[j] / l * L / E / r); const m = hypot(d[0], d[1], d[2]); d = d.map((v) => v / m); }
    M(pts, o.large * (0.75 + 0.5 * h()), o.plat || 0.42, o.base || 0.16, { n: o.fin || 8, bout: o.bout }, pa); } };
  const fini = () => lots.forEach((l, pa) => at.pose(reunir(T, l), chev, 0, 0, 0, pa));
  const ras = (l, haut) => pelage({ ou: (a, la) => doux(-3, 9, la - bord(a)) * (haut ? 1 - doux(haut, haut + 12, la) : 1), long: () => l, penche: () => [0, -0.8, 0] }), cote = (q) => abs(q.a) > 52 && q.la < 52;
  if (n === CHAUVE) return;
  if (n === RASE) { ras(0.011); return; }
  if (n === CRETE) {
    ras(0.009); for (let i = 0; i < 150; i++) { const e = h(), f = 42 + e * 142, c = (h() - 0.5) * 2, g = sin(Math.PI * (0.16 + 0.74 * e)), p = (r, d, ec) => { const q = f + d, s = q <= 90 ? sp(q, 0, r) : sp(180 - q, 180, r); s[0] += c * ec; return s; }, H = 0.075 + 0.115 * g, j = h() * 10 - 2; M([p(0.258, 0, 0.042), p(0.262 + H * 0.35, j * 0.3, 0.04), p(0.262 + H * 0.7, j, 0.026), p(0.262 + H * (0.94 + h() * 0.16), 4 + j * 1.9, 0.012 + h() * 0.01)], 0.021, 0.5, 0.2); } fini(); return;
  }
  /* Les côtés et la nuque d'une coupe courte : plaqués, du haut vers le bas */
  const plaque = (l, r, t, pa) => pousse({ n: t || 900, ou: cote, long: (q) => l * (0.5 + doux(-10, 50, q.la)), leve: (q, u) => 0.26 + (r - 0.26) * pow(sin(Math.PI * (0.06 + u * 0.86)), 0.6) + 0.003 * q.g, sens: (q, d) => [q.s * 0.12, -1, abs(q.a) < 110 ? -0.5 : q.s * 0.12], large: 0.0155, plat: 0.3, base: 0.1 }, pa);
  if (n === 0) {
    /* en bataille : levés devant, rejetés en arrière et sur le côté, pointes séparées */
    volume((la, a) => 0.012 + 0.036 * doux(36, 66, la) * (0.6 + 0.4 * cos(a * R))); ras(0.008, 34); plaque(0.15, 0.283);
    pousse({ n: 430, ou: (q) => !cote(q) && q.la > 34, long: (q) => 0.15 + 0.05 * cos(q.a * R), leve: (q, u) => 0.26 + (0.058 + 0.034 * cos(q.a * R) * doux(90, 50, q.la)) * pow(sin(Math.PI * (0.06 + 0.6 * u)), 0.8) + 0.018 * q.g * u, sens: (q, d, u) => [0.55 + q.s * 1.5 * u + 0.2, 0.9 - u * 0.4, -0.35 - 0.7 * u + q.s * 0.5], large: 0.025, plat: 0.46 });
    pousse({ n: 130, ou: (q) => q.la > 42 && abs(q.a) < 95, long: () => 0.15, leve: (q, u) => 0.272 + 0.082 * pow(u, 0.75) + 0.014 * q.g, sens: (q, d, u) => [0.8 + q.s * 1.8 * u, 0.7, -0.6 - q.g * 0.6], large: 0.017, plat: 0.5 });
  } else if (n === COURT) {
    volume((la) => 0.008 + 0.024 * doux(34, 64, la)); ras(0.008, 40); plaque(0.12, 0.274);
    pousse({ n: 560, ou: (q) => !cote(q) && !(abs(q.a) < 60 && q.la < 50), long: () => 0.15, leve: (q, u) => 0.262 + (0.034 + 0.006 * q.g) * pow(sin(Math.PI * (0.1 + 0.72 * u)), 0.7), sens: (q, d, u) => [0.5 + q.s * 0.35, 0, 1 + q.s * 0.2], large: 0.0185, plat: 0.34, pas: 9 });
    pousse({ n: 560, ou: (q) => abs(q.a) < 62 && q.la < 58, long: (q) => 0.12, leve: (q, u) => 0.258 + 0.05 * pow(sin(Math.PI * (0.04 + 0.66 * u)), 0.8) + 0.005 * q.g, sens: (q, d, u) => [0.75 + q.s * 0.35, 1 - 0.3 * u, -0.1 - 0.7 * u], large: 0.018, plat: 0.42 });
  } else if (n === 3) {
    /* la raie : une ligne à gauche, tout part de là */
    const R0 = -0.34; volume((la, a) => 0.012 + 0.03 * doux(38, 64, la) * (sin(a * R) * cos(la * R) > R0 ? 1 : 0.35)); ras(0.008, 34); plaque(0.15, 0.281);
    pousse({ n: 560, ou: (q) => !cote(q) && sin(q.a * R) * cos(q.la * R) > R0, long: (q) => 0.24, leve: (q, u) => 0.26 + (0.036 + 0.026 * doux(75, 42, q.la) * doux(80, 20, abs(q.a))) * pow(sin(Math.PI * (0.05 + 0.82 * u)), 0.75) + 0.004 * q.g, sens: (q, d, u) => [1, 0.12 - 0.3 * u, -0.34 - 0.5 * u + q.s * 0.22], large: 0.024, plat: 0.38, pas: 10 });
    pousse({ n: 420, ou: (q) => !cote(q) && sin(q.a * R) * cos(q.la * R) <= R0, long: () => 0.12, leve: (q, u) => 0.262 + 0.02 * sin(Math.PI * (0.1 + 0.75 * u)), sens: (q) => [-1, -0.6, -0.5 + q.s * 0.3], large: 0.022, plat: 0.36 });
  } else if (n === BOUCLE) {
    volume((la) => 0.03 + 0.03 * doux(10, 70, la)); for (let i = 0; i < 430; i++) { const y = 1 - (i + 0.5) / 430 * 1.42, r0 = Math.sqrt(max(0, 1 - y * y)), b = i * 2.39996 + h() * 0.2, la = Math.asin(y) / R, a = Math.atan2(sin(b), cos(b)) / R; if (la < bord(a) + 1) continue; const d = [sin(b) * r0, y, cos(b) * r0], e1 = [cos(b), 0, -sin(b)], e2 = [-sin(b) * y, r0, -cos(b) * y], ph = h() * 6.3, to = (1.1 + h() * 0.5) * (h() > 0.5 ? 1 : -1), rh = 0.03 + h() * 0.012, L = 0.014 + h() * 0.016, vx = (h() - 0.5) * 0.9, vo = 0.022 + 0.03 * doux(10, 70, la), pts = []; for (let k = 0; k <= 12; k++) { const u = k / 12, r = 0.262 + vo + 0.016 * u, w = ph + u * to * 6.283, s = L * u, rr = rh * (1 - 0.45 * u), A = cos(w) * rr + vx * s, B = sin(w) * rr - s * (la > 62 ? 0.25 : 0.9); pts.push([0, 1, 2].map((j) => (d[j] * (r + cos(w + 1.2) * rr * 0.45) + e1[j] * A + e2[j] * B) * (j ? j === 2 ? 0.97 : 1 : lo))); } M(pts, 0.0098 + h() * 0.003, 0.8, 0.22, { n: 18, bout: 0.5 }); if (i % 3 === 0) M(pts.map((p) => p.map((v, j) => v * 1.02 + (j === 1 ? -0.006 : 0.005 * sin(i)))), 0.006, 0.8, 0.22, { n: 18 }); }
  } else if (n === AFRO) {
    /* une boule de frisottis : un cœur plein, puis beaucoup de duvet */
    const ray = (x, y, z) => { const la = Math.asin(y) / R, a = Math.atan2(x, z) / R, k = doux(-2, 30, la - bord(a) * 0.96); return 0.258 + 0.108 * k * (1 + 0.07 * sin(x * 11 + y * 9) + 0.06 * sin(z * 13 - y * 10)); }; const g = new T.SphereGeometry(1, 64, 40), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), la = Math.asin(max(-1, min(1, y))) / R, a = Math.atan2(x, z) / R, r = la < bord(a) - 1 ? 0.235 : ray(x, max(-1, min(1, y)), z); p.setXYZ(i, x * r * lo, y * r, z * r * 0.97); u.setXY(i, a / 40, 0.1); } g.computeVertexNormals(); W(g, 0, 0, 0);
    pelage({ point: (x, y, z) => { const r = ray(x, max(-1, min(1, y)), z) - 0.004; return [x * r * lo, y * r, z * r * 0.97]; }, ou: (a, la) => doux(-3, 5, la - bord(a)), long: (a, la) => 0.012 + 0.016 * doux(0, 26, la - bord(a)), penche: (x, y, z) => [0.9 * sin(y * 50 + x * 32), 0.9 * sin(x * 48 + z * 35), 0.9 * sin(z * 51 + y * 29)], couches: 9, maille: 4.6, pas: 3.5, sombre: 0.4 }, meches);
  } else if (n === 6 || n === 7) {
    /* long ou carré : une raie au milieu, tout retombe ; le carré a une frange */
    const long = n === 6, fin = long ? -0.43 : -0.185; volume((la) => 0.03 - 0.006 * doux(70, 90, la));
    [-1, 1].forEach((c) => { for (let t = 0; t < 3; t++) { const N = long ? 34 : 30; for (let i = 0; i < N; i++) { const e = (i + h() * 0.8) / N, a = c * (40 + e * 138), f = e < 0.5 ? sp(46 + e * 84, c * 2.5, 0.266) : sp(88 - (e - 0.5) * 50, 180 - c * 3, 0.268), a2 = c * max(abs(a), 64 + e * 20 - t * 2), v = (h() - 0.5), r = 0.3 + t * 0.011 + h() * 0.006, d = [sin(a2 * R) * lo, cos(a2 * R) * 0.965], on = long ? 0.012 : 0.005, ph = h() * 1.5 + e * 3, w = (u) => sin(ph + u * 7) * on, bl = long ? 1.06 : 1.02, y = (u) => (fin + (h() - 0.5) * (long ? 0.05 : 0.014)) * u;
      M([f, sp((e < 0.5 ? 58 + e * 24 : 70 - (e - 0.5) * 20), c * (12 + e * 120) * (e < 0.5 ? 1 : 1.06), r - 0.012), sp(40, a * 0.96, r + 0.006), sp(14, a2, r + 0.008), [d[0] * (r + 0.008 + w(0.2)), y(0.25), d[1] * (r + 0.008)], [d[0] * (r * bl + w(0.5)), y(0.6), d[1] * (r * bl + w(0.6)) - 0.008], [d[0] * (r * (long ? 0.98 : 0.95) + w(0.9)), y(1), d[1] * (r * (long ? 0.96 : 0.9) + w(1)) - 0.012]], 0.025, 0.4, 0.14, { n: 14, bout: long ? 0.35 : 0.9 }, t === 0 ? bas : meches); } } });
    if (!long) for (let i = 0; i < 46; i++) { const a = -50 + (i + h()) * 100 / 46, t = (i % 3) * 0.007; M([sp(84, a * 1.5, 0.272 + t), sp(64, a * 1.1, 0.298 + t), sp(44, a, 0.303 + t), sp(23 + h() * 3, a * 0.97, 0.281 + t)], 0.021, 0.42, 0.14, { bout: 0.8 }); }
    else [-1, 1].forEach((c) => { for (let i = 0; i < 10; i++) { const k = i / 9; M([sp(46 + k * 14, c * 3, 0.27), sp(50 - k * 2, c * (20 + k * 6), 0.289), sp(32, c * (46 + k * 5), 0.304), sp(6, c * (63 + k * 5), 0.3), sp(-16 - h() * 8, c * (70 + k * 6), 0.298)], 0.02, 0.42, 0.14, { n: 12, bout: 0.3 }); } });
  } else if (n === 8 || n === 9) {
    /* tirés en arrière vers une attache : queue de cheval ou chignon */
    const Q = n === 8 ? [0, 0.232, -0.185] : [0, 0.262, -0.13], q0 = hypot(Q[1], Q[2]), D = Q.map((v) => v / q0); volume(() => 0.014);
    pousse({ n: 760, ou: () => h() < 0.9, long: (q) => 0.277 * Math.acos(max(-1, min(1, sin(q.la * R) * D[1] + cos(q.la * R) * cos(q.a * R) * D[2]))) * 0.97, leve: (q, u) => 0.26 + 0.021 * pow(sin(Math.PI * (0.04 + 0.8 * u)), 0.7) + 0.005 * q.g, sens: (q, d) => [D[0] - d[0] + q.s * 0.05, D[1] - d[1], D[2] - d[2]], large: 0.019, plat: 0.3, pas: 9, fin: 10, bout: 0.3, base: 0.05 });
    if (n === 8) { W(new T.TorusGeometry(0.036, 0.016, 8, 20), 0, 0.25, -0.2, bas, 0.85); for (let i = 0; i < 70; i++) { const b = h() * 6.283, rr = Math.sqrt(h()), x = cos(b) * rr, y = sin(b) * rr, f = h() * 0.07; M([[x * 0.02, 0.235 + y * 0.014, -0.19 - y * 0.01], [x * 0.036, 0.325 + y * 0.03, -0.262 - y * 0.01], [x * 0.056 + 0.006, 0.315 + y * 0.036, -0.362 - y * 0.02], [x * 0.068 + 0.014, 0.16 + y * 0.01, -0.434 - y * 0.034], [x * 0.064 + 0.016, -0.03, -0.436 - y * 0.03], [x * 0.03 + 0.01, -0.2 - f, -0.4 - y * 0.02]], 0.02, 0.5, 0.2, { n: 12 }, bas); } }
    else { const Cx = [0, 0.352, -0.152]; W(new T.SphereGeometry(0.082, 20, 14), Cx[0], Cx[1], Cx[2]); for (let i = 0; i < 76; i++) { const y = (h() - 0.5) * 1.7, b = h() * 6.283, tr = 1.5 + h() * 1.4, pen = (h() - 0.5) * 1.1, pts = []; for (let k = 0; k <= 7; k++) { const u = k / 7, yy = max(-0.94, min(0.94, y + pen * (u - 0.5))), w = b + tr * u, r = Math.sqrt(1 - yy * yy), ra = 0.1 + 0.007 * sin(i); pts.push([Cx[0] + cos(w) * r * ra, Cx[1] + yy * ra * 0.84, Cx[2] + sin(w) * r * ra]); } const g = meche(T, pts.map((p) => [p[0] - Cx[0], p[1] - Cx[1], p[2] - Cx[2]]), 0.0185, 0.5, 0.12, { n: 12, m: 6, u0: h() * 0.83 }); W(g, Cx[0], Cx[1], Cx[2]); } W(new T.TorusGeometry(0.06, 0.016, 8, 24), 0, 0.284, -0.136, null, Math.PI / 2 - 0.25); for (let i = 0; i < 9; i++) { const c = i % 2 ? 1 : -1, a = c * (56 + h() * 20); M([sp(bord(a) + 5, a, 0.264), sp(bord(a) - 4, a + c * 2, 0.278), sp(bord(a) - 16 - h() * 8, a + c * (3 + h() * 5), 0.281)], 0.0055, 0.7, 0.3); } }
  } else if (n === 10) {
    /* deux nattes : trois brins qui passent l'un sur l'autre */
    volume(() => 0.014); [-1, 1].forEach((c) => { for (let i = 0; i < 100; i++) { const e = (i + h()) / 100, f = e < 0.55 ? sp(42 + e * 86, c * (2 + h()), 0.263) : sp(88 - (e - 0.55) * 200, 180 - c * 3, 0.264), a = c * (30 + e * 96), r = 0.281 + h() * 0.009; M([f, sp(64 - abs(e - 0.5) * 34, a * 0.72, r), sp(30 - e * 8, c * (58 + e * 62), r), [c * (0.252 + h() * 0.014) * lo, -0.035 - h() * 0.02, -0.035 - e * 0.05]], 0.019, 0.34, 0.14, { bout: 0.3 }); }
      for (let b = 0; b < 3; b++) for (let f = 0; f < 3; f++) { const pts = []; for (let k = 0; k <= 30; k++) { const u = k / 30, w = u * 17 + b * 2.0944, am = 0.024 * (1 - 0.45 * u), de = (f - 1) * 0.0085; pts.push([c * (0.272 * lo + 0.02 * sin(u * 2.4)) + am * sin(w) + de, -0.05 - u * 0.37, -0.03 + 0.07 * u + am * 0.62 * sin(2 * w) + de * 0.4]); } M(pts, 0.0165 * (1 - 0.1 * f), 0.85, 0.3, { n: 54, m: 6, bout: 1 }, bas); } const zx = c * (0.272 * lo + 0.0135); W(new T.TorusGeometry(0.017, 0.0085, 6, 14), zx, -0.424, 0.04, bas, Math.PI / 2); for (let i = 0; i < 12; i++) { const x = (h() - 0.5) * 0.03, z = (h() - 0.5) * 0.03; M([[zx + x * 0.5, -0.42, 0.04 + z * 0.5], [zx + x * 1.3, -0.455, 0.043 + z * 1.3], [zx + x * 1.2, -0.52 - h() * 0.03, 0.046 + z]], 0.011, 0.7, 0.3, null, bas); } });
  }
  fini();
}

/* ── La barbe : le même duvet, plus ou moins long, et des mèches pour la longue ── */
function barbe(at, n, F, ou) {
  if (!n || n === TROIS_JOURS) return; const T = at.T, m = masqueBarbe(n), px = (a) => (a / 360 + 0.25) * 2048, py = (la) => (90 - la) / 180 * 1024, fine = n === MOUSTACHE, bouc = n === BOUC, menton = (a, la) => exp(-pow(a / 38, 2)) * doux(-28, -50, la);
  const ms = at.pose(duvet(T, { point: surface(F), zone: [-88, 88, -72, 12], pas: 2.6, couches: 9, maille: 4.4, sombre: 0.5, ou: (a, la) => m(px(a), py(la)) * 1.04, long: (a, la) => fine || bouc ? 0.014 + 0.012 * menton(a, la) : 0.009 + 0.006 * doux(70, 40, abs(a)) + 0.011 * menton(a, la), penche: (x, y, z) => y > -0.36 && abs(x) < 0.36 ? [x * 3.4, -0.55, 0] : [-x * 0.5, -1.35, 0.25 * z] }), ou.poil, 0, 0, 0, ou.crane); ms.castShadow = false; ms.userData.vivant = true;
  if (n !== LONGUE) return; let gr = 90; const l = [], h = () => HASARD(gr++); for (let i = 0; i < 150; i++) { const b = (h() - 0.5) * 148, v = h(), t = (-36 - v * 26 + abs(b) * 0.3) * R, k = cos(b * R), x = sin(b * R), p = surface(F)(cos(t) * x, sin(t), cos(t) * k), bas = -0.315 - 0.12 * k * k - h() * 0.03, s = (h() - 0.5) * 0.05; l.push(meche(T, [[p[0] * 0.97, p[1], p[2] * 0.97], [p[0] * 1.03, p[1] - 0.045, p[2] * 1.06 + 0.008], [x * 0.165 + s * 0.4, (p[1] + bas) / 2 - 0.03, 0.065 + k * 0.165 - v * 0.02], [x * 0.085 + s, bas, 0.075 + k * 0.12 - v * 0.03]], 0.021, 0.5, 0.18, { n: 9, m: 5, u0: h() * 0.83 })); }
  at.pose(reunir(T, l), ou.chev, 0, 0, 0, ou.crane);
}

export { RASE, CRETE, CHAUVE, AFRO, TROIS_JOURS, LONGUE, meche, bord, surface, masqueBarbe, matieresCheveux, coiffure, barbe };
