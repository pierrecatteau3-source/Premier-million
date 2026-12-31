import { useMemo, useState } from "react";
import { brokerSchema, type IsoDate } from "@shared/api";
import { api } from "@/data/api";
import { useApp } from "@/data/app";
import { daysBetween } from "@/domain/dates";
import { plural } from "@/domain/format";
import { isNoted } from "@/domain/noted";
import { BROKERS } from "../add/brokers";
import { SourceIcon } from "../add/SourceIcon";
import { nav } from "../nav";
import { Field } from "../parts/Field";
import { useAction } from "../parts/useAction";
import { Icon, ICONS } from "../tool/Icon";
import { shortDate } from "../words";

const OLD = 30;
const plain = (text: string): string => text.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

interface Row {
  source: string;
  name: string;
  state: string;
  color?: string;
  action?: string;
  pick?: () => void;
}

/** « À jour aujourd'hui », « À jour au 28 déc. », puis « Il y a 41 jours » quand il est temps de recommencer. */
function freshness(last: IsoDate, today: IsoDate): Pick<Row, "state" | "color"> {
  const days = daysBetween(last, today);
  if (days > OLD) return { state: `Il y a ${days} jours`, color: "#ffd27a" };
  return { state: days <= 0 ? "À jour aujourd'hui" : `À jour au ${shortDate(last).replace(/ \d{4}$/, "")}` };
}

/** Les courtiers dont on se sert, et ceux qu'on cherche. */
export function Sources() {
  const { facts, view, meta } = useApp();
  const { ledger } = view;
  const [wanted, setWanted] = useState("");
  const [asked, setAsked] = useState<string[]>([]);
  const { busy, error, run, fail } = useAction();

  /* Le dernier fichier lu. Avant que l'appli ne le retienne, la dernière opération en donne une idée */
  const last = useMemo(() => {
    const dates = new Map<string, IsoDate>();
    for (const m of facts.movements) {
      const source = m.externalId?.split(":")[0];
      if (source && m.date > (dates.get(source) ?? "")) dates.set(source, m.date);
    }
    for (const source of dates.keys()) if (meta.imported[source]) dates.set(source, meta.imported[source]);
    return dates;
  }, [facts.movements, meta.imported]);

  const importFrom = (source: string) => (): void => nav.go("add", { source });
  const used: Row[] = BROKERS.filter((b) => last.has(b.source)).map((b) => ({ source: b.source, name: b.name, ...freshness(last.get(b.source)!, ledger.today), action: "Mettre à jour", pick: importFrom(b.source) }));
  const others: Row[] = BROKERS.filter((b) => !last.has(b.source)).map((b) => ({ source: b.source, name: b.name, state: "Disponible", action: "Importer", pick: importFrom(b.source) }));
  const noted = facts.assets.filter((a) => isNoted(ledger, a.id)).length;
  const hand: Row = { source: "hand", name: "À la main", state: noted ? plural(noted, "placement") : "Rien pour l'instant", action: "Noter", pick: () => nav.go("add", { source: "hand", pillar: 2 }) };

  const key = plain(wanted);
  const ask = (): void => {
    const parsed = brokerSchema.safeParse({ name: wanted });
    if (!parsed.success) return fail("Écris juste le nom du courtier");
    void run(async () => {
      await api.askBroker(parsed.data.name);
      setAsked((a) => [...a, key]);
      nav.say(`${parsed.data.name} : demande envoyée`);
    });
  };
  const found = [...used, ...others, hand].filter((r) => plain(r.name).includes(key));
  const missing: Row = asked.includes(key) ? { source: "other", name: wanted.trim(), state: "Demande envoyée", color: "#a5d67c" } : { source: "other", name: wanted.trim(), state: "Pas encore disponible", action: "Demander", pick: ask };
  const rows = !key ? [...used, hand] : found.length ? found : [missing];
  return (
    <section className="o-bloc">
      <h2 style={{ marginBottom: 12 }}>Mes sources</h2>
      <div className="o-chercher">
        <Field label="Chercher un courtier" type="search" value={wanted} onChange={(t) => { setWanted(t); fail(""); }} placeholder="Chercher un courtier" maxLength={40} autoComplete="off" autoCorrect="off" />
        <Icon d={ICONS.search} />
      </div>
      {rows.map((r) => (
        <div key={r.source} className="o-ligne">
          <SourceIcon source={r.source} />
          <div style={{ flex: "1 1 auto" }}><p className="o-coupe o-fort">{r.name}</p><p className="o-petit o-doux" style={r.color ? { color: r.color } : undefined}>{r.state}</p></div>
          {r.action && <button type="button" className="o-bt o-pale" style={{ flex: "none" }} aria-label={`${r.action} : ${r.name}`} disabled={busy} onClick={r.pick}>{r.action}</button>}
        </div>
      ))}
      {error && <p className="o-perte o-petit" role="alert">{error}</p>}
    </section>
  );
}
