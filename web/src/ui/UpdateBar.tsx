import { useEffect, useRef, useState } from "react";
import { registerSW } from "virtual:pwa-register";
import { app } from "@/data/app";

const CHECK_EVERY = 60 * 60_000;

/** Une nouvelle version est prête : on la propose, sans jamais couper une saisie. */
export function UpdateBar() {
  const [ready, setReady] = useState(false);
  const update = useRef<(reload?: boolean) => Promise<void>>(undefined);
  useEffect(() => {
    update.current = registerSW({
      onNeedRefresh: () => setReady(true),
      onRegisteredSW: (_url, registration) => {
        if (registration) setInterval(() => void registration.update().catch(() => {}), CHECK_EVERY);
      },
    });
  }, []);
  if (!ready) return null;
  return (
    <div className="app nouvelle" role="status">
      <span className="gras">Une nouvelle version est prête.</span>
      <button type="button" className="or choix" onClick={() => void app.settled().then(() => update.current?.(true))}>Mettre à jour</button>
      <button type="button" className="sombre choix" onClick={() => setReady(false)}>Plus tard</button>
    </div>
  );
}
