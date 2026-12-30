import { useState, type CSSProperties } from "react";
import { useApp } from "@/data/app";
import { climb, monthsTo, risk, weights } from "@/domain/analysis";
import { eur, plural } from "@/domain/format";
import { PILLARS, type PerPillar } from "@/domain/types";
import { PILIERS } from "@/engine";
import { game, useGame, YEARS } from "../game";
import { Gauge } from "../parts/Gauge";
import { PillarIcon } from "../parts/PillarIcon";
import { room } from "../room";
import { arrival, duration, FOUND_TITLES, goalName, goalTitle, heaviest, onPillar, pillarName, QUEST_TITLES, whenReached, nick } from "../words";

const points = (n: number): string => plural(n, "point");
const level = (score: number): string => (score < 35 ? "faible" : score < 60 ? "moyen" : "élevé");
const COLORS = ["linear-gradient(#f3b483, #dd8a50)", "linear-gradient(#cf7440, #ad5426)", "linear-gradient(#94502c, #743a1c)"];

/** Sans répartition choisie, on ne juge rien : on propose d'en choisir une. */
const choose = (): void => game.open({ type: "profile" });
const ChooseTargets = () => <button type="button" className="or lien" style={{ width: "auto" }} onClick={choose}>Choisir ma répartition</button>;

/** Tout ce que l'île Analyse affiche, tempête et voyage dans le temps compris. */
function useAnalysis() {
  const app = useApp();
  const ui = useGame();
  const sim = game.simulate();
  const { profile } = app.facts;
  const { plan, context } = app.view;
  const score = risk(sim.share);
  const lost = sim.total - sim.left;
  const lostPart = sim.total > 0 ? Math.round((lost / sim.total) * 100) : 0;
  const share = sim.share.map((w) => Math.round(w * 100));
  const tried = plan.quests.filter((i) => ui.trials[i]).length;
  return { app, ui, sim, profile, plan, context, score, lost, lostPart, share, tried, empty: !(context.value > 0) };
}

/** La phrase sous le total, sur l'île Analyse. */
export function useVerdict(): string {
  const { sim, ui, plan, profile, lost, lostPart, share, tried, empty } = useAnalysis();
  if (empty) return "Quatre quartiers à bâtir.";
  if (ui.storm) return `La tempête emporte ${eur(lost)}, soit ${lostPart} % de l'île.`;
  if (sim.years) return profile.monthlySaving > 0 ? `Voilà l'île dans ${plural(sim.years, "an")}, si tu tiens le rythme.` : `Voilà l'île dans ${plural(sim.years, "an")}, sans rien verser de plus.`;
  if (sim.balanced) return "L'île est droite. Chaque pilier est à sa cible.";
  if (tried) return `Ça se redresse. Encore ${plural(plan.quests.length - tried, "quête")}.`;
  if (!plan.chosen) {
    const main = heaviest(sim.share);
    return share[main]! >= 100 ? `Tout repose sur ${onPillar[main]}.` : `${share[main]} % de l'île repose sur ${onPillar[main]}.`;
  }
  /* Le pilier qui dépasse le plus sa cible */
  return `L'île penche du côté ${["des actions", "de la crypto", "de l'immobilier", "du pilier Autre"][heaviest(sim.share.map((w, i) => w * 100 - profile.targets[i]!) as PerPillar)]}.`;
}

/** Dix crans, du vert au rouge. */
const Notches = ({ filled, green }: { filled: number; green: number }) => (
  <span className="crans" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <span key={i} className="cran" style={{ background: i >= filled ? "#3a2b1a" : i < green ? "#9cc870" : i < 6 ? "#e0a040" : "#e0644c" }} />)}</span>
);

/** Les dégâts pendant la tempête. */
export function StormCard() {
  const { ui, profile, lostPart, empty } = useAnalysis();
  if (empty || !ui.storm) return null;
  return (
    <div className="panneau fiche">
      <h2 className="jeu t21">Dégâts</h2>
      <p className="jeu num t34 rouge" style={{ margin: "6px 0 12px" }}>−{lostPart} %</p>
      <Notches filled={Math.round(lostPart / 5)} green={0} />
      <p className="petit" style={{ marginTop: 10 }}>{profile.emergencyFund > 0 ? `Tes ${eur(profile.emergencyFund)} de côté, eux, ne bougent pas.` : "De l'argent de côté encaisserait le choc. Si tu en as, note-le sur l'île Réglages."}</p>
    </div>
  );
}

