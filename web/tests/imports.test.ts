import { describe, expect, it } from "vitest";
import type { SearchResult } from "@shared/api";
import { addPlacements, dateOf, find, missingBuys, nameAll, numberOf, placementsOf, readFile, takeIn, takeOut, type Found, type Line } from "@/data/imports";
import { readCsv, readXlsx } from "@/data/imports/tables";
import { tickerOf } from "@/data/imports/xtb";
import { asset, buy, facts } from "./helpers";
import { xlsx } from "./zip";

/* ── Trade Republic : les colonnes de son « Transaktionsexport » ── */
const TR_HEAD = "datetime,date,account_type,category,type,asset_class,name,symbol,shares,price,amount,fee,tax,currency,original_amount,original_currency,fx_rate,description,transaction_id,counterparty_name,counterparty_iban,payment_reference,mcc_code";
const tr = (o: Record<string, string>): string => TR_HEAD.split(",").map((k) => `"${o[k] ?? ""}"`).join(",");
const CW8 = "LU1681043599";
const TR_BUY = { datetime: "2026-01-05T09:12:33.120Z", category: "TRADING", type: "BUY", asset_class: "FUND", name: "MSCI World, Acc", symbol: CW8, shares: "2.5", amount: "-1250.00", fee: "-1.00", currency: "EUR", transaction_id: "a1" };
const trFile = (...rows: Record<string, string>[]): Blob => new Blob([[TR_HEAD, ...rows.map(tr)].join("\n")]);

/* ── XTB : la feuille des opérations en espèces, sous quelques lignes d'en-tête ── */
const XTB_HEAD = ["Type", "Ticker", "Instrument", "Time", "Amount", "ID", "Comment", "Product"];
const xtbSheets = (rows: (string | number)[][], currency = "EUR") => ({ "Closed Positions": [["Position", "Symbol"]], "Cash Operations": [["Account", "Currency"], [123456, currency], [], XTB_HEAD, ...rows, ["Total", "", "", "", 1, "", "", ""]] });
const xtbFile = (rows: (string | number)[][], currency?: string): Blob => new Blob([xlsx(xtbSheets(rows, currency))]);
const XTB_BUY = ["Stock purchase", "CW8.FR", "Amundi MSCI World", "05/01/2026 09:12:33", -500.5, 71, "OPEN BUY 1 @ 500.50", "My Trades"];

const line = (o: Partial<Line> = {}): Line => ({ id: "1", type: "buy", date: "2026-01-05", code: "CW8.PA", crypto: false, name: "CW8.FR", quantity: 1, amount: 500, fees: 0, ...o });
let count = 0;
const newId = () => `n${++count}`;

describe("Les nombres et les dates des courtiers", () => {
  it("lit les nombres français, anglais et négatifs", () => {
    expect(["1 234,50", "1,234.50", "1.234,50", "-12.3", "−12,3 €", "0.5", "", "abc"].map(numberOf)).toEqual([1234.5, 1234.5, 1234.5, -12.3, -12.3, 0.5, 0, 0]);
  });

  it("lit les dates écrites et les dates Excel, et refuse le reste", () => {
    expect(["2026-01-05T23:59:59Z", "05/01/2026 10:00", "5.1.2026", "46027.5", "31/02/2026", "hier", "12"].map(dateOf)).toEqual(["2026-01-05", "2026-01-05", "2026-01-05", "2026-01-05", "", "", ""]);
  });
});

describe("Les fichiers", () => {
  it("lit un CSV avec des guillemets, des retours à la ligne et un point-virgule", () => {
    expect(readCsv('\uFEFFa,b\r\n"x, y","dit ""oui""\nencore"\r\n')).toEqual([["a", "b"], ["x, y", 'dit "oui"\nencore']]);
    expect(readCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
  });

  it.each([true, false])("lit un classeur Excel, compressé ou non (%s)", async (packed) => {
    const [first, second] = await readXlsx(xlsx({ "Une & deux": [["a", "", 1.5]], Vide: [] }, packed).buffer);
    expect(first).toEqual({ name: "Une & deux", rows: [["a", "", "1.5"]] });
    expect(second!.rows).toEqual([]);
  });

  it("refuse avec une phrase claire ce qu'il ne connaît pas", async () => {
    await expect(readFile(new Blob(["nom,prix\nCW8,500"]))).rejects.toThrow("Je ne reconnais pas ce fichier");
    await expect(readFile(new Blob([""]))).rejects.toThrow("Je ne reconnais pas ce fichier");
    await expect(readFile(new Blob([new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0])]))).rejects.toThrow("abîmé");
    await expect(readFile(trFile())).rejects.toThrow("Aucun achat");
  });
});

