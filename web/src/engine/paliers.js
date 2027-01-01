import { MONDES } from './mondes-liste.js';

/* ───────── Un palier : un monde à un niveau donné. Chacun a son propre ciel, sa lumière, son sol, sa montagne, sa maison, sa flore et sa navette.
   Chaque monde décrit les siens dans son fichier et les inscrit dans PALIERS, sous « ciel0 », « ciel1 »…
     plat : les îles sont côte à côte, et on voit les voisines ; pose : posées sur l'eau ou au sol, avec une plage autour
     penche : la hauteur de la caméra (0.45 de haut, 0.2 presque au ras du sol) ; hausse : de combien elle remonte pour montrer l'horizon
     jour : hemi, soleil, contre (couleurs et forces), ton (0 chaud, 1 froid) ; ciel : voir CIEL ; reflet : ce que les objets reflètent
     brume : [couleur, où elle commence, où elle finit] pour les décors lointains
     eau : les couleurs de la mer ; lave : combien de croûte flotte sur la lave ; nuees : la mer de nuages ; terre : un pays de terres.js
     sol(I, k), touffes, plage(I) ; plante, buisson, grand, petit : ce qui pousse ; fleurs : oui ou non ; maison(I, g) ; rideau(I)
     decor(I, D) : tout ce qui entoure les îles. D.g : le pays ; D.ile(k) : ce qui tourne avec l'île k ; vides : où le pays ne sème rien ───────── */
const PALIERS = {}, FAITS = new Map();
/* Du sombre des écrans aux vraies quantités de lumière */
const L = (r, v, b) => [r, v, b].map((c) => Math.pow(c, 2.2));
const CIEL = { tons: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], seuils: [0.42, 0.78], soleil: 0.3, nuages: 0, etoiles: 0, aurore: 0, lune: null, futur: 0 };
const palier = (id, niveau) => { const m = MONDES[id] || MONDES.ciel, n = PALIERS[m.id + (niveau || 0)] ? niveau || 0 : 0, cle = m.id + n; if (!FAITS.has(cle)) { const p = PALIERS[cle]; FAITS.set(cle, { penche: 0.45, hausse: 0, fleurs: true, ...m, ...p, ciel: { ...CIEL, ...p.ciel }, navette: m.navettes[n][0], cle, niveau: n }); } return FAITS.get(cle); };

export { L, PALIERS, palier };
