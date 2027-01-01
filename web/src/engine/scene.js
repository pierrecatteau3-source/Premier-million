/* ───────── Ce que l'appli donne à voir au moteur : aucun montant ici, seulement des tailles et des parts ───────── */
const calme = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Les îles, une par écran. paysage et portrait : leur place sur la carte, selon la forme de l'écran ; rayon : du centre au bord.
   Les numéros sont enregistrés sur l'appareil : ils ne changent jamais,
   et une île retirée garde le sien */
const ILES = [
  { nom: 'Accueil', paysage: [0, -0.48], portrait: [0, -0.02], rayon: 6.3 },
  { nom: 'Patrimoine', paysage: [0, 0], portrait: [0, 0], rayon: 4.65, retiree: true },
  { nom: 'Simulation', paysage: [1, 0.16], portrait: [0.98, -0.78], rayon: 4.74 },
  { nom: 'Théâtre', paysage: [-1, 0.16], portrait: [-0.98, -1.1], rayon: 4.55 },
  { nom: 'Réglages', paysage: [0, 0], portrait: [0, 0], rayon: 4.5, retiree: true },
  { nom: 'Succès', paysage: [0, 1.22], portrait: [0, 1.06], rayon: 7.6 },
], ANALYSE = 2, VOLCAN = 5, VIVANTES = ILES.map((o, k) => k).filter((k) => !ILES[k].retiree);
/* etapes.n : drapeaux plantés ; etapes.part : avancée vers le suivant, de 0 à 1 ; etapes.cache : aucun drapeau montré */
const SCENE = { etapes: { n: 0, part: 0, cache: false } };

export { calme, ILES, ANALYSE, VOLCAN, VIVANTES, SCENE };
