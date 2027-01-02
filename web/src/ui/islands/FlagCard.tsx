import { useMemo } from "react";
import { useApp } from "@/data/app";
import { monthYear } from "@/domain/dates";
import { flagMonths, FLAGS } from "@/domain/flags";
import { eur } from "@/domain/format";
import { monthsUntil } from "@/domain/future";
import { DRAPEAUX, MONDES, mondeDe, NIVEAUX, ORDRE } from "@/engine/mondes-liste";
import { game, settled, useGame } from "../game";
import { nav } from "../nav";
import { duration, nth, worldName } from "../words";
import { Card, Part } from "./Card";
import { ChapterLink } from "./Chapters";
import { baseOf } from "./base";

const color = (tint: number): string => `#${tint.toString(16).padStart(6, "0")}`;

/** Le chemin des mondes : un drapeau ouvre le suivant. Après les cinq, on recommence un niveau plus haut, puis vient le million. */
function Worlds({ flags }: { flags: number }) {
  const here = mondeDe(flags).id;
  const row = (id: (typeof ORDRE)[number], i: number) => {
    const next = flags + ((i - (flags % ORDRE.length) + ORDRE.length) % ORDRE.length);
    if (id === here) return { state: "ici", text: `Tu y es, niveau ${mondeDe(flags).niveau + 1} sur ${NIVEAUX}` };
    if (flags >= DRAPEAUX || next >= DRAPEAUX) return { state: "fini", text: "Terminé" };
    return { state: flags > i ? "fini" : "", text: `Niveau ${mondeDe(next).niveau + 1} au ${nth(next)} drapeau` };
  };
  return (
    <ol className="mondes">
      {ORDRE.map((id, i) => {
        const { state, text } = row(id, i);
        return <li key={id} className={state} aria-current={id === here}><i style={{ background: color(MONDES[id].teinte) }} /><b>{MONDES[id].nom}</b><small>{text}</small></li>;
      })}
      <li className={here === "or" ? "ici" : ""} aria-current={here === "or"}><i style={{ background: color(MONDES.or.teinte) }} /><b>{MONDES.or.nom}</b><small>{here === "or" ? "Tu y es" : `Au ${nth(DRAPEAUX)} drapeau`}</small></li>
    </ol>
  );
}

const nameOfFlag = (n: number): string => (n === DRAPEAUX - 1 ? "Le million" : eur(FLAGS[n]!));

/** Chez un ami, un drapeau n'a pas de montant. */
function FriendFlag({ n }: { n: number }) {
  const { pseudo, progress } = useGame().guest!;
  const { flags } = progress.look;
  return (
    <Card title={n === DRAPEAUX - 1 ? "La couronne" : `Drapeau ${n + 1}`}>
      <p>{flags === null ? `${pseudo} garde ses drapeaux pour soi.` : n < flags ? `${pseudo} l'a planté.` : n === flags ? `C'est le prochain de ${pseudo}.` : `${pseudo} n'y est pas encore.`}</p>
    </Card>
  );
}

function MyFlag({ n }: { n: number }) {
  const { facts, view } = useApp();
  const { flags } = facts.progress;
  const months = useMemo(() => flagMonths(view.ledger), [view.ledger]);
  const left = monthsUntil(FLAGS[n]!, baseOf(facts, view));
  const saving = facts.profile.monthlySaving > 0;
  return (
    <Card title={nameOfFlag(n)}>
      {n < flags ? <p><b className="jeu grand">Planté</b>{months[n] && `en ${monthYear(months[n])}`}</p> : (
        <>
          <p><b className="jeu grand num">encore {eur(FLAGS[n]! - view.context.wealth)}</b>{saving && (left === null ? "À ce rythme, il te faudra plus de 50 ans." : `À ton rythme, tu y es dans ${duration(left)}.`)}</p>
          {!saving && <button type="button" className="sombre lien" onClick={() => nav.go("settings", { tab: "infos" })}>Dire combien j'épargne par mois</button>}
          <p className="petit essaye">Il ouvre un autre décor : {worldName(n + 1)}.</p>
        </>
      )}
      <ChapterLink />
      <Part title="Tes mondes" more="un par drapeau" />
      <Worlds flags={settled(facts.progress)} />
    </Card>
  );
}

/** Un drapeau de la montagne. */
export function FlagCard({ n }: { n: number }) {
  return useGame().guest ? <FriendFlag n={n} /> : <MyFlag n={n} />;
}

/** Après un drapeau : le monde vient d'avancer. */
export function WorldCard() {
  const flags = settled(useApp().facts.progress);
  const { id, niveau } = mondeDe(flags);
  const { nom, etapes } = MONDES[id];
  const end = flags >= DRAPEAUX;
  return (
    <Card title={end ? "Le million !" : niveau ? worldName(flags) : `Nouveau monde : ${nom}`}>
      <p>{end ? "Le dernier drapeau est planté, tout en haut. Tu l'as fait. Les cinq mondes sont réunis autour de toi." : `${nameOfFlag(flags - 1)}, c'est planté. Te voilà ailleurs : ${etapes[niveau]!.toLowerCase()}. Tes décors t'ont suivi.`}</p>
      <Worlds flags={flags} />
      <button type="button" className="or lien" onClick={() => game.close()}>Continuer</button>
    </Card>
  );
}
