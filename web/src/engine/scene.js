/* ───────── Ce que l'appli donne à voir au moteur : aucun montant ici, seulement des tailles et des parts ───────── */
const calme = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* cible : part visée, en pour cent, réglée par l'appli. x et z : place du quartier sur l'île Analyse */
const PILIERS = [
  { nom: 'Actions', cible: 45, teinte: 0xe6bc39, css: 'linear-gradient(#f6d873, #dba52b)', x: -0.75, z: -2.25 },
  { nom: 'Crypto', cible: 15, teinte: 0xc9502c, css: 'linear-gradient(#d86a45, #a83f22)', x: -2.9, z: 0.5 },
  { nom: 'Immobilier', cible: 30, teinte: 0x69a660, css: 'linear-gradient(#86c07c, #55904c)', x: 2.8, z: -0.55 },
  { nom: 'Autre', cible: 10, teinte: 0x9bbdd0, css: 'linear-gradient(#bcd6e4, #82a7bc)', x: 1.55, z: 2.55 },
];
/* Les îles, une par écran. u et v : leur place sur la carte ; loin : recul de l'île cachée, derrière les autres */
const ILES = [{ nom: 'Accueil', u: 0, v: 0 }, { nom: 'Patrimoine', u: -1, v: 1 }, { nom: 'Analyse', u: 1, v: 1 }, { nom: 'Théâtre', u: -1, v: -1 }, { nom: 'Réglages', u: 1, v: -1 }, { nom: 'Volcan', u: 0, v: 0, loin: 24 }], ANALYSE = 2, VOLCAN = 5;
/* Où amarrer les ballons sur l'île Patrimoine : un par actif, les plus gros d'abord */
const AMARRES = [[-1.35, -1.15], [0.95, -2.75], [-3.0, 1.45], [1.75, 2.4], [2.85, -0.6], [-0.75, 3.15], [-3.3, -0.95], [-1.0, -3.2]];
/* etapes.passee : une étape est déjà franchie ; etapes.part : avancée vers la suivante, de 0 à 1.
   ballons : { p: pilier, taille: 0 à 1, gain: 0.12 pour +12 % } */
const SCENE = { etapes: { passee: false, part: 0 }, ballons: [] };

/* Icônes en trois couches : silhouette sombre, aplats clairs, traits clairs. */
const ICONES = [
  { plein: 'M7 11v17M16 6v18M25 3v17M4.4 15h5.2v9H4.4zM13.4 9h5.2v10h-5.2zM22.4 6h5.2v9h-5.2z', clair: 'M4.8 15.4h4.4v8.2H4.8zM22.8 6.4h4.4v8.2h-4.4z', trait: '' },
  { plein: 'M16 3a13 13 0 100 26 13 13 0 000-26z', clair: '', trait: 'M12.6 10v12M10.6 10h7a3 3 0 010 6h-5M17.8 16a3 3 0 010 6h-7.2M14.4 7.6V10M18 7.6V10M14.4 22v2.4M18 22v2.4' },
  { plein: 'M3.5 15.5L16 4.5l12.500 11h-3.500v12.500H7V15.500zM21.500 5h3.500v5z', clair: 'M13.500 28v-6.500a2.500 2.500 0 015 0V28zM9.600 16.600h3.800v3.800H9.600zM18.600 16.600h3.800v3.800h-3.800z', trait: '' },
  { plein: 'M6.500 4.500h19A2.500 2.500 0 0128 7v16a2.500 2.500 0 01-2.500 2.500h-19A2.500 2.500 0 014 23V7a2.500 2.500 0 012.500-2.500zM7.500 26h4v2.800h-4zM20.500 26h4v2.800h-4z', clair: 'M16 13a2 2 0 100 4 2 2 0 000-4z', trait: 'M16 9.200a5.800 5.800 0 100 11.600 5.800 5.800 0 000-11.600M16 7.200v3.600M16 19.200v3.600M8.200 15h3.600M20.200 15h3.600' },
];

export { calme, PILIERS, ILES, ANALYSE, VOLCAN, AMARRES, SCENE, ICONES };
