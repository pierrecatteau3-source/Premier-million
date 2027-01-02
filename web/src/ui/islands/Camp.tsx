import type { GroupMember } from "@shared/api";
import { plural } from "@/domain/format";
import { ARENA, game } from "../game";
import { worldName } from "../words";
import { Card } from "./Card";
import { canVisit, Face, useFriends } from "./friends";
import { ShareSwitch } from "./ShareSwitch";

function about(m: GroupMember): string {
  const look = m.progress?.look;
  if (!look) return "N'a pas encore dessiné son personnage";
  if (look.flags === null) return "Garde ses drapeaux pour soi";
  return look.flags ? `${worldName(look.flags)}. ${plural(look.flags, "drapeau planté", "drapeaux plantés")}` : "Au pied de la montagne";
}

/** Autour du feu : les amis, le chemin vers leurs îles, et ce qu'on se doit. */
export function Camp() {
  const { friends, loaded, error } = useFriends();
  return (
    <Card title="Autour du feu">
      {friends.length > 0 && <div className="duo"><button type="button" className="lien or" onClick={() => game.goTo(ARENA)}>Aller à l'Arène</button><button type="button" className="lien sombre" onClick={() => game.openBook("journal", "slate")}>L'ardoise</button></div>}
      {friends.length > 0 && (
        <ul className="amis">
          {friends.map((m) => (
            <li key={m.id}>
              <Face who={m} level={m.progress?.level ?? 1} />
              <div><b className="jeu o-coupe">{m.pseudo}</b><small>{about(m)}</small></div>
              {canVisit(m) && <button type="button" className="sombre choix" onClick={() => game.visit(m)}>Visiter</button>}
            </li>
          ))}
        </ul>
      )}
      {!friends.length && <p>{error || (loaded ? "Il n'y a encore personne. Crée un groupe et envoie le code à tes amis, ou entre celui qu'on t'a donné." : "Je vais chercher tes amis…")}</p>}
      <button type="button" className={`lien ${friends.length ? "sombre" : "or"}`} onClick={() => game.set({ groups: true })}>{friends.length ? "Gérer mes groupes" : "Créer ou rejoindre un groupe"}</button>
      <ShareSwitch />
    </Card>
  );
}
