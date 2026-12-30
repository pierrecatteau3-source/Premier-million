import { useState, type ReactNode } from "react";
import { useApp } from "@/data/app";
import { monthsUntil, project, STORM_DROP, sum } from "@/domain/analysis";
import { eur, plural } from "@/domain/format";
import { ANALYSE } from "@/engine";
import { game, HOME, SETTINGS, THEATRE, useGame, WEALTH } from "./game";
import { nothingYet, Quests } from "./islands/AnalysisIsland";
import { homeSpeech, toDeposit } from "./islands/HomeIsland";
import { Wardrobe } from "./islands/TheatreIsland";
import { Gauge } from "./parts/Gauge";
import { PioFace } from "./parts/PioFace";
import { Typed, useTyping } from "./parts/Typed";
import { duration, goalTitle, onPillar, planSentence, whenReached } from "./words";

type Topic = "island" | "month" | "risk" | "goal";

/** Ce que Pio a à dire sur l'île Analyse, avec les vrais chiffres. */
function useAdvice(): Record<Topic, string> {
  const { facts, view } = useApp();
  const { storm } = useGame();
  const { profile } = facts;
  const { context, plan } = view;
  const { value, pillars } = context;
  const sim = game.simulate();
  if (!(value > 0)) return { island: nothingYet, month: nothingYet, risk: nothingYet, goal: nothingYet };
  /* Le pilier qui dépasse le plus sa cible, ou simplement le plus lourd si tu n'as rien choisi */
  const over = pillars.map((v, i) => (v / value) * 100 - (plan.chosen ? profile.targets[i]! : 0));
  const worst = over.indexOf(Math.max(...over));
  const heavy = `${Math.round((pillars[worst]! / value) * 100)} % du trésor repose sur ${onPillar[worst]}`;
  const loss = pillars.reduce((s, v, i) => s + v * STORM_DROP[i]!, 0);
  const months = profile.monthlySaving > 0 ? monthsUntil(profile.goal, value, profile.monthlySaving) : null;
  const when = whenReached(months, profile.birthYear, view.ledger.today).toLowerCase();
  const fund = profile.emergencyFund;
  return {
    island: storm
      ? `Ça secoue, chef ! La tempête emporte ${eur(sim.total - sim.left)} d'un coup. ${fund > 0 ? `Mais tes ${eur(fund)} de côté n'ont pas bougé. C'est pour ce genre de jour qu'on les garde.` : "De l'argent de côté encaisserait le choc. Si tu en as, note-le sur l'île Réglages."}`
      : plan.balanced
        ? `Bravo chef ! Quatre piliers à leur cible, et ${context.riskScore} de risque sur 100. Je n'ai plus qu'à regarder passer les ballons.`
        : `Salut chef ! Ton île a ${context.riskScore} de risque sur 100. ${!plan.chosen ? `${heavy}. Dis-moi la répartition que tu vises, et je te dirai quoi renforcer.` : over[worst]! >= 5 ? `${heavy}, alors que tu visais ${profile.targets[worst]} %. Si ce pilier tremble, tout tremble.` : "Tu n'es pas loin de tes cibles : deux ou trois versements bien placés, et elle est droite."}`,
    month: profile.monthlySaving <= 0
      ? "Dis-moi combien tu mets de côté chaque mois, au moulin de l'île Réglages, et je te prépare un plan."
      : !plan.chosen ? `Tu prévois ${eur(profile.monthlySaving)} par mois. Choisis la part que tu vises pour chaque pilier, et je te dirai où les mettre.`
      : `Sur tes ${eur(profile.monthlySaving)} de ce mois-ci : ${planSentence(plan)}. ${plan.total > 0 ? `À ce rythme, l'île est droite dans ${duration(plan.total / profile.monthlySaving)}, sans rien vendre.` : "L'île est droite, on suit tes cibles."}`,
    risk: `Une grosse tempête te coûterait ${eur(loss)}, soit ${Math.round((loss / value) * 100)} % de l'île. Touche le nuage noir au-dessus de l'île, tu vas voir.`,
    goal: value >= profile.goal
      ? `${goalTitle(profile.goal)} ? C'est fait, chef. Le champagne est ouvert.`
      : profile.monthlySaving <= 0
        ? `${goalTitle(profile.goal)} ? Il reste ${eur(profile.goal - value)}. Dis-moi combien tu mets de côté chaque mois, et je calcule quand on y arrive.`
      : months === null
        ? `${goalTitle(profile.goal)} ? Pas à ce rythme. Augmente un peu ton épargne du mois, et je refais le calcul.`
        : `${goalTitle(profile.goal)} ? ${when[0]!.toUpperCase()}${when.slice(1)}, si tu gardes le rythme. Dans 10 ans, l'île pèserait ${eur(Math.round(project(sum(pillars), profile.monthlySaving, 10) / 1000) * 1000)}. Je prépare le champagne, mais je le laisse au frais.`,
  };
}

