import { useState } from "react";
import { pseudoSchema } from "@shared/api";
import { cleanCode, showCode } from "@shared/codes";
import { app, useApp } from "@/data/app";
import { MIN_PASSWORD } from "@/data/key";
import { isInstalled, isIos, keepInvitation, pendingInvitation } from "./device";
import { InstallGuide } from "./InstallGuide";
import { Field } from "./parts/Field";
import { useAction } from "./parts/useAction";

type Mode = "login" | "signup" | "reset";
const WORDS: Record<Mode, { title: string; button: string; busy: string }> = {
  login: { title: "Content de te revoir", button: "Entrer", busy: "J'ouvre la porte…" },
  signup: { title: "Crée ton archipel", button: "Créer mon compte", busy: "Je prépare tes îles…" },
  reset: { title: "Nouveau mot de passe", button: "Changer et entrer", busy: "Je change la serrure…" },
};

/** La porte d'entrée : se connecter, s'inscrire avec un code, ou changer un mot de passe oublié. */
export function SignIn() {
  const { offline } = useApp();
  const [invited] = useState(pendingInvitation);
  const [mode, setMode] = useState<Mode>(invited ? "signup" : "login");
  const [pseudo, setPseudo] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(invited);
  const [tried, setTried] = useState(false);
  /* Sur iPhone, l'appli de l'écran d'accueil et Safari ne partagent pas leurs données : on installe d'abord */
  const [installing, setInstalling] = useState(isIos() && !isInstalled());
  const { busy, error, run } = useAction();

  if (installing)
    return (
      <Door title="D'abord, installe l'appli">
        <p className="petit">Tes montants sont gardés dans l'appli elle-même. Safari peut les effacer après quelques jours sans visite, pas l'appli de ton écran d'accueil.</p>
        <InstallGuide />
        {invited && <p className="petit">Note ton code d'invitation, l'appli te le demandera :<br /><span className="jeu code">{invited}</span></p>}
        <button type="button" className="sombre lien" onClick={() => setInstalling(false)}>Continuer quand même ici</button>
      </Door>
    );

  const parsed = pseudoSchema.safeParse(pseudo);
  const faults = {
    pseudo: parsed.success ? "" : "Entre 3 et 20 lettres ou chiffres, sans espace",
    password: mode === "login" ? (password ? "" : "Écris ton mot de passe") : password.length < MIN_PASSWORD ? `Au moins ${MIN_PASSWORD} caractères` : "",
    code: mode === "login" || cleanCode(code).length >= 4 ? "" : mode === "signup" ? "Demande un code à un ami déjà inscrit" : "Demande un code à l'administrateur",
  };
  const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;
  const enter = (): void => {
    if (Object.values(faults).some(Boolean) || !parsed.success) return setTried(true);
    void run(async () => {
      if (mode !== "signup") return mode === "login" ? app.login(parsed.data, password) : app.reset(parsed.data, password, code.trim());
      /* L'inscription fait entrer dans le groupe : il ne faut pas le reproposer une fois dans le jeu */
      keepInvitation("");
      try {
        await app.signup(parsed.data, password, code.trim());
      } catch (e) {
        keepInvitation(invited);
        throw e;
      }
    });
  };
  const change = (next: Mode): void => {
    setMode(next);
    setTried(false);
    if (next !== mode) setCode(next === "signup" ? invited : "");
  };
  const words = WORDS[mode];
  return (
    <Door title={words.title}>
      {offline && <p className="reponse" role="status">Pas de réseau. Il en faut pour se connecter la première fois.</p>}
      <form noValidate onSubmit={(e) => { e.preventDefault(); enter(); }}>
        <Field label="Pseudo" value={pseudo} onChange={setPseudo} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} error={show("pseudo")} help={mode === "signup" ? "C'est le nom que tes amis verront." : undefined} />
        <Field label={mode === "reset" ? "Nouveau mot de passe" : "Mot de passe"} type="password" value={password} onChange={setPassword} autoComplete={mode === "login" ? "current-password" : "new-password"} error={show("password")} help={mode === "login" ? undefined : `${MIN_PASSWORD} caractères ou plus. Il ne quitte pas ton appareil.`} />
        {mode !== "login" && <Field label={mode === "signup" ? "Code d'invitation" : "Code reçu"} value={code} onChange={setCode} onBlur={() => mode === "signup" && /^[a-z0-9]{8}$/i.test(cleanCode(code)) && setCode(showCode(cleanCode(code)))} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={64} error={show("code")} help={mode === "signup" ? "Celui du groupe d'un ami. Tu le rejoins en même temps." : "Il marche une seule fois, pendant 24 heures."} />}
        {error && <p className="reponse" role="alert">{error}</p>}
        <button type="submit" className="or lien" disabled={busy}>{busy ? words.busy : words.button}</button>
      </form>
      <div className="boutons" style={{ justifyContent: "center" }}>
        {mode !== "login" && <button type="button" className="sombre lien" onClick={() => change("login")}>J'ai déjà un compte</button>}
        {mode === "login" && <button type="button" className="sombre lien" onClick={() => change("signup")}>Créer un compte</button>}
        {mode === "login" && <button type="button" className="sombre lien" onClick={() => change("reset")}>Mot de passe oublié</button>}
      </div>
    </Door>
  );
}

function Door({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="app porte">
      <div style={{ width: "min(460px, 100%)" }}>
        <h1 className="jeu marque">Premier Million</h1>
        <section className="panneau bloc colonne" style={{ gap: 18 }}>
          <h2 className="jeu t28">{title}</h2>
          {children}
        </section>
      </div>
    </main>
  );
}
