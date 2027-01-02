import { nav, useNav, type Tab } from "../nav";
import { Choices } from "../parts/Choices";
import { Data } from "./Data";
import { Access, Infos, Notifications } from "./Infos";
import { Sources } from "./Sources";

const TABS: { value: Tab; name: string }[] = [{ value: "sources", name: "Connexions" }, { value: "infos", name: "Mes infos" }, { value: "data", name: "Données" }];

/** Les réglages, une rubrique à la fois. */
export function Settings() {
  const { tab } = useNav();
  return (
    <main className="o o-page o-etroite">
      <h1 className="lu">Réglages</h1>
      <div className="o-large-seg" style={{ marginBottom: 18 }}><Choices label="Rubrique" options={TABS} value={tab} onChange={(t) => nav.set({ tab: t })} /></div>
      {tab === "sources" ? <Sources /> : tab === "data" ? <Data /> : <><Infos /><Notifications /><Access /></>}
    </main>
  );
}
