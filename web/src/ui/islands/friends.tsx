import { useEffect, useMemo } from "react";
import type { Group, GroupMember } from "@shared/api";
import type { Player } from "@shared/bets";
import { useApp } from "@/data/app";
import { game, useGame, type Friend } from "../game";
import { groups, useGroups } from "../groupList";

export const canVisit = (m: GroupMember): m is Friend => !!m.progress?.look;

/** Tous ceux de mes groupes, une seule fois chacun, les plus avancés d'abord. */
function friendsOf(list: Group[] | null, me: string | undefined): GroupMember[] {
  const all = new Map((list ?? []).flatMap((g) => g.members).filter((m) => m.id !== me).map((m) => [m.id, m]));
  return [...all.values()].sort((a, b) => (b.progress?.level ?? 1) - (a.progress?.level ?? 1) || a.pseudo.localeCompare(b.pseudo));
}

/** Mes amis, et leurs visages qui se dessinent. */
export function useFriends(): { friends: GroupMember[]; loaded: boolean; error: string } {
  const { list, error } = useGroups();
  const { me } = useApp();
  const friends = useMemo(() => friendsOf(list, me?.id), [list, me?.id]);
  useEffect(() => void groups.load(), [me?.id]);
  useEffect(() => game.drawFaces(friends.filter(canVisit)), [friends]);
  return { friends, loaded: !!list, error };
}

/** Le visage de quelqu'un, ou son initiale. */
export function Face({ who, level }: { who: Player; level?: number }) {
  const { faces } = useGame();
  const { me } = useApp();
  const face = faces[who.id === me?.id ? "me" : who.id];
  return <span className="buste">{face ? <img src={face} alt="" width={64} height={64} /> : <i className="jeu" aria-hidden="true">{who.pseudo[0]!.toUpperCase()}</i>}{level !== undefined && <b className="jeu num" aria-label={`Niveau ${level}`}>{level}</b>}</span>;
}

/** Choisir un ami. */
export function FriendPicker({ friends, value, onChange }: { friends: GroupMember[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="group" aria-label="Ton adversaire" className="bande">
      {friends.map((m) => <button key={m.id} type="button" aria-pressed={m.id === value} onClick={() => onChange(m.id)}><Face who={m} /><span className="o-coupe">{m.pseudo}</span></button>)}
    </div>
  );
}
