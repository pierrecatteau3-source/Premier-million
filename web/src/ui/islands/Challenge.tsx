import { useState } from "react";
import { BET_LENGTH, canDouble, MAX_STAKE, stakeText, twice, type Stake } from "@shared/bets";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { rivalOf, titleBetween } from "@/domain/bets";
import { bets, useBets } from "../betList";
import { game, type Panel } from "../game";
import { useGroups } from "../groupList";
import { Choices } from "../parts/Choices";
import { StakeIcon } from "../parts/StakeIcon";
import { isStake, StakePicker } from "../parts/StakePicker";
import { useAction } from "../parts/useAction";
import { Title } from "./Bets";
import { Card } from "./Card";
import { Face, FriendPicker, useArena, useFriends } from "./friends";
import { dayOf, startUntil, When } from "./When";

/** Un défi lancé au groupe entier, à la place d'un ami. */
const ALL = "all";

/** Ce que ce défi fait de la ceinture. */
function Stakes({ me, rival }: { me: string; rival: string }) {
  const { slate } = useBets();
  const { list } = useGroups();
  const { held, free } = titleBetween(me, rival, slate?.belts ?? [], list ?? []);
  if (held) return <Title>{held.holder.id === me ? "Tu remets ta ceinture en jeu" : "Tu gagnes, la ceinture est à toi"}</Title>;
  return slate && free ? <Title>La ceinture ira au gagnant</Title> : null;
}

/** Envoie le défi, puis montre son film. */
async function challenge(bet: Parameters<typeof api.bet>[0]): Promise<void> {
  const { id } = await bets.act(api.bet(bet));
  const sent = bets.state.slate?.bets.find((b) => b.id === id);
  if (sent) game.fight(sent, "sent");
  else game.openBet(id);
}

const Words = ({ label, value, placeholder, onChange }: { label: string; value: string; placeholder?: string; onChange: (text: string) => void }) => (
  <div className="champ">
    <label htmlFor="pari">{label}</label>
    <textarea id="pari" className="saisie" rows={2} maxLength={BET_LENGTH} value={value} placeholder={placeholder} enterKeyHint="done" onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))} />
  </div>
);

/** Écrire un défi, à un ami ou à tout le groupe. `bet` : un défi tombé à l'eau, avec les mêmes mots et la même mise. */
export function BetForm({ bet, who, text: written, until: day }: Panel) {
  const { slate } = useBets();
  const { me, view } = useApp();
  const { today } = view.ledger;
  const before = slate?.bets.find((b) => b.id === bet);
  const { friends, loaded } = useFriends();
  const { group, rivals } = useArena();
  const [chosen, setChosen] = useState(who ?? (before ? rivalOf(before, me!.id).id : ""));
  const [text, setText] = useState(written ?? before?.text ?? "");
  const [stake, setStake] = useState<Stake>(before?.stake ?? (written ? { thing: "une pizza" } : { euros: 5 }));
  const [until, setUntil] = useState(() => startUntil(today, day));
  const [yes, setYes] = useState(1);
  const { busy, error, run, fail } = useAction();
  const to = chosen || (friends.length === 1 ? friends[0]!.id : "");
  const all = to === ALL;
  const rival = friends.find((m) => m.id === to);
  const send = (): void => {
    if (!rival && !all) return fail("Choisis ton adversaire");
    if (text.trim().length < 3) return fail("Écris ton pari d'abord");
    if (!isStake(stake)) return fail("Dis ce qui est en jeu");
    const endsOn = dayOf(until, today);
    void run(async () => {
      if (!all) return challenge({ to, text, stake, endsOn });
      const { id } = await bets.act(api.poll({ group: group!.id, text, stake, endsOn, yes: yes === 1 }));
      game.openPoll(id);
    });
  };
  return (
    <Card title="Lancer un défi">
      <form noValidate className="defier" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {friends.length ? (
          <FriendPicker friends={friends} value={to} onChange={setChosen}>
            {rivals.length > 1 && <button type="button" aria-pressed={all} onClick={() => setChosen(ALL)}><span className="buste"><i className="jeu num" aria-hidden="true">{rivals.length + 1}</i></span><span className="o-coupe">Tous</span></button>}
          </FriendPicker>
        ) : loaded ? <button type="button" className="lien or" onClick={() => game.set({ groups: true })}>Inviter un ami</button> : <p>Je vais chercher tes amis…</p>}
        {rival && me && <Stakes me={me.id} rival={rival.id} />}
        <Words label={all ? "Ta question, à laquelle on répond oui ou non" : "Ton pari"} value={text} placeholder={all ? `${rivals[0]?.pseudo ?? "Sam"} arrive à l'heure samedi` : "Je cours 10 km avant dimanche"} onChange={setText} />
        {all && <div className="champ"><span className="nom">Toi, tu dis</span><Choices wide label="Ton camp" options={[{ value: 1, name: "Oui" }, { value: 0, name: "Non" }]} value={yes} onChange={setYes} /></div>}
        <StakePicker label="La mise, chacun" value={stake} max={MAX_STAKE} onChange={setStake} />
        <When value={until} today={today} onChange={setUntil} />
        {error && <p className="reponse" role="alert">{error}</p>}
        <div className="au-bord"><button type="submit" className="lien or" disabled={busy}>{busy ? "Un instant…" : all ? "Demander à tout le groupe" : rival ? `Défier ${rival.pseudo}` : "Envoyer le défi"}</button></div>
      </form>
    </Card>
  );
}

