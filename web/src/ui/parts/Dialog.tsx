import { useEffect, useId, useRef, type ReactNode } from "react";

type Props = { title: string; onClose: () => void; children: ReactNode; wide?: boolean; roomy?: boolean };

/** Une fenêtre par-dessus l'écran. Le navigateur gère le focus et la touche Échap. `wide` : tout l'écran des îles. `roomy` : la place d'un graphique. */
export function Dialog({ title, onClose, children, wide = false, roomy = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const back = document.activeElement;
    dialog.showModal();
    /* Avec une souris, on tape tout de suite. Au doigt, on lit d'abord : pas de clavier qui saute à l'écran */
    const field = !wide && window.matchMedia("(hover: hover)").matches ? dialog.querySelector<HTMLElement>("input:not([type=file], [type=radio], [type=checkbox]), textarea") : null;
    (field ?? heading.current!).focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (back instanceof HTMLElement) back.focus({ preventScroll: true });
    };
  }, [wide]);
  return (
    <dialog ref={ref} className={`fenetre${wide ? " vaste" : roomy ? " o-ample" : ""}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="corps">
        <div className="haut">
          <h2 id={id} ref={heading} tabIndex={-1} className="jeu t28">{title}</h2>
          <button type="button" className="croix" aria-label="Fermer" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
