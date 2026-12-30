# Widget Kanban (`kanban`)

Suivi de tâches en colonnes, une colonne par statut : glisser-déposer des cartes
et des colonnes, création, modification et suppression de cartes, filtres
combinables, recherche, tri sur n'importe quelle colonne, vues enregistrées
(filtres + tri + colonnes).

**Auteur : Rémi** ([@Rmemb](https://github.com/Rmemb)), développé pour le projet
[Observatoire des trafics](../../projets/observatoire-trafics/).

> **Version d'origine** reprise depuis le Custom Widget Builder de Grist (commit
> `4f45af5`), plus un correctif des références (repérable aux commentaires
> « ✅ Correctif » dans `kanban.js`). Elle était **spécifique** à
> l'Observatoire ; depuis le 2026-10-28, le widget est **générique** : plus
> aucune valeur propre à un projet n'est codée en dur (voir « Limites connues »).

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure HTML et styles ; charge `kanban.js` |
| `kanban.js` | Logique Grist : réception des données, rendu, glisser-déposer, écriture |
| [`../_commun/fiche.js`](../_commun/fiche.js), [`fiche.css`](../_commun/fiche.css) | Fiche partagée avec la Galerie : disposition côté / centre, Markdown, menus |
| [`../_commun/moteur-fiche.js`](../_commun/moteur-fiche.js) | Ce qui se passe dans la fiche : ouvrir, modifier, créer, sauvegarder, question avant d'abandonner une saisie ; commun avec la [Galerie](../galerie/) et la [Liste](../liste/). Le Kanban y ajoute son dessin, l'avertissement d'enchaînement et « Créer et en ajouter une autre » |
| [`../_commun/liens.js`](../_commun/liens.js), [`liens.css`](../_commun/liens.css) | Liens « Bloque / Bloquée par » entre cartes (bande « enchaînement », recherche, boucles) |
| [`../_commun/enchainement.js`](../_commun/enchainement.js), [`enchainement.css`](../_commun/enchainement.css) | Schéma fléché des cartes liées (#311) : place des cartes et tracé des flèches, sans rien lire dans Grist |
| [`../_commun/recherche.js`](../_commun/recherche.js) | Règle de recherche commune avec la Galerie : 🔍, menus et panneaux de recherche |
| [`../_commun/filtres.js`](../_commun/filtres.js), [`filtres.css`](../_commun/filtres.css) | Filtres : règle (« ou » entre les valeurs, « et » entre les filtres, `(vide)`, colonnes réunies par « ou », #281), valeurs proposées (choix dans l'ordre de Grist et à leur couleur, #236), attributs d'une référence et leur mémoire, nouvelle carte d'après la vue (#186), panneau (étiquettes, « ＋ Filtre », éditeur) |
| [`../_commun/moi.js`](../_commun/moi.js) | « Qui suis-je ? » : mémoire de la personne déclarée et valeur « 👤 Moi » des filtres, communes avec la Galerie (#297) ; le panneau « Qui suis-je ? » reste propre au Kanban |
| [`../_commun/colonnes.js`](../_commun/colonnes.js) | Structure du document (libellés, types, choix et couleurs, colonnes rapportées, noms des lignes visées), commune avec la Galerie |
| [`../_commun/vues.js`](../_commun/vues.js), [`vues.css`](../_commun/vues.css) | Vues (#231) : registre (vues partagées et perso, vue active, rangement par projet) et interface (onglets ou sélecteur, écran « Choisissez une vue », menu ⋯, « ＋ Vue », fenêtre « Gérer la vue » : onglets Vue et Filtres) ; les onglets Tri et Colonnes, leurs boutons-résumés et « Mes tâches » restent propres au Kanban |
| [`../_commun/tri.js`](../_commun/tri.js), [`tri.css`](../_commun/tri.css) | Comparaison de deux valeurs selon le type de leur colonne, et panneau du tri ⇅ (onglet Tri de « Gérer la vue »), communs avec la Galerie (#232) |
| [`../_commun/fenetre.js`](../_commun/fenetre.js), [`fenetre.css`](../_commun/fenetre.css) | Fenêtre à onglets de ⚙ (étapes, états ✓ / ⚠️ / ℹ️, barre « Appliquer » toujours visible) |
| [`../_commun/images.js`](../_commun/images.js) | Images collées (Ctrl + V) ou glissées dans la description (#330) : réduction, enregistrement dans la table des images, affichage des renvois, onglet ⚙ « ⑤ Images » ; taille réglée au clic sur l'image dans l'Aperçu (¼ · ½ · ¾ · Pleine, #332, code dans `fiche.js`) ; communes avec la Page, la Galerie et la Liste |
| [`../_commun/messages.js`](../_commun/messages.js), [`messages.css`](../_commun/messages.css) | Petit message (toast) et questions d'abandon « … Les abandonner ? », communs aux widgets (#249) |

Le Kanban dépend du dossier `_commun/` : il ne fonctionne donc qu'**en mode
URL** (en copier-coller, il faudrait aussi coller les fichiers de `_commun/`).

## Déploiement

Par URL (GitHub Pages) :

```
https://nantodevison.github.io/pmd-suite-numerique/widgets/kanban/
```

Voir [../README.md](../README.md#brancher-un-widget-par-url-github-pages) pour
l'avertissement et le niveau d'accès (**accès complet** requis).

> ⚠️ Le widget **écrit** dans la table (création, déplacement, modification,
> suppression de cartes). Pour un premier test, utiliser une copie du document.

## Configuration

Le bouton ⚙ ouvre une fenêtre de configuration en **cinq étapes**, une par
onglet :

| Étape | Contenu |
|---|---|
| ① Projet | Champ Projet (colonne qui porte le projet des cartes) et Projet du Kanban |
| ② Colonnes | Titre et Statut (obligatoires), Description, Priorité, Assigné à, Date / Échéance, EPIC, ⛔ Bloquée par et ➡️ Bloque (voir [« Enchaînement »](#enchaînement-bloque--bloquée-par)) |
| ③ Statuts | couleur et classe de chaque statut |
| ④ Équipe projet | personnes proposées dans « Assigné à » |
| ⑤ Images | table des images collées dans la description : `Images` d'office si elle existe, une autre table (colonnes Texte du contenu et de la source), ou « Aucune » pour désactiver le collage (#330) |

- Chaque onglet affiche son état : **✓** réglé, **⚠️** à faire (projet non
  choisi, Titre ou Statut manquant, classes de statut seulement devinées),
  **ℹ️** à savoir (pas de Champ Projet, personne de coché dans l'équipe) ; le
  survol en donne la raison. La fenêtre s'ouvre sur la première étape ⚠️.
- Les étapes suivent aussitôt ce qui est choisi dans la fenêtre, avant même
  « Appliquer » : changer le Champ Projet recharge la liste des projets ;
  changer la colonne Statut ou le projet redessine les statuts (les couleurs
  et classes déjà retouchées sont gardées) ; changer « Assigné à » recharge
  l'équipe.
- « Appliquer » reste visible en bas, avec « • Modifications non appliquées »
  dès qu'un réglage change ; fermer sans appliquer (✕, Annuler, Échap, clic
  sur le fond) demande confirmation.

Ces réglages sont gardés dans le document : voir [« Ce qui est enregistré, et
quand »](#ce-qui-est-enregistré-et-quand).

Par défaut, l'association est préremplie pour la table `Taches` de l'espace
[gestion de projets](../../espaces/gestion-projets/). Une colonne associée qui
n'existe pas dans la table (préréglage d'un autre document, colonne renommée)
est ignorée : le champ reste vide dans ⚙.

### Projet du Kanban : un Kanban = un projet

L'étape ① de ⚙ comporte le réglage **« Projet du Kanban »**, à choisir une
fois à l'installation du widget (la liste des projets est celle que vise la
colonne « Champ Projet »). Ce choix est mémorisé dans le widget ; pour suivre
un autre projet, on ajoute un **autre** widget Kanban avec son propre réglage.

Une fois le projet choisi, le Kanban :
- n'affiche que les tâches de ce projet (barre du haut : « Projet : … ») ;
- ne propose que les EPICs de ce projet, dans la fiche et à la création
  d'une carte (l'EPIC actuel d'une carte reste visible, et proposé dans le
  menu, s'il appartient à un autre projet) ;
- attribue ce projet aux nouvelles cartes.

Tant qu'aucun projet n'est choisi, le Kanban affiche toutes les tâches, signale
« ⚠️ Choisissez le projet du Kanban dans ⚙ » et **bloque la création de cartes**.

> **À l'installation (ou après la mise à jour du 2026-10-02 pour un Kanban
> existant) : ouvrir ⚙, choisir le projet, « Appliquer », puis « Enregistrer »
> dans Grist.**

#### Avec « Sélectionner par » (#248)

On peut relier le Kanban à un autre widget de la **même page Grist**, par
exemple une Page qui montre un projet, avec « Sélectionner par ». La liaison
de Grist ne relie que des widgets d'une même page : un Kanban placé sur une
sous-page, comme dans le MVP de la Page, n'est pas concerné.

**C'est toujours le projet choisi dans ⚙ qui commande.** La liaison ne fait
que réduire les cartes que Grist envoie au Kanban. Le projet de ⚙ sert à bien
plus : remplir les nouvelles cartes, ranger les vues 👥, limiter les EPIC
proposés et rattacher les cartes liées. Le widget ne peut d'ailleurs pas
connaître le projet sélectionné dans la Page : l'API Grist ne le lui donne pas.

Si la liaison désigne un autre projet que celui de ⚙, le Kanban ne reçoit
aucune carte de son projet. Il affiche alors, au-dessus du tableau :
« ℹ️ Grist a envoyé n cartes, aucune du projet « … »… ».
Un projet encore sans tâche affiche le même avis, qui disparaît dès la
première carte.

Conseil : ne liez pas le Kanban. Pour suivre un autre projet, ajoutez un
autre Kanban avec son propre réglage dans ⚙.

### Équipe projet

L'étape **« ④ Équipe projet »** de ⚙ liste les personnes de la
table visée par « Assigné à » (par exemple `Contacts`), avec une recherche
(sans accents ni majuscules). Les personnes cochées sont les seules proposées
dans « Assigné à », dans la fiche comme à la création d'une carte ; elles
apparaissent en tête de liste à l'ouverture de ⚙.

- Une personne déjà assignée à une carte reste proposée pour cette carte, même
  si elle ne fait plus partie de l'équipe : un enregistrement ne la retire pas
  sans prévenir.
- **Si personne n'est coché, toute la table est proposée** (la liste peut être
  longue avec une table de CRM).
- L'équipe est gardée avec le nom de la table visée : si « Assigné à » est
  associé à une colonne qui vise une autre table, elle est ignorée.
- L'étape est grisée si « Assigné à » n'est pas une colonne Référence ou
  Liste de références.

> **À l'installation (ou après la mise à jour du 2026-10-28 pour un Kanban
> existant) : ouvrir ⚙, cocher l'équipe, « Appliquer », puis « Enregistrer »
> dans Grist.**

### Couleurs des statuts

L'étape **« ③ Statuts : couleur et classe »** de ⚙ donne, pour
chaque statut, sa **couleur** (8 pastels au choix) et sa classe (voir
« Badges sur les cartes et classes de statut »). La couleur est celle de la
colonne (fond, bordure, titre, barre de progression) et de la pastille Statut
de la fiche ; deux statuts peuvent partager la même.

- Tant qu'elle n'est pas réglée, la couleur d'un statut dépend de la position
  de sa colonne, comme avant le 2026-11-02 : déplacer la colonne la change.
- « Appliquer » retient toutes les couleurs affichées : elles suivent ensuite
  leur statut, où que soit la colonne. Comme le reste de ⚙, elles ne sont
  gardées qu'après **Enregistrer** dans Grist.

## Ce qui est enregistré, et quand

| Quoi | Où | Comment c'est gardé |
|---|---|---|
| Les **cartes** : création, déplacement, champs, suppression | la table Grist | aussitôt, comme toute saisie dans Grist |
| Les **réglages** de ⚙ : colonnes associées, projet, couleurs et classes des statuts, équipe | le document (options du widget), pour tous | « Appliquer », puis **Enregistrer** de Grist |
| Les **vues 👥 partagées** : création, suppression, glisser-déposer des colonnes | le document, pour tous | aussitôt dans le widget, puis **Enregistrer** de Grist |
| Les réglages d'une vue partagée dans **Gérer la vue** : nom, filtres, tri, colonnes | le document, pour tous | **💾 Enregistrer**, puis **Enregistrer** de Grist |
| Les **vues 🔒 personnelles** et leurs réglages | votre navigateur, pour vous seul | aussitôt (dans Gérer la vue : **💾 Enregistrer**) |
| L'**onglet actif**, **votre nom** (👤), la disposition de la fiche (côté / centre) et les **attributs affichés** dans les filtres (Afficher ▾) | votre navigateur, pour vous seul | automatiquement |
| La **recherche** 🔍 | nulle part | jamais : perdue au rechargement de la page |

**Le bouton « Enregistrer » de Grist**, en haut à droite, apparaît dès qu'un
réglage ou une vue change. Tant qu'on n'a pas cliqué dessus, le changement
n'existe que dans votre page : il est **perdu au rechargement** ou à la
fermeture de l'onglet. Enregistrer demande des droits de modification sur le
document. Changer d'onglet ne fait plus apparaître ce bouton (#202).

**Onglet actif.** Votre navigateur le retient (`localStorage`), séparément pour
chaque document, table et projet : chacun retrouve le dernier onglet qu'il a
regardé. Sur un autre poste, un autre navigateur ou en navigation privée, le
Kanban demande quelle vue afficher (voir ci-dessous), ou s'ouvre sur l'onglet
enregistré dans le document par une version du widget antérieure au 2026-10-28.

## Choisir une vue et mode d'emploi

Sans vue active (premier lancement, autre poste, vue supprimée), le Kanban
affiche l'écran **Choisissez une vue** (#350) : les vues 👥 du projet, puis vos
vues 🔒, avec leurs filtres, et **＋ Créer une vue**. Votre choix est retenu par
votre navigateur. La recherche 🔍 fonctionne aussi depuis cet écran.

**Tant qu'il n'existe aucune vue**, toutes les cartes du projet sont affichées,
avec une colonne par statut qui a au moins une carte (tous les statuts connus si
le projet n'a encore aucune carte). Il n'y a plus d'onglet « Toutes les
cartes » : pour en garder un, créez une vue sans filtre.

Le bouton **?**, à côté de ⚙, ouvre un court mode d'emploi, avec un bouton
**👤 Créer ma vue Mes tâches** (voir « Vues personnelles »), un bouton pour
créer une vue et un lien vers cette page. Il s'ouvre de lui-même une fois, à
la première visite dans chaque navigateur.

## Vues

Une vue est un onglet de la deuxième ligne. Elle a un nom, des filtres et une
liste de colonnes (statuts affichés et leur ordre). Les vues sont propres à
chaque widget Kanban et à son projet : une vue 👥 créée pour un projet n'apparaît
qu'avec lui, et revient si on le choisit de nouveau dans ⚙ (celles créées
avant le 2026-11-07 restent visibles partout). Il en existe deux sortes : les vues **👥 partagées**,
gardées dans le document et les mêmes pour tous, puis, après elles, les vues
**🔒 personnelles** (bordure en pointillés), voir plus bas.

- **＋ Vue** crée une vue à partir de l'affichage actuel (filtres et colonnes),
  **🔒 pour moi** (choix par défaut) ou **👥 pour tous**.
- **Onglets ou menu** : les vues sont rangées partagées d'abord, puis 🔒, par
  ordre alphabétique. Quand les onglets ne tiennent plus dans la barre, un
  bouton les remplace : il affiche la vue active, et **▾** liste les autres.
- **🔽 Filtres, ⇅ Trier, ▦ Colonnes** : ces boutons résument la vue active (le
  détail s'affiche au survol) et ouvrent **Gérer la vue** sur le bon onglet.
- **Gérer la vue** réunit le nom, les filtres, le tri et les colonnes dans une
  fenêtre à onglets, déplaçable par son en-tête et redimensionnable par son
  coin. Un compteur indique les cartes retenues, car la fenêtre cache le
  tableau. **💾 Enregistrer** écrit tout dans la vue (pour une vue 👥 partagée,
  le bouton Enregistrer de Grist reste nécessaire) ; **Annuler** ne change
  rien. Il n'y a pas de filtre passager : pour regarder autrement, on crée une
  vue 🔒.
- **Menu ⋯** de la vue active : gérer la vue, renommer, copier en vue perso
  (vues partagées seulement), supprimer (deux clics pour confirmer).
- **Colonnes** : l'onglet permet d'afficher un statut même sans carte, de
  changer l'ordre (↑ ↓) ou de revenir à « Tous les statuts présents ». Glisser
  un en-tête de colonne change aussi l'ordre de la vue, et cela s'enregistre
  aussitôt dans la vue ; pour une vue partagée, reste à cliquer sur
  « Enregistrer » dans Grist pour le garder dans le document.

### Vues personnelles

Une vue **🔒 personnelle** n'est visible que par vous : elle est gardée par
votre navigateur (`localStorage`), aussitôt, sans « Enregistrer » de Grist, et
sans effet sur les vues des autres. Elle se manipule comme une vue partagée
(menu ⋯, filtres, colonnes).

- **Copier en vue perso** (menu ⋯ d'une vue partagée) : crée une vue
  personnelle avec les mêmes filtres, tri et colonnes. On part d'une vue
  commune, on l'adapte, on la garde pour soi.
- **👤 Créer ma vue Mes tâches** (mode d'emploi, bouton ?) : crée en un clic une vue
  personnelle « Mes tâches », filtrée sur « Assigné à est 👤 Moi » (voir
  « Qui suis-je ? »), avec tous les statuts présents : masquez ceux qui ne vous
  servent pas avec ▦ Colonnes. Si elle existe déjà, le bouton l'ouvre.
- Les vues personnelles sont propres au document, à la table et au projet du
  Kanban. Sur un autre poste, un autre navigateur ou en navigation privée, on
  ne les retrouve pas ; elles sont perdues si l'on efface les données du site
  dans le navigateur.

### Partager une vue, ou la reprendre pour soi

L'onglet **Vue** de « Gérer la vue » change la nature d'une vue existante (#348).
Dans les deux sens, les autres ne voient la différence qu'après
**« Enregistrer » de Grist**.

- **🔒 → 👥** : la vue rejoint le document, pour le projet du Kanban. C'est aussi
  le moyen de la retrouver sur un autre poste. Votre navigateur en garde une
  copie cachée : si vous oubliez « Enregistrer », la vue redevient 🔒 au
  rechargement, telle qu'elle était au moment du partage.
- **👥 → 🔒** : la vue disparaît **définitivement pour tous les autres**. Un
  avertissement propose plutôt de la **copier en vue perso**. Sans
  « Enregistrer », elle est de nouveau partagée au rechargement.

Si la vue partagée est ensuite supprimée par quelqu'un d'autre, la copie cachée
réapparaît en 🔒 chez celui qui l'avait partagée.

## Filtres

**＋ Filtre** ajoute une condition « colonne **est** / **n'est pas** valeurs » sur
une colonne Choix, Choix multiple, Référence ou Liste de références. Entre les
valeurs d'un même filtre, c'est un « ou » ; entre filtres, c'est un « et ». Les
valeurs vides (cellule vide, liste vide…) sont regroupées sous « (vide) ». Les
valeurs d'une colonne Choix suivent l'ordre des choix de Grist, et un choix
coloré dans Grist s'affiche à sa couleur (#236) ; les autres valeurs sont
rangées de A à Z. Viennent ensuite, grisées et à 0 (#302), les valeurs
possibles qu'aucune carte ne porte encore : choix déclarés, EPICs du projet
du Kanban, personnes de l'équipe (⚙), lignes de la table visée par une autre
référence ; on peut ainsi préparer une vue avant sa première carte. Le panneau propose une recherche (même règle que 🔍, ci-dessous) et « Tout cocher » /
« Aucun ».

**＋ ou** (#281) réunit plusieurs colonnes dans un même filtre : « Chef de
projet **ou** Contributeurs est : Alice » garde les cartes où Alice figure
dans l'une ou l'autre colonne (« n'est pas » : dans aucune ; « (vide) » :
toutes vides). Seules les colonnes de même nature sont proposées : une
Référence ou une Liste de références vers la même table, ou des choix.
Chaque colonne ajoutée se change ou se retire (✕) sans perdre les valeurs
cochées ; changer la première colonne repart de zéro. « 👤 Moi » est
proposé dès que l'une des colonnes est « Assigné à ».

### Nouvelle carte (#356, #357)

« ＋ Ajouter une carte » ouvre la **fiche** elle-même, vide et en grand (au
centre, quelle que soit la disposition choisie pour lire les cartes) : mêmes
pastilles, même description en Markdown, mêmes images collées. Rien n'est écrit
dans Grist avant la création, sauf les images, enregistrées dès qu'on les colle
(source « Taches (nouvelle carte) ») : abandonner la carte les laisse dans la
table des images.

- **✓ Créer la carte** (ou **Ctrl + Entrée**) : la fiche reste ouverte sur la
  carte créée. Un titre est exigé.
- **Créer et en ajouter une autre** : la fiche repart à vide, en gardant le
  statut, l'EPIC et les personnes assignées.
- Fermer (✕, Annuler, Échap, clic à côté) demande confirmation dès qu'on a
  saisi quelque chose.

### Nouvelle carte d'après la vue (#186)

Règle commune avec la Galerie (`_commun/filtres.js`), pour qu'une carte créée
dans une vue filtrée n'y disparaisse pas sans prévenir :

- un filtre « **est** » qui ne coche qu'**une** valeur préremplit la colonne
  dans « Nouvelle carte » (EPIC, Priorité, Assigné à…), sauf s'il porte sur
  plusieurs colonnes réunies par « ou » (#281) : on ne sait pas laquelle remplir. Une colonne qui
  n'est pas dans la fiche (ex. « Type ») est remplie sans rien demander,
  et annoncée sous le titre (« ℹ️ D'après la vue : Type = Atelier ») ;
- dans les menus des pastilles, les valeurs de la vue viennent d'abord, puis
  les autres sous « **Hors de la vue** » ;
- un avis prévient, à chaque choix, si la carte sera masquée par la vue
  (« ⚠️ Avec ces valeurs, la carte sera masquée par la vue (EPIC) ») ;
- non couvert : les colonnes calculées (ex. « EPIC › Priorite », inconnues
  avant la création) et « Sélectionner par » de Grist (#243).

### Attributs d'une référence (Afficher ▾)

Quand on choisit une référence (EPIC, Assigné à…), le Kanban peut afficher,
en gris à côté de chaque valeur, des **attributs** de l'objet visé : la priorité
ou la phase d'un EPIC, par exemple. Cela aide à se repérer quand la liste
grandit. C'est possible à deux endroits, avec le même réglage :

- le panneau d'un **filtre** sur cette colonne, dont la recherche porte aussi
  sur les attributs (taper « done » retrouve les EPICs terminés) ;
- les menus de la **fiche** (« 🏷️ + Choisir un EPIC », « 👤 + Assigner »),
  y compris pour une nouvelle carte.

Au-delà de **12 valeurs** (seuil commun avec la Galerie et la Liste), ces menus
ont un champ **Rechercher…** en tête, actif dès l'ouverture : il garde les
valeurs dont le nom ou les attributs affichés contiennent tous les mots tapés,
sans tenir compte des majuscules ni des accents. **Entrée** choisit la première
valeur trouvée ; pour Assigné à, elle la coche (ou la décoche) et vide le champ,
pour enchaîner. « — aucun — » reste toujours proposé.

- **Proposer un attribut** : dans la table du Kanban, ajoutez la colonne avec le
  menu de Grist « ajouter une colonne depuis la référence » (sa formule est
  alors `$EPIC.Priorite`). Le panneau du filtre EPIC propose aussitôt
  « Priorite » dans le bouton **Afficher ▾**, sans réglage dans ⚙. Seules les
  formules de cette forme exacte sont reconnues. Cela vaut pour une colonne
  Référence comme pour une Liste de références (ex. `$qui_.Equipe` : l'équipe
  de chaque personne).
  Inutile de rendre la colonne visible dans la section du widget : le Kanban
  reçoit toutes les colonnes de la table (de même pour le tri et les filtres).
- **Afficher ou masquer** : le bouton **Afficher ▾** (à droite sous la
  recherche du filtre, ou en tête du menu) ouvre la liste des attributs à
  cocher ; il indique entre parenthèses combien sont affichés. Plusieurs attributs s'affichent séparés
  par « · ». Une valeur de colonne Choix garde les couleurs de fond et de texte
  réglées dans Grist.
- Partout ailleurs (choix de la colonne d'un filtre, tri), une colonne
  rapportée est nommée avec sa référence, **EPIC › Priorite**, pour ne pas la
  confondre avec une colonne « Priorité » de la table.
- Le choix est **retenu par votre navigateur**, pour chaque colonne de
  référence, et il est commun au filtre et aux menus : chacun le sien, rien
  n'est écrit dans le document ni dans la vue.
- La valeur de l'attribut est lue dans les cartes qui portent cette valeur :
  un EPIC qui n'a encore aucune carte n'affiche donc pas d'attribut.

## Recherche

Le champ **🔍 Rechercher**, en haut à droite, ne garde
que les cartes qui contiennent **tous les mots tapés**, dans n'importe quel
ordre, sans tenir compte des accents ni des majuscules : « securite widgets »
trouve « Sécurité des widgets ».

- **Où ?** Dans toutes les colonnes de la table, y compris celles masquées
  dans la section du widget, quels que soient leurs noms : titre, description, statut, EPIC, personnes… Une
  référence est cherchée sous le nom affiché dans Grist. Les nombres, dates
  et cases à cocher sont ignorés (« 2 » trouverait sinon presque tout).
- **#numéro** : un mot comme `#203` est cherché dans le numéro affiché en bas
  des cartes, en début de numéro : `#20` trouve #20 et #200 à #209, pas #120.
- **Dans tout le projet** (#350) : une vue affiche un ensemble de cartes, la
  recherche retrouve une carte où qu'elle soit. Une carte que la vue masque
  apparaît en pointillés, avec la raison (« Hors de la vue (EPIC) ») ; si la
  vue n'affiche pas la colonne de son statut, cette colonne s'ajoute le temps
  de la recherche. Une ligne au-dessus du tableau fait le compte : « 5 cartes
  trouvées, dont 3 hors de la vue « Mes tâches » ». Une carte écartée par un
  filtre de Grist ou par « Sélectionner par » n'arrive pas au widget : la
  recherche ne peut pas la trouver.
- **Passagère** : la recherche ne change pas la vue et n'est
  enregistrée nulle part (« Enregistrer » de Grist ne s'allume pas). Elle reste
  quand on change d'onglet ; **Échap** (dans le champ) ou la croix du champ
  l'efface. Pendant une recherche, les colonnes vides sont
  masquées et les colonnes ne se déplacent pas.
- La même règle (tous les mots, accents ignorés) sert aux recherches des
  panneaux (filtre, équipe projet, Qui suis-je ?, liens Bloque / Bloquée
  par) et à la Galerie : elle est écrite une seule fois, dans
  [`../_commun/recherche.js`](../_commun/recherche.js).

## Tri

Le bouton **⇅ Trier**, à côté de « ＋ Filtre », range les cartes **à
l'intérieur de chaque colonne** de statut. Sans tri choisi, elles sont
rangées par priorité (haute → moyenne → basse), comme avant.

- **Sur n'importe quelle colonne** de la table, plus **# Numéro** (le numéro
  de la carte, donc l'ordre de création). « ＋ Ajouter un critère » propose
  d'abord l'Échéance, puis la Priorité ; on peut choisir une autre colonne
  dans la liste.
- **Plusieurs critères** : « Par Échéance ↑, puis Priorité ↑ » range par
  échéance, et départage par priorité les cartes qui ont la même. À égalité
  sur tous les critères, la priorité départage.
- **Chaque type à sa façon** : un Choix suit l'ordre des choix déclarés dans
  Grist (« ↑ Ordre Grist » : Haute, Moyenne, Basse) ; un nombre, une date ou
  le numéro, du plus petit au plus grand (« ↑ Ancienne » pour une date) ; un
  texte ou une référence, de A à Z, sans tenir compte des accents ni des
  majuscules, et « tâche 2 » avant « tâche 10 » ; une case à cocher, non puis
  oui. Un choix multiple ou une liste de références : sa première valeur.
- Les **cartes sans valeur** restent **en bas**, quel que soit le sens.
- Le tri **fait partie de la vue**, comme les filtres : il se règle dans
  **Gérer la vue**, et **💾 Enregistrer** le garde (puis **Enregistrer** de
  Grist pour une vue 👥 partagée). Une nouvelle vue reprend le tri affiché.
- Le glisser-déposer change seulement le statut d'une carte : il n'y a pas
  d'ordre « à la main » dans une colonne, c'est le tri qui décide.

## Qui suis-je ? et le filtre « Moi »

Le bouton **👤 Qui suis-je ?**, en haut à droite, permet d'indiquer son nom une
fois pour toutes. On le choisit dans l'équipe projet (ou dans toute la table
visée par « Assigné à », si aucune équipe n'est cochée). Ensuite, le bouton
affiche ce nom : un clic permet d'en changer ou de l'oublier.

Le filtre « Assigné à » propose alors, en tête de liste, la valeur
**👤 Moi**, remplacée au moment de filtrer par le nom déclaré. Enregistrée dans
une vue partagée (par exemple « Mes tâches en cours : Assigné à est 👤 Moi »),
elle montre **à chacun ses propres cartes**. Une carte créée pendant qu'un
filtre « Assigné à est 👤 Moi » est actif est préremplie à votre nom (elle
reste ainsi visible dans la vue).

- Le nom est retenu par **votre navigateur** (`localStorage`), pas par le
  document : rien à enregistrer dans Grist, et chacun a le sien. Il vaut pour
  tous les Kanban **et toutes les Galeries** du document qui visent la même
  table de personnes (mémoire commune, [`../_commun/moi.js`](../_commun/moi.js), #297).
- Sur un autre poste, un autre navigateur ou en navigation privée, il faut se
  déclarer à nouveau.
- Tant que personne n'est déclaré, « est 👤 Moi » ne retient aucune carte (un
  message l'explique, et le bouton 👤 passe en rouge) ; « n'est pas 👤 Moi »
  les retient toutes.
- Le bouton 👤 n'apparaît que si « Assigné à » est associé à une colonne
  Référence ou Liste de références.

## Carte

Une carte est un **aperçu** : le titre, l'EPIC dessous (petit, en italique),
puis une ligne de badges : priorité, personne(s), échéance. La description se lit dans la fiche. Le titre et les
badges suivent les mêmes règles visuelles que les cartes de la Galerie.

Le **numéro de la carte** (`#211`, numéro de ligne Grist, celui qu'on cite
dans les échanges et les messages de commit) s'affiche en petit gris, en bas à
droite de la carte, et dans la barre de la fiche (« Détails de la carte ·
#211 »).

## Fiche d'une carte

Un **clic sur une carte** ouvre sa fiche (le bouton ✏️ fait de même) ; un
glissement, lui, déplace la carte sans ouvrir la fiche. Son contenu est dense :
- le **titre** (sur plusieurs lignes si besoin), et dessous l'**EPIC** en petit
  et en italique : un clic ouvre le menu des EPICs pour le choisir
  (« 🏷️ + Choisir un EPIC » s'il manque), le changer ou le retirer
  (« — aucun — ») ;
- des **pastilles** Statut, Priorité, 👤 Assigné(s) et 📅 Échéance : un clic
  ouvre un petit menu pour changer la valeur (cases à cocher pour plusieurs
  personnes, calendrier et « Effacer » pour la date) ; une valeur absente
  apparaît en pointillés (« + Priorité »…) ;
- un **avis** si, avec les valeurs choisies (EPIC, statut, priorité…), la
  carte ne respecte plus les filtres de la vue : « ⚠️ Avec ces valeurs, la
  carte sera masquée par la vue (EPIC) ». On peut sauvegarder quand même ; le
  message de confirmation le rappelle, car la carte disparaît alors du
  tableau. Dans le menu des EPICs, ceux qui gardent la carte dans la vue
  passent en tête, puis « Hors de la vue ». L'avis ne juge pas les colonnes
  calculées (« EPIC › Priorite »…), recalculées par Grist seulement après
  l'enregistrement, ni une carte déjà hors de la vue (ouverte depuis un lien) ;
- la bande **enchaînement** (voir ci-dessous), si les colonnes de liens sont
  associées ;
- la **description**, en grand.

La fiche s'affiche, avec le même contenu :
- **sur le côté** : panneau étroit, le tableau reste visible ; les pastilles
  sont sous le titre ;
- **au centre** : grande fenêtre ; les pastilles sont à droite du titre, côte
  à côte, la description en grand dessous.

Le bouton ⤢ / ⇥ de l'en-tête passe d'une disposition à l'autre ; le dernier
choix est mémorisé dans le navigateur (chacun garde le sien). Échap, ✕ ou un
clic sur le fond assombri ferment la fiche ; une confirmation est demandée si
des modifications n'ont pas été sauvegardées.

La **description est en Markdown** (`**gras**`, `*italique*`, `# titre`,
`- liste`, `[lien](url)`…) : affichée mise en forme, modifiable en brut avec
« ✏️ Modifier ». Le HTML produit
est nettoyé par DOMPurify avant affichage.

Les **cases à cocher** (`- [ ] à faire`, `- [x] fait`) se cochent d'un clic
dans l'aperçu, sans passer par « Modifier » ; comme toute modification de la
fiche, elles sont enregistrées avec « ✓ Sauvegarder ». Si une case ne peut
pas être reliée à sa ligne (Markdown inhabituel), un message invite à la
cocher avec « ✏️ Modifier ».

## Enchaînement (Bloque / Bloquée par)

Une carte peut en attendre d'autres (**⛔ Bloquée par**) et en retenir
d'autres (**➡️ Bloque**). Il faut, dans ⚙, associer deux colonnes « Liste de
références » vers la table des cartes elle-même, déclarées dans Grist comme
**référence à double sens** (l'une inverse de l'autre) : le widget écrit un
côté, Grist met à jour la carte liée. Une seule colonne associée suffit (seul
ce côté s'affiche alors).

Dans la fiche, sous le titre, la bande reprend l'enchaînement :

```
⛔ BLOQUÉE PAR                                 ➡️ BLOQUE
[#188 Extraire le rendu… ×] ▶ [#205 Cette carte] ▶ [#190 Glisser-déposer… ×]
[＋ Bloquée par…]                                [＋ Bloque…]
```

- **＋** cherche une carte par son titre ou son `#numéro`, parmi celles du
  projet du Kanban, sans la carte elle-même ni celles déjà liées ;
- **×** retire le lien ; un **clic sur une carte liée** ouvre sa fiche ;
- un lien vers une carte d'un **autre projet** (saisi dans Grist) reste
  affiché, grisé et en pointillés, et peut être retiré ;
- un lien qui crée une **boucle** (A bloque B, qui bloque A, même par un
  intermédiaire) demande une confirmation ;
- comme le reste de la fiche, les liens ne sont écrits qu'à **Sauvegarder**.

**Créer une carte liée sans quitter la fiche** : si le titre tapé après **＋**
ne correspond exactement à aucune carte du projet, le menu propose en dernière
ligne **＋ Créer « titre »** (Entrée la choisit quand rien d'autre ne
correspond). La nouvelle carte est créée **aussitôt** dans Grist, avec :

- le titre tapé, le projet du Kanban et l'EPIC de la carte ouverte ;
- le premier statut, dans l'ordre des colonnes, rangé en **À faire** dans
  ⚙ ③ Statuts (à défaut, la première colonne) ;
- son lien avec la carte ouverte, déjà enregistré : fermer la fiche sans
  sauvegarder ne laisse donc pas de carte orpheline. « Annuler » ne la
  supprime pas non plus : au besoin, ouvrez-la d'un clic et supprimez-la.

On reste dans la fiche, ce qui permet de construire une chaîne de cartes
d'un trait. Exception : si seule une des deux colonnes de liens est associée
dans ⚙, le lien n'est écrit qu'à **Sauvegarder**, comme les autres.

Dans une fiche étroite (sur le côté), les deux listes passent l'une sous
l'autre. La fiche d'une nouvelle carte propose la même bande, sans la création de
carte liée : les liens sont écrits avec la carte.

### Badges sur les cartes et classes de statut

Sur le tableau, une carte affiche dans son pied :

- **⛔ 2** (rouge) : 2 cartes sont à terminer avant elle ;
- **➡️ 1** (bleu) : 1 carte l'attend.

Le survol d'un badge liste les cartes concernées (`#188 Titre · statut`).

Pour savoir qu'une carte est « finie », le widget s'appuie sur les **classes
de statut**, réglées dans ⚙ (étape ③, avec la couleur des statuts) : chaque statut est rangé en
**À faire**, **En cours**, **Terminé** ou **Autre**.

- seules les cartes À faire ou En cours comptent : une carte Terminée ne
  bloque plus ; une carte **Autre** (idée, piste : pas en production) ne
  bloque pas et n'affiche pas de badge ;
- un statut d'attente (« En attente d'un retour ») doit être rangé en
  **En cours**, pas en Autre : il bloque bien ;
- tant qu'un statut n'est pas réglé, sa classe est devinée d'après le libellé
  (« fait », « annulé », « archivé » → Terminé ; « cours » → En cours ;
  « idée », « piste » → Autre ; sinon À faire, par prudence) et affichée en
  italique. « Appliquer » retient les classes affichées ; comme le reste de ⚙,
  elles ne sont gardées qu'après **Enregistrer** dans Grist.

### Affichage « ⛓ Enchaînement » (#311)

Dans la barre, le switch **📌 Kanban | ⛓ Enchaînement** change le dessin, pas
les cartes : filtres, colonnes de la vue et recherche s'appliquent aux deux. Il
n'apparaît que si une colonne de liens est associée dans ⚙. Le widget s'ouvre
toujours en colonnes : le choix n'est retenu nulle part.

- **Un cadre par EPIC**, par ordre alphabétique, puis « Sans EPIC » ;
- en haut du cadre, les cartes sans lien, dans l'ordre du tri ; dessous, les
  chaînes, de gauche à droite : une carte est à droite de toutes celles qui la
  bloquent ;
- bord gauche de la couleur du statut, carte **grisée** si sa classe est
  Terminé (⚙ ③) ;
- **en pointillés**, avec la raison, les cartes liées ajoutées pour ne pas
  couper une chaîne. Même EPIC mais masquée par la vue : on suit aussi ses
  liens. Autre EPIC ou autre projet : on s'arrête à elle, sinon un cadre
  finirait par contenir tout le projet ;
- une **boucle** est tracée en rouge, et un message nomme les cartes en cause ;
- un clic ouvre la fiche, où se changent les liens. On ne peut ni déplacer une
  carte, ni tracer un lien à la souris, ni ajouter une carte depuis le schéma
  (sauf par **＋ Bloque…** dans la fiche).

### Avertissements

Le widget **prévient sans jamais refuser** quand un changement contredit
l'enchaînement, que ce soit par glisser-déposer, dans la fiche (à
« Sauvegarder ») ou à la création d'une carte :

- **⚠️ à confirmer** : passer une carte **En cours** ou **Terminé** alors
  qu'une carte qui la bloque est encore à faire ou en cours. « Annuler »
  laisse la carte dans sa colonne (ou la fiche ouverte, avec ses
  modifications) ;
- **ℹ️ signalé après coup** : une carte rouverte (Terminé ou Autre → À faire
  ou En cours), ou un nouveau lien, qui bloque une carte déjà En cours ou
  Terminée ;
- **🔗 à la suppression** : la confirmation rappelle les liens de la carte,
  qui disparaissent avec elle.

Seul ce qui est nouveau est signalé : sauvegarder la description d'une carte
déjà En cours et déjà bloquée ne redéclenche pas l'alerte. Un changement fait
directement dans Grist échappe au widget ; les badges restent alors le seul
signal.

## Limites connues

Relevées à la lecture du code, puis en partie vérifiées lors du test par URL
du 2026-09-24 (sur une copie du document de gestion de projets).

**Plus aucune valeur propre à l'Observatoire n'est codée en dur.** Le projet OTV codé en dur (6ᵉ ligne de `Projets2`) a été remplacé le
2026-10-02 par le réglage « Projet du Kanban ». Les onglets Standardiser et
Linéariser, qui reposaient sur les noms exacts de deux EPICs, ont été remplacés
le 2026-10-27 par des vues enregistrées dans le document (#196, #197). Le
millésime et la lecture de la table `EPICs` par son nom ont été retirés le
2026-10-28 (#147), de même que les contacts assignables n° 20, 21, 23 et 360,
lus dans la table `Contacts` par son nom, remplacés par l'équipe projet (#148).
Seul reste le préréglage des colonnes, pensé pour la table `Taches` de l'espace
gestion de projets (ignoré pour les colonnes absentes).

**Vues partagées par tout le document** (amélioration en cours : #202, vues
par utilisateur ; l'onglet actif et le nom déclaré (👤) sont propres à chaque
navigateur depuis le 2026-10-28) :
- les vues sont lues à l'ouverture du widget, puis réécrites en bloc à chaque
  modification. Si deux personnes modifient les vues en même temps, la dernière
  enregistrée écrase l'autre.

**Corrigé et validé en test le 2026-09-24 :**
- les champs de type référence (EPIC, Assigné à) étaient enregistrés comme du
  **texte** : la cellule devenait invalide dans Grist, et le badge affichait
  `#Invalid Ref` (EPIC) ou `#Invalid RefList` (`qui_`). Le widget lit
  désormais la description des colonnes dans Grist (section « 8 bis.
  Références » de `kanban.js`) et enregistre des numéros de ligne ;
- les écritures partaient toujours dans la table `Taches`, même quand le widget
  affichait une autre table : le widget demande désormais à Grist le nom réel
  de sa table.

**La version collée dans le Custom Widget Builder du document réel de
l'Observatoire contient encore ces deux bugs : préférer la version par URL.**
Les cellules abîmées par la version d'origine se réparent dans Grist en
resélectionnant la valeur (ou via le panneau corrigé, si le texte correspond à
un nom connu).

**Corrigé le 2026-10-22** (#153, #154, #155) : `grist.ready()` appelé deux
fois ; un `fetchTable('EPICs')` hors du bloc de gestion d'erreur ; préréglage
`Millésime` au lieu de `Millesime`.

**Autre défaut relevé à la lecture du code :**
- si la table est vide, la fenêtre ⚙ ne propose aucune colonne.
