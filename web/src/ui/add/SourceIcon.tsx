import { Icon, ICONS } from "../tool/Icon";
import { brokerOf } from "./brokers";

/** L'icône d'un courtier, ou un crayon pour ce qui est noté à la main. */
export function SourceIcon({ source, small = false }: { source: string; small?: boolean }) {
  const broker = brokerOf(source);
  return (
    <span className={`o-icone${small ? " o-petite" : ""}`} aria-hidden="true">
      {broker ? <img src={broker.icon} alt="" width={48} height={48} /> : <Icon d={source === "hand" ? ICONS.pencil : ICONS.plus} size={small ? 17 : 22} />}
    </span>
  );
}
