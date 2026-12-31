import type { CSSProperties } from "react";
import { useApp } from "@/data/app";
import { status } from "@/domain/achievements";
import { longDate } from "@/domain/dates";
import { isOpen } from "@/domain/unlocks";
import { FAMILLES, METAUX, OBJETS, PAR_FAMILLE, SECRETS, SUCCES, type Success } from "@/engine/catalogue";
import { game, THEATRE, useGame } from "../game";
import { Gauge } from "../parts/Gauge";
import { Medal } from "../parts/Medal";
import { ThingImage } from "../parts/ThingImage";

/** Ce qu'on peut dire d'un succès, sans trahir un secret. */
function useSuccess(q: Success) {
  const { facts, view } = useApp();
  const { hints } = useGame();
  const date = facts.progress.unlocked[q.id];
  const won = date !== undefined;
  const hidden = q.f === SECRETS && !won;
  const st = status(q.id, view.context);
  return {
    won, hidden, title: hidden ? "Succès secret" : q.nom, state: won ? "Gagné" : METAUX[q.m]!, color: won ? "#b7dc8f" : "#d6c595",
    text: hidden ? `« ${q.i![0]} »` : `${q.dit}.`, more: hidden && hints[q.n] ? `« ${q.i![1]} »` : "", canAsk: hidden && !hints[q.n],
    part: won ? 0 : st.part, note: hidden ? "" : won ? `Gagné le ${longDate(date)}` : st.text,
  };
}
const ask = (n: number) => () => game.set({ hints: { ...game.state.hints, [n]: true } });

function MedalButton({ q, named = false }: { q: Success; named?: boolean }) {
  const { medal } = useGame();
  const s = useSuccess(q);
  const on = medal === q.n;
  return (
    <button type="button" className={`jeton${on ? " vise" : ""}${s.won ? " a" : ""}`} aria-pressed={on} aria-label={`${s.title}, ${s.won ? "gagné" : "à gagner"}`} onClick={() => game.openMedal(q.n, q.f)}>
      <Medal n={q.n} won={s.won} hidden={s.hidden} />
      {named && <span className="nom">{s.hidden ? "???" : q.nom}</span>}
    </button>
  );
}

const useCounts = () => {
  const { unlocked } = useApp().facts.progress;
  const nests = game.nests();
  const done = (i: number): number => PAR_FAMILLE[i]!.filter((q) => q.id in unlocked).length;
  const nest = (i: number): string => (nests[i] === 2 ? "Œuf éclos" : nests[i] ? "Un œuf attend" : `Encore ${PAR_FAMILLE[i]!.length - done(i)} pour avoir l'œuf`);
  return { unlocked, nests, done, nest };
};

