import type { ReactNode } from "react";
import { game } from "../game";

/** La fiche d'un objet de l'île : un nom, une croix, et ce qu'il y a à savoir. */
export function Card({ title, onClose = () => game.close(), children }: { title: string; onClose?: () => void; children: ReactNode }) {
  return (
    <section className="panneau carton" aria-label={title}>
      <div className="entete"><h2 className="jeu">{title}</h2><button type="button" className="croix" aria-label="Fermer" onClick={onClose}>×</button></div>
      {children}
    </section>
  );
}

/** Une partie d'une fiche. */
export const Part = ({ title, more }: { title: string; more?: string }) => <div className="entete"><h3 className="jeu">{title}</h3>{more && <span className="petit serre">{more}</span>}</div>;
