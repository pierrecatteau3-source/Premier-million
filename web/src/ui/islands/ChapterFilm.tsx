import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useApp } from "@/data/app";
import { CHAPTERS, type Chapter, dropOf, yearOf } from "@/domain/chapters";
import { eur } from "@/domain/format";
import { DRAPEAUX } from "@/engine/mondes-liste";
import { calme, PAR_ID } from "@/engine/catalogue";
import { game, nameOf, settled, useGame } from "../game";
import { ThingImage } from "../parts/ThingImage";
import { COLORS } from "../tool/scale";
import { pillarName } from "../words";
import { ChapterBoard, Path } from "./Chapters";

const delay = (seconds: number): CSSProperties => ({ animationDelay: `${seconds}s` });
const whole = (part: number): string => `${Math.round(part)}\u00a0%`;

/** Un nombre qui défile jusqu'à sa valeur. */
function Count({ from = 0, to, wait, format }: { from?: number; to: number; wait: number; format: (n: number) => string }) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    let frame = 0;
    const start = performance.now() + wait * 1000;
    const step = (now: number): void => {
      const u = Math.min(1, Math.max(0, (now - start) / 1500));
      setValue(from + (to - from) * (1 - (1 - u) ** 3));
      if (u < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [from, to, wait]);
  return <>{format(value)}</>;
}

/* ── Les dessins de l'idée, un par chapitre ── */
/** Douze pièces tombent dans le cochon : une par mois. */
function Piggy() {
  return <div className="dessin cochon">{Array.from({ length: 12 }, (_, i) => <i key={i} style={delay(0.6 + i * 0.34)} />)}<span><ThingImage n={PAR_ID.cochon!} size={170} /></span></div>;
}

/** Un plateau penche sur un seul pilier, puis les autres sortent de terre. */
function Pillars({ mix }: { mix: readonly number[] }) {
  return (
    <svg className="dessin" viewBox="0 0 420 300" aria-hidden="true">
      <rect x="20" y="262" width="380" height="14" rx="7" fill="#5c4424" />
      {mix.map((part, i) => <g key={i} className={i ? "monte-pilier" : "glisse-pilier"} style={i ? delay(2.5 + i * 0.16) : undefined}><rect x={72 + i * 78} y="112" width="44" height="150" rx="6" fill={COLORS[i]} /><rect x={66 + i * 78} y="106" width="56" height="14" rx="5" fill={COLORS[i]} /><rect x={66 + i * 78} y="250" width="56" height="14" rx="5" fill={COLORS[i]} /><text x={94 + i * 78} y="196" textAnchor="middle" className="jeu">{whole(part)}</text></g>)}
      <g className="plateau"><rect x="46" y="86" width="330" height="20" rx="9" fill="#f0cb6a" /><rect x="46" y="98" width="330" height="8" rx="4" fill="#c8943a" />{[0, 1, 2, 3, 4, 5].map((i) => <g key={i} className={i === 5 ? "tombe-piece" : ""}><ellipse cx={[150, 150, 210, 210, 210, 296][i]} cy={[78, 64, 78, 64, 50, 78][i]} rx="25" ry="9" fill="#c8943a" /><ellipse cx={[150, 150, 210, 210, 210, 296][i]} cy={[74, 60, 74, 60, 46, 74][i]} rx="25" ry="9" fill="#ffe08a" /></g>)}</g>
    </svg>
  );
}

