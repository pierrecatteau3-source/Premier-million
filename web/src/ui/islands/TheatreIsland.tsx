import { useState } from "react";
import { useApp } from "@/data/app";
import { CORPS, OBJETS, LIEUX, PAR_LIEU, type Thing } from "@/engine/catalogue";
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
    <button type="button" className={`case${on ? " vise" : ""}${t.owned && t.worn ? " mis" : ""}${t.owned ? " a" : ""}`} aria-pressed={on} aria-label={`${t.secret ? "Objet secret" : o.nom}, ${t.state.toLowerCase()}`} onClick={() => game.pick(o.n)}>
      <ThingImage n={o.n} look={t.look} />
    </button>
  );
}

/** Un tiroir : les objets d'un emplacement, et celui qu'on regarde. */
function Drawer() {
  const { facts } = useApp();
  const { place, thing, trying } = useGame();
  const owned = useOwned();
  const list = PAR_LIEU[place]!;
  const o = OBJETS[thing]!;
  const t = thingState(thing, facts, trying);
  return (
    <>
      <div className="entete"><h2 className="jeu t21">{placeName(place, "boussole" in facts.progress.marks)}</h2><span className="jeu num t21 jaune serre">{list.filter(owned).length} sur {list.length}</span></div>
      <div className="cases">{list.map((x) => <ThingButton key={x.n} o={x} />)}</div>
      {o.lieu === place && (
        <div className="cartel">
          <p className="jeu" style={{ fontSize: 18, lineHeight: 1.2 }}>{t.secret ? "Objet secret" : o.nom}</p>
          <p className="gras" style={{ marginTop: 3, fontSize: 14, lineHeight: 1.3, color: RARITY[o.rare] }}>{o.rare}</p>
          <ThingCard n={thing} />
        </div>
      )}
    </>
  );
}

/** Un socle touché : tout ce que Pio peut porter à cet endroit. */
export const SlotPanel = () => <div className="panneau tiroir"><Drawer /></div>;

/** La malle de Pio : tous les emplacements, et les décors des îles. */
export function Wardrobe() {
  const { facts } = useApp();
  const { place, places } = useGame();
  const found = "boussole" in facts.progress.marks;
  const decor = place >= CORPS;
  return (
    <div className="panneau tiroir">
      <Choices label="Objets à montrer" wide options={[{ value: 0, name: "Pour Pio" }, { value: 1, name: "Pour les îles" }]} value={decor ? 1 : 0} onChange={(v) => game.openPlace(places[v]!)} />
      <div role="group" aria-label="Emplacement" className={`lieux${decor ? " trois" : ""}`} style={{ marginBottom: 16 }}>
        {LIEUX.map((_, i) => i).filter((i) => i >= CORPS === decor).map((i) => <button key={i} type="button" className={`puce${place === i ? " prise" : ""}`} aria-pressed={place === i} onClick={() => game.openPlace(i)}>{placeName(i, found)}</button>)}
      </div>
      <Drawer />
    </div>
  );
}

/** Un objet dans sa colonne. Touché, il s'ouvre dessous, avec un seul bouton : mettre ou retirer. */
function ThingRow({ o, open, onOpen }: { o: Thing; open: boolean; onOpen: () => void }) {
  const { facts } = useApp();
  const t = thingState(o.n, facts, useGame().trying);
  return (
    <li className={open ? "ouvert" : ""}>
      <button type="button" className="rangee" aria-expanded={open} onClick={onOpen}>
        <ThingImage n={o.n} size={46} look={t.look} />
        <span className="nom">{t.secret ? "Objet secret" : o.nom}</span>
        <span className={`etat${t.owned ? (t.worn ? " mis" : " a") : ""}`}>{t.state}</span>
      </button>
      {open && <div className="detail"><p className="gras" style={{ fontSize: 14, color: RARITY[o.rare] }}>{o.rare}</p><ThingCard n={o.n} board /></div>}
    </li>
  );
}

/** Une colonne : tous les objets d'un même emplacement, les gagnés d'abord. */
function Column({ place, all, open, onOpen }: { place: number; all: boolean; open: number; onOpen: (n: number) => void }) {
  const found = "boussole" in useApp().facts.progress.marks;
  const owned = useOwned();
  const list = PAR_LIEU[place]!;
  const won = list.filter(owned);
  const shown = all ? [...won, ...list.filter((o) => !owned(o))] : won;
  return (
    <article className="panneau emplacement">
      <div className="entete"><h4 className="jeu t21">{placeName(place, found)}</h4><span className="jeu num jaune serre" style={{ fontSize: 17 }}>{won.length} sur {list.length}</span></div>
      {shown.length > 0 ? <ul>{shown.map((o) => <ThingRow key={o.n} o={o} open={open === o.n} onOpen={() => onOpen(o.n)} />)}</ul> : <p className="petit" style={{ marginTop: 8 }}>Rien pour l'instant.</p>}
    </article>
  );
}

/** Derrière le rideau : tous les objets, une colonne par emplacement. */
export function TheatreDetails() {
  const owned = useOwned();
  const [all, setAll] = useState(0);
  const [open, setOpen] = useState(-1);
  const won = OBJETS.filter(owned).length;
  const places = LIEUX.map((_, i) => i);
  return (
    <>
      <section>
        <p className="doux" style={{ marginBottom: 16 }}>{won ? `Tu as ${won} ${won > 1 ? "objets" : "objet"} sur ${OBJETS.length}. Touche un objet pour le mettre ou le retirer.` : "Pas encore d'objet. Chaque succès en donne un."}</p>
        <Choices label="Objets affichés" options={[{ value: 0, name: `Mes objets (${won})` }, { value: 1, name: `Toute la collection (${OBJETS.length})` }]} value={all} onChange={setAll} />
      </section>
      {[{ name: "Ce que porte Pio", list: places.filter((i) => i < CORPS) }, { name: "Les décors des îles", list: places.filter((i) => i >= CORPS) }].map((g) => (
        <section key={g.name}>
          <h3 className="jeu t28" style={{ marginBottom: 18 }}>{g.name}</h3>
          <div className="emplacements">{g.list.map((i) => <Column key={i} place={i} all={all === 1} open={open} onOpen={(n) => setOpen(n === open ? -1 : n)} />)}</div>
        </section>
      ))}
    </>
  );
}

/** Le chemin le plus court vers ses objets, toujours visible au théâtre. */
export function MyThings() {
  const { trying } = useGame();
  const won = OBJETS.filter(useOwned()).length;
  return (
    <div className="bas">
      {trying >= 0 && <button type="button" className="sombre lien premier" onClick={() => game.set({ trying: -1 })}>Arrêter l'aperçu</button>}
      <button type="button" className="or lien premier" onClick={() => game.openSpot("rideau")}>Mes objets ({won})</button>
    </div>
  );
}
