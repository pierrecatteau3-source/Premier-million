import { DESSINS, SUCCES } from "@/engine/catalogue";

/** `hidden` : un secret pas encore trouvé. `won` : en métal, sinon en bois sombre. */
type Props = { n: number; won: boolean; hidden?: boolean };

export function Medal({ n, won, hidden = false }: Props) {
  const success = SUCCES[n]!;
  const [line, fill] = DESSINS[hidden ? "secret" : success.id]!;
  return (
    <span className="medb" aria-hidden="true">
      <span className={`med f${success.f} m${won ? success.m : 4}`}>
        <i />
        <svg viewBox="0 0 24 24">
          <path d={line} />
          <path className="p" d={fill} />
        </svg>
      </span>
    </span>
  );
}
