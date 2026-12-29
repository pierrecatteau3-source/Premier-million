import { bindings, defineConfig, triggers } from "cf/config";
import database from "./server/database.json" with { type: "json" };

export default defineConfig({
  worker: {
    name: "premier-million",
    compatibilityDate: "2026-12-01",
    entrypoint: "server/index.ts",
    /* Le site et l'API ont la même adresse : le cookie de session ne sort jamais du domaine */
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: ["/api/*"] },
    triggers: [triggers.scheduled({ schedule: "17 3 * * *" })],
    /* Pas de journal des requêtes : on ne garde pas la trace de qui demande quoi */
    observability: { enabled: false },
    env: {
      DB: bindings.d1(database),
      SIGNUP_CODE: bindings.secret(),
    },
  },
});
