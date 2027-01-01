/* ───────── Bruit procédural ───────── */
const HASARD = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const rebond = (k) => { const u = k - 1; return k <= 0 ? 0 : 1 + 2.9 * u * u * u + 1.9 * u * u; };
const lisser = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const DEUX_PI = Math.PI * 2;
const NB = 256;
const TUILE = (() => { /* bruit fractal périodique : 6 octaves, 256 × 256 */
  const d = new Float32Array(NB * NB); let amp = 0.5, tot = 0;
  for (let o = 0, p = 4; o < 6; o++, p *= 2, amp *= 0.52) { const g = new Float32Array(p * p); for (let i = 0; i < p * p; i++) g[i] = HASARD(i * 1.37 + o * 911); const e = NB / p; tot += amp; for (let y = 0; y < NB; y++) { const Y = Math.floor(y / e), v = y / e - Y, w = v * v * (3 - 2 * v), a = Y * p, b = ((Y + 1) % p) * p; for (let x = 0; x < NB; x++) { const X = Math.floor(x / e), f = x / e - X, u = f * f * (3 - 2 * f), X2 = (X + 1) % p; d[y * NB + x] += amp * ((g[a + X] * (1 - u) + g[a + X2] * u) * (1 - w) + (g[b + X] * (1 - u) + g[b + X2] * u) * w); } } }
  let mi = 9, ma = -9; for (let i = 0; i < d.length; i++) { d[i] /= tot; mi = Math.min(mi, d[i]); ma = Math.max(ma, d[i]); } for (let i = 0; i < d.length; i++) d[i] = (d[i] - mi) / (ma - mi); return d;
})();
const bruit = (x, y) => TUILE[(Math.floor(y) & 255) * NB + (Math.floor(x) & 255)];
const bruitL = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; return (bruit(X, Y) * (1 - u) + bruit(X + 1, Y) * u) * (1 - v) + (bruit(X, Y + 1) * (1 - u) + bruit(X + 1, Y + 1) * u) * v; };

