import { useEffect, useRef } from "react";
import { game, useGame } from "../game";

/** Le bord de l'écran, et la place sous la bulle pour sa pointe. */
const EDGE = 12, TAIL = 14;

/** La bulle de Pio : elle le suit, et dit autre chose quand on la touche. */
export function Bubble() {
  const { talk, panel } = useGame();
  return talk ? <Speech line={talk.lines[talk.i]!} covered={!!panel} /> : null;
}

function Speech({ line, covered }: { line: string; covered: boolean }) {
  const balloon = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let frame = 0;
    const follow = (): void => {
      frame = requestAnimationFrame(follow);
      const [el, view, head] = [balloon.current, game.view.current, game.head()];
      if (!el || !view) return;
      const [w, h, half] = [view.clientWidth, view.clientHeight, el.offsetWidth / 2];
      const at = head ?? { x: w / 2, y: h * 0.72, aside: false };
      /* Sur le ring, elle se décale pour laisser voir l'adversaire. À droite, elle s'arrête avant la fiche */
      const side = document.querySelector<HTMLElement>(".cote");
      const right = side && window.innerWidth > 1080 ? side.offsetWidth + 44 : EDGE;
      const left = Math.max(EDGE, Math.min(w - right - half * 2, at.x - half - (at.aside ? half * 0.62 : 0)));
      el.style.transform = `translate(${left.toFixed(1)}px,${Math.max(EDGE, Math.min(h - 150, at.y) - el.offsetHeight - TAIL).toFixed(1)}px)`;
      el.style.setProperty("--pointe", `${Math.max(24, Math.min(half * 2 - 24, at.x - left)).toFixed(1)}px`);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <button type="button" ref={balloon} className={`bulle${covered ? " couverte" : ""}`} onClick={() => game.chat()} aria-live="polite"><span key={line}>{line}</span></button>;
}
