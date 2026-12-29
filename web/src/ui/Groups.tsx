import { useEffect, useState } from "react";
import type { Group, GroupMember } from "@shared/api";
import { showCode } from "@shared/codes";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { plural } from "@/domain/format";
import { PAR_ID, SUCCES } from "@/engine";
import { invitationLink, shareOrCopy } from "./device";
import { game } from "./game";
import { groups, useGroups } from "./groupList";
import { Medal } from "./parts/Medal";
import { useAction } from "./parts/useAction";

const SHOWN = 6;
/** Les plus belles médailles d'abord. */
const best = (m: GroupMember): number[] => (m.progress?.achievements ?? []).map((id) => PAR_ID[id]!).sort((a, b) => SUCCES[b]!.m - SUCCES[a]!.m || a - b);

function Member({ m, mine, onRemove }: { m: GroupMember; mine: boolean; onRemove?: (() => void) | undefined }) {
  const medals = best(m);
  return (
    <div className="membre">
      <span className="rond jeu num" aria-hidden="true">{m.progress?.level ?? 1}</span>
      <span>
        <span className="gras" style={{ display: "block", fontSize: 18, lineHeight: 1.3 }}>{m.pseudo}{mine ? " (toi)" : ""}</span>
        <span className="doux num" style={{ display: "block", fontSize: 15 }}>Niveau {m.progress?.level ?? 1}, {plural(m.progress?.points ?? 0, "point")}{m.isOwner ? ", créateur du groupe" : ""}</span>
      </span>
      {onRemove ? <button type="button" className="sombre choix" onClick={onRemove} aria-label={`Retirer ${m.pseudo} du groupe`}>Retirer</button> : <span />}
      {medals.length > 0 && <span className="petites" role="img" aria-label={`Succès : ${medals.map((n) => SUCCES[n]!.nom).join(", ")}`}>{medals.slice(0, SHOWN).map((n) => <Medal key={n} n={n} won />)}{medals.length > SHOWN && <span className="petit num" style={{ alignSelf: "center" }}>+{medals.length - SHOWN}</span>}</span>}
    </div>
  );
}

type Asked = { what: "leave" } | { what: "renew" } | { what: "delete" } | { what: "remove"; member: GroupMember } | null;

function GroupCard({ group }: { group: Group }) {
  const { me } = useApp();
  const [asked, setAsked] = useState<Asked>(null);
  const [managing, setManaging] = useState(false);
  const { busy, error, run } = useAction();
  const invite = (): void => void run(async () => {
    const done = await shareOrCopy(`Rejoins « ${group.name} » sur Premier Million. Ton code : ${showCode(group.code)}.`, invitationLink(group.code));
    if (done === "copied") game.say("Invitation copiée, tu n'as plus qu'à la coller");
  });
  const alone = group.members.length === 1;
  const QUESTIONS = {
    leave: alone ? "Tu es seul dedans : le groupe disparaîtra." : group.isOwner ? "Le plus ancien membre deviendra le créateur." : "Il te faudra le code pour revenir.",
    renew: "L'ancien code ne marchera plus. Les membres restent.",
    delete: "Le groupe disparaît pour tout le monde. Les comptes restent.",
    remove: asked?.what === "remove" ? `${asked.member.pseudo} ne verra plus ce groupe. Change aussi le code, sinon il lui permet de revenir.` : "",
  };
  const ACTIONS = { leave: "Oui, quitter", renew: "Oui, changer le code", delete: "Oui, supprimer", remove: "Oui, retirer" };
  const confirm = (): void => void run(async () => {
    if (!asked) return;
    if (asked.what === "leave") await api.leaveGroup(group.id);
    else if (asked.what === "renew") await api.renewCode(group.id);
    else if (asked.what === "delete") await api.deleteGroup(group.id);
    else await api.removeMember(group.id, asked.member.id);
    setAsked(null);
    await groups.load(true);
  });
  return (
    <article className="panneau bloc colonne" style={{ gap: 16 }}>
      <div className="entete"><h3 className="jeu t26">{group.name}</h3><span className="doux serre">{plural(group.members.length, "membre")}</span></div>
      <div className="entete" style={{ alignItems: "center", flexWrap: "wrap" }}>
        <p className="petit">Code d'invitation<br /><span className="jeu code">{showCode(group.code)}</span></p>
        <button type="button" className="or choix" onClick={invite}>Inviter un ami</button>
      </div>
      <div>{[...group.members].sort((a, b) => a.joinedAt - b.joinedAt).map((m) => <Member key={m.id} m={m} mine={m.id === me?.id} onRemove={managing && m.id !== me?.id ? () => setAsked({ what: "remove", member: m }) : undefined} />)}</div>
      {error && <p className="reponse" role="alert">{error}</p>}
      {asked ? (
        <div className="alerte" role="alert">
          <p>{QUESTIONS[asked.what]}</p>
          <div className="boutons"><button type="button" className="or lien" disabled={busy} onClick={confirm}>{ACTIONS[asked.what]}</button><button type="button" className="sombre lien" onClick={() => setAsked(null)}>Annuler</button></div>
        </div>
      ) : (
        <div className="boutons" style={{ marginTop: "auto" }}>
          {group.isOwner && <button type="button" className="sombre lien" aria-expanded={managing} onClick={() => setManaging(!managing)}>{managing ? "Terminé" : "Gérer"}</button>}
          {managing && <button type="button" className="sombre lien" onClick={() => setAsked({ what: "renew" })}>Changer le code</button>}
          {managing && <button type="button" className="sombre lien rouge" onClick={() => setAsked({ what: "delete" })}>Supprimer le groupe</button>}
          {!managing && <button type="button" className="sombre lien" onClick={() => setAsked({ what: "leave" })}>Quitter</button>}
        </div>
      )}
    </article>
  );
}

/** Sous l'île Accueil : les groupes d'amis. */
export function Groups() {
  const { list, error } = useGroups();
  const { me } = useApp();
  useEffect(() => void groups.load(), [me?.id]);
  return (
    <section>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "18px 40px", marginBottom: 28 }}>
        <div><h2 className="jeu t34" style={{ marginBottom: 8 }}>Tes groupes</h2><p className="doux">Tes amis voient ton pseudo, ton niveau et tes succès. Jamais tes montants.</p></div>
        <div className="boutons"><button type="button" className="or lien" onClick={() => game.open({ type: "newGroup" })}>Créer un groupe</button><button type="button" className="sombre lien" onClick={() => game.open({ type: "joinGroup" })}>J'ai un code</button></div>
      </div>
      {error && <div className="alerte" role="status"><p>{error}</p><button type="button" className="sombre choix" onClick={() => void groups.load(true)}>Réessayer</button></div>}
      {!list && !error && <p className="petit">Je vais chercher tes amis…</p>}
      {list?.length === 0 && <div className="panneau bloc"><p style={{ fontSize: 18, textWrap: "pretty" }}>Aucun groupe pour l'instant. Crée le tien et envoie le code à tes amis, ou entre celui qu'on t'a donné.</p></div>}
      {!!list?.length && <div className="murs">{list.map((g) => <GroupCard key={g.id} group={g} />)}</div>}
    </section>
  );
}
