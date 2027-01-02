import { useState } from "react";
import { cleanCode } from "@shared/codes";
import { api } from "@/data/api";
import { keepInvitation, pendingInvitation } from "../device";
import { nav } from "../nav";
import { groups } from "../groupList";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { useAction } from "../parts/useAction";

type Props = { onClose: () => void };

export function NewGroupForm({ onClose }: Props) {
  const [name, setName] = useState("");
  const { busy, error, run, fail } = useAction();
  const save = (): void => {
    if (!name.trim()) return fail("Donne un nom au groupe");
    void run(async () => {
      await api.createGroup(name.trim());
      await groups.load(true);
      onClose();
      nav.say("Groupe créé. Envoie le code à tes amis");
    });
  };
  return (
    <Dialog title="Créer un groupe" onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Son nom" value={name} onChange={setName} maxLength={30} placeholder="Les futurs rentiers" autoFocus help="Tu recevras un code à donner à tes amis. Il leur sert aussi à s'inscrire." />
        {error && <p className="reponse" role="alert">{error}</p>}
        <button type="submit" className="or lien" disabled={busy}>{busy ? "Un instant…" : "Créer"}</button>
      </form>
    </Dialog>
  );
}

export function JoinGroupForm({ onClose }: Props) {
  const [code, setCode] = useState(pendingInvitation());
  const { busy, error, run, fail } = useAction();
  const leave = (): void => {
    keepInvitation("");
    onClose();
  };
  const join = (): void => {
    if (cleanCode(code).length < 4) return fail("Écris le code reçu, comme ABCD-EFGH");
    void run(async () => {
      await api.joinGroup(code.trim());
      await groups.load(true);
      leave();
      nav.say("Te voilà dans le groupe");
    });
  };
  return (
    <Dialog title="Rejoindre un groupe" onClose={leave}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); join(); }}>
        <Field label="Code d'invitation" value={code} onChange={setCode} maxLength={64} placeholder="ABCD-EFGH" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} autoFocus help="Les membres verront ton pseudo, ton niveau, tes succès et ton personnage. Jamais ton patrimoine." />
        {error && <p className="reponse" role="alert">{error}</p>}
        <button type="submit" className="or lien" disabled={busy}>{busy ? "Un instant…" : "Rejoindre"}</button>
      </form>
    </Dialog>
  );
}
