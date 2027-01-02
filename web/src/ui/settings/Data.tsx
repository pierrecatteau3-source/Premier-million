import { app, useApp } from "@/data/app";
import { giveFile, writeBackup, writeCsv } from "@/data/backup";
import type { Meta } from "@/data/vault";
import { daysBetween } from "@/domain/dates";
import { isInstalled, isIos } from "../device";
import { IMAGES, nav, saveImage } from "../nav";
import { Choices } from "../parts/Choices";
import { useAction } from "../parts/useAction";
import { shortDate } from "../words";

const BACKUP_EVERY = 30;
const OPENINGS: { value: Meta["opensOn"]; name: string }[] = [{ value: "analyse", name: "Analyse" }, { value: "islands", name: "Mes îles" }];
const QUALITIES = IMAGES.map((m, i) => ({ value: i as 0 | 1 | 2, name: m.name }));

/** Les placements ne vivent que sur cet appareil : les garder ailleurs, les reprendre, les sortir. */
export function Data() {
  const { facts, view, meta } = useApp();
  const { today } = view.ledger;
  const { busy, error, run } = useAction();
  const late = facts.movements.length > 0 && (!meta.lastBackup || daysBetween(meta.lastBackup, today) > BACKUP_EVERY);
  const backup = (): void => void run(async () => {
    if (!(await giveFile(`premier-million-${today}.json`, writeBackup(facts), "application/json"))) return;
    app.setMeta({ lastBackup: today });
    nav.say("Sauvegarde prête, garde-la ailleurs");
  });
  const table = (): void => void run(async () => void (await giveFile(`premier-million-${today}.csv`, writeCsv(facts, view.context.holdings), "text/csv")));
  return (
    <section className="o-bloc">
      <h2 style={{ marginBottom: 6 }}>Données</h2>
      <p className="o-doux" style={{ textWrap: "pretty" }}>Tes montants restent sur cet appareil. <span style={late ? { color: "#ffd27a" } : undefined}>Dernière sauvegarde : {meta.lastBackup ? shortDate(meta.lastBackup) : "jamais"}.</span></p>
      {isIos() && !isInstalled() && (
        <div className="o-mot-doux" style={{ marginTop: 14 }}>
          <p>Safari peut effacer tes données après quelques jours sans visite. Mets l'appli sur ton écran d'accueil.</p>
          <button type="button" className="o-lien" onClick={() => nav.open({ type: "install" })}>Voir comment</button>
        </div>
      )}
      <div className="o-boutons" style={{ marginTop: 14 }}>
        <button type="button" className="o-bt o-or" disabled={busy} onClick={backup}>Sauvegarder</button>
        <button type="button" className="o-bt o-pale" onClick={() => nav.open({ type: "restore" })}>Reprendre</button>
        <button type="button" className="o-bt o-pale" disabled={busy || !facts.assets.length} onClick={table}>Exporter en Excel</button>
      </div>
      {error && <p className="o-perte" style={{ marginTop: 10 }} role="alert">{error}</p>}
      <div className="o-ligne" style={{ marginTop: 14, borderTop: "1px solid #2c2014", flexWrap: "wrap" }}><span>L'appli s'ouvre sur</span><Choices label="L'appli s'ouvre sur" options={OPENINGS} value={meta.opensOn} onChange={(opensOn) => app.setMeta({ opensOn })} /></div>
      <div className="o-ligne" style={{ flexWrap: "wrap" }}><span>Image des îles</span><Choices label="Image des îles" options={QUALITIES} value={facts.progress.image} onChange={saveImage} /></div>
      <p className="o-doux o-petit" style={{ marginTop: 14, textWrap: "pretty" }}>Le serveur garde ton pseudo, ton niveau, tes points, tes succès, ton personnage et tes groupes. Tes défis, ce que vous vous devez entre amis, et le jour de ton versement aussi. Le nombre de tes drapeaux, si tu le montres à tes amis. Jamais ton patrimoine.</p>
    </section>
  );
}
