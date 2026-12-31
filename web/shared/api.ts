import * as z from "zod/mini";
import { PUBLIC_IDS } from "./achievements";

/** Ce que l'appli et le serveur se disent. Aucun montant ne figure ici. */
export type IsoDate = string;

/* ── Compte ── */
export const pseudoSchema = z.string().check(z.trim(), z.regex(/^[\p{L}\p{N}_-]{3,20}$/u, "Entre 3 et 20 lettres ou chiffres, sans espace"));
/** La clé dérivée du mot de passe sur l'appareil. Le mot de passe lui-même n'est jamais envoyé. */
export const keySchema = z.string().check(z.regex(/^[0-9a-f]{64}$/));
const codeSchema = z.string().check(z.trim(), z.minLength(4), z.maxLength(64));

export const signupSchema = z.object({ pseudo: pseudoSchema, key: keySchema, code: codeSchema });
export const loginSchema = z.object({ pseudo: pseudoSchema, key: keySchema });
export const resetSchema = z.object({ pseudo: pseudoSchema, key: keySchema, code: codeSchema });
export const passwordSchema = z.object({ key: keySchema, newKey: keySchema });
export const deleteAccountSchema = z.object({ key: keySchema });
export const adminResetSchema = z.object({ userId: z.uuid() });

/** L'avancée envoyée au serveur : niveau, points et succès qui ne révèlent aucun montant. */
export const progressSchema = z.object({
  level: z.int().check(z.minimum(1), z.maximum(1000)),
  points: z.int().check(z.minimum(0), z.maximum(1_000_000)),
  achievements: z.array(z.enum(PUBLIC_IDS)).check(z.maxLength(PUBLIC_IDS.length)),
});
export type PublicProgress = z.infer<typeof progressSchema>;

export interface Me {
  id: string;
  pseudo: string;
  isAdmin: boolean;
  createdAt: number;
  progress: PublicProgress | null;
}

export interface AdminUser {
  id: string;
  pseudo: string;
  createdAt: number;
}

/* ── Courtiers demandés ── */
/** Le nom d'un courtier que l'appli ne lit pas encore. Au moins une lettre, et jamais de quoi écrire un message. */
export const brokerSchema = z.object({ name: z.string().check(z.trim(), z.regex(/^(?=.*\p{L})[\p{L}\p{N} .&'’+-]{2,40}$/u, "Écris juste le nom du courtier")) });
export interface BrokerRequest {
  name: string;
  count: number;
}

/* ── Groupes ── */
export const groupNameSchema = z.object({ name: z.string().check(z.trim(), z.minLength(1, "Donne un nom au groupe"), z.maxLength(30, "30 caractères au plus")) });
export const joinSchema = z.object({ code: codeSchema });

export interface GroupMember {
  id: string;
  pseudo: string;
  isOwner: boolean;
  joinedAt: number;
  progress: PublicProgress | null;
}

export interface Group {
  id: string;
  name: string;
  code: string;
  isOwner: boolean;
  members: GroupMember[];
}

/* ── Prix ── */
export const MAX_QUOTES = 12;
const isoDate = z.string().check(z.regex(/^(19|20)\d{2}-\d{2}-\d{2}$/));
export const searchSchema = z.object({ q: z.string().check(z.trim(), z.minLength(2), z.maxLength(60)) });
export const quotesSchema = z.object({ instruments: z.array(z.string().check(z.maxLength(60))).check(z.minLength(1), z.maxLength(MAX_QUOTES)) });
export const historySchema = z.object({ instrument: z.string().check(z.maxLength(60)), from: isoDate });
export const recentSchema = z.object({ instrument: z.string().check(z.maxLength(60)) });
export const ratesSchema = z.object({ currency: z.string().check(z.regex(/^[A-Z]{3}$/)), from: isoDate });

export interface SearchResult {
  instrument: string;
  name: string;
  symbol: string;
  kind: "fund" | "stock" | "crypto";
  place: string;
}

export interface PriceQuote {
  instrument: string;
  price: number;
  currency: string;
  /** Heure du cours, en millisecondes */
  at: number;
  source: string;
}

export interface PriceHistory {
  instrument: string;
  currency: string;
  source: string;
  points: [IsoDate, number][];
  /** Divisions d'actions : [date, multiplicateur de quantité]. Les cours en tiennent déjà compte */
  splits: [IsoDate, number][];
}

/** Les huit derniers jours, au quart d'heure. */
export interface PriceRecent {
  instrument: string;
  currency: string;
  source: string;
  /** [heure en millisecondes, cours] */
  points: [number, number][];
}

export interface RateHistory {
  currency: string;
  /** Unités de la devise pour 1 € */
  points: [IsoDate, number][];
}

export interface ApiError {
  error: string;
}
