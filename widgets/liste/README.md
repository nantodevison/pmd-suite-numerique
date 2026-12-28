# Widget Liste (`liste`)

Affiche les lignes d'une table **en liste**, une ligne par élément : titre,
description courte en gris, pastilles. Un **clic ouvre le lien** de la ligne
dans un nouvel onglet ; **✏️** ouvre sa fiche. Premier usage : la **liste des
documents d'un projet** (Box, Docs…), pour ne plus les chercher dans Box (EPIC
« Documents »). Second usage : le **journal des interactions** d'un projet
(rendez-vous, appels…), à la place du widget [Interactions](../interactions/)
(#349, voir plus bas).

Statut : **en développement** (étape 3 sur 4, #316 et #319).

**L'idée** (décision du 2026-12-10) : on cherche la simplicité dans une liste,
le détail dans une galerie. La Liste ressemble donc à la Galerie pour
l'affichage (vues, filtres, tri, pastilles), et à Interactions une fois la
fiche ouverte (« libellé : valeur », colonnes associées seulement). Qui veut
plus de détails ouvre une Galerie sur la même table.

## Construit par étapes

La Liste est une autre façon de montrer une table, comme la
[Galerie](../galerie/) en cartes. Elle reçoit les fonctions de la Galerie au
fur et à mesure, **sans copier son code** : chaque fonction dont elle a besoin
est déplacée dans [`../_commun/`](../_commun/), et les deux widgets s'en
servent.

| Étape | Contenu | État |
|---|---|---|
| 1 | Affichage : lignes, 🔗, description, pastilles, recherche, tri par titre | ✅ |
| 2 | Filtres, vues enregistrées, tri au choix, nom de la liste dans ⚙ | ✅ |
| 3 | Clic qui ouvre le lien (à l'essai), fiche ✏️, création « ＋ Nouveau » préremplie d'après la vue | ✅ |
| #349 | Date facultative, images collées dans la description, libellé du bouton de création : ce qui manquait pour remplacer Interactions | ✅ |
| 4 | Regroupement en zones (par type…), si l'usage le demande | plus tard |

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure HTML et styles ; charge `liste.js` |
| `liste.js` | Logique Grist : lignes reçues, filtres, recherche, tri, affichage, fiche, création, réglages ⚙ |
| [`../_commun/barre-vues.js`](../_commun/barre-vues.js) | Branchement des vues, des filtres et du tri (le même que la Galerie), clés de mémoire, nom réglé dans ⚙ |
| [`../_commun/vues.js`](../_commun/vues.js), [`vues.css`](../_commun/vues.css) | Vues enregistrées et fenêtre « Gérer la vue » |
| [`../_commun/filtres.js`](../_commun/filtres.js), [`filtres.css`](../_commun/filtres.css) | Règle et panneau des filtres |
| [`../_commun/tri.js`](../_commun/tri.js), [`tri.css`](../_commun/tri.css) | Comparaison selon le type Grist, panneau du tri |
| [`../_commun/recherche.js`](../_commun/recherche.js) | Règle de recherche, commune avec le Kanban et la Galerie |
| [`../_commun/fiche.js`](../_commun/fiche.js), [`fiche.css`](../_commun/fiche.css) | Panneau de la fiche (côté / centre), titre, champ Markdown, règle « lien sûr » (commune avec Interactions) |
| [`../_commun/champs.js`](../_commun/champs.js), [`champs.css`](../_commun/champs.css) | Présentation « libellé : valeur » de la fiche, champs du lien et de la date |
| [`../_commun/dates.js`](../_commun/dates.js) | Dates de Grist : affichage, saisie, « maintenant », dans le fuseau de la colonne |
| [`../_commun/images.js`](../_commun/images.js) | Images collées dans la description : réduction, table des images, affichage, onglet « Images » de ⚙ |
| [`../_commun/edition.js`](../_commun/edition.js) | Menus des pastilles et préremplissage d'après la vue, communs avec la Galerie |
| [`../_commun/moteur-fiche.js`](../_commun/moteur-fiche.js) | Ce qui se passe dans la fiche : ouvrir, modifier, créer, sauvegarder, question avant d'abandonner une saisie ; commun avec le Kanban et la Galerie |
| [`../_commun/condition.js`](../_commun/condition.js) | Conditions de liste déroulante de Grist (#238) |
| [`../_commun/pastilles.js`](../_commun/pastilles.js), [`pastilles.css`](../_commun/pastilles.css) | Texte et couleur des pastilles |
| [`../_commun/colonnes.js`](../_commun/colonnes.js) | Structure du document, colonnes non associées, colonnes filtrables |
| [`../_commun/fenetre.js`](../_commun/fenetre.js), [`fenetre.css`](../_commun/fenetre.css) | Fenêtres « ? », ⚙ et « Gérer la vue » |
| [`../_commun/messages.js`](../_commun/messages.js), [`messages.css`](../_commun/messages.css) | Petit message en bas de l'écran |

Le widget dépend du dossier `_commun/` : il ne fonctionne qu'**en mode URL**.

## Déploiement

Par URL (GitHub Pages) :

```
https://nantodevison.github.io/pmd-suite-numerique/widgets/liste/
```

Voir [../README.md](../README.md#brancher-un-widget-par-url-github-pages) pour
l'avertissement et le niveau d'accès. L'**accès complet** est demandé : la
structure du document et les colonnes non associées ne sont lisibles qu'avec
lui, et la fiche écrit dans la table.

Banc d'essai, à jouer avant toute PR qui touche ce widget ou `_commun/` :
[`tests/liste/`](../../tests/liste/).

## Configuration

### 1. La table

C'est celle que Grist relie au widget, choisie à son ajout (« Sélectionner les
données ») : par exemple `Documents` dans l'espace gestion-projets.

### 2. Les colonnes

Elles s'associent dans le panneau de droite de Grist, section **Colonnes** du
widget :

| Champ | Obligatoire | Types | Rôle | Exemple (`Documents`) |
|---|---|---|---|---|
| **Titre** | oui | Texte | titre de la ligne ; sert au tri | `Titre` |
| **Date** | non | Date, date et heure | affichée à gauche ; sans tri choisi, la plus récente est en haut | — |
| **Lien** | non | Texte | adresse ouverte par un clic sur la ligne | `url` |
| **Description** | non | Texte | description courte, en gris à la suite du titre, coupée par « … » (Markdown retiré) | — |
| **Pastilles** | non | Texte, nombre, date, choix, choix multiple, référence, liste de références… (plusieurs colonnes) | une pastille par valeur, aux couleurs des choix de Grist ; une ligne de la fiche par colonne | `Type`, `Projet` |

### 3. Le projet affiché

Par un **filtre de vue du widget**, comme dans la Galerie : « 🔽 Filtres »,
« ＋ Filtre », colonne `Projet`, cocher le projet, puis enregistrer la vue
(👥 pour tous, puis « Enregistrer » de Grist). Pas de « Sélectionner par » de
Grist : le widget ne connaîtrait pas ce lien, et ne pourrait pas préremplir le
projet des nouveaux documents.

### 4. Le nom de la Liste (⚙)

Facultatif, mais conseillé s'il y a plusieurs Listes sur la même table (une
page par projet, par exemple) : il s'affiche dans la barre du haut, et chaque
nom a sa propre mémoire du navigateur (vue active, vues 🔒 perso). Sans nom,
les Listes de la même table partagent cette mémoire. Après « Appliquer »,
cliquer sur **Enregistrer** dans Grist.

### 5. Le bouton de création et les images (⚙)

- **Libellé du bouton** : « ＋ Nouveau » d'office ; « Rendez-vous » donne
  « ＋ Rendez-vous ».
- **Images** : table où sont rangées les images collées dans la description. La
  table `Images` du document sert d'office si elle existe ; « Aucune » désactive
  le collage. Réglage commun avec la Page, la Galerie et le Kanban.

### Exemple : le journal des interactions d'un projet

1. Ajouter la Liste sur la table des interactions, et associer Titre, Date, Lien,
   Description, et le type et les personnes en Pastilles.
2. Dans ⚙ : un nom propre à la page (« Interactions Atelier vélo ») et le libellé
   « Rendez-vous ».
3. Créer une vue 👥 filtrée sur le projet : les nouvelles lignes reçoivent ce
   projet, et la date du moment.

**Page dupliquée pour un autre projet** : changer le filtre de la vue **et** le
nom dans ⚙. Sinon, les deux pages partagent la vue active et les vues 🔒.

## La barre du haut

Même disposition que les autres widgets (#249) : à gauche, **📋 Liste** suivi
en gris du nom réglé dans ⚙ (à défaut, du nom de la table), le nombre de
lignes affichées (« 3 / 12 » quand filtres ou recherche en cachent), **?** et
**⚙** ; à droite, la recherche et **＋ Nouveau**.

Dessous, la **barre des vues**, la même que dans la Galerie : un onglet par
vue (vues 👥 partagées, vues 🔒 personnelles ; un
sélecteur ▾ quand la place manque), « ＋ Vue », « 🔽 Filtres » et « ⇅ Trier ».
Sans vue active, l'écran « Choisissez une vue » les propose (#350) ; s'il n'en
existe aucune, toutes les lignes reçues de Grist sont affichées.
« Gérer la vue » change aussi une vue 🔒 en 👥 ou l'inverse (#348).
Filtres et tri se règlent dans la fenêtre « Gérer la vue » ; on peut filtrer
et trier sur **n'importe quelle colonne** de la table, même non associée au
widget (filtres : colonnes Choix et Référence). Une valeur qu'aucune ligne ne
porte (un projet sans document) est quand même proposée, grisée.

## La liste

- **Ordre** : sans tri choisi, par date si une colonne Date est associée (la plus
  récente en haut, les lignes « Sans date » à la fin) ; sinon par titre, de A à Z, avec la règle commune
  du tri (majuscules et accents ignorés, « n° 2 » avant « n° 10 », titres
  vides à la fin). Avec un tri choisi (« ⇅ Trier »), le titre départage les
  égalités.
- **Une ligne** : date (si elle est associée), titre, description courte en gris sur la même ligne,
  pastilles à droite, puis ✏️. Textes complets au survol. Sur un widget
  étroit, la description et les pastilles passent sous le titre.
- **Clic sur la ligne** (ou Entrée au clavier), **à l'essai** :
  - un **↗** suit le titre : le lien s'ouvre dans un nouvel onglet. C'est un
    vrai lien : Ctrl + clic, clic molette et « Copier l'adresse » fonctionnent ;
  - pas de ↗ : la ligne n'a pas d'adresse utilisable, le clic ouvre sa fiche.
  Par sécurité, seule une adresse qui commence par `https://` ou `http://`
  est suivie (règle commune avec Interactions).
- **✏️** : ouvre toujours la fiche.
- **Vues liées** : la ligne cliquée devient la ligne courante de Grist. Une
  ligne sélectionnée dans Grist est surlignée dans la liste.
- **🔍 Rechercher** : règle commune avec le Kanban et la Galerie : tous les
  mots tapés, dans n'importe quel ordre, accents et majuscules ignorés, dans
  toutes les colonnes de la table (noms des références compris) ; `#12`
  retrouve la ligne n° 12. Elle porte sur toutes les lignes reçues de Grist
  (#350) : celles que la vue masque apparaissent en pointillés, avec la
  raison. Elle n'est enregistrée nulle part.

## La fiche

Sur le côté ou au centre (⤢), comme dans les autres widgets. Elle montre le
titre, puis une ligne « libellé : valeur » par colonne associée, et la
description, en Markdown.

- **Lien** : l'adresse se colle dans son champ ; « 🔗 Ouvrir » la vérifie. Une
  adresse sans `https://` est signalée.
- **Date** : avec l'heure si la colonne la garde. Une date tapée à moitié est
  signalée et n'efface pas l'ancienne.
- **Description** : une image s'y colle (Ctrl + V) ou s'y glisse ; elle est réduite
  et rangée dans la table des images, le texte ne garde qu'un renvoi.
- **Pastilles** : un clic ouvre le menu qui convient au type de la colonne
  (choix, cases à cocher, référence avec recherche, date…), le même que dans
  la Galerie. Les conditions de liste déroulante de Grist sont respectées. Une
  colonne vide s'affiche « + Type ».
- **Rien n'est écrit avant « ✓ Sauvegarder »** (ou Ctrl + S), et seules les
  colonnes modifiées le sont. La fiche reste ouverte ensuite. Fermer une fiche
  modifiée (✕, Annuler, Échap) demande confirmation.

**＋ Nouveau** ouvre une fiche vide, à la date du moment. Un filtre « est » à une seule valeur
préremplit sa colonne : dans la vue d'un projet, le nouveau document reçoit ce
projet (#186). Une valeur reprise d'un filtre sur une colonne absente de la
fiche est annoncée (« ℹ️ D'après la vue : … »), et un avertissement prévient si
la ligne sera masquée par la vue. Le titre est obligatoire ; rien n'est créé
avant « ✓ Sauvegarder ».

## Limites connues (étape 3)

- Les colonnes Texte, Nombre, Date et heure associées comme pastilles se
  lisent dans la fiche, mais ne s'y modifient pas.
- Une image collée puis abandonnée (fiche fermée sans sauvegarder) reste dans la
  table des images, comme dans les autres widgets.
- La recherche ne porte pas sur les dates (règle commune).
- Pas de suppression de ligne : elle se fait dans Grist.
- Pas de « 👤 Moi » dans les filtres (la Galerie et le Kanban l'ont) : à
  ajouter si l'usage le demande.
