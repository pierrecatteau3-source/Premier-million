# Premier Million, l'appli

Ton patrimoine en îles volantes. Les montants restent sur l'appareil de chacun. Le serveur donne les cours et tient les
comptes et les groupes, sans jamais voir un montant.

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

À faire une fois, avec un compte Cloudflare gratuit :

1. `npx cf auth login`
2. `npx cf d1 create --name premier-million --jurisdiction eu` crée la base, en Europe. Copie son identifiant (`uuid`) dans `server/database.json`.
3. `npm run deploy`
4. Dans le tableau de bord Cloudflare, ouvre l'appli `premier-million` et ajoute le secret `SIGNUP_CODE`.
5. Crée ton compte tout de suite : le premier inscrit est l'administrateur.

Ensuite, `npm run deploy` suffit à chaque changement. Les amis s'inscrivent avec le code d'un groupe.

Si l'étape 3 refuse de partir parce que `SIGNUP_CODE` manque, fais l'étape 4 d'abord.

## Où est quoi

| Dossier | Contenu |
|---|---|
| `src/domain` | Les calculs : valeur, courbe, risque, quêtes, succès. Sans écran ni réseau |
| `src/data` | Le coffre local, les cours, la sauvegarde, l'avancée envoyée au serveur |
| `src/engine` | Les îles en 3D |
| `src/ui` | Les écrans |
| `server` | Comptes, groupes et prix |
| `shared` | Ce que l'appli et le serveur se disent |
