import happy from "@/assets/pio-joie.webp";
import talking from "@/assets/pio-parle.webp";
import smile from "@/assets/pio-sourire.webp";
import worried from "@/assets/pio-inquiet.webp";

/** La tête de Pio. `letters` : ce qu'il a déjà dit, pour bouger la bouche en rythme. */
type Props = { speaking?: boolean; letters?: number; mood?: "calm" | "happy" | "worried"; big?: boolean };

export function PioFace({ speaking = false, letters = 0, mood = "calm", big = false }: Props) {
  return (
    <span className={`pose portrait${big ? " grand" : ""}`} aria-hidden="true">
      <img src={smile} alt="" />
      <img src={happy} alt="" style={{ opacity: mood === "happy" ? 1 : 0 }} />
      <img src={worried} alt="" style={{ opacity: mood === "worried" ? 1 : 0 }} />
      <img src={talking} alt="" style={{ opacity: speaking && mood !== "worried" && Math.floor(letters / 9) % 2 ? 1 : 0 }} />
    </span>
  );
}
