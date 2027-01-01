import { game } from "./game";

/** À poser sur une fiche : l'île se décale pour rester visible à côté, ou au-dessus sur un téléphone. */
export const room = (el: HTMLElement | null): (() => void) | undefined => {
  if (!el) return undefined;
  const measure = (): void => (window.innerWidth > 1080 ? game.footprint(el.offsetWidth + 20, 0) : game.footprint(0, el.offsetHeight));
  const watch = new ResizeObserver(measure);
  watch.observe(el);
  return () => {
    watch.disconnect();
    game.footprint(0, 0);
  };
};
