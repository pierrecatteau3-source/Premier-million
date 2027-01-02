import { useState } from "react";
import { useApp } from "@/data/app";
import { STORM_DROP, sum } from "@/domain/analysis";
import { chapterOf } from "@/domain/chapters";
import { about, eur, num, percent } from "@/domain/format";
import { afterStorm, BASE_RATE, grow, monthsUntil, recovery, SPREAD, YEARS, type Way } from "@/domain/future";
import { game, useGame } from "../game";
import { nav } from "../nav";
import { Choices } from "../parts/Choices";
import { stormSays } from "../pio";
import { duration, goalName } from "../words";
import { baseOf } from "./base";
import { Card } from "./Card";

/** Rien à faire pousser : tout part des placements et de l'épargne. */
const Nothing = () => <><p>Ajoute tes placements, et tu verras où ils peuvent te mener.</p><button type="button" className="or lien" onClick={() => nav.go("add")}>Ajouter mes placements</button></>;
const SayHow = () => <button type="button" className="sombre lien" onClick={() => nav.go("settings", { tab: "infos" })}>Dire combien j'épargne par mois</button>;

const rateOf = (rate: number): string => `${num(rate * 100, Number.isInteger(Math.round(rate * 1000) / 10) ? 0 : 1)}\u00a0%`;

