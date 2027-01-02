import { useEffect, useState } from "react";
import { BET_LENGTH, MAX_STAKE, stakeText, type Bet, type Stake } from "@shared/bets";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { awaits, isLive, loserOf, nameIn, plays, rivalOf, sceneOf } from "@/domain/bets";
import { addDays } from "@/domain/dates";
import { plural } from "@/domain/format";
import { bets, useBets } from "../betList";
import { game } from "../game";
import { Choices } from "../parts/Choices";
import { Field } from "../parts/Field";
import { NotifyOffer } from "../parts/NotifyOffer";
import { StakeIcon } from "../parts/StakeIcon";
import { isStake, StakePicker } from "../parts/StakePicker";
import { useAction } from "../parts/useAction";
import { dayName } from "../words";
import { Card } from "./Card";
import { Face, FriendPicker, useFriends } from "./friends";

const WHY: Record<NonNullable<Bet["why"]>, string> = { refused: "Ce défi n'a pas été accepté", silent: "Sans réponse après trois jours", draw: "Personne n'a été départagé, personne ne doit rien", forgotten: "Personne n'a dit qui avait gagné" };

/** Où en est un défi, vu par moi. */
function status(b: Bet, me: string, today: string): string {
  const mine = plays(b, me);
  if (b.state === "sent") return b.to.id === me ? `${b.from.pseudo} attend ta réponse` : `${b.to.pseudo} n'a pas encore répondu`;
  if (b.state === "on") return b.endsOn > today ? `Jusqu'au ${dayName(b.endsOn)}` : mine ? "Alors, qui a gagné ?" : "C'est l'heure du résultat";
  if (b.state === "claimed") return b.claimedBy === me ? `${rivalOf(b, me).pseudo} doit confirmer` : `${nameIn(b, b.claimedBy)} dit avoir gagné`;
  if (b.state === "vote") return mine ? "Le groupe tranche" : b.myVote ? `Tu as voté ${nameIn(b, b.myVote)}` : "À toi de trancher";
  if (b.state === "won") return b.winner === me ? "Tu as gagné" : mine ? "Tu as perdu" : `${nameIn(b, b.winner)} a gagné`;
  return WHY[b.why ?? "refused"];
}

/** Un défi dans la liste du feu. */
export function BetRow({ bet }: { bet: Bet }) {
  const { me, view } = useApp();
  const { today } = view.ledger;
  const id = me!.id;
  const mine = plays(bet, id);
  return (
    <button type="button" className={`pari${awaits(bet, id, today) ? " attend" : ""}`} onClick={() => game.openBet(bet.id, true)}>
      <StakeIcon stake={bet.stake} />
      <span><b className="o-coupe">{mine ? `Contre ${rivalOf(bet, id).pseudo}` : `${bet.from.pseudo} contre ${bet.to.pseudo}`}</b><span className="o-coupe">{bet.text}</span><small>{status(bet, id, today)}</small></span>
    </button>
  );
}