/** Le risque, en tête de la grande analyse. Touché, il s'ouvre et dit d'où il vient. */
function RiskSummary({ pillars }: { pillars: PerPillar }) {
  const [open, setOpen] = useState(false);
  const real = weights(pillars);
  const { score, volatility, concentration } = risk(real);
  const share = real.map((w) => Math.round(w * 100));
  const main = heaviest(real);
  const [stocks, crypto, home] = pillars;
  const parts = [
    { name: "Des prix qui bougent", text: crypto > 0 ? "La crypto secoue plus que le reste." : stocks > 0 ? "Les actions montent et descendent." : "Ici, les prix bougent peu.", points: Math.round(volatility) },
    { name: "Trop au même endroit", text: share.some((p) => p >= 100) ? "Tout est dans un seul pilier." : share.some((p) => p > 50) ? "Un pilier pèse plus de la moitié." : "Ton argent est réparti.", points: Math.round(concentration) },
  ];
  parts.push({ name: "De l'argent bloqué", text: home > 0 ? "L'immobilier met du temps à se vendre." : "Presque tout se revend en quelques jours.", points: Math.max(0, score - parts[0]!.points - parts[1]!.points) });
  return (
    <section className="panneau risque">
      <button type="button" className="deplier" aria-expanded={open} aria-controls="detail-risque" onClick={() => setOpen(!open)}>
        <span className="entete"><span className="jeu t21">Risque</span><span className="jeu num t28 serre" style={{ color: score < 35 ? "#b7dc8f" : score < 60 ? "#f3bd62" : "#ff9a80" }}>{score} sur 100</span></span>
        <Notches filled={Math.round(score / 10)} green={4} />
        <span className="petit">{concentration > 12 || share[main]! > 50 ? `Niveau ${level(score)}. ${share[main]} % de l'île tient sur ${onPillar[main]}.` : `Niveau ${level(score)}, et ton argent est bien réparti.`}</span>
        <span className="suite">{open ? "Masquer le détail" : "Voir d'où il vient"}<Chevron /></span>
      </button>
      <div id="detail-risque" hidden={!open}>
        <div aria-hidden="true" className="lots">{parts.map((r, i) => <span key={r.name} className="lot" style={{ flexBasis: `${(r.points / Math.max(1, score)) * 100}%`, background: COLORS[i] }} />)}</div>
        {parts.map((r, i) => <div key={r.name} className="rang"><span aria-hidden="true" style={{ flex: "none", width: 14, height: 36, borderRadius: 5, background: COLORS[i] }} /><span style={{ flex: "1 1 auto" }}><span className="gras" style={{ display: "block", lineHeight: 1.3 }}>{r.name}</span><span className="doux" style={{ display: "block", fontSize: 14, lineHeight: 1.35 }}>{r.text}</span></span><span className="jeu num t21 jaune serre">{r.points}</span></div>)}
      </div>
    </section>
  );
}
const Chevron = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>;

