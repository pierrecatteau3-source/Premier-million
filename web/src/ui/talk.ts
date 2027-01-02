import type { Belt, Bet, Debt, Hat } from "@shared/bets";
import { nameIn, plays, reignDays, rivalOf } from "@/domain/bets";
import { plural } from "@/domain/format";

/** Ce que Pio dit sur les îles. Quand tu perds, c'est lui qui porte le chapeau : il chambre. Quand tu portes la ceinture, il t'encense. */
export type Mood = "home" | "arrive" | "sent" | "refused" | "won" | "lost" | "erased" | "crowned" | "dethroned";

/** Tout ce qui se raconte. */
export interface Gossip {
  me: string;
  /** Les prénoms de tous mes amis */
  friends: string[];
  /** La ceinture du groupe de l'Arène, et celles de tous mes groupes */
  belt: Belt | null;
  belts: readonly Belt[];
  /** Le pseudo de celui à qui le champion a donné le chapeau */
  victim: string;
  fight: Bet | null;
  /** Un défi qui attend ma réponse */
  call: Bet | null;
  debts: readonly Debt[];
  now: number;
  /** Ce qu'il pense de mes placements */
  advice: string;
}

export const HAT_NAMES: Record<Hat, [short: string, full: string]> = { ane: ["Âne", "le bonnet d'âne"], ventouse: ["Ventouse", "la ventouse"], caca: ["Caca", "le caca"], poulet: ["Poulet", "le poulet"] };

const UNDER_HAT: Record<Hat, (witness: string) => string[]> = {
  ane: (w) => ["C'est toi qui perds, et c'est moi qui ai les oreilles. On en parle ?", `J'ai croisé ${w}. Pas un mot. Juste « hi-han ».`],
  ventouse: () => ["Une ventouse. Sur la tête. Ma mère m'a vu, chef.", "Au moins, si l'évier se bouche, on est prêts."],
  caca: () => ["Chef, les mouches m'ont suivi jusqu'ici.", "C'est tiède. Pourquoi c'est tiède ?"],
  poulet: () => ["Je sens le poulet rôti. Les chats me suivent.", "Un poulet sur la tête. Et il est mieux classé que nous."],
};

const MOMENTS: Partial<Record<Mood, string[]>> = {
  sent: ["C'est parti. Je fais mes étirements.", "Là, tu me plais."],
  refused: ["Refuser, c'est aussi une technique. Pas la meilleure.", "Je leur dis quoi ? Que tu avais piscine ?"],
  won: ["ILS ONT VU ÇA ?! Dis-moi qu'ils ont vu ça !", "Propre. Net. On devrait facturer l'entrée."],
  lost: ["On dira que c'était le vent.", "Je range les gants, ou tu veux reperdre tout de suite ?", "C'est rien. Avec toi, c'est toujours rien."],
  erased: ["Effacée, la dette. Je n'ai jamais douté. Enfin, presque jamais."],
  crowned: ["ON A LA CEINTURE ! Chef, tu veux un café ? Un massage ?", "Regarde la statue. C'est nous, ça. C'est NOUS."],
};

/** Ses phrases du moment, la meilleure d'abord. */
export function linesFor(mood: Mood, g: Gossip): string[] {
  const moment = MOMENTS[mood];
  if (moment) return moment;
  const { me, belt, belts, fight, call, debts, now, advice } = g;
  const home = mood === "home";
  const days = belt ? reignDays(belt, now) : 0;
  const champion = belt?.holder.pseudo ?? "";
  if (mood === "dethroned") return ["La ceinture est partie. Même mon yaourt a tenu plus longtemps.", ...(champion ? [`${champion} essaie déjà la ceinture. On ne regarde pas, on avance.`] : [])];
  if (!g.friends.length) return home ? [advice, "C'est joli ici. Un peu vide. Tu n'as pas des amis, quelque part ?"] : ["Un ring, un gong, et personne. Invite quelqu'un, que je m'échauffe.", "Je peux me battre tout seul, mais je perds une fois sur deux."];

  const shame = belts.find((b) => b.victim === me && b.hat);
  const owe = debts.find((d) => d.from.id === me && d.state === "open");
  const owed = debts.find((d) => d.to.id === me && d.state === "open");
  const witness = g.friends.find((f) => f !== shame?.holder.pseudo) ?? g.friends[0]!;
  if (shame) return [
    home ? "Même le feu de camp rigole. J'ai regardé, il rigole." : `Merci, chef. Vraiment. ${shame.hat === "ane" ? "Ça me va bien, les oreilles ?" : "Ça me va à ravir, non ?"}`,
    ...UNDER_HAT[shame.hat!](witness),
    ...(owe ? [`Et on doit encore quelque chose à ${owe.to.pseudo}. Je n'ose plus passer devant les gradins.`] : []),
    ...(home ? [advice] : []),
    "On demande la revanche, ou je m'habitue ?",
  ];
  const mine = belt?.holder.id === me ? belt : null;
  if (mine) {
    const { victim } = g;
    return [
      home ? "Champion, ta maison t'attend. J'ai fait briller la poignée." : `Champion ! Ils se sont tous levés à ton arrivée. Bon, sauf ${witness}.`,
      victim ? `${victim} porte le chapeau comme personne. Tu as l'œil, champion.` : "Alors, qui porte le chapeau ? Moi, je vote poulet.",
      mine.photo ? "La photo sur la statue… J'ai pleuré, champion. De joie. Je crois." : "Il manque ta tête sur la statue. J'ai déjà le scotch.",
      ...(owed ? [`${owed.from.pseudo} te doit encore quelque chose. Tu veux que j'aille lui parler ?`] : []),
      ...(home ? [advice] : []),
      "Tu veux que je porte ton sac ? Je porte ton sac.",
    ];
  }
  const opening = home
    ? call ? `${call.from.pseudo} te cherche à l'Arène. Tu ne vas quand même pas te cacher derrière moi ?` : advice
    : !fight ? "Personne sur le ring. On dirait une réunion du lundi."
    : plays(fight, me) ? `${rivalOf(fight, me).pseudo} a l'air en forme. Toi, tu as l'air… présent.` : `${nameIn(fight, fight.from.id)} contre ${nameIn(fight, fight.to.id)}. Et nous, on regarde. Super.`;
  return [
    opening,
    ...(belt ? [`${champion} nous regarde de haut depuis ${days ? plural(days, "jour") : "ce matin"}. Ça te va, toi ?`, "Cette ceinture, je la vois très bien sur moi. Je dis ça, je dis rien."] : ["La ceinture est libre. Libre ! Tu attends un carton d'invitation ?"]),
    ...(home ? (call ? [advice] : ["On fait un tour à l'Arène ? Je m'ennuie, ici."]) : ["Tape dans le gong, pour voir. Il ne mord pas, lui."]),
  ];
}
