import type { View } from "@/data/progress";
import { rateOf, type Base } from "@/domain/future";
import type { Facts } from "@/domain/types";

/** D'où partent toutes les projections : celles des îles et la date de l'objectif. */
export const baseOf = ({ profile }: Facts, { context }: View): Base => ({ value: context.value, aside: profile.emergencyFund, saving: profile.monthlySaving, rate: rateOf(context.pillars) });
