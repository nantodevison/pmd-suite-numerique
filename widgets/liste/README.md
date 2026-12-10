# Widget Liste (`liste`)

Affiche les lignes d'une table **en liste**, une ligne par élément : titre,
description courte en gris, pastilles, et **🔗** pour ouvrir le lien de la
ligne dans un nouvel onglet. Premier usage : la **liste des documents d'un
projet** (Box, Docs…), pour ne plus les chercher dans Box (EPIC « Documents »).

Statut : **en développement** (étape 2 sur 4, #316 et #319).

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
| 3 | Fiche : modification et création (projet prérempli d'après la vue) | à venir |
| 4 | Regroupement en zones (par type…), si l'usage le demande | plus tard |

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure HTML et styles ; charge `liste.js` |
| `liste.js` | Logique Grist : lignes reçues, filtres, recherche, tri, affichage, réglages ⚙ |
| [`../_commun/barre-vues.js`](../_commun/barre-vues.js) | Branchement des vues, des filtres et du tri (le même que la Galerie), clés de mémoire, nom réglé dans ⚙ |
| [`../_commun/vues.js`](../_commun/vues.js), [`vues.css`](../_commun/vues.css) | Vues enregistrées et fenêtre « Gérer la vue » |
| [`../_commun/filtres.js`](../_commun/filtres.js), [`filtres.css`](../_commun/filtres.css) | Règle et panneau des filtres |
| [`../_commun/tri.js`](../_commun/tri.js), [`tri.css`](../_commun/tri.css) | Comparaison selon le type Grist, panneau du tri |
| [`../_commun/recherche.js`](../_commun/recherche.js) | Règle de recherche, commune avec le Kanban et la Galerie |
| [`../_commun/fiche.js`](../_commun/fiche.js) | Markdown → texte brut (description), règle « lien sûr » (commune avec Interactions) |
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
lui, et la fiche écrira dans la table (étape 3).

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
| **Lien** | non | Texte | adresse ouverte par 🔗 | `url` |
| **Description** | non | Texte | description courte, en gris à la suite du titre, coupée par « … » (Markdown retiré) | — |
| **Pastilles** | non | Texte, nombre, date, choix, choix multiple, référence, liste de références… (plusieurs colonnes) | une pastille par valeur, aux couleurs des choix de Grist | `Type`, `Projet` |

### 3. Le projet affiché

Par un **filtre de vue du widget**, comme dans la Galerie : « 🔽 Filtres »,
« ＋ Filtre », colonne `Projet`, cocher le projet, puis enregistrer la vue
(👥 pour tous, puis « Enregistrer » de Grist). Pas de « Sélectionner par » de
Grist : le widget ne connaîtrait pas ce lien, et ne pourrait pas préremplir le
projet des nouveaux documents (étape 3).

### 4. Le nom de la Liste (⚙)

Facultatif, mais conseillé s'il y a plusieurs Listes sur la même table (une
page par projet, par exemple) : il s'affiche dans la barre du haut, et chaque
nom a sa propre mémoire du navigateur (vue active, vues 🔒 perso). Sans nom,
les Listes de la même table partagent cette mémoire. Après « Appliquer »,
cliquer sur **Enregistrer** dans Grist.

## La barre du haut

Même disposition que les autres widgets (#249) : à gauche, **📋 Liste** suivi
en gris du nom réglé dans ⚙ (à défaut, du nom de la table), le nombre de
lignes affichées (« 3 / 12 » quand filtres ou recherche en cachent), **?** et
**⚙** ; à droite, la recherche.

Dessous, la **barre des vues**, la même que dans la Galerie : un onglet par
vue (« Toutes les lignes », vues 👥 partagées, vues 🔒 personnelles ; un
sélecteur ▾ quand la place manque), « ＋ Vue », « 🔽 Filtres » et « ⇅ Trier ».
Filtres et tri se règlent dans la fenêtre « Gérer la vue » ; on peut filtrer
et trier sur **n'importe quelle colonne** de la table, même non associée au
widget (filtres : colonnes Choix et Référence). Une valeur qu'aucune ligne ne
porte (un projet sans document) est quand même proposée, grisée.

## La liste

- **Ordre** : sans tri choisi, par titre, de A à Z, avec la règle commune
  du tri (majuscules et accents ignorés, « n° 2 » avant « n° 10 », titres
  vides à la fin). Avec un tri choisi (« ⇅ Trier »), le titre départage les
  égalités.
- **Une ligne** : titre, description courte en gris sur la même ligne
  (texte complet au survol), pastilles à droite, puis 🔗. Sur un widget
  étroit, la description et les pastilles passent sous le titre.
- **🔗** : ouvre le lien dans un nouvel onglet. Par sécurité, il n'apparaît
  que pour une adresse qui commence par `https://` ou `http://` (règle
  commune avec Interactions) ; une adresse sans ce début n'est pas cliquable.
- **Clic** (ou Entrée au clavier) sur une ligne : elle devient la ligne
  courante de Grist, les vues liées suivent. Une ligne sélectionnée dans
  Grist est surlignée dans la liste. La fiche s'ouvrira ici à l'étape 3.
- **🔍 Rechercher** : règle commune avec le Kanban et la Galerie : tous les
  mots tapés, dans n'importe quel ordre, accents et majuscules ignorés, dans
  toutes les colonnes de la table (noms des références compris) ; `#12`
  retrouve la ligne n° 12. Elle se cumule avec les filtres et n'est
  enregistrée nulle part.

## Limites connues (étape 2)

- Rien ne se modifie depuis la liste : ajouter ou modifier un document se
  fait dans la table Grist (fiche et création : étape 3).
- Pas de « 👤 Moi » dans les filtres (la Galerie et le Kanban l'ont) : à
  ajouter si l'usage le demande.
