import { useEffect, useState } from "react";
import happy from "@/assets/pio-joie.webp";
import talking from "@/assets/pio-parle.webp";
import smile from "@/assets/pio-sourire.webp";
import worried from "@/assets/pio-inquiet.webp";
import { useApp } from "@/data/app";
import { monthsUntil, project, STORM_DROP, sum } from "@/domain/analysis";
import { eur, plural } from "@/domain/format";
import { calme } from "@/engine";
import { game, useGame } from "./game";
import { Gauge } from "./parts/Gauge";
import { duration, goalTitle, onPillar, planSentence, whenReached } from "./words";

type Topic = "island" | "month" | "risk" | "goal";

/** Ce que Pio a à dire, avec les vrais chiffres. */
function useSpeech(): Record<Topic, string> {
  const { facts, view } = useApp();
  const { storm } = useGame();
  const { profile } = facts;
  const { context, plan } = view;
  const { value, pillars } = context;
  const sim = game.simulate();
  if (!(value > 0)) {
    const empty = "Salut chef ! Je n'ai encore rien à surveiller. Ajoute un placement, et je te dirai tout.";
    return { island: empty, month: empty, risk: empty, goal: empty };
  }
  const over = pillars.map((v, i) => (v / value) * 100 - profile.targets[i]!);
  const worst = over.indexOf(Math.max(...over));
  const loss = pillars.reduce((s, v, i) => s + v * STORM_DROP[i]!, 0);
  const months = monthsUntil(profile.goal, value, profile.monthlySaving);
  const when = whenReached(months, profile.birthYear, view.ledger.today).toLowerCase();
  const fund = profile.emergencyFund;
  return {
    island: storm
      ? `Ça secoue, chef ! La tempête emporte ${eur(sim.total - sim.left)} d'un coup. ${fund > 0 ? `Mais tes ${eur(fund)} de côté n'ont pas bougé. C'est pour ce genre de jour qu'on les garde.` : "Et tu n'as rien de côté. On devrait remplir un matelas avant la prochaine."}`
      : plan.balanced
        ? `Bravo chef ! Quatre piliers à leur cible, et ${context.riskScore} de risque sur 100. Je n'ai plus qu'à regarder passer les ballons.`
        : `Salut chef ! Ton île a ${context.riskScore} de risque sur 100. ${over[worst]! >= 5 ? `${Math.round((pillars[worst]! / value) * 100)} % du trésor repose sur ${onPillar[worst]}, alors que tu visais ${profile.targets[worst]} %. Si ce pilier tremble, tout tremble.` : "Tu n'es pas loin de tes cibles : deux ou trois versements bien placés, et elle est droite."}`,
    month: profile.monthlySaving <= 0
      ? "Dis-moi combien tu mets de côté chaque mois, sur l'île Réglages, et je te prépare un plan."
      : `Sur tes ${eur(profile.monthlySaving)} de ce mois-ci : ${planSentence(plan)}. ${plan.total > 0 ? `À ce rythme, l'île est droite dans ${duration(plan.total / profile.monthlySaving)}, sans rien vendre.` : "L'île est droite, on suit tes cibles."}`,
    risk: `Une grosse tempête te coûterait ${eur(loss)}, soit ${Math.round((loss / value) * 100)} % de l'île. Touche le nuage noir au-dessus de l'île, tu vas voir.`,
    goal: value >= profile.goal
      ? `${goalTitle(profile.goal)} ? C'est fait, chef. Le champagne est ouvert.`
      : months === null
        ? `${goalTitle(profile.goal)} ? Pas à ce rythme. Augmente un peu ton épargne du mois, et je refais le calcul.`
        : `${goalTitle(profile.goal)} ? ${when[0]!.toUpperCase()}${when.slice(1)}, si tu gardes le rythme. Dans 10 ans, l'île pèserait ${eur(Math.round(project(sum(pillars), profile.monthlySaving, 10) / 1000) * 1000)}. Je prépare le champagne, mais je le laisse au frais.`,
  };
}

/** Pio, ton associé : son niveau, ses conseils, son humeur. */
export function Pio() {
  const { facts, view } = useApp();
  const { storm, trials } = useGame();
  const [topic, setTopic] = useState<Topic>("island");
  const [letters, setLetters] = useState(-1);
  const text = useSpeech()[topic];
  const { level, have, need } = view.level;
  const waiting = view.plan.quests.filter((i) => trials[i] && !view.plan.done[i]).length;
  const speaking = letters >= 0 && letters < text.length;
  useEffect(() => {
    if (!speaking) return;
    const id = setTimeout(() => setLetters(letters + 3), 38);
    return () => clearTimeout(id);
  }, [speaking, letters]);
  const joyful = !storm && !speaking && game.simulate().balanced;
  const topics: [Topic, string][] = [["island", "Mon île"], ["month", "Ce mois-ci"], ["risk", "Et si ça chute ?"], ["goal", `${goalTitle(facts.profile.goal)} ?`]];
  return (
    <section className="panneau bloc" aria-label="Pio, ton associé" style={{ display: "flex", flexWrap: "wrap", gap: "28px 40px", alignItems: "center" }}>
      <div style={{ flex: "0 1 232px" }}>
        <div className="pose" role="img" aria-label="Pio, ton associé, en figurine 3D" style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", borderRadius: 24, overflow: "hidden", border: "3px solid #e0b450", boxShadow: "0 6px 0 #0a0705", background: "#7f4c1f" }}>
          <img src={smile} alt="" />
          <img src={talking} alt="" style={{ opacity: speaking && !storm && Math.floor(letters / 9) % 2 ? 1 : 0 }} />
          <img src={worried} alt="" style={{ opacity: storm ? 1 : 0 }} />
          <img src={happy} alt="" style={{ opacity: joyful ? 1 : 0 }} />
        </div>
      </div>
      <div style={{ flex: "1 1 380px", display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 22px" }}>
          <h2 className="jeu" style={{ fontSize: 30, lineHeight: 1 }}>Pio, niveau {level}</h2>
          <div style={{ flex: "1 1 200px", maxWidth: 320 }}><Gauge part={have / need} {...(waiting ? { behind: (have + waiting * 60) / need } : {})} /></div>
          <span className="num petit">{plural(have, "point")} sur {need}{waiting ? `, et ${waiting * 60} de plus à la fin ${waiting > 1 ? "des quêtes" : "de la quête"}` : ""}</span>
        </div>
        <p aria-live="polite" style={{ minHeight: 90, maxWidth: "62ch", fontSize: 20, lineHeight: 1.5, textWrap: "pretty" }}>{speaking ? text.slice(0, letters) : text}</p>
        <div className="boutons">
          {topics.map(([id, name]) => <button key={id} type="button" className={`choix ${topic === id ? "or" : "sombre"}`} aria-pressed={topic === id} onClick={() => { setTopic(id); setLetters(calme() ? -1 : 0); }}>{name}</button>)}
        </div>
      </div>
    </section>
  );
}
