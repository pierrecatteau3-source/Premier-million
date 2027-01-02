import { useState } from "react";
import { useApp } from "@/data/app";
import { chapterOf } from "@/domain/chapters";
import { eur, plural } from "@/domain/format";
import { nav, type Filter } from "../nav";
import { Choices } from "../parts/Choices";
import { COLORS } from "../tool/scale";
import { nick, pillarName, pillarOf } from "../words";

interface Part {
  key: string;
  name: string;
  color: string;
  value: number;
  target: number | null;
  filter: Filter;
}

const SHOWN = 8;
const WAYS = [{ value: "pillar" as const, name: "Catégorie" }, { value: "asset" as const, name: "Placement" }];

const gap = (points: number): string => (Math.abs(points) < 1 ? "tu y es" : points > 0 ? `${plural(points, "point")} de trop` : `il manque ${plural(-points, "point")}`);

/** Ce que pèse chaque catégorie, ou chaque placement. Une ligne touchée filtre tout l'écran. */
export function SplitCard() {
  const { facts, view } = useApp();
  const [by, setBy] = useState<"pillar" | "asset">("pillar");
  const [all, setAll] = useState(false);
  const { holdings, pillars, value: total } = view.context;
  const { targets, targetsChosen } = facts.profile;
  const { n, mix } = chapterOf(facts.progress.flags);
  /* Sans cible choisie, le repère du chapitre en tient lieu */
  const aims = targetsChosen ? targets : mix;
  const parts: Part[] =
    by === "pillar"
      ? pillars.map((value, i) => ({ key: String(i), name: pillarName(i), color: COLORS[i]!, value, target: aims[i]!, filter: { type: "pillar" as const, pillar: i } })).filter((p) => p.value > 0.5 || (p.target ?? 0) > 0)
      : holdings.map((h) => ({ key: h.asset.id, name: nick(h.asset.name), color: COLORS[pillarOf(h.asset)]!, value: h.value, target: null, filter: { type: "asset" as const, id: h.asset.id } }));
  const shown = all ? parts : parts.slice(0, SHOWN);
  return (
    <section className="o-bloc o-c4 o-objectif" style={{ gap: 0 }}>
      <h2 style={{ marginBottom: 14 }}>Répartition</h2>
      <div className="o-large-seg"><Choices label="Répartir par" options={WAYS} value={by} onChange={setBy} /></div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 14 }}>
        {shown.map((p) => {
          const share = total > 0 ? (p.value / total) * 100 : 0;
          return (
            <button key={p.key} type="button" className={`o-rangee${!targetsChosen && p.value <= 0.5 ? " o-large" : ""}`} onClick={() => nav.focusOn(p.filter)} aria-label={`${p.name} : ${Math.round(share)} %, ${eur(p.value)}. N'afficher que ça`}>
              <span style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                <span className="o-coupe" style={{ flex: "1 1 auto", fontWeight: 500 }}>{p.name}</span>
                <span className="num o-nw o-fort">{Math.round(share)} %</span>
                <span className="num o-nw o-doux" style={{ minWidth: 76, textAlign: "right" }}>{eur(p.value)}</span>
              </span>
              <span className="o-jauge" aria-hidden="true">
                <i style={{ width: `${share}%`, background: p.color }} />
                {p.target !== null && <i className="o-cible o-large" style={{ left: `${Math.min(99.5, p.target)}%` }} />}
              </span>
              {p.target !== null && <span className="o-doux num o-large" style={{ display: "block", fontSize: 13.5, marginTop: 6 }}>{targetsChosen ? "Cible" : "Repère"} {p.target} %, {gap(Math.round(share - p.target))}</span>}
            </button>
          );
        })}
      </div>
      {parts.length > SHOWN && <button type="button" className="o-lien" onClick={() => setAll(!all)}>{all ? "Voir moins" : `Voir les ${parts.length - SHOWN} autres`}</button>}
      <p className="o-doux o-large" style={{ fontSize: 13.5, marginTop: 12, textWrap: "pretty" }}>{by === "pillar" && `Le trait clair marque ${targetsChosen ? "ta cible" : `le repère du chapitre ${n}`}. `}Touche une ligne pour ne voir qu'elle.</p>
      <div className="o-gestes o-pousse"><button type="button" className="o-bt o-pale" onClick={() => nav.open({ type: "split" })}>Détails</button></div>
    </section>
  );
}
