import { useEffect, useState } from "react";
import type { AdminUser, BrokerRequest } from "@shared/api";
import { showCode } from "@shared/codes";
import { api } from "@/data/api";
import { app, useApp } from "@/data/app";
import { MIN_PASSWORD } from "@/data/key";
import { nav } from "../nav";
import { InstallGuide } from "../InstallGuide";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { useAction } from "../parts/useAction";

type Props = { onClose: () => void };

export function PasswordForm({ onClose }: Props) {
  const [old, setOld] = useState("");
  const [next, setNext] = useState("");
  const { busy, error, run, fail } = useAction();
  const save = (): void => {
    if (!old) return fail("Écris ton mot de passe actuel");
    if (next.length < MIN_PASSWORD) return fail(`Le nouveau doit faire au moins ${MIN_PASSWORD} caractères`);
    void run(async () => {
      await app.changePassword(old, next);
      onClose();
      nav.say("Mot de passe changé");
    });
  };
  return (
    <Dialog title="Changer de mot de passe" onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Mot de passe actuel" type="password" autoComplete="current-password" value={old} onChange={setOld} />
        <Field label="Nouveau mot de passe" type="password" autoComplete="new-password" value={next} onChange={setNext} help={`${MIN_PASSWORD} caractères ou plus. Tes autres appareils seront déconnectés.`} />
        {error && <p className="reponse" role="alert">{error}</p>}
        <button type="submit" className="or lien" disabled={busy}>{busy ? "Un instant…" : "Changer"}</button>
      </form>
    </Dialog>
  );
}

export function DeleteAccountForm({ onClose }: Props) {
  const [password, setPassword] = useState("");
  const { busy, error, run, fail } = useAction();
  const remove = (): void => {
    if (!password) return fail("Écris ton mot de passe pour confirmer");
    void run(() => app.deleteAccount(password));
  };
  return (
    <Dialog title="Supprimer ton compte" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}>Ton pseudo, ton niveau et tes succès disparaissent du serveur et de tes groupes. Ton portefeuille disparaît de cet appareil. Rien ne peut être récupéré, sauf si tu as gardé une sauvegarde.</p>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); remove(); }}>
        <Field label="Ton mot de passe" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
        {error && <p className="reponse" role="alert">{error}</p>}
        <button type="submit" className="sombre lien rouge" disabled={busy}>{busy ? "Suppression…" : "Tout supprimer pour toujours"}</button>
      </form>
    </Dialog>
  );
}

/** Pour l'administrateur : un code quand un ami a oublié son mot de passe, et les courtiers demandés. */
export function AdminForm({ onClose }: Props) {
  const { me } = useApp();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [brokers, setBrokers] = useState<BrokerRequest[]>([]);
  const [given, setGiven] = useState<{ pseudo: string; code: string } | null>(null);
  const { busy, error, run } = useAction();
  useEffect(() => void run(async () => {
    const [everyone, wanted] = await Promise.all([api.users(), api.brokers()]);
    setUsers(everyone);
    setBrokers(wanted);
  }), []);
  return (
    <Dialog title="Les comptes" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}>Un ami a oublié son mot de passe ? Donne-lui un code. Il marche une fois, pendant 24 heures. Son mot de passe actuel reste valable tant qu'il ne l'a pas utilisé.</p>
      {given && <p className="reponse bien" role="status">Le code de {given.pseudo} :<br /><span className="jeu code">{showCode(given.code)}</span></p>}
      {error && <p className="reponse" role="alert">{error}</p>}
      <div>
        {users?.map((u) => (
          <div key={u.id} className="rang" style={{ padding: "10px 0" }}>
            <span style={{ flex: "1 1 auto" }} className="gras">{u.pseudo}</span>
            {u.id === me?.id ? <span className="doux">C'est toi</span> : <button type="button" className="sombre choix" disabled={busy} onClick={() => void run(async () => setGiven({ pseudo: u.pseudo, code: (await api.resetCode(u.id)).code }))}>Donner un code</button>}
          </div>
        ))}
        {!users && !error && <p className="petit">Un instant…</p>}
      </div>
      {brokers.length > 0 && <p className="petit">Courtiers demandés : {brokers.map((b) => (b.count > 1 ? `${b.name} (${b.count})` : b.name)).join(", ")}.</p>}
    </Dialog>
  );
}

export function InstallForm({ onClose }: Props) {
  return (
    <Dialog title="Mettre l'appli sur ton écran" onClose={onClose}>
      <InstallGuide />
      <p className="petit">L'appli installée a son propre coffre. Si tu as déjà noté des placements ici, fais une sauvegarde d'abord, puis reprends-la dans l'appli.</p>
    </Dialog>
  );
}
