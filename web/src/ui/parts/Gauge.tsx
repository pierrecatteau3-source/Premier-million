/** Une jauge de 0 à 1, avec un repère si on vise quelque chose. */
type Props = { part: number; color?: string; mark?: number; behind?: number };

const GOLD = "linear-gradient(#f8dd8c, #dba945)";
const width = (part: number): string => `${(Math.max(0, Math.min(1, part)) * 100).toFixed(1)}%`;

export function Gauge({ part, color = GOLD, mark, behind }: Props) {
  return (
    <div className="jauge" aria-hidden="true">
      {behind !== undefined && <span className="plein" style={{ width: width(behind), background: "#8a6a35" }} />}
      <span className="plein" style={{ width: width(part), background: color }} />
      {mark !== undefined && <span className="repere" style={{ left: width(mark) }} />}
    </div>
  );
}
