import { useMemo } from "react";
import { useApp } from "@/data/app";
import { monthYear } from "@/domain/dates";
import { flagMonths, FLAGS } from "@/domain/flags";
import { eur } from "@/domain/format";
import { monthsUntil } from "@/domain/future";
import { DRAPEAUX, MONDES, mondeDe, ORDRE } from "@/engine/mondes-liste";
import { game, settled, useGame } from "../game";
import { nav } from "../nav";
import { duration } from "../words";
import { Card, Part } from "./Card";
import { baseOf } from "./base";

const color = (tint: number): string => `#${tint.toString(16).padStart(6, "0")}`;

/** Le chemin des mondes : trois drapeaux chacun, puis la couronne. */
function Worlds({ flags }: { flags: number }) {
  const here = ORDRE.indexOf(mondeDe(flags).id);
  return (
    <ol className="mondes">
      {ORDRE.map((id, i) => (
        <li key={id} className={i === here ? "ici" : i < here ? "fini" : ""} aria-current={i === here}>
          <i style={{ background: color(MONDES[id].teinte) }} /><b>{MONDES[id].nom}</b>
          <small>{i < here ? "Traversé" : i === here ? (flags >= DRAPEAUX ? "Terminé" : `Tu y es, niveau ${mondeDe(flags).niveau + 1} sur 3`) : `Au ${i * 3}e drapeau`}</small>
        </li>
      ))}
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
          {(n + 1) % 3 === 0 && n < DRAPEAUX - 1 && <p className="petit essaye">Ce drapeau ouvre un nouveau monde : {MONDES[mondeDe(n + 1).id].nom}.</p>}
        </>
      )}
      <Part title="Tes mondes" more="3 drapeaux chacun" />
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
  const { nom } = MONDES[id];
  const end = flags >= DRAPEAUX;
  return (
    <Card title={end ? "Le million !" : niveau ? `${nom}, niveau ${niveau + 1}` : `Nouveau monde : ${nom}`}>
      <p>{end ? "Le dernier drapeau est planté, tout en haut. Tu l'as fait." : `${nameOfFlag(flags - 1)}, c'est planté. ${niveau ? "Regarde autour de toi, ton monde vient de s'agrandir." : "Le paysage a changé autour de toi. Tes décors, eux, t'ont suivi."}`}</p>
      <Worlds flags={flags} />
      <button type="button" className="or lien" onClick={() => game.close()}>Continuer</button>
    </Card>
  );
}
