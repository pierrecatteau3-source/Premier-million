import { useState } from "react";
import { app, useApp } from "@/data/app";
import { monthsUntil } from "@/domain/analysis";
import type { Profile } from "@/domain/types";
import { isOpen } from "@/domain/unlocks";
import { VOLCAN } from "@/engine";
import { amountOf, positive } from "./forms/amounts";
import { birthFault, GOALS } from "./forms/ProfileForm";
import { game, useGame, type IntroStep } from "./game";
import { Choices } from "./parts/Choices";
import { Field } from "./parts/Field";
import { PioFace } from "./parts/PioFace";
import { Typed, useTyping } from "./parts/Typed";
import { room } from "./room";
import { goalName, goalTitle, whenReached } from "./words";

const ISLANDS: Record<number, string> = {
  1: "Regarde ça ! L'île Patrimoine. Chaque placement y devient une montgolfière : plus il pèse, plus elle est grosse. Plus il gagne, plus elle monte.",
  2: "Encore une ! L'île Analyse, avec ses quatre quartiers. Touche la grande pancarte du village, et je te dis si tout tient debout.",
  3: "Un théâtre ! Pour moi ! Chaque succès te donne un objet, et c'est là que je les porte. J'ai déjà le trac.",
  5: "Dis, chef… tu vois cette fumée, tout au fond ? Elle n'y était pas hier.",
};

const set = (patch: Partial<Profile>): void => app.commit((f) => ({ ...f, profile: { ...f.profile, ...patch } }));

/** Une réponse en chiffres, avec son bouton. */
function Ask({ label, unit, placeholder, fault, onAnswer, onSkip }: { label: string; unit?: string; placeholder: string; fault: (text: string) => string; onAnswer: (n: number) => void; onSkip: () => void }) {
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const error = fault(text);
  return (
    <form noValidate className="reponds" onSubmit={(e) => { e.preventDefault(); if (error) setTried(true); else onAnswer(amountOf(text)); }}>
      <Field label={label} {...(unit ? { unit } : {})} inputMode={unit ? "decimal" : "numeric"} value={text} onChange={setText} placeholder={placeholder} error={(tried && error) || undefined} />
      <div className="boutons"><button type="submit" className="or lien">C'est noté</button><button type="button" className="sombre lien" onClick={onSkip}>Je verrai plus tard</button></div>
    </form>
  );
}

function Goal() {
  const { goal } = useApp().facts.profile;
  const [other, setOther] = useState(false);
  const choose = (value: number): void => {
    set({ goal: value });
    game.tell("saving");
  };
  if (other) return <Ask label="Ton objectif" unit="€" placeholder="300 000" fault={(t) => positive(t, "ton objectif") || (amountOf(t) < 1000 ? "Vise au moins 1 000 €" : "")} onAnswer={choose} onSkip={() => setOther(false)} />;
  return <Choices label="Objectif" options={[...GOALS.map((value) => ({ value, name: goalName(value) })), { value: 0, name: "Un autre montant" }]} value={GOALS.includes(goal) ? goal : 0} onChange={(v) => (v ? choose(v) : setOther(true))} />;
}

/** Pio raconte le début, puis chaque île qui sort de la brume. Le jeu attend sa réponse. */
export function Story() {
  const { story } = useGame();
  return story ? <Scene key={story.step === "island" ? `island-${story.island}` : story.step} /> : null;
}

