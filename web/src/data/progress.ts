import type { PublicProgress } from "@shared/api";
import { isPrivateAchievement, PUBLIC_IDS } from "@shared/achievements";
import { buildContext, levelOf, newlyUnlocked, points, type Context, type Level } from "@/domain/achievements";
import { monthOf } from "@/domain/dates";
import { monthPlan, questId, type MonthPlan } from "@/domain/quests";
import type { Facts, Market } from "@/domain/types";
import { Ledger } from "@/domain/valuation";
import { CORPS, OBJETS, PAR_ID, PAR_LIEU, SUCCES } from "@/engine/catalogue";
import type { Meta } from "./vault";

/** Tout ce qui se calcule à partir des faits et des cours. */
export interface View {
  ledger: Ledger;
  context: Context;
  plan: MonthPlan;
  points: number;
  level: Level;
}

const METALS = Object.fromEntries(SUCCES.map((s) => [s.id, s.m]));
const PUBLIC = new Set<string>(PUBLIC_IDS);

const has = (worn: Set<string>, place: number): boolean => PAR_LIEU[place]!.some((o) => worn.has(o.id));
const count = (worn: Set<string>, from: number, to: number): number => Array.from({ length: to - from }, (_, i) => from + i).filter((l) => has(worn, l)).length;

/**
 * Relit tout, puis note ce qui vient d'être gagné : quêtes, succès, points. Rien n'est jamais repris.
 * Rend les mêmes objets quand rien n'a changé, pour ne rien réécrire inutilement.
 */
export function settle(facts: Facts, market: Market, meta: Meta, today: string, priced: boolean): { facts: Facts; meta: Meta; view: View; won: string[]; quests: string[] } {
  const ledger = new Ledger(facts, market, today);
  const plan = monthPlan(facts, ledger);
  const month = monthOf(today);
  const quests = plan.quests.filter((i) => plan.done[i] && !(questId(month, i) in facts.progress.quests)).map((i) => questId(month, i));
  let progress = quests.length ? { ...facts.progress, quests: { ...facts.progress.quests, ...Object.fromEntries(quests.map((q) => [q, today])) } } : facts.progress;

  const worn = new Set(progress.worn);
  const build = (): Context => buildContext({ ...facts, progress }, ledger, count(worn, 0, CORPS), count(worn, CORPS, CORPS + 5));
  let context = build();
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
    view: { ledger, context, plan, points: total, level: levelOf(total) },
    won,
    quests,
  };
}

/** Ce qui part au serveur : niveau, points, et les succès qui ne révèlent aucun montant. */
export const publicProgress = (facts: Facts, view: View): PublicProgress => ({
  level: view.level.level,
  points: view.points,
  achievements: Object.keys(facts.progress.unlocked).filter((id): id is PublicProgress["achievements"][number] => PUBLIC.has(id) && !isPrivateAchievement(id)).sort(),
});

/** Sur un nouvel appareil, on retrouve son niveau et ses succès. Le portefeuille, lui, vient de la sauvegarde. */
export function welcomeBack(facts: Facts, meta: Meta, saved: PublicProgress | null, today: string): { facts: Facts; meta: Meta } {
  if (!saved) return { facts, meta };
  const missing = saved.achievements.filter((id) => !(id in facts.progress.unlocked) && id in PAR_ID);
  return {
    facts: missing.length ? { ...facts, progress: { ...facts.progress, unlocked: { ...facts.progress.unlocked, ...Object.fromEntries(missing.map((id) => [id, today])) } } } : facts,
    meta: saved.points > meta.pointsFloor ? { ...meta, pointsFloor: saved.points } : meta,
  };
}

/** Un objet gagné, par son rang dans le catalogue. */
export const ownedFlags = (facts: Facts): boolean[] => OBJETS.map((o) => o.id in facts.progress.unlocked);
