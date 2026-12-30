import { dateOf, numberOf, type Line, type Parsed } from "./lines";
import type { Sheet } from "./tables";

/** L'historique d'un compte XTB, un classeur Excel. La feuille utile est celle des opérations en espèces. */
const COLUMNS = {
  type: /^typ[e]?$/i,
  ticker: /^(ticker|symbole?)$/i,
  amount: /^(amount|montant)/i,
  time: /^(time|heure|date)/i,
  comment: /^comm?ent/i,
  id: /^(id|identifiant)$/i,
};
type Column = keyof typeof COLUMNS;

/** XTB écrit « CW8.FR », les sources de cours écrivent « CW8.PA ». */
const SUFFIXES: Record<string, string> = { FR: ".PA", DE: ".DE", NL: ".AS", UK: ".L", US: "", IT: ".MI", ES: ".MC", PL: ".WA", BE: ".BR", CH: ".SW", CZ: ".PR", PT: ".LS", SE: ".ST", DK: ".CO", NO: ".OL", FI: ".HE" };
export function tickerOf(xtb: string): string {
  const [, symbol, place] = /^(.+?)\.([A-Z]{2})(?:_\d+)?$/.exec(xtb.trim().toUpperCase()) ?? [];
  if (!symbol) return xtb.trim().toUpperCase();
  return symbol.replace(/[.\s/]/g, "-") + (SUFFIXES[place!] ?? `.${place}`);
}

/** « OPEN BUY 16 @ 6.15 », ou « OPEN BUY DCAM.FR 16 @ 6.25 » dans les exports plus récents. */
const ORDER = /\b(OPEN|CLOSE)\s+BUY\s+(?:(?=\S*[A-Z])\S+\s+)?([\d.,]+)(?:\s*\/\s*[\d.,]+)?\s*@/i;

export function readXtb(sheets: Sheet[]): Parsed | null {
  let found = false;
  const lines: Line[] = [];
  const skipped = new Map<string, number>();
  const skip = (why: string): void => void skipped.set(why, (skipped.get(why) ?? 0) + 1);
  for (const { rows } of sheets) {
    const at = rows.findIndex((r) => (["type", "amount", "time", "comment"] as const).every((k) => r.some((c) => COLUMNS[k].test(c?.trim() ?? ""))));
    if (at < 0) continue;
    found = true;
    const currency = currencyOf(rows.slice(0, at));
    if (currency && currency !== "EUR") throw new Error(`Ce compte XTB est en ${currency}. Pour l'instant, seuls les comptes en euros sont lus.`);
    const head = rows[at]!;
    const place = (k: Column): number => head.findIndex((c) => COLUMNS[k].test(c?.trim() ?? ""));
    const index = Object.fromEntries((Object.keys(COLUMNS) as Column[]).map((k) => [k, place(k)])) as Record<Column, number>;
    const taxes: { ticker: string; date: string; amount: number }[] = [];
    for (const row of rows.slice(at + 1)) {
      const cell = (k: Column): string => row[index[k]]?.trim() ?? "";
      const [kind, ticker, comment, amount, date] = [cell("type"), cell("ticker"), cell("comment"), numberOf(cell("amount")), dateOf(cell("time"))];
      if (!kind || /^total/i.test(kind)) continue;
      const order = ORDER.exec(comment);
      if (!ticker || !amount || !date || /close trade/i.test(kind)) {
        skip("mouvements d'argent (virements, intérêts, frais)");
        continue;
      }
      const base = { date, code: tickerOf(ticker), crypto: false, name: ticker, amount: Math.abs(amount), fees: 0 };
      const id = cell("id") || `${date}-${ticker}-${amount}-${comment}`.slice(0, 80);
      if (order && amount < 0 === (order[1]!.toUpperCase() === "OPEN")) lines.push({ ...base, id, type: amount < 0 ? "buy" : "sell", quantity: numberOf(order[2]!) });
      else if (/withholding|retenue|imp[oô]t|\btax\b/i.test(kind)) taxes.push({ ticker: base.code, date, amount: -amount });
      else if (/divid/i.test(kind) && amount > 0) lines.push({ ...base, id, type: "income", quantity: 0 });
      else skip("lignes d'un autre genre (CFD, frais, corrections)");
    }
    /* L'impôt retenu est sur sa propre ligne : il revient à son dividende */
    for (const t of taxes) {
      const paid = lines.find((l) => l.type === "income" && l.code === t.ticker && l.date === t.date && l.fees + t.amount <= l.amount);
      if (paid) paid.fees += t.amount;
      else skip("impôts sans dividende le même jour");
    }
  }
  return found ? { source: "xtb", lines: lines.filter((l) => l.type === "income" || l.quantity > 0), skipped } : null;
}

/** La monnaie du compte, écrite sous ou à côté du mot « Currency ». */
function currencyOf(rows: string[][]): string {
  for (const [y, row] of rows.entries())
    for (const [x, cell] of row.entries())
      if (/^(currency|devise|waluta)/i.test(cell?.trim() ?? "")) for (const near of [row[x + 1], rows[y + 1]?.[x]]) if (/^[A-Z]{3}$/.test(near?.trim() ?? "")) return near!.trim();
  return "";
}
