import { bindings, defineConfig, triggers } from "cf/config";
import database from "./server/database.json" with { type: "json" };

export default defineConfig({
  worker: {
    name: "premier-million",
    compatibilityDate: "2026-12-01",
    entrypoint: "server/index.ts",
    /* Le site et l'API ont la même adresse : le cookie de session ne sort jamais du domaine */
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: ["/api/*"] },
    /* La nuit le ménage, à 10 h ou 11 h à Paris le rappel du versement, à 18 h ou 19 h les paris à trancher */
    triggers: ["17 3 * * *", "3 9 * * *", "3 17 * * *"].map((schedule) => triggers.scheduled({ schedule })),
    /* Pas de journal des requêtes : on ne garde pas la trace de qui demande quoi */
    observability: { enabled: false },
    env: {
      DB: bindings.d1(database),
      SIGNUP_CODE: bindings.secret(),
    },
  },
});