/** Un défi en entier : les deux camps, la mise, et ce qu'il me reste à faire. */
export function BetCard({ id, back }: { id: string; back: boolean }) {
  const { slate } = useBets();
  const { me, view } = useApp();
  const { busy, error, run } = useAction();
  useFriends();
  const bet = slate?.bets.find((b) => b.id === id);
  useEffect(() => bets.see(id), [id, bet?.fresh]);
  const close = (): void => (back ? game.open("camp", 0, "camp") : game.close());
  if (!bet || !me) return <Card title="Défi" onClose={close}><p>{slate ? "Ce défi n'existe plus." : "Je vais le chercher…"}</p></Card>;
  const mine = plays(bet, me.id);
  const [left, right] = mine && bet.to.id === me.id ? [bet.to, bet.from] : [bet.from, bet.to];
  const rival = rivalOf(bet, me.id);
  const scene = sceneOf(bet, me.id);
  /** Agit, puis montre la suite : le film si le défi vient de commencer ou de finir. */
  const act = (action: Promise<void>, film?: "on" | "won"): Promise<void> => run(async () => {
    await bets.act(action);
    const now = bets.state.slate?.bets.find((b) => b.id === id);
    if (film && now?.state === film) game.fight(now, film);
  });
  const answer = (yes: boolean) => (): void => void act(api.answerBet(id, yes), yes ? "on" : undefined);
  const result = (won: boolean) => (): void => void act(api.betResult(id, won), won ? undefined : "won");
  const vote = (who: string) => (): void => void act(api.voteBet(id, who));
  return (
    <Card title={bet.state === "won" ? `${nameIn(bet, bet.winner)} a gagné` : "Défi"} onClose={close}>
      <div className="face-a-face">
        <div><Face who={left} /><b className="jeu o-coupe">{left.pseudo}</b></div>
        <span className="jeu">VS</span>
        <div><Face who={right} /><b className="jeu o-coupe">{right.pseudo}</b></div>
      </div>
      <div className="enjeu-fiche"><StakeIcon stake={bet.stake} size={60} /><div><p>{bet.text}</p><small>Mise : {stakeText(bet.stake)}{isLive(bet) && `. Fin : ${dayName(bet.endsOn)}`}</small></div></div>
      {bet.state === "won" ? mine && <p className="gras">{loserOf(bet).id === me.id ? `Tu dois ${stakeText(bet.stake)} à ${rival.pseudo}.` : `${rival.pseudo} te doit ${stakeText(bet.stake)}.`}</p> : bet.state !== "on" || bet.endsOn <= view.ledger.today || !mine ? <p className="gras">{status(bet, me.id, view.ledger.today)}</p> : null}
      {bet.state === "vote" && <p className="petit">{left.pseudo} : {plural(bet.votes[left.id === bet.from.id ? "from" : "to"], "voix", "voix")}. {right.pseudo} : {plural(bet.votes[right.id === bet.from.id ? "from" : "to"], "voix", "voix")}.</p>}
      {error && <p className="reponse" role="alert">{error}</p>}
      {mine && bet.state === "sent" && (bet.to.id === me.id
        ? <div className="duo"><button type="button" className="lien or" disabled={busy} onClick={answer(true)}>J'accepte</button><button type="button" className="lien sombre" disabled={busy} onClick={answer(false)}>Je refuse</button></div>
        : <><NotifyOffer text={`Me prévenir quand ${rival.pseudo} répond`} className="lien or" /><button type="button" className="lien sombre" disabled={busy} onClick={answer(false)}>Retirer le défi</button></>)}
      {mine && bet.state === "on" && <div className="duo"><button type="button" className="lien or" disabled={busy} onClick={result(true)}>J'ai gagné</button><button type="button" className="lien sombre" disabled={busy} onClick={result(false)}>J'ai perdu</button></div>}
      {mine && bet.state === "claimed" && (bet.claimedBy === me.id
        ? <button type="button" className="lien sombre" disabled={busy} onClick={result(false)}>En fait, j'ai perdu</button>
        : <div className="duo"><button type="button" className="lien sombre" disabled={busy} onClick={result(false)}>C'est vrai</button><button type="button" className="lien or" disabled={busy} onClick={result(true)}>Non, c'est moi</button></div>)}
      {!mine && bet.state === "vote" && <div className="duo">{[left, right].map((p) => <button key={p.id} type="button" className={`lien ${bet.myVote === p.id ? "or" : "sombre"}`} aria-pressed={bet.myVote === p.id} disabled={busy} onClick={vote(p.id)}>{p.pseudo}</button>)}</div>}
      {mine && !isLive(bet) && <div className="duo"><button type="button" className="lien or" onClick={() => game.newBet(id)}>{bet.state === "won" ? "Revanche" : "Relancer"}</button>{bet.state === "won" ? <button type="button" className="lien sombre" onClick={() => game.openBook("journal", "slate")}>L'ardoise</button> : <button type="button" className="lien sombre" onClick={close}>Fermer</button>}</div>}
      {scene && bet.state !== "sent" && <button type="button" className="encore" onClick={() => game.fight(bet, scene)}>Revoir le combat</button>}
    </Card>
  );
}

const WHEN = [{ value: 0, name: "Ce soir" }, { value: 7, name: "7 jours" }, { value: 30, name: "1 mois" }, { value: -1, name: "Une date" }];

/** Écrire un défi. `again` : celui dont on prend la revanche, avec les mêmes mots et la même mise. */
export function BetForm({ again }: { again?: string }) {
  const { slate } = useBets();
  const { me, view } = useApp();
  const { today } = view.ledger;
  const before = slate?.bets.find((b) => b.id === again);
  const { friends, loaded } = useFriends();
  const [chosen, setChosen] = useState(before ? rivalOf(before, me!.id).id : "");
  const [text, setText] = useState(before?.text ?? "");
  const [stake, setStake] = useState<Stake>(before?.stake ?? { euros: 5 });
  const [days, setDays] = useState(7);
  const [date, setDate] = useState(addDays(today, 7));
  const { busy, error, run, fail } = useAction();
  const to = chosen || (friends.length === 1 ? friends[0]!.id : "");
  const rival = friends.find((m) => m.id === to);
  const send = (): void => {
    if (!rival) return fail("Choisis ton adversaire");
    if (text.trim().length < 3) return fail("Écris ton pari d'abord");
    if (!isStake(stake)) return fail("Dis ce qui est en jeu");
    void run(async () => {
      const { id } = await bets.act(api.bet({ to, text, stake, endsOn: days < 0 ? date : addDays(today, days) }));
      const sent = bets.state.slate?.bets.find((b) => b.id === id);
      if (sent) game.fight(sent, "sent");
      else game.openBet(id);
    });
  };
  return (
    <Card title={before ? "Revanche" : "Lancer un défi"} onClose={() => game.open("camp", 0, "camp")}>
      <form noValidate className="defier" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {friends.length ? <FriendPicker friends={friends} value={to} onChange={setChosen} /> : <p>{loaded ? "Invite d'abord un ami dans un groupe." : "Je vais chercher tes amis…"}</p>}
        <div className="champ">
          <label htmlFor="pari">Ton pari</label>
          <textarea id="pari" className="saisie" rows={2} maxLength={BET_LENGTH} value={text} placeholder="Je cours 10 km avant dimanche" enterKeyHint="done" onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} />
        </div>
        <StakePicker label="La mise, chacun" value={stake} max={MAX_STAKE} onChange={setStake} />
        <div className="champ"><span className="nom">On se dit qui a gagné</span><Choices wide label="On se dit qui a gagné" options={WHEN} value={days} onChange={setDays} /></div>
        {days < 0 && <Field label="Le" type="date" value={date} min={today} max={addDays(today, 365)} onChange={setDate} />}
        {error && <p className="reponse" role="alert">{error}</p>}
        <div className="au-bord"><button type="submit" className="lien or" disabled={busy}>{busy ? "Un instant…" : rival ? `Défier ${rival.pseudo}` : "Envoyer le défi"}</button></div>
      </form>
    </Card>
  );
}
