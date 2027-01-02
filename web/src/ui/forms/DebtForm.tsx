import { useState } from "react";
import { BET_LENGTH, MAX_BETWEEN, type Stake } from "@shared/bets";
import { api } from "@/data/api";
import { bets } from "../betList";
import { FriendPicker, useFriends } from "../islands/friends";
import { nav } from "../nav";
import { Choices } from "../parts/Choices";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { isStake, StakePicker } from "../parts/StakePicker";
import { useAction } from "../parts/useAction";

/** Une dette sans pari : un verre avancé, un resto partagé. Si c'est l'autre qui doit, il confirme de son côté. */
export function DebtForm({ onClose }: { onClose: () => void }) {
  const { friends, loaded } = useFriends();
  const [who, setWho] = useState("");
  const [iOwe, setIOwe] = useState(0);
  const [text, setText] = useState("");
  const [stake, setStake] = useState<Stake>({ euros: 5 });
  const { busy, error, run, fail } = useAction();
  const friend = friends.find((m) => m.id === who) ?? (friends.length === 1 ? friends[0] : undefined);
  const save = (): void => {
    if (!friend) return fail("Choisis un ami");
    if (text.trim().length < 2) return fail("Dis pourquoi");
    if (!isStake(stake)) return fail("Dis ce qui est dû");
    void run(async () => {
      await bets.act(api.addDebt({ with: friend.id, iOwe: iOwe === 1, text, stake }));
      onClose();
      nav.say(iOwe ? "C'est noté" : `C'est noté, ${friend.pseudo} doit confirmer`);
    });
  };
  return (
    <Dialog title="Noter une dette" onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        {friends.length ? <FriendPicker friends={friends} value={friend?.id ?? ""} onChange={setWho} /> : <p>{loaded ? "Invite d'abord un ami dans un groupe." : "Je vais chercher tes amis…"}</p>}
        <Choices wide label="Qui doit" options={[{ value: 0, name: friend ? `${friend.pseudo} me doit` : "On me doit" }, { value: 1, name: "Je dois" }]} value={iOwe} onChange={setIOwe} />
        <StakePicker label="Combien" value={stake} max={MAX_BETWEEN} onChange={setStake} />
        <Field label="Pourquoi" value={text} onChange={setText} maxLength={BET_LENGTH} placeholder="Les courses de samedi" />
        {error && <p className="reponse" role="alert">{error}</p>}
        <button type="submit" className="or lien" disabled={busy}>{busy ? "Un instant…" : "Noter"}</button>
      </form>
    </Dialog>
  );
}
