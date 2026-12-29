import { expect, test } from "vitest";
import { shortName } from "../src/ui/words";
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
