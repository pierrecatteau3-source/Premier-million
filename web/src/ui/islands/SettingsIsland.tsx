import { useState } from "react";
import { app, useApp } from "@/data/app";
import { giveFile, writeBackup, writeCsv } from "@/data/backup";
import { publicProgress } from "@/data/progress";
import { daysBetween, longDate, toIso } from "@/domain/dates";
import { eur, plural } from "@/domain/format";
import type { Profile } from "@/domain/types";
import { monthsUntil } from "@/domain/analysis";
import { isInstalled, isIos } from "../device";
import { GOALS } from "../forms/ProfileForm";
import { game } from "../game";
import { Choices } from "../parts/Choices";
import { useAction } from "../parts/useAction";
import { IMAGES } from "../Stage";
import { goalName } from "../words";

const BACKUP_EVERY = 30;
const yearOf = (iso: string): number => Number(iso.slice(0, 4));

export function settingsHead({ facts, view }: ReturnType<typeof useApp>): { big: string; verdict: string; legend: string } {
  const { goal, monthlySaving, birthYear } = facts.profile;
  const { value } = view.context;
  const months = monthsUntil(goal, value, monthlySaving);
  const name = goal === 1e6 ? "ton premier million" : goal === 2e6 ? "tes 2 millions" : `tes ${goalName(goal)}`;
  if (value >= goal) return { big: "Sommet", verdict: "Ton objectif est atteint.", legend: "Vise plus haut, ou profite de la vue." };
  if (months === null) return { big: "À régler", verdict: "Dis-moi combien tu places chaque mois.", legend: "Je te dirai alors quand tu arrives au sommet." };
  const now = yearOf(view.ledger.today);
  const year = now + Math.floor((Number(view.ledger.today.slice(5, 7)) - 1 + months) / 12);
  return {
    big: birthYear ? `${year - birthYear} ans` : String(year),
    verdict: `C'est l'${birthYear ? "âge prévu" : "année prévue"} pour ${name}.`,
    legend: `Verse plus chaque mois : le moulin accélère, et ${birthYear ? "l'âge" : "l'année"} baisse.`,
  };
}

/** Réglages : le profil en trois boutons, et la qualité de l'image. */
export function SettingsIsland() {
  const { facts, view } = useApp();
  const p = facts.profile;
  const now = yearOf(view.ledger.today);
  const change = (patch: Partial<Profile>, setting: number): void => {
    app.commit((f) => ({ ...f, profile: { ...f.profile, ...patch } }));
    game.touch(setting);
  };
  const lower = [...GOALS].reverse().find((g) => g < p.goal);
  const higher = GOALS.find((g) => g > p.goal);
  const age = p.birthYear ? now - p.birthYear : 0;
  const rows = [
    { name: "Épargne chaque mois", value: eur(p.monthlySaving), less: "Épargner 50 € de moins", more: "Épargner 50 € de plus", down: p.monthlySaving > 0 && (() => change({ monthlySaving: Math.max(0, p.monthlySaving - 50) }, 0)), up: p.monthlySaving < 1_000_000 && (() => change({ monthlySaving: p.monthlySaving + 50 }, 0)) },
    { name: "Objectif", value: goalName(p.goal), less: "Objectif plus petit", more: "Objectif plus grand", down: !!lower && (() => change({ goal: lower }, 1)), up: !!higher && (() => change({ goal: higher }, 1)) },
    { name: "Ton âge cette année", value: age ? `${age} ans` : "À remplir", less: "Un an de moins", more: "Un an de plus", down: (!age || age > 10) && (() => change({ birthYear: age ? p.birthYear + 1 : now - 30 }, 0)), up: age < 100 && (() => change({ birthYear: age ? p.birthYear - 1 : now - 30 }, 0)) },
  ];
  return (
    <div className="cote">
      <div className="panneau fiche">
        <h2 className="jeu t21">Ton profil</h2>
        <div className="colonne" style={{ gap: 14, margin: "14px 0 18px" }}>
          {rows.map((r) => (
            <div key={r.name} className="entete" style={{ alignItems: "center" }}>
              <span><span className="doux" style={{ display: "block", fontSize: 14, lineHeight: 1.3 }}>{r.name}</span><span className="jeu num serre" style={{ display: "block", fontSize: 21, lineHeight: 1.2 }}>{r.value}</span></span>
              <span style={{ display: "flex", gap: 8 }}><button type="button" className="sombre pas jeu" disabled={!r.down} onClick={r.down || undefined} aria-label={r.less}>−</button><button type="button" className="sombre pas jeu" disabled={!r.up} onClick={r.up || undefined} aria-label={r.more}>+</button></span>
            </div>
          ))}
        </div>
        <button type="button" className="sombre lien" onClick={() => game.open({ type: "profile" })}>Tout régler</button>
      </div>
      <div className="panneau fiche">
        <h2 className="jeu t21" style={{ marginBottom: 14 }}>Image</h2>
        <Choices label="Qualité de l'image" options={IMAGES.map((m, i) => ({ value: i as 0 | 1 | 2, name: m.name }))} value={facts.progress.image} onChange={(i) => game.setImage(i)} />
        <p className="petit" style={{ marginTop: 12 }}>{IMAGES[facts.progress.image].text}</p>
      </div>
    </div>
  );
}

