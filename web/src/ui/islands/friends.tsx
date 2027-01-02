import { useEffect, useMemo, type ReactNode } from "react";
import type { Group, GroupMember } from "@shared/api";
import type { Belt, Player } from "@shared/bets";
import { useApp } from "@/data/app";
import { useBets } from "../betList";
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

/** Le groupe de l'Arène, sa ceinture, et les autres membres. */
export function useArena(): { group: Group | null; belt: Belt | null; rivals: GroupMember[] } {
  useGame();
  useGroups();
  useBets();
  const { me } = useApp();
  const { group, belt } = game.arena();
  return { group, belt, rivals: group?.members.filter((m) => m.id !== me?.id) ?? [] };
}

/** Le visage de quelqu'un, ou son initiale. */
export function Face({ who, level }: { who: Player; level?: number }) {
  const { faces } = useGame();
  const { me } = useApp();
  const face = faces[who.id === me?.id ? "me" : who.id];
  return <span className="buste">{face ? <img src={face} alt="" width={64} height={64} /> : <i className="jeu" aria-hidden="true">{who.pseudo[0]!.toUpperCase()}</i>}{level !== undefined && <b className="jeu num" aria-label={`Niveau ${level}`}>{level}</b>}</span>;
}

/** Choisir un ami. `children` : un choix de plus, après eux. */
export function FriendPicker({ label = "Ton adversaire", friends, value, onChange, children }: { label?: string; friends: GroupMember[]; value: string; onChange: (id: string) => void; children?: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="bande">
      {friends.map((m) => <button key={m.id} type="button" aria-pressed={m.id === value} onClick={() => onChange(m.id)}><Face who={m} /><span className="o-coupe">{m.pseudo}</span></button>)}
      {children}
    </div>
  );
}