function Scene() {
  const story = useGame().story!;
  const { facts, me, view } = useApp();
  const { profile, progress } = facts;
  const today = view.ledger.today;
  const months = profile.monthlySaving > 0 ? monthsUntil(profile.goal, 0, profile.monthlySaving) : null;
  const plan = months === null ? "" : `${goalTitle(profile.goal)}, ${whenReached(months, profile.birthYear, today).toLowerCase()} en partant de zéro. Ça se tente ! `;
  const TEXTS: Record<IntroStep, string> = {
    back: `Te revoilà, ${me?.pseudo} ! Je me souviens de tes succès. Mais tes placements, eux, sont restés sur ton ancien appareil, et dans ta sauvegarde.`,
    hello: `Salut ${me?.pseudo} ! Moi, c'est Pio, ton associé. On vient d'hériter d'un archipel entier. Enfin, je crois : avec cette brume, on n'y voit rien.`,
    mist: "Il y a d'autres îles là-dessous, je les entends grincer. Elles sortiront une par une, à mesure que ton patrimoine grandit.",
    goal: "On commence par le sommet, tout là-haut. C'est ton objectif. On vise combien ?",
    saving: "Bien vu. Et chaque mois, tu peux placer combien ? À peu près, tu changeras quand tu veux.",
    birth: "Ton année de naissance ? C'est juste pour te dire à quel âge tu plantes le drapeau. Tout ça reste sur ton appareil.",
    owned: `${plan}Tu as déjà des placements quelque part ? Bourse, crypto, appartement, livret : on met tout maintenant, d'un coup.`,
    later: "Alors on part de zéro, c'est le plus beau moment. Dès que tu as acheté quelque chose, touche-moi et on le note. La première île sortira de la brume.",
  };
  const island = story.step === "island" ? story.island : -1;
  const rising = island >= 0 && !isOpen(progress.marks, island);
  const text = story.step !== "island" ? TEXTS[story.step] : rising ? (island === VOLCAN ? "Attends. Tu sens cette odeur ?" : "Attends. Ça bouge, dans la brume…") : ISLANDS[island]!;
  const { count, speaking } = useTyping(text);
  const go = (step: IntroStep) => () => game.tell(step);

  const answers = (): React.ReactNode => {
    switch (story.step) {
      case "back": return <div className="boutons"><button type="button" className="or lien" onClick={() => game.open({ type: "restore" })}>J'ai ma sauvegarde</button><button type="button" className="sombre lien" onClick={go("goal")}>Je repars de zéro</button></div>;
      case "hello": return <div className="boutons"><button type="button" className="or lien" onClick={go("mist")}>Montre-moi</button></div>;
      case "mist": return <div className="boutons"><button type="button" className="or lien" onClick={go("goal")}>On commence par quoi ?</button></div>;
      case "goal": return <Goal />;
      case "saving": return <Ask label="Chaque mois" unit="€" placeholder="300" fault={(t) => positive(t, "un montant")} onAnswer={(n) => { set({ monthlySaving: n }); game.tell("birth"); }} onSkip={go("birth")} />;
      case "birth": return <Ask label="Année" placeholder="1995" fault={(t) => (t.trim() ? birthFault(t, today) : "Écris une année, comme 1995")} onAnswer={(n) => { set({ birthYear: n }); game.tell("owned"); }} onSkip={go("owned")} />;
      case "owned": return <div className="boutons"><button type="button" className="or lien" onClick={() => game.open({ type: "import" })}>Oui, je les ajoute</button><button type="button" className="sombre lien" onClick={go("later")}>Pas encore</button></div>;
      case "later": return <div className="boutons"><button type="button" className="or lien" onClick={() => game.open({ type: "asset" })}>Ajouter mon premier placement</button><button type="button" className="sombre lien" onClick={() => game.endIntro()}>Je fais un tour</button></div>;
      case "island":
        if (rising) return null;
        return island === VOLCAN
          ? <div className="boutons"><button type="button" className="or lien" onClick={() => game.endReveal(false)}>Bizarre…</button></div>
          : <div className="boutons"><button type="button" className="or lien" onClick={() => game.endReveal(true)}>On y va</button><button type="button" className="sombre lien" onClick={() => game.endReveal(false)}>Plus tard</button></div>;
    }
  };
  const intro = story.step !== "island" && story.step !== "later" && story.step !== "back";
  return (
    <section className="recit panneau" aria-label="Pio te parle" ref={room}>
      <PioFace big speaking={speaking} letters={count} mood={island === VOLCAN ? "worried" : island >= 0 && !rising && !speaking ? "happy" : "calm"} />
      <div className="colonne" style={{ flex: "1 1 auto", gap: 14 }}>
        <Typed text={text} count={count} />
        {answers()}
      </div>
      {intro && <button type="button" className="passer" onClick={() => game.endIntro()}>Passer l'intro</button>}
    </section>
  );
}
