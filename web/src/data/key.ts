/** Le mot de passe ne quitte jamais l'appareil : on n'envoie que cette clé, longue à calculer exprès. */
const ROUNDS = 600_000;

export async function deriveKey(pseudo: string, password: string): Promise<string> {
  const encode = (s: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(s);
  const secret = await crypto.subtle.importKey("raw", encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const salt = encode(`premier-million:${pseudo.trim().normalize("NFKC").toLowerCase()}`);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS }, secret, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const MIN_PASSWORD = 10;
