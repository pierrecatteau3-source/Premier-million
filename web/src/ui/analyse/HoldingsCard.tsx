import { useMemo, useState } from "react";
import { result, type Result } from "@/domain/evolution";
import { eur, percent, signed } from "@/domain/format";
import { isNoted } from "@/domain/noted";
import type { Asset } from "@/domain/types";
import type { AssetState, Ledger } from "@/domain/valuation";
import { nav, useNav } from "../nav";
import { periodOf } from "../periods";
import { Icon, ICONS } from "../tool/Icon";
import { tone } from "../tool/scale";
import { nick, priceNow } from "../words";

export interface Row {
  asset: Asset;
  name: string;
  value: number;
  whole: Result | null;
  lately: Result | null;
}

/** Chaque placement, avec ce qu'il a rapporté depuis le début et sur la période. Un placement vendu compte encore dans ce qu'il a rapporté. */
export function useRows(ledger: Ledger): Row[] {
  const { period } = useNav();
  return useMemo(() => {
    const now = Date.now();
    return ledger.assets.map((asset) => {
      const own = ledger.only((a) => a.id === asset.id);
      return { asset, name: nick(asset.name), value: ledger.valueAt(asset, ledger.today), whole: result(own, "all", now), lately: result(own, period, now) };
    });
  }, [ledger, period]);
}

type Key = "name" | "value" | "gain" | "lately";
const READ: Record<Key, (r: Row) => number | string> = {
  name: (r) => r.name,
  value: (r) => r.value,
  gain: (r) => (r.asset.costUnknown ? -Infinity : (r.whole?.gain ?? 0)),
  lately: (r) => r.lately?.gain ?? 0,
};

export function HoldingsCard({ rows, held, ledger, wide, onAdd }: { rows: Row[]; held: AssetState[]; ledger: Ledger; wide: boolean; onAdd?: (() => void) | undefined }) {
  const { period } = useNav();
  const [{ key, down }, setSort] = useState<{ key: Key; down: boolean }>({ key: "value", down: true });
  const prices = new Map(held.map((h) => [h.asset.id, priceNow(h)]));
  const list = rows.filter((r) => prices.has(r.asset.id)).sort((a, b) => {
    const [x, y] = [READ[key](a), READ[key](b)];
    return (typeof x === "string" ? x.localeCompare(String(y), "fr") : x === y ? 0 : x < Number(y) ? -1 : 1) * (down ? -1 : 1);
  });
  const total = list.reduce((sum, r) => sum + r.value, 0);
  const head = (k: Key, name: string, className = "") => (
    <th scope="col" className={className} aria-sort={key === k ? (down ? "descending" : "ascending") : undefined}>
      <button type="button" onClick={() => setSort({ key: k, down: key === k ? !down : k !== "name" })}>{name}{k === "name" && <span className="o-etroit">, prix</span>} {key === k ? (down ? "↓" : "↑") : ""}</button>
    </th>
  );
  return (
    <section className={`o-bloc ${wide ? "o-c12" : "o-c8"}`}>
      <div className="o-tete o-droit" style={{ minHeight: 32, marginBottom: 8 }}>
        <h2>Placements</h2>
        {onAdd && <button type="button" className="o-bt o-pale" onClick={onAdd}>Ajouter</button>}
      </div>
      <table className="o-table" style={{ tableLayout: "auto" }}>
        <thead><tr>{head("name", "Placement")}<th scope="col" className="o-large">Prix</th>{head("value", "Valeur")}<th scope="col" className="o-large">Part</th>{head("gain", "Gain total", "o-large")}{head("lately", period === "all" ? "Gain" : `Gain ${periodOf(period).name}`, period === "all" ? "o-etroit-case" : "")}<th scope="col" className="o-outil"><span className="lu">Modifier</span></th></tr></thead>
        <tbody>
          {list.map(({ asset, name, value, whole, lately }) => {
            const unit = prices.get(asset.id);
            const blank = asset.costUnknown || !whole;
            const flat = !lately || (period === "all" && asset.costUnknown);
            return (
              <tr key={asset.id}>
                <th scope="row" style={{ maxWidth: 0, width: "36%" }}><button type="button" style={{ width: "100%" }} title={asset.name} onClick={() => nav.focusOn({ type: "asset", id: asset.id })}><span className="o-coupe o-fort" style={{ display: "block" }}>{name}</span>{unit && <span className="o-etroit o-doux o-prix">{unit}</span>}</button></th>
                <td className="o-large">{unit ?? <span className="o-doux">—</span>}</td>
                <td className="o-fort">{eur(value)}</td>
                <td className="o-large o-doux">{Math.round(total > 0 ? (value / total) * 100 : 0)} %</td>
                <td className="o-large">{blank ? <span className="o-doux">—</span> : <><span className={tone(Math.round(whole.gain))}>{signed(whole.gain)}</span>{whole.ratio !== null && <span className="o-doux o-prix">{percent(whole.ratio)}</span>}</>}</td>
                <td className={period === "all" ? "o-etroit-case" : undefined}>{flat ? <span className="o-doux">—</span> : <><span className={tone(Math.round(lately.gain))}>{signed(lately.gain)}</span>{lately.ratio !== null && <span className="o-doux o-prix">{percent(lately.ratio)}</span>}</>}</td>
                <td className="o-outil">{isNoted(ledger, asset.id) && <button type="button" className="o-crayon" aria-label={`Modifier ${name}`} onClick={() => nav.open({ type: "noted", assetId: asset.id })}><Icon d={ICONS.pencil} size={17} /></button>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