/** Un quartier touché : son poids, sa cible, et ce qu'il contient. */
export function PillarCard() {
  const { ui, sim, profile, plan, context, share } = useAnalysis();
  const gap = share[ui.pillar]! - profile.targets[ui.pillar]!;
  const lines = context.holdings.filter((h) => PILLARS.indexOf(h.asset.pillar) === ui.pillar);
  const inPillar = context.pillars[ui.pillar]!;
  const added = ui.trials[ui.pillar] ? plan.missing[ui.pillar]! : 0;
  const factor = inPillar + added > 0 ? sim.after[ui.pillar]! / (inPillar + added) : 0;
  const extra = added * factor;
  return (
      <div className="panneau fiche">
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}><PillarIcon pillar={ui.pillar} /><h2 className="jeu t21">{pillarName(ui.pillar)}</h2></div>
        <p className="jeu num t34 jaune" style={{ marginTop: 8 }}>{eur(sim.after[ui.pillar]!)}</p>
        <div style={{ margin: "16px 0 12px" }}><Gauge part={sim.share[ui.pillar]!} color={PILIERS[ui.pillar]!.css} {...(plan.chosen ? { mark: profile.targets[ui.pillar]! / 100 } : {})} /></div>
        <p className="petit">{plan.chosen ? `${share[ui.pillar]} % de l'île, pour une cible à ${profile.targets[ui.pillar]} %. ${Math.abs(gap) < 1 ? "Pile dessus." : gap > 0 ? `${points(Math.round(gap))} de trop.` : `Il manque ${points(Math.round(-gap))}.`}` : `${share[ui.pillar]} % de l'île.`}</p>
        <div className="fil-de-lignes" style={{ marginTop: 14 }}>
          {lines.slice(0, 5).map((h) => <div key={h.asset.id}><span className="coupe">{nick(h.asset.name)}</span><span className="num gras serre">{eur(h.value * factor)}</span></div>)}
          {lines.length > 5 && <div><span className="doux">Et {lines.length - 5} de plus</span></div>}
          {extra > 0 && <div><span>Nouveaux versements</span><span className="num gras serre">{eur(extra)}</span></div>}
          {!lines.length && !extra && <p className="petit">Rien ici pour l'instant.</p>}
        </div>
        {!plan.chosen && <div style={{ marginTop: 16 }}><p className="petit" style={{ marginBottom: 10 }}>Dis-moi la part que tu vises pour chaque pilier, et je te dirai où tu en es.</p><ChooseTargets /></div>}
      </div>
  );
}

/** Les quêtes du mois : on les essaie sur l'île avant de verser. */
export function Quests() {
  const { ui, profile, plan, context } = useAnalysis();
  return (
    <>
      {plan.quests.length > 0 && (
        <div className="panneau journal defile" style={{ padding: "16px 16px 18px" }}>
          <h2 className="jeu t21" style={{ margin: "0 4px 4px" }}>Quêtes du mois</h2>
          <p className="petit" style={{ margin: "0 4px 12px", fontSize: 14 }}>Touche une quête pour l'essayer sur l'île. Elle se coche quand tu as versé pour de vrai.</p>
          <div className="colonne" style={{ gap: 9 }}>
            {plan.quests.map((i) => (
              <button key={i} type="button" className={`quete${plan.done[i] ? " faite" : ""}${ui.trials[i] ? " essayee" : ""}`} onClick={() => game.tryQuest(i)} aria-pressed={ui.trials[i]}>
                <PillarIcon pillar={i} size={42} />
                <span style={{ flex: "1 1 auto" }}>
                  <span className="jeu" style={{ display: "block", fontSize: 17, lineHeight: 1.2 }}>{(context.pillars[i]! > 0 ? QUEST_TITLES : FOUND_TITLES)[i]}</span>
                  <span className="num" style={{ display: "block", fontSize: 14, lineHeight: 1.35, color: "#e6d3ab" }}>{plan.done[i] ? "Fini pour ce mois-ci, 60 points gagnés" : plan.missing[i]! >= 1 ? `${eur(plan.monthly[i]!)} ce mois-ci, il manque ${eur(plan.missing[i]!)} en tout` : `${eur(plan.monthly[i]!)} ce mois-ci`}</span>
                </span>
                <span className="coche" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg></span>
              </button>
            ))}
          </div>
        </div>
      )}
      {!plan.chosen && (
        <div className="panneau fiche">
          <h2 className="jeu t21">Quêtes du mois</h2>
          <p className="petit" style={{ margin: "10px 0 14px" }}>Choisis d'abord la part que tu vises pour chaque pilier. Je te dirai quoi renforcer, et de combien.</p>
          <ChooseTargets />
        </div>
      )}
      {plan.chosen && !plan.quests.length && profile.monthlySaving <= 0 && (
        <div className="panneau fiche">
          <h2 className="jeu t21">Quêtes du mois</h2>
          <p className="petit" style={{ margin: "10px 0 14px" }}>Dis-moi combien tu mets de côté chaque mois, et je te dirai où le placer.</p>
          <button type="button" className="or lien" onClick={() => game.open({ type: "profile" })}>Régler mon épargne</button>
        </div>
      )}
    </>
  );
}

/** Ce que Pio dit en premier sur l'île Analyse, quand elle est vide. */
export const nothingYet = "Quatre quartiers, et pas une maison. Ajoute un placement : je te dirai s'il pèse trop, et ce qu'il manque autour.";

