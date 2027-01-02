import * as z from "zod/mini";
import { NAME_LENGTH } from "@shared/api";
import { parseInstrument } from "@shared/instruments";
import { isIsoDate } from "@/domain/dates";
import { FLAGS } from "@/domain/flags";
import { emptyProgress, PILLAR_NAMES, PILLARS, type Facts } from "@/domain/types";
import type { AssetState } from "@/domain/valuation";

/* ── Sauvegarde : un fichier que toi seul gardes ── */
const date = z.string().check(z.refine(isIsoDate));
const id = z.string().check(z.minLength(1), z.maxLength(80));
const amount = z.number().check(z.minimum(0), z.maximum(1e12));
const rank = z.int().check(z.minimum(0), z.maximum(FLAGS.length));
const dated = z.record(z.string().check(z.maxLength(40)), date);

const assetSchema = z
  .object({
    id,
    name: z.string().check(z.minLength(1), z.maxLength(120)),
    pillar: z.enum(PILLARS),
    kind: z.enum(["fund", "stock", "crypto", "home", "rental", "scpi", "savings", "gold", "other"]),
    pricing: z.enum(["market", "manual"]),
    instrument: z.optional(z.string().check(z.refine((i) => parseInstrument(i) !== null))),
    costUnknown: z.optional(z.boolean()),
    dateUnknown: z.optional(z.boolean()),
    createdAt: date,
  })
  .check(z.refine((a) => a.pricing === "manual" || !!a.instrument));

const factsSchema = z.object({
  assets: z.array(assetSchema),
  movements: z.array(z.object({ id, assetId: id, type: z.enum(["buy", "sell", "income"]), date, quantity: amount, amount, fees: amount, externalId: z.optional(z.string()) })),
  estimates: z.array(z.object({ id, assetId: id, date, value: amount })),
  decisions: z.array(z.object({ id, date, text: z.string().check(z.maxLength(2000)), verdict: z.union([z.literal(-1), z.literal(0), z.literal(1), z.literal(2)]) })),
  profile: z.object({ goal: amount, monthlySaving: amount, savingDay: z.optional(z.int().check(z.minimum(0), z.maximum(31))), birthYear: amount, emergencyFund: amount, monthlyExpenses: amount, targets: z.tuple([amount, amount, amount, amount]), targetsChosen: z.boolean(), createdAt: date }),
  progress: z.object({
    unlocked: dated, marks: dated, quests: dated, worn: z.array(z.string()), hatched: z.array(z.number()), image: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    /* Absents des sauvegardes d'avant les personnages */
    name: z.optional(z.string().check(z.maxLength(NAME_LENGTH))), avatar: z.optional(z.nullable(z.record(z.string(), z.number()))), outfits: z.optional(z.array(z.object({ name: z.string().check(z.maxLength(40)), ids: z.array(z.string()) }))),
    flags: z.optional(rank), cheered: z.optional(rank), aside: z.optional(amount), shares: z.optional(z.boolean()),
  }),
});
const backupSchema = z.object({ app: z.literal("premier-million"), version: z.literal(2), savedAt: z.string(), facts: factsSchema });

export const writeBackup = (facts: Facts, now = new Date()): string => JSON.stringify({ app: "premier-million", version: 2, savedAt: now.toISOString(), facts });

/** Lit une sauvegarde. null si le fichier vient d'ailleurs ou s'il est abîmé. */
export function readBackup(text: string): { facts: Facts; savedAt: string } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { facts, savedAt } = parsed.data;
  const known = new Set(facts.assets.map((a) => a.id));
  if (known.size !== facts.assets.length || [...facts.movements, ...facts.estimates].some((x) => !known.has(x.assetId))) return null;
  return { facts: { ...facts, profile: { savingDay: 0, ...facts.profile }, progress: { ...emptyProgress(), ...facts.progress } } as Facts, savedAt };
}

/* ── Export pour Excel ── */
/** Excel exécute une cellule qui commence par = + - ou @ : une apostrophe l'en empêche. */
const cell = (value: string | number): string => {
  if (typeof value === "number") return String(Number(value.toFixed(8))).replace(".", ",");
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
const TYPES = { buy: "Achat", sell: "Vente", income: "Revenu" };

/** Un tableau que la version française d'Excel ouvre d'un double-clic : point-virgule, virgule décimale, accents gardés. */
export function writeCsv(facts: Facts, holdings: AssetState[]): string {
  const assets = new Map(facts.assets.map((a) => [a.id, a]));
  const pillar = (assetId: string): string => PILLAR_NAMES[PILLARS.indexOf(assets.get(assetId)!.pillar)]!;
  const rows: (string | number)[][] = [
    ["Placements"],
    ["Nom", "Pilier", "Parts", "Prix d'une part (€)", "Valeur (€)", "Prix payé (€)", "Gain (€)", "Revenus reçus (€)"],
    ...holdings.map((h) => [h.asset.name, pillar(h.asset.id), h.quantity || "", h.price?.value ?? "", h.value, h.cost, h.gain, h.income]),
    [],
    ["Mouvements"],
    ["Date", "Type", "Nom", "Pilier", "Parts", "Montant (€)", "Frais (€)"],
    ...[...facts.movements].sort((a, b) => (a.date < b.date ? -1 : 1)).map((m) => [m.date.split("-").reverse().join("/"), TYPES[m.type], assets.get(m.assetId)!.name, pillar(m.assetId), m.quantity || "", m.amount, m.fees]),
  ];
  return `\ufeff${rows.map((r) => r.map(cell).join(";")).join("\r\n")}\r\n`;
}

/** Sur iPhone, une appli posée sur l'écran d'accueil ne télécharge pas : elle passe par la feuille de partage. */
export async function giveFile(name: string, text: string, type: string): Promise<boolean> {
  const file = new File([text], name, { type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return false;
    }
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
