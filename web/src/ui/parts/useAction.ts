import { useRef, useState } from "react";

/** Lance une action une seule fois à la fois, et garde son message d'erreur. */
export function useAction(): { busy: boolean; error: string; run: (action: () => Promise<void>) => Promise<void>; fail: (message: string) => void } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const run = async (action: () => Promise<void>): Promise<void> => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Quelque chose n'a pas marché. Réessaie.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, error, run, fail: setError };
}
