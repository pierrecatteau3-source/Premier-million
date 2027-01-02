import type { CSSProperties } from "react";
import { useApp } from "@/data/app";
import { sum, weights } from "@/domain/analysis";
import { budgetOf, chapterOf, CHAPTERS, dropOf, stepOf, type Chapter } from "@/domain/chapters";
import { eur } from "@/domain/format";
import { keepMark } from "@/domain/quests";
import { OBJETS, PAR_ID, SUCCES } from "@/engine/catalogue";
import { game, nameOf, settled } from "../game";
import { nav } from "../nav";
import { ThingImage } from "../parts/ThingImage";
import { duration, pillarName } from "../words";
import { Card, Part } from "./Card";

const percent = (part: number): string => `${Math.round(part)}\u00a0%`;
const budget = (c: Chapter): string => {
  const [from, to] = budgetOf(c);
  return from ? `De ${eur(from)} à ${eur(to)}` : `Jusqu'à ${eur(to)}`;
};
const about = (c: Chapter): [title: string, text: string][] => [["Tes placements", c.invest], ["Ton risque", c.risk], ["Tes quêtes", c.quests]];
const delay = (seconds: number): CSSProperties => ({ animationDelay: `${seconds}s` });

/** Les trois chapitres reliés, et son visage là où il en est. */
export function Path({ step, face }: { step: number; face?: string }) {
  return (
    <ol className="chemin">
      {CHAPTERS.map(({ n, name }) => (
        <li key={n} className={n < step ? "fini" : n === step ? "ici" : ""} aria-current={n === step}>
          <i>{n < step ? <span className="coche" aria-hidden="true" /> : n === step && face ? <img src={face} alt="" /> : <b className="jeu">{n}</b>}</i>
          <small>{name}</small>
        </li>
      ))}
    </ol>
  );
}

/** Le récapitulatif, à la fin du film d'un chapitre. Après le million, c'est l'épilogue. */
export function ChapterBoard({ step, face }: { step: number; face?: string }) {
  const name = nameOf(useApp().facts.progress);
  const chapter = CHAPTERS[step - 1];
  const title = chapter?.name ?? "Le million";
  const cards = chapter ? about(chapter) : CHAPTERS.map((c): [string, string] => [c.name, c.learned]);
  return (
    <section className="chapitre" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={(e) => e?.focus()}>
      <Path step={step} face={face} />
      <div className="annonce-chapitre">
        <p className="jeu" style={delay(0.5)}>{chapter ? `Chapitre ${step}` : "L'histoire est complète"}</p>
        <h2 className="jeu" style={delay(0.7)}>{title}</h2>
        <p style={delay(1.2)}>{chapter?.idea ?? "Tu as versé, tu as réparti, tu as tenu le cap. Et tu l'as fait."}</p>
        <p className="role" style={delay(1.4)}>{chapter ? `${budget(chapter)}. ${name} ${step > 1 ? "devient" : "est"} ${chapter.hero}.` : `${name} devient la légende.`}</p>
      </div>
      <ul className="themes">{cards.map(([head, text], i) => <li key={head} style={delay(1.8 + i * 0.35)}><h3 className="jeu">{head}</h3><p>{text}</p></li>)}</ul>
      <div className="suite">
        {chapter && <h3 className="jeu" style={delay(2.9)}>À gagner</h3>}
        {chapter && <ul className="butin" style={delay(3)}>{[...chapter.wins, chapter.last].map((id) => <li key={id} className={id === chapter.last ? "bout" : ""}><ThingImage n={PAR_ID[id]!} /><small>{OBJETS[PAR_ID[id]!]!.nom}</small></li>)}</ul>}
        <button type="button" className="or jeu" style={delay(3.3)} onClick={() => game.endChapter()}>{chapter ? "C'est parti" : "Continuer"}</button>
      </div>
    </section>
  );
}

