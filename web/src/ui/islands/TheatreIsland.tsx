import { useState } from "react";
import { useApp } from "@/data/app";
import { CORPS, OBJETS, LIEUX, PAR_LIEU, type Thing } from "@/engine";
import { game, useGame } from "../game";
import { Choices } from "../parts/Choices";
import { ThingImage } from "../parts/ThingImage";
import { ThingCard } from "../ThingCard";
import { placeName, RARITY, thingState } from "../things";

const useOwned = (): ((o: Thing) => boolean) => {
  const { unlocked } = useApp().facts.progress;
  return (o) => o.id in unlocked;
};

function ThingButton({ o }: { o: Thing }) {
  const { facts } = useApp();
  const { thing, trying } = useGame();
  const t = thingState(o.n, facts, trying);
  const on = thing === o.n;
  return (
    <button type="button" className={`case${on ? " vise" : ""}${t.owned && t.worn ? " mis" : ""}${t.owned ? " a" : ""}`} aria-pressed={on} aria-label={`${t.secret ? "Objet secret" : o.nom}, ${t.state.toLowerCase()}`} onClick={() => game.tryOn(o.n)}>
      <ThingImage n={o.n} look={t.look} />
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

/** Un objet dans sa colonne. Gagné, il se met ou se retire d'un geste. Choisi, il s'ouvre dessous. */
function ThingRow({ o }: { o: Thing }) {
  const { facts } = useApp();
  const { thing, trying } = useGame();
  const t = thingState(o.n, facts, trying);
  const on = thing === o.n;
  return (
    <li className={on ? "ouvert" : ""}>
      <button type="button" className="rangee" aria-pressed={on} onClick={() => game.tryOn(o.n)}>
        <ThingImage n={o.n} size={46} look={t.look} />
        <span className="nom">{t.secret ? "Objet secret" : o.nom}</span>
        <span className={`etat${t.owned ? (t.worn ? " mis" : " a") : ""}`}>{t.state}</span>
      </button>
      {on && <div className="detail"><p className="gras" style={{ fontSize: 14, color: RARITY[o.rare] }}>{o.rare}</p><ThingCard n={o.n} board /></div>}
    </li>
  );
}

/** Une colonne : tous les objets d'un même emplacement, les gagnés d'abord. */
function Column({ place, all }: { place: number; all: boolean }) {
  const found = "boussole" in useApp().facts.progress.marks;
  const owned = useOwned();
  const list = PAR_LIEU[place]!;
  const won = list.filter(owned);
  const shown = all ? [...won, ...list.filter((o) => !owned(o))] : won;
  return (
    <article className="panneau emplacement">
      <div className="entete"><h4 className="jeu t21">{placeName(place, found)}</h4><span className="jeu num jaune serre" style={{ fontSize: 17 }}>{won.length} sur {list.length}</span></div>
      {shown.length > 0 ? <ul>{shown.map((o) => <ThingRow key={o.n} o={o} />)}</ul> : <p className="petit" style={{ marginTop: 8 }}>Rien pour l'instant.</p>}
    </article>
  );
}

/** Derrière le rideau : tous les objets, une colonne par emplacement. */
export function TheatreDetails() {
  const owned = useOwned();
  const [all, setAll] = useState(0);
  const won = OBJETS.filter(owned).length;
  const places = LIEUX.map((_, i) => i);
  return (
    <>
      <section>
        <p className="doux" style={{ marginBottom: 16 }}>{won ? `Tu as ${won} ${won > 1 ? "objets" : "objet"} sur ${OBJETS.length}. Touche un objet gagné pour le mettre ou le retirer.` : "Pas encore d'objet. Chaque succès en donne un."}</p>
        <Choices label="Objets affichés" options={[{ value: 0, name: `Mes objets (${won})` }, { value: 1, name: `Toute la collection (${OBJETS.length})` }]} value={all} onChange={setAll} />
      </section>
      {[{ name: "Ce que porte Pio", list: places.filter((i) => i < CORPS) }, { name: "Les décors des îles", list: places.filter((i) => i >= CORPS) }].map((g) => (
        <section key={g.name}>
          <h3 className="jeu t28" style={{ marginBottom: 18 }}>{g.name}</h3>
          <div className="emplacements">{g.list.map((i) => <Column key={i} place={i} all={all === 1} />)}</div>
        </section>
      ))}
    </>
  );
}

/** Le chemin le plus court vers ses objets, toujours visible au théâtre. */
export function MyThings() {
  const won = OBJETS.filter(useOwned()).length;
  return <div className="bas"><button type="button" className="or lien premier" onClick={() => game.openSpot("rideau")}>Mes objets ({won})</button></div>;
}