describe("Trade Republic", () => {
  it("lit un achat, avec ses frais à part", async () => {
    const { source, lines } = await readFile(trFile(TR_BUY));
    expect(source).toBe("traderepublic");
    expect(lines).toEqual([{ id: "a1", type: "buy", date: "2026-01-05", code: CW8, crypto: false, name: "MSCI World, Acc", quantity: 2.5, amount: 1250, fees: 1 }]);
  });

  it("lit les ventes, les dividendes et les cryptos", async () => {
    const { lines } = await readFile(trFile({ ...TR_BUY, type: "SELL", shares: "-1", amount: "520", tax: "-3", transaction_id: "a2" }, { ...TR_BUY, category: "CASH", type: "DIVIDEND", shares: "2.5", amount: "4.20", fee: "", tax: "-1.20", transaction_id: "a3" }, { ...TR_BUY, asset_class: "CRYPTO", name: "Bitcoin", symbol: "BTC", shares: "0.01", amount: "-600", transaction_id: "a4" }));
    expect(lines.map((l) => [l.type, l.code, l.crypto, l.quantity, l.amount, l.fees])).toEqual([["sell", CW8, false, 1, 520, 4], ["income", CW8, false, 0, 4.2, 1.2], ["buy", "BTC", true, 0.01, 600, 1]]);
  });

  it("laisse de côté l'argent, les ordres annulés et les autres monnaies, et le compte", async () => {
    const { lines, skipped } = await readFile(trFile(TR_BUY, { ...TR_BUY, category: "CASH", type: "CUSTOMER_INBOUND", transaction_id: "b1" }, { ...TR_BUY, type: "BUY_CANCELLED", transaction_id: "b2" }, { ...TR_BUY, currency: "USD", transaction_id: "b3" }, { ...TR_BUY, category: "DELIVERY", type: "TRANSFER_IN", transaction_id: "b4" }));
    expect(lines).toHaveLength(1);
    expect([...skipped.values()]).toEqual([1, 1, 1, 1]);
  });
});

