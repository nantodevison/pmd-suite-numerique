# Banc d'essai du widget Page

Vérifications automatiques du widget [Page](../../widgets/page/), à jouer
**avant chaque PR qui le modifie**, ou qui modifie `widgets/_commun/` (code
partagé : jouer alors aussi les bancs de la [Galerie](../galerie/) et du
[Kanban](../kanban/)).

Il **ne remplace pas** le test dans le Custom Widget Builder sur une copie du
document : il imite Grist, il ne le remplace pas.

## Lancer le banc

Prérequis : Python 3.10 ou plus, et Chrome ou Edge. Rien à installer.

```powershell
py tests/page/jouer.py                     # tous les scénarios, à 1200 et 480 px
py tests/page/jouer.py texte               # un seul scénario
py tests/page/jouer.py --largeurs 1200 -v  # une largeur, toutes les lignes
```

Pour obtenir la page à coller dans le Custom Widget Builder :

```powershell
py tests/page/assembler.py    # → tests/page/genere/page-builder.html
```

## Ce qui est vérifié

| Scénario | Fonctions |
|---|---|
| `reglages` | Fenêtre ⚙ : ouverte d'office sans critère, message et bouton ; colonnes proposées (n° de ligne en tête, puis A → Z, sans liste ni colonne interne) ; valeurs proposées (n° de ligne avec le titre, textes sans doublon ni vide, nombres rangés, référence sous son nom, case à cocher oui / non) ; résultat en direct et état de l'onglet ; « Appliquer » refusé sans valeur ou avec deux lignes ; critères enregistrés en valeurs brutes ; rappel « Enregistrer » ; options relues une seule fois ; Annuler ; ligne masquée par la vue Grist ; valeur introuvable signalée |
| `affichage` | Titre, pastilles (couleur du choix, pastel, libellé au survol ; liste de références : une pastille par personne, aucune si vide), Markdown mis en forme et cases à cocher, curseur de Grist placé une fois ; critère sur une référence renommée ; aucune ligne, deux lignes, colonne disparue, options mal formées ; sans Titre, sans pastilles, sans texte ; texte calculé en lecture seule, colonne vide modifiable ; texte piégé (script, `onerror`, lien `javascript:`) neutralisé ; souligné `<u>` affiché, sans ses attributs (`onclick`, `style`) ; table illisible |
| `texte` | Saisie et barre de sauvegarde ; envoi de Grist qui n'efface pas la saisie ; sauvegarde de la seule colonne du texte ; Annuler (non / oui) ; Ctrl + S ; onglets « Aperçu / Modifier / ⓘ Markdown » et aide-mémoire, vérifiés par ce qui est **visible** (à 1200 px : colonne collée au bord droit du widget, la saisie prenant toute la largeur restante, onglet « ⓘ Markdown » masqué ; à 480 px : onglet seul, sans la saisie ni l'aperçu) ; zone de saisie d'au moins 60 % de la hauteur qui grandit avec le texte ; titres h1 > h2 > h3 > texte nettement décroissants ; colonne de lecture étroite revenue à l'aperçu ; syntaxe de l'aide-mémoire rendue (listes numérotées et à puces, citation, lien, bloc de code) ; encadrés en couleur (#368 : une couleur par émoji, citation ordinaire intacte, classe et style venus du texte retirés) ; case cochée dans l'aperçu puis sauvegardée ; changement de ligne avec un texte non sauvegardé (confirmation) |
| `images-affichage` | Images collées (#312), 1/3 : renvoi `image:Table/Colonne/N` gardé sans adresse par le nettoyage, légende gardée ; lecture REST filtrée (une requête pour plusieurs images, lignes citées seulement, jeton en lecture seule), mémoire (pas de relecture) ; « 🖼 [image introuvable] » pour un contenu qui n'est pas une image, une ligne absente, une autre table, une table inconnue ; jeton refusé (401) renouvelé une fois ; lecture ratée retentée ; nettoyage (seule la forme exacte passe, même en HTML brut, sans `onerror`) ; texte brut des cartes ; image dans la page, saisie sans base64 ; onglet ⚙ « Images » (table « Images » présélectionnée sans réglage, colonnes « Contenu » et « Source » proposées d'office, jamais la même ; « Aucune » : ℹ️, enregistré `false` et retenu ; ✓, réglage enregistré) ; table des images disparue (collage refusé, signalée dans ⚙) ; pas de table « Images » (collage refusé et ⚙ disent comment la créer) |
| `images-collage` | Images collées, 2/3 : ligne « Image, capture d'écran » de l'aide-mémoire ; astuce visible en mode Modifier, effacée par une alerte ; collage refusé si « Aucune » ; sans réglage, table « Images » utilisée d'office ; collage d'une capture (marque ⏳ au curseur, ligne ajoutée dans Images avec contenu et source, renvoi court à la place de la marque, pas de base64 dans le texte) ; deuxième image « image 2 » ; sauvegarde et aperçu sans relecture ; presse-papiers avec du texte (collage normal) ; enregistrement refusé, format refusé, image abîmée (message, marque retirée) ; glisser-déposer ; ⚙ appliquée sans changer de ligne (saisie gardée) ; champ sans images (Kanban…) : collage bloqué avec un message |
| `images-taille` | Taille des images collées (#332) : renvoi `image:Table/Colonne/N?l=50` (largeur posée par le code, 10 à 100, sinon taille d'origine ; formes approchantes masquées ; aucun `style` venu du texte) ; réécriture du renvoi dans le texte (ajout, remplacement, retrait, renvoi cité deux fois, bloc de code ignoré, titre, renvois voisins intacts, refus si le compte ne concorde pas) ; barre des tailles au clic dans l'aperçu (posée sur le coin de l'image, taille en cours enfoncée, image encadrée, image à 50 % de la largeur, fermée par un clic ailleurs, Échap ou l'onglet Modifier) ; sauvegarde et aperçu redessiné ; ↺ Origine ; texte et rendu qui ne concordent pas (message, rien de modifié) ; rendu en lecture seule sans barre ; ligne de l'aide-mémoire |
| `images-reduction` | Images collées, 3/3 : seuils réels (photo 800 px, capture 1200 px, 200 Ko) ; avec des seuils abaissés (le navigateur sans affichage n'encode pas les grands canevas) : capture réduite restée en PNG, petite capture telle quelle, JPEG toujours redessiné, grande photo réduite plus fort qu'une capture, grand WebP en PNG, trop lourde même réduite ; GIF petit tel quel, lourd refusé ; format non accepté ; fichier abîmé |

Les scénarios d'images démarrent un minuteur « battement de cœur » (toutes les
4 ms) : le navigateur du banc tourne en temps virtuel, et sans lui son horloge
sautait d'une dizaine de secondes à chaque décodage d'image, ce qui épuisait le
budget du scénario.

## Comment ça marche

Le moteur est commun à tous les bancs d'essai : voir
[`../_commun/banc.py`](../_commun/banc.py) et
[`../_commun/outils-scenario.js`](../_commun/outils-scenario.js), décrits dans le
[README du banc du Kanban](../kanban/README.md#comment-ça-marche).

Propre à la Page :

| Fichier | Rôle |
|---|---|
| `faux-grist.js` | Imite l'API Grist ; la table des images (colonnes Texte `Contenu`, `Source`, `Remarque` ; lignes dans `FAUX_GRIST.images`), sa lecture REST filtrée (notée dans `FAUX_GRIST.lecturesImages`) et le jeton inventé (adresse `grist.invalid` qui n'existe pas ; demandes notées dans `FAUX_GRIST.jetons`) viennent de la partie commune [`../_commun/faux-images.js`](../_commun/faux-images.js) (`avecImages: true`) ; `FAUX_GRIST.lignesRest` y rend aussi lisible la table des projets. Et une table de projets inventée (4 lignes, dont deux au même titre ; choix coloré ou non, référence vers des contacts avec sa colonne cachée de nom affiché, liste de références vers les mêmes contacts (jamais proposée comme critère), nombre, case à cocher, texte calculé, colonne vide, choix multiple, texte piégé). Comme le vrai Grist, `onRecords` n'envoie que l'id et les colonnes associées, et `fetchTable` toutes les colonnes, références sous leur numéro. `FAUX_GRIST.masquees` imite un filtre de la vue Grist, `FAUX_GRIST.modifier` un changement fait dans Grist, `FAUX_GRIST.associer` une autre association, `FAUX_GRIST.tableIllisible` un refus de lecture ; `FAUX_GRIST.curseurs` garde les positions demandées. |
| `scenarios/*.js` | Un scénario par fonction. Le widget ne lit ses options qu'une fois : avant chaque nouveau départ, les scénarios remettent `ETAT.criteres` à `null`. |
| `assembler.py`, `jouer.py` | Relais vers `../_commun/banc.py`. |

## Sécurité (dépôt public)

- **Données inventées uniquement** : aucun nom réel de personne, de projet ou
  de structure, aucun identifiant de document.
- Aucun secret, aucun chemin propre à un poste.
- Le banc n'écrit jamais dans Grist et ne modifie pas le code des widgets.
