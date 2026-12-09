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
| `texte` | Saisie et barre de sauvegarde ; envoi de Grist qui n'efface pas la saisie ; sauvegarde de la seule colonne du texte ; Annuler (non / oui) ; Ctrl + S ; onglets « Aperçu / Modifier / ⓘ Markdown » et aide-mémoire, vérifiés par ce qui est **visible** (à 1200 px : colonne collée au bord droit du widget, la saisie prenant toute la largeur restante, onglet « ⓘ Markdown » masqué ; à 480 px : onglet seul, sans la saisie ni l'aperçu) ; zone de saisie d'au moins 60 % de la hauteur qui grandit avec le texte ; titres h1 > h2 > h3 > texte nettement décroissants ; colonne de lecture étroite revenue à l'aperçu ; syntaxe de l'aide-mémoire rendue (listes numérotées et à puces, citation, lien, bloc de code) ; case cochée dans l'aperçu puis sauvegardée ; changement de ligne avec un texte non sauvegardé (confirmation) |
| `images-affichage` | Images collées (#312), 1/3 : `piece:N` affichée avec l'adresse de téléchargement et un jeton en lecture seule, légende gardée ; image qui ne se charge pas retentée avec un jeton neuf, puis « 🖼 [image introuvable] » ; nettoyage (seule la forme exacte `piece:N` passe, même en HTML brut, sans `onerror`) ; texte brut des cartes ; onglet ⚙ « Images » (ℹ️ sans réglage, tables proposées = celles qui ont une colonne Pièces jointes, colonnes proposées d'office, ✓, réglage enregistré dans les options) ; table des images disparue (collage refusé, signalée dans ⚙) |
| `images-collage` | Images collées, 2/3 : ligne « Image » de l'aide-mémoire ; collage refusé sans réglage ; collage d'une capture (marque ⏳ à l'endroit du curseur, envoi tel quel avec un jeton d'écriture, ligne ajoutée dans Images avec la source, `![image](piece:N)` à la place de la marque, jeton absent du texte, sauvegarde) ; presse-papiers avec du texte (collage normal) ; envoi refusé (403, 413), ancrage refusé, format refusé (message, marque retirée) ; glisser-déposer ; ⚙ appliquée sans changer de ligne (saisie gardée, sans question) |
| `images-reduction` | Images collées, 3/3 : seuils réels (1600 px, 1 Mo) ; avec des seuils abaissés (le navigateur sans affichage n'encode pas les grands canevas) : capture réduite restée en PNG, petite capture telle quelle, JPEG toujours redessiné, grande photo réduite en JPEG, trop lourde même réduite ; GIF petit tel quel, lourd refusé ; format non accepté ; fichier abîmé |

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
| `faux-grist.js` | Imite l'API Grist avec une table d'images (pièces jointes, source, remarque) ; `getAccessToken` donne un jeton inventé et une adresse qui n'existe pas (`grist.invalid`) ; l'envoi d'une pièce jointe (`fetch` en POST) est intercepté et noté dans `FAUX_GRIST.envois`, les lignes d'images dans `FAUX_GRIST.images`, les jetons dans `FAUX_GRIST.jetons` ; `envoiRefuse` (code HTTP) et `ancrageRefuse` imitent un refus. Et une table de projets inventée (4 lignes, dont deux au même titre ; choix coloré ou non, référence vers des contacts avec sa colonne cachée de nom affiché, liste de références vers les mêmes contacts (jamais proposée comme critère), nombre, case à cocher, texte calculé, colonne vide, choix multiple, texte piégé). Comme le vrai Grist, `onRecords` n'envoie que l'id et les colonnes associées, et `fetchTable` toutes les colonnes, références sous leur numéro. `FAUX_GRIST.masquees` imite un filtre de la vue Grist, `FAUX_GRIST.modifier` un changement fait dans Grist, `FAUX_GRIST.associer` une autre association, `FAUX_GRIST.tableIllisible` un refus de lecture ; `FAUX_GRIST.curseurs` garde les positions demandées. |
| `scenarios/*.js` | Un scénario par fonction. Le widget ne lit ses options qu'une fois : avant chaque nouveau départ, les scénarios remettent `ETAT.criteres` à `null`. |
| `assembler.py`, `jouer.py` | Relais vers `../_commun/banc.py`. |

## Sécurité (dépôt public)

- **Données inventées uniquement** : aucun nom réel de personne, de projet ou
  de structure, aucun identifiant de document.
- Aucun secret, aucun chemin propre à un poste.
- Le banc n'écrit jamais dans Grist et ne modifie pas le code des widgets.