/** La machine à voyager dans le temps. */
export function TimeTravel() {
  const { time } = useGame();
  return (
    <div className="bas machine" ref={room}>
      <div className="panneau" style={{ padding: "16px 18px 20px" }}>
        <h2 className="jeu t21" style={{ marginBottom: 12 }}>On part dans combien de temps ?</h2>
        <div role="group" aria-label="Voyager dans le temps" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {YEARS.map((y, i) => <button key={y} type="button" className={`jeu ${time === i ? "or" : "sombre"}`} aria-pressed={time === i} onClick={() => game.travel(i)} style={{ minHeight: 48, padding: "8px 17px", fontSize: 18 }}>{y ? plural(y, "an") : "Aujourd'hui"}</button>)}
        </div>
        <button type="button" className="croix" aria-label="Fermer" onClick={() => game.closeSpot()}>×</button>
      </div>
    </div>
  );
}

/** Pendant un essai, on le dit, et on peut revenir aux vrais chiffres d'un geste. */
export function BackToReal() {
  const { sim, ui } = useAnalysis();
  if (!sim.trying) return null;
  return (
    <p className="essai">
      <span className="gras">{ui.storm ? "Tempête simulée" : sim.years ? "Futur simulé" : "Quêtes à l'essai"}</span>
      <button type="button" className="jeu or" onClick={() => game.backToReal()}>Revenir à mes vrais chiffres</button>
    </p>
  );
}

