import { dateOf, numberOf, type Line, type Parsed } from "./lines";

/** L'historique de Bitpanda, un CSV aux colonnes en anglais, sous quelques lignes de présentation. */
const NEEDED = ["transaction id", "timestamp", "transaction type", "amount fiat", "amount asset", "asset"];

export function readBitpanda(rows: string[][]): Parsed | null {
  const at = rows.findIndex((r) => NEEDED.every((n) => r.some((c) => c.trim().toLowerCase() === n)));
  if (at < 0) return null;
  const head = rows[at]!.map((c) => c.trim().toLowerCase());
  const lines: Line[] = [];
  const skipped = new Map<string, number>();
  const skip = (why: string): void => void skipped.set(why, (skipped.get(why) ?? 0) + 1);
  for (const row of rows.slice(at + 1)) {
    const cell = (name: string): string => row[head.indexOf(name)]?.trim() ?? "";
    const kind = cell("transaction type").toLowerCase();
    if (kind !== "buy" && kind !== "sell") {
      skip("dépôts, retraits et récompenses");
      continue;
    }
    const family = cell("asset class").toLowerCase();
    if (family && !family.startsWith("crypto")) {
      skip("métaux et actions Bitpanda, à noter à la main");
      continue;
    }
    const [id, date, code] = [cell("transaction id"), dateOf(cell("timestamp")), cell("asset").toUpperCase()];
    const [amount, quantity] = [Math.abs(numberOf(cell("amount fiat"))), Math.abs(numberOf(cell("amount asset")))];
    const euros = !cell("fiat") || cell("fiat").toUpperCase() === "EUR";
    if (!id || !date || !/^[A-Z0-9]{1,20}$/.test(code) || !euros || !amount || !quantity) {
      skip("lignes incomplètes");
      continue;
    }
    lines.push({ id, type: kind, date, code, crypto: true, name: code, quantity, amount, fees: cell("fee asset").toUpperCase() === "EUR" ? Math.abs(numberOf(cell("fee"))) : 0 });
  }
  return { source: "bitpanda", lines, skipped };
}