describe("XTB", () => {
  it("traduit les symboles des places européennes", () => {
    expect(["CW8.FR", "VWCE.DE", "AAPL.US", "BRK.B.US", "AIR.FR_9", "VOD.UK", "XYZ.ZZ", "GOLD"].map(tickerOf)).toEqual(["CW8.PA", "VWCE.DE", "AAPL", "BRK-B", "AIR.PA", "VOD.L", "XYZ.ZZ", "GOLD"]);
  });

  it("lit les achats, les ventes partielles et les dividendes avec leur impôt", async () => {
    const { source, lines } = await readFile(xtbFile([
      XTB_BUY,
      ["Stock purchase", "TTE.FR", "TotalEnergies", 46_028.4, -556, 72, "OPEN BUY 10/12 @ 55.60", ""],
      ["Stock sale", "TTE.FR", "TotalEnergies", "10/02/2026 10:00:00", 240, 73, "CLOSE BUY 4/10 @ 60.00", ""],
      ["DIVIDENT", "TTE.FR", "TotalEnergies", "01/04/2026 08:00:00", 5, 74, "TTE.FR EUR 0.85/ SHR", ""],
      ["Withholding Tax", "TTE.FR", "TotalEnergies", "01/04/2026 08:00:01", -1.25, 75, "TTE.FR EUR WHT 25%", ""],
    ]));
    expect(source).toBe("xtb");
    expect(lines.map((l) => [l.type, l.code, l.date, l.quantity, l.amount, l.fees])).toEqual([["buy", "CW8.PA", "2026-01-05", 1, 500.5, 0], ["buy", "TTE.PA", "2026-01-06", 10, 556, 0], ["sell", "TTE.PA", "2026-02-10", 4, 240, 0], ["income", "TTE.PA", "2026-04-01", 0, 5, 1.25]]);
  });

  it("lit les ordres dont le commentaire répète le symbole", async () => {
    const { lines } = await readFile(xtbFile([
      ["Stock purchase", "CW8.FR", "Amundi MSCI World", "05/01/2026 09:12:33", -1001, 81, "OPEN BUY CW8.FR 2 @ 500.50", ""],
      ["Stock purchase", "4GLD.DE", "Xetra-Gold", "06/01/2026 09:12:33", -300, 82, "OPEN BUY 4GLD.DE 3/10 @ 100.00", ""],
      ["Stock sale", "CW8.FR", "Amundi MSCI World", "07/01/2026 09:12:33", 510, 83, "CLOSE BUY CW8.FR 1/2 @ 510.00", ""],
    ]));
    expect(lines.map((l) => [l.type, l.code, l.quantity, l.amount])).toEqual([["buy", "CW8.PA", 2, 1001], ["buy", "4GLD.DE", 3, 300], ["sell", "CW8.PA", 1, 510]]);
  });

  it("laisse de côté l'argent et les CFD", async () => {
    const { lines, skipped } = await readFile(xtbFile([XTB_BUY, ["Deposit", "", "", "02/01/2026 09:00:00", 1000, 1, "Virement", ""], ["Close trade", "EURUSD", "", "03/01/2026 09:00:00", 12, 2, "Profit of position", ""], ["Swap", "EURUSD", "", "03/01/2026 09:00:00", -2, 3, "swap", ""]]));
    expect(lines).toHaveLength(1);
    expect([...skipped.values()].reduce((a, b) => a + b)).toBe(3);
  });

  it("refuse un compte dans une autre monnaie", async () => {
    await expect(readFile(xtbFile([XTB_BUY], "PLN"))).rejects.toThrow("en PLN");
  });
});

/* ── Bitpanda : les colonnes de son « Trade History », sous quelques lignes de présentation ── */
const BP_HEAD = "Transaction ID,Timestamp,Transaction Type,In/Out,Amount Fiat,Fiat,Amount Asset,Asset,Asset market price,Asset market price currency,Asset class,Product ID,Fee,Fee asset,Spread,Spread Currency,Tax Fiat";
const bp = (o: Record<string, string>): string => BP_HEAD.split(",").map((k) => `"${o[k] ?? "-"}"`).join(",");
const BP_BUY = { "Transaction ID": "T1", Timestamp: "2026-03-04T12:33:11+01:00", "Transaction Type": "buy", "In/Out": "outgoing", "Amount Fiat": "100.00", Fiat: "EUR", "Amount Asset": "0.00200000", Asset: "BTC", "Asset class": "Cryptocurrency" };
const bpFile = (...rows: Record<string, string>[]): Blob => new Blob([["Disclaimer: All data is without guarantee", "Prenom Nom", "", BP_HEAD, ...rows.map(bp)].join("\n")]);

