import { useEffect } from "react";
import { stakeText, twice, type Bet } from "@shared/bets";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { awaits, dueOf, hasLastWord, isLive, loserOf, nameIn, plays, rivalOf, sceneOf } from "@/domain/bets";
import { plural } from "@/domain/format";
import { bets, useBets } from "../betList";
import { game } from "../game";
import { useGroups } from "../groupList";
import { BeltIcon } from "../parts/Belt";
import { NotifyOffer } from "../parts/NotifyOffer";
import { StakeIcon } from "../parts/StakeIcon";
import { useAction } from "../parts/useAction";
import { dayName } from "../words";
import { Card } from "./Card";
import { Face, useFriends } from "./friends";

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

/** La ceinture se joue ici. */
export const Title = ({ children }: { children: string }) => <p className="titre-en-jeu"><BeltIcon size={64} />{children}</p>;

/** Un défi sur le tableau. */
export function BetRow({ bet }: { bet: Bet }) {
  const { me, view } = useApp();
  const { today } = view.ledger;
  const id = me!.id;
  const mine = plays(bet, id);
  const title = (bet.state === "sent" || bet.state === "on") && !!game.titleOf(bet);
  return (
    <button type="button" className={`pari${awaits(bet, id, today) ? " attend" : ""}`} onClick={() => game.openBet(bet.id, true)}>
      <StakeIcon stake={bet.stake} />
      <span><b className="o-coupe">{mine ? `Contre ${rivalOf(bet, id).pseudo}` : `${bet.from.pseudo} contre ${bet.to.pseudo}`}</b><span className="o-coupe">{bet.text}</span><small>{title && <BeltIcon size={34} />}{status(bet, id, today)}</small></span>
    </button>
  );
}

/** Un défi en entier : les deux camps, la mise, et ce qu'il me reste à faire. */
export function BetCard({ id, back }: { id: string; back: boolean }) {
  const { slate } = useBets();
  const { list } = useGroups();
  const { me, view } = useApp();
  const { busy, error, run } = useAction();
  useFriends();
  const bet = slate?.bets.find((b) => b.id === id);
  useEffect(() => bets.see(id), [id, bet?.fresh]);
  const close = (): void => (back ? game.openBoard() : game.close());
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
    else if (now?.crown === "dodged") game.crown(now);
  });
  const answer = (yes: boolean) => (): void => void act(api.answerBet(id, yes), yes ? "on" : undefined);
  const result = (won: boolean) => (): void => void act(api.betResult(id, won), won ? undefined : "won");
  const vote = (who: string) => (): void => void act(api.voteBet(id, who));
  const due = dueOf(bet);
  return (
    <Card title={bet.state === "won" ? `${nameIn(bet, bet.winner)} a gagné` : "Défi"} onClose={close}>
      <div className="face-a-face">
        <div><Face who={left} /><b className="jeu o-coupe">{left.pseudo}</b></div>
        <span className="jeu">VS</span>
        <div><Face who={right} /><b className="jeu o-coupe">{right.pseudo}</b></div>
      </div>
      <div className="enjeu-fiche"><StakeIcon stake={bet.stake} size={60} /><div><p>{bet.text}</p><small>{bet.double ? `Quitte ou double : rien, ou ${stakeText(twice(bet.stake))}` : `Mise : ${stakeText(bet.stake)}`}{isLive(bet) && `. Fin : ${dayName(bet.endsOn)}`}</small></div></div>
      {(bet.state === "sent" || bet.state === "on") && game.titleOf(bet) && <Title>Titre en jeu</Title>}
      {bet.state === "won" ? mine && <p className="gras">{!due ? "La dette est effacée." : loserOf(bet).id === me.id ? `Tu dois ${stakeText(due)} à ${rival.pseudo}.` : `${rival.pseudo} te doit ${stakeText(due)}.`}</p> : bet.state !== "on" || bet.endsOn <= view.ledger.today || !mine ? <p className="gras">{status(bet, me.id, view.ledger.today)}</p> : null}
      {bet.state === "vote" && <p className="petit">{left.pseudo} : {plural(bet.votes[left.id === bet.from.id ? "from" : "to"], "voix", "voix")}. {right.pseudo} : {plural(bet.votes[right.id === bet.from.id ? "from" : "to"], "voix", "voix")}.{hasLastWord(bet, me.id, slate?.belts ?? [], list ?? []) && " À égalité, ta voix l'emporte."}</p>}
      {error && <p className="reponse" role="alert">{error}</p>}
      {mine && bet.state === "sent" && (bet.to.id === me.id
        ? <div className="duo"><button type="button" className="lien or" disabled={busy} onClick={answer(true)}>J'accepte</button><button type="button" className="lien sombre" disabled={busy} onClick={answer(false)}>Je refuse</button></div>
        : <><NotifyOffer text={`Me prévenir quand ${rival.pseudo} répond`} className="lien or" /><button type="button" className="lien sombre" disabled={busy} onClick={answer(false)}>Retirer le défi</button></>)}
      {mine && bet.state === "on" && <div className="duo"><button type="button" className="lien or" disabled={busy} onClick={result(true)}>J'ai gagné</button><button type="button" className="lien sombre" disabled={busy} onClick={result(false)}>J'ai perdu</button></div>}
      {mine && bet.state === "claimed" && (bet.claimedBy === me.id
        ? <button type="button" className="lien sombre" disabled={busy} onClick={result(false)}>En fait, j'ai perdu</button>
        : <div className="duo"><button type="button" className="lien sombre" disabled={busy} onClick={result(false)}>C'est vrai</button><button type="button" className="lien or" disabled={busy} onClick={result(true)}>Non, c'est moi</button></div>)}
      {!mine && bet.state === "vote" && <div className="duo">{[left, right].map((p) => <button key={p.id} type="button" className={`lien ${bet.myVote === p.id ? "or" : "sombre"}`} aria-pressed={bet.myVote === p.id} disabled={busy} onClick={vote(p.id)}>{p.pseudo}</button>)}</div>}
      {mine && !isLive(bet) && <div className="duo"><button type="button" className="lien or" onClick={() => (bet.state === "won" ? game.rematch(id) : game.newBet({ bet: id }))}>{bet.state === "won" ? "Revanche" : "Relancer"}</button>{bet.state === "won" ? <button type="button" className="lien sombre" onClick={() => game.openBook("journal", "slate")}>L'ardoise</button> : <button type="button" className="lien sombre" onClick={close}>Fermer</button>}</div>}
      {scene && bet.state !== "sent" && <button type="button" className="encore" onClick={() => game.fight(bet, scene, true)}>Revoir le combat</button>}
    </Card>
  );
}
