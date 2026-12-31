/** Lit les fichiers des courtiers sur l'appareil, sans bibliothèque : un tableau de lignes par feuille. */
export interface Sheet {
  name: string;
  rows: string[][];
}

export const MAX_FILE = 20_000_000;

/** Un CSV, quel que soit son séparateur. Les guillemets peuvent contenir le séparateur et des retours à la ligne. */
export function readCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, "");
  /* Les colonnes peuvent venir après quelques lignes de présentation */
  const head = body.split(/\r?\n/, 12).find((line) => /[,;\t]/.test(line)) ?? "";
  const separator = [",", ";", "\t"].map((s): [string, number] => [s, head.split(s).length]).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (body[i + 1] === '"') cell += body[++i]!;
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === separator) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && body[i + 1] === "\n") i++;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** Les fichiers d'un zip, décompressés à la demande par le navigateur. */
async function unzip(data: ArrayBuffer): Promise<(name: string) => Promise<string | null>> {
  const view = new DataView(data);
  const bytes = new Uint8Array(data);
  const decoder = new TextDecoder();
  /* La table des matières est à la fin du fichier */
  let end = data.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("Zip illisible");
  const entries = new Map<string, { at: number; size: number; packed: boolean }>();
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0 && view.getUint32(at, true) === 0x02014b50; n--) {
    const [nameSize, extra, comment] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true)];
    entries.set(decoder.decode(bytes.subarray(at + 46, at + 46 + nameSize)).replace(/\\/g, "/"), { at: view.getUint32(at + 42, true), size: view.getUint32(at + 20, true), packed: view.getUint16(at + 10, true) !== 0 });
    at += 46 + nameSize + extra + comment;
  }
  return async (name) => {
    const e = entries.get(name);
    if (!e) return null;
    const start = e.at + 30 + view.getUint16(e.at + 26, true) + view.getUint16(e.at + 28, true);
    const part = bytes.slice(start, start + e.size);
    return e.packed ? new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text() : decoder.decode(part);
  };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string): string => s.replace(/&(#x?[\da-f]+|\w+);/gi, (all, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1]!.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e] ?? all)));
const attribute = (tag: string, name: string): string => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1] ?? "";
/** Tout le texte d'une cellule, même découpé en morceaux de styles différents. */
const textOf = (xml: string): string => decode([...xml.matchAll(/<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => m[1]!).join(""));
const column = (ref: string): number => [...ref.replace(/[^A-Z]/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Un classeur Excel : ses feuilles, avec les nombres et les dates tels qu'ils sont écrits. */
export async function readXlsx(data: ArrayBuffer): Promise<Sheet[]> {
  const file = await unzip(data);
  const [book, links, shared] = await Promise.all([file("xl/workbook.xml"), file("xl/_rels/workbook.xml.rels"), file("xl/sharedStrings.xml")]);
  if (!book) throw new Error("Classeur illisible");
  const targets = new Map([...(links ?? "").matchAll(/<(?:\w+:)?Relationship\b([^>]*)>/g)].map((m) => [attribute(m[1]!, "Id"), attribute(m[1]!, "Target")]));
  const strings = [...(shared ?? "").matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => textOf(m[1] ?? ""));
  const sheets = [...book.matchAll(/<(?:\w+:)?sheet\b([^>]*)>/g)].map((m, i) => ({ name: decode(attribute(m[1]!, "name")), target: targets.get(attribute(m[1]!, "(?:\\w+:)?id")) ?? `worksheets/sheet${i + 1}.xml` }));
  return Promise.all(
    sheets.map(async ({ name, target }) => {
      const xml = (await file(target.startsWith("/") ? target.slice(1) : `xl/${target}`)) ?? "";
      const rows = [...xml.matchAll(/<(?:\w+:)?row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)].map((r) => {
        const row: string[] = [];
        for (const c of (r[1] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
          const ref = attribute(c[1]!, "r");
          const at = ref ? column(ref) : row.length;
          const inner = c[2] ?? "";
          const raw = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(inner)?.[1] ?? "";
          const type = attribute(c[1]!, "t");
          while (row.length < at) row.push("");
          row[at] = type === "s" ? (strings[Number(raw)] ?? "") : type === "inlineStr" ? textOf(inner) : decode(raw);
        }
        return row;
      });
      return { name, rows };
    }),
  );
}