/** La revanche : la même mise, ou la dette jouée à quitte ou double. */
export function Again({ id }: { id: string }) {
  const { slate } = useBets();
  const { me, view } = useApp();
  const { today } = view.ledger;
  const { friends } = useFriends();
  const bet = slate?.bets.find((b) => b.id === id);
  const rival = bet && me ? rivalOf(bet, me.id) : null;
  /* La dette née de ce pari d'abord, sinon une autre entre nous deux */
  const ours = slate?.debts.filter((d) => rival && [d.from.id, d.to.id].includes(rival.id) && canDouble(d)) ?? [];
  const debt = ours.find((d) => d.bet === id) ?? ours[0];
  const [double, setDouble] = useState(!!debt);
  const [text, setText] = useState(bet?.text ?? "");
  const [until, setUntil] = useState(() => startUntil(today));
  const { busy, error, run, fail } = useAction();
  if (!bet || !rival || !me) return <Card title="Revanche"><p>{slate ? "Ce défi n'existe plus." : "Je vais le chercher…"}</p></Card>;
  /* Après un quitte ou double, la dette a pu dépasser une mise permise */
  const stake: Stake = "euros" in bet.stake ? { euros: Math.min(MAX_STAKE, bet.stake.euros) } : bet.stake;
  const more = debt && stakeText(twice(debt.stake));
  const send = (): void => {
    if (text.trim().length < 3) return fail("Écris ton pari d'abord");
    void run(() => challenge({ to: rival.id, text, endsOn: dayOf(until, today), ...(double && debt ? { double: debt.id } : { stake }) }));
  };
  return (
    <Card title={`Revanche contre ${rival.pseudo}`}>
      <form noValidate className="defier" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <div className="face-a-face"><div><Face who={me} /><b className="jeu o-coupe">{me.pseudo}</b></div><span className="jeu">VS</span><div><Face who={rival} /><b className="jeu o-coupe">{rival.pseudo}</b></div></div>
        {debt && (
          <div className="choix-mise" role="group" aria-label="La mise">
            <button type="button" aria-pressed={double} onClick={() => setDouble(true)}><StakeIcon stake={twice(debt.stake)} /><span><b className="jeu">Quitte ou double</b><small>{debt.from.id === me.id ? `Tu gagnes : ta dette est effacée. Tu perds : tu dois ${more}.` : `${rival.pseudo} gagne : sa dette est effacée. Sinon, tu reçois ${more}.`}</small></span></button>
            <button type="button" aria-pressed={!double} onClick={() => setDouble(false)}><StakeIcon stake={stake} /><span><b className="jeu">Même mise</b><small>{stakeText(stake).replace(/^./, (c) => c.toUpperCase())} de plus en jeu.</small></span></button>
          </div>
        )}
        {friends.some((f) => f.id === rival.id) && <Stakes me={me.id} rival={rival.id} />}
        <Words label="Ton pari" value={text} onChange={setText} />
        <When value={until} today={today} onChange={setUntil} />
        {error && <p className="reponse" role="alert">{error}</p>}
        <div className="au-bord"><button type="submit" className="lien or" disabled={busy}>{busy ? "Un instant…" : "Demander la revanche"}</button></div>
      </form>
    </Card>
  );
}
