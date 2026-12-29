import { HASARD, TUILE } from './rendu.js';

/* ───────── Le ciel : dégradés, bancs de nuages et nuage noir volumétrique, calculés au pixel ───────── */
class Ciel {
  constructor(T) {
    this.T = T; const A = new Uint8Array(65536), d = new Uint8Array(65536 * 4), v = (x) => ({ value: x }); for (let i = 0; i < 65536; i++) A[i] = HASARD(i * 0.713 + 5) * 255; for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const q = (y * 256 + x) * 4; d[q] = A[y * 256 + x]; d[q + 1] = A[((y + 17) & 255) * 256 + ((x + 37) & 255)]; d[q + 2] = TUILE[y * 256 + x] * 255; d[q + 3] = 255; }
    const n = this.bruit = new T.DataTexture(d, 256, 256, T.RGBAFormat); n.wrapS = n.wrapT = T.RepeatWrapping; n.magFilter = n.minFilter = T.LinearFilter; n.needsUpdate = true;
    this.U = { tN: v(n), t: v(0), orage: v(0), futur: v(0), asp: v(1.6), enfle: v(0), fl: v(0), z: v(new T.Vector2(0, 1)), so: v(new T.Vector2(0.62, 0.3)), nu: v(new T.Vector4(0.64, 0.86, 0.06, 0)), fp: v(new T.Vector3()), bo: v(new T.Vector3()) };
    this.mat = new T.ShaderMaterial({ uniforms: this.U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D tN; uniform float t, orage, futur, asp, enfle, fl; uniform vec2 z, so; uniform vec4 nu; uniform vec3 fp, bo;
      const vec4 B[7] = vec4[7](vec4(-1.15, -.12, 0., .74), vec4(-.5, .26, .1, .92), vec4(.38, .36, -.1, .98), vec4(1.1, -.02, .05, .76), vec4(0., -.2, .35, .86), vec4(1.68, -.24, 0., .46), vec4(-1.74, -.26, 0., .46));
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 r = texture2D(tN, (i.xy + vec2(37., 17.) * i.z + f.xy + .5) / 256.).rg; return mix(r.x, r.y, f.z); }
      float fbm(vec3 p){ return n3(p) * .52 + n3(p * 2.03 + 7.) * .27 + n3(p * 4.1 + 13.) * .14 + n3(p * 8.3 + 5.) * .07; }
      vec3 deg(float y, vec3 a, vec3 b, vec3 c, vec3 d, vec2 s){ vec3 k = mix(a, b, clamp(y / s.x, 0., 1.)); k = mix(k, c, clamp((y - s.x) / (s.y - s.x), 0., 1.)); return mix(k, d, clamp((y - s.y) / (1. - s.y), 0., 1.)); }
      float dens(vec3 p){ float m = -1.; vec3 S = vec3(1. + enfle * 1.9, 1. + enfle * .25, 1.); float R = 1. + enfle * .75; for (int i = 0; i < 7; i++) m = max(m, 1. - length((p - B[i].xyz * S) / (B[i].w * R * vec3(1.06, p.y < B[i].y ? .74 : 1., 1.)))); if (m < -.42) return 0.; vec3 q = p + vec3(t * .10, 0., t * .06); float e = n3(q * 1.7) * .52 + n3(q * 3.9 + 3.) * .30 + n3(q * 8.7 + 9.) * .18; return clamp((m + (e - .56) * 1.25) * 3., 0., 1.); }
      void main(){
        float y = z.x + z.y * (1. - vUv.y), jour = 1. - orage; vec2 p = vec2(vUv.x * asp, vUv.y); vec3 c = deg(y, vec3(.102, .071, .043), vec3(.227, .141, .071), vec3(.541, .310, .125), vec3(.816, .541, .227), vec2(.46, .78));
        c = mix(c, deg(y, vec3(.165, .102, .047), vec3(.478, .290, .110), vec3(.788, .525, .188), vec3(.902, .690, .306), vec2(.42, .78)), futur); c = mix(c, deg(y, vec3(.043, .035, .031), vec3(.110, .082, .071), vec3(.227, .165, .133), vec3(.353, .251, .188), vec2(.45, .8)), orage); c = pow(c, vec3(2.2));
        float ds = length((vUv - so) * vec2(asp, 1.)); c += jour * (vec3(1., .50, .17) * exp(-ds * 3.6) * .34 + vec3(1., .66, .28) * exp(-ds * ds * 70.) * .95);
        /* bancs de nuages lointains, bordés de lumière côté soleil */
        vec2 ve = normalize((so - vUv) * vec2(asp, 1.) + .0001) * .055; vec3 q = vec3(p.x * 2.1 + t * .014, p.y * 5.6, t * .012); float n = fbm(q), n2 = fbm(q + vec3(ve.x * 2.1, ve.y * 5.6, 0.)), d = smoothstep(.47, .74, n + (vUv.y < .5 ? (.5 - vUv.y) * .22 : 0.)), li = clamp((n - n2) * 4.2 + .32, 0., 1.);
        c = mix(c, mix(c * .62 + vec3(.012, .008, .006), vec3(1.05, .60, .25), li * li) * mix(1., .20, orage), d * mix(.62, .5, orage) * smoothstep(1.05, .5, y * .2 + vUv.y * .62));
        /* plafond d'orage */
        if (orage > .01) { float b = fbm(vec3(p.x * 2.6 - t * .05, p.y * 4.6, 4. + t * .05)), b2 = fbm(vec3(p.x * 2.6 - t * .05, p.y * 4.6 - .35, 4. + t * .05)), k = smoothstep(.30, .72, b * .75 + smoothstep(.36, .98, vUv.y) * .55) * orage; c = mix(c, vec3(.018, .014, .013) + vec3(.13, .10, .08) * clamp((b - b2) * 3. + .28, 0., 1.), k * .9); float g = exp(-length((vUv - bo.xy) * vec2(asp, 1.15)) * 4.2); c += (vec3(1., .62, .28) * (.10 + b * 1.4) * k + vec3(.12, .07, .03)) * g * bo.z * .95; }
        /* nuage noir : 22 tranches de brume éclairées une à une */
        vec2 o = (vUv - nu.xy) * vec2(asp, 1.) / nu.z; float a2 = dot(o * vec2(.42, .8), o * vec2(.42, .8)); c += vec3(.34, .17, .07) * exp(-a2 * .85) * jour * .42;
        float pl = smoothstep(.70, .95, n3(vec3(o.x * 9. + o.y * .7, o.y * 1.1 + t * 5., 3.))) * smoothstep(-3.3, -1.4, o.y) * smoothstep(-.25, -.8, o.y) * smoothstep(1.75, .9, abs(o.x)) * jour; c += vec3(.55, .42, .28) * pl * .22;
        if (abs(o.x) < 2.9 + enfle * 4.4 && o.y < 2. + enfle && o.y > -1.4 - enfle * 1.2) { float T = 1., g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), dz = .125 * (1. + enfle * .5); vec3 s = vec3(0.), L = normalize(vec3(-.12, -1., -.55));
          for (int i = 0; i < 22; i++) { vec3 r = vec3(o, 1.37 * (1. + enfle * .5) - (float(i) + g) * dz); float e = dens(r); if (e > .01) { float a = 1. - exp(-e * dz * 9.), om = exp(-dens(r + L * .16) * 2.2 - dens(r + L * .40) * 2.6 - dens(r + L * .95) * 1.5); vec3 k = mix(vec3(.0045, .0035, .004), vec3(.050, .040, .037), smoothstep(-.7, 1.2 + enfle, r.y) * (1. - e * .45)) + vec3(1., .43, .12) * om * (.10 + .30 * smoothstep(.75, .05, e)) * mix(1., .2, orage); vec3 f = r - vec3(fp.xy, .1); k += vec3(1., .68, .34) * fl * 1.15 / (.22 + dot(f, f) * 2.6) * (.35 + e * .65); s += T * a * k; T *= 1. - a; if (T < .03) break; } }
          c = c * T + s; }
        gl_FragColor = vec4(max(c, vec3(0.)), 1.); }` });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.fond = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { tS: v(null), m: v(0), px: v(new T.Vector2()), car: v(0), t: v(0), asp: this.U.asp }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `uniform sampler2D tS; uniform float m, car, t, asp; uniform vec2 px; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float semis(vec2 p, float n, float e){ p *= n; vec2 c = floor(p); float a = h(c), b = h(c + 7.7); vec2 q = fract(p) - .5 - (vec2(b, h(c + 3.1)) - .5) * .7; float d = length(q) * e; return step(.74, a) * (.35 + .65 * step(.9, a)) * (exp(-d * d * 260.) + .16 * exp(-d * 9.) * step(.965, a)) * (.55 + .45 * sin(t * (.6 + b * 1.8) + a * 40.)); }
      void main(){ vec2 u = mix(vUv, vec2(vUv.x, .62 - vUv.y * .5), m); vec3 c = (texture2D(tS, u + px * vec2(.4, .9)).rgb + texture2D(tS, u + px * vec2(-.9, .4)).rgb + texture2D(tS, u + px * vec2(.9, -.4)).rgb + texture2D(tS, u - px * vec2(.4, .9)).rgb) * .25 * (1. + m * .5); /* vu de loin, le ciel s'ouvre sur les étoiles */ if (car > .01) { vec2 p = vec2(vUv.x * asp, vUv.y); c = mix(c, c * vec3(.40, .36, .40) + vec3(.010, .006, .010), car); c += car * (1. - m) * (vec3(1., .82, .55) * semis(p, 17., 1.5) * 1.5 + vec3(1., .93, .82) * semis(p + 4.3, 34., 1.) * .7) * smoothstep(-.1, .45, vUv.y + .2); } gl_FragColor = vec4(c, 1.); }` })); this.fond.frustumCulled = false; this.fond.renderOrder = -1000;
  }
  taille(w, h) { const T = this.T; if (this.rt) this.rt.dispose(); const k = Math.min(1, 960 / w); this.rt = new T.WebGLRenderTarget(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), { type: T.HalfFloatType, depthBuffer: false }); this.U.asp.value = w / h; this.fond.material.uniforms.tS.value = this.rt.texture; this.fond.material.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); }
  liberer() { if (this.rt) this.rt.dispose(); this.bruit.dispose(); this.mat.dispose(); this.fond.material.dispose(); }
}

/* ───────── Foudre : des rubans lumineux posés dans la scène, donc pris par les rayons et l'étalonnage ───────── */
class Foudre {
  constructor(T, sc) { this.T = T; this.sc = sc; this.liste = []; this.w = this.h = 2; }
  ligne(a, b, rugueux, n) { let p = [a, b]; for (let i = 0; i < (n || 6); i++) { const o = [p[0]]; for (let j = 1; j < p.length; j++) { const u = p[j - 1], v = p[j], dx = v[0] - u[0], dy = v[1] - u[1], d = (Math.random() - 0.5) * rugueux; o.push([(u[0] + v[0]) / 2 - dy * d, (u[1] + v[1]) / 2 + dx * d], v); } p = o; } return p; }
  /* de a vers b, en pixels de la scène */
  naitre(a, b, o) {
    const R = Math.random, e = o.e || 2.2, tronc = this.ligne(a, b, o.rug || 0.6), long = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = Math.atan2(b[1] - a[1], b[0] - a[0]), tr = [{ p: tronc, e: e, u: 0, v: 1 }];
    for (let i = 0; i < (o.br || 0); i++) { const t = 0.08 + R() * 0.66, q = tronc[Math.floor(tronc.length * t)], an = dir + (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.65), l = long * (0.14 + R() * 0.28), f = [q[0] + Math.cos(an) * l, q[1] + Math.sin(an) * l], b2 = this.ligne(q, f, 0.7, 5); tr.push({ p: b2, e: e * 0.5, u: t, v: t + 0.3 }); if (R() < 0.65) { const w = b2[Math.floor(b2.length * 0.5)], a2 = an + (R() - 0.5) * 1.6; tr.push({ p: this.ligne(w, [w[0] + Math.cos(a2) * l * 0.55, w[1] + Math.sin(a2) * l * 0.55], 0.7, 4), e: e * 0.32, u: t + 0.15, v: t + 0.4 }); } }
    this.poser(tr, o);
  }
  poser(tr, o) {
    const T = this.T, P = [], K = [], I = []; tr.forEach((s) => { const p = s.p, n = p.length, d0 = P.length / 3; for (let i = 0; i < n; i++) { const A = p[Math.max(0, i - 1)], C = p[Math.min(n - 1, i + 1)]; let nx = -(C[1] - A[1]), ny = C[0] - A[0]; const l = Math.hypot(nx, ny) || 1, W = s.e * 8 * (i === n - 1 ? 0.5 : 1 - i / n * 0.35), u = s.u + (s.v - s.u) * i / n; nx = nx / l * W; ny = ny / l * W; [-1, 1].forEach((c) => { P.push((p[i][0] + nx * c) / this.w * 2 - 1, 1 - (p[i][1] + ny * c) / this.h * 2, 0); K.push(c, u, s.v > 1 ? 1 : 1 - i / n * 0.3); }); if (i < n - 1) { const k = d0 + i * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('k', new T.Float32BufferAttribute(K, 3)); g.setIndex(I);
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { a: { value: 0 }, r: { value: 0 } }, side: T.DoubleSide, transparent: true, depthTest: !o.devant, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: 'attribute vec3 k; varying vec3 vK; void main(){ vK = k; gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: 'uniform float a, r; varying vec3 vK; void main(){ if (vK.y > r) discard; float d = abs(vK.x); vec3 c = vec3(6.5, 5.8, 4.4) * smoothstep(.17, .05, d) + vec3(2.6, 1.55, .62) * exp(-d * 8.) + vec3(.55, .27, .09) * (1. - d) * (1. - d); gl_FragColor = vec4(c * a * vK.z, 1.); }' }));
    m.frustumCulled = false; m.renderOrder = o.devant ? 900 : -900; m.visible = false; this.sc.add(m); this.liste.push({ m: m, age: 0, f: o.f || 1, vie: o.vie || 0.95 });
  }
  /* un pas éclaireur, un coup de retour, une reprise, puis l'extinction */
  avancer(dt, fige) { const eclat = (a) => a < 0.07 ? 0.4 : a < 0.12 ? 1 : a < 0.16 ? 0.5 : a < 0.24 ? 1 : Math.exp(-(a - 0.24) * 6.5); this.liste = this.liste.filter((b) => { if (!fige) b.age += dt; const u = b.m.material.uniforms; u.r.value = fige ? 9 : b.age / 0.075; u.a.value = (fige ? 0.8 : eclat(b.age * 0.95 / b.vie)) * b.f; b.m.visible = true; if (b.age < b.vie) return true; this.oter(b); return false; }); }
  oter(b) { this.sc.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); }
  vider() { this.liste.forEach((b) => this.oter(b)); this.liste = []; }
  montrer(v) { this.liste.forEach((b) => { b.m.visible = v; }); }
}

export { Ciel, Foudre };
