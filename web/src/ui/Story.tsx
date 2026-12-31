import { useApp } from "@/data/app";
import { isOpen } from "@/domain/unlocks";
import { VOLCAN } from "@/engine/catalogue";
import { game, useGame } from "./game";
import { PioFace } from "./parts/PioFace";
import { Typed, useTyping } from "./parts/Typed";
import { room } from "./room";

const ISLANDS: Record<number, string> = {
  1: "Regarde ça ! L'île Patrimoine. Chaque placement y devient une montgolfière : plus il pèse, plus elle est grosse. Plus il gagne, plus elle monte.",
  2: "Encore une ! L'île Analyse, avec ses quatre quartiers. Touche la grande pancarte du village, et je te dis si tout tient debout.",
  3: "Un théâtre ! Pour moi ! Chaque succès te donne un objet, et c'est là que je les porte. J'ai déjà le trac.",
  5: "Dis, chef… tu vois cette fumée, tout au fond ? Elle n'y était pas hier.",
};

/** Pio raconte chaque île qui sort de la brume. Le jeu attend sa réponse. */
export function Story() {
  const { story } = useGame();
  return story >= 0 ? <Scene key={story} island={story} /> : null;
}

function Scene({ island }: { island: number }) {
  const { marks } = useApp().facts.progress;
  const rising = !isOpen(marks, island);
  const volcano = island === VOLCAN;
  const text = rising ? (volcano ? "Attends. Tu sens cette odeur ?" : "Attends. Ça bouge, dans la brume…") : ISLANDS[island]!;
  const { count, speaking } = useTyping(text);
  return (
    <section className="recit panneau" aria-label="Pio te parle" ref={room}>
      <PioFace big speaking={speaking} letters={count} mood={volcano ? "worried" : !rising && !speaking ? "happy" : "calm"} />
      <div className="colonne" style={{ flex: "1 1 auto", gap: 14 }}>
        <Typed text={text} count={count} />
        {!rising && (
          <div className="boutons">
            {volcano ? <button type="button" className="or lien" onClick={() => game.endReveal(false)}>Bizarre…</button> : (
              <>
                <button type="button" className="or lien" onClick={() => game.endReveal(true)}>On y va</button>
                <button type="button" className="sombre lien" onClick={() => game.endReveal(false)}>Plus tard</button>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
