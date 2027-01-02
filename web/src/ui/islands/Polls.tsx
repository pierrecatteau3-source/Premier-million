import { useState } from "react";
import { stakeText, type Poll } from "@shared/bets";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { isPlayed, pollStep } from "@/domain/bets";
import { bets, useBets } from "../betList";
import { game } from "../game";
import { StakeIcon } from "../parts/StakeIcon";
import { useAction } from "../parts/useAction";
import { dayName } from "../words";
import { Card } from "./Card";
import { Face, useFriends } from "./friends";

const word = (yes: boolean): string => (yes ? "oui" : "non");

/** Où en est la question, vue par moi. */
function status(p: Poll, me: string, today: string): string {
  const mine = p.sides.find((s) => s.id === me);
  const step = pollStep(p, me, today);
  if (step === "side") return "Choisis ton camp";
  if (step === "say") return "Alors, oui ou non ?";
  if (p.state === "done") return `C'était ${word(p.answer!)}${mine ? `. Tu as ${mine.yes === p.answer ? "gagné" : "perdu"}` : ""}`;
  if (p.state === "off") return "Sans résultat";
  const count = (yes: boolean): string => `${p.sides.filter((s) => s.yes === yes).length} ${word(yes)}`;
  return p.endsOn <= today && isPlayed(p) ? "Les autres doivent encore le dire" : `${count(true)}, ${count(false)}. Jusqu'au ${dayName(p.endsOn)}`;
}

/** Une question du groupe, sur le tableau. */
export function PollRow({ poll }: { poll: Poll }) {
  const { me, view } = useApp();
  const { today } = view.ledger;
  return (
    <button type="button" className={`pari${pollStep(poll, me!.id, today) === "wait" ? "" : " attend"}`} onClick={() => game.openPoll(poll.id, true)}>
      <StakeIcon stake={poll.stake} />
      <span><b className="o-coupe">{poll.text}</b><small>{status(poll, me!.id, today)}</small></span>
    </button>
  );
}

/** Tout le groupe parie : deux camps, et les perdants paient les gagnants. On choisit le sien une seule fois. */
export function PollCard({ id, back }: { id: string; back: boolean }) {
  const { slate } = useBets();
  const { me, view } = useApp();
  const { busy, error, run } = useAction();
  const [picked, setPicked] = useState<boolean | null>(null);
  useFriends();
  const poll = slate?.polls.find((p) => p.id === id);
  const close = (): void => (back ? game.openBoard() : game.close());
  if (!poll || !me) return <Card title="Oui ou non ?" onClose={close}><p>{slate ? "Ce pari n'existe plus." : "Je vais le chercher…"}</p></Card>;
  const { today } = view.ledger;
  const step = pollStep(poll, me.id, today);
  const mine = poll.sides.find((s) => s.id === me.id)?.yes ?? picked;
  const camp = (yes: boolean) => {
    const inside = <><b className="jeu">{yes ? "Oui" : "Non"}</b><span className="tas">{poll.sides.filter((s) => s.yes === yes).map((s) => <Face key={s.id} who={s} />)}</span></>;
    return step === "side" ? <button type="button" aria-pressed={mine === yes} onClick={() => setPicked(yes)}>{inside}</button> : <div className={mine === yes ? "mien" : ""}>{inside}</div>;
  };
  const result = (yes: boolean) => (): void => void run(() => bets.act(api.pollResult(id, yes)));
  return (
    <Card title="Oui ou non ?" onClose={close}>
      <div className="enjeu-fiche"><StakeIcon stake={poll.stake} size={60} /><div><p>{poll.text}</p><small>{stakeText(poll.stake)} chacun. Les perdants paient les gagnants{poll.state === "on" && `. Fin : ${dayName(poll.endsOn)}`}</small></div></div>
      <div className="camps">{camp(true)}{camp(false)}</div>
      {step !== "side" && <p className="gras">{status(poll, me.id, today)}</p>}
      {error && <p className="reponse" role="alert">{error}</p>}
      {step === "side" && <button type="button" className="lien or" disabled={busy || picked === null} onClick={() => void run(() => bets.act(api.takeSide(id, picked!)))}>{picked === null ? "Choisis ton camp" : `Parier sur ${word(picked)}`}</button>}
      {step === "say" && <div className="duo"><button type="button" className="lien or" disabled={busy} onClick={result(true)}>C'est oui</button><button type="button" className="lien or" disabled={busy} onClick={result(false)}>C'est non</button></div>}
    </Card>
  );
}
