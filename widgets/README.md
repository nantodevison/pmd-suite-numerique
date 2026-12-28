# widgets/

Tous les **widgets Grist** (HTML/CSS/JS) du dépôt, rangés **à plat** : un dossier
par widget, quel que soit le projet qui l'utilise.

Chaque widget est publié par GitHub Pages à l'adresse :

```
https://nantodevison.github.io/pmd-suite-numerique/widgets/<nom-du-dossier>/
```

> ⚠️ **Le nom du dossier fait partie de l'URL.** Déplacer ou renommer le dossier
> d'un widget publié casse tous les documents Grist qui l'utilisent. Le classement
> (générique ou spécifique, projets concernés…) se fait dans le catalogue
> ci-dessous, jamais par l'arborescence.

## Catalogue

### Format

| Champ | Contenu | Valeurs autorisées |
|---|---|---|
| **Widget** | nom du dossier, avec lien | — |
| **Rôle** | ce que fait le widget, en une phrase | texte libre |
| **Portée** | peut-il servir ailleurs tel quel ? | `générique` · `spécifique` |
| **Projet(s)** | projets qui l'utilisent | noms de dossiers de [`../projets/`](../projets/), ou `—` |
| **Données** | générique : colonnes à associer ; spécifique : tables lues ou écrites | texte court |
| **Accès** | niveau demandé à Grist | `read table` · `full` |
| **Statut** | où en est-il ? | `en développement` · `en test` (publié, en cours de prise en main) · `en service` · `archivé` |

### Widgets

