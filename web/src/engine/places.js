/* ───────── Où se pose chaque décor sur son île : x, z, rotation, taille. Le sol y est plat, et aucun arbre n'y pousse ───────── */
const PLACES = {
  /* Accueil */
  maison: [-5.0, -2.75, 0.75, 1.05], sapin: [4.95, -1.25, -0.5, 0.95], pieces: [0.35, 1.95, 0, 0.92], cerises: [1.15, 4.85, -0.1, 0.9], pot: [-5.35, -0.75, 0.35, 0.95], grange: [3.95, -4.0, -0.35, 1.05], germe: [-4.75, 1.35, 0.5, 0.92], sablier: [-1.9, 1.7, 0.2, 0.9],
  /* Simulation */
  tabouret: [-2.25, 2.75, 0, 0.88],
  /* Théâtre */
  de: [2.6, -1.9, -0.5, 1], pinceau: [-2.6, -1.9, 0.5, 0.62],
};
/* Rayon au sol, pour que le personnage contourne */
const EMPRISE = { maison: 0.68, sapin: 0.5, pieces: 0.64, cerises: 0.6, pot: 0.42, grange: 0.62, germe: 0.66, sablier: 0.42, tabouret: 0.5, de: 0.4, pinceau: 0.5 };
/* L'île de chaque décor posé au sol */
const ILE_DE = { maison: 0, sapin: 0, pieces: 0, cerises: 0, pot: 0, grange: 0, germe: 0, sablier: 0, tabouret: 2, de: 3, pinceau: 3 };
const placesDe = (k) => Object.keys(PLACES).filter((id) => ILE_DE[id] === k).map((id) => [PLACES[id][0], PLACES[id][1], EMPRISE[id] * PLACES[id][3]]);

export { PLACES, EMPRISE, ILE_DE, placesDe };