describe("Bitpanda", () => {
  it("lit les achats et les ventes de cryptos, sous les lignes de présentation", async () => {
    const { source, lines } = await readFile(bpFile(BP_BUY, { ...BP_BUY, "Transaction ID": "T2", "Transaction Type": "sell", "Amount Fiat": "55.50", "Amount Asset": "0.001", Fee: "0.75", "Fee asset": "EUR" }));
    expect(source).toBe("bitpanda");
    expect(lines).toEqual([
      { id: "T1", type: "buy", date: "2026-03-04", code: "BTC", crypto: true, name: "BTC", quantity: 0.002, amount: 100, fees: 0 },
      { id: "T2", type: "sell", date: "2026-03-04", code: "BTC", crypto: true, name: "BTC", quantity: 0.001, amount: 55.5, fees: 0.75 },
    ]);
  });

  it("laisse de côté l'argent, les récompenses, les métaux et les autres monnaies", async () => {
    const { lines, skipped } = await readFile(bpFile(BP_BUY, { ...BP_BUY, "Transaction Type": "deposit", Asset: "EUR" }, { ...BP_BUY, "Transaction Type": "transfer(stake)" }, { ...BP_BUY, Asset: "XAU", "Asset class": "Metal" }, { ...BP_BUY, Fiat: "USD" }));
    expect(lines).toHaveLength(1);
    expect([...skipped.values()]).toEqual([2, 1, 1]);
  });

  it("ne reprend pas un ordre déjà importé par clé, qui portait un autre numéro", async () => {
    const btc = asset({ instrument: "crypto:BTC", pillar: "crypto", kind: "crypto" });
    const before = facts({ assets: [btc], movements: [buy(btc, "2026-03-04", 100, 0.002, { externalId: "bitpanda:cle-1" })] });
    const { lines } = await readFile(bpFile(BP_BUY, { ...BP_BUY, "Transaction ID": "T3" }));
    const { facts: after, intake } = takeIn(before, "bitpanda", [{ placement: placementsOf(lines)[0]!, found: { instrument: "crypto:BTC", name: "Bitcoin", kind: "crypto" } }], "2026-12-29", newId);
    expect(after.movements.map((m) => m.externalId)).toEqual(["bitpanda:cle-1", "bitpanda:T3"]);
    expect(intake.added[0]).toMatchObject({ created: false, bought: 100 });
  });
});

