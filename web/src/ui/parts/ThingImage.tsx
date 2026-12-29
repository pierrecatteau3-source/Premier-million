import type { CSSProperties } from "react";
import sheet from "@/assets/objets.webp";

/** Un objet de la collection, découpé dans la planche. */
type Props = { n: number; size?: number; look?: "" | "terne" | "noire" };

export function ThingImage({ n, size, look = "" }: Props) {
  const image = (
    <span className={`vig ${look}`} aria-hidden="true">
      <img src={sheet} alt="" style={{ left: `${-100 * (n % 10)}%`, top: `${-100 * Math.floor(n / 10)}%` }} />
    </span>
  );
  return size ? <span style={{ "--v": `${size}px`, flex: "none" } as CSSProperties}>{image}</span> : image;
}
