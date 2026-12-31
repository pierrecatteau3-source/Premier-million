import { useEffect, useState } from "react";
import { calme } from "@/engine/catalogue";

/** Un texte qui s'écrit tout seul. Rend le nombre de lettres écrites. */
export function useTyping(text: string): { count: number; speaking: boolean } {
  const [state, setState] = useState({ text, count: calme() ? text.length : 0 });
  const count = state.text === text ? state.count : calme() ? text.length : 0;
  const speaking = count < text.length;
  useEffect(() => {
    if (!speaking) return;
    const id = setTimeout(() => setState({ text, count: count + 3 }), 36);
    return () => clearTimeout(id);
  }, [text, count, speaking]);
  return { count, speaking };
}

/** La place du texte entier est prise dès le début : rien ne bouge pendant qu'il s'écrit. */
export function Typed({ text, count }: { text: string; count: number }) {
  return (
    <p className="dit">
      <span className="lu" aria-live="polite">{text}</span>
      <span aria-hidden="true">{text.slice(0, count)}<span style={{ visibility: "hidden" }}>{text.slice(count)}</span></span>
    </p>
  );
}
