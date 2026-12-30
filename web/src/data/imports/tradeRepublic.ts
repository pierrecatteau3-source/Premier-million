import { isIsin } from "@shared/instruments";
import { dateOf, numberOf, type Line, type Parsed } from "./lines";

/** L'export des transactions de Trade Republic, un CSV aux colonnes en anglais. */
const NEEDED = ["category", "type", "symbol", "shares", "amount", "transaction_id"];

export function readTradeRepublic(rows: string[][]): Parsed | null {
  const at = rows.findIndex((r) => NEEDED.every((n) => r.some((c) => c.trim().toLowerCase() === n)));
  if (at < 0) return null;
  const head = rows[at]!.map((c) => c.trim().toLowerCase());
  const lines: Line[] = [];
  const skipped = new Map<string, number>();
  const skip = (why: string): void => void skipped.set(why, (skipped.get(why) ?? 0) + 1);
  for (const row of rows.slice(at + 1)) {
    const cell = (name: string): string => row[head.indexOf(name)]?.trim() ?? "";
    const [category, kind] = [cell("category").toUpperCase(), cell("type").toUpperCase()];
    const income = /DIVIDEND|DISTRIBUTION/.test(kind);
    if (category !== "TRADING" && !income) {
      skip(category === "DELIVERY" || category === "CORPORATE_ACTION" ? "titres reçus ou transformés, à noter à la main" : "mouvements d'argent (virements, carte, intérêts)");
      continue;
    }
    if (kind.includes("CANCEL")) {
      skip("ordres annulés");
      continue;
    }
    const [amount, shares] = [numberOf(cell("amount")), Math.abs(numberOf(cell("shares")))];
    const type = income ? "income" : kind.includes("SELL") ? "sell" : kind.includes("BUY") || amount < 0 ? "buy" : null;
    const crypto = cell("asset_class").toUpperCase().includes("CRYPTO");
    const symbol = cell("symbol").toUpperCase();
    const code = crypto || isIsin(symbol) ? symbol : (`${cell("description")} ${cell("name")}`.toUpperCase().match(/\b[A-Z]{2}[A-Z0-9]{9}\d\b/)?.[0] ?? symbol);
    const date = dateOf(cell("datetime") || cell("date"));
    const id = cell("transaction_id");
    const euros = !cell("currency") || cell("currency").toUpperCase() === "EUR";
    if (!type || !code || !date || !id || !euros || !amount || (type !== "income" && !shares)) {
      skip("lignes incomplètes");
      continue;
    }
    lines.push({ id, type, date, code, crypto, name: cell("name") || code, quantity: type === "income" ? 0 : shares, amount: Math.abs(amount), fees: Math.abs(numberOf(cell("fee"))) + Math.abs(numberOf(cell("tax"))) });
  }
  return { source: "traderepublic", lines, skipped };
}
