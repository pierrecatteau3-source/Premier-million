import bitpanda from "@/assets/bitpanda.webp";
import tradeRepublic from "@/assets/trade-republic.webp";
import xtb from "@/assets/xtb.webp";
import { SOURCES } from "@/data/imports";

export interface Broker {
  source: string;
  name: string;
  icon: string;
  help: string;
}

const broker = (source: string, icon: string, help: string): Broker => ({ source, name: SOURCES[source]!, icon, help });

/** Un courtier de plus : un lecteur dans data/imports, une icône, et une ligne ici. */
export const BROKERS: Broker[] = [
  broker("xtb", xtb, "Dans XTB, ouvre l'historique du compte et exporte-le en Excel."),
  broker("traderepublic", tradeRepublic, "Dans Trade Republic, demande l'export des transactions en CSV."),
  broker("bitpanda", bitpanda, "Dans Bitpanda, exporte l'historique de tes opérations en CSV."),
];
export const brokerOf = (source: string): Broker | undefined => BROKERS.find((b) => b.source === source);