/* ───────── Outils 3D partagés ───────── */
class Atelier {
  constructor(T) { this.T = T; this.graine = 1; this.mats = []; this.U = { uT: { value: 0 }, uO: { value: 0 }, uF: { value: 0 }, uL: { value: 0 }, uV: { value: 1 } }; }
  h() { return HASARD(this.graine++); }
  mat(c, o) { const m = new this.T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.02, flatShading: true }, o || {})); m.userData.r = m.roughness; this.mats.push(m); return m; }
  lisse(c, o) { return this.mat(c, Object.assign({ flatShading: false }, o || {})); }
  pose(geo, mat, x, y, z, parent) { const m = new this.T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
  toile(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); f(x, w, h); return c; }
  carte(c, rx, ry, brut) { const T = this.T, t = new T.CanvasTexture(c); if (!brut) t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 8; return t; }
  tex(w, h, f, rx, ry, brut) { return this.carte(this.toile(w, h, f), rx, ry, brut); }
  grain(x, w, h, n, teintes, lmin, lmax, epais) { for (let i = 0; i < n; i++) { x.fillStyle = teintes[Math.floor(this.h() * teintes.length)]; x.fillRect(this.h() * w, this.h() * h, lmin + this.h() * (lmax - lmin), epais); } }
  /* Une matière complète tirée d'un seul dessin : couleur, carte de relief et carte de rugosité, toutes passées au bruit. */
  trio(w, h, f, o) {
    o = Object.assign({ force: 2, bruit: 0.25, grainC: 0.16, rug: [0.6, 1], rl: 0, ech: 1, rx: 1, ry: 1, fois: 1 }, o || {}); const F = o.fois, grand = (g) => (x) => { x.scale(F, F); g(x, w / F, h / F); }; w *= F; h *= F; o.force *= F; const c = this.toile(w, h, grand(f)), fin = o.ech * NB / w < 0.99, x = c.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, w, h), p = d.data, N = w * h, H = new Float32Array(N), R = new Uint8ClampedArray(N * 4), L = new Uint8ClampedArray(N * 4), hc = o.haut ? this.toile(w, h, grand(o.haut)).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data : null, rc = o.brille ? this.toile(w, h, grand(o.brille)).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data : null;
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) {
      const q = i * 4, n = fin ? bruitL(k * o.ech * NB / w, j * o.ech * NB / h) * 0.8 + bruit(k * 1.7 + 31, j * 1.7) * 0.2 : bruit(k * o.ech * NB / w, j * o.ech * NB / h), lu = (p[q] * 0.3 + p[q + 1] * 0.59 + p[q + 2] * 0.11) / 255; H[i] = (hc ? hc[q] / 255 : o.inv ? 1 - lu : lu) * (1 - o.bruit) + n * o.bruit;
      const m = 1 + (n - 0.5) * 2 * o.grainC; p[q] *= m; p[q + 1] *= m; p[q + 2] *= m; const r = (rc ? rc[q] / 255 : o.rug[0] + (o.rug[1] - o.rug[0]) * Math.max(0, Math.min(1, n + (lu - 0.5) * o.rl))) * 255 * (rc ? 0.86 + n * 0.28 : 1); R[q] = R[q + 1] = R[q + 2] = r; R[q + 3] = 255;
    }
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) { const g = j * w, dx = (H[g + (k + w - 1) % w] - H[g + (k + 1) % w]) * o.force, dy = (H[((j + 1) % h) * w + k] - H[((j + h - 1) % h) * w + k]) * o.force, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = i * 4; L[q] = (dx * l * 0.5 + 0.5) * 255; L[q + 1] = (dy * l * 0.5 + 0.5) * 255; L[q + 2] = (l * 0.5 + 0.5) * 255; L[q + 3] = 255; }
    x.putImageData(d, 0, 0); const cv = (a) => { const e = document.createElement('canvas'); e.width = w; e.height = h; e.getContext('2d').putImageData(new ImageData(a, w, h), 0, 0); return this.carte(e, o.rx, o.ry, true); };
    return { map: this.carte(c, o.rx, o.ry), normalMap: cv(L), roughnessMap: cv(R), roughness: 1 };
  }
  /* Ajoute du code aux matières standard sans les réécrire */
  crochet(m, cle, vs, fs) { const U = this.U; m.onBeforeCompile = (s) => { s.uniforms.uT = U.uT; s.uniforms.uO = U.uO; s.uniforms.uF = U.uF; s.uniforms.uL = U.uL; s.uniforms.uV = U.uV; const e = 'uniform float uT, uO, uF, uL, uV;\n'; if (vs) s.vertexShader = e + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vs); if (fs) s.fragmentShader = e + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + fs); }; m.customProgramCacheKey = () => cle; return m; }
  /* Translucidité : la lumière de derrière traverse la matière */
  translucide(m, r, v, b, vs) { const f = (x) => x.toFixed(3); return this.crochet(m, 'trl' + [r, v, b].join() + (vs ? 'v' : ''), vs, '{ vec3 cT = vec3(0.); vec3 vT = normalize(vViewPosition);\n#if NUM_DIR_LIGHTS > 0\nfor (int i = 0; i < NUM_DIR_LIGHTS; i++) { vec3 lT = directionalLights[i].direction; float tT = pow(saturate(dot(vT, -normalize(lT + normal * .45))), 3.) * 1.2 + saturate(dot(-normal, lT)) * .3; cT += directionalLights[i].color * tT; }\n#endif\ntotalEmissiveRadiance += diffuseColor.rgb * cT * vec3(' + f(r) + ',' + f(v) + ',' + f(b) + '); }'); }
}
/* Fusionne les pièces fixes d'un groupe qui partagent la même matière : beaucoup moins d'appels au GPU. */
function fondre(T, racine, garder) {
  racine.updateMatrixWorld(true); const inv = racine.matrixWorld.clone().invert(), lots = new Map(), morts = [], neufs = [], m4 = new T.Matrix4();
  const visite = (o) => { if (o !== racine && (o.userData.vivant || (garder && !o.visible))) return; if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o !== racine) { const c = o.material.uuid + o.castShadow + o.receiveShadow; if (!lots.has(c)) lots.set(c, []); lots.get(c).push(o); } o.children.forEach(visite); }; visite(racine);
  lots.forEach((l) => {
    if (l.length < 2) return; const gs = l.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)); return g; }), n = gs.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), V = new Float32Array(n * 2); let k = 0;
    gs.forEach((g) => { P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); if (g.attributes.uv) V.set(g.attributes.uv.array, k * 2); k += g.attributes.position.count; g.dispose(); }); const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(V, 2));
    const m = new T.Mesh(G, l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = l[0].receiveShadow; morts.push.apply(morts, l); m.userData.vivant = true; racine.add(m); neufs.push(m);
  }); morts.forEach((o) => { if (garder) o.visible = false; else o.parent.remove(o); }); return { neufs: neufs, morts: morts };
}