const WAVE = `M-240 20 ${Array.from({ length: 14 }, () => "q30 -24 60 0 t60 0").join(" ")} V160 H-240 Z`;
/** Le voilier prend la tempête, puis jette l'ancre. */
function Boat() {
  return (
    <svg className="dessin tempete" viewBox="0 0 420 300" aria-hidden="true">
      <g className="nuee"><ellipse cx="150" cy="52" rx="78" ry="30" fill="#4a4450" /><ellipse cx="214" cy="42" rx="66" ry="34" fill="#5b5462" /><ellipse cx="268" cy="58" rx="62" ry="25" fill="#4a4450" /><path className="foudre" d="M206 70 184 112h18l-14 40 44-54h-20l16-28z" fill="#ffe08a" /></g>
      <path className="vague fond" d={WAVE} fill="#1d5f86" />
      <g className="voilier"><path d="M206 92v92" stroke="#7a4a22" strokeWidth="6" strokeLinecap="round" /><path d="M212 96q62 34 54 78h-54z" fill="#fff6dc" /><path d="M200 108q-40 32-40 66h40z" fill="#f0cb6a" /><path d="M140 182h140q-10 34-36 34h-68q-26 0-36-34z" fill="#a04a24" /><path d="M140 182h140l-3 10H143z" fill="#c8693a" /></g>
      <path className="vague" d={WAVE} fill="#2f86b8" />
      <g className="ancre"><path d="M210 214V246" stroke="#e6d3ab" strokeWidth="4" strokeDasharray="7 5" /><path d="M210 242v44M190 262c0 16 9 24 20 24s20-8 20-24M198 250h24" fill="none" stroke="#f0cb6a" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></g>
    </svg>
  );
}

interface Bar {
  name: string;
  value: number;
  text: (n: number) => string;
  color: string;
}
/** Deux grandeurs face à face : l'écart se voit tout de suite. */
function Duel({ bars }: { bars: Bar[] }) {
  const most = Math.max(...bars.map((b) => b.value));
  return <ul className="duel">{bars.map((b, i) => <li key={b.name} style={delay(0.9 + i * 1.3)}><span>{b.name}</span><b className="jeu num"><Count to={b.value} wait={1.1 + i * 1.3} format={b.text} /></b><i><i style={{ ...delay(1.1 + i * 1.3), width: `${Math.max(2, (b.value / most) * 100)}%`, background: b.color }} /></i></li>)}</ul>;
}

const CRASH = 30;
/** L'idée du chapitre, avec ses vrais chiffres quand ils sont connus. */
function Idea({ chapter }: { chapter: Chapter }) {
  const { facts, view } = useApp();
  const monthly = facts.profile.monthlySaving || 200;
  const [paid, gained] = yearOf(monthly);
  const views: [ReactNode, Bar[]][] = [
    [<Piggy key="1" />, [{ name: `${eur(monthly)} par mois, versés en un an`, value: paid, text: eur, color: "#f0cb6a" }, { name: "Gagnés en un an, à 5 %", value: gained, text: eur, color: "#9ccf72" }]],
    [<Pillars key="2" mix={chapter.mix} />, [{ name: `Tout en actions, et elles perdent ${CRASH} %`, value: CRASH, text: (n) => `−${whole(n)}`, color: "#dd6a52" }, { name: "Réparti sur quatre piliers", value: (CRASH * chapter.mix[0]) / 100, text: (n) => `−${whole(n)}`, color: "#f0cb6a" }]],
    [<Boat key="3" />, [{ name: "Une baisse de 10 %", value: dropOf(view.context.value || 150_000, 0).loss, text: eur, color: "#dd6a52" }, { name: "Une année d'épargne", value: paid, text: eur, color: "#f0cb6a" }]],
  ];
  const [drawing, bars] = views[chapter.n - 1]!;
  return <div className="toile">{drawing}<Duel bars={bars} /></div>;
}

/** La répartition glisse de l'ancien repère au nouveau, puis les trois règles tombent. */
function Plan({ chapter }: { chapter: Chapter }) {
  const before = CHAPTERS[chapter.n - 2]?.mix ?? [0, 0, 0, 100];
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMoved(true), 1100);
    return () => clearTimeout(id);
  }, []);
  const mix = moved ? chapter.mix : before;
  return (
    <div className="toile strategie">
      <h3 className="jeu">Ta stratégie</h3>
      <div className="melange">{mix.map((part, i) => <i key={i} style={{ flexGrow: part, background: COLORS[i] }} />)}</div>
      <ul className="parts">{chapter.mix.map((part, i) => <li key={i}><i style={{ background: COLORS[i] }} /><span>{pillarName(i)}</span><b className="jeu num"><Count from={before[i]!} to={part} wait={1.1} format={whole} /></b></li>)}</ul>
      <ul className="regles">{chapter.rules.map(([number, text], i) => <li key={text} style={delay(2.6 + i * 0.5)}><b className="jeu">{number}</b><span>{text}</span></li>)}</ul>
    </div>
  );
}

