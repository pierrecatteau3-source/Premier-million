import type { ReactNode } from "react";

/** Une partie d'une fenêtre de détail : son titre, et ce qu'elle dit. */
export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="o-partie">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export interface Line {
  name: string;
  value: string;
  tone?: string;
}

/** Un nom à gauche, un chiffre à droite. */
export const Lines = ({ lines }: { lines: Line[] }) => (
  <div>{lines.map((l) => <div key={l.name} className="o-ligne"><span className="o-doux">{l.name}</span><span className={`num o-fort ${l.tone ?? ""}`} style={{ textAlign: "right" }}>{l.value}</span></div>)}</div>
);