| Widget | Rôle | Portée | Projet(s) | Données | Accès | Statut |
|---|---|---|---|---|---|---|
| [kanban](kanban/) | Suivre des tâches en colonnes par statut : glisser-déposer, création, fiche (côté ou centre) avec pastilles modifiables et description en Markdown (cases à cocher cliquables), filtres combinables, recherche, tri sur n'importe quelle colonne, vues enregistrées avec écran « Choisissez une vue », mode d'emploi derrière « ? », configuration ⚙ en cinq étapes (projet, colonnes, statuts avec leur couleur, équipe projet, images), liens Bloque / Bloquée par entre cartes ; images collées (Ctrl + V) ou glissées dans la description (#330) | générique | observatoire-trafics | lit et écrit la table de la vue (colonnes associées via ⚙, dont deux listes de références à double sens vers la table elle-même pour les liens) ; lit la structure du document (`_commun/colonnes.js`, une fois par rafraîchissement) et les tables visées par les colonnes Projet, EPIC et Assigné à ; images collées (#330) : ajoute une ligne par image dans la table des images (`Images` d'office, ou choisie dans ⚙), et lit les lignes citées par l'API REST filtrée, avec un jeton en lecture seule ; table des images dans les options du widget | `full` | en service |
| [galerie](galerie/) | Afficher une table en cartes avec pastilles colorées, modifiables d'un clic sur la carte ou dans la fiche ; fiche (côté ou centre) pour lire et modifier le titre et le texte principal en Markdown (cases à cocher cliquables) ; création de carte avec modèle de texte, préremplie d'après les filtres de la vue ; filtres, tri et vues enregistrées (partagées ou perso), communs avec le Kanban ; regroupement des cartes en zones repliables ; couleur de chaque carte (automatique ou choisie d'un clic) ; image en haut de la carte (pièce jointe) ; objet lié d'une autre table (tâche d'un EPIC…) consultable dans la fiche, en lecture seule (#240) ; filtre « 👤 Moi » sur les colonnes de personnes, avec « Qui suis-je ? » commun avec le Kanban (#297) ; images collées (Ctrl + V) ou glissées dans le texte de la fiche (#330) | générique | gestion-de-projet | colonnes à associer : Titre, Texte principal (Markdown), Pastilles (plusieurs), Objets liés (plusieurs), Contexte (plusieurs), Couleur des cartes, Image (pièce jointe) ; écrit le titre, le texte principal, les colonnes de pastilles et la couleur des cartes (#241), et, à la création d'une carte, les colonnes qu'un filtre « est » de la vue fixe à une valeur (#186) ; lit la structure du document (libellés, types, couleurs des choix), toutes les colonnes de la table (filtres) et, à l'ouverture d'un menu, la table visée par une référence ; au clic sur un objet lié d'une autre table, toute cette table (relue à chaque clic, affichage seul, rien n'y est écrit, #240) ; si une colonne Image est associée, la table système `_grist_Attachments` (extensions) et les images, téléchargées avec un jeton d'accès temporaire en lecture seule (#241) ; images collées (#330) : ajoute une ligne par image dans la table des images (`Images` d'office, ou choisie dans ⚙), et lit les lignes citées par l'API REST filtrée, avec un jeton en lecture seule ; vues partagées, nom, modèle de texte, table des personnes (#297) et table des images dans les options du widget ; la personne déclarée (« Qui suis-je ? ») reste dans le navigateur | `full` | en test |
| [page](page/) | Afficher une ligne d'une table comme une page, à la manière de Notion : grand titre, pastilles et texte en Markdown modifiable sur place (cases à cocher cliquables) ; la ligne est désignée dans ⚙ par un ou plusieurs critères « colonne = valeur » (dont le n° de ligne), qui doivent en désigner une seule | générique | gestion-de-projet | colonnes à associer : Titre, Texte de la page (Markdown), Pastilles (plusieurs, lecture seule) ; écrit la seule colonne du texte ; relit toute la table (critères sur des colonnes non associées) et la structure du document ; critères dans les options du widget ; place le curseur de Grist sur la ligne affichée ; images collées (#312) : ajoute une ligne par image dans la table des images (`Images` d'office, ou choisie dans ⚙) (contenu `data:image/…` et source), et lit les lignes citées par l'API REST filtrée, avec un jeton en lecture seule | `full` | en développement |
| [interactions](interactions/) | Journal des interactions d'un projet (rendez-vous, appels…), du plus récent au plus ancien : date, titre, type, personnes, lien 🔗 vers la note Docs ; création (« ＋ Rendez-vous ») et modification dans une fiche ; images collées (Ctrl + V) ou glissées dans la description (#330) ; projet choisi dans ⚙ | générique | gestion-de-projet | colonnes à associer : Date, Titre, Projet (référence ou liste), Type, Personnes (liste de références), Lien, Description ; écrit les colonnes modifiées dans la fiche et, à la création, le projet de ⚙ ; relit toute la table et la structure du document, et les tables visées par Projet et Personnes ; images collées (#330) : ajoute une ligne par image dans la table des images (`Images` d'office, ou choisie dans ⚙), et lit les lignes citées par l'API REST filtrée, avec un jeton en lecture seule ; projet, libellé du bouton et table des images dans les options du widget | `full` | en développement |
| [liste](liste/) | Afficher une table en liste, une ligne par élément (documents d'un projet, journal d'interactions) : date facultative (#349), titre, description courte en gris, pastilles ; un clic ouvre le lien de la ligne dans un nouvel onglet (https seulement, sinon la fiche), ✏️ ouvre une fiche simple « libellé : valeur » pour modifier la ligne ; création préremplie d'après les filtres de la vue, à la date du moment ; images collées (Ctrl + V) ou glissées dans la description ; rangée par date si elle est associée, sinon par titre, ou selon le tri choisi ; recherche, filtres et vues enregistrées communs avec la Galerie (#319) ; nom et libellé du bouton de création dans ⚙ | générique | gestion-de-projet | colonnes à associer : Titre, Date, Lien, Description, Pastilles (plusieurs) ; lit les lignes envoyées par Grist, toute la table (colonnes non associées, pour filtrer et trier), la structure du document et, à l'ouverture d'un menu, la table visée par une référence ; écrit les colonnes modifiées dans la fiche et, à la création, celles qu'un filtre « est » de la vue fixe à une valeur ; images collées : ajoute une ligne par image dans la table des images (`Images` d'office, ou choisie dans ⚙), et lit les lignes citées par l'API REST filtrée, avec un jeton en lecture seule ; vues 👥 partagées, nom, libellé du bouton et table des images dans ses options | `full` | en test |

**Widgets retirés.** GitHub Pages publie tout le dépôt : un widget qui n'est plus
utilisé est supprimé, et non simplement marqué « archivé », pour ne pas laisser
en ligne du code que plus personne ne surveille. Son code reste dans
l'historique Git.

| Widget | Rôle | Projet | Retiré le | Code récupérable au tag |
|---|---|---|---|---|
| parcours-doc | Parcourir les chapitres d'un document Docs synchronisé | gt-cbs-bruit | 2026-10-30 (#201) | `archive-widgets-gt-cbs` |
| questions | Poser des questions sur le document et les classer par thème | gt-cbs-bruit | 2026-10-30 (#201) | `archive-widgets-gt-cbs` |
| echanges | Répondre aux questions, voter, lier les réponses aux chapitres | gt-cbs-bruit | 2026-10-30 (#201) | `archive-widgets-gt-cbs` |

Le tag `archive-widgets-gt-cbs` marque le commit `83a05a4`. Pour consulter
l'un de ces widgets : `git show archive-widgets-gt-cbs:widgets/<widget>/widget.js`,
ou en ligne : <https://github.com/nantodevison/pmd-suite-numerique/tree/archive-widgets-gt-cbs/widgets>.
Un tag n'est pas publié par GitHub Pages (seule la branche `master` l'est).

## Conventions

- Chaque widget est composé d'un `index.html` et d'un fichier JavaScript ; `index.html` charge ce dernier par `<script src="…">` (indispensable en mode URL).
- Pas de dépendances npm : seules des CDN publics sont utilisés (chargés via `<script src="...">`).
- La bibliothèque `grist-plugin-api.js` est toujours chargée depuis l'instance de la DINUM : `https://grist.numerique.gouv.fr/grist-plugin-api.js`.
- Toujours appeler `grist.ready()` **avant** tout appel à l'API Grist (évite l'erreur `RPC_UNKNOWN_FORWARD_DEST`).
- Les dossiers dont le nom commence par `_` ne sont pas des widgets : ce sont des ressources partagées. Ils sont publiés grâce au fichier `.nojekyll` à la racine du dépôt.
  - [`_commun/`](_commun/) : la **fiche** partagée par `kanban`, `galerie`, `page` et `interactions` (`fiche.js`, `fiche.css`) : disposition côté / centre, Markdown, et la règle « lien sûr » d'un 🔗 (`Fiche.lienSur`, commune à `interactions` et `liste`) ; `liste` se sert aussi de `fiche.js` (description en texte brut), de `pastilles.js`, `recherche.js`, `colonnes.js`, `tri.js`, `filtres.js`, `vues.js`, `fenetre.js` et `messages.js` (#316, #319) ; le **branchement des vues** (`barre-vues.js`) : registre des vues, panneaux des filtres et du tri, fenêtre « Gérer la vue » et bouton « ⇅ Trier » branchés sur l'état d'un widget, plus la clé de mémoire du navigateur et le nom réglé dans ⚙ (#264), utilisé par `kanban`, `galerie` et `liste` (#319 ; le Kanban garde le sien) ; les **pastilles** en lecture seule (`pastilles.js`, `pastilles.css`) : texte affiché d'une cellule et sa couleur (choix de Grist, pourcentage, pastel), utilisées par `galerie`, `page` (#235), `interactions` (#246) et `liste` ; l'**édition** d'une ligne (`edition.js`) : menus des pastilles selon le type de la colonne, conditions de liste déroulante, cohérence entre références, préremplissage d'une nouvelle ligne d'après la vue, utilisée par `galerie` et `liste` (#319) ; le **moteur de fiche** (`moteur-fiche.js`) : ouvrir, modifier, créer et sauvegarder une ligne, question avant d'abandonner une saisie, chaque widget gardant le dessin de sa fiche, utilisé par `galerie` et `liste` ; les **champs** d'une fiche simple « libellé : valeur » (`champs.js`, `champs.css`), utilisés par `liste` (#319) ; les **dates** (`dates.js`) : affichage et saisie dans le fuseau de la colonne, utilisées par `liste` (#349) ; les **liens** entre cartes (`liens.js`, `liens.css`), utilisés par `kanban` ; la **recherche** (`recherche.js`), règle commune à `kanban` et `galerie` (#209), qui ne lit rien dans Grist ; la **structure du document** (`colonnes.js`) : libellés, types, formules, choix et leurs couleurs, colonnes rapportées, noms des lignes visées par une référence, lus une fois pour tout le document, utilisée par `kanban` et `galerie` (#188), ainsi que les lignes d'`onRecords` complétées des colonnes non associées (`completerLignes`, #239), les colonnes filtrables (`decrireTable`) et toutes les valeurs possibles d'un filtre (`valeursPossibles`, #302), utilisées par `galerie` et `liste` ; les **filtres** (`filtres.js`, `filtres.css`) : règle de filtrage, valeurs proposées, attributs d'une référence et leur mémoire, et le panneau (étiquettes, « ＋ Filtre », éditeur d'un filtre), utilisés par `kanban` (#191) et `galerie` (#204) ; les **vues enregistrées** (`vues.js`, `vues.css`) : vues 👥 partagées (options du widget) et 🔒 personnelles (navigateur), vue active retenue par le navigateur, rangement par contexte (projet du Kanban), et leur interface (onglets ou sélecteur ▾, écran « Choisissez une vue », menu ⋯, « ＋ Vue », fenêtre « Gérer la vue » avec ses onglets Vue et Filtres, où le widget ajoute les siens), utilisées par `kanban` (#231) et `galerie` (#204) ; le **tri** (`tri.js`, `tri.css`) : comparaison des valeurs selon le type de leur colonne, et le panneau du tri (critères « Par…, puis… », sens, bouton « ⇅ Trier »), utilisés par `kanban` (#211) et `galerie` (#232) ; la **palette** (`palette.js`) : huit couleurs nommées (fond, trait, texte) et couleur automatique d'après le numéro de ligne, utilisée par `galerie` (#241) ; le Kanban garde pour l'instant sa propre copie (`PASTEL_PALETTE`) ; la **fenêtre à onglets** (`fenetre.js`, `fenetre.css`) : réglages en étapes avec état ✓ / ⚠️ / ℹ️ par onglet et barre « Appliquer » toujours visible, utilisée par la ⚙ des quatre widgets (#210, #249), « Gérer la vue » et le mode d'emploi « ? » (style `.fenetre-aide` / `.aide` commun, #249) ; les **messages** (`messages.js`, `messages.css`) : petit message temporaire (toast) et questions d'abandon « … Les abandonner ? », utilisés par les quatre widgets (#249) ; les **images collées** dans un texte Markdown (`images.js`) : réduction dans le navigateur, enregistrement dans une table des images (une ligne par image, contenu en `data:image/…`), affichage des renvois `image:Table/Colonne/N`, réglage commun (table `Images` d'office, « Aucune » retenu) et onglet « Images » de la ⚙, utilisées par `page` (#312), `galerie`, `interactions` et `kanban` (#330), et `liste` (#349) ; la **consultation** d'un objet lié (`consultation.js`) affiche ces images si le widget charge `images.js`. Un widget qui l'utilise ne fonctionne qu'en mode URL. Modifier ces fichiers touche **tous** ces widgets, y compris ceux en service : tester chacun avant de fusionner.

## Workflow : modifier un widget

1. **Modifier** le fichier dans ce dépôt (ex. `widgets/kanban/kanban.js`).
2. **Committer** et **pousser**, puis fusionner sur `master` (la branche publiée par GitHub Pages).
3. Mettre à jour Grist, selon le mode de déploiement du widget :
   - **par URL (GitHub Pages)** : rien à faire, la nouvelle version est publiée automatiquement 1 à 2 minutes après la fusion sur `master` ; il suffit de recharger la page Grist ;
   - **par copier-coller** : dans Grist, ouvrir le widget → *Modifier* → coller `index.html` dans l'onglet HTML et le fichier JavaScript dans l'onglet JavaScript.

## Brancher un widget par URL (GitHub Pages)

1. Dans Grist : *Ajouter une vue* → *Personnalisée* → **URL personnalisée**, puis coller :
   ```
   https://nantodevison.github.io/pmd-suite-numerique/widgets/<widget>/
   ```
2. Grist affiche l'avertissement « Attention aux vues personnalisées de source inconnue ». Il est normal : cocher la case et confirmer.
3. Dans le panneau de droite, **Niveau d'accès** → **Accès complet au document**. Sinon, le widget affiche « Access not granted ».

Le code servi est public (dépôt GitHub public). Chaque widget charge aussi
`grist-plugin-api.js` (instance Grist de la DINUM) ; `kanban`, `galerie`, `page` et `interactions` chargent `marked` et `DOMPurify` (cdnjs, avec contrôle
d'intégrité `integrity`).

## Notes de sécurité

- **Pas de secrets dans le JS** : ne jamais inclure de clé API ou de token dans les widgets frontend.
- **Niveau d'accès** : demander le niveau minimal ; `full` seulement si le widget écrit dans le document ou lit d'autres tables que celle de la vue.
- **Markdown** : nettoyé par DOMPurify en liste blanche (`_commun/fiche.js`) : ni formulaire, ni bouton, ni style ; une image qui ne vient pas du dépôt du projet est remplacée par « 🖼 [image externe masquée] » ; les images embarquées (`data:image/…`) restent affichées. Seule exception : `image:Table/Colonne/N`, exactement sous cette forme, renvoie à une image collée (#312) ; `_commun/images.js` lit cette cellule avec un jeton en lecture seule et ne l'affiche que si c'est une image en base64. Seules les cases à cocher des listes `- [ ]` sont gardées, grisées ; la fiche ne les rend cliquables que dans un champ modifiable (#208).
- **Widgets inutilisés** : les supprimer du dépôt (voir « Widgets retirés »), puisque tout ce qui est dans le dépôt est publié.
- **Images** : voir [`../python/README.md`](../python/README.md#gestion-des-images-internes).
