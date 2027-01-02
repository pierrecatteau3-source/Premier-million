import { useMemo } from "react";
import { app, useApp } from "@/data/app";
import { usualSaving } from "@/domain/evolution";
import { eur } from "@/domain/format";
import { nav, useNav } from "../nav";
import { PERIODS } from "../periods";
import { Icon, ICONS } from "../tool/Icon";
import { pillarName, pillarOf, priceNow } from "../words";
import { CurveCard } from "./CurveCard";
import { GoalCard } from "./GoalCard";
import { HoldingsCard, useRows } from "./HoldingsCard";
import { MovesCard, PositionCard } from "./PositionCard";
import { PriceCard } from "./PriceCard";
import { useShown } from "./shown";
import { SplitCard } from "./SplitCard";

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

/** Quatre blocs, dans l'ordre où l'on se pose les questions : combien, quand, réparti comment, et dans quoi. Le reste s'ouvre en touchant. */
export function Analyse() {
  const { facts, view } = useApp();
  const { period } = useNav();
  const { ledger } = view;
  const { ledger: own, name, asset, pillar } = useShown();
  const { holdings, value: total } = view.context;
  const rows = useRows(own);
  const held = holdings.filter((h) => (asset ? h.asset.id === asset.id : pillar < 0 || pillarOf(h.asset) === pillar));
  const state = asset ? (held[0] ?? ledger.state(asset)) : null;
  const unit = state && priceNow(state);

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
          <CurveCard unit={unit} wide={pillar >= 0} />
          {state ? (
            <>
              <PositionCard h={state} ledger={ledger} total={total} />
              <PriceCard asset={state.asset} ledger={ledger} />
              <MovesCard h={state} ledger={ledger} wide={!unit} />
            </>
          ) : (
            <>
              {!name && <GoalCard />}
              {!name && <SplitCard />}
              <HoldingsCard rows={rows} held={held} ledger={ledger} wide={!!name} onAdd={name ? addIn(pillar) : undefined} />
            </>
          )}
        </div>
      )}
    </main>
  );
}