/** La grande pancarte : le risque, les piliers, le plan du mois et la route. Toujours avec les vrais chiffres. */
export function AnalysisDetails() {
  const { app, profile, plan, context, empty } = useAnalysis();
  if (empty) return <p>{nothingYet}</p>;
  const real = weights(context.pillars);
  const share = real.map((w) => Math.round(w * 100));
  const today = app.view.ledger.today;
  const saving = profile.monthlySaving;
  const plans = [0, 1, 2, 3].filter((i) => plan.monthly[i]! > 0).sort((a, b) => plan.monthly[b]! - plan.monthly[a]!);
  const planned = plans.reduce((s, i) => s + plan.monthly[i]!, 0);
  const way = climb(context.wealth, profile.goal);
  const toGoal = saving > 0 ? monthsTo(profile.goal, context.wealth, profile) : null;
  const goalWhen = whenReached(toGoal, profile.birthYear, today).toLowerCase();
  return (
    <>
      <RiskSummary pillars={context.pillars} />
      <section>
        <h3 className="jeu t28" style={{ marginBottom: 14 }}>Tes quatre piliers</h3>
        <div className="quatre">
          {PILIERS.map((p, i) => {
            const target = profile.targets[i]!;
            const full = !plan.chosen ? real[i]! : target > 0 ? (real[i]! * 100) / target : real[i]! > 0 ? 2 : 1;
            const gap = Math.round(share[i]! - target);
            return (
              <article key={p.nom} className="panneau pilier">
                <span className="anneau">
                  <svg viewBox="0 0 116 116" aria-hidden="true">
                    <circle cx="58" cy="58" r="45" fill="none" stroke="#3a2b1a" strokeWidth="14" />
                    <circle cx="58" cy="58" r="45" fill="none" stroke={`#${p.teinte.toString(16)}`} strokeWidth="14" strokeLinecap={full > 0.02 && full < 0.97 ? "round" : "butt"} strokeDasharray={`${(Math.min(1, full) * 282.7).toFixed(1)} 400`} />
                    <circle cx="58" cy="58" r="55" fill="none" stroke="#fff3cf" strokeWidth="4" strokeDasharray={`${(Math.max(0, Math.min(1, full - 1)) * 345.6).toFixed(1)} 400`} />
                  </svg>
                  <PillarIcon pillar={i} size={30} />
                </span>
                <div>
                  <h4 className="gras">{p.nom}</h4>
                  <p className="jeu num jaune serre">{eur(context.pillars[i]!)}</p>
                  <p className="num doux">{plan.chosen ? `${share[i]} %, cible ${target} %` : context.pillars[i]! > 0 ? `${share[i]} % de l'île` : "Rien encore"}</p>
                  {plan.chosen && <p className="num doux">{Math.abs(gap) < 1 ? "Cible atteinte" : gap > 0 ? `${points(gap)} de trop` : `Manque ${points(-gap)}`}</p>}
                </div>
              </article>
            );
          })}
        </div>
      </section>
      <section className="panneau bloc">
        <h3 className="jeu t28" style={{ marginBottom: 8 }}>{saving > 0 ? `Tes ${eur(saving)} ce mois-ci` : "Ton épargne du mois"}</h3>
        <p className="doux" style={{ marginBottom: 20 }}>{!plan.chosen ? "Choisis ta répartition, et je te dirai où placer ton épargne." : saving <= 0 ? "Indique ce que tu mets de côté chaque mois, et je répartis." : plan.total > 0 ? `Sans rien vendre, l'île sera droite dans ${duration(plan.total / saving)}.` : "Tout est droit : on suit simplement tes cibles."}</p>
        {!plan.chosen ? <ChooseTargets /> : saving > 0 ? (
          <>
            <div aria-hidden="true" className="lots">{plans.map((i) => <span key={i} className="lot" style={{ flexBasis: `${(plan.monthly[i]! / planned) * 100}%`, background: PILIERS[i]!.css }} />)}</div>
            <div>{plans.map((i) => <div key={i} className="rang"><PillarIcon pillar={i} size={36} /><span className="gras" style={{ flex: "1 1 auto", fontSize: 17 }}>{pillarName(i)}</span><span className="jeu num t26 jaune serre">{eur(plan.monthly[i]!)}</span></div>)}</div>
          </>
        ) : <button type="button" className="or lien" style={{ width: "auto" }} onClick={choose}>Régler mon épargne</button>}
      </section>
      <section>
        <h3 className="jeu t28" style={{ marginBottom: 18 }}>{context.wealth >= profile.goal ? `${goalTitle(profile.goal)}, c'est fait` : saving <= 0 ? "La route vers ton objectif" : toGoal === null ? `${goalTitle(profile.goal)}, plus tard` : `${goalTitle(profile.goal)} ${goalWhen}`}</h3>
        <ol className="chemin">
          {way.steps.map((step, n) => {
            const from = n ? way.steps[n - 1]! : 0;
            const done = context.wealth >= step;
            const part = Math.max(0, Math.min(1, (context.wealth - from) / (step - from)));
            return (
              <li key={step} className={`etape${done ? " passee" : step === way.next ? " encours" : ""}`} style={{ "--k": part.toFixed(3) } as CSSProperties}>
                <span className="fait" />
                <span className="borne" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={done ? "M5 13l4 4L19 7" : step === profile.goal ? "M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z" : "M6 21V4M6 5h11l-3 4 3 4H6"} /></svg></span>
                <span className="jeu num serre">{goalName(step)}</span>
                <span className="num doux">{step === way.next ? `${Math.round(part * 100)} % · ` : ""}{arrival(step, context.wealth, profile, today)}</span>
              </li>
            );
          })}
        </ol>
        {saving <= 0 && <p style={{ marginTop: 18 }}><button type="button" className="sombre lien" style={{ width: "auto" }} onClick={choose}>Noter mon épargne du mois, pour avoir des dates</button></p>}
      </section>
      <details className="aide">
        <summary>Comment lire ces chiffres<Chevron /></summary>
        <p>{plan.chosen ? "Les piliers : un anneau plein, c'est une cible atteinte. Le trait clair autour, c'est ce qui dépasse." : "Les piliers : l'anneau montre la part de chacun. Avec une répartition choisie, il se remplit jusqu'à ta cible."}</p>
        <p>Le risque : plus tes prix bougent, plus ton argent est au même endroit ou difficile à revendre, plus il monte.</p>
        <p>Les dates : elles supposent {saving > 0 ? `${eur(saving)} par mois, ` : ""}5 % d'épargne en plus chaque année et 8 % de rendement par an, sans garantie.</p>
        <p>{profile.emergencyFund > 0 ? `Tes ${eur(profile.emergencyFund)} de côté comptent sur la route, sans rendement, mais pas dans les piliers ni le risque. ` : ""}Ce ne sont pas des conseils d'investissement.</p>
      </details>
    </>
  );
}
