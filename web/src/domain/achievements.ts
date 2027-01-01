import { isPrivateAchievement } from "@shared/achievements";
import { isBalanced, risk, sum, weights } from "./analysis";
import { daysBetween, monthOf, monthsBefore } from "./dates";
import { eur, percent, plural, whole } from "./format";
import { hasFullYear, streak, type Streak } from "./streak";
import type { Facts, PerPillar } from "./types";
import type { AssetState, Ledger, MonthSummary } from "./valuation";

/** Où en est un succès : gagné, part faite, et une phrase quand elle aide. */
export interface Status {
  ok: boolean;
  part: number;
  text: string;
}

export interface Context {
  facts: Facts;
  today: string;
  holdings: AssetState[];
  pillars: PerPillar;
  /** Ce que valent les placements */
  value: number;
  /** Les placements et l'argent de côté : le total de l'Accueil, des drapeaux et de la route */
  wealth: number;
  gain: number;
  invested: number;
  months: MonthSummary[];
  /** Les mois vécus dans l'appli. Un import remplit le passé, il ne fait pas gagner des mois de régularité */
  lived: MonthSummary[];
  streak: Streak;
  riskScore: number;
  balanced: boolean;
  /** Emplacements de Pio et îles qui portent un objet gagné */
  wornSlots: number;
  decoratedIslands: number;
}

/** Les mois depuis l'arrivée. Celui de l'arrivée ne compte que ce qui a été versé ensuite, sans juger sa hausse ou sa baisse. */
function livedMonths(ledger: Ledger, months: MonthSummary[], since: string): MonthSummary[] {
  const start = monthOf(since);
  const after = ledger.movements.filter((m) => m.date >= since && monthOf(m.date) === start);
  const net = sum(after.map((m) => (m.type === "buy" ? m.amount + m.fees : m.type === "sell" ? m.fees - m.amount : 0)));
  return months.filter((m) => m.month >= start).map((m) => (m.month === start ? { ...m, net, sells: after.filter((x) => x.type === "sell").length, gain: 0 } : m));
}

export function buildContext(facts: Facts, ledger: Ledger, wornSlots: number, decoratedIslands: number): Context {
  const pillars = ledger.pillars();
  const months = ledger.months();
  const value = sum(pillars);
  return {
    facts,
    today: ledger.today,
    holdings: ledger.holdings(),
    pillars,
    value,
    wealth: value + facts.profile.emergencyFund,
    gain: ledger.gainAt(ledger.today),
    invested: ledger.investedAt(ledger.today),
    months,
    lived: livedMonths(ledger, months, facts.profile.createdAt),
    streak: streak(months, monthOf(ledger.today)),
    riskScore: risk(weights(pillars)).score,
    balanced: facts.profile.targetsChosen && isBalanced(pillars, facts.profile.targets),
    wornSlots,
    decoratedIslands,
  };
}

type Rule = (c: Context) => Status;

const is = (test: (c: Context) => boolean, text = ""): Rule => (c) => ({ ok: test(c), part: 0, text });
const reach = (value: (c: Context) => number, goal: number, say: (have: number, goal: number) => string): Rule => (c) => {
  const have = Math.max(0, value(c));
  return { ok: have >= goal, part: have / goal, text: say(have, goal) };
};
const euros = (have: number, goal: number): string => `${eur(have)} sur ${eur(goal)}`;
const count = (have: number, goal: number): string => `${whole(have)} sur ${whole(goal)}`;
const cap = (goal: number): Rule => reach((c) => c.wealth, goal, euros);
const gains = (goal: number): Rule => reach((c) => c.gain, goal, euros);
const inARow = (goal: number): Rule => reach((c) => streak(c.lived, monthOf(c.today)).best, goal, (h, g) => `${whole(h)} mois sur ${g}, depuis ton arrivée`);
const mark = (id: string, text = ""): Rule => is((c) => id in c.facts.progress.marks, text);
const notes = (goal: number): Rule => reach((c) => c.facts.decisions.length, goal, count);
/** Combien de piliers pèsent au moins cette part de l'île. */
const founded = (part: number) => (c: Context): number => c.pillars.filter((v) => v > 0 && v >= c.value * part - 0.005).length;
const bestMonth = (c: Context): number => Math.max(0, ...c.lived.map((m) => m.net));
/** L'argent de côté, en mois de dépenses. */
const monthsAside = (goal: number): Rule => ({ facts: { profile: p } }) => {
  const months = p.monthlyExpenses > 0 ? p.emergencyFund / p.monthlyExpenses : 0;
  return { ok: months >= goal, part: months / goal, text: p.monthlyExpenses > 0 ? "" : "Donne d'abord tes dépenses du mois, dans tes infos" };
};
/** Verser un mois une part de l'épargne prévue. */
const planned = (times: number): Rule => (c) => {
  const goal = c.facts.profile.monthlySaving * times;
  return { ok: goal > 0 && bestMonth(c) >= goal - 0.5, part: goal > 0 ? bestMonth(c) / goal : 0, text: goal > 0 ? "" : "Dis d'abord ce que tu prévois chaque mois, dans tes infos" };
};
const bestRatio = (c: Context): number => Math.max(0, ...c.holdings.map((h) => h.gainRatio));
const sells = (c: Context) => c.facts.movements.filter((m) => m.type === "sell");

