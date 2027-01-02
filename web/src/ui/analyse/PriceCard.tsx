import { useEffect, useMemo } from "react";
import { app } from "@/data/app";
import { priceCurve } from "@/domain/detail";
import { price } from "@/domain/format";
import type { Asset } from "@/domain/types";
import type { Ledger } from "@/domain/valuation";
import { Chart } from "../Chart";
import { useNav } from "../nav";
import { periodOf } from "../periods";
import { LINE } from "../tool/scale";

const NAMES: [string, string] = ["la part", "payés en moyenne"];

/** Le prix d'une part, où tu as acheté et vendu, et ce que tu l'as payée en moyenne. Rien pour un bien sans cours. */
export function PriceCard({ asset, ledger }: { asset: Asset; ledger: Ledger }) {
  const { period } = useNav();
  const curve = useMemo(() => priceCurve(ledger, asset, period, Date.now()), [ledger, asset, period]);
  const hourly = curve?.hourly ?? false;
  useEffect(() => {
    if (hourly && asset.instrument) void app.updateRecent([asset.instrument]);
  }, [hourly, asset.instrument]);
  if (!curve) return null;
  const { points, marks, paid } = curve;
  return (
    <section className="o-bloc o-c7 o-courbe">
      <h2>Son prix</h2>
      <Chart plain points={points} hourly={hourly} marks={marks} label={`Prix ${periodOf(period).text}`} names={NAMES} format={price} color={LINE} baseColor={paid ? undefined : null} />
      <div className="o-legende o-doux">
        {paid && <span><i className="o-tirets" aria-hidden="true" />Payé en moyenne</span>}
        {marks.some((m) => m.type === "buy") && <span><b className="o-rond" aria-hidden="true" />Achat</span>}
        {marks.some((m) => m.type === "sell") && <span><b className="o-rond o-creux" aria-hidden="true" />Vente</span>}
      </div>
    </section>
  );
}