/* ───────── Ciel HDR : un panorama calculé, bien plus lumineux que le blanc autour du soleil ───────── */
function cielHDR(T, id) {
  const W = 256, H = 128, d = new Uint16Array(W * H * 4), hf = T.DataUtils.toHalfFloat, n3 = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }, S = n3(-9, 10.5, 4.5), B = n3(2.4, 0.4, -8);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const la = ((j + 0.5) / H - 0.5) * Math.PI, lo = ((i + 0.5) / W - 0.5) * Math.PI * 2, x = Math.cos(la) * Math.cos(lo), y = Math.sin(la), z = Math.cos(la) * Math.sin(lo), a = Math.max(0, x * S[0] + y * S[1] + z * S[2]), b = Math.max(0, x * B[0] + y * B[1] + z * B[2]), hz = Math.exp(-Math.abs(y) * 3.4), nu = lisser(0.45, 0.75, bruitL(i * 1.0, j * 2.4)) * lisser(-0.1, 0.25, y); let r, v, c;
    if (id === 'orage') { r = 0.10 + hz * 0.17 + nu * 0.10; v = 0.09 + hz * 0.13 + nu * 0.085; c = 0.085 + hz * 0.10 + nu * 0.075; const e = Math.pow(a, 24) * 1.6; r += e; v += e * 0.92; c += e * 0.8; }
    else if (id === 'oasis') { const g = y > 0 ? 0 : 1; r = g ? 0.50 : 0.36 + hz * 0.50; v = g ? 0.38 : 0.44 + hz * 0.40; c = g ? 0.24 : 0.56 + hz * 0.16; const e = Math.pow(a, 34) * 1.6 + Math.pow(a, 900) * 26; r += e + nu * 0.4; v += e * 0.9 + nu * 0.36; c += e * 0.7 + nu * 0.28; }
    else if (id === 'banquise') { const g = y > 0 ? 0 : 1; r = g ? 0.52 : 0.34 + hz * 0.36; v = g ? 0.62 : 0.46 + hz * 0.34; c = g ? 0.74 : 0.66 + hz * 0.26; const e = Math.pow(a, 34) * 1.5 + Math.pow(a, 900) * 24; r += e + nu * 0.4; v += e * 0.93 + nu * 0.42; c += e * 0.82 + nu * 0.44; }
    else if (id === 'lave') { const g = y > 0 ? 0 : 1, f = Math.pow(b, 5) * 1.3; r = g ? 0.44 : 0.20 + hz * 0.62; v = g ? 0.15 : 0.13 + hz * 0.24; c = g ? 0.07 : 0.11 + hz * 0.08; const e = Math.pow(a, 34) * 1.4 + Math.pow(a, 900) * 22; r += e + f + nu * 0.3; v += e * 0.8 + f * 0.4 + nu * 0.14; c += e * 0.58 + f * 0.14 + nu * 0.08; }
    else if (id === 'mer') { const g = y > 0 ? 0 : 1; r = g ? 0.16 : 0.30 + hz * 0.34; v = g ? 0.34 : 0.46 + hz * 0.34; c = g ? 0.38 : 0.70 + hz * 0.22; const e = Math.pow(a, 34) * 1.5 + Math.pow(a, 900) * 26; r += e + nu * 0.5; v += e * 0.93 + nu * 0.48; c += e * 0.8 + nu * 0.42; }
    else { const g = y > 0 ? 0 : 1; r = 0.26 + hz * 0.50 + g * 0.18; v = 0.215 + hz * 0.30 + g * 0.09; c = 0.185 + hz * 0.13 + g * 0.03; const e = Math.pow(a, 34) * 1.6 + Math.pow(a, 900) * 26, f = Math.pow(b, 7) * 1.1 + Math.pow(b, 220) * 22; r += e + f; v += e * 0.86 + f * 0.62; c += e * 0.64 + f * 0.28; r += nu * 0.5; v += nu * 0.33; c += nu * 0.18; }
    const q = (j * W + i) * 4; d[q] = hf(r); d[q + 1] = hf(v); d[q + 2] = hf(c); d[q + 3] = hf(1);
  }
  const t = new T.DataTexture(d, W, H, T.RGBAFormat, T.HalfFloatType); t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t;
}

