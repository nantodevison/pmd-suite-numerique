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

## Ce qui est vérifié (184 vérifications par largeur)

| Scénario | Fonctions |
|---|---|
| `affichage` | Étapes 1 et 3 : une ligne par élément, rangées par titre (règle commune `tri.js` : accents et majuscules ignorés, « n° 2 » avant « n° 10 », titre vide à la fin en « Sans titre ») ; barre « 📋 Liste · table » et compte ; description courte sans Markdown, visible, sur une ligne, sur la ligne du titre, texte complet au survol ; pastilles (choix multiple à la couleur de Grist, liste de références, une par valeur, dans l'ordre de l'association) ; la ligne est un vrai lien `https` ou `http` seulement (ni adresse sans `https://`, ni `javascript:`), nouvel onglet, « ↗ » visible, sinon un bouton ; toute la ligne est cliquable sauf ✏️ (ce qui se trouve réellement sous la souris) ; ✏️ alignés ; titre piégé affiché comme du texte ; clic sur un lien qui place le curseur de Grist sans ouvrir la fiche, sélection venue de Grist surlignée ; recherche (sans accent, plusieurs mots, pastilles et références, `#numéro`, compte « 1 / 7 », aucun résultat, recherche vidée) ; changement fait dans Grist, rangé à nouveau ; colonnes facultatives absentes ; titre non associé ; mode d'emploi « ? » avec le lien vers le README |
| `fiche` | Étape 3 : ouverture par ✏️ ou par un clic sur une ligne sans lien ; colonnes associées seulement, avec leur libellé ; modification du titre, du lien (adresse dangereuse signalée, espaces retirés), des pastilles (choix multiple, liste de références en numéros) et de la description ; rien d'écrit avant « ✓ Sauvegarder », puis les seules colonnes modifiées ; saisie gardée quand Grist renvoie les lignes ou qu'une écriture est refusée ; Ctrl + S, Échap, question d'abandon ; création : titre obligatoire, valeurs de la vue préremplies et annoncées (#186), avertissement « la ligne sera masquée », fiche sur la ligne créée, ligne créée mais masquée par la recherche ; colonnes facultatives absentes |
| `filtres-vues` | Étape 2 : barre des vues (« ＋ Vue », « 🔽 Filtres », « ⇅ Trier ») ; colonne non associée complétée (Statut) et références gardées sous leur nom ; colonnes filtrables ; filtre sur une colonne non associée (choix dans l'ordre de Grist), compte « 3 / 7 » ; vue 🔒 perso retenue sous les clés `liste.…` (vue active comprise), rien d'écrit dans le document ; valeur possible sans ligne (#302, projet à 0) ; onglet Tri, tri par une colonne Choix avec le titre qui départage, résumé « ⇅ Statut ↑ », Annuler ; vue 👥 partagée écrite dans les options, message « Enregistrer » ; recherche au-delà de la vue (#350) ; changement fait dans Grist sur une colonne non associée ; onOptions rappelé sans relecture ; ⚙ : nom écrit sans espaces, barre « 📋 Liste · nom », nouvelles clés de mémoire (vue perso de l'ancien nom oubliée, vue partagée gardée) ; Échap qui ferme un panneau |
| `interactions` | Journal d'interactions (#349) : sans colonne Date, rien ne change ; date affichée dans le fuseau de la colonne (été, hiver), plus récente en haut, « Sans date » à la fin, titres et ✏️ alignés ; un tri choisi l'emporte ; date modifiée, incomplète, effacée ; « maintenant » à la création, avec le projet de la vue ; colonne sans heure ; colonne calculée jamais écrite ; image collée (table `Images`, source, sauvegarde retenue pendant la préparation, aperçu) ; ⚙ : libellé du bouton (affiché comme du texte, long), table des images « Aucune », options relues |

## Comment ça marche

Le moteur est commun à tous les bancs d'essai : voir
[`../_commun/banc.py`](../_commun/banc.py) et
[`../_commun/outils-scenario.js`](../_commun/outils-scenario.js), décrits dans le
[README du banc du Kanban](../kanban/README.md#comment-ça-marche).

Propre à la Liste :

| Fichier | Rôle |
|---|---|
| `faux-grist.js` | Imite l'API Grist avec deux tables inventées : Documents (7 lignes, dans le désordre : accent en tête de titre, numéros, titre vide, titre et lien piégés, adresse sans `https://` ; colonne Statut jamais associée ; colonnes de date associées par le scénario `interactions` seulement) et Projets (dont un sans document). `onRecords` envoie l'id et les colonnes associées, les références sous leur nom ; `fetchTable` donne la structure et les valeurs brutes (références en numéros, nom affiché dans la colonne cachée). Après une écriture, les lignes sont renvoyées au widget ; une ligne créée reçoit un numéro à partir de 100. `FAUX_GRIST.actions` garde ce que le widget écrit dans la table, `FAUX_GRIST.refuser` fait échouer la prochaine écriture. `FAUX_GRIST.options` garde les options écrites par le widget, `FAUX_GRIST.renvoyerOptions` imite un rappel d'`onOptions`. `FAUX_GRIST.curseur` note les lignes où le widget place le curseur, `FAUX_GRIST.modifier` imite un changement fait dans Grist, `FAUX_GRIST.selectionner` une ligne choisie dans une autre vue. |
| `scenarios/*.js` | Un scénario par fonction. |
| `assembler.py`, `jouer.py` | Relais vers `../_commun/banc.py`. |

## Sécurité (dépôt public)

- **Données inventées uniquement** : aucun nom réel de personne, de projet ou
  de structure, aucun identifiant de document (les liens pointent vers
  `exemple.org`).
- Aucun secret, aucun chemin propre à un poste.
- Le banc n'écrit jamais dans Grist et ne modifie pas le code des widgets.