/** Une ligne du menu : elle ouvre un objet de l'île, comme si on l'avait touché. */
function Item({ name, text, onClick, gold = false }: { name: string; text?: string; onClick: (e: React.MouseEvent) => void; gold?: boolean }) {
  return gold ? (
    <button type="button" className="or lien" onClick={onClick}>{name}</button>
  ) : (
    <button type="button" className="quete" onClick={onClick}>
      <span style={{ flex: "1 1 auto" }}><span className="jeu" style={{ display: "block", fontSize: 17, lineHeight: 1.2 }}>{name}</span>{text && <span className="num doux" style={{ display: "block", fontSize: 14, lineHeight: 1.35 }}>{text}</span>}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c8943a" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}><path d="M9 5l7 7-7 7" /></svg>
    </button>
  );
}

const see = (spot: string) => () => game.openSpot(spot);
const add = (): void => game.open({ type: "asset" });

/** Ce que Pio dit ailleurs, et son menu : tout ce que l'île sait faire. */
function useMenu(): { speech: string; items: ReactNode; more?: ReactNode } {
  const app = useApp();
  const { island, storm } = useGame();
  const { facts, view } = app;
  const { holdings, streak } = view.context;
  const has = facts.assets.length > 0;
  switch (island) {
    case HOME:
      return {
        speech: homeSpeech(app),
        items: (
          <>
            <Item gold name={has ? "Ajouter un placement" : "Ajouter mon premier placement"} onClick={add} />
            {has ? <Item name="Noter un versement" text="Un achat, une vente ou un revenu" onClick={toDeposit} /> : <Item name="J'en ai déjà plusieurs" text="Fichier, BitPanda ou saisie rapide" onClick={() => game.open({ type: "import" })} />}
            <Item name="Le prochain drapeau" text="Où tu en es, et quand tu y arrives" onClick={see(facts.profile.goal > view.context.value ? "0" : "1")} />
            <Item name="La maison" text={`${plural(streak.current, "mois", "mois")} de suite, et l'objet à gagner`} onClick={see("maison")} />
            <Item name="Le feu de camp" text="Tes groupes d'amis" onClick={see("camp")} />
          </>
        ),
      };
    case WEALTH:
      return {
        speech: holdings.length ? "Touche un ballon : tu y notes tes achats, tes ventes et ce qu'il te rapporte." : "Le pré est vide. Gonfle un premier ballon, et je tiens la corde.",
        items: (
          <>
            <Item gold name="Gonfler un nouveau ballon" onClick={see("gonfler")} />
            {has && <Item name="Tout mon portefeuille" text="Tous tes placements d'un coup d'œil" onClick={see("tableau")} />}
            <Item name="Importer des placements" text="XTB, Trade Republic, BitPanda" onClick={() => game.open({ type: "import" })} />
            {facts.movements.length > 0 && <Item name="Le coffre" text="Ta courbe et tous tes mouvements" onClick={see("coffre")} />}
          </>
        ),
      };
    case ANALYSE:
      return {
        speech: "",
        items: (
          <>
            <Item gold name="La grande analyse" onClick={see("pancarte")} />
            <Item name="La machine à voyager" text="Ton île dans 1, 5, 10 ou 20 ans" onClick={see("machine")} />
            <Item name={storm ? "Calmer le ciel" : "Déclencher la tempête"} text="Actions, crypto et immobilier qui chutent" onClick={() => game.toggleStorm()} />
          </>
        ),
        more: view.context.value > 0 ? <Quests /> : undefined,
      };
    case THEATRE:
      return { speech: "Un socle par endroit où m'habiller. Choisis un objet, puis dis-moi si je le mets.", items: <Item gold name="Mes objets" onClick={see("rideau")} />, more: <Wardrobe /> };
    case SETTINGS:
      return {
        speech: "Ici, tout se règle à la main. Le moulin, c'est ton épargne. Le télescope, ton objectif.",
        items: (
          <>
            <Item gold name="Tout régler d'un coup" onClick={() => game.open({ type: "profile" })} />
            <Item name="Le moulin" text={`${eur(facts.profile.monthlySaving)} par mois`} onClick={see("0")} />
            <Item name="Le télescope" text="Ton objectif et ton âge" onClick={see("1")} />
            <Item name="La machine" text="La qualité de l'image" onClick={see("2")} />
            <Item name="Le grand livre" text={plural(facts.decisions.length, "décision notée", "décisions notées")} onClick={see("3")} />
            <Item name="Le coffre" text="Tes sauvegardes et ton compte" onClick={see("coffre")} />
          </>
        ),
      };
    default:
      return { speech: "Un nid par famille de succès. Complète une famille, et un œuf arrive. Le volcan, lui, il n'aime pas trop qu'on le touche.", items: <Item gold name="Le mur des trophées" onClick={() => game.openBoard("trophies")} /> };
  }
}

