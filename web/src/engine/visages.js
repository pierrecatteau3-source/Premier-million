/* ───────── Le personnage : ce qu'on peut choisir. Aucun code 3D ici, l'appli lit aussi cette liste ─────────
   Un personnage est un objet de petits nombres : le rang du choix dans chaque liste */
const TEINTS = ['#f6d3b8', '#ecbb94', '#e2a47b', '#c68a5e', '#9a623d', '#6a4028'];
const TONS_CHEVEUX = ['#2a211e', '#4f3222', '#7d4d28', '#b0702f', '#dfb25c', '#c4492a', '#a9a6a2', '#f1ead8', '#3f78c8', '#d8578f'];
const IRIS = ['#7a471f', '#3c2415', '#4f8a4a', '#3f83b8', '#8593a0', '#b98a2c'];
const TISSUS = ['#8f9196', '#2f2c2e', '#f0e8d8', '#c8442f', '#e0a032', '#5f9a4c', '#3c7fb5', '#7a5aa6', '#e28aa8'];
const TOILES = ['#2b292b', '#3b5578', '#8a6a44', '#6f7a52', '#c9bfa8', '#7d2f2a'];
const FORMES = ['Ovale', 'Rond', 'Carré', 'Fin', 'Joufflu'];
const COUPES = ['En bataille', 'Court', 'Rasé', 'Raie', 'Bouclé', 'Afro', 'Long', 'Carré', 'Queue', 'Chignon', 'Nattes', 'Crête', 'Chauve'];
const YEUX = ['Amande', 'Ronds', 'Rieurs', 'Fins', 'À cils', 'Grands'];
const SOURCILS = ['Naturels', 'Épais', 'Fins', 'Hauts', 'Décidés'];
const NEZ = ['Moyen', 'Petit', 'Grand', 'Large'];
const BOUCHES = ['Grand sourire', 'Petit sourire', 'Fermée', 'Dents du bonheur'];
const BARBES = ['Aucune', 'Trois jours', 'Courte', 'Moustache', 'Bouc', 'Longue'];
const DETAILS = ['Aucun', 'Taches de rousseur', 'Grain de beauté', 'Joues roses'];

/* Dans l'ordre de l'éditeur. `couleurs` : on montre des pastilles, sinon des noms */
const CHOIX = [
  { cle: 'teint', nom: 'Peau', groupe: 'Visage', couleurs: TEINTS },
  { cle: 'forme', nom: 'Forme', groupe: 'Visage', noms: FORMES },
  { cle: 'nez', nom: 'Nez', groupe: 'Visage', noms: NEZ },
  { cle: 'detail', nom: 'Détail', groupe: 'Visage', noms: DETAILS },
  { cle: 'coupe', nom: 'Coupe', groupe: 'Cheveux', noms: COUPES },
  { cle: 'ton', nom: 'Couleur', groupe: 'Cheveux', couleurs: TONS_CHEVEUX },
  { cle: 'barbe', nom: 'Barbe', groupe: 'Cheveux', noms: BARBES },
  { cle: 'yeux', nom: 'Yeux', groupe: 'Regard', noms: YEUX },
  { cle: 'iris', nom: 'Couleur', groupe: 'Regard', couleurs: IRIS },
  { cle: 'sourcils', nom: 'Sourcils', groupe: 'Regard', noms: SOURCILS },
  { cle: 'bouche', nom: 'Bouche', groupe: 'Regard', noms: BOUCHES },
  { cle: 'haut', nom: 'Sweat', groupe: 'Habits', couleurs: TISSUS },
  { cle: 'bas', nom: 'Pantalon', groupe: 'Habits', couleurs: TOILES },
];
/* Pio tel qu'on le connaît */
const AVATAR = { teint: 2, forme: 0, nez: 0, detail: 0, coupe: 0, ton: 0, barbe: 1, yeux: 0, iris: 0, sourcils: 0, bouche: 0, haut: 0, bas: 0 };
const taille = (c) => (c.couleurs || c.noms).length;
/* Un personnage complet et sûr, même si la donnée est ancienne ou abîmée */
const avatar = (a) => Object.fromEntries(CHOIX.map((c) => { const v = a && a[c.cle]; return [c.cle, Number.isInteger(v) && v >= 0 && v < taille(c) ? v : AVATAR[c.cle]]; }));
const auHasard = () => Object.fromEntries(CHOIX.map((c) => [c.cle, Math.floor(Math.random() * taille(c))]));

export { TEINTS, TONS_CHEVEUX, IRIS, TISSUS, TOILES, CHOIX, AVATAR, avatar, auHasard };
