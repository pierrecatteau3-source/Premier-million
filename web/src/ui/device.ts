import { cleanCode, showCode } from "@shared/codes";

/** Un iPhone ou un iPad. L'iPad se fait passer pour un Mac, mais un Mac n'a pas d'écran tactile. */
export const isIos = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** L'appli est ouverte depuis l'écran d'accueil, pas dans un onglet. */
export const isInstalled = (): boolean => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Le code d'un lien d'invitation. Il est après le « # » : le navigateur ne l'envoie jamais au serveur en ouvrant la page. */
let invitation = "";
export function readInvitation(): void {
  const code = cleanCode(decodeURIComponent(/^#rejoindre=(.+)$/.exec(location.hash)?.[1] ?? ""));
  if (!location.hash) return;
  invitation = code ? showCode(code.slice(0, 64)) : "";
  history.replaceState(null, "", location.pathname);
}
export const pendingInvitation = (): string => invitation;
export const keepInvitation = (code: string): void => void (invitation = code);
export const invitationLink = (code: string): string => `${location.origin}/#rejoindre=${showCode(code)}`;

/** Partage un texte, ou le copie si l'appareil ne sait pas partager. Renvoie ce qui s'est passé. */
export async function shareOrCopy(text: string, url: string): Promise<"shared" | "copied" | "stopped"> {
  if (matchMedia("(pointer: coarse)").matches && navigator.share) {
    try {
      await navigator.share({ text, url });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "stopped";
    }
  }
  await navigator.clipboard.writeText(`${text} ${url}`);
  return "copied";
}
