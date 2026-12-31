import { app, useApp } from "@/data/app";
import { eur } from "@/domain/format";
import type { Profile } from "@/domain/types";
import { monthsTo } from "@/domain/analysis";
import { game } from "../game";
import { IMAGES, nav } from "../nav";
import { Choices } from "../parts/Choices";
import { goalName, GOALS } from "../words";

const yearOf = (iso: string): number => Number(iso.slice(0, 4));

export function settingsHead({ facts, view }: ReturnType<typeof useApp>): { big: string; verdict: string; legend: string } {
  const { goal, monthlySaving, birthYear } = facts.profile;
  const { wealth } = view.context;
  const months = monthlySaving > 0 ? monthsTo(goal, wealth, facts.profile) : null;
  const name = goal === 1e6 ? "ton premier million" : goal === 2e6 ? "tes 2 millions" : `tes ${goalName(goal)}`;
  if (wealth >= goal) return { big: "Sommet", verdict: "Ton objectif est atteint.", legend: "Vise plus haut, ou profite de la vue." };
  if (months === null && monthlySaving > 0) return { big: "Encore loin", verdict: "À ce rythme, le sommet est hors de vue.", legend: "Verse plus chaque mois, ou vise un peu moins haut." };
  if (months === null) return { big: "À régler", verdict: "Dis-moi combien tu places chaque mois.", legend: "Je te dirai alors quand tu arrives au sommet." };
  const now = yearOf(view.ledger.today);
  const year = now + Math.floor((Number(view.ledger.today.slice(5, 7)) - 1 + months) / 12);
  return {
    big: birthYear ? `${year - birthYear} ans` : String(year),
    verdict: `C'est l'${birthYear ? "âge prévu" : "année prévue"} pour ${name}.`,
    legend: `Verse plus chaque mois : le moulin accélère, et ${birthYear ? "l'âge" : "l'année"} baisse.`,
  };
}

type Row = { name: string; value: string; less: string; more: string; down: false | (() => void); up: false | (() => void) };

const change = (patch: Partial<Profile>): void => app.commit((f) => ({ ...f, profile: { ...f.profile, ...patch } }));

/** Les trois réglages du profil, un cran à la fois. */
function useRows(): Record<"saving" | "goal" | "age", Row> {
  const { facts, view } = useApp();
  const p = facts.profile;
  const now = yearOf(view.ledger.today);
  const lower = [...GOALS].reverse().find((g) => g < p.goal);
  const higher = GOALS.find((g) => g > p.goal);
  const age = p.birthYear ? now - p.birthYear : 0;
  return {
    saving: { name: "Épargne chaque mois", value: eur(p.monthlySaving), less: "Épargner 50 € de moins", more: "Épargner 50 € de plus", down: p.monthlySaving > 0 && (() => change({ monthlySaving: Math.max(0, p.monthlySaving - 50) })), up: p.monthlySaving < 1_000_000 && (() => change({ monthlySaving: p.monthlySaving + 50 })) },
    goal: { name: "Objectif", value: goalName(p.goal), less: "Objectif plus petit", more: "Objectif plus grand", down: !!lower && (() => change({ goal: lower })), up: !!higher && (() => change({ goal: higher })) },
    age: { name: "Ton âge cette année", value: age ? `${age} ans` : "À remplir", less: "Un an de moins", more: "Un an de plus", down: (!age || age > 10) && (() => change({ birthYear: age ? p.birthYear + 1 : now - 30 })), up: age < 100 && (() => change({ birthYear: age ? p.birthYear - 1 : now - 30 })) },
  };
}

function Steps({ row }: { row: Row }) {
  return (
    <div className="entete" style={{ alignItems: "center" }}>
      <span><span className="doux" style={{ display: "block", fontSize: 14, lineHeight: 1.3 }}>{row.name}</span><span className="jeu num serre" style={{ display: "block", fontSize: 21, lineHeight: 1.2 }}>{row.value}</span></span>
      <span style={{ display: "flex", gap: 8 }}><button type="button" className="sombre pas jeu" disabled={!row.down} onClick={row.down || undefined} aria-label={row.less}>−</button><button type="button" className="sombre pas jeu" disabled={!row.up} onClick={row.up || undefined} aria-label={row.more}>+</button></span>
    </div>
  );
}

const FullProfile = () => <button type="button" className="sombre lien" onClick={() => nav.go("settings", { tab: "infos" })}>Tout régler</button>;

/** Le moulin : l'épargne du mois le fait tourner. */
export function WindmillCard() {
  const { saving } = useRows();
  return (
    <div className="panneau fiche colonne" style={{ gap: 16 }}>
      <h2 className="jeu t21">Le moulin</h2>
      <p className="petit">Ton épargne le fait tourner. Plus tu verses, plus il va vite.</p>
      <Steps row={saving} />
      <FullProfile />
    </div>
  );
}

/** Le télescope : l'objectif, et l'âge d'arrivée. */
export function TelescopeCard() {
  const { goal, age } = useRows();
  const head = settingsHead(useApp());
  return (
    <div className="panneau fiche colonne" style={{ gap: 16 }}>
      <h2 className="jeu t21">Le télescope</h2>
      <p className="petit">Il regarde ton sommet. {head.verdict}</p>
      <Steps row={goal} />
      <Steps row={age} />
      <FullProfile />
    </div>
  );
}

/** La machine à engrenages : la qualité de l'image. */
export function EngineCard() {
  const { image } = useApp().facts.progress;
  return (
    <div className="panneau fiche">
      <h2 className="jeu t21">L'image</h2>
      <p className="petit" style={{ margin: "8px 0 14px" }}>Si l'île saccade ou si l'appareil chauffe, baisse d'un cran.</p>
      <Choices label="Qualité de l'image" options={IMAGES.map((m, i) => ({ value: i as 0 | 1 | 2, name: m.name }))} value={image} onChange={(i) => game.setImage(i)} />
      <p className="petit" style={{ marginTop: 12 }}>{IMAGES[image].text}</p>
    </div>
  );
}
