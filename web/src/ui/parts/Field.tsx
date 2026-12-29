import { useId, type InputHTMLAttributes, type ReactNode } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & { label: string; value: string; onChange: (value: string) => void; unit?: string; help?: ReactNode; error?: string | undefined };

/** Un champ avec son étiquette, son unité et sa faute éventuelle. */
export function Field({ label, value, onChange, unit, help, error, ...input }: Props) {
  const id = useId();
  const control = <input {...input} id={id} className="saisie" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={help || error ? `${id}-aide` : undefined} />;
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      {unit ? <span className="unite">{control}<i>{unit}</i></span> : control}
      {(error || help) && <span id={`${id}-aide`} className={error ? "faute" : "aide-champ"} role={error ? "alert" : undefined}>{error || help}</span>}
    </div>
  );
}
