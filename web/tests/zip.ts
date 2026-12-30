import { Buffer } from "node:buffer";
import { crc32, deflateRawSync } from "node:zlib";

/** Un petit zip, comme en fabriquent Excel et les courtiers. */
export function zip(files: Record<string, string>, packed = true): Uint8Array<ArrayBuffer> {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text);
    const body = packed ? deflateRawSync(raw) : raw;
    const title = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(packed ? 8 : 0, 8);
    local.writeUInt32LE(crc32(raw), 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(title.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    local.copy(entry, 10, 8, 26);
    entry.writeUInt16LE(title.length, 28);
    entry.writeUInt32LE(at, 42);
    parts.push(local, title, body);
    index.push(entry, title);
    at += local.length + title.length + body.length;
  }
  const table = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(table.length, 12);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, table, end]));
}

const letters = (i: number): string => (i < 26 ? "" : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
const escape = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Un classeur avec une feuille par tableau. Les textes passent par la table commune, comme dans Excel. */
export function xlsx(sheets: Record<string, (string | number)[][]>, packed = true): Uint8Array<ArrayBuffer> {
  const strings: string[] = [];
  const cell = (v: string | number, ref: string): string => {
    if (typeof v === "number") return `<c r="${ref}"><v>${v}</v></c>`;
    if (!v) return "";
    if (!strings.includes(v)) strings.push(v);
    return `<c r="${ref}" t="s"><v>${strings.indexOf(v)}</v></c>`;
  };
  const names = Object.keys(sheets);
  const pages = Object.values(sheets).map((rows) => `<worksheet><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => cell(v, letters(x) + (y + 1))).join("")}</row>`).join("")}</sheetData></worksheet>`);
  return zip(
    {
      "xl/workbook.xml": `<workbook><sheets>${names.map((n, i) => `<sheet name="${escape(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": `<Relationships>${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="t" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
      "xl/sharedStrings.xml": `<sst>${strings.map((s) => `<si><t>${escape(s)}</t></si>`).join("")}</sst>`,
      ...Object.fromEntries(pages.map((p, i) => [`xl/worksheets/sheet${i + 1}.xml`, p])),
    },
    packed,
  );
}
