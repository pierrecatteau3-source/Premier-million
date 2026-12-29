import { useApp } from "@/data/app";
import { climb, monthsUntil } from "@/domain/analysis";
import { addMonths, monthName, monthOf } from "@/domain/dates";
import { eur, num, signed } from "@/domain/format";
import { OBJETS, SUCCES } from "@/engine";
import { game, useGame } from "../game";
import { Gauge } from "../parts/Gauge";
import smile from "@/assets/pio-sourire.webp";
import { duration, goalName, goalTitle, planSentence, whenReached } from "../words";

/** Le titre de l'île Accueil. */
export function homeHead(app: ReturnType<typeof useApp>): { big: string; verdict: string; legend: string } {
  const { value, months } = app.view.context;
  const way = climb(value, app.facts.profile.goal);
  const last = months.at(-1);
  const market = last ? last.gain : 0;
  return {
    big: eur(value),
    verdict: !app.facts.movements.length ? "Ton île attend sa première pierre." : way.next === null ? "Le sommet est atteint. Quelle vue !" : `Encore ${eur(way.next - value)} avant le drapeau ${way.next === app.facts.profile.goal ? "du sommet" : `des ${goalName(way.next)}`}.`,
    legend: last ? `${signed(last.net + market)} en ${monthName(last.month)} : ${eur(Math.abs(last.net))} ${last.net < 0 ? "retirés" : "versés"}, ${eur(Math.abs(market))} de ${market < 0 ? "baisse" : "hausse"}.` : "Tout ce que tu notes ici reste sur ton appareil.",
  };
}

/** Accueil : les étapes, l'objet à gagner, la série de versements. */
export function HomeIsland() {
  const { facts, view } = useApp();
  const { flag } = useGame();
  const { value, streak, months } = view.context;
  const { profile, progress } = facts;
  const today = view.ledger.today;
  const way = climb(value, profile.goal);
  const next = way.next ?? profile.goal;
  const reach = (target: number): string => {
    const m = monthsUntil(target, value, profile.monthlySaving);
    return m === null ? "À ce rythme, tu n'y arrives pas encore : règle ton épargne du mois." : `À ton rythme, tu y es ${whenReached(m, profile.birthYear, today).toLowerCase()}.`;
  };
  const summit = { title: "Le sommet", name: goalName(profile.goal), part: value / profile.goal, text: value >= profile.goal ? "Atteint. Tu peux viser plus haut sur l'île Réglages." : `Tu as fait ${num((value / profile.goal) * 100, 1)} % du chemin. ${reach(profile.goal)}` };
  const step =
    flag === 2 && way.previous && way.previous !== profile.goal
      ? { title: "Drapeau planté", name: goalName(way.previous), part: 1, text: "Atteint. Ton succès reste gagné, même si le marché baisse." }
      : flag === 1 || next === profile.goal
        ? summit
        : { title: "Prochain drapeau", name: goalName(next), part: value / next, text: `Encore ${eur(next - value)}. ${reach(next)}` };

  const prize = SUCCES.find((q) => q.cap && !(q.id in progress.unlocked));
  const year = today.slice(0, 4);
  const paid = new Set(months.filter((m) => m.net > 0).map((m) => m.month));
  const first = [...paid].sort()[0] ?? monthOf(today);
  const cells = Array.from({ length: 12 }, (_, i) => {
    const month = addMonths(`${year}-01`, i);
    const now = monthOf(today);
    const state = paid.has(month) ? "verse" : month > now || month < first ? "avenir" : month === now ? "" : "rate";
    return { month, state: month === now && state === "" ? "cours" : state };
  });
  /* Le mois couvert par le joker : le premier manqué de l'année, tant que la série a tenu */
  if (streak.jokerUsed && streak.current > 0) {
    const missed = cells.find((c) => c.state === "rate");
    if (missed) missed.state = "joker";
  }

  return (
    <div className="cote">
      <div className="panneau fiche">
        <div className="entete"><h2 className="jeu t21">{step.title}</h2><span className="jeu num t26 jaune serre">{step.name}</span></div>
        <div style={{ margin: "16px 0 12px" }}><Gauge part={step.part} /></div>
        <p className="petit">{step.text}</p>
      </div>
      {prize && (
        <div className="panneau fiche">
          <h2 className="jeu t21">À gagner</h2>
          <p className="gras" style={{ margin: "8px 0 0", fontSize: 18, lineHeight: 1.35 }}>{OBJETS[prize.n]!.nom}</p>
          <p className="petit" style={{ marginTop: 3 }}>L'objet du succès « {prize.nom} » : {prize.dit.toLowerCase()}.</p>
          <button type="button" className="sombre lien" style={{ marginTop: 14 }} onClick={(e) => game.toTheatre(prize.n, e)}>Voir au théâtre</button>
        </div>
      )}
      <div className="panneau fiche">
        <div className="entete"><h2 className="jeu t21">Ta série</h2><span className="jeu num t26 vert serre">{streak.current} mois</span></div>
        <div className="mois" aria-hidden="true">{cells.map((c) => <span key={c.month} className={c.state}>{monthName(c.month)[0]!.toUpperCase()}</span>)}</div>
        <p className="petit">
          {!facts.movements.length ? "Un mois compte dès que tu y verses quelque chose." : streak.thisMonthDone ? `${monthName(today)[0]!.toUpperCase()}${monthName(today).slice(1)} est rempli.` : `Rien de versé en ${monthName(today)} pour l'instant.`}{" "}
          {streak.jokerUsed ? "Ton joker de l'année a déjà servi." : "Ton joker de l'année couvre un mois manqué."}
        </p>
      </div>
    </div>
  );
}

/** Pio, en bas de l'écran d'accueil. */
export function HomeGreeting() {
  const { facts, view } = useApp();
  const { value, streak } = view.context;
  const today = view.ledger.today;
  const way = climb(value, facts.profile.goal);
  const months = way.next === null ? null : monthsUntil(way.next, value, facts.profile.monthlySaving);
  const text = !facts.assets.length
    ? "Salut chef ! L'île est toute neuve. Ajoute un premier placement, et je me mets au travail."
    : !facts.movements.length
      ? "Salut chef ! Il me manque ton premier achat pour commencer à bâtir."
      : streak.thisMonthDone
        ? `Salut chef ! ${monthName(today)[0]!.toUpperCase()}${monthName(today).slice(1)} est rempli. ${way.next === null ? goalTitle(facts.profile.goal) + " : c'est fait. On trinque ?" : months === null ? "Continue comme ça." : `Au rythme actuel, le prochain drapeau est à ${duration(months)}. J'ai déjà monté la tente.`}`
        : facts.profile.monthlySaving > 0
          ? `Salut chef ! Rien de versé en ${monthName(today)}. Mon idée : ${planSentence(view.plan)}.`
          : `Salut chef ! Rien de versé en ${monthName(today)}. Dis-moi combien tu mets de côté chaque mois, et je te fais un plan.`;
  return (
    <div className="bas">
      <div className="panneau parle">
        <span className="pose portrait" aria-hidden="true"><img src={smile} alt="" /></span>
        <div className="colonne">
          <p style={{ fontSize: 17, lineHeight: 1.45, textWrap: "pretty" }}>{text}</p>
          <div className="boutons">
            <button type="button" className="or lien" onClick={() => game.open({ type: "asset" })}>{facts.assets.length ? "Ajouter un placement" : "Ajouter mon premier placement"}</button>
            {facts.assets.length > 0 && <button type="button" className="sombre lien" onClick={(e) => game.goTo(1, e)}>Noter un versement</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
