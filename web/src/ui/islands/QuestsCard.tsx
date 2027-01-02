import { useApp } from "@/data/app";
import { chapterOf } from "@/domain/chapters";
import { addDays, daysBetween, endOfMonth, mondayOf, monthOf } from "@/domain/dates";
import { plural } from "@/domain/format";
import { isLive, plays } from "@/domain/bets";
import { dareOf, type Quest } from "@/domain/quests";
import { useBets } from "../betList";
import { game } from "../game";
import { nav } from "../nav";
import { StakeIcon } from "../parts/StakeIcon";
import { Card, Part } from "./Card";
import { ChapterLink } from "./Chapters";
import { useFriends } from "./friends";

const DOORS: Record<Quest["do"], () => void> = { note: () => game.openBook(), add: () => nav.go("add"), sell: () => nav.go("analyse"), infos: () => nav.go("settings", { tab: "infos" }), chapter: () => game.open("chapter") };

function List({ title, until, today, quests }: { title: string; until: string; today: string; quests: Quest[] }) {
  if (!quests.length) return null;
  const left = daysBetween(today, until);
  return (
    <>
      <Part title={title} more={left ? `encore ${plural(left, "jour")}` : "dernier jour"} />
      <ul className="quetes">{quests.map((q) => <li key={q.id}><button type="button" className={`tache${q.done ? " faite" : ""}`} disabled={q.done} onClick={DOORS[q.do]}><i aria-hidden="true" /><span><b>{q.text}</b><small>{q.done ? "C'est fait" : q.why}</small></span></button></li>)}</ul>
    </>
  );
}

/** Un lundi, d'où l'on compte les semaines. */
const EPOCH = "2024-01-01";
/** Tenir sa quête en la pariant, contre un ami différent chaque semaine. Jamais pendant qu'un autre défi court, et jamais en notification. */
function DareLine() {
  const { facts, view, me } = useApp();
  const { slate } = useBets();
  const { friends } = useFriends();
  const { today } = view.ledger;
  const dare = dareOf(facts, view.quests, today);
  if (!dare || !slate || !me || !friends.length || slate.bets.some((b) => isLive(b) && plays(b, me.id))) return null;
  const rival = friends[(daysBetween(EPOCH, mondayOf(today)) / 7) % friends.length]!;
  return <div className="quete-pari"><StakeIcon stake={{ thing: "une pizza" }} size={44} /><span><b>{dare.pitch}</b><small>Contre {rival.pseudo}</small></span><button type="button" className="lien sombre" onClick={() => game.newBet({ who: rival.id, text: dare.text, until: dare.until })}>Lancer le pari</button></div>;
}

/** Plus rien à faire ce mois-ci : ce que ça veut dire, à chaque chapitre. */
const CALM = [
  "Rien de plus à faire ce mois-ci. Continue de verser, c'est ce qui compte le plus.",
  "Rien à faire ce mois-ci. Aucun pilier n'est en retard, et rien ne pèse trop lourd.",
  "Rien à faire ce mois-ci. Ton argent de côté est plein, et rien ne pèse trop lourd. Tiens le cap.",
];

/** Le panneau des quêtes. Elles se cochent seules, dès que c'est fait. S'il manque une info, on demande d'abord celle qui sert au chapitre. */
export function QuestsCard() {
  const { facts, view } = useApp();
  const { week, month } = view.quests;
  const { today } = view.ledger;
  const empty = !week.length && !month.length;
  /* Deux quêtes suffisent : on ne demande rien de plus */
  const room = month.length < 2;
  const { n } = chapterOf(facts.progress.flags);
  const { monthlyExpenses, monthlySaving } = facts.profile;
  const asks: [missing: boolean, text: string, button: string][] = [
    [monthlyExpenses <= 0, n === 3 ? "Donne tes dépenses du mois : il t'en faut six de côté, et je te dis où tu en es." : "Donne tes dépenses du mois, et je te dis combien garder de côté.", "Donner mes dépenses"],
    [n === 1 && monthlySaving <= 0, "Dis-moi combien tu veux verser par mois. Au début, c'est ce qui compte le plus.", "Dire combien je verse"],
    [n > 1 && !view.plan.chosen && !month.some((q) => q.do === "chapter"), "Dis-moi la répartition que tu vises, et je te montre chaque mois quoi renforcer.", "Choisir ma répartition"],
  ];
  const ask = room ? asks.find(([missing]) => missing) : undefined;
  return (
    <Card title="Tes quêtes">
      <ChapterLink />
      <List title="Cette semaine" quests={week} today={today} until={addDays(mondayOf(today), 6)} />
      <List title="Ce mois-ci" quests={month} today={today} until={endOfMonth(monthOf(today))} />
      {!facts.movements.length ? <><p>Ajoute tes placements, et tes premières quêtes arrivent.</p><button type="button" className="or lien" onClick={() => nav.go("add")}>Ajouter mes placements</button></>
      : ask ? <><p>{empty && "Rien pour l'instant. "}{ask[1]}</p><button type="button" className="or lien" onClick={DOORS.infos}>{ask[2]}</button></>
      : empty && <p>{CALM[n - 1]}</p>}
      <DareLine />
    </Card>
  );
}