/** Sous l'île : les données de l'appareil, le compte, et ce que le serveur sait. */
export function SettingsDetails() {
  const { facts, view, meta, me } = useApp();
  const today = view.ledger.today;
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const since = meta.lastBackup ? daysBetween(meta.lastBackup, today) : null;
  const late = facts.movements.length > 0 && (since === null || since > BACKUP_EVERY);
  const fragile = isIos() && !isInstalled();
  const backup = (): void => void run(async () => {
    if (await giveFile(`premier-million-${today}.json`, writeBackup(facts), "application/json")) app.setMeta({ lastBackup: today });
  });
  const table = (): void => void run(async () => void (await giveFile(`premier-million-${today}.csv`, writeCsv(facts, view.context.holdings), "text/csv")));
  const sent = publicProgress(facts, view);
  return (
    <>
      <section className="deux">
        <div className="panneau bloc colonne" style={{ gap: 16 }}>
          <h2 className="jeu t28">Tes données</h2>
          <p className="doux">Ton portefeuille est gardé sur cet appareil, et nulle part ailleurs. Si tu le perds sans sauvegarde, personne ne peut te le rendre.</p>
          {fragile && <div className="alerte"><p>Dans Safari, tes données peuvent être effacées après quelques jours sans visite. Mets l'appli sur ton écran d'accueil.</p><button type="button" className="or choix" onClick={() => game.open({ type: "install" })}>Voir comment</button></div>}
          {late ? <div className="alerte"><p>{since === null ? "Tu n'as encore jamais fait de sauvegarde." : `Ta dernière sauvegarde date du ${longDate(meta.lastBackup!)}.`} Range le fichier hors de cet appareil, dans iCloud par exemple.</p></div> : meta.lastBackup && <p className="petit">Dernière sauvegarde le {longDate(meta.lastBackup)}.</p>}
          {error && <p className="reponse" role="alert">{error}</p>}
          <div className="colonne" style={{ gap: 14, marginTop: "auto" }}>
            <button type="button" className={`${late ? "or" : "sombre"} lien`} disabled={busy} onClick={backup}>Faire une sauvegarde</button>
            <button type="button" className="sombre lien" onClick={() => game.open({ type: "restore" })}>Reprendre une sauvegarde</button>
            <button type="button" className="sombre lien" onClick={() => game.open({ type: "bitpanda" })}>Importer depuis BitPanda</button>
            <button type="button" className="sombre lien" disabled={busy || !facts.assets.length} onClick={table}>Exporter en fichier Excel</button>
          </div>
        </div>
        <div className="panneau bloc colonne" style={{ gap: 16 }}>
          <h2 className="jeu t28">Ton compte</h2>
          <p className="doux">Tu es connecté en tant que <b style={{ color: "#f5ead0" }}>{me?.pseudo}</b>. Voilà ce que le serveur garde sur toi :</p>
          <div className="fil-de-lignes" style={{ marginTop: 0 }}>
            <div><span>Ton pseudo</span><span className="gras">{me?.pseudo}</span></div>
            <div><span>Ton niveau</span><span className="gras num">{sent.level}</span></div>
            <div><span>Tes points</span><span className="gras num">{sent.points}</span></div>
            <div><span>Tes succès visibles</span><span className="gras num">{sent.achievements.length}</span></div>
            <div><span>Tes groupes</span><span className="gras">Leurs noms et leurs membres</span></div>
            <div><span>Ton inscription</span><span className="gras">{me ? longDate(toIso(new Date(me.createdAt))) : ""}</span></div>
            <div><span>Ton mot de passe</span><span className="gras">Seulement son empreinte</span></div>
          </div>
          <p className="petit">Il voit aussi passer le nom des placements dont tu demandes le cours, le temps de répondre. Il ne les note pas avec ton nom, et ne connaît jamais tes quantités. Les succès qui trahiraient un montant restent ici.</p>
          <div className="colonne" style={{ gap: 14, marginTop: "auto" }}>
            {me?.isAdmin && <button type="button" className="sombre lien" onClick={() => game.open({ type: "admin" })}>Aider un ami à revenir</button>}
            {!isInstalled() && <button type="button" className="sombre lien" onClick={() => game.open({ type: "install" })}>Mettre l'appli sur ton écran</button>}
            <button type="button" className="sombre lien" onClick={() => game.open({ type: "password" })}>Changer de mot de passe</button>
            <button type="button" className="sombre lien" disabled={busy} onClick={() => (sure ? void run(() => app.logout()) : setSure(true))}>{sure ? "Oui, me déconnecter" : "Me déconnecter"}</button>
            {sure && <p className="petit">Ton portefeuille reste sur cet appareil, et tu le retrouveras en te reconnectant.</p>}
            <button type="button" className="sombre lien rouge" onClick={() => game.open({ type: "deleteAccount" })}>Supprimer mon compte</button>
          </div>
        </div>
      </section>
      <section className="panneau bloc" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "14px 28px" }}>
        <div><h2 className="jeu t28" style={{ marginBottom: 8 }}>Ton journal</h2><p className="doux">{facts.decisions.length ? `${plural(facts.decisions.length, "décision notée", "décisions notées")}. Relis-les six mois après.` : "Note pourquoi tu achètes ou tu attends. Tu reliras ça dans six mois."}</p></div>
        <button type="button" className="or choix" onClick={() => game.touch(3)}>Ouvrir le livre</button>
      </section>
    </>
  );
}