/** Un mois terminé où l'île a perdu de la valeur, versements mis à part. */
const isDown = (m: MonthSummary, today: string): boolean => m.month < monthOf(today) && m.gain < -0.005;

/** Indice de performance mois par mois : retrouver son plus haut après 5 % de baisse au moins. */
export function hasRecovered(months: MonthSummary[]): boolean {
  let index = 1;
  let peak = 1;
  let low = 1;
  let before = 0;
  for (const m of months) {
    const base = before + Math.max(0, m.net);
    if (base > 0) index *= Math.max(0, 1 + m.gain / base);
    if (index >= peak) {
      if (low <= peak * 0.95) return true;
      peak = low = index;
    } else low = Math.min(low, index);
    before = m.value;
  }
  return false;
}

/** Le plus tard des deux : ce qu'on tient depuis longtemps compte à partir de l'arrivée. */
const sinceArrival = (c: Context, date: string): string => (date > c.facts.profile.createdAt ? date : c.facts.profile.createdAt);
const firstBuy = (c: Context, assetId?: string): string | undefined => c.facts.movements.filter((m) => m.type === "buy" && (!assetId || m.assetId === assetId)).map((m) => m.date).sort()[0];

/** La plus longue période sans vente, en jours, depuis l'arrivée. */
function longestHold(c: Context): number {
  const bought = firstBuy(c);
  if (!bought || bought > c.today) return 0;
  const first = sinceArrival(c, bought);
  const stops = [first, ...sells(c).map((m) => m.date).filter((d) => d > first && d <= c.today).sort(), c.today];
  return Math.max(...stops.slice(1).map((d, i) => daysBetween(stops[i]!, d)));
}

/** Depuis combien de jours la plus ancienne crypto est gardée. */
const cryptoDays = (c: Context): number =>
  Math.max(0, ...c.holdings.filter((h) => h.asset.pillar === "crypto").map((h) => { const d = firstBuy(c, h.asset.id); return d && d <= c.today ? daysBetween(sinceArrival(c, d), c.today) : 0; }));

/* Le jour de l'arrivée, un import remplit des années d'un coup. Les succès qui récompensent un comportement
   (verser, garder, tenir) ne regardent donc que ce qui se passe depuis. Le premier jour, on en gagne deux ou trois. */
