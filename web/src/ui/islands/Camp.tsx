import { useEffect, useMemo } from "react";
import type { Group, GroupMember } from "@shared/api";
import { useApp } from "@/data/app";
import { plural } from "@/domain/format";
import { MONDES, mondeDe } from "@/engine/mondes-liste";
import { game, useGame, type Friend } from "../game";
import { groups, useGroups } from "../groupList";
import { Card } from "./Card";
import { ShareSwitch } from "./ShareSwitch";

const canVisit = (m: GroupMember): m is Friend => !!m.progress?.look;

/** Tous ceux de mes groupes, une seule fois chacun, les plus avancés d'abord. */
function friendsOf(list: Group[] | null, me: string | undefined): GroupMember[] {
  const all = new Map((list ?? []).flatMap((g) => g.members).filter((m) => m.id !== me).map((m) => [m.id, m]));
  return [...all.values()].sort((a, b) => (b.progress?.level ?? 1) - (a.progress?.level ?? 1) || a.pseudo.localeCompare(b.pseudo));
}

function about(m: GroupMember): string {
  const look = m.progress?.look;
  if (!look) return "N'a pas encore dessiné son personnage";
  if (look.flags === null) return "Garde ses drapeaux pour soi";
  return look.flags ? `${plural(look.flags, "drapeau", "drapeaux")}, monde ${MONDES[mondeDe(look.flags).id].nom}` : "Au pied de la montagne";
}

/** Autour du feu : les amis, et le chemin vers leurs îles. */
export function Camp() {
  const { list, error } = useGroups();
  const { faces } = useGame();
  const { me } = useApp();
  const friends = useMemo(() => friendsOf(list, me?.id), [list, me?.id]);
  useEffect(() => void groups.load(), [me?.id]);
  useEffect(() => game.drawFaces(friends.filter(canVisit)), [friends]);
  return (
    <Card title="Autour du feu">
      {friends.length > 0 && (
        <ul className="amis">
          {friends.map((m) => (
            <li key={m.id}>
              <span className="buste">{faces[m.id] ? <img src={faces[m.id]} alt="" width={64} height={64} /> : <i className="jeu" aria-hidden="true">{m.pseudo[0]!.toUpperCase()}</i>}<b className="jeu num" aria-label={`Niveau ${m.progress?.level ?? 1}`}>{m.progress?.level ?? 1}</b></span>
              <div><b className="jeu o-coupe">{m.pseudo}</b><small>{about(m)}</small></div>
              {canVisit(m) && <button type="button" className="sombre choix" onClick={() => game.visit(m)}>Visiter</button>}
            </li>
          ))}
        </ul>
      )}
      {!friends.length && <p>{error || (list ? "Il n'y a encore personne. Crée un groupe et envoie le code à tes amis, ou entre celui qu'on t'a donné." : "Je vais chercher tes amis…")}</p>}
      <button type="button" className={`lien ${friends.length ? "sombre" : "or"}`} onClick={() => game.set({ groups: true })}>{friends.length ? "Gérer mes groupes" : "Créer ou rejoindre un groupe"}</button>
      <ShareSwitch />
    </Card>
  );
}
