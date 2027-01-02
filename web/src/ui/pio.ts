import { PILLARS, type Facts, type PerPillar } from "@/domain/types";
import { risk, STORM_DROP, sum, TOLERANCE, weights } from "@/domain/analysis";
import { chapterOf, dropOf } from "@/domain/chapters";
import { monthOf } from "@/domain/dates";
import { result } from "@/domain/evolution";
import { eur, proportion } from "@/domain/format";
import { afterStorm } from "@/domain/future";
import { heaviest as tooHeavy } from "@/domain/quests";
import type { Ledger } from "@/domain/valuation";
import { duration, heaviest, inPillar } from "./words";

/** Ce que Pio pense de tes placements. Les chiffres sont les tiens, la question change à chaque chapitre : est-ce que tu verses, est-ce que c'est réparti, est-ce que c'est à l'abri ? */
type Known = Pick<Facts, "profile" | "progress" | "decisions">;

const [CRYPTO, ESTATE, STABLE] = [1, 2, 3];
/** Un pilier peut dépasser son repère de dix points avant de porter trop à lui seul. */
const MARGIN = 0.1;
const ofMix = (mix: PerPillar): number => sum(mix.map((part, i) => (part / 100) * STORM_DROP[i]!));
const aimOf = ({ profile, progress }: Known): PerPillar => (profile.targetsChosen ? profile.targets : chapterOf(progress.flags).mix);

/** Au premier chapitre : ce qui a été versé face à ce qui a été gagné. */
function bases(ledger: Ledger): string {
  /* Un bien noté sans prix ou sans date d'achat compterait comme un versement d'aujourd'hui */
  const year = result(ledger.only((a) => !a.costUnknown && !a.dateUnknown), "year", Date.now());
  if (!year) return "À ce stade, ce que tu verses compte bien plus que ce que tu choisis.";
  const { put: paid, gain: gained } = year;
  const since = year.start > 0 ? "En un an" : "Depuis le début";
  if (paid < 1) return `${paid < 0 ? "Depuis un an, tu as retiré plus que tu n'as versé" : "Tu n'as rien ajouté depuis un an"}. À ce stade, c'est pourtant ce qui te fait avancer le plus.`;
  if (gained > paid) return `${since}, tes placements t'ont rapporté ${eur(gained)}, plus que tes ${eur(paid)} versés. Garde le rythme : au début, c'est lui qui compte.`;
  const done = gained < 0 ? `perdu ${eur(-gained)} sur tes placements` : `gagné ${eur(gained)}`;
  return `${since}, tu as versé ${eur(paid)} et ${done}. ${-gained > paid ? "Continue de verser : tes prochains achats te coûtent moins cher." : "À ce stade, c'est ce que tu verses qui te fait avancer."}`;
}

/** Au deuxième : ce qui arrive si le plus gros pilier tombe. */
function piers(pillars: PerPillar, aim: PerPillar): string {
  const share = weights(pillars);
  const main = heaviest(share);
  const start = `${proportion(share[main]!)} de tes placements sont ${inPillar[main]}.`;
  if (main === ESTATE) return `${start} Ça bouge peu, mais tu ne peux pas en vendre un morceau si tu as besoin d'argent.`;
  if (main === STABLE) return `${start} C'est calme, mais ça avance moins vite que des actions.`;
  const drop = STORM_DROP[main]!;
  const fall = `Si ${main === CRYPTO ? "elle perd" : "elles perdent"} ${proportion(drop)}, ton total recule de ${proportion(share[main]! * drop)}`;
  return share[main]! > aim[main]! / 100 + MARGIN ? `${start} ${fall}. Avec ${aim[main]} %, ce serait ${proportion((aim[main]! / 100) * drop)}.` : `${start} ${fall}, et les autres piliers tiennent.`;
}

/** Au troisième : ce qu'un krach reprendrait. */
function shelter(pillars: PerPillar, saving: number): string {
  const lost = sum(pillars) - afterStorm(pillars);
  if (lost < 1) return "Tes placements ne bougent presque pas pendant un krach. Le cap est tenu.";
  return `Un krach te reprendrait ${eur(lost)}${saving > 0 ? `, soit ${duration(lost / saving)} d'épargne` : ""}. Maintenant, garder compte plus que gagner.`;
}

/** Sa phrase du moment. */
export function says(facts: Known, ledger: Ledger): string {
  const pillars = ledger.pillars();
  if (sum(pillars) <= 0) return "Ajoute ton premier placement, et je te dis ce que j'en pense.";
  const { n } = chapterOf(facts.progress.flags);
  return n === 1 ? bases(ledger) : n === 2 ? piers(pillars, aimOf(facts)) : shelter(pillars, facts.profile.monthlySaving);
}

export interface Check {
  text: string;
  /** null : il manque une info pour répondre */
  ok: boolean | null;
}