const RULES: Record<string, Rule> = {
  /* Premiers pas */
  pas: is((c) => c.facts.assets.length > 0),
  chariot: reach((c) => c.facts.movements.filter((m) => m.type === "buy" && m.date >= c.facts.profile.createdAt && m.date <= c.today).length, 5, count),
  drapeau: reach((c) => c.holdings.filter((h) => h.asset.kind === "stock").length, 3, count),
  bitcoin: reach(cryptoDays, 90, (h, g) => `Jour ${whole(h)} sur ${g}`),
  maison: is((c) => c.facts.assets.some((a) => a.pillar === "realEstate")),
  cochon: planned(1),
  euro: monthsAside(1),
  carte: is(({ facts: { profile: p } }) => p.monthlySaving > 0 && p.emergencyFund > 0 && p.monthlyExpenses > 0 && p.birthYear > 0, "Année de naissance, épargne, argent de côté et dépenses du mois, dans tes infos"),
  avion: is((c) => c.facts.profile.targetsChosen, "Dans tes infos"),
  /* Les caps */
  borne: cap(1e3), de: cap(5e3), medaille: cap(1e4), marches: cap(25e3), barres: cap(5e4), casque: cap(1e5),
  mallette: cap(145e3), etoile: cap(25e4), sablier: cap(5e5), lunettes: cap(9e5), trophee: cap(1e6),
  /* Régularité */
  calendrier: inARow(3), coureur: inARow(6), basket: inARow(12), haltere: inARow(24), ble: inARow(36), sapin: inARow(60),
  gateau: (c) => {
    const days = daysBetween(c.facts.profile.createdAt, c.today);
    return { ok: days >= 365, part: days / 365, text: `Jour ${whole(Math.max(0, days))} sur 365` };
  },
  cadeau: is((c) => c.lived.some((m) => m.month.endsWith("-01") && m.net > 0)),
  chevrons: planned(1.5),
  joker: is((c) => hasFullYear(c.lived)),
  /* Piliers */
  marteau: reach((c) => c.holdings.length, 10, count),
  tabouret: reach(founded(0.1), 3, (h, g) => `${plural(h, "pilier")} sur ${g}`),
  epees: reach(founded(0.05), 4, (h, g) => `${plural(h, "pilier")} sur ${g}`),
  pouce: is((c) => Object.keys(c.facts.progress.quests).length > 0, "Le panneau des quêtes est sur l'île d'accueil"),
  cerises: (c) => {
    const have = [c.holdings.some((h) => h.asset.kind === "fund"), c.holdings.some((h) => h.asset.kind === "stock"), c.holdings.some((h) => h.asset.pillar === "crypto"), c.holdings.some((h) => h.asset.pillar === "realEstate")].filter(Boolean).length;
    return { ok: have === 4, part: have / 4, text: count(have, 4) };
  },
  panier: is((c) => c.value > 0 && c.holdings.every((h) => h.value < c.value / 4)),
  vagues: is((c) => c.value > 0 && c.riskScore < 25),
  /* Au moins trois piliers visés : tout miser sur un seul n'est pas un équilibre */
  balance: is((c) => c.balanced && c.facts.profile.targets.filter((t) => t > 0).length >= 3, "Suis tes quêtes, sur l'île d'accueil"),
  /* Sang-froid */
  lit: reach((c) => c.facts.profile.emergencyFund, 1e3, euros),
  parapluie: monthsAside(3),
  bouclier: reach((c) => c.facts.profile.emergencyFund, 8e3, euros),
  orage: mark("orage"),
  pluie: is((c) => c.lived.some((m) => isDown(m, c.today) && m.net > 0)),
  ancre: is((c) => c.lived.some((m, i) => i > 0 && isDown(m, c.today) && isDown(c.lived[i - 1]!, c.today) && !m.sells && !c.lived[i - 1]!.sells)),
  coq: is((c) => hasRecovered(c.lived)),
  tortue: (c) => {
    const days = longestHold(c);
    return { ok: days >= 365, part: days / 365, text: `${plural(days, "jour")} sur 365` };
  },
  /* Récoltes */
  germe: gains(250), pot: gains(1e3), pomme: gains(5e3), raisin: gains(1e4), grange: gains(5e4),
  feuille: (c) => ({ ok: bestRatio(c) >= 0.5, part: bestRatio(c) / 0.5, text: `Ton meilleur placement est à ${percent(bestRatio(c), 0)}` }),
  pieces: (c) => ({ ok: bestRatio(c) >= 1, part: bestRatio(c), text: `Ton meilleur placement est à ${percent(bestRatio(c), 0)}` }),
  cle: reach((c) => c.months.filter((m) => m.income > 0).length, 6, (h, g) => `${whole(h)} mois sur ${g}`),
  flocon: is((c) => c.lived.some((m) => m.net > 0 && m.gain > m.net)),
  moitie: (c) => ({ ok: c.invested > 0 && c.gain > c.invested, part: c.invested > 0 ? c.gain / c.invested : 0, text: c.invested > 0 ? euros(Math.max(0, c.gain), c.invested) : "" }),
  /* Le journal */
  registre: notes(3), plume: notes(10), parchemin: notes(25),
  ampoule: is((c) => c.facts.decisions.some((d) => /\bachat|\bachet/i.test(d.text) || c.facts.movements.some((m) => m.type === "buy" && Math.abs(daysBetween(m.date, d.date)) <= 1))),
  retour: mark("retour", "Ouvre ton journal, sur l'île d'accueil"),
  oeil: is((c) => c.facts.decisions.some((d) => d.verdict >= 0)),
  gomme: is((c) => c.facts.decisions.some((d) => d.verdict === 2), "Ça arrive à tout le monde"),
  /* Secrets */
  boussole: mark("boussole"), volcan: mark("volcan"), spirale: mark("spirale"), loupe: mark("loupe"), eclair: mark("eclair"),
  fusee: mark("fusee"), ptero: mark("ptero"), lune: mark("lune"), feux: mark("feux"),
  cintre: reach((c) => c.wornSlots, 8, count),
  pinceau: reach((c) => c.decoratedIslands, 4, count),
  zeros: is((c) => c.value >= 1000 && Math.round(c.value) % 1000 === 0),
};

