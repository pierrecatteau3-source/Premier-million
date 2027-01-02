import type { CSSProperties, ReactNode } from "react";
import type { Stake } from "@shared/bets";

const DRAWINGS: Record<string, ReactNode> = {
  "un verre": (
    <>
      <path d="M66 42h10a12 12 0 0 1 12 12v10a14 14 0 0 1-14 14h-8" fill="none" stroke="#f8dd8c" strokeWidth="8" />
      <path d="M22 34h46l-4 52a6 6 0 0 1-6 5H32a6 6 0 0 1-6-5z" fill="#f0a92e" />
      <path d="M34 48l2 32M46 48v32M57 48l-2 32" stroke="#c9781b" strokeWidth="5" strokeLinecap="round" />
      <path d="M18 34a12 12 0 0 1 12-16 16 16 0 0 1 28-2 12 12 0 0 1 14 18q-5 7-11 2-4 8-11 2-6 7-13 0-8 7-19-4z" fill="#fff6dc" />
    </>
  ),
  "une pizza": (
    <>
      <path d="M12 26q38-22 76 0L52 92q-2 3-4 0z" fill="#f6c552" />
      <path d="M8 27Q50-1 92 27q3 7-4 9Q50 12 12 36q-7-2-4-9z" fill="#c9782f" />
      <circle cx="38" cy="42" r="8" fill="#d8402a" /><circle cx="61" cy="46" r="8" fill="#d8402a" /><circle cx="49" cy="66" r="7" fill="#d8402a" />
      <path d="M48 30q6 2 5 7M34 57q5-1 6 4M58 62q4 0 4 4" stroke="#4f8a34" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  "une bouffe": (
    <>
      <circle cx="50" cy="52" r="30" fill="#fff6dc" /><circle cx="50" cy="52" r="20" fill="#e6d3ab" />
      <path d="M36 54q14-18 28 0-3 12-14 12t-14-12z" fill="#b5522b" /><path d="M41 52q9-9 18 0" stroke="#f0a92e" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M9 20v16q0 7 5 7t5-7V20M14 20v62" stroke="#f5ead0" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M88 82V20q-9 8-8 30h8" stroke="#f5ead0" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="#f5ead0" />
    </>
  ),
};
/** Après un quitte ou double : le même dessin. */
const DOUBLED: Record<string, string> = { "deux verres": "un verre", "deux pizzas": "une pizza", "deux bouffes": "une bouffe" };
/** Autre chose : un paquet. */
const PARCEL = (
  <>
    <rect x="18" y="44" width="64" height="44" rx="6" fill="#d8402a" /><rect x="12" y="30" width="76" height="18" rx="6" fill="#f06a44" />
    <rect x="43" y="30" width="14" height="58" fill="#f8dd8c" /><path d="M50 29Q26 30 30 15q8-10 20 14 12-24 20-14 4 15-20 14z" fill="none" stroke="#f8dd8c" strokeWidth="7" strokeLinejoin="round" />
  </>
);

/** Ce qui est en jeu : une pièce avec le montant, ou le dessin de la chose. */
export function StakeIcon({ stake, size = 52 }: { stake: Stake; size?: number }) {
  return (
    <span className="mise" style={{ "--v": `${size}px` } as CSSProperties} aria-hidden="true">
      {"euros" in stake ? <b className="jeu num"><span>{stake.euros}<small>€</small></span></b> : <svg viewBox="0 0 100 100">{DRAWINGS[DOUBLED[stake.thing] ?? stake.thing] ?? PARCEL}</svg>}
    </span>
  );
}
