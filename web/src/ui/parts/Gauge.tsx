/** Une jauge de 0 à 1. */
export function Gauge({ part }: { part: number }) {
  return (
    <div className="jauge" aria-hidden="true">
      <span className="plein" style={{ width: `${(Math.max(0, Math.min(1, part)) * 100).toFixed(1)}%` }} />
    </div>
  );
}
