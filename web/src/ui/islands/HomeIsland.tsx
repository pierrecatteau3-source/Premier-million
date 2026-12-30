import { useApp } from "@/data/app";
import { climb, monthsTo } from "@/domain/analysis";
import { addMonths, monthName, monthOf } from "@/domain/dates";
import { eur, num, signed } from "@/domain/format";
import { isOpen } from "@/domain/unlocks";
import { OBJETS, SUCCES } from "@/engine";
import { game, THEATRE, useGame, WEALTH } from "../game";
import { Gauge } from "../parts/Gauge";
import { duration, goalName, goalTitle, planSentence, whenReached } from "../words";

/** Le titre de l'île Accueil. */
export function homeHead(app: ReturnType<typeof useApp>): { big: string; verdict: string; legend: string } {
  const { wealth, months } = app.view.context;
  const fund = app.facts.profile.emergencyFund;
  const way = climb(wealth, app.facts.profile.goal);
  const last = months.at(-1);
  const market = last ? last.gain : 0;
  return {
    big: eur(wealth),
    verdict: !app.facts.movements.length ? "Ton île attend sa première pierre." : way.next === null ? "Le sommet est atteint. Quelle vue !" : `Encore ${eur(way.next - wealth)} avant le drapeau ${way.next === app.facts.profile.goal ? "du sommet" : `des ${goalName(way.next)}`}.`,
    legend: (fund > 0 ? `Dont ${eur(fund)} de côté. ` : "") + (last ? `${signed(last.net + market)} en ${monthName(last.month)} : ${eur(Math.abs(last.net))} ${last.net < 0 ? "retirés" : "versés"}, ${eur(Math.abs(market))} de ${market < 0 ? "baisse" : "hausse"}.` : "Tout ce que tu notes ici reste sur ton appareil."),
  };
}

/** Un drapeau touché : l'étape, et quand tu y arrives. */
export function FlagCard() {
  const { facts, view } = useApp();
  const { flag } = useGame();
  const { wealth } = view.context;
  const { profile } = facts;
  const way = climb(wealth, profile.goal);
  const next = way.next ?? profile.goal;
  const reach = (target: number): string => {
    if (profile.monthlySaving <= 0) return "Note ton épargne du mois sur l'île Réglages, et je te dirai quand.";
    const m = monthsTo(target, wealth, profile);
    return m === null ? "À ce rythme, tu n'y arrives pas encore." : `À ton rythme, tu y es ${whenReached(m, profile.birthYear, view.ledger.today).toLowerCase()}.`;
  };
  const summit = { title: "Le sommet", name: goalName(profile.goal), part: wealth / profile.goal, text: wealth >= profile.goal ? "Atteint. Tu peux viser plus haut, au télescope de l'île Réglages." : `Tu as fait ${num((wealth / profile.goal) * 100, 1)} % du chemin. ${reach(profile.goal)}` };
  const step =
    flag === 2 && way.previous && way.previous !== profile.goal
      ? { title: "Drapeau planté", name: goalName(way.previous), part: 1, text: "Atteint. Ton succès reste gagné, même si le marché baisse." }
      : flag === 1 || next === profile.goal
        ? summit
        : { title: "Prochain drapeau", name: goalName(next), part: wealth / next, text: `Encore ${eur(next - wealth)}. ${reach(next)}` };
  return (
    <div className="panneau fiche">
      <h2 className="jeu t21">{step.title}</h2>
      <p className="jeu num t34 jaune" style={{ marginTop: 6 }}>{step.name}</p>
      <div style={{ margin: "14px 0 12px" }}><Gauge part={step.part} /></div>
      <p className="petit">{step.text}</p>
    </div>
  );
}