/** Un nid touché : sa catégorie, puis le succès choisi. */
export function NestPanel() {
  const { medal, family } = useGame();
  const q = SUCCES[medal]!;
  const s = useSuccess(q);
  const { nests, done, nest } = useCounts();
  const open = isOpen(useApp().facts.progress.marks, THEATRE);
  return (
    <>
      <div className="panneau fiche">
        <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
          <span style={{ "--t": "84px", flex: "none" } as CSSProperties}><Medal n={q.n} won={s.won} hidden={s.hidden} /></span>
          <div style={{ flex: "1 1 auto" }}><h2 className="jeu t21">{s.title}</h2><p className="gras" style={{ marginTop: 5, fontSize: 15, lineHeight: 1.3, color: s.color }}>{s.state}</p></div>
        </div>
        <p style={{ marginTop: 14, lineHeight: 1.4, color: "#f0dfba", textWrap: "pretty" }}>{s.text}</p>
        {s.more && <p className="jaune" style={{ marginTop: 9, lineHeight: 1.4, textWrap: "pretty" }}>{s.more}</p>}
        {s.canAsk && <button type="button" className="sombre lien" style={{ marginTop: 14 }} onClick={ask(q.n)}>Un indice de plus</button>}
        {!s.hidden && s.part > 0.005 && <div style={{ marginTop: 14 }}><Gauge part={s.part} /></div>}
        {s.note && <p className="num petit" style={{ marginTop: 9 }}>{s.note}</p>}
        <div className="prix"><ThingImage n={q.n} size={56} look={s.won ? "" : s.hidden ? "noire" : "terne"} /><div><p className="doux" style={{ fontSize: 14, lineHeight: 1.3 }}>{s.won ? "Objet gagné" : "Objet à gagner"}</p><p className="gras" style={{ marginTop: 1, lineHeight: 1.25 }}>{s.hidden ? "Objet mystère" : OBJETS[q.n]!.nom}</p></div></div>
        {!s.hidden && open && <button type="button" className="sombre lien" style={{ marginTop: 14 }} onClick={(e) => game.toTheatre(q.n, e)}>Voir au théâtre</button>}
      </div>
      <div className="panneau" style={{ padding: "18px 18px 20px" }}>
        <div className="entete"><h2 className="jeu t21">{FAMILLES[family]!.nom}</h2><span className="jeu num t21 jaune serre">{done(family)} sur {PAR_FAMILLE[family]!.length}</span></div>
        <div className="jetons">{PAR_FAMILLE[family]!.map((x) => <MedalButton key={x.id} q={x} />)}</div>
        {nests[family] === 1 && <button type="button" className="or lien" style={{ marginTop: 16 }} onClick={() => game.hatch(family)}>Faire éclore l'œuf</button>}
        <p className="petit" style={{ marginTop: 14 }}>{nest(family)}</p>
      </div>
    </>
  );
}

function FamilyCard({ q }: { q: Success }) {
  const s = useSuccess(q);
  return (
    <div className="cartel">
      <p className="gras" style={{ lineHeight: 1.35 }}>{s.title} <span style={{ color: s.color }}>({s.state})</span></p>
      <p style={{ marginTop: 4, lineHeight: 1.4, color: "#e6d3ab" }}>{s.text} {s.more}</p>
      {s.note && <p className="num doux" style={{ marginTop: 4, lineHeight: 1.4 }}>{s.note}</p>}
      {s.canAsk && <button type="button" className="sombre lien" style={{ marginTop: 12, width: "auto", padding: "9px 20px" }} onClick={ask(q.n)}>Un indice de plus</button>}
    </div>
  );
}

/** Le mur des trophées : tous les succès, par catégorie. */
export function VolcanoDetails() {
  const { medal } = useGame();
  const { unlocked, nests, done, nest } = useCounts();
  const chosen = SUCCES[medal]!;
  return (
    <section>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "18px 40px", marginBottom: 28 }}>
        <p className="doux">Un succès gagné le reste, même si le marché baisse.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 24px" }}>
          {METAUX.map((m, i) => { const list = SUCCES.filter((q) => q.m === i); return <span key={m} className="serre" style={{ display: "flex", alignItems: "center", gap: 9 }}><i className={`pastille m${i}`} aria-hidden="true" /><span><b className="gras">{m}</b> <span className="num doux">{list.filter((q) => q.id in unlocked).length} sur {list.length}</span></span></span>; })}
        </div>
      </div>
      <div className="murs">
        {FAMILLES.map((f, i) => (
          <article key={f.nom} className="panneau mur">
            <div className="entete"><h3 className="jeu t26">{f.nom}</h3><span className="jeu num t26 jaune serre">{done(i)} sur {PAR_FAMILLE[i]!.length}</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 14, marginTop: 4 }}><span className="doux">{f.dit}</span><span className="gras" style={{ textAlign: "right", color: nests[i] ? "#b7dc8f" : "#d6c595" }}>{nest(i)}</span></div>
            <div className="grille">{PAR_FAMILLE[i]!.map((q) => <MedalButton key={q.id} q={q} named />)}</div>
            {chosen.f === i && <FamilyCard q={chosen} />}
          </article>
        ))}
      </div>
    </section>
  );
}
