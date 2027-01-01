import { useState } from "react";
import { auHasard, CHOIX } from "@/engine/visages";
import { cleanName, game, useGame } from "../game";
import { Choices } from "../parts/Choices";
import { ShareSwitch } from "./ShareSwitch";

const GROUPS = [...new Set(CHOIX.map((c) => c.groupe))];

/** Dessiner son personnage : son nom, son visage, ses couleurs. */
export function Editor() {
  const { draft } = useGame();
  const [group, setGroup] = useState(GROUPS[0]!);
  const first = game.nobody;
  if (!draft) return null;
  const { avatar, name } = draft;
  const pick = (key: string, value: number): void => game.drawing({ avatar: { ...avatar, [key]: value } });
  return (
    <section className="panneau carton" aria-label="Ton personnage">
      <h2 className="jeu">{first ? "Qui va gravir la montagne ?" : "Ton personnage"}</h2>
      <div className="champ"><label htmlFor="son-nom">Son nom</label><input id="son-nom" className="saisie" value={name} placeholder="Pio" autoComplete="off" onChange={(e) => game.drawing({ name: cleanName(e.target.value) })} /></div>
      <Choices wide label="Partie à changer" value={group} options={GROUPS.map((g) => ({ value: g, name: g }))} onChange={setGroup} />
      <div className="traits">
        {CHOIX.filter((c) => c.groupe === group).map((c) => (
          <div key={c.cle} role="group" aria-label={c.nom}>
            <div className="petit gras">{c.nom}</div>
            <div className="options">
              {c.couleurs?.map((color, i) => <button key={color} type="button" className="teinte" style={{ background: color }} aria-pressed={avatar[c.cle] === i} aria-label={`${c.nom} ${i + 1}`} onClick={() => pick(c.cle, i)} />)}
              {c.noms?.map((text, i) => <button key={text} type="button" className="option" aria-pressed={avatar[c.cle] === i} onClick={() => pick(c.cle, i)}>{text}</button>)}
            </div>
          </div>
        ))}
      </div>
      {first && <ShareSwitch />}
      <div className="duo au-bord"><button type="button" className="sombre lien" onClick={() => game.drawing({ avatar: auHasard() })}>Au hasard</button><button type="button" className="or lien" onClick={() => game.keep()}>{first ? "C'est parti" : "Terminé"}</button></div>
    </section>
  );
}
