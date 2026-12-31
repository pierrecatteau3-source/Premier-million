import { useMemo } from "react";
import { app, useApp } from "@/data/app";
import { usualSaving } from "@/domain/evolution";
import { eur } from "@/domain/format";
import { PILLARS } from "@/domain/types";
import { nav, useNav } from "../nav";
import { PERIODS } from "../periods";
import { Icon, ICONS } from "../tool/Icon";
import { nick, pillarName, pillarOf } from "../words";
import { CurveCard } from "./CurveCard";
import { GoalCard } from "./GoalCard";
import { HoldingsCard, useRows } from "./HoldingsCard";
import { MonthsCard } from "./MonthsCard";
import { MovesCard, PositionCard } from "./PositionCard";
import { RiskCard } from "./RiskCard";
import { SplitCard } from "./SplitCard";
import { WinnersCard } from "./WinnersCard";

/** Les fichiers des courtiers disent déjà ce qui est versé chaque mois : on demande juste si c'est vrai. */
function SavingBanner() {
  const { facts, meta, view } = useApp();
  const usual = useMemo(() => usualSaving(view.ledger), [view.ledger]);
  if (usual === null || meta.savingChecked || facts.profile.monthlySaving > 0) return null;
  const done = (): void => app.setMeta({ savingChecked: true });
  const accept = (): void => {
    app.commit((f) => ({ ...f, profile: { ...f.profile, monthlySaving: usual } }));
    done();
    nav.say("Épargne enregistrée");
  };
  return (
    <section className="o-bloc o-tete o-pleine-ligne" style={{ borderColor: "#7a5c2c" }}>
      <p style={{ flex: "1 1 320px", textWrap: "pretty" }}>D'après tes fichiers, tu verses environ <b>{eur(usual)}</b> par mois. C'est juste ?</p>
      <div className="o-boutons">
        <button type="button" className="o-bt o-or" onClick={accept}>Oui</button>
        <button type="button" className="o-bt o-pale" onClick={() => { done(); nav.go("settings", { tab: "infos" }); }}>Corriger</button>
      </div>
    </section>
  );
}

const addIn = (pillar: number) => (): void => nav.go("add", { source: "hand", pillar });

/** Tout le patrimoine sur un écran : une catégorie ou un placement touché filtre le reste. */
export function Analyse() {
  const { facts, view } = useApp();
  const { filter, period } = useNav();
  const { ledger } = view;
  const { holdings, value: total } = view.context;
  const asset = filter?.type === "asset" ? facts.assets.find((a) => a.id === filter.id) : undefined;
  const pillar = filter?.type === "pillar" ? filter.pillar : -1;
  const own = useMemo(() => (asset ? ledger.only((a) => a.id === asset.id) : pillar >= 0 ? ledger.only((a) => a.pillar === PILLARS[pillar]) : ledger), [ledger, asset, pillar]);
  const rows = useRows(own);
  const held = holdings.filter((h) => (asset ? h.asset.id === asset.id : pillar < 0 || pillarOf(h.asset) === pillar));
  const state = asset ? (held[0] ?? ledger.state(asset)) : null;
  const name = asset ? nick(asset.name) : pillar >= 0 ? pillarName(pillar) : "";

  return (
    <main className="o o-page">
      <h1 className="lu">Analyse</h1>
      {facts.movements.length > 0 && (
        <div className="o-tete o-pleine-ligne">
          {name && <button type="button" className="o-bt o-pale" style={{ padding: "0 14px", color: "#ffe08a" }} aria-label={`Ne plus filtrer sur ${name}`} onClick={() => nav.focusOn(null)}><span className="o-coupe">{name}</span><Icon d={ICONS.cross} size={14} width={2.8} /></button>}
          <div id="periodes" className="o-plein" style={{ marginLeft: "auto" }}>
            <div className="segments" role="group" aria-label="Période">
              {PERIODS.map((p) => <button key={p.value} type="button" className="choix" aria-pressed={p.value === period} onClick={() => nav.set({ period: p.value })}><Icon d={p.line} fill={p.fill} size={17} />{p.name}</button>)}
            </div>
          </div>
        </div>
      )}
      <SavingBanner />
      {!facts.movements.length ? (
        <section className="o-bloc" style={{ textAlign: "center", padding: "56px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <p style={{ fontSize: 22, fontWeight: 600 }}>Rien à analyser pour l'instant</p>
          <button type="button" className="o-bt o-or" style={{ minHeight: 52, fontSize: 17 }} onClick={() => nav.go("add")}>Ajouter mes placements</button>
        </section>
      ) : pillar >= 0 && !own.movements.length ? (
        <section className="o-bloc" style={{ textAlign: "center", padding: "48px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <p style={{ fontSize: 20, fontWeight: 600 }}>Rien dans {pillarName(pillar)} pour l'instant</p>
          <button type="button" className="o-bt o-or" onClick={addIn(pillar)}>Ajouter</button>
        </section>
      ) : (
        <div className="o-grille">
          <CurveCard ledger={own} name={name || "Mes placements"} wide={pillar >= 0} />
          {state ? <PositionCard h={state} ledger={ledger} total={total} /> : pillar < 0 && <SplitCard />}
          {!state && <HoldingsCard rows={rows} held={held} ledger={ledger} onAdd={pillar >= 0 ? addIn(pillar) : undefined} />}
          {!state && <WinnersCard rows={rows} />}
          <MonthsCard ledger={own} wide={state ? "o-c7" : "o-c6"} />
          {state ? <MovesCard h={state} ledger={ledger} /> : <RiskCard ledger={own} />}
          {!name && <GoalCard />}
        </div>
      )}
      <p className="o-doux" style={{ fontSize: 13.5, marginTop: 20 }}>Des calculs, pas des conseils d'investissement.</p>
    </main>
  );
}
