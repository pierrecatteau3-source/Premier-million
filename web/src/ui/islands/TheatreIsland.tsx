import type { CSSProperties } from "react";
import { useApp } from "@/data/app";
import { CORPS, OBJETS, LIEUX, PAR_LIEU, RAYONS, type Thing } from "@/engine";
import { game, useGame } from "../game";
import { Choices } from "../parts/Choices";
import { ThingImage } from "../parts/ThingImage";
import { ThingCard } from "../ThingCard";
import { placeName, RARITY, thingState } from "../things";

const useOwned = (): ((o: Thing) => boolean) => {
  const { unlocked } = useApp().facts.progress;
  return (o) => o.id in unlocked;
};

function ThingButton({ o, named = false }: { o: Thing; named?: boolean }) {
  const { facts } = useApp();
  const { thing, trying } = useGame();
  const t = thingState(o.n, facts, trying);
  const on = thing === o.n;
  return (
    <button type="button" className={`case${on ? " vise" : ""}${t.owned && t.worn ? " mis" : ""}${t.owned ? " a" : ""}`} aria-pressed={on} aria-label={`${t.secret ? "Objet secret" : o.nom}, ${t.state.toLowerCase()}`} onClick={() => game.tryOn(o.n)}>
      <ThingImage n={o.n} look={t.look} />
      {named && <span className="nom">{t.name}</span>}
    </button>
  );
}

/** Un socle touché : l'objet qu'il porte. */
export function ThingPanel() {
  const { facts } = useApp();
  const { thing, trying } = useGame();
  const o = OBJETS[thing]!;
  const t = thingState(thing, facts, trying);
  return (
      <div className="panneau fiche">
        <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
          <ThingImage n={thing} size={88} look={t.look} />
          <div style={{ flex: "1 1 auto" }}><h2 className="jeu t21">{t.secret ? "Objet secret" : o.nom}</h2><p className="gras" style={{ marginTop: 5, fontSize: 15, lineHeight: 1.3, color: RARITY[o.rare] }}>{o.rare}</p></div>
        </div>
        <ThingCard n={thing} />
      </div>
  );
}

/** La malle de Pio : ce qu'il montre sur les socles. */
export function Wardrobe() {
  const { facts } = useApp();
  const { place, places } = useGame();
  const owned = useOwned();
  const found = "boussole" in facts.progress.marks;
  const decor = place >= CORPS;
  const list = PAR_LIEU[place]!;
  return (
      <div className="panneau" style={{ padding: "16px 16px 18px" }}>
        <Choices label="Objets à montrer" wide options={[{ value: 0, name: "Pour Pio" }, { value: 1, name: "Pour les îles" }]} value={decor ? 1 : 0} onChange={(v) => game.openPlace(places[v]!)} />
        <div role="group" aria-label="Emplacement" className={`lieux${decor ? " trois" : ""}`}>
          {LIEUX.map((_, i) => i).filter((i) => i >= CORPS === decor).map((i) => <button key={i} type="button" className={`puce${place === i ? " prise" : ""}`} aria-pressed={place === i} onClick={() => game.openPlace(i)}>{placeName(i, found)}</button>)}
        </div>
        <div className="entete" style={{ marginTop: 16 }}><h2 className="jeu t21">{placeName(place, found)}</h2><span className="jeu num t21 jaune serre">{list.filter(owned).length} sur {list.length}</span></div>
        <div className="cases">{list.map((x) => <ThingButton key={x.n} o={x} />)}</div>
      </div>
  );
}

/** Derrière le rideau : toute la collection. */
export function TheatreDetails() {
  const { facts } = useApp();
  const { thing } = useGame();
  const owned = useOwned();
  const found = "boussole" in facts.progress.marks;
  const o = OBJETS[thing]!;
  const secret = thingState(thing, facts, -1).secret;
  return (
    <section>
      <p className="doux" style={{ marginBottom: 28 }}>{OBJETS.filter(owned).length} objets gagnés sur {OBJETS.length}. Touche un objet pour le mettre ou le poser.</p>
      <div className="murs">
        {RAYONS.map(([name, places]) => {
          const list = places.flatMap((p) => PAR_LIEU[p]!);
          return (
            <article key={name} className="panneau mur">
              <div className="entete"><h3 className="jeu t26">{found ? name : name.replace("Volcan", "???")}</h3><span className="jeu num t26 jaune serre">{list.filter(owned).length} sur {list.length}</span></div>
              <div className="grille objets" style={{ "--v": "84px" } as CSSProperties}>{list.map((x) => <ThingButton key={x.n} o={x} named />)}</div>
              {places.includes(o.lieu) && <div className="cartel"><p className="gras" style={{ lineHeight: 1.35 }}>{secret ? "Objet secret" : o.nom} <span style={{ color: RARITY[o.rare] }}>({o.rare})</span></p><ThingCard n={thing} wide /></div>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
