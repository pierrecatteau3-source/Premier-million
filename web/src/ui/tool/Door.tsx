import type { ReactNode } from "react";

type Props = { title: string; children: ReactNode; step?: 1 | 2; wide?: boolean };

/** Les écrans d'avant l'appli : le compte, puis les placements. */
export function Door({ title, children, step, wide = false }: Props) {
  return (
    <main className={`o o-porte${wide ? "" : " o-milieu"}`}>
      <div>
        <div className="o-tete o-droit"><span className="o-titre">Premier Million</span>{step && <span className="o-doux num o-nw">Étape {step} sur 2</span>}</div>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}
