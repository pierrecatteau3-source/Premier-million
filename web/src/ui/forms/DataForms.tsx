import { useState } from "react";
import { app, newId, useApp } from "@/data/app";
import { readBackup } from "@/data/backup";
import { addTrades, fetchTrades } from "@/data/bitpanda";
import { plural } from "@/domain/format";
import type { Facts } from "@/domain/types";
import { game } from "../game";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { useAction } from "../parts/useAction";

/** Import BitPanda, d'appareil à BitPanda, sans passer par notre serveur. */
export function BitpandaForm({ onClose }: { onClose: () => void }) {
  const { view } = useApp();
  const [key, setKey] = useState("");
  const [done, setDone] = useState("");
  const { busy, error, run, fail } = useAction();
  const start = (): void => {
    if (!key.trim()) return fail("Colle d'abord ta clé");
    void run(async () => {
      const { trades, coins } = await fetchTrades(key.trim());
      let text = "";
      app.commit((f) => {
        const r = addTrades(f, trades, coins, view.ledger.today, newId);
        text = `${plural(r.added, "ordre importé", "ordres importés")}${r.known ? `, ${plural(r.known, "déjà connu", "déjà connus")}` : ""}${r.skipped ? `, ${plural(r.skipped, "laissé de côté", "laissés de côté")} (inachevé, ou pas une crypto)` : ""}.`;
        return r.facts;
      });
      setKey("");
      setDone(text);
    });
  };
  return (
    <Dialog title="Importer depuis BitPanda" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}>Sur BitPanda, crée une clé API avec une seule autorisation : « Trading (Lecture) ». Ton appareil parle directement à BitPanda : la clé n'est ni envoyée à notre serveur, ni enregistrée.</p>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); start(); }}>
        <Field label="Ta clé API" type="password" value={key} onChange={setKey} autoComplete="off" />
        <p className="petit">Les achats et les ventes de cryptos sont repris. Les dépôts, les retraits et les récompenses ne le sont pas. Tu peux relancer l'import, rien n'est compté deux fois. BitPanda ferme cet accès le 31 janvier 2027.</p>
        {error && <p className="reponse" role="alert">{error}</p>}
        {done && <p className="reponse bien" role="status">{done}</p>}
        {done ? <button type="button" className="or lien" onClick={onClose}>C'est bon</button> : <button type="submit" className="or lien" disabled={busy}>{busy ? "Lecture en cours…" : "Importer"}</button>}
      </form>
    </Dialog>
  );
}

/** Remplace tout le portefeuille par une sauvegarde. */
export function RestoreForm({ onClose }: { onClose: () => void }) {
  const { facts } = useApp();
  const [found, setFound] = useState<{ facts: Facts; savedAt: string } | null>(null);
  const { error, run, busy } = useAction();
  const open = (file: File | undefined): void => {
    setFound(null);
    if (!file) return;
    void run(async () => {
      const backup = file.size < 50_000_000 ? readBackup(await file.text()) : null;
      if (!backup) throw new Error("Ce fichier n'est pas une sauvegarde de Premier Million, ou il est abîmé.");
      setFound(backup);
    });
  };
  const restore = (): void => {
    if (!found) return;
    /* Ce qui a été gagné ici depuis la sauvegarde reste gagné */
    app.commit((now) => {
      const [a, b] = [found.facts.progress, now.progress];
      return { ...found.facts, progress: { ...a, unlocked: { ...b.unlocked, ...a.unlocked }, marks: { ...b.marks, ...a.marks }, quests: { ...b.quests, ...a.quests }, hatched: [...new Set([...a.hatched, ...b.hatched])] } };
    });
    app.setMeta({ welcomed: true });
    game.closeDialog(true);
    game.say("Ton archipel est de retour");
  };
  const mine = facts.assets.length;
  return (
    <Dialog title="Reprendre une sauvegarde" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}>Choisis le fichier que tu as gardé. Il reste sur ton appareil, il n'est pas envoyé.</p>
      <input type="file" accept="application/json,.json" aria-label="Fichier de sauvegarde" className="saisie" onChange={(e) => open(e.target.files?.[0])} disabled={busy} />
      {error && <p className="reponse" role="alert">{error}</p>}
      {found && (
        <>
          <p className="reponse bien">Sauvegarde du {new Date(found.savedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} : {plural(found.facts.assets.length, "placement")} et {plural(found.facts.movements.length, "mouvement")}.</p>
          {mine > 0 && <p className="petit">Elle remplacera {mine > 1 ? `les ${mine} placements` : "le placement"} de cet appareil. Tes succès, eux, s'additionnent.</p>}
          <button type="button" className="or lien" onClick={restore}>{mine > 0 ? "Remplacer par cette sauvegarde" : "Reprendre cette sauvegarde"}</button>
        </>
      )}
    </Dialog>
  );
}
