import { ILES, VIVANTES } from './scene.js';
import { DEUX_PI, bruitL, fondre, lisser } from './rendu.js';
import { Ile } from './ile.js';
import { NIVEAU } from './navettes.js';

/* ───────── Le pays autour des îles posées : sable, neige ou roche noire. Un fossé entoure chaque île, rempli d'eau ou de lave :
   on voit d'un coup d'œil où elle finit. Chaque pays se décrit dans le fichier de son monde et s'inscrit dans TERRES :
     pays(I) : la matière du pays ; ombre : la couleur des ombres posées dessus
     relief(x, z, d) : la hauteur du pays, à `d` du bord d'une île ; rive : le talus du fossé, [distance, hauteur, part du pays], jusqu'à rejoindre le pays
     fosse : ce qui le remplit, voir `liquide` ; absent, il n'y a pas de fossé ; source : de combien le pays se creuse sous le lac, s'il y en a un ;
     fleuve(x) : la place d'un fleuve, en z depuis l'Accueil, et sa demi-largeur `lit` ; peupler : des listes d'objets posés sur le pays ───────── */
const TERRES = {}, N = 150, FOND = 1.5, TACHES = {};
/* Le lac : sa place depuis l'Accueil, et sa taille. Assez loin pour ne pas toucher les fossés */
const LAC = [-14.7, 3.1], TAILLE = 0.78;
/* Un disque d'eau ou de lave : uv.x vaut 1 au milieu, 0 au bord */
const rond = (T, r) => { const g = new T.CircleGeometry(r, 64).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, i ? 0 : 1, 0); return g; };
Object.assign(Ile.prototype, {
  /* À quelle distance du bord de l'île la plus proche. `sauf` : sans compter celle-là */
  loinDesIles(x, z, sauf) { let d = 99; VIVANTES.forEach((k) => { if (k === sauf) return; const p = this.place[k]; d = Math.min(d, Math.hypot(x - p.x, z - p.z) - ILES[k].rayon - 1); }); return d; },
  /* La hauteur du pays, sans ses fossés */
  terrain(x, z) {
    const D = TERRES[this.monde2.terre]; let y = NIVEAU + D.relief(x, z, this.loinDesIles(x, z)); if (D.fleuve) { const e = Math.abs(z - this.place[0].z - D.fleuve(x - this.place[0].x)) / D.lit + (bruitL(x * 11, z * 11) - 0.5) * 0.3, b = lisser(1.1, 2.4, e); y = (y * b + (NIVEAU + 0.12) * (1 - b)) - 1.2 * lisser(1.25, 0.6, e); }
    if (D.source) { const s = Math.hypot((x - this.place[0].x - LAC[0]) / 1.15, z - this.place[0].z - LAC[1]) / TAILLE, b = lisser(3.2, 6.5, s); y = y * b + (NIVEAU + 0.02) * (1 - b) - D.source * lisser(4.0, 1.9, s + (bruitL(x * 9, z * 9) - 0.5) * 1.2); } return y;
  },
  /* Le relief, calculé une fois sur une grille serrée au milieu et large au loin : hauteurs et pentes */
  leverRelief(t) {
    const L = N + 1, e = (i) => { const u = i / N * 2 - 1; return 52 * u + 330 * Math.pow(u, 5); }, X = Float64Array.from({ length: L }, (_, i) => e(i)), Z = X.map((v) => v - 10), H = new Float32Array(L * L), A = new Float32Array(L * L * 3); for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) H[j * L + i] = this.terrain(X[i], Z[j]);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const a = Math.max(0, i - 1), b = Math.min(N, i + 1), c = Math.max(0, j - 1), d = Math.min(N, j + 1), x = (H[j * L + a] - H[j * L + b]) / (X[b] - X[a]), z = (H[c * L + i] - H[d * L + i]) / (Z[d] - Z[c]), l = Math.hypot(x, 1, z); A.set([x / l, 1 / l, z / l], (j * L + i) * 3); } t.relief = { X, Z, H, A };
  },
  /* Ce que vaut la grille en ce point, sur le triangle exact du sol : sa hauteur, ou l'un des trois nombres de sa pente */
  surSol(x, z, pente) {
    const { X, Z, H, A } = this.terre.relief, L = N + 1, ou = (G, v) => { let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (G[m] > v) b = m; else a = m; } return a; }, i = ou(X, x), j = ou(Z, z), u = (x - X[i]) / (X[i + 1] - X[i]), w = (z - Z[j]) / (Z[j + 1] - Z[j]), g = (q) => (pente === undefined ? H[q] : A[q * 3 + pente]), q = j * L + i;
    return u + w <= 1 ? g(q) * (1 - u - w) + g(q + 1) * u + g(q + L) * w : g(q + L + 1) * (u + w - 1) + g(q + 1) * (1 - w) + g(q + L) * (1 - u);
  },
  /* Une matière du pays : des images qui se répètent loin, et une brume qui avale l'horizon */
  matierePays(cle, teinte, images, o, plus) {
    const net = (m, a) => { const q = m.clone(); q.anisotropy = a; /* le pays remplit l'écran : au-delà, l'image ralentit */ q.needsUpdate = true; return q; }, [jour, nuit] = o.loin.map((c) => 'vec3(' + c.map((v) => v.toFixed(3)).join() + ')');
    return this.at.crochet(this.at.lisse(teinte, { map: net(images.map, 2), normalMap: net(images.normalMap, 1), roughness: o.roughness || 0.94, metalness: o.metal || 0.02, ...(o.braise ? { emissive: 0xffffff, emissiveMap: net(o.braise, 2), emissiveIntensity: 1.5 } : {}) }), cle, '', (plus || '') + '{ float lD = length(vViewPosition), bD = smoothstep(' + (o.brume || [34, 190]).map((v) => v.toFixed(1)).join() + ', lD); ' + (o.metal ? 'reflectedLight.directDiffuse *= 1. - bD; reflectedLight.indirectDiffuse *= 1. - bD; reflectedLight.directSpecular *= 1. - bD; reflectedLight.indirectSpecular *= 1. - bD; ' : 'reflectedLight.directDiffuse *= 1. - bD * .75; reflectedLight.indirectDiffuse *= 1. - bD * .75; ') + 'totalEmissiveRadiance += mix(' + jour + ', ' + nuit + ', uO) * bD * .8; }');
  },
  /* De l'eau ou de la lave. `bords` et `fond` : ses deux couleurs ; `ciel` : ce qui s'y reflète ; `glacons`, `lave` : 0 ou 1. uv.x va de 0 au bord à 1 au milieu */
  liquide(o) {
    const v = (x) => ({ value: x }), T = this.T, c = (q) => v(new T.Vector3(...q)); return new T.ShaderMaterial({ uniforms: { tN: v(this.grainTex), uT: this.at.U.uT, uO: this.at.U.uO, cA: c(o.bords), cB: c(o.fond), cC: c(o.ciel), gl: v(o.glacons || 0), la: v(o.lave || 0) }, transparent: true, toneMapped: false,
      vertexShader: 'varying vec3 vW; varying vec2 vP; varying float vF; void main(){ vP = position.xz; vF = uv.x; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D tN; uniform float uT, uO, gl, la; uniform vec3 cA, cB, cC; varying vec3 vW; varying vec2 vP; varying float vF;
      float n(vec2 p){ return texture2D(tN, p).b; } float h(vec2 p){ return n(p * .05 + uT * .006) * .6 + n(p * .14 - uT * .009) * .4; }
      vec2 hz(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      /* des plaques qui flottent : x, l'écart au bord de la plaque ; y, son numéro au hasard */
      vec2 plaque(vec2 p){ vec2 i = floor(p), q = fract(p); float a = 9., b = 9., d = 0.; for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) { vec2 g = vec2(float(k), float(j)), o = hz(i + g); float e = length(g + .1 + o * .8 - q); if (e < a) { b = a; a = e; d = o.x; } else if (e < b) b = e; } return vec2(b - a, d); }
      void main(){
        float f = smoothstep(0., .8, vF + (n(vP * .1) - .5) * .5);
        if (la > .5) { float a = n(vP * .055 + vec2(uT * .0035, uT * .002)), b = n(vP * .15 + a * .25 - uT * .005), t = a * .5 + b * .5; vec2 q = plaque(vP * .42 + (b - .5) * .6 + uT * .008); vec3 c = mix(vec3(1.95, .60, .05), vec3(1.2, .17, .016), smoothstep(.34, .60, t)); float k = smoothstep(.08, .16, q.x + (b - .5) * .1) * step(.3, q.y); c = mix(c, vec3(.15, .045, .028) * (.7 + .8 * b) + vec3(.5, .08, .01) * smoothstep(.34, .12, q.x), k); c *= .88 + .12 * sin(uT * .9 + a * 20.); gl_FragColor = vec4(c, 1.); return; }
        vec3 V = normalize(cameraPosition - vW); float e = .14, a = h(vP), dx = h(vP + vec2(e, 0.)) - a, dz = h(vP + vec2(0., e)) - a; vec3 N = normalize(vec3(-dx * 3.2, 1., -dz * 3.2)), c = mix(cA, cB, f) * (.8 + a * .5);
        c = mix(c, cC, (.03 + .97 * pow(1. - max(0., dot(N, V)), 5.)) * .8); float s = smoothstep(.78, .9, n(vP * vec2(.8, 1.7) + uT * .04)) * smoothstep(.66, .8, n(vP * vec2(.6, 1.3) - uT * .035)); c += vec3(1.3, 1.15, .8) * s * .35 * (1. - uO);
        float g = 0.; if (gl > .5) { vec2 q = plaque(vP * .72 + (n(vP * .12) - .5) * .5 + uT * .007); float r = q.x + (n(vP * .5) - .5) * .05; g = smoothstep(.07, .10, r) * step(.38, q.y); c = mix(c, mix(vec3(.50, .78, .90), vec3(.86, .93, .98), smoothstep(.10, .19, r)) * (.86 + .16 * n(vP * .9)), g); }
        c = mix(c, c * .32, uO * .8); gl_FragColor = vec4(c, mix(mix(.34, .94, smoothstep(0., .45, vF)), 1., g)); }` });
  },

  /* ── Construire ── */
  batirTerre(id) {
    const D = TERRES[id], t = this.terres[id] = { id: id, g: new this.T.Group(), niv: [], taches: [], mat: D.pays(this), eau: D.fosse ? this.liquide(D.fosse) : null }; t.g.userData.vivant = true; this.sc.add(t.g);
    t.sol = this.at.pose(new this.T.BufferGeometry(), t.mat, 0, 0, 0, t.g); t.sol.castShadow = false; t.sol.frustumCulled = false; t.sol.renderOrder = 3; /* dessiné en dernier : ce qui est déjà devant ne se calcule pas deux fois */ return t;
  },
  nappe(p, u, d, mat) { const T = this.T, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(d); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.userData.vivant = true; m.receiveShadow = true; return m; },
  /* Le sol est refait quand les îles changent de place, et quand la source apparaît */
  semerTerre() {
    const t = this.terre; if (!t) return; const cle = this.place.map((p) => p.x.toFixed(1) + p.z.toFixed(1)).join() ;  if (cle === t.cle) return; t.cle = cle; this.leverRelief(t);
    const { X, Z, H, A } = t.relief, L = N + 1, P = [], U = [], I = [], D = [], vu = (...l) => !l.every((q) => D[q] < -1.5) && !l.every((q) => D[q] > 0.9 && D[q] < 3.2); /* ce que les îles et leurs talus cachent n'est pas dessiné */
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = j * L + i, d = this.loinDesIles(X[i], Z[j]); D.push(d); P.push(X[i], H[q] - FOND * lisser(2.9, 2.0, d), Z[j]); U.push(X[i] * 0.2, -Z[j] * 0.2); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * L + i; if (vu(q, q + L, q + 1)) I.push(q, q + L, q + 1); if (vu(q + 1, q + L, q + L + 1)) I.push(q + 1, q + L, q + L + 1); }
    const s = this.nappe(P, U, I, t.mat); s.geometry.setAttribute('normal', new this.T.Float32BufferAttribute(A, 3)); t.sol.geometry.dispose(); t.sol.geometry = s.geometry; if (t.bords) this.defaire(t.bords, ''); const B = t.bords = new this.T.Group(); t.g.add(B);
    /* le talus de chaque fossé, plus fin que le pays, puis ce qui le remplit. Entre deux îles proches, il s'arrête à mi-chemin */
    const rive = [...TERRES[t.id].rive, ...[2.85, 3.1, 3.35, 3.7, 4.1].map((e0) => [e0, 0, 1])], M = 144, K = rive.length; VIVANTES.forEach((k) => {
      const c = this.place[k], R = ILES[k].rayon + 1, p = [], u = [], d = [], q = [], v = [], f = []; for (let i = 0; i <= M; i++) { const a = (i % M) / M * DEUX_PI, co = Math.cos(a), si = Math.sin(a), w = (bruitL(co * 30 + 90 + k * 20, si * 30 + 90) - 0.5) * 0.9, reste = (r) => this.loinDesIles(c.x + co * r, c.z + si * r, k) - (r - R);
        let max = R + 5; if (reste(max) < 0) { let bas = R; for (let n = 0; n < 12; n++) { const m = (bas + max) / 2; if (reste(m) < 0) max = m; else bas = m; } max += 0.03; }
        rive.forEach(([e0, y0, m], j) => { const r = Math.min(max, R + e0 + w * (1 - m)), x = c.x + co * r, z = c.z + si * r, y = NIVEAU + y0; p.push(x, y + (this.surSol(x, z) + 0.012 - y) * m, z); u.push(x * 0.2, -z * 0.2); if (i < M && j < K - 1) { const n = i * K + j; d.push(n, n + K, n + 1, n + 1, n + K, n + K + 1); } });
        [-0.75, 0.55, 2.0].forEach((e0, j) => { const r = R + e0; q.push(c.x + co * r, NIVEAU + 0.07, c.z + si * r); v.push(j === 1 ? 1 : 0, 0); if (i < M && j < 2) { const n = i * 3 + j; f.push(n, n + 3, n + 1, n + 1, n + 3, n + 4); } }); }
      /* le talus prend peu à peu l'éclairage du pays : on ne voit pas où l'un s'arrête */
      const ta = this.nappe(p, u, d, t.mat); ta.renderOrder = 2; const no = ta.geometry.attributes.normal, v3 = this.v3; for (let i = 0; i <= M; i++) for (let j = 0; j < K; j++) { const n = i * K + j, m = rive[j][2]; if (m) { const y = [0, 1, 2].map((e) => this.surSol(p[n * 3], p[n * 3 + 2], e)); v3.set(...y).normalize(); no.setXYZ(n, no.getX(n) * (1 - m) + v3.x * m, no.getY(n) * (1 - m) + v3.y * m, no.getZ(n) * (1 - m) + v3.z * m); } }
      B.add(ta); if (t.eau) { const eau = this.nappe(q, v, f, t.eau); eau.renderOrder = 1; B.add(eau); }
    });
    t.niv.forEach((g) => this.defaire(g, 'terre')); t.niv = []; TERRES[t.id].peupler.forEach((f, n) => { const g = t.niv[n] = new this.T.Group(); g.userData.vivant = true; t.g.add(g); f(this, g, (x, z) => this.surSol(x, z), this.place[0]); this.finir(g, n); });
  },
  /* De petits groupes autour de chaque île, loin des pontons, des autres îles et de la source. f(g, x, y, z, i, k, hasard) */
  semerAutour(g, n, h, f) {
    const A = this.place[0], D = TERRES[this.monde2.terre]; VIVANTES.forEach((k) => { const q = new this.T.Group(), p = this.place[k], R = ILES[k].rayon; q.userData.vivant = true; g.add(q); for (let i = 0; i < n; i++) { const a = h(i * 5 + k * 31) * DEUX_PI, r = R + 3.9 + h(i * 7 + k * 13 + 2) * 5.5, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.cos(a - this.angleQuai(k)) > 0.86 || this.loinDesIles(x, z, k) < 2.6 || (D.source && Math.hypot(x - A.x - LAC[0], z - A.z - LAC[1]) < 5) || (D.fleuve && Math.abs(z - A.z - D.fleuve(x - A.x)) < D.lit + 1.2) || (this.monde2.vides || []).some((q) => Math.hypot(x - A.x - q[0], z - A.z - q[1]) < q[2]) || (k === 5 && Math.abs(x - p.x) < 3 && z < p.z) /* rien ne pousse au-dessus du volcan */) continue; f(q, x, this.surSol(x, z) - 0.06, z, i, k, h(i + k)); } fondre(this.T, q); q.traverse((o) => { o.castShadow = false; }); });
  },
  /* La plus grande taille permise : devant une île, rien ne doit la cacher */
  /* un bâtiment posé ici se dresserait entre la caméra et une île */
  masque(x, z) { return this.tailleMax(x, z) < 3; },
  tailleMax(x, z) { let e = 9; VIVANTES.forEach((k) => { const p = this.place[k], R = ILES[k].rayon, d = z - p.z; if (Math.abs(x - p.x) < R + 3.5 && d > R - 1 && d < 21) e = Math.min(e, (d - R + 1) * 0.17); }); return e; },
  /* Les ombres hors des îles : des taches douces posées sur le sol. La vraie lumière du soleil ne couvre que l'île du moment */
  tache(niv, x, z, a, b) { const t = this.terre.taches; (t[niv] || (t[niv] = [])).push([x, z, a, b]); },
  finir(g, niv) {
    const T = this.T, D = this.terre, l = D.taches[niv] || [], n = 6, P = [], U = [], I = [], co = Math.cos(0.46), si = Math.sin(0.46); D.taches[niv] = []; fondre(T, g); g.traverse((o) => { o.castShadow = false; });
    l.forEach(([x, z, a, b]) => { const o = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / n * 2 - 1, X = x + u * a * co + v * b * si, Z = z - u * a * si + v * b * co; P.push(X, this.surSol(X, Z) + 0.035, Z); U.push(i / n, j / n); if (i < n && j < n) { const q = o + j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } } });
    if (!this.mTache) { const t = this.at.tex(64, 64, (q) => { const d = q.createRadialGradient(32, 32, 4, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,.62)'); d.addColorStop(0.55, 'rgba(255,255,255,.42)'); d.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = d; q.fillRect(0, 0, 64, 64); }); this.mTache = (c) => TACHES[c] || (TACHES[c] = new T.MeshBasicMaterial({ map: t, color: c, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
    const m = this.nappe(P, U, I, this.mTache(TERRES[D.id].ombre)); m.receiveShadow = false; m.renderOrder = 1; g.add(m);
  },
  /* ── L'air : la neige qui tombe, ou des braises qui montent ── */
  flocons(monde) {
    const id = monde.cle, A = this.airsMonde || (this.airsMonde = {}); Object.keys(A).forEach((n) => { A[n].visible = n === id; }); const o = monde.air; if (!o || A[id]) return; const T = this.T, p = []; for (let i = 0; i < o.n; i++) p.push((this.at.h() - 0.5) * 24, this.at.h() * 9, (this.at.h() - 0.5) * 20); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const c = new T.Color(...o.couleur);
    const m = A[id] = new T.Points(g, new T.ShaderMaterial({ uniforms: { uT: this.at.U.uT, uO: this.at.U.uO, px: this.uAir.px, c: { value: c }, v: { value: o.vitesse }, z: { value: o.taille } }, transparent: true, depthWrite: false, toneMapped: false, blending: o.brille ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'uniform float uT, uO, px, v, z; varying float vA; void main(){ vec3 p = position; float g = fract(p.x * 7.3), y = mod(p.y + uT * v * (.6 + g * .5), 9.); p.y = y - .8; p.x += sin(uT * .8 + g * 20.) * .35 + y * uO * .5; p.z += cos(uT * .6 + g * 30.) * .35; vA = smoothstep(0., .8, y) * smoothstep(9., 7., y); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = z * (.6 + g) * px / -m.z; }', fragmentShader: 'uniform vec3 c; varying float vA; void main(){ float f = smoothstep(.5, .15, length(gl_PointCoord - .5)); gl_FragColor = vec4(c, f * vA * .85); }' })); m.frustumCulled = false; m.renderOrder = 6; this.sc.add(m);
  },
});

export { LAC, TAILLE, TERRES, rond };
