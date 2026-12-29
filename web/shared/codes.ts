/** Lettres et chiffres qu'on ne confond pas à la lecture : ni 0/O, ni 1/I/L. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** « abcd-efgh » et « ABCD EFGH » désignent le même code. */
export const cleanCode = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const showCode = (code: string): string => code.replace(/(.{4})(?=.)/g, "$1-");
