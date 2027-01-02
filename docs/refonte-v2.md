# Premier Million v2 : feuille de route

Mise à jour le 02/01/2027. Branche `refonte-v2`, en ligne sur Cloudflare. Ce fichier remplace la carte
de la refonte du même jour. **Décidé** = validé par Pierre. **Proposé** = mon choix, à confirmer.

## 1. Où on en est

| Morceau | État |
|---|---|
| Design : 4 îles, 5 mondes, 15 drapeaux, 75 succès, 75 objets, journal | Validé par Pierre le 01/01/2027 et codé (section 2 quater) |
| Code de la nouvelle app | **Écrit en entier dans `web/`**, sauf le classement. **En ligne depuis le 30/12/2026**, un push sur `refonte-v2` déploie |
| Parcours de l'utilisateur | **Refait le 31/12/2026** : compte, placements, Analyse (section 2 ter). Les îles sont derrière un bouton, **refaites le 01/01/2027** |
| Tests | Plus de 360 tests automatiques, et le parcours complet dans Chrome, sur téléphone et ordinateur |
| Ancienne app | Diagnostic fait (annexes 8 et 9), code retiré de `refonte-v2` le 30/12/2026. Elle tourne encore sur Railway depuis `main` |

Pas encore vérifié : les sources de prix **depuis Cloudflare**, l'import Bitpanda et celui de Trade Republic **avec un vrai fichier** (celui de XTB est vérifié ; la clé Bitpanda ne dépanne que jusqu'au 31/01/2027), et l'appli **sur un vrai iPhone**.

## 2. Ce que veut Pierre (décidé)

- Une application où **les données restent chez chaque utilisateur**, pour limiter les coûts d'hébergement.
- Un **classement entre amis**.
- Pas de migration de l'ancienne app : il réimporte ses données.
- 5 îles (Accueil, Patrimoine, Analyse, Théâtre, Réglages) et un volcan caché qui porte les succès.
- Un objet par succès, des succès secrets avec indices, un œuf par catégorie complète, le journal en livre.
- Un succès gagné reste gagné, même si le marché baisse.
- Tous les prix passent par notre serveur : l'utilisateur n'a rien à configurer. 15 min de retard conviennent.
- Un **compte utilisateur** pour suivre l'avancée. Le patrimoine, lui, reste sur l'appareil.
- Un seul appareil par personne pour le moment.
- Appli web ajoutée à l'écran d'accueil de l'iPhone, sans passer par l'App Store.
- Plusieurs groupes par personne, avec un code d'invitation. Entre amis seulement. Le classement vient après.

## 2 bis. Le parcours (décidé et codé le 30/12/2026)

