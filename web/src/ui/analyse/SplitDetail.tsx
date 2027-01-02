import { useMemo } from "react";
import { useApp } from "@/data/app";
import { STORM_DROP } from "@/domain/analysis";
import { daysBetween, monthYear } from "@/domain/dates";
import { worstFall, type Fall } from "@/domain/detail";
import { eur, proportion } from "@/domain/format";
import { afterStorm, fallOf } from "@/domain/future";
import { nav } from "../nav";
import { Dialog } from "../parts/Dialog";
import { stormSays } from "../pio";
import { duration, nick, pillarName } from "../words";
import { Lines, Part } from "./Lines";

const TOP = 3;
const during = ({ from, low }: Fall): string => (monthYear(from) === monthYear(low) ? `en ${monthYear(low)}` : `de ${monthYear(from)} à ${monthYear(low)}`);

/** Derrière la répartition : ce que coûterait une chute, la pire déjà vécue, et ce qui pèse le plus. */
export function SplitDetail({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const { pillars, value, holdings } = view.context;
  const worst = useMemo(() => worstFall(view.ledger), [view.ledger]);
  const big = holdings.slice(0, TOP);
  const says = stormSays(facts, pillars);
  return (
    <Dialog roomy title="Répartition" onClose={onClose}>
      <Part title="Si tout chute d'un coup">
        <Lines lines={[...pillars.flatMap((v, i) => (v * STORM_DROP[i]! > 0.5 ? [{ name: `${pillarName(i)} −${Math.round(STORM_DROP[i]! * 100)} %`, value: `−${eur(v * STORM_DROP[i]!)}` }] : [])), { name: "En tout, tu perdrais", value: `${eur(value - afterStorm(pillars))}, ${proportion(fallOf(pillars))}` }, { name: "Il te resterait", value: eur(afterStorm(pillars)) }]} />
        {says && <p className="o-doux" style={{ textWrap: "pretty" }}>{says}</p>}
      </Part>
      {worst && (
        <Part title="La pire baisse que tu as vécue">
          <Lines lines={[{ name: `${during(worst)[0]!.toUpperCase()}${during(worst).slice(1)}`, value: `−${proportion(worst.depth)}`, tone: "o-perte" }, { name: "Rattrapée", value: worst.back ? `en ${duration(daysBetween(worst.low, worst.back) / 30.44)}` : "pas encore" }]} />
        </Part>
      )}
      <Part title={big.length > 1 ? "Ce qui pèse le plus" : "Ton placement"}>
        <Lines lines={[...big.map((h) => ({ name: nick(h.asset.name), value: proportion(value > 0 ? h.value / value : 0) })), ...(holdings.length > TOP ? [{ name: "Ensemble", value: proportion(value > 0 ? big.reduce((sum, h) => sum + h.value, 0) / value : 0) }] : [])]} />
      </Part>
      <button type="button" className="or lien" onClick={() => nav.open({ type: "actions" })}>Comment équilibrer ?</button>
    </Dialog>
  );
}
