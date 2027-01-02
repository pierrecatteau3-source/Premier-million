import type { SearchResult } from "@shared/api";
import type { Facts, Movement } from "@/domain/types";
import { removeAsset, setMovement } from "@/domain/noted";
import { addPlacements, find, missingBuys, placementsOf, sameAsset, type Found, type Parsed, type Placement } from "./lines";

/** Un fichier choisi est rangé tout de suite. Chaque placement se retire ensuite d'un geste, sans toucher au reste. */

export interface Added {
  key: string;
  source: string;
  assetId: string;
  movementIds: string[];
  /** Notés à la main avant le fichier, et remplacés par lui : ils reviennent si on le retire */
  replaced?: Movement[];
  /** Le placement n'existait pas avant ce fichier */
  created: boolean;
  /** Acheté dans ce fichier, pour un placement qui existait déjà */
  bought: number;
}

export interface Intake {
  added: Added[];
  /** Déjà connus : rien de neuf dans le fichier */
  known: number;
  /** Des ventes sans leurs achats : pas repris */
  short: { name: string; before: string }[];
  /** Déjà notés à la main : pas repris, pour ne rien compter deux fois */
  noted: { name: string; assetId: string; placement: Placement; found: Found }[];
  /** Ni nom ni cours */
  lost: string[];
}

export interface Named {
  placement: Placement;
  found: Found | null;
}

const AT_ONCE = 4;

/** Le nom et le cours de chaque placement du fichier, demandés à notre serveur. */
export async function nameAll({ lines }: Pick<Parsed, "lines">, search: (q: string) => Promise<SearchResult[]>): Promise<Named[]> {
  const placements = placementsOf(lines);
  const out: Named[] = [];
  for (let i = 0; i < placements.length; i += AT_ONCE) out.push(...(await Promise.all(placements.slice(i, i + AT_ONCE).map(async (placement) => ({ placement, found: await find(placement, search) })))));
  return out;
}

/** Range ce qui est sûr, et dit pourquoi le reste ne l'est pas. */
export function takeIn(facts: Facts, source: string, named: Named[], today: string, newId: () => string): { facts: Facts; intake: Intake } {
  const intake: Intake = { added: [], known: 0, short: [], noted: [], lost: [] };
  let next = facts;
  for (const { placement, found } of named) {
    if (!found) {
      intake.lost.push(placement.name);
      continue;
    }
    const mine = sameAsset(next.assets, found.instrument);
    const before = next.movements.filter((m) => m.assetId === mine?.id);
    const name = mine?.name ?? found.name;
    const seen = new Set(before.map((m) => m.externalId));
    const fresh = placement.lines.filter((l) => !seen.has(`${source}:${l.id}`));
    if (fresh.length && before.some((m) => m.type === "buy") && !before.some((m) => m.externalId)) {
      intake.noted.push({ name, assetId: mine!.id, placement, found });
      continue;
    }
    const result = addPlacements(next, source, [{ placement, found }], today, newId);
    const { movements, replaced } = result;
    const gap = movements.length ? missingBuys(fresh, before.filter((m) => !replaced.includes(m))) : null;
    if (gap) {
      intake.short.push({ name, before: gap });
      continue;
    }
    if (!movements.length) {
      intake.known++;
      continue;
    }
    next = result.facts;
    const bought = movements.reduce((sum, m) => (m.type === "buy" ? sum + m.amount : m.type === "sell" ? sum - m.amount : sum), 0);
    intake.added.push({ key: movements[0]!.id, source, assetId: movements[0]!.assetId, movementIds: movements.map((m) => m.id), ...(replaced.length ? { replaced } : {}), created: !mine, bought });
  }
  return { facts: next, intake };
}

/** Retire exactement ce qui vient d'être ajouté. */
export function takeOut(facts: Facts, { assetId, movementIds, created, replaced = [] }: Pick<Added, "assetId" | "movementIds" | "created" | "replaced">): Facts {
  const gone = new Set(movementIds);
  const left = facts.movements.filter((m) => gone.has(m.id)).reduce((f, m) => setMovement(f, null, m), facts);
  const next = { ...left, movements: [...left.movements, ...replaced] };
  return created && !next.movements.some((m) => m.assetId === assetId) ? removeAsset(next, assetId) : next;
}
