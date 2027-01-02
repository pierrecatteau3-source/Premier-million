import { useEffect, useState } from "react";
import { stakeText, totalText, type Debt } from "@shared/bets";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { settledStakes, sides, toConfirm } from "@/domain/bets";
import { bets, useBets } from "./betList";
import { game } from "./game";
import { useAction } from "./parts/useAction";

/** Une dette. Celui qui est payé dit « Réglé » ; celui qui doit confirme celle qu'on lui annonce. */
function Line({ debt, me }: { debt: Debt; me: string }) {
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const owed = debt.to.id === me;
  const settle = (): void => void run(() => bets.act(api.settleDebt(debt.id)));
  return (
    <li>
      <div><b>{(owed ? debt.from : debt.to).pseudo}</b><b>{stakeText(debt.stake)}</b></div>
      <p>{debt.text}</p>
      {owed && debt.state === "asked" && <small>{debt.from.pseudo} n'a pas encore confirmé</small>}
      {owed && <div className="gestes">{sure ? <><button type="button" className="tampon mis" disabled={busy} onClick={settle}>{debt.state === "asked" ? "Oui, effacer" : "Oui, c'est réglé"}</button><button type="button" className="encre" onClick={() => setSure(false)}>Pas encore</button></> : <button type="button" className={debt.state === "asked" ? "encre" : "tampon"} onClick={() => setSure(true)}>{debt.state === "asked" ? "Effacer" : "Réglé"}</button>}</div>}
      {toConfirm(debt, me) && <div className="gestes"><button type="button" className="tampon" disabled={busy} onClick={() => void run(() => bets.act(api.acceptDebt(debt.id)))}>C'est vrai</button><button type="button" className="encre" disabled={busy} onClick={settle}>Non</button></div>}
      {error && <p role="alert" className="gras">{error}</p>}
    </li>
  );
}

function Side({ title, debts, me, none }: { title: string; debts: Debt[]; me: string; none: string }) {
  return (
    <>
      <h2 className="jeu t21">{title}</h2>
      <p className="jeu total">{totalText(settledStakes(debts))}</p>
      {debts.length ? <ul className="dettes">{debts.map((d) => <Line key={d.id} debt={d} me={me} />)}</ul> : <p>{none}</p>}
    </>
  );
}

/** L'ardoise : d'un côté ce qu'on te doit, de l'autre ce que tu dois. Chaque dette reste telle quelle. */
export function Slate() {
  const { slate, error } = useBets();
  const { me } = useApp();
  useEffect(() => void bets.load(), []);
  const { owed, owing } = sides(slate?.debts ?? [], me?.id ?? "");
  const wait = slate ? null : error || "J'ouvre l'ardoise…";
  return (
    <>
      <div className="page gauche premiere">{wait ? <p>{wait}</p> : <Side title="On te doit" debts={owed} me={me!.id} none="Personne ne te doit rien." />}</div>
      <div className="page droite derniere">
        {!wait && <Side title="Tu dois" debts={owing} me={me!.id} none="Tu ne dois rien à personne." />}
        <button type="button" className="cire jeu" onClick={() => game.set({ owing: true })}>Noter une dette</button>
      </div>
    </>
  );
}
