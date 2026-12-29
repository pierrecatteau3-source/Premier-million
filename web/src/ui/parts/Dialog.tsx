import { useEffect, useId, useRef, type ReactNode } from "react";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** Une fenêtre par-dessus l'île. Le navigateur gère le focus et la touche Échap. */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const back = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (back instanceof HTMLElement) back.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog ref={ref} className="fenetre" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="corps">
        <div className="haut">
          <h2 id={id} className="jeu t28">{title}</h2>
          <button type="button" className="croix" aria-label="Fermer" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
