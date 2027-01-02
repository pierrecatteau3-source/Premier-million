import { expect, test } from "vitest";
import { axis, timeTicks } from "../src/ui/axis";
import { nick, shortName } from "../src/ui/words";
import { french } from "../scripts/typography";

test("les noms d'ETF sont raccourcis, les autres ne bougent pas", () => {
  expect(shortName("Amundi Index Solutions - Amundi MSCI World Swap UCITS ETF EUR Acc")).toBe("Amundi MSCI World Swap");
  expect(shortName("iShares Core MSCI World UCITS ETF USD (Acc)")).toBe("iShares Core MSCI World");
  expect(shortName("BNP Paribas Easy S&P 500 UCITS ETF EUR C")).toBe("BNP Paribas Easy S&P 500");
  expect(shortName("Vanguard FTSE All-World UCITS ETF USD Distributing")).toBe("Vanguard FTSE All-World");
  for (const name of ["Thales", "Bitcoin", "LVMH Moët Hennessy - Louis Vuitton, Société Européenne", "Apple Inc."]) expect(shortName(name)).toBe(name);
});

test("les espaces devant la ponctuation française ne se coupent plus", () => {
  expect(french("Mon idée : 220 € ! « Oui » ?")).toBe("Mon idée\u00a0: 220\u00a0€\u00a0! «\u00a0Oui\u00a0»\u00a0?");
  expect(french(" %, ce serait 17 %.")).toBe("\u00a0%, ce serait 17\u00a0%.");
  expect(french("a ?? b")).toBe("a ?? b");
});

test("un nom de placement tient sur une ligne", () => {
  expect(nick("LVMH Moët Hennessy - Louis Vuitton, Société Européenne")).toBe("LVMH Moët Hennessy");
  expect(nick("Amundi Index Solutions - Amundi MSCI World Swap UCITS ETF EUR Acc")).toBe("Amundi MSCI World Swap");
  expect(nick("Apple Inc.")).toBe("Apple");
  expect(nick("Bitcoin")).toBe("Bitcoin");
  const long = nick("Fonds Innovation Santé et Technologies durables d'Europe du Nord");
  expect(long).toBe("Fonds Innovation Santé et…");
});

test("l'échelle de la courbe serre les valeurs, avec des repères ronds", () => {
  const labels = (min: number, max: number) => axis(min, max).marks.map((m) => m.label.replace(/\u00a0/g, " "));
  expect(labels(187, 327)).toEqual(["200 €", "250 €", "300 €"]);
  expect(labels(0, 3000)).toEqual(["0 €", "1 000 €", "2 000 €", "3 000 €"]);
  expect(labels(98_000, 104_000)).toEqual(["98 000 €", "100 000 €", "102 000 €", "104 000 €"]);
  expect(labels(12.1, 13)).toEqual(["12,50 €", "13,00 €"]);
  expect(labels(0.0351, 0.0359)).toEqual(["0,0352 €", "0,0354 €", "0,0356 €", "0,0358 €"]);
  expect(axis(0, 0)).toMatchObject({ low: 0 });
  for (const [min, max] of [[500, 500], [0.2, 0.9], [12, 1_250_000], [-50, 40], [9_990, 10_010]] as const) {
    const { low, high, marks } = axis(min, max);
    expect(low).toBeLessThanOrEqual(Math.max(0, min));
    expect(high).toBeGreaterThanOrEqual(max);
    expect(marks.length).toBeGreaterThanOrEqual(2);
    expect(marks.length).toBeLessThanOrEqual(6);
  }
});

test("les repères du temps suivent la période, cinq au plus", () => {
  const at = (iso: string) => new Date(iso).getTime();
  expect(timeTicks(at("2026-12-30T14:20"), at("2026-12-31T14:20")).map((t) => t.label)).toEqual(["18 h", "minuit", "6 h", "12 h"]);
  expect(timeTicks(at("2026-12-24T14:20"), at("2026-12-31T14:20")).map((t) => t.label)).toEqual(["ven. 25", "dim. 27", "mar. 29", "jeu. 31"]);
  expect(timeTicks(at("2026-11-30T12:00"), at("2026-12-31T12:00")).length).toBeLessThanOrEqual(5);
  expect(timeTicks(at("2025-12-31T12:00"), at("2026-12-31T12:00"))[0]!.label).toMatch(/2026$/);
});
