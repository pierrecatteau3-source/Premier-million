import { readBitpanda } from "./bitpandaFile";
import type { Parsed } from "./lines";
import { MAX_FILE, readCsv, readXlsx, type Sheet } from "./tables";
import { readTradeRepublic } from "./tradeRepublic";
import { readXtb } from "./xtb";

export * from "./intake";
export * from "./lines";

export const SOURCES: Record<string, string> = { xtb: "XTB", traderepublic: "Trade Republic", bitpanda: "Bitpanda" };
const UNKNOWN = "Je ne reconnais pas ce fichier. Vérifie que c'est bien l'historique complet, exporté depuis ton courtier.";

/** Reconnaît le courtier à ses colonnes. Le fichier est lu ici, sur l'appareil : il ne part nulle part. */
export async function readFile(file: Blob): Promise<Parsed> {
  if (file.size > MAX_FILE) throw new Error("Ce fichier est trop gros pour un historique de courtier.");
  const data = await file.arrayBuffer();
  const zip = data.byteLength > 4 && new DataView(data).getUint32(0, true) === 0x04034b50;
  let sheets: Sheet[];
  try {
    sheets = zip ? await readXlsx(data) : [{ name: "", rows: readCsv(new TextDecoder().decode(data)) }];
  } catch {
    throw new Error("Ce fichier est abîmé, ou protégé par un mot de passe.");
  }
  const parsed = sheets.map((s) => readTradeRepublic(s.rows) ?? readBitpanda(s.rows)).find((p) => p !== null) ?? readXtb(sheets);
  if (!parsed) throw new Error(UNKNOWN);
  if (!parsed.lines.length) throw new Error("Aucun achat, aucune vente et aucun dividende dans ce fichier. Vérifie la période choisie à l'export.");
  return parsed;
}