export const RULE_IDS = Object.keys(RULES);

/** Un succès gagné le reste, même si sa condition n'est plus remplie. */
export function status(id: string, c: Context): Status {
  const rule = RULES[id];
  if (!rule) throw new Error(`Succès inconnu : ${id}`);
  const s = rule(c);
  const ok = s.ok || id in c.facts.progress.unlocked;
  return { ok, part: ok ? 1 : Math.max(0, Math.min(0.99, Number.isFinite(s.part) ? s.part : 0)), text: ok ? "" : s.text };
}

/** Ces succès dépendent des cours : sans eux, le prix payé fausserait la valeur ou les gains. */
const PRICE_BASED = new Set(["borne", "de", "medaille", "marches", "barres", "casque", "mallette", "etoile", "sablier", "lunettes", "trophee", "panier", "vagues", "balance", "pluie", "ancre", "coq", "germe", "pot", "pomme", "raisin", "grange", "feuille", "pieces", "flocon", "moitie", "zeros", "tabouret", "epees"]);

export const newlyUnlocked = (c: Context, priced = true): string[] => RULE_IDS.filter((id) => !(id in c.facts.progress.unlocked) && (priced || !PRICE_BASED.has(id)) && RULES[id]!(c).ok);

/** Le volcan dort jusqu'à ce nombre de succès. Une fois réveillé, il le reste. */
export const WINS_TO_WAKE = 15;
export const isAwake = ({ unlocked, marks }: Facts["progress"]): boolean => "boussole" in marks || Object.keys(unlocked).length >= WINS_TO_WAKE;

/** Une décision se juge après six mois. */
export const isOldDecision = (date: string, today: string): boolean => date <= monthsBefore(today, 6);

/* ── Points et niveau : jamais tirés d'un montant ── */
const POINTS_BY_METAL = [20, 40, 80, 150];
export const QUEST_POINTS = 60;
export const MONTH_POINTS = 10;

export function points(progress: { unlocked: Record<string, string>; quests: Record<string, string> }, metals: Record<string, number>, monthsPaid: number): number {
  const medals = Object.keys(progress.unlocked).filter((id) => !isPrivateAchievement(id)).reduce((s, id) => s + (POINTS_BY_METAL[metals[id] ?? 0] ?? 0), 0);
  return medals + Object.keys(progress.quests).length * QUEST_POINTS + monthsPaid * MONTH_POINTS;
}

export interface Level {
  level: number;
  /** Points gagnés dans ce niveau, et ce qu'il en faut pour le suivant */
  have: number;
  need: number;
}

export function levelOf(total: number): Level {
  let level = 1;
  let have = total;
  let need = 100;
  while (have >= need) {
    have -= need;
    level++;
    need = Math.min(500, 100 + (level - 1) * 50);
  }
  return { level, have, need };
}
