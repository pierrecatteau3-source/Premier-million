import { useApp } from "@/data/app";
import { climb, monthsUntil, risk, weights } from "@/domain/analysis";
import { eur, plural } from "@/domain/format";
import { PILLARS, type PerPillar } from "@/domain/types";
import { PILIERS } from "@/engine";
import { game, useGame, YEARS } from "../game";
import { Gauge } from "../parts/Gauge";
import { PillarIcon } from "../parts/PillarIcon";
import { room } from "../room";
import { arrival, duration, FOUND_TITLES, goalName, goalTitle, heaviest, onPillar, pillarName, QUEST_TITLES, whenReached } from "../words";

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

/** Le niveau de risque, ou les dégâts pendant la tempête. */
export function RiskCard() {
  const { ui, sim, profile, score, lostPart, share, empty } = useAnalysis();
  if (empty) return null;
  const filled = ui.storm ? Math.round(lostPart / 5) : Math.round(score.score / 10);
  const main = heaviest(sim.share);
  const text = ui.storm
    ? profile.emergencyFund > 0 ? `Tes ${eur(profile.emergencyFund)} de côté, eux, ne bougent pas.` : "De l'argent de côté encaisserait le choc. Si tu en as, note-le sur l'île Réglages."
    : score.concentration > 12 ? `Niveau ${level(score.score)}. Le danger vient surtout de la concentration : ${share[main]} % de l'île tient sur ${onPillar[main]}.` : `Niveau ${level(score.score)}, et ton argent est bien réparti.`;
  return (
      <div className="panneau fiche">
        <h2 className="jeu t21">{ui.storm ? "Dégâts" : "Risque"}</h2>
        <p className={`jeu num t34 ${ui.storm ? "rouge" : "vert"}`} style={{ marginTop: 6 }}>{ui.storm ? `−${lostPart} %` : `${score.score} sur 100`}</p>
        <div aria-hidden="true" style={{ display: "flex", gap: 4, margin: "12px 0 10px" }}>
          {Array.from({ length: 10 }, (_, i) => <span key={i} className="cran" style={{ background: i >= filled ? "#3a2b1a" : ui.storm ? (i < 4 ? "#e0a040" : "#e0644c") : i < 4 ? "#9cc870" : i < 6 ? "#e0a040" : "#e0644c" }} />)}
        </div>
        <p className="petit">{text}</p>
      </div>
  );
}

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
          {lines.slice(0, 5).map((h) => <div key={h.asset.id}><span>{h.asset.name}</span><span className="num gras serre">{eur(h.value * factor)}</span></div>)}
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

