import { useEffect } from "react";
import { useApp } from "@/data/app";
import { pendingInvitation } from "./device";
import { nav } from "./nav";
import { Shell } from "./Shell";
import { SignIn } from "./SignIn";
import { UpdateBar } from "./UpdateBar";

export function App() {
  const { phase, me } = useApp();
  /* Un ami déjà inscrit qui ouvre un lien d'invitation */
  useEffect(() => {
    if (phase === "ready" && pendingInvitation()) nav.open({ type: "joinGroup" });
  }, [phase, me?.id]);
  return (
    <>
      {phase === "starting" && <div className="o o-porte o-milieu" role="status"><p className="o-titre">Premier Million</p></div>}
      {phase === "signedOut" && <SignIn />}
      {/* Une autre personne sur le même appareil repart d'un écran neuf */}
      {phase === "ready" && <Shell key={me?.id} />}
      <UpdateBar />
    </>
  );
}
