import type { PublicLook, PublicProgress } from "@shared/api";
import { isPrivateAchievement, PRIVATE_IDS, PUBLIC_IDS } from "@shared/achievements";
import { buildContext, levelOf, newlyUnlocked, points, type Context, type Level } from "@/domain/achievements";
import { keepFlags } from "@/domain/flags";
import { finished, monthPlan, questsOf, type MonthPlan, type Quests } from "@/domain/quests";
import type { Facts, Market, Progress } from "@/domain/types";
import { Ledger } from "@/domain/valuation";
import { CORPS, LIEUX, OBJETS, PAR_ID, PAR_LIEU, SUCCES } from "@/engine/catalogue";
import { avatar } from "@/engine/visages";
import type { Meta } from "./vault";

/** Tout ce qui se calcule à partir des faits et des cours. */
export interface View {
  ledger: Ledger;
  context: Context;
  plan: MonthPlan;
  quests: Quests;
  points: number;
  level: Level;
}

const METALS = Object.fromEntries(SUCCES.map((s) => [s.id, s.m]));
const PUBLIC = new Set<string>(PUBLIC_IDS);

const has = (worn: Set<string>, place: number): boolean => PAR_LIEU[place]!.some((o) => worn.has(o.id));
const PLACES = LIEUX.map((_, i) => i);
/** Les emplacements de Pio qui portent un objet, et les îles qui ont au moins un décor */
const slots = (worn: Set<string>): number => PLACES.filter((l) => l < CORPS && has(worn, l)).length;
const islands = (worn: Set<string>): number => new Set(PLACES.filter((l) => l >= CORPS && has(worn, l)).map((l) => LIEUX[l]!.ile)).size;

/**
 * Relit tout, puis note ce qui vient d'être gagné : quêtes, succès, points. Rien n'est jamais repris.
 * Rend les mêmes objets quand rien n'a changé, pour ne rien réécrire inutilement. `before` : les faits juste avant.
 */
export function settle(facts: Facts, market: Market, meta: Meta, today: string, priced: boolean, before: Facts = facts): { facts: Facts; meta: Meta; view: View; won: string[]; quests: string[] } {
  const ledger = new Ledger(facts, market, today);
  const plan = monthPlan(facts, ledger);
  const asked = questsOf(facts, ledger, plan);
  const quests = finished(facts, ledger, asked, priced, before);
  let progress = quests.length ? { ...facts.progress, quests: { ...facts.progress.quests, ...Object.fromEntries(quests.map((q) => [q, today])) } } : facts.progress;

  const worn = new Set(progress.worn);
  const build = (): Context => buildContext({ ...facts, progress }, ledger, slots(worn), islands(worn));
  let context = build();
  if (priced) {
    const held = keepFlags(progress, ledger, context.wealth, facts.profile.emergencyFund);
    if (held !== progress) progress = { ...progress, ...held, cheered: Math.min(progress.cheered, held.flags) };
  }
  const won = newlyUnlocked(context, priced);
  if (won.length) {
    progress = { ...progress, unlocked: { ...progress.unlocked, ...Object.fromEntries(won.map((id) => [id, today])) } };
    context = build();
  }
  const earned = points(progress, METALS, context.lived.filter((m) => m.net > 0).length);
  const total = Math.max(earned, meta.pointsFloor);
  return {
    facts: progress === facts.progress ? facts : { ...facts, progress },
    meta: total === meta.pointsFloor ? meta : { ...meta, pointsFloor: total },
    view: { ledger, context, plan, quests: progress === facts.progress ? asked : questsOf({ ...facts, progress }, ledger, plan), points: total, level: levelOf(total) },
    won,
    quests,
  };
}

/** Le personnage que voient les amis. Ce qui trahit un montant n'y est que si la case est cochée. */
function publicLook({ avatar: look, name, worn, shares, flags, unlocked }: Progress): PublicLook | null {
  if (!look || !name) return null;
  const shown = worn.filter((id) => PUBLIC.has(id) || (shares && isPrivateAchievement(id))) as PublicLook["worn"];
  return { name, avatar: look, worn: shown.sort(), flags: shares ? flags : null, trophies: shares ? PRIVATE_IDS.filter((id) => id in unlocked) : [] };
}

/** Ce qui part au serveur : niveau, points, succès qui ne révèlent aucun montant, et le personnage une fois dessiné. */
export function publicProgress(facts: Facts, view: View): PublicProgress {
  const look = publicLook(facts.progress);
  return {
    level: view.level.level,
    points: view.points,
    achievements: Object.keys(facts.progress.unlocked).filter((id): id is PublicProgress["achievements"][number] => PUBLIC.has(id)).sort(),
    ...(look && { look }),
  };
}

/** Le personnage laissé sur un autre appareil, si celui-ci n'en a pas encore. */
function dressed(progress: Progress, look: PublicLook | undefined, today: string): Progress {
  if (!look || progress.avatar) return progress;
  const flags = Math.max(progress.flags, look.flags ?? 0);
  const trophies = Object.fromEntries(look.trophies.filter((id) => !(id in progress.unlocked)).map((id) => [id, today]));
  return { ...progress, name: look.name, avatar: avatar(look.avatar), worn: progress.worn.length ? progress.worn : look.worn.filter((id) => id in PAR_ID), flags, cheered: flags, shares: look.flags !== null, unlocked: { ...trophies, ...progress.unlocked } };
}

/** Sur un nouvel appareil, on retrouve son niveau, ses succès et son personnage. Le portefeuille, lui, vient de la sauvegarde. */
export function welcomeBack(facts: Facts, meta: Meta, saved: PublicProgress | null, today: string): { facts: Facts; meta: Meta } {
  if (!saved) return { facts, meta };
  const missing = saved.achievements.filter((id) => !(id in facts.progress.unlocked) && id in PAR_ID);
  const known = dressed(facts.progress, saved.look, today);
  const progress = missing.length ? { ...known, unlocked: { ...known.unlocked, ...Object.fromEntries(missing.map((id) => [id, today])) } } : known;
  return {
    facts: progress === facts.progress ? facts : { ...facts, progress },
    meta: saved.points > meta.pointsFloor ? { ...meta, pointsFloor: saved.points } : meta,
  };
}

/** L'avancée d'une sauvegarde et celle de l'appareil : rien de gagné ne se perd, et une case décochée le reste. */
export const bothOf = (saved: Progress, here: Progress): Progress => ({
  ...saved,
  unlocked: { ...here.unlocked, ...saved.unlocked },
  marks: { ...here.marks, ...saved.marks },
  quests: { ...here.quests, ...saved.quests },
  hatched: [...new Set([...saved.hatched, ...here.hatched])],
  ...(!saved.avatar && { name: here.name, avatar: here.avatar }),
  outfits: saved.outfits.length ? saved.outfits : here.outfits,
  flags: Math.max(saved.flags, here.flags),
  cheered: Math.max(saved.cheered, here.cheered),
  aside: Math.max(saved.aside, here.aside),
  shares: saved.shares && here.shares,
});

/** Un objet gagné, par son rang dans le catalogue. */
export const ownedFlags = (facts: Facts): boolean[] => OBJETS.map((o) => o.id in facts.progress.unlocked);
