# Premier Million, l'appli

Suivre et analyser son patrimoine, avec des îles volantes pour le plaisir. Le patrimoine reste sur l'appareil de chacun. Le serveur donne les cours et tient les
comptes, les groupes et les défis entre amis, sans jamais voir un placement.

## Lancer sur ce PC

Il faut Node 22.19 ou plus.

```bash
npm install
cp .dev.vars.example .dev.vars   # puis choisis un code d'inscription
npm run db:local
npm run dev                      # http://localhost:5173
```

Le premier compte créé est l'administrateur. Il s'inscrit avec le code de `.dev.vars`.

| Commande | Effet |
|---|---|
| `npm test` | Les tests : calculs, succès, serveur sur une vraie base, sources de prix |
| `npm run lint`, `npm run typecheck` | Les vérifications du code |
| `npm run build` puis `npm run preview` | La version finale, avec le mode hors ligne et la politique de sécurité |

## Mettre en ligne

Chaque push sur `refonte-v2` met l'appli à jour toute seule. Réglé une fois, sur le site de Cloudflare :

1. **Base** : une base D1 `premier-million`, juridiction Europe. Son identifiant est dans `server/database.json`.
2. **Jeton** : un jeton d'API fait avec le modèle « Edit Cloudflare Workers », avec le droit « Account, D1, Edit » et sans droit sur les domaines. Sans D1, le schéma de la base ne peut pas se mettre à jour.
3. **Appli** : un Worker « Hello World » nommé `premier-million`, sans Cloudflare Access, avec le secret `SIGNUP_CODE`.
4. **GitHub** : dans Settings, Builds, ce dépôt est relié avec ces réglages :

| Réglage | Valeur |
|---|---|
| Branche | `refonte-v2` |
| Dossier racine | `web` |
| Build command | `npm run build` |
| Deploy command | `npm run db:remote && npx cf deploy --prebuilt --force` |
| API token | celui de l'étape 2 |

`--force` écrase les réglages faits à la main dans le tableau de bord, sauf les secrets : la référence est `cloudflare.config.ts`.

Les notifications n'ont rien à régler : leur clé se crée toute seule dans la base. Trois tâches planifiées (`cloudflare.config.ts`) font le ménage,
rappellent le versement le matin et demandent le résultat des défis le soir.

Le premier inscrit est l'administrateur. Les amis s'inscrivent avec le code d'un groupe.
Pour déployer depuis ce PC : `npx cf auth login`, puis `npm run deploy`.

## Où est quoi

| Dossier | Contenu |
|---|---|
| `src/domain` | Les calculs : valeur, courbe, avenir, quêtes, succès. Sans écran ni réseau |
| `src/data` | Le coffre local, les cours, la sauvegarde, l'avancée envoyée au serveur |
| `src/engine` | Les îles en 3D |
| `src/ui` | Les écrans : `analyse`, `add` (import et saisie), `settings`, `tool` (barres et style communs), `islands` (le jeu) |
| `server` | Comptes, groupes, prix, défis, ceinture, paris de groupe, ardoise et notifications |
| `shared` | Ce que l'appli et le serveur se disent |
