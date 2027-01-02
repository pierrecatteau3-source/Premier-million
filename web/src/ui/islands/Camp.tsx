import { useEffect } from "react";
import type { GroupMember } from "@shared/api";
import { useApp } from "@/data/app";
import { inOrder, isLive } from "@/domain/bets";
import { plural } from "@/domain/format";
import { bets, useBets } from "../betList";
import { game } from "../game";
import { worldName } from "../words";
import { BetRow } from "./Bets";
import { Card, Part } from "./Card";
import { canVisit, Face, useFriends } from "./friends";
import { ShareSwitch } from "./ShareSwitch";

/** Les défis finis qu'on garde sous les yeux. */
const PAST = 3;

function about(m: GroupMember): string {
  const look = m.progress?.look;
  if (!look) return "N'a pas encore dessiné son personnage";
  if (look.flags === null) return "Garde ses drapeaux pour soi";
  return look.flags ? `${worldName(look.flags)}. ${plural(look.flags, "drapeau planté", "drapeaux plantés")}` : "Au pied de la montagne";
}

/** Autour du feu : les défis, les amis, et le chemin vers leurs îles. */
export function Camp() {
  const { friends, loaded, error } = useFriends();
  const { me, view } = useApp();
  const { slate } = useBets();
  useEffect(() => void bets.load(), []);
  const all = slate && me ? inOrder(slate.bets, me.id, view.ledger.today) : [];
  const shown = [...all.filter(isLive), ...all.filter((b) => !isLive(b)).slice(0, PAST)];
  return (
    <Card title="Autour du feu">
      {friends.length > 0 && <div className="duo"><button type="button" className="lien or" onClick={() => game.newBet()}>Lancer un défi</button><button type="button" className="lien sombre" onClick={() => game.openBook("journal", "slate")}>L'ardoise</button></div>}
      {shown.length > 0 && <><Part title="Les défis" /><ul className="paris">{shown.map((b) => <li key={b.id}><BetRow bet={b} /></li>)}</ul></>}
      {shown.length > 0 && friends.length > 0 && <Part title="Tes amis" />}
      {friends.length > 0 && (
        <ul className="amis">
          {friends.map((m) => (
            <li key={m.id}>
              <Face who={m} level={m.progress?.level ?? 1} />
              <div><b className="jeu o-coupe">{m.pseudo}</b><small>{about(m)}</small></div>
              {canVisit(m) && <button type="button" className="sombre choix" onClick={() => game.visit(m)}>Visiter</button>}
            </li>
          ))}
        </ul>
      )}
      {!friends.length && <p>{error || (loaded ? "Il n'y a encore personne. Crée un groupe et envoie le code à tes amis, ou entre celui qu'on t'a donné." : "Je vais chercher tes amis…")}</p>}
      <button type="button" className={`lien ${friends.length ? "sombre" : "or"}`} onClick={() => game.set({ groups: true })}>{friends.length ? "Gérer mes groupes" : "Créer ou rejoindre un groupe"}</button>
      <ShareSwitch />
    </Card>
  );
}