/** La grande pancarte : les piliers, le plan du mois, le risque et la route. Toujours avec les vrais chiffres. */
export function AnalysisDetails() {
  const { app, profile, plan, context, empty } = useAnalysis();
  if (empty) return <p>{nothingYet}</p>;
  const real = weights(context.pillars);
  const score = risk(real);
  const share = real.map((w) => Math.round(w * 100));
  const today = app.view.ledger.today;
  const saving = profile.monthlySaving;
  const [stocks, crypto, home] = context.pillars;
  const parts = [
    { name: "Des prix qui bougent", text: crypto > 0 ? "La crypto secoue plus que le reste." : stocks > 0 ? "Les actions montent et descendent." : "Ici, les prix bougent peu.", points: Math.round(score.volatility) },
    { name: "Trop au même endroit", text: share.some((p) => p >= 100) ? "Tout est dans un seul pilier." : share.some((p) => p > 50) ? "Un pilier pèse plus de la moitié." : "Ton argent est réparti.", points: Math.round(score.concentration) },
  ];
  parts.push({ name: "De l'argent bloqué", text: home > 0 ? "L'immobilier met du temps à se vendre." : "Presque tout se revend en quelques jours.", points: Math.max(0, score.score - parts[0]!.points - parts[1]!.points) });
  const plans = [0, 1, 2, 3].filter((i) => plan.monthly[i]! > 0).sort((a, b) => plan.monthly[b]! - plan.monthly[a]!);
  const planned = plans.reduce((s, i) => s + plan.monthly[i]!, 0);
  const way = climb(context.value, profile.goal);
  const toGoal = saving > 0 ? monthsUntil(profile.goal, context.value, saving) : null;
  const goalWhen = whenReached(toGoal, profile.birthYear, today).toLowerCase();
  return (
    <>
      <section>
        <h3 className="jeu t28" style={{ marginBottom: 8 }}>Tes quatre piliers</h3>
        <p className="doux" style={{ marginBottom: plan.chosen ? 28 : 14 }}>{plan.chosen ? "Anneau plein, cible atteinte. Le trait clair autour, c'est ce qui dépasse." : "L'anneau montre la part de chaque pilier. Choisis ta répartition, et je te dirai ce qui manque."}</p>
        {!plan.chosen && <p style={{ marginBottom: 28 }}><ChooseTargets /></p>}
        <div className="quatre">
          {PILIERS.map((p, i) => {
            const target = profile.targets[i]!;
            const full = !plan.chosen ? real[i]! : target > 0 ? (real[i]! * 100) / target : real[i]! > 0 ? 2 : 1;
            const gap = Math.round(share[i]! - target);
            return (
              <article key={p.nom} className="panneau carte" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                <div style={{ position: "relative", width: 116, height: 116, display: "grid", placeItems: "center" }}>
                  <svg viewBox="0 0 116 116" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                    <circle cx="58" cy="58" r="47" fill="none" stroke="#3a2b1a" strokeWidth="11" />
                    <circle cx="58" cy="58" r="47" fill="none" stroke={`#${p.teinte.toString(16)}`} strokeWidth="11" strokeLinecap={full > 0.02 && full < 0.97 ? "round" : "butt"} strokeDasharray={`${(Math.min(1, full) * 295.3).toFixed(1)} 400`} />
                    <circle cx="58" cy="58" r="55.5" fill="none" stroke="#fff3cf" strokeWidth="3" strokeDasharray={`${(Math.max(0, Math.min(1, full - 1)) * 348.7).toFixed(1)} 400`} />
                  </svg>
                  <PillarIcon pillar={i} size={62} />
                </div>
                <h4 className="jeu t21" style={{ margin: "16px 0 0", fontWeight: 400 }}>{p.nom}</h4>
                <div className="jeu num jaune serre" style={{ margin: "4px 0 14px", fontSize: 30, lineHeight: 1.15 }}>{eur(context.pillars[i]!)}</div>
                {plan.chosen ? (
                  <>
                    <p className="gras" style={{ lineHeight: 1.35 }}>{Math.abs(gap) < 1 ? "Cible atteinte" : gap > 0 ? `${points(gap)} de trop` : `Il manque ${points(-gap)}`}</p>
                    <p className="num doux" style={{ marginTop: 3, fontSize: 15 }}>{share[i]} % de l'île, cible {target} %</p>
                  </>
                ) : <p className="num gras" style={{ lineHeight: 1.35 }}>{context.pillars[i]! > 0 ? `${share[i]} % de l'île` : "Rien pour l'instant"}</p>}
              </article>
            );
          })}
        </div>
      </section>
      <section className="deux">
        <div className="panneau bloc">
          <h3 className="jeu t28" style={{ marginBottom: 8 }}>{saving > 0 ? `Tes ${eur(saving)} ce mois-ci` : "Ton épargne du mois"}</h3>
          <p className="doux" style={{ marginBottom: 24, minHeight: 48 }}>{!plan.chosen ? "Choisis ta répartition, et je te dirai où placer ton épargne." : saving <= 0 ? "Indique ce que tu mets de côté chaque mois, et je répartis." : plan.total > 0 ? `Sans rien vendre, l'île sera droite dans ${duration(plan.total / saving)}.` : "Tout est droit : on suit simplement tes cibles."}</p>
          {!plan.chosen ? <ChooseTargets /> : saving > 0 ? (
            <>
              <div aria-hidden="true" style={{ display: "flex", gap: 4, marginBottom: 14 }}>{plans.map((i) => <span key={i} className="lot" style={{ flexBasis: `${(plan.monthly[i]! / planned) * 100}%`, background: PILIERS[i]!.css }} />)}</div>
              <div>{plans.map((i) => <div key={i} className="rang"><PillarIcon pillar={i} size={40} /><span className="gras" style={{ flex: "1 1 auto", fontSize: 18 }}>{pillarName(i)}</span><span className="jeu num t26 jaune serre">{eur(plan.monthly[i]!)}</span></div>)}</div>
            </>
          ) : <button type="button" className="or lien" style={{ width: "auto" }} onClick={() => game.open({ type: "profile" })}>Régler mon épargne</button>}
        </div>
        <div className="panneau bloc">
          <h3 className="jeu t28" style={{ marginBottom: 8 }}>D'où vient le risque</h3>
          <p className="doux" style={{ marginBottom: 24, minHeight: 48 }}>{score.score} points sur 100, un niveau {level(score.score)}.</p>
          <div aria-hidden="true" style={{ display: "flex", gap: 4, marginBottom: 14 }}>{parts.map((r, i) => <span key={r.name} className="lot" style={{ flexBasis: `${(r.points / Math.max(1, score.score)) * 100}%`, background: COLORS[i] }} />)}</div>
          <div>{parts.map((r, i) => <div key={r.name} className="rang"><span aria-hidden="true" style={{ flex: "none", width: 18, height: 40, borderRadius: 6, background: COLORS[i], boxShadow: "inset 0 3px 0 rgba(255,255,255,.3)" }} /><span style={{ flex: "1 1 auto" }}><span className="gras" style={{ display: "block", fontSize: 18, lineHeight: 1.3 }}>{r.name}</span><span className="doux" style={{ display: "block", fontSize: 15, lineHeight: 1.35 }}>{r.text}</span></span><span className="jeu num t26 jaune serre">{r.points}</span></div>)}</div>
        </div>
      </section>
      <section>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: "6px 24px", marginBottom: 26 }}>
          <h3 className="jeu t28">{context.value >= profile.goal ? `${goalTitle(profile.goal)}, c'est fait` : saving <= 0 ? "La route vers ton objectif" : toGoal === null ? `${goalTitle(profile.goal)}, plus tard` : `${goalTitle(profile.goal)} ${goalWhen}`}</h3>
          {saving > 0 ? <p className="doux">Avec {eur(saving)} par mois, +5 % d'épargne chaque année et 8 % de rendement.</p> : <button type="button" className="sombre lien" style={{ width: "auto" }} onClick={choose}>Noter mon épargne du mois, pour avoir des dates</button>}
        </div>
        <div style={{ display: "flex", overflowX: "auto", scrollSnapType: "x proximity", paddingBottom: 10 }}>
          {way.steps.map((step, n) => {
            const from = n ? way.steps[n - 1]! : 0;
            const done = context.value >= step;
            return (
              <div key={step} className={`etape${done ? " passee" : ""}`}>
                <span className="fait" style={{ width: `${Math.round(Math.max(0, Math.min(1, (context.value - from) / (step - from))) * 100)}%` }} />
                <span className="borne" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={done ? "M5 13l4 4L19 7" : step === profile.goal ? "M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z" : "M6 21V4M6 5h11l-3 4 3 4H6"} /></svg></span>
                <div style={{ textAlign: "right", padding: "12px 0 0 12px" }}><div className="jeu num serre" style={{ fontSize: 21 }}>{goalName(step)}</div><div className="num doux" style={{ fontSize: 15 }}>{arrival(step, context.value, profile, today)}</div></div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
