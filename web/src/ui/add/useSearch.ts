import { useEffect, useState } from "react";
import type { SearchResult } from "@shared/api";
import { api } from "@/data/api";
import { todayIso } from "@/domain/dates";
import { priceNow } from "@/data/prices";

/** Cherche un placement coté. On attend une pause dans la frappe avant de demander au serveur. Vide : rien à chercher. */
export function useSearch(q: string): SearchResult[] {
  const [results, setResults] = useState<SearchResult[]>([]);
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return setResults([]);
    let live = true;
    const id = setTimeout(() => {
      /* Sans réseau, le nom tapé suffit : il se note à la main */
      api.search(text).then((found) => live && setResults(found), () => live && setResults([]));
    }, 350);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [q]);
  return results;
}

/** Le cours d'une part, en euros, tout de suite. null tant qu'on ne le connaît pas. */
export function usePrice(instrument: string | null): number | null {
  const [known, setKnown] = useState<{ instrument: string; price: number } | null>(null);
  useEffect(() => {
    if (!instrument) return;
    let live = true;
    priceNow(instrument, api, todayIso()).then((price) => live && setKnown({ instrument, price }), () => {});
    return () => {
      live = false;
    };
  }, [instrument]);
  return known && known.instrument === instrument ? known.price : null;
}
