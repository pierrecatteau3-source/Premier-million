type Slot = { readonly current: HTMLElement | null };

/** Ce que le moteur demande à la page. */
export interface Port {
  ile: number;
  fanions: () => ArrayLike<HTMLElement>;
  reperes: () => ArrayLike<HTMLElement>;
  versIle: (island: number) => void;
  versCarte: () => void;
  trouve: () => boolean;
  secret: (id: string) => void;
  /** Un objet de l'île vient d'être touché : « 0 », « maison », « pio »… */
  toucher: (spot: string) => void;
  /** Un toucher dans le vide */
  vide: () => void;
  finFilm: () => void;
  /** La première image est peinte. `plunge` : la caméra plonge vers l'île */
  pret: (plunge: boolean) => void;
}

export class Ile {
  constructor(canvas: HTMLCanvasElement, view: HTMLElement, labels: Slot[], effects: "Doux" | "Normal" | "Max", cloud: HTMLElement | null, port: Port);
  vitesse: number;
  /** L'élément choisi sur chaque île */
  choixI: number[];
  regler(values: number[], total: number, storm: boolean, before: number[] | null, helmet: boolean, future: number): void;
  /** Les parts réelles des quatre piliers, de 0 à 1, peintes sur la pancarte de l'île Analyse */
  afficher(shares: number[]): void;
  montrer(steps: { passee: boolean; part: number }, balloons: { p: number; taille: number; gain: number }[]): void;
  habiller(worn: boolean[], owned: boolean[], shelf: number[], trying: number): void;
  eclore(nests: number[]): void;
  choisir(pillar: number): void;
  viser2(marker: number): void;
  aller(island: number): void;
  imager(quality: number): void;
  dezoomer(): void;
  /** Rapproche la caméra d'un objet, et la fait suivre. null : revenir */
  approcher(spot: string | null, tightness?: number): void;
  /** Place prise par un panneau, en pixels */
  caler(right: number, bottom: number): void;
  montrerCible(spot: string): void;
  /** Fait briller plusieurs objets l'un après l'autre */
  visiter(spots: string[]): void;
  /** Îles encore dans la brume, et volcan visible ou non */
  voiler(closed: number[], volcano: boolean, instantly: boolean): void;
  /** Le film du volcan. false s'il ne peut pas être joué */
  filmer(): boolean;
  couperFilm(): void;
  feuilleter(): void;
  eruption(strength: number): void;
  gerbe(): void;
  arreter(): void;
}
