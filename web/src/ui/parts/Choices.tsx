type Props<T> = { label: string; options: { value: T; name: string }[]; value: T; onChange: (value: T) => void; wide?: boolean };

/** Quelques boutons dont un seul est pris. */
export function Choices<T extends string | number>({ label, options, value, onChange, wide = false }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="segments" style={wide ? { display: "grid", gridTemplateColumns: `repeat(${options.length}, minmax(max-content, 1fr))` } : undefined}>
      {options.map((o) => (
        <button key={o.value} type="button" className={`choix ${o.value === value ? "or" : "sombre"}`} style={wide ? { padding: "10px 6px", textAlign: "center" } : undefined} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.name}
        </button>
      ))}
    </div>
  );
}