/** Les trois règles du chapitre, et où tu en es. */
export function checks(facts: Known, ledger: Ledger): Check[] {
  const pillars = ledger.pillars();
  if (sum(pillars) <= 0) return [];
  const { monthlySaving, monthlyExpenses, emergencyFund } = facts.profile;
  const { n, aside } = chapterOf(facts.progress.flags);
  const aim = aimOf(facts);
  const share = weights(pillars);
  const month = monthOf(ledger.today);

  const paid = Math.max(0, sum(PILLARS.map((_, i) => ledger.netInPillar(i, month))));
  const months = emergencyFund / monthlyExpenses;
  const held = `${months >= 1 ? Math.floor(months) : "moins d'un"} mois de dépenses de côté`;
  const main = heaviest(share);
  const heavy = tooHeavy(facts, ledger, ledger.today);

  const spread = share[main]! <= aim[main]! / 100 + MARGIN;
  const stable = share[STABLE]! >= (aim[STABLE]! - TOLERANCE) / 100;
  const rules = {
    paid: monthlySaving <= 0 ? { ok: null, text: "Dis-moi combien tu veux verser chaque mois" } : { ok: paid >= monthlySaving * 0.95, text: `${eur(paid)} versés ce mois-ci, sur ${eur(monthlySaving)} prévus` },
    aside: monthlyExpenses <= 0 ? { ok: null, text: "Donne-moi tes dépenses du mois, pour l'argent de côté" } : { ok: months >= aside, text: months >= aside ? `Tu as ${held}, c'est assez` : `Tu as ${held}, il en faut ${aside}` },
    alone: heavy ? { ok: false, text: `${heavy.asset.name} pèse ${proportion(heavy.share)}, vise ${proportion(heavy.limit)} au plus` } : { ok: true, text: "Aucune action ni crypto ne pèse trop lourd à elle seule" },
    spread: { ok: spread, text: `Ton plus gros pilier porte ${proportion(share[main]!)} du total, ${spread ? "les autres suivent" : `vise ${aim[main]} %`}` },
    stable: { ok: stable, text: `${proportion(share[STABLE]!)} de stable, ${stable ? "c'est assez" : `vise ${aim[STABLE]} %`}` },
  } satisfies Record<string, Check>;
  return n === 1 ? [rules.paid, rules.aside, rules.alone] : n === 2 ? [rules.spread, rules.aside, rules.alone] : [rules.aside, rules.stable, rules.alone];
}

/** La note de risque d'une répartition qui suit le repère du chapitre. */
export const riskMark = ({ progress }: Pick<Facts, "progress">): number => risk(weights(chapterOf(progress.flags).mix)).score;

/** Ce que vaut la même note de risque, selon le chapitre. */
export function riskSays({ profile, progress }: Known, pillars: PerPillar): string {
  const { n, mix } = chapterOf(progress.flags);
  const [mine, mark] = [risk(weights(pillars)), risk(weights(mix))];
  const over = mine.score > mark.score + TOLERANCE;
  if (n === 1) {
    const { loss, months } = dropOf(sum(pillars), profile.monthlySaving);
    return `Une baisse de 10 % te coûterait ${eur(loss)}${months === null ? "" : `, soit ${duration(months)} de versements`}.${months !== null && months <= 6 ? " À ce stade, ça se rattrape vite." : ""}`;
  }
  if (!over) return n === 2 ? "Tu y es : tes piliers s'équilibrent." : "Tu y es. Tiens le cap, sans rien ajouter de risqué.";
  const causes = [[mine.volatility - mark.volatility, "des prix qui bougent beaucoup"], [mine.concentration - mark.concentration, "trop d'argent au même endroit"], [mine.illiquidity - mark.illiquidity, "de l'argent bloqué"]] as const;
  const cause = causes.reduce((a, b) => (b[0] > a[0] ? b : a))[1];
  return n === 2 ? `Tu es au-dessus. Ce qui pèse le plus : ${cause}. Ajoute un pilier plutôt que de grossir le premier.` : `Tu es au-dessus. Ce qui pèse le plus : ${cause}. Avec cette somme, c'est le moment d'en mettre à l'abri.`;
}

/** Ce que veut dire un krach : vite rattrapé au début, amorti au milieu, à éviter à la fin. */
export function stormSays({ profile: { monthlySaving }, progress }: Known, pillars: PerPillar): string {
  const { n, mix } = chapterOf(progress.flags);
  const lost = sum(pillars) - afterStorm(pillars);
  if (lost < 1) return "";
  const spared = sum(pillars) * ofMix(mix);
  const time = monthlySaving > 0 ? duration(lost / monthlySaving) : "";
  if (n === 1) return time ? `À ce stade, ça se rattrape : c'est ${time} de versements.` : "";
  const less = `Avec le repère du chapitre, ce serait ${eur(spared)}.`;
  const fine = "C'est déjà moins qu'avec le repère du chapitre.";
  const compared = lost > spared * 1.05 ? less : lost < spared * 0.95 ? fine : "C'est ce que donne le repère du chapitre.";
  return n === 2 || !time ? compared : `C'est ${time} d'épargne. ${compared}`;
}
