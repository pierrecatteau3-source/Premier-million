import { expect, test } from "vitest";
import { axis } from "../src/ui/axis";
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
  expect(french("Mon idée : 220 € ! « Oui » ?")).toBe("Mon idée\u00a0: 220 €\u00a0! «\u00a0Oui\u00a0»\u00a0?");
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
  expect(axis(1500, 3000)).toEqual([1000, 3000]);
  expect(axis(0, 3000)).toEqual([0, 4000]);
  expect(axis(98_000, 104_000)).toEqual([95_000, 105_000]);
  expect(axis(0, 0)).toEqual([0, 100]);
  for (const [min, max] of [[500, 500], [0.2, 0.9], [12, 1_250_000]] as const) {
    const [low, high] = axis(min, max);
    expect(low).toBeLessThanOrEqual(min);
    expect(high).toBeGreaterThanOrEqual(max);
  }
});
