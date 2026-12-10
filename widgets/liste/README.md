# Widget Liste (`liste`)

Affiche les lignes d'une table **en liste**, une ligne par élément : titre,
description courte en gris, pastilles, et **🔗** pour ouvrir le lien de la
ligne dans un nouvel onglet. Premier usage : la **liste des documents d'un
projet** (Box, Docs…), pour ne plus les chercher dans Box (EPIC « Documents »).

Statut : **en développement** (étape 1 sur 4, #316 et #319).

## Construit par étapes

La Liste est une autre façon de montrer une table, comme la
[Galerie](../galerie/) en cartes. Elle reçoit les fonctions de la Galerie au
fur et à mesure, **sans copier son code** : chaque fonction dont elle a besoin
est déplacée dans [`../_commun/`](../_commun/), et les deux widgets s'en
servent.

| Étape | Contenu | État |
|---|---|---|
| 1 | Affichage : lignes, 🔗, description, pastilles, recherche, tri par titre | ✅ |
| 2 | Filtres, vues enregistrées, tri au choix, nom de la liste dans ⚙ | à venir |
| 3 | Fiche : modification et création (projet prérempli d'après la vue) | à venir |
| 4 | Regroupement en zones (par type…), si l'usage le demande | plus tard |

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure HTML et styles ; charge `liste.js` |
| `liste.js` | Logique Grist : lignes reçues, recherche, tri, affichage |
| [`../_commun/recherche.js`](../_commun/recherche.js) | Règle de recherche, commune avec le Kanban et la Galerie |
| [`../_commun/tri.js`](../_commun/tri.js) | Comparaison selon le type Grist (tri par titre) |
| [`../_commun/fiche.js`](../_commun/fiche.js) | Markdown → texte brut (description), règle « lien sûr » (commune avec Interactions) |
| [`../_commun/pastilles.js`](../_commun/pastilles.js), [`pastilles.css`](../_commun/pastilles.css) | Texte et couleur des pastilles |
| [`../_commun/colonnes.js`](../_commun/colonnes.js) | Structure du document : libellés, types, couleurs des choix |
| [`../_commun/fenetre.js`](../_commun/fenetre.js), [`fenetre.css`](../_commun/fenetre.css) | Fenêtre du mode d'emploi « ? » |

Le widget dépend du dossier `_commun/` : il ne fonctionne qu'**en mode URL**.

## Déploiement

Par URL (GitHub Pages) :

```
https://nantodevison.github.io/pmd-suite-numerique/widgets/liste/
```

Voir [../README.md](../README.md#brancher-un-widget-par-url-github-pages) pour
l'avertissement et le niveau d'accès. L'**accès complet** est demandé dès
maintenant : la structure du document (libellés, couleurs des choix) n'est
lisible qu'avec lui, et la fiche écrira dans la table (étape 3).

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

À cette étape, la Liste montre toutes les lignes que Grist lui envoie : pour
n'afficher que les documents d'un projet, filtrer la vue dans Grist. Ce n'est
que provisoire : à l'étape 2, un filtre de vue du widget (« Projet est … »),
comme dans la Galerie, le remplacera et servira aussi à préremplir le projet
des nouveaux documents (étape 3).

## La barre du haut

Même disposition que les autres widgets (#249) : à gauche, **📋 Liste** suivi
en gris du nom de la table, le nombre de lignes affichées (« 3 / 12 » pendant
une recherche) et **?** ; à droite, la recherche. Le bouton ⚙ arrivera avec
les réglages de l'étape 2.

## La liste

- **Ordre** : par titre, de A à Z, avec la règle commune du tri
  (majuscules et accents ignorés, « n° 2 » avant « n° 10 », titres vides à la
  fin). Le tri au choix viendra avec les vues (étape 2).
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
  les colonnes associées (titre, description, pastilles, noms des
  références) ; `#12` retrouve la ligne n° 12. La recherche n'est enregistrée
  nulle part.

## Limites connues (étape 1)

- Ni filtres ni vues : le projet se choisit par un filtre de la vue Grist.
- Rien ne se modifie depuis la liste : ajouter ou modifier un document se
  fait dans la table Grist.
- La recherche ne porte que sur les colonnes associées (Grist n'envoie
  qu'elles) ; l'étape 2 relira toute la table, comme la Galerie.
