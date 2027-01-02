import { push, usePush } from "@/data/push";
import { isInstalled, isIos } from "../device";
import { nav } from "../nav";
import { useAction } from "./useAction";

/** Propose les notifications là où elles servent. Rien si elles sont déjà là, ou si cet appareil ne sait pas faire. */
export function NotifyOffer({ text, className }: { text: string; className: string }) {
  const state = usePush();
  const { busy, error, run } = useAction();
  /* Sur iPhone, elles n'existent que pour l'appli posée sur l'écran d'accueil */
  const install = state === "none" && isIos() && !isInstalled();
  if (state !== "off" && !install) return null;
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => (install ? nav.open({ type: "install" }) : void run(() => push.enable()))}>{text}</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