/** La machine : l'arbre pousse, et le total avec lui. */
export function TimeCard() {
  const { time } = useGame();
  const { facts, view } = useApp();
  const base = baseOf(facts, view);
  const years = YEARS[time]!;
  const range = [{ name: "Si ça va mal", rate: BASE_RATE - SPREAD }, { name: "Au milieu", rate: BASE_RATE }, { name: "Si ça va bien", rate: BASE_RATE + SPREAD }];
  return (
    <Card title="Voyager dans le temps">
      <Choices wide label="Dans combien de temps" value={time} options={YEARS.slice(1).map((y, i) => ({ value: i + 1, name: `${y} ans` }))} onChange={(i) => game.travel(i)} />
      {!base.value && !base.saving ? <Nothing /> : time ? (
        <>
          <p><b className="jeu grand num">{about(grow(base, years))}</b>dans {years} ans, {base.saving > 0 ? `en versant ${eur(base.saving)} par mois` : "sans rien verser de plus"}.</p>
          <dl className="chiffres trois">{range.map((r) => <div key={r.name}><dt>{r.name}</dt><dd className="num">{about(grow(base, years, r.rate))}</dd></div>)}</dl>
          <p className="petit">Avec {range.slice(0, -1).map((r) => rateOf(r.rate)).join(", ")} ou {rateOf(range.at(-1)!.rate)} de rendement par an.</p>
          {!base.saving && <SayHow />}
          <button type="button" className="sombre lien" onClick={() => game.travel(0)}>Revenir à aujourd'hui</button>
        </>
      ) : <p>Choisis une date. L'arbre pousse, et tu vois où ton épargne peut te mener.</p>}
    </Card>
  );
}

const WAYS: Record<Way["id"], string> = { sell: "Tu vends tout", wait: "Tu ne touches à rien", keep: "Tu continues de verser" };
const howLong = (months: number | null): string => (months === null ? "plus de 50 ans" : duration(months));

function More() {
  const { facts, view } = useApp();
  const [extra, setExtra] = useState(100);
  const base = baseOf(facts, view);
  const { goal } = facts.profile;
  const [before, after] = [monthsUntil(goal, base), monthsUntil(goal, { ...base, saving: base.saving + extra })];
  if (view.context.wealth >= goal) return <p>Ton objectif est déjà atteint. Il n'y a plus rien à raccourcir.</p>;
  return (
    <>
      <Choices wide label="Combien de plus par mois" value={extra} options={[50, 100, 200, 400].map((v) => ({ value: v, name: `+${eur(v)}` }))} onChange={setExtra} />
      {after === null ? <p>Même avec {eur(extra)} de plus par mois, {goalName(goal)} reste à plus de 50 ans.</p>
      : before === null ? <p><b className="jeu grand">{duration(after)}</b>pour atteindre {goalName(goal)}. À ton rythme actuel, il faut plus de 50 ans.</p>
      : <p><b className="jeu grand">{duration(before - after)}</b>de gagné sur ta route : tu atteins {goalName(goal)} dans {duration(after)} au lieu de {duration(before)}.</p>}
    </>
  );
}

function Crash() {
  const { facts, view } = useApp();
  const { pillars, value } = view.context;
  const { monthlySaving } = facts.profile;
  const lost = value - afterStorm(pillars);
  if (lost < 1) return <p>Tes placements ne bougent presque pas pendant un krach.</p>;
  const ways = recovery(pillars, monthlySaving);
  const longest = Math.max(...ways.map((w) => w.months ?? 600));
  return (
    <>
      <p>Un krach te retire {eur(lost)}. {stormSays(facts, pillars)} Le temps pour retrouver tes {eur(value)} de placements dépend surtout de toi.</p>
      <ul className="barres">{ways.map((w) => <li key={w.id}><span>{WAYS[w.id]}</span><b className="num">{howLong(w.months)}</b><i><i style={{ width: `${Math.max(2, ((w.months ?? 600) / longest) * 100)}%` }} /></i></li>)}</ul>
      <p className="petit">Vendre : l'argent sorti rapporte 2 % par an, sans nouveau versement.{monthlySaving > 0 && ` Continuer : tes ${eur(monthlySaving)} par mois achètent moins cher.`}</p>
    </>
  );
}

function Fees() {
  const { facts, view } = useApp();
  const [fee, setFee] = useState(1);
  const base = baseOf(facts, view);
  return (
    <>
      <Choices wide label="Combien de frais en moins par an" value={fee} options={[0.5, 1, 1.5].map((v) => ({ value: v, name: `−${num(v, v % 1 ? 1 : 0)} %` }))} onChange={setFee} />
      <p><b className="jeu grand num">+{about(grow(base, 20) - grow(base, 20, BASE_RATE - fee / 100))}</b>dans 20 ans, avec les mêmes placements et les mêmes versements. Seuls les frais baissent de {num(fee, fee % 1 ? 1 : 0)} % par an.</p>
    </>
  );
}

type Topic = "more" | "crash" | "fees";
const TOPICS: Record<Topic, string> = { more: "Je verse plus", crash: "Ça chute", fees: "Moins de frais" };
/** La question qui compte le plus vient d'abord : verser au début, puis encaisser une chute. À la fin, les frais pèsent plus qu'un versement. */
const ASKED: Topic[][] = [["more", "fees", "crash"], ["crash", "more", "fees"], ["crash", "fees", "more"]];

/** « Et si… » : trois questions qui changent vraiment la suite. */
export function WhatIf() {
  const { facts, view } = useApp();
  const topics = ASKED[chapterOf(facts.progress.flags).n - 1]!;
  const [topic, setTopic] = useState(topics[0]!);
  const empty = !(view.context.value > 0);
  return (
    <Card title="Et si…">
      <Choices wide label="Quelle question" value={topic} options={topics.map((value) => ({ value, name: TOPICS[value] }))} onChange={setTopic} />
      {empty && topic !== "more" ? <Nothing /> : topic === "more" ? <More /> : topic === "crash" ? <Crash /> : <Fees />}
    </Card>
  );
}

/** Un krach comme il y en a déjà eu. */
export function StormCard() {
  const { storm } = useGame();
  const { facts, view } = useApp();
  const { pillars, value } = view.context;
  const lost = sum(pillars) - afterStorm(pillars);
  const [stocks, crypto, homes] = STORM_DROP.map((d) => percent(-d, 0));
  return (
    <Card title="La tempête">
      <p className="petit">Un krach comme il y en a déjà eu : actions {stocks}, crypto {crypto}, immobilier {homes}.</p>
      {value > 0 && <p><b className="jeu grand num">−{eur(lost)}</b>soit {num((lost / value) * 100)} % de tes placements. {stormSays(facts, pillars)}</p>}
      <button type="button" className={`lien ${storm ? "sombre" : "or"}`} onClick={() => game.toggleStorm()}>{storm ? "Calmer le ciel" : "Déclencher la tempête"}</button>
      <button type="button" className="sombre lien" onClick={() => game.open("whatIf")}>Et après, on fait quoi ?</button>
    </Card>
  );
}