describe("Ranger les placements", () => {
  const result = (o: Partial<SearchResult>): SearchResult => ({ instrument: "equity:CW8.PA", symbol: "CW8.PA", name: "Amundi MSCI World", kind: "etf", exchange: "Paris", ...o }) as SearchResult;
  const FOUND: Found = { instrument: "equity:CW8.PA", name: "Amundi MSCI World", kind: "fund" };

  it("préfère Paris pour un ISIN, et le symbole exact sinon", async () => {
    const both = [result({ instrument: "equity:CW8.MI", symbol: "CW8.MI" }), result({})];
    expect((await find(placementsOf([line({ code: CW8 })])[0]!, async () => both))?.instrument).toBe("equity:CW8.PA");
    expect((await find(placementsOf([line({ code: "CW8.MI" })])[0]!, async () => both))?.instrument).toBe("equity:CW8.MI");
  });

  it("garde un code inconnu, sans prendre un autre placement à sa place", async () => {
    expect(await find(placementsOf([line({ code: "ZZZ.PA", name: "ZZZ.FR" })])[0]!, async () => [result({})])).toMatchObject({ instrument: "equity:ZZZ.PA", name: "ZZZ.FR" });
    expect((await find(placementsOf([line({ code: "BTC", crypto: true })])[0]!, async () => [result({ symbol: "BTC" })]))?.instrument).toBe("crypto:BTC");
  });

  it("ne compte jamais deux fois la même opération", () => {
    const chosen = [{ placement: placementsOf([line(), line({ id: "2", type: "sell", amount: 260, quantity: 0.5 })])[0]!, found: FOUND }];
    const first = addPlacements(facts(), "xtb", chosen, "2026-12-29", newId);
    expect([first.movements.length, first.known, first.facts.assets.length, first.facts.movements.length]).toEqual([2, 0, 1, 2]);
    const again = addPlacements(first.facts, "xtb", [{ placement: placementsOf([...chosen[0]!.placement.lines, line({ id: "3" })])[0]!, found: FOUND }], "2026-12-29", newId);
    expect([again.movements.length, again.known, again.facts.assets.length, again.facts.movements.length]).toEqual([1, 2, 1, 3]);
  });

  it("ajoute à un placement déjà sur l'île", () => {
    const mine = asset();
    const { facts: next } = addPlacements(facts({ assets: [mine] }), "xtb", [{ placement: placementsOf([line()])[0]!, found: FOUND }], "2026-12-29", newId);
    expect(next.assets).toEqual([mine]);
    expect(next.movements[0]!.assetId).toBe(mine.id);
  });

  it("range tout de suite ce qui est sûr, dit le reste, et sait tout retirer", async () => {
    const mine = asset({ name: "Air Liquide", instrument: "equity:AI.PA" });
    const old = asset({ name: "Bitcoin", pillar: "crypto", kind: "crypto", instrument: "crypto:BTC" });
    const start = facts({ assets: [mine, old], movements: [buy(mine, "2026-01-02", 100, 1, { externalId: "xtb:0" }), buy(old, "2026-01-02", 100, 1)] });
    const lines = [line(), line({ id: "2", code: "AI.PA", amount: 180 }), line({ id: "3", code: "TTE.PA", name: "TTE.FR", type: "sell", date: "2026-02-01" }), line({ id: "4", code: "BTC", crypto: true }), line({ id: "5", code: "??", name: "Inconnu" })];
    const named = await nameAll({ lines }, async () => []);
    const { facts: after, intake } = takeIn(start, "xtb", named, "2026-12-29", newId);
    expect(intake).toMatchObject({ added: [{ created: true, bought: 500 }, { assetId: mine.id, created: false, bought: 180 }], known: 0, short: [{ name: "TTE.FR", before: "2026-02-01" }], noted: [{ name: "Bitcoin", assetId: old.id }], lost: ["Inconnu"] });
    expect(after.movements).toHaveLength(4);
    expect(intake.added.reduce(takeOut, after)).toEqual(start);
    expect(takeIn(after, "xtb", named.slice(0, 2), "2026-12-29", newId)).toMatchObject({ facts: after, intake: { added: [], known: 2 } });
  });

  it("remplace « J'ai versé » par l'ordre du fichier, et le rend si on retire le fichier", () => {
    const mine = asset();
    const noted = [buy(mine, "2026-03-02", 300, 0.6), buy(mine, "2026-04-02", 300, 0.6)];
    const start = facts({ assets: [mine], movements: [buy(mine, "2026-01-02", 500, 1, { externalId: "xtb:0" }), ...noted] });
    /* Mars : un ordre deux jours plus tard, en parts entières. Avril : deux ordres qui font le compte */
    const lines = [line({ id: "1", date: "2026-03-04", amount: 262 }), line({ id: "2", date: "2026-04-03", amount: 150 }), line({ id: "3", date: "2026-04-06", amount: 148 })];
    const { facts: after, intake } = takeIn(start, "xtb", [{ placement: placementsOf(lines)[0]!, found: FOUND }], "2026-12-29", newId);
    expect(after.movements.map((m) => m.externalId)).toEqual(["xtb:0", "xtb:1", "xtb:2", "xtb:3"]);
    expect(intake.added[0]!.replaced).toEqual(noted);
    expect(takeOut(after, intake.added[0]!)).toEqual(start);
  });

  it("garde un versement que le fichier ne connaît pas", () => {
    const mine = asset();
    const start = facts({ assets: [mine], movements: [buy(mine, "2026-01-02", 500, 1, { externalId: "xtb:0" }), buy(mine, "2026-03-02", 300, 0.6), buy(mine, "2026-05-02", 900, 1.8)] });
    const lines = [line({ id: "1", date: "2026-03-20", amount: 300 }), line({ id: "2", date: "2026-05-03", amount: 300 })];
    expect(takeIn(start, "xtb", [{ placement: placementsOf(lines)[0]!, found: FOUND }], "2026-12-29", newId).facts.movements).toHaveLength(5);
  });

  it("met un fonds d'obligations dans le stable", () => {
    const found: Found = { instrument: "equity:AGGH.AS", name: "iShares Core Global Aggregate Bond", kind: "fund" };
    expect(addPlacements(facts(), "xtb", [{ placement: placementsOf([line()])[0]!, found }], "2026-12-29", newId).facts.assets[0]!.pillar).toBe("other");
  });

  it("voit qu'il manque des achats", () => {
    expect(missingBuys([line({ quantity: 2 }), line({ id: "2", type: "sell", date: "2026-02-01", quantity: 2 })])).toBeNull();
    expect(missingBuys([line({ type: "sell", date: "2026-02-01", quantity: 2 })])).toBe("2026-02-01");
  });
});
