import { useEffect, useRef } from "react";
import { whole } from "@/domain/format";
import { calme } from "@/engine/catalogue";

/** Le total de l'île Analyse, qui défile jusqu'à sa nouvelle valeur. */
export function Total({ value }: { value: number }) {
  const text = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const from = shown.current;
    const start = performance.now();
    const length = calme() || from === value ? 1 : 900;
    let id = 0;
    const step = (now: number): void => {
      const k = Math.min(1, Math.max(0, (now - start) / length));
      shown.current = from + (value - from) * (1 - (1 - k) ** 3);
      if (text.current) text.current.textContent = whole(shown.current);
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <><span ref={text}>{whole(shown.current)}</span>&nbsp;€</>;
}
