import { useEffect, useRef, useState } from "react";
import ile from "@/assets/ile.webp";
import { useApp } from "@/data/app";
import { ILES } from "@/engine/catalogue";
import { useWaiting } from "../betList";
import { MAP, nav, useNav, type View } from "../nav";
import { PERIODS } from "../periods";
import { Icon, ICONS } from "./Icon";

const NAMES: Record<View, string> = { start: "", analyse: "Analyse", add: "Ajouter", settings: "Réglages", islands: "Ton archipel" };
const LONG = 11;

/** Le nom de la partie qu'on lit : la dernière dont le titre est passé sous la barre. Côte à côte, celle de gauche compte. */
function partUnder(line: number): string {
  const page = document.documentElement;
  const blocks = [...document.querySelectorAll("main .o-bloc")].map((el) => ({ el, box: el.getBoundingClientRect() })).filter((b) => b.box.height > 0);
  const last = blocks.at(-1);
  const end = window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2;
  let seen: (typeof blocks)[number] | null = null;
  for (const b of blocks) {
    const passed = b.box.top + 34 < line || (end && b === last && b.box.top < window.innerHeight * 0.58);
    if (passed && (!seen || b.box.top > seen.box.top + 2 || (b.box.top > seen.box.top - 2 && b.box.left < seen.box.left))) seen = b;
  }
  return seen?.el.querySelector("h2")?.textContent?.trim() ?? "";
}

/** La barre du haut : où l'on est, la période une fois ses boutons passés dessous, et les écrans. */
export function TopBar() {
  const { view, visit, tab, filter, period, island, busy } = useNav();
  const empty = !useApp().facts.movements.length;
  const { all: calls } = useWaiting();
  const bar = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [{ part, stuck }, setRead] = useState({ part: "", stuck: false });
  const [said, setSaid] = useState("");

  useEffect(() => {
    let frame = 0;
    const read = (): void => {
      frame = 0;
      const line = bar.current!.getBoundingClientRect().bottom;
      const choice = view === "analyse" ? document.getElementById("periodes") : null;
      const next = { part: view === "analyse" || view === "settings" ? partUnder(line) : "", stuck: !!choice && choice.getBoundingClientRect().bottom < line + 6 };
      setRead((now) => (now.part === next.part && now.stuck === next.stuck ? now : next));
    };
    const follow = (): void => void (frame ||= requestAnimationFrame(read));
    read();
    setSaid("");
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, [view, visit, tab, filter, empty]);
  useEffect(() => () => clearTimeout(timer.current), []);

  /* La période change sur place, et le titre la nomme un instant */
  const choose = (p: (typeof PERIODS)[number]): void => {
    nav.set({ period: p.value });
    setSaid(p.said);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(""), 1300);
  };
  const there = view === "islands";
  const title = said || part || (there && island !== MAP ? ILES[island]!.nom : NAMES[view]);
  const hint = there && island === MAP && !busy ? "Touche une île pour t'y rendre" : "";
  const current = (v: View) => (view === v ? "page" : undefined);
  return (
    <header className="o o-haut" ref={bar}>
      <div>
        <span key={title} className={`o-coupe o-titre${stuck && title.length > LONG ? " o-long" : ""}`} aria-hidden="true">{title}{hint && <small>{hint}</small>}</span>
        <span style={{ flex: "1 1 auto" }} />
        {stuck && (
          <div className="o-logos" role="group" aria-label="Période">
            {PERIODS.map((p) => (
              <button key={p.value} type="button" aria-pressed={p.value === period} aria-label={`Voir ${p.text}`} title={`Voir ${p.text}`} onClick={() => choose(p)}><Icon d={p.line} fill={p.fill} size={20} /></button>
            ))}
          </div>
        )}
        <nav className="o-ecrans o-large" aria-label="Principal">
          <button type="button" className="o-onglet" aria-current={current("analyse")} onClick={() => nav.go("analyse")}><Icon d={ICONS.chart} />Analyse</button>
          <button type="button" className="o-onglet" aria-current={current("settings")} onClick={() => nav.go("settings")}><Icon d={ICONS.settings} />Réglages</button>
        </nav>
        <button type="button" className="o-bt o-or o-large" aria-current={current("add")} onClick={() => nav.go("add")}><Icon d={ICONS.plus} size={17} width={2.8} />Ajouter</button>
        {!there && <button type="button" className="o-iles" aria-label={calls ? `Mes îles, ${calls} à voir` : "Mes îles"} title="Mes îles" onClick={() => nav.go("islands")}><img src={ile} alt="" width={46} height={46} />{calls > 0 && <b className="num" aria-hidden="true">{calls}</b>}</button>}
        {there && <button type="button" className="o-bt o-pale o-nw o-etroit" onClick={() => nav.go("analyse")}><Icon d={ICONS.chart} size={20} />Analyse</button>}
      </div>
    </header>
  );
}

/** Sur un téléphone : les trois gestes de tous les jours, sous le pouce. Les îles ont leur propre barre. */
export function BottomBar() {
  const { view } = useNav();
  const current = (v: View) => (view === v ? "page" : undefined);
  return (
    <nav className="o o-pied" aria-label="Principal">
      <button type="button" className="o-onglet" aria-current={current("analyse")} onClick={() => nav.go("analyse")}><Icon d={ICONS.chart} size={22} />Analyse</button>
      <button type="button" className="o-bt o-or" aria-label="Ajouter" aria-current={current("add")} onClick={() => nav.go("add")}><Icon d={ICONS.plus} size={24} width={2.8} /></button>
      <button type="button" className="o-onglet" aria-current={current("settings")} onClick={() => nav.go("settings")}><Icon d={ICONS.settings} size={22} />Réglages</button>
    </nav>
  );
}