/* ───────── Ombres douces : la pénombre s'élargit avec la distance (PCSS) ───────── */
let douces = false;
function ombresDouces(T) {
  if (douces) return; douces = true; ['map_fragment', 'normal_fragment_maps', 'roughnessmap_fragment', 'emissivemap_fragment'].forEach((k) => { T.ShaderChunk[k] = T.ShaderChunk[k].replace(/texture2D\( (map|normalMap|roughnessMap|emissiveMap), vUv \)/g, 'texture2D( $1, vUv, -.6 )'); }); const c = T.ShaderChunk.shadowmap_pars_fragment, a = c.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', a); if (a < 0 || b < 0) return;
  T.ShaderChunk.shadowmap_pars_fragment = c.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
    float ang0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853, sB = 0., nBl = 0.;
    for (int i = 0; i < 5; i++) { float f = float(i), r = sqrt((f + .5) / 5.) * .0115, q = f * 2.3999632 + ang0; float z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + vec2(cos(q), sin(q)) * r)); if (z < shadowCoord.z) { sB += z; nBl += 1.; } }
    if (nBl > 0.) { float pen = clamp((shadowCoord.z - sB / nBl) * shadowRadius, 1.1 / shadowMapSize.x, .0125); shadow = 0.;
      for (int i = 0; i < 10; i++) { float f = float(i), r = sqrt((f + .5) / 10.) * pen, q = f * 2.3999632 + ang0; shadow += texture2DCompare(shadowMap, shadowCoord.xy + vec2(cos(q), sin(q)) * r, shadowCoord.z); } shadow /= 10.; }
    ` + c.slice(b);
}

/* ───────── Chaîne d'effets : occlusion, rayons, flou de mouvement, étalonnage ───────── */
class Rendu {
  constructor(T, gl) {
    this.T = T; this.gl = gl; this.sc = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.tri = new T.Mesh(g); this.tri.frustumCulled = false; this.sc.add(this.tri);
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', mk = (u, fs) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 vUv;\nfloat ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }\n' + fs, depthTest: false, depthWrite: false, toneMapped: false }), v = (x) => ({ value: x });
    this.mAO = mk({ tD: v(null), P: v(new T.Matrix4()), I: v(new T.Matrix4()) }, `uniform sampler2D tD; uniform mat4 P, I;
      vec3 pos(vec2 u){ vec4 c = I * vec4(u * 2. - 1., texture2D(tD, u).x * 2. - 1., 1.); return c.xyz / c.w; }
      void main(){ float z = texture2D(tD, vUv).x; if (z > .99999) { gl_FragColor = vec4(1.); return; } vec3 p = pos(vUv), n = normalize(cross(dFdx(p), dFdy(p))); float a = ign(gl_FragCoord.xy) * 6.2831853, o = 0., R = .62; vec2 e = vec2(P[0][0], P[1][1]) * .5 * R / -p.z;
        for (int i = 0; i < 10; i++) { float f = float(i), r = sqrt((f + .6) / 10.), q = f * 2.3999632 + a; vec3 d = pos(vUv + vec2(cos(q), sin(q)) * r * e) - p; float l = length(d); o += max(0., dot(n, d) / (l + .0001) - .14) * smoothstep(R * 1.7, R * .25, l); }
        gl_FragColor = vec4(clamp(1. - o * .29, 0., 1.), clamp(-p.z / 60., 0., 1.), 0., 1.); }`);
    this.mFlou = mk({ tA: v(null), px: v(new T.Vector2()) }, `uniform sampler2D tA; uniform vec2 px; void main(){ vec2 c = texture2D(tA, vUv).xy; float s = c.x, w = 1.; for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) { vec2 t = texture2D(tA, vUv + (vec2(float(i), float(j)) + .5) * px).xy; float k = exp(-abs(t.y - c.y) * 420.); s += t.x * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.); }`);
    this.mRai = mk({ tC: v(null), tD: v(null), tB: v(null), L: v(new T.Vector2(0.5, 0.2)), k: v(1), asp: v(1.6), t: v(0) }, `uniform sampler2D tC, tD, tB; uniform vec2 L; uniform float k, asp, t; void main(){ vec2 d = (L - vUv) / 22. * .92, u = vUv + d * ign(gl_FragCoord.xy); vec3 s = vec3(0.); float w = 1.; for (int i = 0; i < 22; i++) { float m = step(.99999, texture2D(tD, u).x); vec3 c = min(texture2D(tC, u).rgb, vec3(6.)); s += c * m * w * max(0., dot(c, vec3(.3, .59, .11)) - .2); w *= .955; u += d; } vec2 q = vUv - L; float an = atan(q.y, q.x * asp), po = texture2D(tB, vec2(an * .32 + t * .006, .3 + t * .004)).r; gl_FragColor = vec4(s / 22. * k * (.35 + 1.5 * po * po), 1.); }`);
    this.mFin = mk({ tC: v(null), tD: v(null), tA: v(null), tR: v(null), I: v(new T.Matrix4()), Q: v(new T.Matrix4()), pio: v(new T.Vector4(0, -99, 0, 0)), pv: v(new T.Vector3()), VP: v(new T.Matrix4()), flou: v(0), ao: v(1), rai: v(1), orage: v(0), futur: v(0), flash: v(0), t: v(0), fondu: v(0), mer: v(0), px: v(new T.Vector2()) }, `uniform float mer; uniform sampler2D tC, tD, tA, tR; uniform mat4 I, Q, VP; uniform vec4 pio; uniform vec3 pv; uniform float flou, ao, rai, orage, futur, flash, t, fondu; uniform vec2 px;
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main(){ float z = texture2D(tD, vUv).x, g = ign(gl_FragCoord.xy + fract(t) * 61.); vec3 c = texture2D(tC, vUv).rgb;
        /* flou de mouvement : on rejoue la position de chaque pixel à l'image précédente */
        if (flou > 0. && z < .99999) { vec4 n = vec4(vUv * 2. - 1., z * 2. - 1., 1.), w = I * n; w /= w.w; vec4 a = length(w.xyz - pio.xyz) < pio.w ? VP * vec4(w.xyz - pv, 1.) : Q * w; vec2 ve = length(w.xz) < 7.5 ? (vUv - (a.xy / a.w * .5 + .5)) * flou : vec2(0.); float l = length(ve); if (l > .0008) { ve *= min(1., .034 / l); vec3 s = c; for (int i = 0; i < 9; i++) s += texture2D(tC, vUv + ve * ((float(i) + g) / 9. - .5)).rgb; c = s / 10.; } }
        /* occlusion ambiante : creux et contacts, sans salir les zones très éclairées */
        float lu = dot(c, vec3(.2126, .7152, .0722)); if (z < .99999) c *= mix(vec3(1.), mix(vec3(.30, .20, .15), vec3(1.), texture2D(tA, vUv).x), ao * (1. - .55 * smoothstep(.5, 1.6, lu)));
        c += (texture2D(tR, vUv + px * vec2(.7, .7)).rgb + texture2D(tR, vUv + px * vec2(-.7, .7)).rgb + texture2D(tR, vUv + px * vec2(.7, -.7)).rgb + texture2D(tR, vUv - px * .7).rgb) * .25 * rai;
        /* étalonnage : exposition, courbe filmique, teintes d'ombre et de lumière, saturation, vignettage */
        c *= mix(1.0, 1.10, orage) + flash * .12; c = c * (1. + c * .16) / (1. + c * .52); lu = dot(c, vec3(.2126, .7152, .0722)); float so = 1. - smoothstep(0., .34, lu), ha = smoothstep(.32, .95, lu);
        c *= mix(vec3(1.), mix(mix(vec3(1.05, .97, .90), vec3(.96, .99, 1.05), mer), vec3(.90, .97, 1.10), orage), so * .8); c *= mix(vec3(1.), mix(mix(mix(vec3(1.05, 1.0, .90), vec3(1.03, 1.0, .95), mer), vec3(1.08, .99, .82), futur), vec3(1.02, 1., .95), orage), ha * .8);
        lu = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(lu), c, mix(1.06 + mer * .06, .80, orage)); c = clamp(mix(c, vec3(max(c.r, max(c.g, c.b))), smoothstep(.95, 2.2, max(c.r, c.g)) * .3), 0., 1.); c = mix(c, c * c * (3. - 2. * c), .34); vec2 q = vUv - .5; c *= 1. - dot(q, q) * mix(.42, .72, orage);
        c = srgb(clamp(c, 0., 1.)); float f = mix(1., smoothstep(0., .14, vUv.y) * smoothstep(1., .86, vUv.y), fondu); gl_FragColor = vec4(c * f, f); }`);
    /* renfort de netteté adaptatif : fort sur les textures, retenu sur les bords déjà contrastés */
    this.mLis = mk({ tL: v(null), px: v(new T.Vector2()), f: v(0.6) }, `uniform sampler2D tL; uniform vec2 px; uniform float f; void main(){ vec4 m = texture2D(tL, vUv); vec3 a = texture2D(tL, vUv + vec2(0., px.y)).rgb, b = texture2D(tL, vUv - vec2(0., px.y)).rgb, c = texture2D(tL, vUv + vec2(px.x, 0.)).rgb, d = texture2D(tL, vUv - vec2(px.x, 0.)).rgb, e = m.rgb, mi = min(e, min(min(a, b), min(c, d))), ma = max(e, max(max(a, b), max(c, d)));
      vec3 w = sqrt(clamp(min(mi, 1. - ma) / max(ma, vec3(.001)), 0., 1.)) * -mix(.125, .2, f); gl_FragColor = vec4(clamp((e + (a + b + c + d) * w) / (1. + 4. * w) + (ign(gl_FragCoord.xy) - .5) * .0055 * m.a, 0., 1.), m.a); }`);
    this.mFin.blending = this.mLis.blending = T.NoBlending; this.niveau = 0; this.vp = new T.Matrix4(); this.vp0 = new T.Matrix4(); this.mo0 = null; this.m1 = new T.Matrix4(); this.m2 = new T.Matrix4();
  }
  taille(w, h, niveau) { this.lib(); this.niveau = niveau; this.nets = this.jeu(w, h, niveau < 2 ? 4 : niveau < 3 ? 2 : 0); this.vifs = niveau ? this.jeu(w * 0.72, h * 0.72, 2) : this.nets; this.prendre(false); this.mo0 = null; }
  jeu(w, h, ech) {
    const T = this.T, W = Math.max(2, Math.floor(w)), H = Math.max(2, Math.floor(h)), o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }, u8 = { type: T.UnsignedByteType }, mi = (k, x) => new T.WebGLRenderTarget(Math.max(2, Math.floor(W / k)), Math.max(2, Math.floor(H / k)), Object.assign({}, o, x || {})), j = { w: W, h: H, A: new T.WebGLRenderTarget(W, H, Object.assign({}, o, { depthBuffer: true, samples: ech })), ao1: mi(2, u8), ao2: mi(2, u8), ra: mi(4), li: mi(1) };
    j.A.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType); return j;
  }
  prendre(vif) { this.vif = vif; Object.assign(this, vif ? this.vifs : this.nets); }
  lib() { [this.nets, this.vifs].forEach((j, n) => { if (!j || (n && j === this.nets)) return; j.A.depthTexture.dispose(); [j.A, j.ao1, j.ao2, j.ra, j.li].forEach((c) => c.dispose()); }); this.nets = this.vifs = null; }
  passe(m, cible) { this.tri.material = m; this.gl.setRenderTarget(cible); this.gl.render(this.sc, this.cam); }
  image(sc, cam, monde, s) {
    const gl = this.gl, U = this.mFin.uniforms, R = this.mRai.uniforms, A = this.A; gl.setRenderTarget(A); gl.clear(); gl.render(sc, cam); gl.shadowMap.autoUpdate = false; const D = A.depthTexture, C = A.texture;
    if (this.niveau < 3) { const u = this.mAO.uniforms; u.tD.value = D; u.P.value.copy(cam.projectionMatrix); u.I.value.copy(cam.projectionMatrixInverse); this.passe(this.mAO, this.ao1); this.mFlou.uniforms.tA.value = this.ao1.texture; this.mFlou.uniforms.px.value.set(1 / this.ao1.width, 1 / this.ao1.height); this.passe(this.mFlou, this.ao2); }
    R.tC.value = s.lux || C; R.tD.value = D; R.tB.value = s.bruit; R.L.value.set(s.lx, s.ly); R.k.value = s.lk; R.asp.value = this.w / this.h; R.t.value = s.t; this.passe(this.mRai, this.ra);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const M = monde.matrixWorld; if (!this.mo0) { this.mo0 = M.clone(); this.vp0.copy(this.vp); }
    U.I.value.copy(this.vp).invert(); U.Q.value.copy(this.vp0).multiply(this.mo0).multiply(this.m2.copy(M).invert()); U.VP.value.copy(this.vp0); U.tC.value = C; U.tD.value = D; U.tA.value = this.ao2.texture; U.tR.value = this.ra.texture; U.px.value.set(1 / this.ra.width, 1 / this.ra.height); U.ao.value = this.niveau < 3 ? 1 : 0; U.flou.value = this.niveau < 3 && s.dt ? Math.min(2, 0.0125 / s.dt) * s.flou : 0;
    U.orage.value = s.orage; U.mer.value = s.mer; U.futur.value = s.futur; U.flash.value = s.flash; U.t.value = s.t; U.fondu.value = s.fondu; U.pio.value.copy(s.pio); U.pv.value.copy(s.pv); this.passe(this.mFin, this.li); this.mLis.uniforms.tL.value = this.li.texture; this.mLis.uniforms.px.value.set(1 / this.w, 1 / this.h); this.passe(this.mLis, null); this.mo0.copy(M); this.vp0.copy(this.vp); gl.shadowMap.autoUpdate = true;
  }
  liberer() { this.lib(); [this.mAO, this.mFlou, this.mRai, this.mFin, this.mLis].forEach((m) => m.dispose()); }
}

export { HASARD, rebond, lisser, DEUX_PI, NB, TUILE, bruit, bruitL, Atelier, fondre, cielHDR, ombresDouces, Rendu };
