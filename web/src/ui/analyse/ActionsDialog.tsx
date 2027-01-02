import type { ReactNode } from "react";
import { useApp } from "@/data/app";
import { actions, effectOf, type Action, type Effect } from "@/domain/actions";
import { chapterOf, type Chapter } from "@/domain/chapters";
import { eur, plural, proportion } from "@/domain/format";
import { nav } from "../nav";
import { Dialog } from "../parts/Dialog";
import { says } from "../pio";
import { duration, myGoal, pillarName, planSentence, yearIn } from "../words";

/** « d'Actions », « de Crypto » */
const from = (pillar: number): string => (/^[AEIOU]/.test(pillarName(pillar)) ? "d'" : "de ") + pillarName(pillar);
const SOLD = "Une vente peut être imposée.";
const toTargets = (): void => nav.go("settings", { tab: "infos" });

/** « 55 % d'actions, 10 % de crypto… » */
const mixOf = ({ mix }: Chapter): string => ["d'actions", "de crypto", "d'immobilier", "de stable"].flatMap((name, i) => (mix[i] ? [`${mix[i]} % ${name}`] : [])).join(", ");

/** Ce que chaque action demande, et pourquoi. La raison change avec le chapitre. */
function words(action: Action, chapter: Chapter, chosen: boolean, saving: number): { title: string; text: string } {
  const told = (...list: [first: string, second: string, third: string]): string => list[chapter.n - 1]!;
  switch (action.type) {
    case "target":
      return { title: "Choisis ta répartition cible", text: told("Rien ne presse à ce stade. Une fois choisie, je te dis quoi renforcer.", `C'est le moment de la fixer. Le repère du chapitre : ${mixOf(chapter)}.`, `Elle doit devenir plus calme. Le repère du chapitre : ${mixOf(chapter)}.`) };
    case "monthly": {
      const split = planSentence({ monthly: action.split });
      if (!chosen) return { title: `Chaque mois, verse ${split}`, text: told(`C'est ce qui compte le plus au début. Le repère du chapitre : ${mixOf(chapter)}.`, "Tu élargis avec tes versements, sans rien vendre.", "Tes versements vont d'abord là où il te manque du solide.") };
      if (!action.missing) return { title: "Tu es à ta cible", text: `Pour y rester, verse chaque mois ${split}.` };
      return { title: action.done ? "Versements du mois : c'est fait" : `Ce mois-ci, verse ${split}`, text: `À ce rythme, tu es à ta cible dans ${duration(action.missing / saving)}, sans rien vendre.` };
    }
    case "add":
      return { title: `Ajoute ${planSentence({ monthly: action.split })}`, text: "Tu serais pile à ta cible, sans rien vendre." };
    case "move":
      return { title: `Passe ${eur(action.amount)} ${from(action.from)} vers ${pillarName(action.to)}`, text: `${chosen ? "Tu dépasses ta cible d'un côté, il en manque de l'autre." : told("Ça te rapproche du repère du chapitre.", "Ton plus gros pilier porte un peu moins, un autre prend le relais.", "Tu mets à l'abri une partie de ce que tu as gagné.")} ${SOLD}` };
    case "cushion":
      return { title: `Mets ${eur(action.missing)} de côté`, text: action.months === 1 ? "Un mois de dépenses, avant de placer plus." : `De quoi tenir ${action.months} mois de dépenses${told(", et tu pourras placer le reste l'esprit tranquille", ", sans devoir vendre au mauvais moment", ". Avec cette somme, vendre en pleine baisse te coûterait cher")}.` };
  }
}

/** « en 2048, 7 mois plus tôt » */
function dateAfter({ months }: Effect, now: Effect, today: string): string {
  if (months === null) return now.months === null ? "" : "dans plus de 50 ans";
  const year = `en ${yearIn(months, today)}`;
  if (now.months === null) return year;
  const gap = Math.round(now.months - months);
  return gap === 0 ? `${year}, rien ne change` : `${year}, ${Math.abs(gap) < 24 ? `${Math.abs(gap)} mois` : plural(Math.round(Math.abs(gap) / 12), "an")} plus ${gap > 0 ? "tôt" : "tard"}`;
}

function Item({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <li className="o-action">
      <p className="o-fort" style={{ fontSize: 16, textWrap: "pretty" }}>{title}</p>
      <p className="o-doux o-petit" style={{ textWrap: "pretty" }}>{text}</p>
      {children}
    </li>
  );
}

/** Quoi faire pour équilibrer, et ce que chaque geste change : la date de l'objectif, et la perte si tout chute. */
export function ActionsDialog({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const { pillars, wealth } = view.context;
  const now = effectOf(pillars, facts.profile);
  const chapter = chapterOf(facts.progress.flags);
  const { targetsChosen, monthlySaving, goal } = facts.profile;
  const list = actions(pillars, facts, view.plan);
  return (
    <Dialog title="Équilibrer" onClose={onClose}>
      <p className="o-doux" style={{ marginTop: -10, textWrap: "pretty" }}>{says(facts, view.ledger)}</p>
      {list.length ? (
        <ul className="o-actions">
          {list.map((action) => {
            const { title, text } = words(action, chapter, targetsChosen, monthlySaving);
            const date = "after" in action && wealth < goal ? dateAfter(action.after, now, view.ledger.today) : "";
            return (
              <Item key={action.type} title={title} text={text}>
                {date && <p className="num o-effet"><span className="o-doux">{myGoal(goal)}</span> <b>{date}</b></p>}
                {"after" in action && action.type !== "cushion" && <p className="num o-effet"><span className="o-doux">Si tout chute{action.type === "monthly" ? ", dans un an" : ""}</span> <b>−{proportion(now.fall)} → −{proportion(action.after.fall)}</b></p>}
                {action.type === "target" && <button type="button" className="o-bt o-or" style={{ marginTop: 8 }} onClick={toTargets}>Choisir</button>}
              </Item>
            );
          })}
        </ul>
      ) : <p>{["Rien à changer. Continue de verser, c'est tout.", "Rien à changer. Tes piliers sont à leur place.", "Rien à changer. Tiens le cap."][chapter.n - 1]}</p>}
      {targetsChosen && <button type="button" className="o-lien" style={{ textAlign: "center" }} onClick={toTargets}>Changer ma cible</button>}
    </Dialog>
  );
}
