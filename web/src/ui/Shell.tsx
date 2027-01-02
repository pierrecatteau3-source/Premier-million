import { Component, lazy, Suspense, useEffect, useLayoutEffect, type ReactNode } from "react";
import type { Opening } from "@shared/bets";
import { push } from "@/data/push";
import { Add, Import } from "./add/Import";
import { Analyse } from "./analyse/Analyse";
import { Arrival } from "./Arrival";
import { bets } from "./betList";
import { onOpening, takeOpening } from "./device";
import { Dialogs } from "./Dialogs";
import { nav, useNav } from "./nav";
import { Settings } from "./settings/Settings";
import { BottomBar, TopBar } from "./tool/Bars";
import { Door } from "./tool/Door";

/* La 3D ne se charge que pour ceux qui ouvrent les îles */
const GameScreen = lazy(() => import("./GameScreen").then((m) => ({ default: m.GameScreen })));

/** Les îles n'ont pas pu se charger, faute de réseau : le reste de l'appli continue. */
class Harbor extends Component<{ children: ReactNode }, { lost: boolean }> {
  override state = { lost: false };
  static getDerivedStateFromError(): { lost: boolean } {
    return { lost: true };
  }
  override componentDidCatch(): void {
    nav.set({ arriving: false });
  }
  override render(): ReactNode {
    if (!this.state.lost) return this.props.children;
    return (
      <div className="o o-attente" role="alert">
        <p>Les îles n'ont pas pu s'ouvrir.</p>
        <button type="button" className="o-bt o-or" onClick={() => location.reload()}>Réessayer</button>
      </div>
    );
  }
}

function Screen() {
  const { view, visit, arriving } = useNav();
  if (view === "start") return <Door step={2} title="Où sont tes placements ?" wide><Import first /></Door>;
  if (view === "add") return <Add key={visit} />;
  if (view === "settings") return <Settings />;
  if (view === "analyse") return <Analyse />;
  return (
    <div className="o-sous-barre">
      <Harbor><Suspense fallback={null}><GameScreen /></Suspense></Harbor>
      {arriving && <div className="app"><Arrival /></div>}
    </div>
  );
}

/** Une notification touchée mène à ce dont elle parle. */
function follow(opening: Opening | null): void {
  if (opening === "verser") {
    nav.go("analyse");
    nav.open({ type: "paid" });
  } else if (opening) {
    bets.called = true;
    void bets.load(true);
    if (nav.state.view !== "islands") nav.go("islands");
  }
}

/** L'appli une fois connecté : les barres, un écran, et ce qui s'ouvre par-dessus. */
export function Shell() {
  const { view, bubble } = useNav();
  useLayoutEffect(() => {
    nav.begin();
    follow(takeOpening());
    return onOpening(follow);
  }, []);
  useEffect(() => void push.refresh(), []);
  const bars = view !== "start";
  return (
    <>
      {bars && <TopBar />}
      <Screen />
      {bars && view !== "islands" && <BottomBar />}
      <div className="app o-fenetres"><Dialogs /></div>
      <div role="status">{bubble && <p className="o o-mot">{bubble}</p>}</div>
    </>
  );
}