/** La maison : la série de versements, et le prochain objet à gagner. */
export function HouseCard() {
  const { facts, view } = useApp();
  const { streak, months } = view.context;
  const { progress } = facts;
  const today = view.ledger.today;
  const prize = SUCCES.find((q) => q.cap && !(q.id in progress.unlocked));
  const paid = new Set(months.filter((m) => m.net > 0).map((m) => m.month));
  const first = [...paid].sort()[0] ?? monthOf(today);
  const cells = Array.from({ length: 12 }, (_, i) => {
    const month = addMonths(`${today.slice(0, 4)}-01`, i);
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
    <>
      <div className="panneau fiche">
        <h2 className="jeu t21">Ta série</h2>
        <p className="jeu num t34 vert" style={{ marginTop: 6 }}>{streak.current} mois</p>
        <div className="mois" aria-hidden="true">{cells.map((c) => <span key={c.month} className={c.state}>{monthName(c.month)[0]!.toUpperCase()}</span>)}</div>
        <p className="petit">
          {!facts.movements.length ? "Un mois compte dès que tu y verses quelque chose." : streak.thisMonthDone ? `${monthName(today)[0]!.toUpperCase()}${monthName(today).slice(1)} est rempli.` : `Rien de versé en ${monthName(today)} pour l'instant.`}{" "}
          {streak.jokerUsed ? "Ton joker de l'année a déjà servi." : "Ton joker de l'année couvre un mois manqué."}
        </p>
      </div>
      {prize && (
        <div className="panneau fiche">
          <h2 className="jeu t21">À gagner</h2>
          <p className="gras" style={{ margin: "8px 0 0", fontSize: 18, lineHeight: 1.35 }}>{OBJETS[prize.n]!.nom}</p>
          <p className="petit" style={{ marginTop: 3 }}>L'objet du succès « {prize.nom} » : {prize.dit.toLowerCase()}.</p>
          {isOpen(progress.marks, THEATRE) && <button type="button" className="sombre lien" style={{ marginTop: 14 }} onClick={(e) => game.toTheatre(prize.n, e)}>Voir au théâtre</button>}
        </div>
      )}
    </>
  );
}

/** Ce que Pio dit sur l'île Accueil. */
export function homeSpeech({ facts, view }: ReturnType<typeof useApp>): string {
  const { wealth, streak } = view.context;
  const month = monthName(view.ledger.today);
  const way = climb(wealth, facts.profile.goal);
  const months = way.next === null || facts.profile.monthlySaving <= 0 ? null : monthsTo(way.next, wealth, facts.profile);
  if (!facts.assets.length) return "Salut chef ! L'île est toute neuve. Ajoute un premier placement, et je me mets au travail.";
  if (!facts.movements.length) return "Salut chef ! Il me manque ton premier achat pour commencer à bâtir.";
  if (streak.thisMonthDone) return `Salut chef ! ${month[0]!.toUpperCase()}${month.slice(1)} est rempli. ${way.next === null ? `${goalTitle(facts.profile.goal)} : c'est fait. On trinque ?` : months === null ? "Continue comme ça." : `Au rythme actuel, le prochain drapeau est à ${duration(months)}. J'ai déjà monté la tente.`}`;
  if (facts.profile.monthlySaving > 0) return `Salut chef ! Rien de versé en ${month}. ${view.plan.chosen ? `Mon idée : ${planSentence(view.plan)}.` : `Tu avais prévu ${eur(facts.profile.monthlySaving)}.`}`;
  return `Salut chef ! Rien de versé en ${month}. Dis-moi combien tu mets de côté chaque mois, et je te fais un plan.`;
}

/** Tant qu'il n'y a rien, le seul bouton qui compte est toujours là. */
export function FirstStep() {
  const { facts } = useApp();
  if (facts.assets.length) return null;
  return (
    <div className="bas">
      <button type="button" className="or lien premier" onClick={() => game.open({ type: "asset" })}>Ajouter mon premier placement</button>
      <button type="button" className="sombre lien" onClick={() => game.open({ type: "import" })}>J'en ai déjà plusieurs</button>
    </div>
  );
}

export const toDeposit = (e: { detail: number }): void => game.goTo(WEALTH, e, "pio");
