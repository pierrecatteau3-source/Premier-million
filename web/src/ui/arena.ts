import type { Group, GroupMember, PublicLook } from "@shared/api";
import type { Belt, Bet } from "@shared/bets";
import { app } from "@/data/app";
import type { Look, Prize } from "@/engine";
import { AVATAR, avatar, TISSUS } from "@/engine/visages";
import { bets } from "./betList";
import { groups } from "./groupList";

/** Ce que l'Arène sait des amis : à quoi ils ressemblent, qui porte la ceinture, et qui porte le chapeau. */

/** Les groupes où il y a quelqu'un à défier. */
const withFriends = (list: readonly Group[] | null): Group[] => (list ?? []).filter((g) => g.members.length > 1);
/** Le groupe de l'Arène : celui qu'on a choisi, sinon celui où l'on est champion, sinon le premier. */
export function arenaGroup(list: readonly Group[] | null, belts: readonly Belt[], me: string, chosen: string): Group | null {
  const open = withFriends(list);
  return open.find((g) => g.id === chosen) ?? open.find((g) => belts.some((b) => b.group === g.id && b.holder.id === me)) ?? open[0] ?? null;
}
export const arenaGroups = (): Group[] => withFriends(groups.state.list);

const memberOf = (id: string): GroupMember | undefined => groups.state.list?.flatMap((g) => g.members).find((m) => m.id === id);
/** À quoi ressemble quelqu'un. Sans personnage dessiné, il a le visage de départ. */
export function lookOf(id: string): Look {
  const { avatar: mine, worn } = app.state.facts.progress;
  if (id === bets.me) return { avatar: mine ?? avatar(AVATAR), worn };
  const look: PublicLook | undefined = memberOf(id)?.progress?.look;
  return { avatar: avatar(look?.avatar ?? AVATAR), worn: look?.worn ?? [] };
}

/** Ce que quelqu'un porte en plus : la ceinture d'un de mes groupes, ou un chapeau de la honte. */
export function prizeOf(id: string, belts: readonly Belt[] = bets.state.slate?.belts ?? []): Prize {
  const hat = belts.find((b) => b.victim === id)?.hat;
  return { ...(belts.some((b) => b.holder.id === id) && { ceinture: true }), ...(hat && { bonnet: hat }) };
}

/** La couleur de l'Arène quand personne n'est champion, ou quand il s'habille en gris ou en noir. */
const PLAIN: [light: string, dark: string] = ["#b8482f", "#7c2c1c"];
const DARKER = 0.62;
/** Les couleurs du champion : celle de son haut, et la même en plus sombre. */
export function colorsOf({ avatar: { haut = 0 } }: Pick<Look, "avatar">): [light: string, dark: string] {
  const light = haut > 2 ? TISSUS[haut] : undefined;
  if (!light) return PLAIN;
  return [light, `#${[1, 3, 5].map((i) => Math.round(parseInt(light.slice(i, i + 2), 16) * DARKER).toString(16).padStart(2, "0")).join("")}`];
}

/** Un pari qui se joue dans ce groupe, ou l'un des miens. */
export const isHere = (b: Bet, group: Group | null, me: string): boolean => b.from.id === me || b.to.id === me || (!!group && [b.from.id, b.to.id].every((id) => group.members.some((m) => m.id === id)));
