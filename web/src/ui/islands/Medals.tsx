import { useApp } from "@/data/app";
import { isAwake, status, WINS_TO_WAKE } from "@/domain/achievements";
import { chapterOfWin } from "@/domain/chapters";
import { longDate } from "@/domain/dates";
import { CORPS, FAMILLES, LIEUX, METAUX, OBJETS, PAR_FAMILLE, SECRETS, SUCCES, type Success } from "@/engine/catalogue";
import { game, nameOf, THEATRE, useGame } from "../game";
import { Gauge } from "../parts/Gauge";
import { Medal } from "../parts/Medal";
import { ThingImage } from "../parts/ThingImage";
import { Card } from "./Card";

const isHidden = (q: Success, unlocked: Record<string, string>): boolean => q.f === SECRETS && !(q.id in unlocked);

/** Une médaille : comment la gagner, où on en est, et l'objet qui va avec. */
export function MedalCard({ n }: { n: number }) {
  const { facts, view } = useApp();
  const { hints } = useGame();
  const { unlocked } = facts.progress;
  const q = SUCCES[n]!;
  const thing = OBJETS[n]!;
  const won = unlocked[q.id];
  const hidden = isHidden(q, unlocked);
  const st = status(q.id, view.context);
  const chapter = chapterOfWin(q.id);
  const onBody = thing.lieu < CORPS;
  const tryOn = (): void => game.goTo(THEATRE, () => {
    game.open("wardrobe");
    game.set({ slot: thing.lieu });
    if (!facts.progress.worn.includes(q.id)) game.pick(n);
  });
  return (
    <Card title={hidden ? "Un secret" : q.nom}>
      <div className="medaille"><Medal n={n} won={!!won} hidden={hidden} /><p>{hidden ? `« ${q.i![0]} »` : `${q.dit}.`}<small>{won ? `Gagné le ${longDate(won)}` : `${METAUX[q.m]}${chapter ? `, chapitre ${chapter.n}` : ""}`}</small></p></div>
      {hidden && (hints[n] ? <p className="jaune">« {q.i![1]} »</p> : <button type="button" className="sombre lien" onClick={() => game.set({ hints: { ...hints, [n]: true } })}>Un indice de plus</button>)}
      {!hidden && !won && st.part > 0.005 && <Gauge part={st.part} />}
      {!hidden && !won && st.text && <p className="petit num">{st.text}</p>}
      {!hidden && <div className="cadeau"><ThingImage n={n} size={64} look={won ? "" : "terne"} /><p>{thing.nom}<small>{onBody ? `Un objet pour ${nameOf(facts.progress)}` : `Un décor : ${LIEUX[thing.lieu]!.nom}`}</small></p></div>}
      {!hidden && onBody && <button type="button" className="or lien" onClick={tryOn}>{won ? "Le mettre" : "L'essayer"}</button>}
      <button type="button" className="sombre lien" onClick={() => game.open("family", q.f)}>Tout voir : {FAMILLES[q.f]!.nom}</button>
    </Card>
  );
}

/** Une catégorie entière. Complète, elle donne un œuf. */
export function FamilyCard({ n }: { n: number }) {
  const { unlocked } = useApp().facts.progress;
  const { nom, dit } = FAMILLES[n]!;
  const list = PAR_FAMILLE[n]!;
  const won = list.filter((q) => q.id in unlocked).length;
  const nest = game.nests()[n];
  return (
    <Card title={nom}>
      <p className="petit">{won} sur {list.length}. {dit} {nest === 2 ? "L'œuf a éclos." : nest ? "" : `Encore ${list.length - won} pour avoir l'œuf.`}</p>
      {nest === 1 && <button type="button" className="or lien" onClick={() => game.hatch(n)}>Faire éclore l'œuf</button>}
      <ul className="medailles">{list.map((q) => <li key={q.id}><button type="button" onClick={() => game.open("medal", q.n)}><Medal n={q.n} won={q.id in unlocked} hidden={isHidden(q, unlocked)} /><small>{isHidden(q, unlocked) ? "???" : q.nom}</small></button></li>)}</ul>
    </Card>
  );
}

export const winsToWake = (unlocked: Record<string, string>): number => WINS_TO_WAKE - Object.keys(unlocked).length;

export function VolcanoCard() {
  const { progress } = useApp().facts;
  const awake = isAwake(progress);
  const left = winsToWake(progress.unlocked);
  return (
    <Card title="Le volcan">
      <p>{awake ? "Il s'est réveillé à ton quinzième succès. Touche-le, il gronde." : `Il dort. Encore ${left} succès pour le réveiller.`}</p>
      {awake && <button type="button" className="or lien" onClick={() => game.watch()}>Voir l'éruption</button>}
    </Card>
  );
}
