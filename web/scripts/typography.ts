import type { Plugin } from "vite";

type Node = { type: string; start: number; end: number; value?: unknown };
const isNode = (x: unknown): x is Node => typeof x === "object" && x !== null && typeof (x as Node).type === "string";
const isText = (n: Node): boolean => n.type === "JSXText" || n.type === "TemplateElement" || (n.type === "Literal" && typeof n.value === "string");
const NBSP = "\u00a0";
export const french = (text: string): string => text.replace(/ (?=[:;!?»%€](?:[\s"'`.,)<]|$))/g, NBSP).replace(/« /g, `«${NBSP}`);

/** En français, « : », « ? », « ! », « % » et « € » ne passent jamais seuls à la ligne. On écrit des espaces normales, celles-ci sont posées à la construction. */
export function typography(): Plugin {
  return {
    name: "typographie",
    enforce: "pre",
    transform: {
      /* Seulement les textes : dans le code du serveur « = ? » est du SQL, et dans le moteur 3D « a ? b : c » est un programme graphique */
      filter: { id: { include: /[\\/]src[\\/](ui[\\/].+|domain[\\/].+|data[\\/].+|engine[\\/](succes|objets))\.(tsx?|js)$/, exclude: /node_modules/ } },
      handler(code, id) {
        if (!/[ ][:;!?»%€]|« /.test(code)) return null;
        const lang = id.endsWith(".tsx") ? "tsx" : id.endsWith(".ts") ? "ts" : "js";
        const texts: Node[] = [];
        const walk = (x: unknown): void => {
          if (Array.isArray(x)) return x.forEach(walk);
          if (!isNode(x)) return;
          if (isText(x)) texts.push(x);
          else for (const v of Object.values(x)) if (typeof v === "object") walk(v);
        };
        walk(this.parse(code, { lang }));
        let out = code;
        for (const { start, end } of texts) out = out.slice(0, start) + french(out.slice(start, end)) + out.slice(end);
        /* Une espace remplace une espace : aucune position ne bouge */
        return out === code ? null : { code: out, map: null };
      },
    },
  };
}
