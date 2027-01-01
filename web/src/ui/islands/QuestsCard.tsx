import { useApp } from "@/data/app";
import { addDays, daysBetween, endOfMonth, mondayOf, monthOf } from "@/domain/dates";
import { plural } from "@/domain/format";
import type { Quest } from "@/domain/quests";
import { game } from "../game";
import { nav } from "../nav";
import { Card, Part } from "./Card";

const DOORS: Record<Quest["do"], () => void> = { note: () => game.openBook(), add: () => nav.go("add"), sell: () => nav.go("analyse") };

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

/** Le panneau des quêtes. Elles se cochent seules, dès que c'est fait. */
export function QuestsCard() {
  const { facts, view } = useApp();
  const { week, month } = view.quests;
  const { today } = view.ledger;
  const empty = !week.length && !month.length;
  return (
    <Card title="Tes quêtes">
      <List title="Cette semaine" quests={week} today={today} until={addDays(mondayOf(today), 6)} />
      <List title="Ce mois-ci" quests={month} today={today} until={endOfMonth(monthOf(today))} />
      {!facts.movements.length ? <><p>Ajoute tes placements, et tes premières quêtes arrivent.</p><button type="button" className="or lien" onClick={() => nav.go("add")}>Ajouter mes placements</button></>
      : !view.plan.chosen ? <><p>{empty ? "Rien pour l'instant. " : ""}Dis-moi la répartition que tu vises, et je te montre chaque mois quoi renforcer.</p><button type="button" className="or lien" onClick={() => nav.go("settings", { tab: "infos" })}>Choisir ma répartition</button></>
      : empty && <p>Rien d'utile à faire en ce moment. Ton portefeuille tient debout.</p>}
    </Card>
  );
}
