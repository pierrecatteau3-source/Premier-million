import { VOLCAN } from './scene.js';
import { lisser } from './rendu.js';
import { Ile } from './ile.js';
import { angleDe } from './survol.js';

/* ───────── Les films : la caméra suit un trajet écrit d'avance, toujours le même d'où qu'on vienne ─────────
   plans : [seconde, œil, point visé], dans le repère de l'île vue de face. La première vue est celle du moment, la dernière la vue normale de l'île.
   etroit : les mêmes plans pour un téléphone tenu droit, dont l'image est bien moins large : la caméra recule et vise la montagne.
   coups : [seconde, force] des éruptions ; fin : sa durée ; saute : où reprendre quand on passe le film ───────── */
const autour = (degres, r, y) => [Math.sin(degres * Math.PI / 180) * r, y, Math.cos(degres * Math.PI / 180) * r];
/* Le même tour, mais autour de la montagne aux drapeaux */
const MONT = [0.95, -2.35], mont = (degres, r, y) => { const p = autour(degres, r, y); return [p[0] + MONT[0], y, p[2] + MONT[1]]; }, vise = (y) => [MONT[0], y, MONT[1]];
const FILMS = {
  /* La caméra plonge, la terre gronde, puis tout saute */
  volcan: { ile: VOLCAN, fin: 9, saute: 7.2, plans: [[2.4, [3.9, 1.35, 14.2], [0, 2.25, -2.6]], [3.9, [2.25, 1.05, 11.2], [0, 4.05, -2.6]], [5.2, [-5.1, 3.3, 15.4], [0, 4.8, -2.6]], [7.2, [-8.4, 9.6, 20.35], [0, 3.6, -2.6]]],
    coups: [[1.1, 0.3], [2.1, 0.45], [2.9, 0.6], [3.5, 0.75], [4.1, 2.2], [4.4, 1.6], [4.9, 1.3], [5.5, 1.8], [6.2, 1.2], [6.9, 1.6], [7.7, 1.0]] },
  /* Le tour de la montagne aux drapeaux, puis le nouveau monde en grand */
  chapitre: { ile: 0, fin: 21, saute: 20, plans: [[2.6, autour(52, 11, 2.6), [0, 2, 0]], [5.4, autour(14, 9.5, 5.4), [0, 4, 0]], [9, autour(-48, 15, 6.4), [0, 2.6, -3]], [14.5, autour(-26, 25, 9.5), [0, 2.2, -6]]],
    etroit: [[2.6, mont(30, 15.5, 4.2), vise(3)], [5.4, mont(8, 14, 5.6), vise(3.2)], [9, mont(-30, 17, 6.6), vise(3.4)], [14.5, mont(-18, 27, 9.5), vise(2.6)]], coups: [] },
};
Object.assign(Ile.prototype, {
  filmer(nom) {
    const f = FILMS[nom], k = f.ile; if (this.film || !this.pret || this.fixe) return false; this.montrerCible(''); this.suivie = null; this.elan = 0; this.serre = this.serreV = 1; this.vers.set(0, 0, 0); this.versV.set(0, 0, 0); this.face = this.faceV = 0; const o = this.cam.position.clone().add(this.place[this.actif]), c = this.vL.clone();
    this.lieu = k; this.tr = null; this.migrer(k); const P = this.place[k], L = this.vueDe(k, this.vE), fin = this.vE.sub(P), bout = this.posterOeil(new this.T.Vector3(), fin, L, 0), g = this.G[k], a = g.rotation.y;
    const F = this.film = { ...f, t: 0, n: 0, l: [[0, o.sub(P).toArray(), c.sub(P).toArray()], ...(!this.large && f.etroit || f.plans), [f.fin, bout.toArray(), fin.toArray()]] };
    /* l'île se remet de face pendant que la caméra s'élance, et le trajet se lève là où il croiserait un décor */
    this.pivoter(0, 1.7); this.arpenter(); this.leve = 0; const q = this.pivot; F.plan = this.prevoir((u, o, L) => { g.rotation.y = q ? angleDe(q, Math.min(1, u * F.fin / q.duree)) : 0; this.plan(F.l, u * F.fin, o, L); }, true); g.rotation.y = a; if (F.coups.length && this.erup) this.erup.t = 60; return true;
  },
  couperFilm() { const F = this.film; if (F && F.t < F.saute) { F.t = F.saute; F.n = F.coups.length; } },
  /* L'œil et le point visé à la seconde t : passe par chaque plan de l sans à-coup (courbe d'Hermite) */
  plan(l, t, o, L) {
    let i = 0; while (i < l.length - 2 && t > l[i + 1][0]) i++; const a = l[i], b = l[i + 1], d = b[0] - a[0], u = (t - a[0]) / d, pente = (j, q, z) => { const p = l[j - 1], n = l[j + 1]; return p && n ? (n[q][z] - p[q][z]) / (n[0] - p[0]) : 0; }, h = (q, z) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[q][z] + (u3 - 2 * u2 + u) * d * pente(i, q, z) + (3 * u2 - 2 * u3) * b[q][z] + (u3 - u2) * d * pente(i + 1, q, z); };
    o.set(h(1, 0), h(1, 1), h(1, 2)); L.set(h(2, 0), h(2, 1), h(2, 2));
  },
  /* Une image du film */
  tourner(dt) {
    const F = this.film, o = this.cam.position, L = this.regard; F.t = Math.min(F.fin, F.t + dt); this.plan(F.l, F.t, o, L); const dist = o.distanceTo(L);
    if (F.coups.length) { while (F.n < F.coups.length && F.t >= F.coups[F.n][0]) this.eruption(F.coups[F.n++][1]); this.reveiller(F.t > 3.2 || this.eveilV > 0.5); const gronde = lisser(1, 4, F.t) * lisser(8.4, 7, F.t) * 0.5 + (this.secousse || 0) * 0.9; o.x += Math.sin(this.t * 47) * gronde * 0.09; o.y += Math.sin(this.t * 59 + 1) * gronde * 0.075; }
    this.secousse = (this.secousse || 0) * Math.exp(-dt * 3); this.lever(dt, F.plan, F.t / F.fin); this.vL.copy(L).add(this.place[F.ile]); this.dReel = dist; this.carte = 0; this.cadrer(); this.semer(dt);
    if (F.t >= F.fin) { this.film = null; if (F.coups.length) { if (this.erup) this.erup.t = 2.5; this.port.finFilm(); } }
  },
});
