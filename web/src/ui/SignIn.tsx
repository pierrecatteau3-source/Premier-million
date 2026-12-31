import { useState } from "react";
import { pseudoSchema } from "@shared/api";
import { cleanCode, showCode } from "@shared/codes";
import { app, useApp } from "@/data/app";
import { MIN_PASSWORD } from "@/data/key";
import { isInstalled, isIos, keepInvitation, pendingInvitation } from "./device";
import { InstallGuide } from "./InstallGuide";
import { Field } from "./parts/Field";
import { useAction } from "./parts/useAction";
import { Door } from "./tool/Door";
import { Icon, ICONS } from "./tool/Icon";

type Mode = "login" | "signup" | "reset";
const WORDS: Record<Mode, { title: string; button: string; busy: string }> = {
  login: { title: "Content de te revoir", button: "Entrer", busy: "Un instant…" },
  signup: { title: "Crée ton compte", button: "Continuer", busy: "Un instant…" },
  reset: { title: "Nouveau mot de passe", button: "Changer et entrer", busy: "Un instant…" },
};

/** La porte d'entrée : se connecter, s'inscrire avec une invitation, ou changer un mot de passe oublié. */
export function SignIn() {
  const { offline } = useApp();
  const [invited] = useState(pendingInvitation);
  const [mode, setMode] = useState<Mode>(invited ? "signup" : "login");
  const [pseudo, setPseudo] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(invited);
  const [tried, setTried] = useState(false);
  /* Le lien d'invitation porte le code : on ne le montre que s'il a été refusé */
  const [typing, setTyping] = useState(!invited);
  /* Sur iPhone, l'appli de l'écran d'accueil et Safari ne partagent pas leurs données : on installe d'abord */
  const [installing, setInstalling] = useState(isIos() && !isInstalled());
  const { busy, error, run } = useAction();

  if (installing)
    return (
      <Door title="D'abord, installe l'appli">
        <p className="o-doux">Tes montants sont gardés dans l'appli elle-même. Safari peut les effacer après quelques jours sans visite, pas l'appli de ton écran d'accueil.</p>
        <InstallGuide />
        {invited && <p className="o-doux">Note ton code d'invitation, l'appli te le demandera :<br /><span className="code o-fort">{invited}</span></p>}
        <button type="button" className="o-bt o-pale o-grand" onClick={() => setInstalling(false)}>Continuer quand même ici</button>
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
        setTyping(true);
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
  const signup = mode === "signup";
  return (
    <Door title={words.title} {...(signup ? { step: 1 } : {})}>
      {offline && <p className="o-mot-doux" role="status">Pas de réseau. Il en faut pour se connecter la première fois.</p>}
      <form noValidate onSubmit={(e) => { e.preventDefault(); enter(); }}>
        <Field label="Pseudo" value={pseudo} onChange={setPseudo} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} placeholder={signup ? "Celui que tes amis verront" : undefined} error={show("pseudo")} />
        <Field label={mode === "reset" ? "Nouveau mot de passe" : "Mot de passe"} type="password" value={password} onChange={setPassword} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder={mode === "login" ? undefined : `${MIN_PASSWORD} caractères ou plus`} error={show("password")} />
        {mode === "reset" && <Field label="Code reçu" value={code} onChange={setCode} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={64} error={show("code")} help="Il marche une seule fois, pendant 24 heures." />}
        {signup && (typing
          ? <Field label="Code d'invitation" value={code} onChange={setCode} onBlur={() => /^[a-z0-9]{8}$/i.test(cleanCode(code)) && setCode(showCode(cleanCode(code)))} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={64} placeholder="Celui d'un ami déjà inscrit" error={show("code")} />
          : <p className="o-doux" style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="o-gain" style={{ display: "flex" }}><Icon d={ICONS.check} size={18} width={2.6} /></span>Invitation acceptée. Aucun code à taper.</p>)}
        {error && <p className="o-perte" role="alert">{error}</p>}
        <button type="submit" className="o-bt o-or o-grand" style={{ marginTop: 6 }} disabled={busy}>{busy ? words.busy : words.button}</button>
      </form>
      <div className="o-boutons" style={{ justifyContent: "center", marginTop: -10 }}>
        {mode !== "login" && <button type="button" className="o-bt o-jaune" onClick={() => change("login")}>J'ai déjà un compte</button>}
        {mode === "login" && <button type="button" className="o-bt o-jaune" onClick={() => change("signup")}>Créer un compte</button>}
        {mode === "login" && <button type="button" className="o-bt o-jaune" onClick={() => change("reset")}>Mot de passe oublié</button>}
      </div>
    </Door>
  );
}
