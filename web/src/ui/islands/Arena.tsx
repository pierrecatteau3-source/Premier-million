import { useEffect } from "react";
import { HATS, stakeText, type Belt, type Hat } from "@shared/bets";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { inOrder, isLive, plays, reignDays, rivalOf } from "@/domain/bets";
import { plural } from "@/domain/format";
import { arenaGroups, isHere } from "../arena";
import { bets, useBets } from "../betList";
import { game, useGame } from "../game";
import { BeltIcon } from "../parts/Belt";
import { Choices } from "../parts/Choices";
import { useAction } from "../parts/useAction";
import { HAT_NAMES } from "../talk";
import { BetRow } from "./Bets";
import { Card, Part } from "./Card";
import { canVisit, Face, FriendPicker, useArena, useFriends } from "./friends";
import { toPhoto } from "./photo";
import { PollRow } from "./Polls";

/** Les défis et les questions finis qu'on garde sous les yeux. */
const PAST = 3;
const FIRST_HAT: Hat = "poulet";

/** Plusieurs groupes : lequel se retrouve à l'Arène. */
export function GroupPicker() {
  const { group } = useArena();
  const all = arenaGroups();
  return all.length > 1 && group ? <Choices label="Ton groupe" options={all.map((g) => ({ value: g.id, name: g.name }))} value={group.id} onChange={(id) => game.set({ group: id })} /> : null;
}

/** Le tableau : tout ce qui se joue dans le groupe. */
export function Board() {
  const { slate, error } = useBets();
  const { me, view } = useApp();
  const { group } = useArena();
  const { friends, loaded } = useFriends();
  useEffect(() => void bets.load(), []);
  const all = slate && me ? inOrder(slate.bets.filter((b) => isHere(b, group, me.id)), me.id, view.ledger.today) : [];
  const shown = [...all.filter(isLive), ...all.filter((b) => !isLive(b)).slice(0, PAST)];
  const polls = (slate?.polls ?? []).filter((p) => p.group === group?.id);
  const asked = [...polls.filter((p) => p.state === "on"), ...polls.filter((p) => p.state !== "on").slice(0, PAST)];
  return (
    <Card title="Les paris">
      <GroupPicker />
      {loaded && !friends.length ? <button type="button" className="lien or" onClick={() => game.set({ groups: true })}>Inviter un ami</button> : <button type="button" className="lien or" onClick={() => game.newBet()}>Lancer un défi</button>}
      {!slate && me && <p>{error || "Je vais les chercher…"}</p>}
      {shown.length > 0 && <ul className="paris">{shown.map((b) => <li key={b.id}><BetRow bet={b} /></li>)}</ul>}
      {asked.length > 0 && <><Part title="Tout le groupe" /><ul className="paris">{asked.map((p) => <li key={p.id}><PollRow poll={p} /></li>)}</ul></>}
    </Card>
  );
}

/** La photo du champion, scotchée. */
const Polaroid = ({ src }: { src: string | null }) => <span className={`polaroid${src ? "" : " vide"}`}><i /><i />{src ? <img src={src} alt="" /> : <span aria-hidden="true">?</span>}</span>;