/** Où il en est : les quinze drapeaux, et ceux qui sont plantés. */
function Flags({ step }: { step: number }) {
  const planted = Math.max(settled(useApp().facts.progress), 0);
  const shown = Math.min(planted, (step - 1) * 5);
  return (
    <div className="bilan-chapitre">
      <h2 className="jeu">{step > CHAPTERS.length ? "Le dernier drapeau" : step > 1 ? `Chapitre ${step - 1} terminé` : "Ta montagne"}</h2>
      <ol className="fanions-plantes" aria-label={`${shown} drapeaux sur ${DRAPEAUX}`}>{Array.from({ length: DRAPEAUX }, (_, i) => <li key={i} className={i < shown ? "plante" : ""} style={delay(0.9 + i * 0.12)}><svg viewBox="0 0 24 32" aria-hidden="true"><path d="M4 2v28" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /><path className="toile-drapeau" d="M6 4h15l-4 6 4 6H6z" /></svg></li>)}</ol>
    </div>
  );
}

/** Le film d'un chapitre : d'où il vient, le titre, l'idée, la stratégie, puis le récapitulatif. La caméra fait le tour de son île derrière. */
export function ChapterFilm() {
  const { chapter: step, faces } = useGame();
  return step ? <Reel key={step} step={step} face={faces.me} /> : null;
}

function Reel({ step, face }: { step: number; face?: string }) {
  const name = nameOf(useApp().facts.progress);
  const chapter = CHAPTERS[step - 1];
  const scenes: [seconds: number, view: ReactNode, text: string][] = [
    [5.4, <Flags key="0" step={step} />, chapter?.story[0] ?? "Quinze drapeaux plantés. Tu as versé, tu as réparti, tu as tenu le cap."],
    [4, <div key="1" className="titre-chapitre"><Path step={step} face={face} /><p className="jeu">{chapter ? `Chapitre ${step}` : "L'histoire est complète"}</p><h2 className="jeu">{chapter?.name ?? "Le million"}</h2></div>, `${name} ${step > 1 ? "devient" : "est"} ${chapter?.hero ?? "la légende"}.`],
    ...(chapter ? [[7.6, <Idea key="2" chapter={chapter} />, chapter.story[1]], [7, <Plan key="3" chapter={chapter} />, chapter.story[2]]] satisfies [number, ReactNode, string][] : []),
  ];
  const [at, setAt] = useState(calme() ? scenes.length : 0);
  const scene = scenes[at];
  const seconds = scene?.[0];
  useEffect(() => {
    if (seconds === undefined) return game.skipFilm();
    const id = setTimeout(() => setAt(at + 1), seconds * 1000);
    return () => clearTimeout(id);
  }, [at, seconds]);
  if (!scene) return <ChapterBoard step={step} face={face} />;
  return (
    <section className="film-chapitre" role="dialog" aria-modal="true" aria-label={chapter?.name ?? "Le million"}>
      <button type="button" className="suite-film" aria-label="Suite" onClick={() => setAt(at + 1)} />
      <div className="plan-chapitre" key={at}>{scene[1]}</div>
      <div className="parole" key={`p${at}`} role="status">{face && <img src={face} alt="" />}<p>{scene[2]}</p></div>
      <ol className="avance" aria-hidden="true">{scenes.map(([time], i) => <li key={i} className={i < at ? "fait" : i === at ? "ici" : ""}><i style={{ animationDuration: `${time}s` }} /></li>)}</ol>
      <button type="button" className="passer-film sombre jeu" onClick={() => setAt(scenes.length)}>Passer</button>
    </section>
  );
}