**Le début**, remplacé le 31/12/2026 par la section 2 ter : Pio racontait. Bonjour, la carte dans la brume, puis trois questions (objectif, épargne du mois, année de
naissance), puis « Tu as déjà des placements ? ». Si oui : fichiers des courtiers
(plusieurs d'un coup, XTB et Trade Republic mélangés), saisie groupée à la main, BitPanda ou sauvegarde. Après chaque
import on revient à cette liste, qui montre ce qui est déjà là, jusqu'à « J'ai tout mis ». `src/ui/Story.tsx` ne raconte plus que l'arrivée des îles.

**Les îles sortent de la brume** une par une. Une île ouverte le reste, même si le marché baisse. Les seuils sont dans
`src/domain/unlocks.ts`, l'état dans `progress.marks` (`ile:<n>` ouverte, `vu:<n>` visitée).

| Île | S'ouvre |
|---|---|
| Accueil, Réglages | Tout de suite |
| Patrimoine | Au premier placement |
| Analyse | À 3 placements, ou à 3 000 € |
| Théâtre | À 8 succès |
| Volcan | À 15 succès. C'est une surprise : rien ne l'annonce, on voit seulement de la fumée. Le premier toucher lance un film de 9 s |

**On touche l'île, pas des boutons.** Les panneaux de droite sont cachés. Un objet touchable brille sous le curseur. Le
toucher rapproche la caméra et ouvre sa fiche, le toucher encore (ou Échap, ou le vide) referme. Toucher Pio ouvre le menu
de l'île. Rien ne clignote tout seul : les objets ne brillent plus à tour de rôle, ni à l'arrivée ni dans le vide (31/12/2026).

| Île | Objets |
|---|---|
| Accueil | Drapeaux, maison (série, objet à gagner), feu de camp (groupes) |
| Patrimoine | Un ballon par placement (taille : poids dans le portefeuille ; hauteur : gain ; rouge et fumée : perte), tableau de vol (tout le portefeuille d'un coup d'œil), coffre (courbe et mouvements), ballon à plat (ajouter) |
| Analyse | Grande pancarte (l'analyse complète), quatre quartiers, machine à voyager dans le temps, nuage noir (tempête) |
| Théâtre | Un socle par emplacement, de la tête au copain : il montre ce que Pio porte, ou reste vide. Rideau (toute la collection) |
| Réglages | Moulin, télescope, machine à vapeur, livre (journal), coffre blindé (données et compte) |
| Volcan | Un nid par catégorie, le volcan |

**Import des courtiers** (`src/data/imports/`), lu sur l'appareil. XTB : Excel, feuille « Cash Operations », comptes en
euros seulement. Trade Republic : CSV « Transaktionsexport ». Le format XTB est vérifié sur un vrai export, celui de
Trade Republic vient d'une description publique. Refaire un import ne compte rien deux fois. Des ventes sans leurs achats sont signalées.

**Les noms** ne s'affichent que pour l'objet sous le curseur (ou choisi au clavier) et disparaissent quand on le quitte.

**La carte** : on clique sur une île pour l'ouvrir. La molette n'ouvre jamais une île, même avec Ctrl. Depuis une île,
Ctrl + molette arrière ramène à la carte.

**L'île Analyse ne montre que du réel.** Un pilier vide est un chantier, sans bâtiment ni montant. Sans répartition choisie
par l'utilisateur, aucune cible n'est affichée. La tempête et la machine à voyager dans le temps affichent « Futur simulé »
et « Revenir à mes vrais chiffres », et s'effacent en quittant l'île.

**Les objets gagnés** : « Mes objets » au théâtre, une colonne par emplacement (tête, visage, cou, tenue, dos, main, pieds,
copain), puis les décors des îles.

**Le rythme des succès** : importer un historique ne donne presque rien, 2 ou 3 succès le premier jour. Les succès de
régularité et les points par mois comptent à partir de l'arrivée dans l'appli. Les seuils sont dans
`src/domain/achievements.ts`.

## 2 ter. L'outil d'analyse (décidé et codé le 31/12/2026)

Pierre veut d'abord un outil d'analyse, avec un début très simple. La maquette v6 est validée. Les îles restent, derrière
un bouton. Cette section l'emporte sur la 2 bis quand elles se contredisent.

**Navigation** (`src/ui/nav.ts`, `src/ui/Shell.tsx`) : l'appli s'ouvre sur **Analyse**. Une barre porte Analyse, Ajouter,
Réglages et Mes îles. Le titre jaune donne le nom de la partie qu'on lit en défilant, et quatre logos de période
apparaissent dans la barre quand les boutons sont passés dessous. Le moteur 3D n'est chargé qu'en ouvrant les îles : leur écran d'attente s'affiche dès le toucher
(`nav.arriving`), et le moteur se construit après. Sur les îles, la barre nomme l'île ou « Ton archipel », et le bouton
« Toutes les îles » y remplace le logo.

**Pas de profils.** Une appli, une personne. Aucun tri par courtier non plus.

**Le début, en deux écrans** : créer son compte, puis « Où sont tes placements ? ». Cet écran d'import est aussi la page
« Ajouter ». Chaque fichier choisi est rangé tout de suite, et la croix retire exactement ce qu'il a apporté.

**Périodes** : 1 jour, 1 mois, 1 an, tout. Plus de 7 jours.

**Noté à la main** (`src/domain/noted.ts`) : une valeur suffit. Prix et date d'achat sont facultatifs.

| Ce qui manque | Ce que fait l'appli |
|---|---|
| Le prix d'achat | `costUnknown` : la plus-value s'affiche « — ». L'achat compte pour la valeur du départ, le total ne gagne rien d'inventé |
| La date d'achat | `dateUnknown` : l'achat est placé un an et un jour plus tôt, ou au tout premier achat du compte. Pour un bien sans cours, valeur plate depuis, donc aucun gain inventé. Pour une crypto, une action ou l'or, la courbe suit le vrai cours : le gain sur 1 an suppose qu'on l'avait déjà. Hors du calcul « par an » |
| Rien | Entre le prix d'achat et la valeur d'aujourd'hui, la courbe monte en ligne droite |

**L'or suit son cours** : instrument `metal:XAU`, quantité en grammes, prix Yahoo `GC=F` (dollars l'once) divisé par
31,1035. Comparé à Xetra-Gold (un gramme, en euros) sur cinq jours : moins de 0,6 % d'écart.

**Bitpanda** : lecture de l'export CSV, cryptos seulement. L'accès par clé ferme le 31/01/2027 ; il n'est proposé que si
le fichier n'est pas reconnu. Un achat déjà pris par clé n'est pas compté deux fois.

**Courtier demandé** : le serveur garde le nom du courtier et combien de fois il a été demandé, jamais qui l'a demandé.

**Équilibrer** (`src/domain/actions.ts`) : un bouton dans le détail de la répartition ouvre quelques gestes. Chacun dit ce qu'il
change : la date du million, et ce qu'on perdrait si tout chute. On vise la cible choisie, ou à défaut le repère du chapitre (section 2 quinquies) : où verser l'épargne du
mois, puis quoi déplacer. Sans cible choisie, un déplacement ne dépasse pas un dixième du total et n'aggrave jamais la chute.
Jamais de vente d'immobilier. L'ordre des gestes et leurs raisons changent avec le chapitre.

### Une page courte, des chiffres justes (décidé et codé le 02/01/2027)

Une revue de l'appli a jugé l'analyse trop longue, et quelques chiffres faux. Pierre a validé le plan qui suit. Cette partie
l'emporte sur ce qui précède.

**Quatre blocs, toujours dans cet ordre** : ton total et sa courbe, avec « J'ai versé » ; l'objectif ; la répartition ; les placements.
Tout le reste s'ouvre au toucher, par « Détails ».

| Bloc | Ce que le détail ajoute |
|---|---|
| Courbe | Versé, revenus, frais, gain par an. Mois par mois. Année par année. La pire baisse. Comparé à un fonds monde |
| Objectif | Trois scénarios, le total en euros d'aujourd'hui, et ce que change un versement plus gros |
| Répartition | Ce qu'on perdrait si tout chute, et ce qui pèse le plus |
| Un placement | La courbe de son prix, avec les achats, les ventes et le prix payé en moyenne |

« Qui gagne, qui perd » et la note de risque sur 100 sont retirés. Les gains en euros sont dans Placements. Le pays, le secteur et
les impôts (PEA, CTO) ont été laissés de côté.

**Un seul total** : placements et argent de côté, partout le même nombre.

**Un seul nom par catégorie** (`PILLAR_NAMES`) : Actions, Crypto, Immobilier, Stable. À l'import, un fonds d'obligations ou d'or va dans
Stable, un produit qui suit le bitcoin dans Crypto (`pillarOfListed`). Ce qui était déjà importé garde sa catégorie : elle se change dans
« Nom et catégorie ».

**Rien d'inventé** : sans date d'achat, un placement reste plat jusqu'au jour où il a été noté, même s'il a un cours. Il compte dans le
total, jamais dans le gain. Cette règle remplace celle du tableau « Ce qui manque ».

**Verser** : noter à la main un placement déjà là ajoute un achat, et un lien permet de corriger plutôt sa valeur. « J'ai versé » fait la même
chose en deux touches. Si un fichier de courtier apporte ensuite le même achat (moins de 7 jours et de 25 % d'écart), il remplace la note,
et la croix du fichier la remet. Un achat daté du mois passé, arrivé en retard, coche la quête de ce mois, jusqu'à trois mois en arrière.

**L'avenir** (`src/domain/future.ts`) : le rendement se déduit de la répartition, 7 % par an pour les actions et la crypto, 4 % pour
l'immobilier, 2,5 % pour le stable. Prudent et Bon encadrent Moyen. L'inflation est comptée à 2 % par an. Ce sont des hypothèses, toutes au
début du fichier. Le réglage « Rendement par an » est retiré.

**Le fonds monde** (`src/domain/detail.ts`) : les mêmes versements, aux mêmes dates, dans Amundi MSCI World. Son cours n'est demandé au serveur
que lorsqu'on ouvre ce détail (`app.compareSince`), comme n'importe quel autre prix : le serveur n'apprend rien sur les placements.

**Le prix de chaque placement** (ajouté le 02/01/2027, demandé par Pierre) : une colonne « Prix » dans Placements, sous le nom
sur téléphone. Un placement touché montre son prix sous le montant détenu, puis, dans « Ta position », le prix actuel, la
quantité et le prix payé en moyenne. L'or se lit au gramme. Un bien sans cours, ou dont le cours est introuvable, affiche « — » :
le prix payé n'est jamais montré comme un prix du jour.

**Réglages** : trois onglets, Connexions, Mes infos, Données.

## 2 quater. L'archipel (décidé sur maquette et codé le 01/01/2027)

L'analyse et les réglages ont leurs boutons : les îles servent à la vue d'ensemble, au personnage et aux amis. Cette section
l'emporte sur la 2 bis et la 2 ter quand elles se contredisent.

**Décidé par Pierre**

| Sujet | Décision |
|---|---|
| Îles | Quatre : Accueil (0), Arène (2), Théâtre (3), Succès (5). Patrimoine et Réglages sont retirées, et plus aucune île n'est dans la brume |
| Accueil | Trois chiffres : total, hausse en % depuis le début, gain du jour. Dessus : montagne, journal, quêtes, maison, feu de camp |
| Drapeaux | Quinze, de 1 000 € à 1 000 000 €. Un drapeau planté le reste, même si le marché baisse |
| Mondes | Cinq mondes de trois niveaux : Prairie, Mer, Oasis, Banquise, Lave. Le monde avance tout seul à chaque drapeau |
| Parcours | Un niveau de chaque monde, puis on repart à la Prairie un niveau plus haut. Le quinzième drapeau ouvre « Le million », un monde à part |
| Niveaux | D'un niveau à l'autre, tout change : sol, ciel, montagne, maison, plantes, animaux, navette. Restent en place : journal, quêtes, feu de camp, décors |
| Remplissage | Un niveau garde le précédent en le transformant. Au niveau 3, cinq zones sont occupées : l'île, son bord, entre les îles, l'horizon et le ciel. Au niveau 2, trois au moins |
| Décors | Seuls les objets gagnés se choisissent, depuis la maison. Les gros objets (montagne, maison, volcan, rideau) suivent le monde |
| Quêtes | Utiles seulement, tirées du vrai portefeuille : deux au plus par semaine et par mois, aucune s'il n'y a rien d'utile |
| Maison | Les douze derniers mois, gagnants et perdants, le meilleur et le pire. C'est là qu'on décore l'île |
| Arène | Là où on parie entre amis : ring, tableau, gong, gradins, statue du champion (section 2 septies). Elle a remplacé la Simulation le 02/01/2027 |
| Succès | La grande île, un nid par catégorie. Le volcan dort jusqu'à 15 succès |
| Personnage | On le nomme et on le dessine à la première visite des îles, à la façon des personnages de Wii. Modifiable au Théâtre |
| Théâtre | Ouvert dès le début. Toucher un objet le met tout de suite, même pas encore gagné : dans ce cas, c'est à l'essai |
| Déplacement | Clic droit pour marcher, clic gauche pour toucher. Au doigt, toucher suffit. Il contourne les objets |
| Amis | On visite leur île depuis le feu de camp : monde, personnage, tenue, décors, trophées, drapeaux. Leur monde montre leur niveau : « Mer, niveau 2 » |
| Partage | Une case, cochée par défaut, montre les drapeaux et les trophées. Décochée, on garde le monde de départ, sans drapeau. Jamais un montant |
| Bord des îles | Dans l'Oasis, la Banquise et la Lave, un fossé d'eau ou de lave entoure chaque île : on voit d'un coup d'œil où elle finit |
| Avertissements | Aucun texte du genre « rien n'est garanti » ou « pas un conseil » |
| IA | Pas pour l'instant |

**Architecture**

- Les numéros des îles ne changent pas : ils sont enregistrés dans `progress.marks`. Les îles 1 et 4 sont `retiree`.
- `domain/flags.ts` : les quinze drapeaux, l'avancée vers le suivant, et le mois de chacun, recalculé depuis les mouvements.
- `domain/quests.ts` : `monthPlan` répartit l'épargne du mois, `questsOf` en tire les quêtes. Une quête finie est notée dans `progress.quests`.
- `progress` gagne `name`, `avatar`, `outfits`, `flags` (le plus haut rang planté), `cheered` (les drapeaux déjà fêtés) et `shares` (la case).
- **Ce qui part au serveur en plus** : `look` = nom et apparence du personnage, objets portés et posés et, si la case est cochée, le rang
  du dernier drapeau et les trophées privés. Jamais la valeur du drapeau ni l'avancée vers le suivant. Rangé dans `users.look` (migration
  `0003`). Case décochée, le serveur n'a ni l'un ni l'autre et refuse un objet qui trahirait un montant.
- Le rang d'un drapeau dit à peu près où on en est : c'est voulu, et c'est écrit à côté de la case.
- `engine/visages.js` : les choix du personnage, sans 3D, lus aussi par l'appli. `engine/marche.js` : une grille par île et le plus
  court chemin. `engine/places.js` : où se pose chaque décor. `engine/mondes-liste.js` : les mondes et leur ordre.
  `engine/paysages.js` : le jour et la lumière de chaque monde, la Mer, et le passage de l'un à l'autre.
- `engine/terres.js` : le socle des mondes posés au sol (relief, fossés, objets semés autour). `oasis.js`, `banquise.js` et `lave.js`
  y décrivent leurs sols dans `TERRES`.
- `engine/paliers.js` : un palier, c'est un monde à un niveau donné. Seize en tout, décrits dans `PALIERS` (`ciel0`, `ciel1`…, `or0`) par le
  fichier de leur monde : `prairie.js`, `mer.js`, `oasis.js`, `banquise.js`, `lave.js`, `million.js`. Chacun donne son ciel, sa lumière, son sol,
  sa maison, ses plantes et tout ce qui entoure les îles. Le haut du fichier explique chaque réglage.
- `mondes-liste.js` : l'ordre des mondes, le nom de chaque étape et sa navette, sans 3D, lus aussi par l'appli. `mondeDe(drapeaux)` donne le palier.
- Les pièces communes : `chantier.js` (formes et matières), `batiments.js`, `faune.js`, `flotte.js` et `etendues.js` (mer, lave, nuages).
- `ui/islands/` : une fiche par objet touché. `ui/game.ts` tient l'état des îles et parle au moteur.

## 2 quinquies. Les chapitres, et la nouvelle Lave (décidé et codé le 02/01/2027)

Pierre a demandé les deux et laissé le choix des détails : ce qui suit est à relire par lui.

### Trois chapitres, puis un épilogue

Un chapitre, c'est un tour des cinq mondes. Plus la somme grandit, plus on change de souci : d'abord verser, puis ne pas
tout mettre au même endroit, puis ne pas perdre ce qu'on a mis des années à bâtir.

| | 1. Poser les bases | 2. Élargir | 3. Protéger |
|---|---|---|---|
| Budget | jusqu'à 20 000 € (drapeaux 1 à 5) | jusqu'à 150 000 € (6 à 10) | jusqu'à 1 000 000 € (11 à 15) |
| L'idée | Ce que tu verses compte plus que ce que tu choisis | Un seul pilier ne suffit plus | Une baisse coûte plus qu'une année d'épargne |
| Placements | L'argent de côté, puis un fonds large | Plusieurs piliers : immobilier, quelques actions, un peu de crypto | Moins de paris, plus de stable, et des revenus |
| Repère de répartition (actions, crypto, immobilier, autre) | 80, 5, 0, 15 | 55, 10, 25, 10 | 40, 5, 25, 30 |
| Un placement seul, au plus | 30 % | 20 % | 10 % |
| Argent de côté | 1 mois de dépenses, puis 3 | 3 mois | 6 mois |
| Le personnage | L'apprenti | L'explorateur | Le capitaine |
| À gagner | Cochon tirelire, bouclier, bouquet, parapluie | Biplan, marmite, hotte, casque doré | Voilier, haut-de-forme, tortue, casquette de marin |
| Au bout | Lunettes d'aviateur (20 000 €) | Mallette pleine (150 000 €) | Couronne du million |

- **Le film** : le cinquième et le dixième drapeau plantés, le décor change, puis le film du chapitre se lance, 24 secondes. La caméra fait le
  tour de la montagne pendant que quatre scènes se suivent : le bilan (les drapeaux plantés), le titre, l'idée en dessin animé avec ses vrais chiffres
  (le cochon tirelire, le plateau qui penche sur un seul pilier, le voilier dans la tempête), puis la stratégie (la répartition qui glisse de
  l'ancien repère au nouveau, et trois règles). Il finit sur un récapitulatif. Un clic passe à la scène suivante, « Passer » va au récapitulatif.
  Il se joue une fois par chapitre (`progress.marks`, « chapitre:2 »), y compris la première fois pour quelqu'un qui arrive, et se revoit depuis
  la fiche du chapitre. Le quinzième drapeau joue l'épilogue. Si l'appareil demande moins d'animations, seul le récapitulatif s'affiche.
- **Ce que dit Pio** (`ui/pio.ts`, demandé par Pierre le 02/01/2027) : le personnage touché donne une phrase sur les vrais placements, puis
  les trois règles du chapitre, tenues ou pas. La phrase se relit dans la fiche du chapitre et en haut d'« Équilibrer ». Tout est calculé sur
  l'appareil, jamais envoyé.

| | 1. Poser les bases | 2. Élargir | 3. Protéger |
|---|---|---|---|
| Sa phrase | Versé en un an, face à gagné | Ce que coûte la chute du plus gros pilier | Ce qu'un krach reprendrait, en années d'épargne |
| Ses trois règles | Versement du mois, argent de côté, rien de trop lourd | Plus gros pilier, argent de côté, rien de trop lourd | Argent de côté, part de stable, rien de trop lourd |
| « Équilibrer », dans l'ordre | Mettre de côté, verser. Rien à vendre si on épargne | Choisir sa cible, verser, déplacer | Choisir sa cible, mettre de côté, déplacer vers du stable |
| « Et si… » s'ouvre sur | Je verse plus | Ça chute | Ça chute |
| Pilier à renforcer d'abord | Les actions comptent double | Le plus en retard | Le stable compte double |

- **Le repère sert de cible** tant qu'aucune n'est choisie : trait clair dans Répartition. Une cible choisie passe toujours devant.
- **La fiche du chapitre** se relit depuis les quêtes et depuis la fiche d'un drapeau.
- **Les quêtes** suivent le chapitre, toujours deux par mois au plus, et seulement si elles servent. La même quête n'a ni les mêmes mots ni la
  même raison d'un chapitre à l'autre. Nouvelles : l'argent de côté, verser ce
  qui était prévu (chapitre 1, sans répartition choisie), revoir sa répartition une fois au début des chapitres 2 et 3.
- **Les succès** : pas de nouveau. Quatre par chapitre sont mis en avant, avec leur objet. Les caps à 25 000 € et 145 000 € passent à 20 000 €
  et 150 000 €, pour tomber pile à la fin d'un chapitre. Ils étaient déjà privés.
- Les phrases du film ne supposent plus rien sur la personne (argent de côté, piliers) : seul le nombre de drapeaux est sûr.
- `domain/chapters.ts` : les chapitres et leurs repères, lus par les quêtes et par l'écran. Le chapitre se déduit du nombre de drapeaux,
  il n'est pas enregistré. Rien de plus ne part au serveur.

### Les caméras, revues

Dans presque tous les mondes, l'éruption traversait un décor, et le zoom entrait dans la montagne quand l'île était tournée.

- **Rien ne se traverse** (`engine/survol.js`) : à chaque décor, on relève une fois la hauteur de tout ce qui est solide, vu du dessus. La caméra
  se lève avant l'obstacle et garde la même visée. Vaut pour les films, les trajets entre îles, la carte et le zoom.
- **Un film est toujours le même** (`engine/film.js`) : l'île se remet de face pendant que la caméra s'élance, d'où qu'on parte.
- **Rien ne passe devant** : un animal ou un ballon tout proche de la caméra rapetisse jusqu'à disparaître, et la navette au ponton s'efface.
- **Un drapeau se plante de face** : la montagne tournait dans le mauvais sens, et le drapeau arrivait caché derrière elle dans presque tous
  les mondes. Elle se remet maintenant de face (`approcher`).
- **Le film d'un chapitre a ses plans pour le téléphone** (`etroit`, dans `film.js`) : l'image y est moins large, la caméra recule et vise la
  montagne, qui sortait du cadre. Les quinze drapeaux y vont par cinq, un rang par chapitre.
- Un nouveau décor posé près des îles n'a rien à déclarer : il est relevé tout seul, sauf s'il est transparent ou vivant.

### La Lave, refaite

Les trois niveaux étaient trop chargés. La règle pour ce monde : une seule grande idée par niveau, et de l'air autour.

- **1. La mer de lave** : une lave calme, aux grandes plaques sombres. Quelques récifs, une arche d'où la lave coule. Ni chauves-souris, ni squelette.
- **2. La grande forge** : une forge taillée dans la montagne, qui ferme tout l'horizon. Une porte incandescente, un marteau géant qui tombe
  lentement, deux forgerons de pierre. Des chaussées mènent aux îles. Plus de roues dans la lave, ni chaînes, ni hauts fourneaux.
- **3. Le trésor du serpent** : un serpent-dragon fait le tour de l'archipel, comme celui des Vikings fait le tour du monde. Au fond, sa tête et
  ses yeux qui brillent. Les îles sont posées sur des dunes d'or. Rien ne vole.

## 2 sexies. Les défis entre amis (décidé et codé le 02/01/2027)

Le personnage devient celui du parieur. On parie entre amis d'un même groupe, jamais contre l'appli. **Aucun euro ne passe par nous** :
un pari perdu s'écrit comme une dette, et les amis se règlent entre eux.

### Un défi, du lancement au résultat

- Il part du feu de l'île centrale : un ami, un pari écrit librement, une mise, une date.
- La mise est la même des deux côtés : de 1 à 20 €, ou une chose qui se paie en vrai (un verre, une pizza, une bouffe, autre).
- Sans réponse après 3 jours, il tombe. Une fois accepté, personne ne l'annule seul.
- « J'ai perdu » le termine tout de suite. « J'ai gagné » attend l'accord de l'autre ; 7 jours de silence valent accord.
- En cas de désaccord, le reste du groupe vote pendant 2 jours. À égalité, sans vote ou sans témoin, personne ne doit rien.
- Accepté puis oublié : il s'efface 30 jours après sa date.
- « Revanche » reprend les mêmes mots et la même mise. Il reste à choisir la date.

### L'ardoise

Deuxième page du journal. À gauche ce qu'on te doit, à droite ce que tu dois, chacun avec son total. **Rien ne se compense**, même avec
la même personne. Seul celui qui est payé touche « Réglé », et la ligne disparaît. On peut noter une dette sans pari, jusqu'à 50 € ; si
c'est l'autre qui doit, elle ne compte qu'une fois confirmée par lui. Avec 50 € dus ou en jeu entre deux amis, plus de nouveau pari en euros.
Ce qu'on te doit n'entre jamais dans le total de l'Analyse.

### Le film

Un écran « VS » de borne d'arcade : les deux personnages avec leurs objets, puis le pari et sa mise. Il passe à l'envoi, à la réception et à
l'accord. À la fin, un dernier round avec barres de vie et K.O. Les images sont prises par le moteur 3D (`lutteur` dans `engine/portrait.js`),
le reste est en CSS (`islands/DuelFilm.tsx`, `duel.css`). Il se passe d'un toucher, et ne se joue pas si l'appareil réduit les animations.

### Les notifications

| Quand | À qui |
|---|---|
| Défi reçu, accepté, gagné, perdu | Le joueur concerné |
| « Alors, qui a gagné ? » : le soir de la date, puis 3 jours après | Les deux joueurs |
| « X dit que tu as perdu » | L'autre joueur |
| « À toi de trancher » | Le reste du groupe |
| « C'est le jour de ton versement » | Celui qui a donné son jour dans les réglages, le matin, une fois par mois, si aucun achat n'est noté |

Web Push chiffré pour chaque appareil (RFC 8291 et 8292), sans service tiers. Sur iPhone, seulement depuis l'appli posée sur l'écran d'accueil.
Toucher une notification peut n'ouvrir que l'accueil sur iPhone : une pastille sur le bouton des îles dit donc toujours ce qui attend.

### Ce que le serveur garde en plus

Les défis, les mises, les votes, les dettes, l'adresse de notification des appareils, le jour du versement et le dernier mois où il est fait.
Le groupe voit les défis en cours ; l'ardoise n'est lue que par les deux personnes. Code : `server/bets.ts`, `server/push.ts`, `shared/bets.ts`.

## 2 septies. L'Arène (décidé et codé le 02/01/2027)

L'île Simulation ne servait à rien : l'Analyse dit la même chose, mieux. À sa place, une île pour les amis. Chaque île a maintenant un sujet :
l'Accueil pour toi et ton argent, l'Arène pour tes potes, le Théâtre pour ton personnage, les Succès pour tes trophées.

De la Simulation, il reste deux tableaux dans l'Analyse (Objectif, Détails) : combien de temps pour remonter après une chute, et ce que rapportent
des frais plus bas. Le voyage dans le temps et la tempête ne sont plus accessibles. Leur code dort encore dans le moteur 3D (ciel, mer, lumières) :
il y est trop mêlé aux programmes graphiques pour être retiré sans risque.

### Ce qu'on y voit

- Sur le ring, le combat en cours : le sien d'abord. Sinon le ring est vide. Les autres amis sont dans les gradins, douze au plus.
- Le tableau liste les paris, le gong en lance un. Toucher un ami montre votre histoire ; au coin du feu de l'Accueil, il mène à son île.
- L'Arène change avec le décor : seize versions, une par niveau de chaque monde (`engine/arenes.js`).

### La ceinture

Une par groupe. Les règles de la boxe :

- Libre, elle va au prochain défi gagné. Ensuite, il faut battre le champion pour la prendre.
- Le champion la perd aussi s'il refuse, ou laisse tomber, deux défis de suite. Trente jours sans la défendre, et elle redevient libre.
- Qui quitte le groupe la rend.

Ce qu'elle donne : l'Arène à ses couleurs et sa statue chez tout le groupe, une entrée en scène avant son combat, sa photo scotchée sur la statue,
le **chapeau de la honte** à mettre sur la tête de quelqu'un (âne, ventouse, caca, poulet), et le dernier mot quand un vote est à égalité.

### Quitte ou double

Dans la Revanche. La mise est la dette déjà due : gagnée, elle s'efface ; perdue, elle double. Une dette en euros se double jusqu'à 20 €,
une chose une seule fois.

### Le pari de tout le groupe

Une question à laquelle on répond oui ou non. Chacun choisit son camp avant la date, avec la même mise. Ensuite, chacun dit ce qui s'est passé.
Les perdants paient les gagnants. Si tout le monde est du même côté, personne ne doit rien.

### Pio

À l'Accueil et à l'Arène, Pio parle. Il se moque de celui qui porte le chapeau, et il est aux petits soins pour le champion (`ui/talk.ts`).
Jamais dans l'Analyse.

### Les notifications en plus

La ceinture gagnée ou perdue, un quitte ou double proposé, et pour un pari de groupe : lancé, « Alors, oui ou non ? » le soir de la date puis
3 jours après, gagné, perdu.

### Les quêtes

Le tableau des quêtes propose au plus un pari, tiré d'une quête du mois (« Parie une pizza que tu verses avant le 31 janvier »). Seulement avec un
ami et sans pari en cours. **Aucune notification sur les quêtes.**

### Ce que le serveur garde en plus

Par groupe : qui a la ceinture, depuis quand, combien de défenses, qui porte quel chapeau, et la photo du champion. La photo est réduite sur
l'appareil (452 × 480), sans sa position ni sa date. Seul le groupe la voit. Elle est effacée dès que la ceinture change de mains.
Les paris de groupe gardent la question, la mise, et le camp de chacun. Code : `server/belts.ts`, `server/polls.ts`, `server/stakes.ts`.

### Écarté

L'arche et les bannières autour de la statue, le défi qu'on ne peut pas refuser, le pari de la semaine, et un décompte des dettes qui se compensent.

## 3. Comment ça marche (codé)

| Partie | Où elle tourne | Ce qu'elle voit |
|---|---|---|
| L'application (îles, calculs, succès) | Sur l'appareil, installable depuis le navigateur | Tout |
| Les données | Dans le stockage du navigateur (IndexedDB) | Jamais envoyées |
| Serveur de prix | Petit service gratuit en ligne (Cloudflare) | Des symboles demandés (« CW8 »), ni montants ni quantités |
| Comptes et groupes | Même service, petite base gratuite | Pseudo, empreinte du mot de passe, groupes, niveau, points, succès, personnage et, si on l'accepte, le rang du dernier drapeau. **Aucun montant** |

Coût visé : 0 € par mois. L'offre gratuite de Cloudflare autorise 100 000 requêtes par jour et 5 Go de base.
Un nom de domaine serait en plus, et facultatif.

Conséquences :
- Plus de PostgreSQL, de Prisma ni de Railway. `CLAUDE.md` a été réécrit pour la nouvelle app.
- Vider le navigateur ou perdre l'appareil **efface tout**. La sauvegarde fait donc partie de la première version.
- Se connecter sur un nouvel appareil rend le niveau et les groupes, **pas le patrimoine** : il faut le fichier de sauvegarde.
- Une courbe compare toujours la valeur à un repère : ce qu'il y avait au départ, plus les versements. L'écart est le gain
  de la période (`web/src/domain/evolution.ts`), et un versement n'est jamais pris pour un gain.
- 19 succès révèlent un montant (11 caps, 5 paliers de gains, 2 d'épargne, et un secret qui demande au moins 1 000 €). Ils
  ne donnent pas de points. Ils ne partent au serveur que si la case du feu de camp est cochée, sans montant. Le pourcentage vers le
  million ne part jamais.

## 4. Décisions à prendre

| | Question | Ma recommandation | Bloque |
|---|---|---|---|
| **A** | Un seul appareil, ou plusieurs ? | **Décidé** : un seul pour le moment, avec un fichier de sauvegarde | Rien |
| **B** | Quelles plateformes et quels placements faut-il gérer (PEA, assurance-vie, SCPI, crypto…) ? | **Décidé** : surtout PEA, crypto et immobilier. Le reste selon les besoins | Rien |
| **C** | Sur quoi se classe-t-on ? | Des points de régularité et de succès. Jamais le patrimoine ni la performance, qui poussent à prendre des risques | Lot 6 |
| **D** | Qui peut entrer dans un groupe ? | **Décidé** : code d'invitation, plusieurs groupes par personne, sans annuaire public | Rien |
| **E** | Tes amis ont-ils tous le même Pio ? | **Décidé** : chacun dessine et nomme le sien | Rien |
| **F** | Appli réservée à tes amis, ou ouverte à tous ? | **Décidé** : les amis. L'ouvrir demanderait des mentions légales et une source de prix sous contrat | Rien |
| **G** | Verrouiller l'ouverture par un code ? | Plus tard. Le téléphone est déjà verrouillé | Rien |
| **H** | Créer un compte Cloudflare gratuit (à faire par Pierre) | Oui, c'est ce qui manque pour mettre en ligne | Mise en ligne |
| **I** | Que voient le serveur et les amis de l'avancée ? | **Décidé** : niveau, points, succès, personnage et, sauf refus, le rang du dernier drapeau. Jamais un montant ni le pourcentage vers le million | Rien |
| **J** | Compte par pseudo ou par e-mail ? | **Décidé** : pseudo et mot de passe. En cas d'oubli, Pierre donne un code | Rien |

Déjà proposé et jamais contredit : Pio répond à des questions toutes faites, sans IA au début. Un rappel mensuel
en un clic remplace les achats récurrents automatiques. Sans serveur, ce rappel n'apparaît qu'à l'ouverture de l'appli.

## 5. Inconnues à tester

1. **Yahoo depuis le relais.** Les tests ont réussi depuis ce PC, pas depuis Cloudflare. Il était instable depuis
   Railway en juin 2026, et ce n'est pas un service officiel. C'est le plus gros risque du projet, donc le premier
   test du lot 2. Repli : justETF, puis Lang & Schwarz (section 6), à tester aussi depuis Cloudflare. Sinon, source payante.
2. **La 3D sur un vrai téléphone.** Testée seulement au format téléphone sur l'ordinateur (plus de 30 images par
   seconde). Test possible tout de suite : ouvrir la maquette sur un téléphone.
3. **iPhone.** Safari efface les données d'un site après 7 jours d'usage sans y revenir. D'après WebKit, une appli ajoutée à
   l'écran d'accueil en est exemptée, mais ses données sont séparées de celles de Safari : installer d'abord, se connecter
   ensuite. À vérifier sur un vrai iPhone, avec la demande de stockage persistant.
4. **Triche.** Les données étant chez chacun, le service ne peut pas vérifier les points. Acceptable entre amis.
5. **La limite de calcul gratuite** (10 ms par requête) : à surveiller sur les longs historiques, une fois en ligne.

## 6. Les données : récupérer, stocker, modifier

### Récupérer (testé le 29/12/2026 depuis ce PC)

| Besoin | Source | Appel direct depuis le navigateur |
|---|---|---|
| Actions et ETF : cours, historique, recherche par nom ou ISIN | Yahoo | **Non, relais obligatoire** |
| Crypto : cours et historique | Binance, puis Yahoo, puis BitPanda (cours seulement) | Oui |
| Devises (taux BCE) | Frankfurter | Oui |
| Achats BitPanda | API BitPanda, avec ta clé | Oui, l'appareil l'appelle directement. À essayer avec une vraie clé |
| Immobilier, SCPI, livrets, assurance-vie | Saisie d'une valeur à une date | Sans objet |

**Décidé** : même les cryptos et les devises passent par le serveur, qui interroge chaque source une fois pour tout le monde.

Sources de secours pour les actions et ETF, testées le 29/12/2026 depuis ce PC, pas encore depuis Cloudflare :

| Source | Recherche | Testé | Statut |
|---|---|---|---|
| justETF | ISIN | CW8, Thales, Apple : cours en euros et historique depuis 2023 | Non officiel |
| Lang & Schwarz | ISIN | Historique : CW8 depuis 2015, Thales depuis 2008 | Non officiel |
| EODHD | Symbole | Non testé. 19,99 $ par mois pour toutes les places | Officiel, payant |

Écartés : Twelve Data gratuit (États-Unis seulement), Google Sheets (historique bloqué hors du tableur), Stooq (page
introuvable), Boursorama (accès fermé). Les cours viennent de places différentes : 0,1 % d'écart constaté sur CW8.

- Paris arrive avec 16 à 19 min de retard. On affiche « différé 15 min », pas « temps réel ».
- Courbes sur 1 jour et 7 jours (31/12/2026) : cours au quart d'heure des huit derniers jours, par `/api/prices/recent`.
  Yahoo puis Lang & Schwarz (journée en cours) pour les actions, Binance, Yahoo puis Kraken pour les cryptos. Demandés
  seulement quand une de ces courbes s'ouvre, gardés 15 min sur le serveur, en mémoire sur l'appareil. Sans eux, la courbe
  suit les clôtures.
- Source en panne : on garde le dernier prix connu avec son heure, jamais un zéro.
- La clé BitPanda reste sur l'appareil et ne passe pas par le relais.

### Stocker : seulement des faits

| Table locale | Contenu |
|---|---|
| `Actif` | Nom, catégorie, symbole, devise, source du prix |
| `Mouvement` | Achat, vente, dépôt, retrait, dividende : date, quantité, montant, frais |
| `Estimation` | Valeur saisie à la main, à une date |
| `PrixJour`, `TauxJour` | Clôtures et taux de change. Retéléchargeables, donc hors sauvegarde |
| `Profil` | Objectif, épargne du mois, date de naissance, réglages |
| `Decision` | Journal |
| `Progression` | Succès gagnés avec leur date, objets portés, œufs, joker |

Règle unique : **valeur d'un jour = quantité détenue × clôture × taux de change**, avec le dernier cours connu les
week-ends. Rien de calculé n'est enregistré : corriger un achat de 2023 corrige toute la courbe.

### Modifier

- **Ajouter** en 3 champs : quoi, combien, quand. Prix, devise et catégorie se remplissent seuls.
- **Corriger, supprimer, vendre** depuis la fiche d'un actif, avec « Annuler » juste après.
- **Vendre plus que ce qu'on possède** à cette date est refusé, avec l'explication.
- **Sauvegarder et restaurer** : un fichier unique. Rappel si la dernière sauvegarde a plus d'un mois.
- **Exporter** en Excel.

## 7. Ce qu'il reste à faire, dans l'ordre

| Lot | Contenu | Fini quand |
|---|---|---|
| **1. Socle et données** | Appli installable, stockage local, calculs, sauvegarde et restauration | Les tests passent : achat ancien, vente, week-end, dollar, restauration sur un appareil vide |
| **2. Prix** | Test de Yahoo depuis le relais, relais, crypto, devises, historique complet, mode hors connexion | Le total d'un portefeuille connu est juste à la date du jour et à trois dates passées |
| **3. Saisie** | Premier lancement, ajout, correction, vente, imports BitPanda, XTB et Trade Republic : codés | Pierre a réimporté tout son patrimoine sans aide |
| **4. Les îles** | Reprise de la maquette 3D avec les vraies données, îles vides au départ, test sur téléphone | Plus aucun chiffre fictif |
| **5. Progression** | Règles réelles des 75 succès, points, objets, œufs, journal | Chaque succès a un test, et aucun n'est impossible à gagner |
| **6. Comptes et groupes, puis classement** | Dessin puis code : compte, groupes par code, points, Pio de chaque ami | Deux appareils se voient dans le même groupe, sans aucun montant envoyé |
| **7. Mise en ligne** | Comparaison avec l'ancienne app, essai avec 2 ou 3 amis, arrêt de Railway | Les écarts avec l'ancienne app sont expliqués |

Les lots 1 à 5 et les groupes du lot 6 sont codés. Restent la saisie du vrai patrimoine par Pierre (fin du lot 3), le
classement (lot 6, à sa demande) et le lot 7. La marche à suivre pour la mise en ligne est dans `web/README.md`.

### Repères pour reprendre

- Maquette de l'archipel : https://claude.ai/artifact/XXJ42eYw7zDxvT1Yx3oizD (privée). Le code de l'appli fait foi.
- Première maquette : https://claude.ai/artifact/CLtFDLCmLYfdAY6VG5Lix6 (privée). Ses sources : dossier `Premier-million-maquette`, à côté de ce repo. `node build.mjs 3170` réassemble `project/Main.dc.html`.
- Dans `web/` : `src/domain` (calculs), `src/data` (coffre local, prix, avancée), `src/engine` (3D reprise de la maquette),
  `src/ui` (écrans), `server` (comptes, groupes, prix), `shared` (ce que les deux se disent).
- Sources des limites citées : [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/),
  [base de données gratuite](https://developers.cloudflare.com/workers/platform/pricing/),
  [stockage dans Safari](https://webkit.org/tracking-prevention/).

## 8. Annexe : pourquoi les chiffres étaient faux dans l'ancienne app

### Temps réel

| Constat | Où | Effet |
|---|---|---|
| Les prix restent en cache 24 h dans le navigateur, plus 1 h côté serveur | `hooks/usePrices.ts:6`, `yahoo.service.ts:24` | Un prix affiché « temps réel » peut avoir une journée de retard |
| Aucune conversion de devise | `yahoo.service.ts:121` | 1 action Apple à 343 $ est comptée 343 € |
| Les variations crypto 7 j et 30 j sont demandées à un appel CoinGecko qui ne les renvoie pas | `coingecko.service.ts` | Toujours vides |
| Les routes de prix sont ouvertes sans connexion | `app/api/prices/` | N'importe qui peut consommer le quota |

### Historique

Cause principale : la table `Snapshot` stocke **une valeur en euros déjà calculée**, et quatre
traitements y écrivent des choses différentes sur la même clé (actif, jour), sans indiquer laquelle :
valeur de marché (cron, sync, backfill), coût d'achat cumulé (transactions, sync, BitPanda) et
valeur saisie à la main.

| Constat | Où | Effet |
|---|---|---|
| Modifier ou supprimer un achat remplace la valeur de marché du jour par le coût d'achat | `api/transactions/[id]/route.ts` | Marche ou creux artificiel dans la courbe |
| Ajouter un achat ancien ne recalcule pas les jours suivants | `api/transactions/route.ts` | Courbe fausse jusqu'au prochain backfill |
| La réparation automatique regarde l'actif le plus récent, pas le plus en retard | `PortfolioClient.tsx`, `needsHeal` | Un seul actif à jour masque tous les autres |
| Les apports excluent les liquidités, la courbe les inclut | `api/portfolio/history/route.ts` | La performance nette mélange épargne et gains |
| La variation « mensuelle » compare les deux derniers snapshots | `portfolio.service.ts`, `monthlyChange` | C'est en fait la variation du dernier jour |
| Investissement récurrent sans prix disponible : la valeur totale de la position sert de prix unitaire | `recurring-investments/[id]/execute` | Quantité achetée fausse |
| Aucune vente possible | schéma et formulaires | Impossible de sortir d'une position |

## 9. Annexe : succès et personnage dans l'ancienne app

- 59 succès, mais **aucun ne débloque quoi que ce soit** : les 5 emplacements d'équipement sont des cadenas décoratifs.
- **Un succès peut être retiré** quand sa condition n'est plus remplie. Une baisse de marché fait perdre des paliers, et « Carpe diem » disparaît forcément au bout de 7 jours.
- Les succès liés aux liquidités ne marchent pas (la part de liquidités n'est jamais calculée) : deux sont impossibles et « Lièvre téméraire » est donné à presque tout le monde.
- Le plus haut historique est celui d'un seul actif, pas du patrimoine : les succès de baisse sont faux.
- Le niveau vaut « succès / 3 + 1 » sur la page du personnage et est écrit en dur (« niv. 4 ») dans le menu.
- Plusieurs succès récompensent le nombre de transactions ou 80 % de crypto. À éviter dans une app d'épargne.
