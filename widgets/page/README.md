# Widget Page (`page`)

Affiche **une ligne** d'une table comme une page, à la manière de Notion : un
grand titre, quelques pastilles, puis un texte en **Markdown** qu'on lit et
qu'on modifie sur place.

Exemple d'usage : la page d'accueil d'un projet, c'est-à-dire une ligne de la
table des projets, avec un texte de présentation. Les autres widgets de la page
Grist (tâches, rendez-vous…) peuvent ensuite « Sélectionner par » ce widget.

Statut : **en développement** (version 0, #235).

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure HTML et styles ; charge `page.js` |
| `page.js` | Logique Grist : choix de la ligne (⚙), affichage, sauvegarde du texte |
| [`../_commun/fiche.js`](../_commun/fiche.js), [`fiche.css`](../_commun/fiche.css) | Champ Markdown (Aperçu / Modifier, cases à cocher), commun avec le Kanban et la Galerie |
| [`../_commun/pastilles.js`](../_commun/pastilles.js), [`pastilles.css`](../_commun/pastilles.css) | Dessin des pastilles, commun avec la Galerie |
| [`../_commun/colonnes.js`](../_commun/colonnes.js) | Structure du document (libellés, types, couleurs des choix) |
| [`../_commun/fenetre.js`](../_commun/fenetre.js), [`fenetre.css`](../_commun/fenetre.css) | Fenêtre des réglages ⚙ |
| [`../_commun/messages.js`](../_commun/messages.js), [`messages.css`](../_commun/messages.css) | Petit message (toast) et questions d'abandon « … Les abandonner ? », communs aux widgets (#249) |
| [`../_commun/recherche.js`](../_commun/recherche.js) | Chargé pour `fiche.js` |
| [`../_commun/images.js`](../_commun/images.js) | Images collées dans le texte : réduction, enregistrement dans la table des images, affichage (#312) |

La Page dépend du dossier `_commun/` : elle ne fonctionne qu'**en mode URL**.

## Déploiement

Par URL (GitHub Pages) :

```
https://nantodevison.github.io/pmd-suite-numerique/widgets/page/
```

Voir [../README.md](../README.md#brancher-un-widget-par-url-github-pages) pour
l'avertissement et le niveau d'accès. L'**accès complet** est requis : le widget
écrit le texte, relit toute la table (pour appliquer les critères) et lit la
structure du document (libellés, couleurs des choix).

Banc d'essai, à jouer avant toute PR qui touche la Page ou `_commun/` :
[`tests/page/`](../../tests/page/).

## Configuration

### 1. La table

C'est celle que Grist relie au widget, choisie à son ajout (« Sélectionner les
données »). Le widget ne la redemande pas.

### 2. Les colonnes

Elles s'associent dans le panneau de droite de Grist, section **Colonnes** du
widget :

| Champ | Obligatoire | Rôle | Exemple (projets) |
|---|---|---|---|
| **Titre** | oui | grand titre de la page, en lecture seule | `Titre` |
| **Texte de la page (Markdown)** | non | corps de la page, modifiable | `Presentation` |
| **Pastilles (sous le titre)** | non, plusieurs colonnes possibles | pastilles colorées, en lecture seule, libellé au survol ; une liste de références donne une pastille par élément | `Type`, `Chef_de_projet` |

Couleurs des pastilles : les mêmes que dans la Galerie (couleur du choix dans
Grist, échelle du rouge au vert pour un pourcentage, pastel propre à chaque
valeur pour une référence).

### 3. La ligne affichée (⚙)

Le bouton ⚙, discret en haut à droite, ouvre la fenêtre **Ligne affichée**.
Elle s'ouvre d'office tant qu'aucune ligne n'est choisie.

- On compose un ou plusieurs **critères** « colonne = valeur », combinés par
  « et ». La valeur se choisit dans la liste de celles qui existent dans la
  table, ce qui évite toute faute de frappe.
- Colonnes proposées : le **N° de ligne** (en tête), puis les colonnes Texte,
  Choix, Référence, Nombre et Case à cocher de la table, associées ou non. Les
  listes (choix multiples, listes de références) ne sont pas proposées.
- Le résultat s'affiche en direct : « ✓ Une ligne : #12 — … », « ⚠️ Aucune
  ligne… » ou « ⚠️ 3 lignes… : ajoutez un critère ». **Appliquer** n'est
  possible que si les critères désignent exactement une ligne.
- Une **référence** est retenue sous le numéro de la ligne visée : renommer un
  contact ne casse pas le critère. Un critère sur un **texte** (le titre, par
  exemple) casse au contraire si l'on renomme la ligne ; le **n° de ligne**
  est le plus sûr, il ne change jamais.
- Les critères sont gardés dans les **options du widget**, donc dans le
  document. Comme toutes les options d'un widget, il faut ensuite cliquer sur
  **Enregistrer** dans Grist (en haut du widget). Ils suivent la page quand on
  la duplique (vérifié le 2026-11-18) : il suffit alors de changer la ligne
  dans ⚙.

Seules les lignes que Grist envoie au widget comptent : un filtre de la vue
Grist qui masque la ligne choisie fait afficher « Aucune ligne ne correspond ».

Si, plus tard, les critères ne désignent plus une seule ligne (ligne supprimée,
deuxième ligne au même titre…), la page l'écrit clairement, rappelle les
critères et propose ⚙. Une valeur ou une colonne disparue reste visible dans ⚙,
marquée ⚠️.

### 4. La table des images (⚙, onglet « Images », facultatif)

Pour coller des images dans le texte, il faut une **table des images** dans le
document, réservée à cet usage : une colonne **Texte** pour le contenu de
l'image et, si l'on veut, une autre colonne texte qui dira d'où vient chaque
image. Par exemple, une table `Images` avec deux colonnes Texte, `Contenu` et
`Source`. Une même table sert à toutes les pages, à la Galerie et aux
Interactions (#330), et plus tard au Kanban. Le réglage et l'onglet ⚙ sont
communs à ces widgets (`../_commun/images.js`).

**Sans réglage, la table `Images` du document sert d'office** (colonne
« Contenu », ou « Image », et colonne « Source » si elles existent) : il suffit
de la créer. Pour en prendre une autre, ⚙, onglet **Images** : choisir la table
et ses colonnes, puis **Appliquer** et **Enregistrer** dans Grist. Choisir
« Aucune » désactive le collage, et ce choix est retenu. S'il n'y a ni réglage
ni table `Images`, l'onglet reste en ℹ️ et dit comment la créer : la page
fonctionne, mais un collage d'image est refusé avec le même conseil.

Chaque image collée ajoute une ligne dans cette table : l'image, réduite, sous
forme de texte (`data:image/jpeg;base64,…`, long et illisible à l'œil), et sa
source (`Projets2 #15`). Le texte de la page ne garde qu'un renvoi court vers
cette ligne : `![image 1](image:Images/Contenu/42)` (table, colonne, n° de
ligne).

## Lire et modifier

- **Titre** : en lecture seule dans cette version. Dans la table des projets,
  une règle de Grist remplace un titre de plus de 30 caractères par un message
  d'erreur : le modifier depuis le widget pourrait l'écraser.
- **Texte** : le même champ que dans la fiche du Kanban et de la Galerie.
  « ✏️ Modifier » (ou un double-clic) passe en saisie Markdown, « 👁 Aperçu »
  revient au texte mis en forme ; les cases à cocher (`- [ ] …`) se cochent
  d'un clic dans l'aperçu. Les liens s'ouvrent dans un nouvel onglet.
- **Encadrés en couleur** (#368) : une citation qui commence par un de ces
  émojis devient un encadré : `> 💡` bleu, `> ⚠️` orange, `> ✅` vert, `> ⛔`
  rouge. Laisser une ligne vide entre deux encadrés qui se suivent. Valable
  dans tous les widgets qui affichent du Markdown.
- **Sections repliables** : un titre qui commence par `>` (`## > Archives`)
  replie tout ce qui le suit, jusqu'au prochain titre de même niveau ou de
  niveau supérieur ; `▸` est accepté aussi. Repliées à l'ouverture de la page ;
  une section ouverte le reste jusqu'au rechargement, tant que la longueur de
  son texte ne change pas. Valable dans tous les widgets qui affichent du
  Markdown.
- Dès que le texte change, une **barre** apparaît en bas : « Annuler »
  (avec confirmation) ou **« ✓ Sauvegarder »** (ou Ctrl + S). Seule la colonne
  du texte est écrite. Tant que le texte n'est ni sauvegardé ni annulé, un
  changement venu de Grist ne l'efface pas.
- **Images** (#312) : en mode « ✏️ Modifier », coller une image (Ctrl + V) ou
  la glisser dans la zone de saisie ; une astuce le rappelle à côté des
  onglets, et l'aide-mémoire a une ligne « Image, capture d'écran ». Une marque « ⏳[préparation de l'image 1…] »
  tient la place, puis devient `![image 1](image:Images/Contenu/42)` ; la
  légende `image 1` peut être modifiée. L'image est rangée dans la table des
  images (voir plus haut). Si le presse-papiers contient aussi du texte (copie
  depuis Word), c'est le texte qui est collé. Avant l'enregistrement, dans le
  navigateur :
  - formats acceptés : PNG, JPEG, GIF, WebP ;
  - une photo (JPEG) est toujours redessinée, pour effacer ses métadonnées
    (position GPS d'une photo de téléphone), et ramenée à 800 px sur son grand
    côté ;
  - une capture (PNG, WebP) de plus de 200 Ko ou de plus de 1200 px est
    ramenée à 1200 px (son texte doit rester lisible), en PNG si elle passe
    alors sous 200 Ko, sinon en JPEG ;
  - en JPEG, qualité puis taille baissent jusqu'à passer sous 200 Ko ; encore
    trop lourde, l'image est refusée ;
  - un GIF de plus de 200 Ko est refusé (le réduire lui ferait perdre son
    animation).

  À l'affichage, le widget lit les seules lignes citées de la table des images
  (API REST, une requête par texte, jeton en lecture seule), et les garde en
  mémoire. Un contenu qui n'est pas une image, ou une ligne supprimée, devient
  « 🖼 [image introuvable] ».

  **Taille** (#332) : dans l'Aperçu, un clic sur l'image ouvre une petite
  barre ¼ · ½ · ¾ · Pleine · ↺ Origine (part de la largeur du texte). Le choix
  s'écrit à la fin du renvoi, `![image 1](image:Images/Contenu/42?l=50)`, et
  s'enregistre avec « Sauvegarder » ; on peut aussi taper `?l=` suivi d'un
  nombre de 10 à 100 dans « Modifier » (hors de ces bornes, l'image garde sa
  taille d'origine). La largeur est posée par le widget à partir de ce nombre :
  le texte ne peut toujours écrire aucun style. Un clic ailleurs ou Échap
  referme la barre ; il n'y en a pas dans un texte en lecture seule.

  Pourquoi pas une pièce jointe ? Sur le Grist de la DINUM, l'envoi de pièces
  jointes par l'API échoue (erreur 500, constaté le 2026-12-09). Cette
  version-là est gardée sur la branche `wip/images-pieces-jointes-312`.
- Une colonne de texte **calculée par une formule** reste en lecture seule,
  avec la mention 🔒.
- Le Markdown est nettoyé par DOMPurify en liste blanche avant affichage (voir
  les [notes de sécurité](../README.md#notes-de-sécurité)).

Le widget place le **curseur de Grist** sur la ligne affichée et se déclare
source de liaison (`allowSelectBy`). Pour que les tâches suivent la page, le
réglage se fait **sur la vue des tâches** (et non sur la Page) : panneau de
droite → Données → « Sélectionner par » → choisir le widget Page.

## Limites connues (version 0)

- Titre et pastilles en lecture seule.
- La structure du document (libellés, couleurs des choix) est lue au premier
  affichage : un changement dans Grist n'apparaît qu'après rechargement (#234).
- Pas de « zone blanche » où insérer des blocs d'autres tables (piste notée
  dans #235, à étudier après les versions 0 de la page et des interactions).
- Images collées (#312) :
  - elles ne s'affichent que dans les widgets qui chargent `images.js` (la
    Page, la Galerie et les Interactions) ; ailleurs, l'image reste vide. Le
    Kanban suivra (#330) ;
  - une image retirée du texte (ou collée puis abandonnée par « Annuler »)
    reste dans la table des images : ménage à la main, grâce à la colonne
    source ;
  - supprimer une ligne de la table des images casse le texte qui s'en sert ;
  - un texte copié vers un autre document perd ses images, ou montre la ligne
    qui porte le même numéro dans cet autre document ;
  - chaque image alourdit le document (200 Ko au plus).