/** Une ligne qui mène à la fiche du chapitre. */
export function ChapterLink() {
  const c = chapterOf(settled(useApp().facts.progress));
  return <button type="button" className="tache lien-chapitre" onClick={() => game.open("chapter", c.n)}><b className="jeu">{c.n}</b><span><b>Chapitre {c.n} : {c.name}</b><small>{budget(c)}</small></span></button>;
}

/** Où il en est, face au repère du chapitre. */
function Mine({ chapter }: { chapter: Chapter }) {
  const { facts, view } = useApp();
  const { targets, targetsChosen, monthlySaving } = facts.profile;
  const { pillars, value } = view.context;
  if (sum(pillars) <= 0) return null;
  const share = weights(pillars);
  const { loss, months } = dropOf(value, monthlySaving);
  return (
    <>
      <p className="essaye">Une baisse de 10 % sur tes placements, c'est {eur(loss)}{months !== null && `, soit ${duration(months)} d'épargne`}.</p>
      <Part title="Ta répartition" more="trait clair : le repère" />
      <ul className="barres">{share.map((w, i) => <li key={i}><span>{pillarName(i)}</span><span className="num"><b>{percent(w * 100)}</b><small>{targetsChosen && `cible ${percent(targets[i]!)}, `}repère {percent(chapter.mix[i]!)}</small></span><i><i style={{ width: `${w * 100}%` }} /><u style={{ left: `${chapter.mix[i]}%` }} /></i></li>)}</ul>
    </>
  );
}

/** La fiche d'un chapitre : ce qui change, où il en est, et ce qu'il y a à gagner. */
export function ChapterCard({ n }: { n: number }) {
  const { facts, view } = useApp();
  const flags = settled(facts.progress);
  const step = stepOf(flags);
  const here = chapterOf(flags);
  const c = CHAPTERS[n - 1] ?? here;
  const asked = c === here && view.quests.month.some((q) => q.do === "chapter" && !q.done);
  const infos = (): void => nav.go("settings", { tab: "infos" });
  return (
    <Card title={c.name}>
      <div className="options chapitres">{CHAPTERS.map((x) => <button key={x.n} type="button" className="option" aria-pressed={x === c} onClick={() => game.open("chapter", x.n)}>Chapitre {x.n}</button>)}</div>
      <p className="petit">{budget(c)}. {c.n < step ? "Terminé." : c.n === step ? `Tu y es, ${nameOf(facts.progress)} est ${c.hero}.` : "Pas encore là."}</p>
      <p className="jaune">{c.idea}</p>
      <dl className="sujets">{about(c).map(([head, text]) => <div key={head}><dt className="jeu">{head}</dt><dd>{text}</dd></div>)}</dl>
      {c === here && <Mine chapter={c} />}
      {asked && (facts.profile.targetsChosen
        ? <div className="duo"><button type="button" className="or lien" onClick={infos}>La changer</button><button type="button" className="sombre lien" onClick={() => game.mark(keepMark(c.n))}>Garder ma cible</button></div>
        : <button type="button" className="or lien" onClick={infos}>Choisir ma répartition</button>)}
      <Part title="À gagner" more={`au bout : ${OBJETS[PAR_ID[c.last]!]!.nom}`} />
      <ul className="butin">{[...c.wins, c.last].map((id) => {
        const k = PAR_ID[id]!;
        return <li key={id} className={id === c.last ? "bout" : ""}><button type="button" className="case" aria-label={SUCCES[k]!.nom} onClick={() => game.open("medal", k)}><ThingImage n={k} look={id in facts.progress.unlocked ? "" : "terne"} /></button></li>;
      })}</ul>
      {c === here && !asked && <button type="button" className="or lien" onClick={() => game.open("quests")}>Voir mes quêtes</button>}
      {c.n <= step && <button type="button" className="sombre lien" onClick={() => game.playChapter(c.n)}>Revoir le film</button>}
    </Card>
  );
}
