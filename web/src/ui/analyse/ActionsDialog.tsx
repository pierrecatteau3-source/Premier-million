import type { ReactNode } from "react";
import { useApp } from "@/data/app";
import { actions, type Action } from "@/domain/actions";
import { weights } from "@/domain/analysis";
import { eur } from "@/domain/format";
import { nav } from "../nav";
import { Dialog } from "../parts/Dialog";
import { duration, heaviest, inPillar, pillarName, planSentence } from "../words";

/** « d'Actions », « de Crypto » */
const from = (pillar: number): string => (/^[AEIOU]/.test(pillarName(pillar)) ? "d'" : "de ") + pillarName(pillar);
const SOLD = "Une vente peut être imposée.";
const toTargets = (): void => nav.go("settings", { tab: "infos" });

/** Ce que chaque action demande, et pourquoi. */
function words(action: Action, chosen: boolean, saving: number, now: number): { title: string; text: string; when?: string } {
  switch (action.type) {
    case "target":
      return { title: "Choisis ta répartition cible", text: "Je te dirai alors quoi renforcer, et de combien." };
    case "monthly": {
      const split = planSentence({ monthly: action.split });
      if (!chosen) return { title: `Chaque mois, verse ${split}`, text: "C'est là que ton épargne baisse le plus ton risque.", when: "Risque dans un an" };
      if (!action.missing) return { title: "Tu es à ta cible", text: `Pour y rester, verse chaque mois ${split}.`, when: "Risque dans un an" };
      const riskier = action.after > now ? " Elle est plus risquée que tes placements d'aujourd'hui." : "";
      return { title: action.done ? "Versements du mois : c'est fait" : `Ce mois-ci, verse ${split}`, text: `À ce rythme, tu es à ta cible dans ${duration(action.missing / saving)}, sans rien vendre.${riskier}`, when: "Risque dans un an" };
    }
    case "add":
      return { title: `Ajoute ${planSentence({ monthly: action.split })}`, text: "Tu serais pile à ta cible, sans rien vendre.", when: "Risque" };
    case "move":
      return { title: `Passe ${eur(action.amount)} ${from(action.from)} vers ${pillarName(action.to)}`, text: `${chosen ? "Tu dépasses ta cible d'un côté, il en manque de l'autre." : "C'est le déplacement qui baisse le plus ton risque."} ${SOLD}`, when: "Risque" };
    case "cushion":
      return { title: `Mets ${eur(action.missing)} de côté`, text: "De quoi tenir 3 mois de dépenses, sans devoir vendre au mauvais moment." };
  }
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

/** Le bouton du bloc Risque : quoi faire pour équilibrer, avec l'effet de chaque geste. */
export function ActionsDialog({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const { pillars, riskScore } = view.context;
  const { targetsChosen, monthlySaving } = facts.profile;
  const list = actions(pillars, facts.profile, view.plan);
  const share = weights(pillars);
  const main = heaviest(share);
  return (
    <Dialog title="Équilibrer" onClose={onClose}>
      <p className="o-doux" style={{ marginTop: -10 }}>{Math.round(share[main]! * 100)} % de tes placements sont {inPillar[main]}.</p>
      {list.length ? (
        <ul className="o-actions">
          {list.map((action) => {
            const { title, text, when } = words(action, targetsChosen, monthlySaving, riskScore);
            return (
              <Item key={action.type} title={title} text={text}>
                {when && "after" in action && <p className="num o-petit" style={{ marginTop: 4 }}>{when} : {riskScore} → <b className={action.after < riskScore ? "o-gain" : ""}>{action.after}</b></p>}
                {action.type === "target" && <button type="button" className="o-bt o-or" style={{ marginTop: 8 }} onClick={toTargets}>Choisir</button>}
              </Item>
            );
          })}
        </ul>
      ) : <p>Rien à changer pour l'instant.</p>}
      {targetsChosen && <button type="button" className="o-lien" style={{ textAlign: "center" }} onClick={toTargets}>Changer ma cible</button>}
      <p className="o-doux" style={{ fontSize: 13 }}>Des calculs, pas des conseils d'investissement.</p>
    </Dialog>
  );
}
