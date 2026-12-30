import { useEffect, useState } from "react";
import type { SearchResult } from "@shared/api";
import { api } from "@/data/api";
import { Field } from "../parts/Field";

const KIND_NAMES = { fund: "Fonds", stock: "Action", crypto: "Crypto" } as const;

/** Cherche un placement coté. On attend une pause dans la frappe avant de demander au serveur. */
function useSearch(q: string): { results: SearchResult[] | null; error: string } {
  const [state, setState] = useState<{ results: SearchResult[] | null; error: string }>({ results: null, error: "" });
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return setState({ results: null, error: "" });
    let live = true;
    const id = setTimeout(() => {
      api.search(text).then((results) => live && setState({ results, error: "" }), (e: Error) => live && setState({ results: null, error: e.message }));
    }, 350);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [q]);
  return state;
}

/** Le champ de recherche et ce qu'il trouve. */
export function SearchBox({ onPick, autoFocus = false }: { onPick: (r: SearchResult) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const { results, error } = useSearch(q);
  return (
    <>
      <Field label="Cherche-le" value={q} onChange={setQ} type="search" placeholder="MSCI World, Thales, Bitcoin…" autoFocus={autoFocus} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" help="Un nom, un symbole ou un code ISIN. Avec l'ISIN, tu tombes juste du premier coup." error={error || undefined} />
      {results && (
        <div className="trouves" aria-live="polite">
          {results.map((r) => (
            <button key={r.instrument} type="button" className="quete" onClick={() => { setQ(""); onPick(r); }}>
              <span style={{ flex: "1 1 auto" }}><span className="gras" style={{ display: "block", lineHeight: 1.3 }}>{r.name}</span><span className="doux" style={{ display: "block", fontSize: 14 }}>{r.symbol}{r.place && r.place !== "Crypto" ? `, ${r.place}` : ""}</span></span>
              <span className="badge">{KIND_NAMES[r.kind]}</span>
            </button>
          ))}
          {!results.length && <p className="petit">Rien à ce nom. Essaie avec le code ISIN, écrit sur la page du placement chez ton courtier.</p>}
        </div>
      )}
    </>
  );
}
