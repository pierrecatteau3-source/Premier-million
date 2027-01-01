/**
 * Les identifiants des 75 succès, vus par le serveur.
 * Ceux de PRIVATE_IDS trahissent un montant : ils ne donnent aucun point, et ne partent que si la personne montre ses trophées.
 */
export const PRIVATE_IDS = [
  "borne", "de", "medaille", "marches", "barres", "casque", "mallette", "etoile", "sablier", "lunettes", "trophee",
  "germe", "pot", "pomme", "raisin", "grange", "lit", "bouclier", "zeros",
] as const;

export const PUBLIC_IDS = [
  "pas", "chariot", "drapeau", "bitcoin", "maison", "cochon", "euro", "carte", "avion",
  "calendrier", "coureur", "basket", "haltere", "ble", "sapin", "gateau", "cadeau", "chevrons", "joker",
  "marteau", "tabouret", "epees", "pouce", "cerises", "panier", "vagues", "balance",
  "parapluie", "orage", "pluie", "ancre", "coq", "tortue",
  "feuille", "pieces", "cle", "flocon", "moitie",
  "registre", "ampoule", "plume", "parchemin", "retour", "oeil", "gomme",
  "boussole", "volcan", "spirale", "loupe", "eclair", "fusee", "ptero", "cintre", "pinceau", "lune", "feux",
] as const;

const PRIVATE = new Set<string>(PRIVATE_IDS);
export const isPrivateAchievement = (id: string): boolean => PRIVATE.has(id);
