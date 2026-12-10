# Banc d'essai du widget Liste

Vérifications automatiques du widget [Liste](../../widgets/liste/), à jouer
**avant chaque PR qui le modifie**, ou qui modifie `widgets/_commun/` (code
partagé : jouer alors aussi les bancs des autres widgets).

Il **ne remplace pas** le test dans le Custom Widget Builder sur une copie du
document : il imite Grist, il ne le remplace pas.

## Lancer le banc

Prérequis : Python 3.10 ou plus, et Chrome ou Edge. Rien à installer.

```powershell
py tests/liste/jouer.py                     # tous les scénarios, à 1200 et 480 px
py tests/liste/jouer.py affichage           # un seul scénario
py tests/liste/jouer.py --largeurs 1200 -v  # une largeur, toutes les lignes
```

Pour obtenir la page à coller dans le Custom Widget Builder :

```powershell
py tests/liste/assembler.py    # → tests/liste/genere/liste-builder.html
```

## Ce qui est vérifié (44 vérifications par largeur)

| Scénario | Fonctions |
|---|---|
| `affichage` | Étape 1 : une ligne par élément, rangées par titre (règle commune `tri.js` : accents et majuscules ignorés, « n° 2 » avant « n° 10 », titre vide à la fin en « Sans titre ») ; barre « 📋 Liste · table » et compte ; description courte sans Markdown, visible, sur une ligne, sur la ligne du titre, texte complet au survol ; pastilles (choix multiple à la couleur de Grist, liste de références, une par valeur, dans l'ordre de l'association) ; 🔗 `https` et `http` seulement (ni adresse sans `https://`, ni `javascript:`), nouvel onglet, sans sélectionner la ligne, 🔗 alignés ; titre piégé affiché comme du texte ; clic et Entrée qui placent le curseur de Grist, sélection venue de Grist surlignée ; recherche (sans accent, plusieurs mots, pastilles et références, `#numéro`, compte « 1 / 7 », aucun résultat, recherche vidée) ; changement fait dans Grist, rangé à nouveau ; colonnes facultatives absentes ; titre non associé ; mode d'emploi « ? » avec le lien vers le README |

## Comment ça marche

Le moteur est commun à tous les bancs d'essai : voir
[`../_commun/banc.py`](../_commun/banc.py) et
[`../_commun/outils-scenario.js`](../_commun/outils-scenario.js), décrits dans le
[README du banc du Kanban](../kanban/README.md#comment-ça-marche).

Propre à la Liste :

| Fichier | Rôle |
|---|---|
| `faux-grist.js` | Imite l'API Grist avec deux tables inventées : Documents (7 lignes, dans le désordre : accent en tête de titre, numéros, titre vide, titre et lien piégés, adresse sans `https://`) et Projets. `onRecords` envoie l'id et les colonnes associées, les références sous leur nom ; `fetchTable` ne sert qu'à la structure du document. `FAUX_GRIST.curseur` note les lignes où le widget place le curseur, `FAUX_GRIST.modifier` imite un changement fait dans Grist, `FAUX_GRIST.selectionner` une ligne choisie dans une autre vue. |
| `scenarios/*.js` | Un scénario par fonction. |
| `assembler.py`, `jouer.py` | Relais vers `../_commun/banc.py`. |

## Sécurité (dépôt public)

- **Données inventées uniquement** : aucun nom réel de personne, de projet ou
  de structure, aucun identifiant de document (les liens pointent vers
  `exemple.org`).
- Aucun secret, aucun chemin propre à un poste.
- Le banc n'écrit jamais dans Grist et ne modifie pas le code des widgets.
