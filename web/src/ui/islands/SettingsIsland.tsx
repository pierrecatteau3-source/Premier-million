import { useState } from "react";
import { app, useApp } from "@/data/app";
import { giveFile, writeBackup, writeCsv } from "@/data/backup";
import { publicProgress } from "@/data/progress";
import { daysBetween, longDate, toIso } from "@/domain/dates";
import { eur } from "@/domain/format";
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
  const months = monthlySaving > 0 ? monthsUntil(goal, value, monthlySaving) : null;
  const name = goal === 1e6 ? "ton premier million" : goal === 2e6 ? "tes 2 millions" : `tes ${goalName(goal)}`;
  if (value >= goal) return { big: "Sommet", verdict: "Ton objectif est atteint.", legend: "Vise plus haut, ou profite de la vue." };
  if (months === null && monthlySaving > 0) return { big: "Encore loin", verdict: "À ce rythme, le sommet est hors de vue.", legend: "Verse plus chaque mois, ou vise un peu moins haut." };
  if (months === null) return { big: "À régler", verdict: "Dis-moi combien tu places chaque mois.", legend: "Je te dirai alors quand tu arrives au sommet." };
  const now = yearOf(view.ledger.today);
  const year = now + Math.floor((Number(view.ledger.today.slice(5, 7)) - 1 + months) / 12);
  return {
    big: birthYear ? `${year - birthYear} ans` : String(year),
    verdict: `C'est l'${birthYear ? "âge prévu" : "année prévue"} pour ${name}.`,
    legend: `Verse plus chaque mois : le moulin accélère, et ${birthYear ? "l'âge" : "l'année"} baisse.`,
  };
}

type Row = { name: string; value: string; less: string; more: string; down: false | (() => void); up: false | (() => void) };

const change = (patch: Partial<Profile>): void => app.commit((f) => ({ ...f, profile: { ...f.profile, ...patch } }));

/** Les trois réglages du profil, un cran à la fois. */
function useRows(): Record<"saving" | "goal" | "age", Row> {
  const { facts, view } = useApp();
  const p = facts.profile;
  const now = yearOf(view.ledger.today);
  const lower = [...GOALS].reverse().find((g) => g < p.goal);
  const higher = GOALS.find((g) => g > p.goal);
  const age = p.birthYear ? now - p.birthYear : 0;
  return {
    saving: { name: "Épargne chaque mois", value: eur(p.monthlySaving), less: "Épargner 50 € de moins", more: "Épargner 50 € de plus", down: p.monthlySaving > 0 && (() => change({ monthlySaving: Math.max(0, p.monthlySaving - 50) })), up: p.monthlySaving < 1_000_000 && (() => change({ monthlySaving: p.monthlySaving + 50 })) },
    goal: { name: "Objectif", value: goalName(p.goal), less: "Objectif plus petit", more: "Objectif plus grand", down: !!lower && (() => change({ goal: lower })), up: !!higher && (() => change({ goal: higher })) },
    age: { name: "Ton âge cette année", value: age ? `${age} ans` : "À remplir", less: "Un an de moins", more: "Un an de plus", down: (!age || age > 10) && (() => change({ birthYear: age ? p.birthYear + 1 : now - 30 })), up: age < 100 && (() => change({ birthYear: age ? p.birthYear - 1 : now - 30 })) },
  };
}

function Steps({ row }: { row: Row }) {
  return (
    <div className="entete" style={{ alignItems: "center" }}>
      <span><span className="doux" style={{ display: "block", fontSize: 14, lineHeight: 1.3 }}>{row.name}</span><span className="jeu num serre" style={{ display: "block", fontSize: 21, lineHeight: 1.2 }}>{row.value}</span></span>
      <span style={{ display: "flex", gap: 8 }}><button type="button" className="sombre pas jeu" disabled={!row.down} onClick={row.down || undefined} aria-label={row.less}>−</button><button type="button" className="sombre pas jeu" disabled={!row.up} onClick={row.up || undefined} aria-label={row.more}>+</button></span>
    </div>
  );
}

const FullProfile = () => <button type="button" className="sombre lien" onClick={() => game.open({ type: "profile" })}>Tout régler</button>;

/** Le moulin : l'épargne du mois le fait tourner. */
export function WindmillCard() {
  const { saving } = useRows();
  return (
    <div className="panneau fiche colonne" style={{ gap: 16 }}>
      <h2 className="jeu t21">Le moulin</h2>
      <p className="petit">Ton épargne le fait tourner. Plus tu verses, plus il va vite.</p>
      <Steps row={saving} />
      <FullProfile />
    </div>
  );
}

/** Le télescope : l'objectif, et l'âge d'arrivée. */
export function TelescopeCard() {
  const { goal, age } = useRows();
  const head = settingsHead(useApp());
  return (
    <div className="panneau fiche colonne" style={{ gap: 16 }}>
      <h2 className="jeu t21">Le télescope</h2>
      <p className="petit">Il regarde ton sommet. {head.verdict}</p>
      <Steps row={goal} />
      <Steps row={age} />
      <FullProfile />
    </div>
  );
}

/** La machine à engrenages : la qualité de l'image. */
export function EngineCard() {
  const { image } = useApp().facts.progress;
  return (
    <div className="panneau fiche">
      <h2 className="jeu t21">L'image</h2>
      <p className="petit" style={{ margin: "8px 0 14px" }}>Si l'île saccade ou si l'appareil chauffe, baisse d'un cran.</p>
      <Choices label="Qualité de l'image" options={IMAGES.map((m, i) => ({ value: i as 0 | 1 | 2, name: m.name }))} value={image} onChange={(i) => game.setImage(i)} />
      <p className="petit" style={{ marginTop: 12 }}>{IMAGES[image].text}</p>
    </div>
  );
}

/** Le coffre : les données de l'appareil, le compte, et ce que le serveur sait. */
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
          <h3 className="jeu t28">Tes données</h3>
          <p className="doux">Ton portefeuille est gardé sur cet appareil, et nulle part ailleurs. Si tu le perds sans sauvegarde, personne ne peut te le rendre.</p>
          {fragile && <div className="alerte"><p>Dans Safari, tes données peuvent être effacées après quelques jours sans visite. Mets l'appli sur ton écran d'accueil.</p><button type="button" className="or choix" onClick={() => game.open({ type: "install" })}>Voir comment</button></div>}
          {late ? <div className="alerte"><p>{since === null ? "Tu n'as encore jamais fait de sauvegarde." : `Ta dernière sauvegarde date du ${longDate(meta.lastBackup!)}.`} Range le fichier hors de cet appareil, dans iCloud par exemple.</p></div> : meta.lastBackup && <p className="petit">Dernière sauvegarde le {longDate(meta.lastBackup)}.</p>}
          {error && <p className="reponse" role="alert">{error}</p>}
          <div className="colonne" style={{ gap: 14, marginTop: "auto" }}>
            <button type="button" className={`${late ? "or" : "sombre"} lien`} disabled={busy} onClick={backup}>Faire une sauvegarde</button>
            <button type="button" className="sombre lien" onClick={() => game.open({ type: "restore" })}>Reprendre une sauvegarde</button>
            <button type="button" className="sombre lien" onClick={() => game.open({ type: "import" })}>Importer des placements</button>
            <button type="button" className="sombre lien" disabled={busy || !facts.assets.length} onClick={table}>Exporter en fichier Excel</button>
          </div>
        </div>
        <div className="panneau bloc colonne" style={{ gap: 16 }}>
          <h3 className="jeu t28">Ton compte</h3>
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
    </>
  );
}
