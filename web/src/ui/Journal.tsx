import { useEffect, useRef, useState } from "react";
import { app, newId, useApp } from "@/data/app";
import { isOldDecision } from "@/domain/achievements";
import { longDate } from "@/domain/dates";
import { plural } from "@/domain/format";
import type { Decision } from "@/domain/types";
import { game } from "./game";
import { Slate } from "./Slate";

const VERDICTS = ["Bien vu", "Moyen", "Raté"] as const;
const PER_PAGE = 5;

const PAGES = [{ value: "notes", name: "Décisions" }, { value: "slate", name: "Ardoise" }] as const;

/** Le grand livre : ses décisions, et l'ardoise entre amis. */
export function Journal({ page }: { page: "notes" | "slate" }) {
  const book = useRef<HTMLDivElement>(null);
  const close = (): void => game.closeBook();
  useEffect(() => {
    const back = document.activeElement;
    book.current?.focus({ preventScroll: true });
    return () => { if (back instanceof HTMLElement) back.focus({ preventScroll: true }); };
  }, []);
  return (
    <div className="voile">
      <div className="livre" role="dialog" aria-modal="true" aria-label="Ton journal" tabIndex={-1} ref={book} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}>
        <div className="signets">
          <div role="group" aria-label="Pages">{PAGES.map((p) => <button key={p.value} type="button" className="jeu" aria-pressed={p.value === page} onClick={() => game.set({ book: p.value })}>{p.name}</button>)}</div>
          <button type="button" className="croix" aria-label="Fermer le livre" onClick={close}>×</button>
        </div>
        {page === "slate" ? <Slate /> : <Notes />}
      </div>
    </div>
  );
}

/** La liste à gauche, une décision à droite. */
function Notes() {
  const { facts, view } = useApp();
  const today = view.ledger.today;
  const notes = [...facts.decisions].sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1));
  const [chosen, setChosen] = useState<string | null>(notes[0]?.id ?? null);
  const [page, setPage] = useState(0);
  const [missing, setMissing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const pen = useRef<HTMLTextAreaElement>(null);
  const pages = Math.max(1, Math.ceil(notes.length / PER_PAGE));
  const note = notes.find((n) => n.id === chosen) ?? null;
  const old = !!note && isOldDecision(note.date, today);

  const read = (n: Decision): void => {
    setChosen(n.id);
    setDeleting(false);
    if (isOldDecision(n.date, today)) game.mark("retour");
  };
  const write = (): void => {
    const text = pen.current?.value.trim() ?? "";
    if (!text) {
      setMissing(true);
      pen.current?.focus();
      return;
    }
    const decision: Decision = { id: newId(), date: today, text, verdict: -1 };
    app.commit((f) => ({ ...f, decisions: [...f.decisions, decision] }));
    setChosen(decision.id);
    setPage(0);
    setMissing(false);
    pen.current?.closest<HTMLElement>(".livre")?.focus({ preventScroll: true });
  };
  const judge = (n: Decision, verdict: 0 | 1 | 2): void => app.commit((f) => ({ ...f, decisions: f.decisions.map((d) => (d.id === n.id ? { ...d, verdict: d.verdict === verdict ? -1 : verdict } : d)) }));
  const remove = (n: Decision): void => {
    app.commit((f) => ({ ...f, decisions: f.decisions.filter((d) => d.id !== n.id) }));
    setChosen(notes.find((d) => d.id !== n.id)?.id ?? null);
    setDeleting(false);
  };

  return (
    <>
      <div className="page gauche">
        <h2 className="jeu t28">Ton journal</h2>
        <p style={{ margin: "5px 0 14px", color: "#6a4a28" }}>{notes.length ? plural(notes.length, "décision") : "Encore vide"}</p>
        <div className="lignes">
          {notes.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((n) => (
            <button key={n.id} type="button" className={`ligne${n.id === chosen ? " lue" : ""}`} aria-pressed={n.id === chosen} onClick={() => read(n)}>
              <span style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14, lineHeight: 1.3, color: "#75502a" }}><span>{longDate(n.date)}</span><b style={{ color: "#8c3320" }}>{n.verdict >= 0 ? VERDICTS[n.verdict as 0 | 1 | 2] : ""}</b></span>
              <span className="coupe">{n.text}</span>
            </button>
          ))}
        </div>
        {pages > 1 && <div className="tourne"><button type="button" className="encre" disabled={page === 0} onClick={() => setPage(page - 1)}>Plus récentes</button><span className="num" style={{ fontSize: 14, color: "#6a4a28" }}>Page {page + 1} sur {pages}</span><button type="button" className="encre" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Plus anciennes</button></div>}
      </div>
      <div className="page droite">
        {note ? (
          <>
            <p style={{ fontSize: 15, fontWeight: 600, color: "#75502a" }}>{longDate(note.date)}</p>
            <p className="texte" style={{ margin: "14px 0 22px" }}>{note.text}</p>
            {old ? (
              <div>
                <p className="gras" style={{ marginBottom: 10 }}>Avec le recul, c'était…</p>
                <div role="group" aria-label="Avec le recul" style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>{VERDICTS.map((v, i) => <button key={v} type="button" className={`tampon${note.verdict === i ? " mis" : ""}`} aria-pressed={note.verdict === i} onClick={() => judge(note, i as 0 | 1 | 2)}>{v}</button>)}</div>
              </div>
            ) : <p style={{ color: "#6a4a28", textWrap: "pretty" }}>Relis-la dans six mois : tu pourras dire si c'était bien vu.</p>}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 18px", marginTop: 26 }}>
              <button type="button" className="cire jeu" style={{ margin: 0 }} onClick={() => { setChosen(null); requestAnimationFrame(() => pen.current?.focus({ preventScroll: true })); }}>Écrire une décision</button>
              <button type="button" className="encre" onClick={() => (deleting ? remove(note) : setDeleting(true))}>{deleting ? "Oui, effacer" : "Effacer"}</button>
            </div>
          </>
        ) : (
          <>
            <label htmlFor="plume" className="jeu t21">Qu'as-tu décidé, et pourquoi ?</label>
            <textarea id="plume" ref={pen} maxLength={600} placeholder="Acheter, attendre, changer de cible…" aria-invalid={missing} onChange={() => setMissing(false)} />
            {missing && <p role="alert" className="gras" style={{ margin: "-8px 0 14px", color: "#8c3320" }}>Écris ta décision d'abord.</p>}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 18px" }}>
              <button type="button" className="cire jeu" style={{ margin: 0 }} onClick={write}>Noter</button>
              {notes.length > 0 && <button type="button" className="encre" onClick={() => setChosen(notes[0]!.id)}>Annuler</button>}
            </div>
          </>
        )}
      </div>
    </>
  );
}
