import { useEffect, useMemo, useState, type ReactNode } from "react";
import { app, useApp } from "@/data/app";
import { evolution, priceEvolution, recentNeeds, type Period, type Point } from "@/domain/evolution";
import { eur, percent, price, signed } from "@/domain/format";
import type { Asset } from "@/domain/types";
import type { Ledger } from "@/domain/valuation";
import { Chart, GOLD } from "./Chart";
import { game, useGame } from "./game";
import { Choices } from "./parts/Choices";
import { dayAndHour, shortDate } from "./words";

const PERIODS: { value: Period; name: string; text: string }[] = [
  { value: "day", name: "1 j", text: "sur 24 heures" },
  { value: "week", name: "7 j", text: "sur 7 jours" },
  { value: "month", name: "1 mois", text: "sur 1 mois" },
  { value: "year", name: "1 an", text: "sur 1 an" },
  { value: "all", name: "Tout", text: "depuis le début" },
];
const READINGS = [{ value: "value" as const, name: "Ma valeur" }, { value: "price" as const, name: "Le cours" }];
const NO_MARKS: never[] = [];

const tone = (n: number): string => (n < 0 ? "rouge" : "vert");

function Fact({ name, children, note }: { name: string; children: ReactNode; note?: string }) {
  return <div><dt>{name}</dt><dd className="num gras">{children}{note && <span>{note}</span>}</dd></div>;
}

/** La courbe d'un compte sur une période : ce qu'elle a rapporté, sans confondre un versement avec un gain. */
export function Evolution({ ledger, title, color = GOLD, asset }: { ledger: Ledger; title?: string; color?: string; asset?: Asset }) {
  const { period } = useGame();
  const { loadingRecent } = useApp();
  const [reading, setReading] = useState<"value" | "price">("value");
  const priced = asset?.pricing === "market" && reading === "price";
  const { own, quoted } = useMemo(() => {
    const now = Date.now();
    return { own: evolution(ledger, period, now), quoted: priced ? priceEvolution(ledger, asset, period, now) : null };
  }, [ledger, period, priced, asset]);
  const shown = quoted ?? own;
  const hourly = shown?.hourly ?? false;
  useEffect(() => {
    if (hourly) void app.updateRecent(recentNeeds(ledger));
  }, [hourly, ledger]);

  const { text } = PERIODS.find((p) => p.value === period)!;
  const when = (p: Point): string => (hourly ? dayAndHour(p.at) : shortDate(p.date));
  const headline = quoted
    ? { big: percent(quoted.ratio), side: `de ${price(quoted.points[0]!.value)} à ${price(quoted.points.at(-1)!.value)}`, sign: quoted.ratio, text: `Le cours ${text}` }
    : own && { big: signed(own.gain), side: own.ratio === null ? "" : percent(own.ratio), sign: Math.round(own.gain), text: `${Math.round(own.gain) < 0 ? "Perdu" : "Gagné"} ${text}` };
  const format = quoted ? price : eur;
  const names: [string, string] = quoted ? ["le cours", "ton prix moyen"] : ["de valeur", own?.whole ? "versés" : own?.put ? "départ + versements" : "au départ"];
  return (
    <div className="evolution">
      <div className="tete-courbe">
        <div>
          {title && <h3 className="jeu t28" style={{ marginBottom: 8 }}>{title}</h3>}
          {headline ? (
            <>
              <p className="doux">{headline.text}</p>
              <p className={`jeu num t34 ${tone(headline.sign)}`}>{headline.big} <span className="ecart">{headline.side}</span></p>
            </>
          ) : <p className="doux">La courbe commence à ton premier achat.</p>}
        </div>
        <div className="reglages-courbe">
          <Choices wide label="Période" options={PERIODS} value={period} onChange={(v) => game.set({ period: v })} />
          {asset?.pricing === "market" && <Choices wide label="Ce que montre la courbe" options={READINGS} value={reading} onChange={setReading} />}
        </div>
      </div>
      {shown && headline && (
        <>
          <div className="legende">
            <span><i style={{ background: color }} />{quoted ? "Le cours" : "Valeur"}</span>
            <span><i className="tirets" />{quoted ? "Ton prix moyen" : own?.whole ? "Ce que tu as versé" : own?.put ? "Départ + versements" : "Valeur au départ"}</span>
            {quoted?.marks.some((m) => m.type === "buy") && <span><i className="marque-ordre" />Achat</span>}
            {quoted?.marks.some((m) => m.type === "sell") && <span><i className="marque-ordre vente" />Vente</span>}
          </div>
          <div className="trace" style={{ opacity: hourly && loadingRecent ? 0.5 : 1 }}>
            <Chart points={shown.points} hourly={hourly} label={`${headline.text} : ${headline.big}, ${headline.side}`} names={names} format={format} gains={!quoted} marks={quoted?.marks ?? NO_MARKS} color={color} />
          </div>
          <dl className="reperes">
            {quoted ? <Fact name="Ton prix moyen">{price(quoted.points.at(-1)!.base)}</Fact> : own && (
              <>
                {!own.whole && <Fact name="Au départ">{eur(own.start)}</Fact>}
                <Fact name={own.put < 0 ? "Retiré" : "Versé"}>{eur(Math.abs(own.put))}</Fact>
                {own.income >= 0.5 && <Fact name="Revenus reçus">{eur(own.income)}</Fact>}
              </>
            )}
            <Fact name="Plus haut" note={when(shown.high)}>{format(shown.high.value)}</Fact>
            {(quoted || !own?.whole) && <Fact name="Plus bas" note={when(shown.low)}>{format(shown.low.value)}</Fact>}
          </dl>
        </>
      )}
    </div>
  );
}
