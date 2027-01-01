import { useApp } from "@/data/app";
import { CORPS, LIEUX, OBJETS, PAR_LIEU, SUCCES } from "@/engine/catalogue";
import { game, nameOf, useGame } from "../game";
import { ThingImage } from "../parts/ThingImage";
import { Card, Part } from "./Card";

/** Toucher un objet le met tout de suite. Pas encore gagné, il reste à l'essai. */
export function Wardrobe() {
  const { slot, tries } = useGame();
  const { worn, unlocked, outfits, ...progress } = useApp().facts.progress;
  const tried = tries.map((n) => OBJETS[n]!);
  const dressed = worn.some((id) => OBJETS.some((o) => o.id === id && o.lieu < CORPS));
  return (
    <Card title={`Habiller ${nameOf(progress)}`}>
      <div className="options">{LIEUX.slice(0, CORPS).map((l, i) => <button key={l.nom} type="button" className="option" aria-pressed={slot === i} onClick={() => game.set({ slot: i })}>{l.nom}</button>)}</div>
      <div className="garde">
        {PAR_LIEU[slot]!.filter((o) => o.rare !== "Secret" || o.id in unlocked).map((o) => {
          const on = tries.includes(o.n) || (worn.includes(o.id) && !tried.some((t) => t.lieu === o.lieu));
          return <button key={o.id} type="button" className={`case${on ? (o.id in unlocked ? " mis" : " vise") : ""}`} aria-pressed={on} onClick={() => game.pick(o.n)}><ThingImage n={o.n} size={64} look={o.id in unlocked ? "" : "terne"} /><small>{o.court}</small></button>;
        })}
      </div>
      {tried.length > 0 && <p className="petit essaye">{tried.map((o) => o.nom).join(", ")} : à l'essai. {tried.length > 1 ? "Ils ne sont pas encore gagnés, il les rend" : `À gagner avec « ${SUCCES[tried[0]!.n]!.nom} », il le rend`} en partant.</p>}
      <Part title="Tes tenues" />
      <div className="options">
        {outfits.map((o) => <span key={o.name} className="tenue"><button type="button" className="option" onClick={() => game.putOn(o.ids)}>{o.name}</button><button type="button" className="option" aria-label={`Oublier ${o.name}`} onClick={() => game.dropOutfit(o.name)}>×</button></span>)}
        {outfits.length < 8 && <button type="button" className="option" disabled={!dressed} onClick={() => game.keepOutfit()}>Garder celle-ci</button>}
      </div>
    </Card>
  );
}
