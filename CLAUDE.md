# Premier Million — Instructions globales (CLAUDE.md)

> **Document maître.** Tout agent Claude Code (ou contributeur humain) lit ce fichier en premier avant d'écrire la moindre
> ligne de code. En cas de conflit avec une autre doc, c'est ce fichier qui fait foi.

Suivi de patrimoine vers le premier million, en îles 3D, pour Pierre et ses amis. Tout le code est dans `web/`.
L'ancienne appli Next.js a été retirée le 30/12/2026 ; elle reste lisible dans l'historique de la branche `main`.

- Feuille de route et décisions : [`docs/refonte-v2.md`](docs/refonte-v2.md)
- Lancer, tester, mettre en ligne : [`web/README.md`](web/README.md)

---

## 1. Règles du produit

1. **Aucun montant du patrimoine ne quitte l'appareil.** Ni en euros, ni en quantité, ni en pourcentage vers l'objectif. Le serveur
   reçoit seulement `{ level, points, achievements, look }`, défini dans `web/shared/api.ts`. `look` décrit le personnage et ses objets.
   Le rang du dernier drapeau et les trophées privés n'y figurent que si la personne accepte de les montrer à ses amis.
   Seule exception, décidée le 02/01/2027 : les défis entre amis, ce qu'ils se doivent, la ceinture du groupe et la photo de son champion,
   effacée dès que la ceinture change de mains (`web/shared/bets.ts`), plus le jour habituel
   du versement et le dernier mois où il est fait. Jamais combien.
2. **Un succès qui révèle un montant** va dans `PRIVATE_IDS` (`web/shared/achievements.ts`), ne donne aucun point et suit la même case.
3. **Seuls des faits sont enregistrés** (achats, ventes, valeurs saisies). Tout le reste se recalcule, dans `web/src/domain/`.
4. **Un seul chemin d'écriture** : `app.commit()` (`web/src/data/app.ts`).
5. **Les prix passent par notre serveur**, toujours en POST : aucun nom de placement dans une adresse.
   Seul l'import BitPanda va directement de l'appareil à BitPanda, et sa clé n'est jamais enregistrée.
6. **Validation Zod** de chaque corps de requête, messages d'erreur génériques, aucun journal des requêtes.

---

## 2. Conventions de code

- **TypeScript strict partout.** Pas de `any`. Si tu en as besoin, c'est que la modélisation est mauvaise.
- `import type { Foo } from "..."` pour les types. Alias `@/` pour `web/src`, `@shared/` pour `web/shared`.
- Composants React en `PascalCase.tsx`, helpers en `camelCase.ts`, constantes en `UPPER_SNAKE_CASE`.
- Code en anglais, textes de l'appli et commentaires en français. Le moteur 3D (`web/src/engine`) est resté en français.
- **Check existant avant de créer** un composant, un helper ou un type : cherche d'abord dans `web/src/ui/parts`,
  `web/src/ui/words.ts` et `web/src/domain`. Étends ce qui couvre 80 % du besoin. Si tu hésites, propose les deux options.
- Pas de fichier mort non importé, pas de composant en double.

---

## 3. Sécurité

- **0 secret commité** : `.env`, `.dev.vars` et leurs variantes restent sur le poste. En ligne, les secrets se règlent dans
  Cloudflare. Un secret commité, même par erreur, se change tout de suite.
- **Les exports de courtiers sont personnels** : ni le fichier, ni ses montants, ni un numéro de compte dans le dépôt.
  Les tests utilisent des valeurs inventées.
- `requireSession` sur toute route qui demande un compte.
- Pas de leak d'erreur interne dans les réponses HTTP : message générique, vrai détail en log serveur.
- Pas de logs avec valeurs en euros identifiables, ni de secret, même tronqué.
- Requêtes SQL toujours préparées (`prepare` puis `bind`), jamais de valeur collée dans le texte.
- Pas de `dangerouslySetInnerHTML`, pas de `eval` ni de `Function()`.

---

## 4. Git et mise en ligne

- **Un push sur `refonte-v2` met le site en ligne** (Cloudflare construit et déploie). Tests, lint et build passent avant.
- **Aucun commit direct sur `main`.** Toujours via PR.
- Commits en français : `<type>(<scope>): <sujet>`, avec `feat`, `fix`, `chore`, `refactor`, `docs`, `style`, `test`, `perf`, `ci`.
  Exemple : `fix(imports): lit les ordres XTB dont le commentaire répète le symbole`.
- Dès qu'une tâche est terminée et résumée à l'utilisateur, l'agent commite et pousse.

---

## 5. En cas de doute

- **Question fonctionnelle ou produit** : me poser la question avant de coder. Pas de décision produit en autonomie.
- **Question technique avec plusieurs options viables** : propose 2 ou 3 options avec leurs compromis, je tranche.
- **Question d'architecture qui touche plusieurs modules** : l'écrire dans `docs/refonte-v2.md` avant d'implémenter.
