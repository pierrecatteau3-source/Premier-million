import { useEffect } from "react";
import { useApp } from "@/data/app";
import { pendingInvitation } from "./device";
import { game } from "./game";
import { GameScreen } from "./GameScreen";
import { SignIn } from "./SignIn";
import { UpdateBar } from "./UpdateBar";

export function App() {
  const { phase, me } = useApp();
  /* Un ami déjà inscrit qui ouvre un lien d'invitation */
  useEffect(() => {
    if (phase === "ready" && pendingInvitation()) game.open({ type: "joinGroup" });
  }, [phase, me?.id]);
  return (
    <>
      {phase === "starting" && <div className="app porte" role="status"><p className="jeu marque">Premier Million</p></div>}
      {phase === "signedOut" && <SignIn />}
      {/* Une autre personne sur le même appareil repart d'un jeu neuf */}
      {phase === "ready" && <GameScreen key={me?.id} />}
      <UpdateBar />
    </>
  );
}
