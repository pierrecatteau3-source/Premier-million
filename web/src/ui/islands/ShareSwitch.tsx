import { app, useApp } from "@/data/app";

/** Le monde d'une île dit à peu près où en est son propriétaire : chacun décide de le montrer ou non. */
export function ShareSwitch() {
  const { shares } = useApp().facts.progress;
  return (
    <label className="bascule">
      <input type="checkbox" checked={shares} onChange={(e) => app.commit((f) => ({ ...f, progress: { ...f.progress, shares: e.target.checked } }))} />
      <span>
        <b>Montrer mes drapeaux et mes trophées</b>
        <small>{shares ? "Tes amis voient ton monde et combien de drapeaux tu as plantés, donc à peu près où tu en es. Jamais ton total." : "Tes amis voient ton île sans drapeau, dans le monde de départ."}</small>
      </span>
    </label>
  );
}
