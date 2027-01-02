import { PHOTO_HEIGHT, PHOTO_WIDTH } from "@shared/bets";

/** Le plus grand envoi accepté, en caractères. */
const LIMIT = 200_000;

/** Une photo de l'appareil, recadrée sur le visage et réduite. Rien d'autre ne part : ni le fichier, ni le lieu, ni la date. */
export async function toPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [PHOTO_WIDTH, PHOTO_HEIGHT];
    const scale = Math.max(PHOTO_WIDTH / img.naturalWidth, PHOTO_HEIGHT / img.naturalHeight);
    const [w, h] = [PHOTO_WIDTH / scale, PHOTO_HEIGHT / scale];
    /* Un visage est plus souvent dans le haut de l'image */
    canvas.getContext("2d")!.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) * 0.35, w, h, 0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
    for (const quality of [0.85, 0.7, 0.5]) {
      const data = canvas.toDataURL("image/jpeg", quality).split(",")[1]!;
      if (data.length <= LIMIT) return data;
    }
  } catch {
    /* Un fichier qui n'est pas une image, ou que le navigateur ne sait pas lire */
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error("Cette photo ne se lit pas. Prends-en une autre.");
}
