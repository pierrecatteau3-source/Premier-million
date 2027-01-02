import type { IsoDate } from "@shared/api";
import type { Avatar } from "@/engine/visages";

export const PILLARS = ["stocks", "crypto", "realEstate", "other"] as const;
/** Le nom de chaque pilier, le même partout. « Stable » : or, livrets, fonds en euros, obligations, et ce qui ne va pas ailleurs */
export const PILLAR_NAMES = ["Actions", "Crypto", "Immobilier", "Stable"] as const;
export type Pillar = (typeof PILLARS)[number];
export type PerPillar = [number, number, number, number];

export type AssetKind = "fund" | "stock" | "crypto" | "home" | "rental" | "scpi" | "savings" | "gold" | "other";

export interface Asset {
  id: string;
  name: string;
  pillar: Pillar;
  kind: AssetKind;
  /** market : le cours vient du serveur. manual : tu donnes la valeur toi-même */
  pricing: "market" | "manual";
  instrument?: string;
  /** Noté à la main sans prix d'achat : aucune plus-value ne s'affiche */
  costUnknown?: boolean;
  /** Noté à la main sans date d'achat : l'achat est posé loin derrière, voir noted.ts. Il ne gagne rien avant `createdAt` */
  dateUnknown?: boolean;
  createdAt: IsoDate;
}

export interface Movement {
  id: string;
  assetId: string;
  /** income : loyer, dividende ou intérêt reçu */
  type: "buy" | "sell" | "income";
  date: IsoDate;
  /** Nombre de parts ce jour-là. Toujours 0 pour un actif suivi à la main */
  quantity: number;
  /** En euros, hors frais */
  amount: number;
  fees: number;
  /** Identifiant chez la plateforme d'origine, pour ne jamais importer deux fois */
  externalId?: string;
}

/** Valeur totale d'un actif suivi à la main, à une date. */
export interface Estimate {
  id: string;
  assetId: string;
  date: IsoDate;
  value: number;
}

export interface Series {
  instrument: string;
  currency: string;
  source: string;
  points: [IsoDate, number][];
  splits: [IsoDate, number][];
  /** Premier jour demandé, même si la cotation commence plus tard */
  from: IsoDate;
  fetchedAt: number;
}

export interface Quote {
  instrument: string;
  price: number;
  currency: string;
  at: number;
  source: string;
  fetchedAt: number;
}

/** Les cours des huit derniers jours, au quart d'heure. Gardés en mémoire, jamais dans le coffre. */
export interface Recent {
  instrument: string;
  currency: string;
  /** [heure en millisecondes, cours] */
  points: [number, number][];
  fetchedAt: number;
}

export interface Rates {
  currency: string;
  points: [IsoDate, number][];
  from: IsoDate;
  fetchedAt: number;
}

export interface Profile {
  goal: number;
  monthlySaving: number;
  /** Le jour du mois où il verse d'habitude. 0 : pas de rappel */
  savingDay: number;
  birthYear: number;
  /** Argent de côté, compté à part des îles */
  emergencyFund: number;
  monthlyExpenses: number;
  /** Part visée par pilier, en pour cent. La somme fait 100 */
  targets: PerPillar;
  targetsChosen: boolean;
  createdAt: IsoDate;
}

export interface Decision {
  id: string;
  date: IsoDate;
  text: string;
  verdict: -1 | 0 | 1 | 2;
}

/** Ce qui est gagné, porté ou découvert. Rien de tout ça n'est jamais repris. */
export interface Progress {
  /** Succès gagnés, avec leur date */
  unlocked: Record<string, IsoDate>;
  /** Gestes et secrets : « orage », « loupe »… */
  marks: Record<string, IsoDate>;
  /** Quêtes finies, « 2026-12:crypto » */
  quests: Record<string, IsoDate>;
  worn: string[];
  hatched: number[];
  image: 0 | 1 | 2;
  /** Le personnage : son nom, et son apparence une fois dessiné */
  name: string;
  avatar: Avatar | null;
  outfits: { name: string; ids: string[] }[];
  /** Drapeaux plantés sur la montagne, et ceux déjà fêtés */
  flags: number;
  cheered: number;
  /** Le plus haut de l'argent de côté, qui n'a pas d'historique */
  aside: number;
  /** Les amis voient les drapeaux et les trophées */
  shares: boolean;
}

/** Tout ce que l'appli sait. Rien de calculé n'est enregistré. */
export interface Facts {
  assets: Asset[];
  movements: Movement[];
  estimates: Estimate[];
  decisions: Decision[];
  profile: Profile;
  progress: Progress;
}

export interface Market {
  series: ReadonlyMap<string, Series>;
  quotes: ReadonlyMap<string, Quote>;
  rates: ReadonlyMap<string, Rates>;
  recent: ReadonlyMap<string, Recent>;
}

export const DEFAULT_TARGETS: PerPillar = [45, 15, 30, 10];

export const emptyProgress = (): Progress => ({ unlocked: {}, marks: {}, quests: {}, worn: [], hatched: [], image: 0, name: "", avatar: null, outfits: [], flags: 0, cheered: 0, aside: 0, shares: true });
