import { game } from "./game";

/** À poser sur une fiche : l'île se décale pour rester visible à côté, ou au-dessus sur un téléphone. */
export const room = (el: HTMLElement | null): (() => void) | undefined => {
  if (!el) return undefined;
  /* Sous l'orage, le titre reste à gauche : l'île ne va pas le rejoindre */
  const measure = (): void => (window.innerWidth > 1080 && el.classList.contains("cote") ? game.footprint(game.state.storm ? 0 : el.offsetWidth + 28, 0) : game.footprint(0, el.offsetHeight));
  const watch = new ResizeObserver(measure);
  watch.observe(el);
  return () => {
    watch.disconnect();
    game.footprint(0, 0);
  };
};
