/* ───────── Les mondes : ce qui entoure les îles, et la navette qui les relie. Ils s'enchaînent tout seuls, un par drapeau : les cinq au premier
   niveau, puis les cinq au deuxième, puis les cinq au troisième. Le quinzième drapeau ouvre le dernier monde, à part.
   `etapes` : ce qu'on y trouve, niveau par niveau ; `teinte` : la couleur de ses drapeaux ; `navettes` : leur modèle et leur nom, niveau par niveau ───────── */
const MONDES = {
  ciel: { id: 'ciel', nom: 'Prairie', teinte: 0x6aa84a, etapes: ['La campagne', 'Le village médiéval', 'Le château dans les nuages'], navettes: [['roquette', 'La fusée'], ['montgolfiere', 'La montgolfière'], ['dragonnet', 'Le dragonnet']] },
  mer: { id: 'mer', nom: 'Mer', teinte: 0x2f86b8, etapes: ['La plage', 'Le port pirate', 'La cité engloutie'], navettes: [['barque', 'Le bateau'], ['galion', 'Le galion'], ['tortue', 'La tortue géante']] },
  oasis: { id: 'oasis', nom: 'Oasis', teinte: 0xe8912a, etapes: ['Les palmiers', 'Le grand souk', 'La vallée des pharaons'], navettes: [['tapis', 'Le tapis volant'], ['lampe', 'La lampe magique'], ['solaire', 'La barque solaire']] },
  banquise: { id: 'banquise', nom: 'Banquise', teinte: 0x8ccbe6, etapes: ['Les igloos', 'Le village de chalets', 'Le palais de glace'], navettes: [['traineau', 'Le traîneau'], ['harfang', 'La chouette des neiges'], ['cygne', 'Le cygne de glace']] },
  lave: { id: 'lave', nom: 'Lave', teinte: 0xc93a26, etapes: ['La mer de lave', 'La grande forge', 'Le trésor du serpent-monde'], navettes: [['ptero', 'Le ptérodactyle'], ['wagonnet', 'Le wagonnet'], ['dragonR', 'Le dragon rouge']] },
  or: { id: 'or', nom: 'Le million', teinte: 0xffc93c, etapes: ['L\'île d\'or'], navettes: [['carrosse', 'Le carrosse d\'or']] },
};
const ORDRE = ['ciel', 'mer', 'oasis', 'banquise', 'lave'], NIVEAUX = 3, DRAPEAUX = ORDRE.length * NIVEAUX;
/* Combien de drapeaux plantés → le monde, et son niveau de 0 à 2 */
const mondeDe = (n) => (n >= DRAPEAUX ? { id: 'or', niveau: 0 } : { id: ORDRE[n % ORDRE.length], niveau: Math.floor(n / ORDRE.length) });

export { MONDES, ORDRE, NIVEAUX, DRAPEAUX, mondeDe };