/** Ce que le champion décide : qui porte le chapeau, et la photo sur sa statue. */
function Privileges({ belt }: { belt: Belt }) {
  const { rivals } = useArena();
  const { hats } = useGame();
  const { busy, error, run } = useAction();
  const { victim, photo, group } = belt;
  useEffect(() => { if (victim) game.drawHats(victim); }, [victim]);
  const give = (who: string | null, hat: Hat): void => void run(() => bets.act(api.giveHat(group, who, hat)));
  const stick = (file: File | undefined): void => void (file && run(async () => bets.act(api.savePhoto(group, await toPhoto(file)))));
  return (
    <>
      <Part title="Le chapeau de la honte" />
      <FriendPicker label="Qui le porte" friends={rivals} value={victim ?? ""} onChange={(id) => give(id === victim ? null : id, belt.hat ?? FIRST_HAT)} />
      {victim && <div className="chapeaux" role="group" aria-label="Quel chapeau">{HATS.map((h) => <button key={h} type="button" aria-pressed={h === belt.hat} onClick={() => give(victim, h)}><span>{hats[h] && <img src={hats[h]} alt="" />}</span>{HAT_NAMES[h][0]}</button>)}</div>}
      <Part title="Ta photo, sur la statue" />
      <div className="cadre">
        <Polaroid src={photo ? api.photoUrl(group, photo) : null} />
        <div>
          <label className="lien or fichier">{photo ? "Changer la photo" : "Scotcher ma photo"}<input type="file" accept="image/*" disabled={busy} onChange={(e) => { stick(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {photo && <button type="button" className="lien sombre" disabled={busy} onClick={() => void run(() => bets.act(api.savePhoto(group, null)))}>Enlever</button>}
        </div>
      </div>
      {error && <p className="reponse" role="alert">{error}</p>}
    </>
  );
}

const regret = (mine: boolean): string => `. Un défi refusé : au prochain, ${mine ? "tu la perds" : "la ceinture tombe"}`;

/** La statue : le règne du champion, et ce qu'il en fait. */
export function StatueCard() {
  const { belt, rivals } = useArena();
  const { me } = useApp();
  useFriends();
  if (!belt) return (
    <Card title="La ceinture">
      <div className="regne"><BeltIcon size={96} /><p><b className="jeu">À prendre</b>Le prochain défi gagné la met à ta taille, ou à celle d'un autre.</p></div>
      <button type="button" className="lien or" onClick={() => (rivals.length ? game.newBet() : game.set({ groups: true }))}>{rivals.length ? "Lancer un défi" : "Inviter un ami"}</button>
    </Card>
  );
  const { holder, defenses, refused, victim, hat, photo } = belt;
  const mine = holder.id === me?.id;
  const days = reignDays(belt, Date.now());
  return (
    <Card title={mine ? "Ta statue" : `La statue de ${holder.pseudo}`}>
      <div className="regne"><BeltIcon size={96} /><p><b className="jeu">{days ? plural(days, "jour") : "Depuis aujourd'hui"}</b>{defenses ? `Ceinture défendue ${defenses} fois` : "Pas encore défendue"}{refused > 0 && regret(mine)}</p></div>
      {mine ? <Privileges belt={belt} /> : (
        <>
          {photo && <div className="cadre"><Polaroid src={api.photoUrl(belt.group, photo)} /><p>{holder.pseudo} a scotché cette photo. Pour l'enlever, prends-lui la ceinture.</p></div>}
          {victim && hat && <p>{victim === me?.id ? `Et c'est toi qui portes ${HAT_NAMES[hat][1]}` : `${rivals.find((m) => m.id === victim)?.pseudo ?? "Quelqu'un"} porte ${HAT_NAMES[hat][1]}`}, jusqu'à ce que la ceinture change de mains.</p>}
          <button type="button" className="lien or" onClick={() => game.newBet({ who: holder.id })}>Défier {holder.pseudo} pour la ceinture</button>
        </>
      )}
    </Card>
  );
}

/** Un ami dans les gradins : le score entre nous, ce qu'on se doit, et le chemin vers son île. */
export function FriendCard({ id }: { id: string }) {
  const { slate } = useBets();
  const { me } = useApp();
  const { belt } = useArena();
  const { friends } = useFriends();
  const friend = friends.find((m) => m.id === id);
  if (!friend || !me) return <Card title="Ami"><p>Cet ami n'est plus dans tes groupes.</p></Card>;
  const { pseudo } = friend;
  const [won, lost] = slate?.records[id] ?? [0, 0];
  const champion = belt?.holder.id === id;
  const hat = belt?.victim === id ? belt.hat : null;
  const debts = (slate?.debts ?? []).filter((d) => d.state === "open" && [d.from.id, d.to.id].includes(id));
  const running = (slate?.bets ?? []).filter((b) => isLive(b) && plays(b, me.id) && rivalOf(b, me.id).id === id);
  return (
    <Card title={pseudo}>
      {(champion || hat) && <div className="tete-ami">{champion ? <BeltIcon size={84} /> : <Face who={friend} level={friend.progress?.level ?? 1} />}<p>{champion ? `La ceinture est à ${pseudo}.` : `Porte ${HAT_NAMES[hat!][1]}. ${belt?.holder.id === me.id ? "C'est toi qui as choisi." : `Cadeau de ${belt?.holder.pseudo}.`}`}</p></div>}
      {won + lost > 0 && <div className="score"><div><small>Toi</small><b className="jeu num">{won}</b></div><span className="jeu">à</span><div><small className="o-coupe">{pseudo}</small><b className="jeu num">{lost}</b></div></div>}
      {debts.length > 0 && <ul className="doit">{debts.map((d) => <li key={d.id}>{d.from.id === me.id ? `Tu dois ${stakeText(d.stake)} à ${pseudo}.` : `${pseudo} te doit ${stakeText(d.stake)}.`}</li>)}</ul>}
      {running.length > 0 && <ul className="paris">{running.map((b) => <li key={b.id}><BetRow bet={b} /></li>)}</ul>}
      <button type="button" className="lien or" onClick={() => game.newBet({ who: id })}>{champion ? "Défier pour la ceinture" : `Défier ${pseudo}`}</button>
      {canVisit(friend) && <button type="button" className="lien sombre" onClick={() => game.visit(friend)}>Visiter son île</button>}
    </Card>
  );
}
