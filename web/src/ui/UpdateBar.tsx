import { useEffect, useRef, useState } from "react";
import { registerSW } from "virtual:pwa-register";
import happy from "@/assets/pio-joie.webp";
import { app } from "@/data/app";
import { useNav } from "./nav";

const CHECK_EVERY = 60 * 60_000;

/** Une nouvelle version est prête : on la propose, sans jamais couper une saisie, un film ou une fête. */
export function UpdateBar() {
  const { busy } = useNav();
  const [ready, setReady] = useState(false);
  const [installing, setInstalling] = useState(false);
  const update = useRef<(reload?: boolean) => Promise<void>>(undefined);
  useEffect(() => {
    update.current = registerSW({
      onNeedRefresh: () => setReady(true),
      onRegisteredSW: (_url, registration) => {
        if (registration) setInterval(() => void registration.update().catch(() => {}), CHECK_EVERY);
      },
    });
  }, []);
  if (!ready || busy) return null;
  const install = (): void => {
    setInstalling(true);
    void app.settled().then(() => update.current?.(true));
  };
  return (
    <div className="app nouvelle" role="status">
      <img className="portrait" src={happy} alt="" />
      <div>
        <p className="jeu t21">Nouvelle version</p>
        <p className="petit">Elle s'installe en un instant. Tes données restent là.</p>
      </div>
      <div className="paire serree">
        <button type="button" className="sombre lien" disabled={installing} onClick={() => setReady(false)}>Plus tard</button>
        <button type="button" className="or lien" disabled={installing} onClick={install}>{installing ? "Un instant…" : "Mettre à jour"}</button>
      </div>
    </div>
  );
}
