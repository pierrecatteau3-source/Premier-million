import { useApp } from "@/data/app";
import { whole } from "@/domain/format";
import { game, nameOf, useGame } from "../game";
import { Gauge } from "../parts/Gauge";
import { Card } from "./Card";
import { ChapterLink } from "./Chapters";

/** Le personnage touché : le sien, ou celui d'un ami. */
export function MeCard() {
  const { guest } = useGame();
  const { facts, view } = useApp();
  if (guest) return <Card title={guest.progress.look.name}><p>C'est le personnage de {guest.pseudo}, niveau {guest.progress.level}, avec sa tenue du jour.</p></Card>;
  const { level, have, need } = view.level;
  return (
    <Card title={nameOf(facts.progress)}>
      <div><p className="entete"><b className="jeu t21">Niveau {level}</b><span className="petit num">{whole(have)} points sur {whole(need)}</span></p><Gauge part={have / need} /></div>
      <p className="petit">Tu gagnes des points avec tes succès, tes quêtes et chaque mois où tu verses.</p>
      <ChapterLink />
      <div className="duo"><button type="button" className="or lien" onClick={() => game.openAtTheatre("wardrobe")}>L'habiller</button><button type="button" className="sombre lien" onClick={() => game.openAtTheatre("face")}>Son visage</button></div>
    </Card>
  );
}
