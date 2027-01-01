/* ───────── Les mondes : ce qui entoure les îles, et la navette qui les relie. Ils s'enchaînent tout seuls : trois drapeaux par monde.
   `plat` : les îles sont posées au sol ou sur l'eau ; `teinte` : la couleur de ses drapeaux ───────── */
const MONDES = {
  ciel: { id: 'ciel', nom: 'Prairie', navette: 'roquette', plat: false, teinte: 0x6aa84a },
  mer: { id: 'mer', nom: 'Mer', navette: 'barque', plat: true, teinte: 0x2f86b8 },
  oasis: { id: 'oasis', nom: 'Oasis', navette: 'tapis', plat: true, teinte: 0xe8912a },
  banquise: { id: 'banquise', nom: 'Banquise', navette: 'traineau', plat: true, teinte: 0x8ccbe6 },
  lave: { id: 'lave', nom: 'Lave', navette: 'ptero', plat: true, teinte: 0xc93a26 },
};
const ORDRE = ['ciel', 'mer', 'oasis', 'banquise', 'lave'], DRAPEAUX = 15;
/* Combien de drapeaux plantés → le monde, et son niveau de 0 à 2 */
const mondeDe = (n) => { const i = Math.min(ORDRE.length - 1, Math.floor(n / 3)); return { id: ORDRE[i], niveau: Math.min(2, n - i * 3) }; };

export { MONDES, ORDRE, DRAPEAUX, mondeDe };
