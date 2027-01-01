import { useState } from "react";
import { useApp } from "@/data/app";
import { monthName, monthYear } from "@/domain/dates";
import { lastYear, type MonthReturn } from "@/domain/evolution";
import { percent, plural } from "@/domain/format";
import { CORPS, OBJETS } from "@/engine/catalogue";
import { game } from "../game";
import { nav } from "../nav";
import { Choices } from "../parts/Choices";
import { ThingImage } from "../parts/ThingImage";
import { Card } from "./Card";

type Known = MonthReturn & { ratio: number };
const [W, H] = [340, 132];

/** Une barre arrondie du côté où elle s'arrête : vers le haut si le mois gagne, vers le bas s'il perd. */
function bar(x: number, zero: number, width: number, height: number, up: boolean): string {
  const r = Math.min(4, height);
  const s = up ? -1 : 1;
  return `M${x} ${zero}v${s * (height - r)}q0 ${s * r} ${r} ${s * r}h${width - 2 * r}q${r} 0 ${r} ${-s * r}V${zero}z`;
}

/** Les douze derniers mois : au-dessus de la ligne, un mois gagnant ; en dessous, un mois perdant. */
function Year() {
  const { view } = useApp();
  const [at, setAt] = useState(-1);
  const months = lastYear(view.context.months, view.ledger.today);
  const known = months.filter((m): m is Known => m.ratio !== null);
  if (!known.length) return <><p>Ton premier mois se racontera ici, dès que tu auras ajouté un placement.</p><button type="button" className="or lien" onClick={() => nav.go("add")}>Ajouter mes placements</button></>;
  const ratios = known.map((m) => m.ratio);
  const [top, low] = [Math.max(0.001, ...ratios), Math.min(0, ...ratios)];
  const unit = (H - 8) / (top - low);
  const zero = 4 + top * unit;
  const step = W / months.length;
  const best = known.reduce((a, b) => (b.ratio > a.ratio ? b : a));
  const worst = known.reduce((a, b) => (b.ratio < a.ratio ? b : a));
  const won = ratios.filter((r) => r > 0).length;
  const shown = months[at];
  const { current } = view.context.streak;
  return (
    <div className="annee">
      <p><b className="jeu grand">{won} mois sur {known.length}</b><span className="num">{shown ? <>{monthYear(shown.month)} : <b>{shown.ratio === null ? "rien de placé" : percent(shown.ratio)}</b></> : `${won > 1 ? "gagnants" : "gagnant"}${known.length === 12 ? " sur un an" : ""}`}</span></p>
      <svg viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label={`Mois par mois : ${known.map((m) => `${monthName(m.month)} ${percent(m.ratio)}`).join(", ")}`} onPointerLeave={() => setAt(-1)}>
        {months.map(({ month, ratio }, i) => (
          <g key={month} opacity={at < 0 || at === i ? 1 : 0.45} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
            <rect x={i * step} y={0} width={step} height={H + 20} fill="transparent" />
            {ratio !== null && <path className={ratio < 0 ? "perd" : "gagne"} d={bar(i * step + 4, zero, step - 8, Math.max(3, Math.abs(ratio) * unit), ratio >= 0)} />}
            <text x={i * step + step / 2} y={H + 16} textAnchor="middle">{monthName(month)[0]!.toUpperCase()}</text>
          </g>
        ))}
        <line x1="0" x2={W} y1={zero} y2={zero} />
      </svg>
      {known.length > 1 && <dl className="chiffres"><div><dt>Meilleur mois</dt><dd className="jeu num">{percent(best.ratio)}</dd><dt>{monthName(best.month)}</dt></div><div><dt>Pire mois</dt><dd className="jeu num">{percent(worst.ratio)}</dd><dt>{monthName(worst.month)}</dt></div></dl>}
      {current > 1 && <p className="petit">Tu verses depuis {plural(current, "mois", "mois")} de suite.</p>}
    </div>
  );
}

function Decorate() {
  const { worn, unlocked } = useApp().facts.progress;
  const ornaments = OBJETS.filter((o) => o.lieu >= CORPS && o.id in unlocked);
  if (!ornaments.length) return <p>Certains succès font gagner un décor pour tes îles. Le premier arrivera ici.</p>;
  return (
    <>
      <div className="garde">{ornaments.map((o) => <button key={o.id} type="button" className={`case${worn.includes(o.id) ? " mis" : ""}`} aria-pressed={worn.includes(o.id)} onClick={() => game.wear(o.n)}><ThingImage n={o.n} size={64} /><small>{o.court}</small></button>)}</div>
      <p className="petit">Touche un décor pour le poser ou le ranger. Chacun a sa place sur une de tes îles. La maison et la montagne, elles, changent avec tes drapeaux.</p>
    </>
  );
}

const ROOMS = [{ value: "year" as const, name: "Ton année" }, { value: "decor" as const, name: "Décorer" }];

/** La maison : l'année passée, et les décors des îles. */
export function House() {
  const [room, setRoom] = useState<"year" | "decor">("year");
  return <Card title="Ta maison"><Choices wide label="Dans la maison" value={room} options={ROOMS} onChange={setRoom} />{room === "year" ? <Year /> : <Decorate />}</Card>;
}