/** Pio touché : il parle, donne son niveau, et ouvre le menu de l'île. */
export function PioPanel() {
  const { facts, view } = useApp();
  const { storm, trials, island } = useGame();
  const [topic, setTopic] = useState<Topic>("island");
  const advice = useAdvice();
  const { speech, items, more } = useMenu();
  const analysing = island === ANALYSE;
  const text = analysing ? advice[topic] : speech;
  const { count, speaking } = useTyping(text);
  const { level, have, need } = view.level;
  const waiting = analysing ? view.plan.quests.filter((i) => trials[i] && !view.plan.done[i]).length : 0;
  const joyful = analysing && !storm && game.simulate().balanced;
  const topics: [Topic, string][] = [["island", "Mon île"], ["month", "Ce mois-ci"], ["risk", "Et si ça chute ?"], ["goal", `${goalTitle(facts.profile.goal)} ?`]];
  return (
    <>
      <div className="panneau fiche colonne" style={{ gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <PioFace speaking={speaking} letters={count} mood={storm ? "worried" : joyful ? "happy" : "calm"} />
          <div style={{ flex: "1 1 auto" }}>
            <h2 className="jeu t21" style={{ marginBottom: 8 }}>Pio, niveau {level}</h2>
            <Gauge part={have / need} {...(waiting ? { behind: (have + waiting * 60) / need } : {})} />
            <p className="num petit" style={{ marginTop: 6, fontSize: 14 }}>{plural(have, "point")} sur {need}{waiting ? `, et ${waiting * 60} à venir` : ""}</p>
          </div>
        </div>
        <Typed text={text} count={count} />
        {analysing && view.context.value > 0 && (
          <div className="sujets">
            {topics.map(([id, name]) => <button key={id} type="button" className={`puce${topic === id ? " prise" : ""}`} aria-pressed={topic === id} onClick={() => setTopic(id)}>{name}</button>)}
          </div>
        )}
        <div className="colonne" style={{ gap: 9 }}>{items}</div>
        {(island === HOME || analysing) && <p className="petit" style={{ fontSize: 13, color: "#b9a27f" }}>Des calculs, pas des conseils d'investissement.</p>}
      </div>
      {more}
    </>
  );
}
