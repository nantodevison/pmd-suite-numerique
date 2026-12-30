# Banc d'essai du Kanban

Vérifications automatiques du widget [Kanban](../../widgets/kanban/), à jouer
**avant chaque PR qui le modifie**. Le Kanban étant en service par URL, une
fusion sur `master` vaut mise en production : le banc repère ce qu'un
changement casse, l'ancien comme le nouveau, avant le test manuel.

Il **ne remplace pas** le test dans le Custom Widget Builder sur une copie du
document : il imite Grist, il ne le remplace pas.

## Lancer le banc

Prérequis : Python 3.10 ou plus, et Chrome ou Edge. Rien à installer.

```powershell
py tests/kanban/jouer.py                      # tous les scénarios, à 1200 et 480 px
py tests/kanban/jouer.py attributs-menus      # un seul scénario
py tests/kanban/jouer.py --largeurs 1200 -v   # une largeur, toutes les lignes
```

Le bilan s'affiche par scénario et par largeur (`BILAN 42 OK, 0 KO`), suivi des
lignes en échec. Le code de sortie vaut 0 si tout est OK.

## Ce qui est vérifié (608 vérifications par largeur)

| Scénario | Fonctions |
|---|---|
| `portee-vue` | Nature d'une vue existante (#348) : 🔒 → 👥 (projet, écriture, copie en réserve, « Enregistrer » oublié ou fait, suppression), 👥 → 🔒 (avertissement : Annuler, Copier, Transformer ; « Enregistrer » oublié ; seconde page du même projet ; navigateur sans mémoire), « Mes tâches » partagée |
| `choix-vue` | Écran « Choisissez une vue » (#350) : sans vue retenue, après une suppression, vues du projet et leurs filtres en texte seul, choix retenu, création, Annuler, recherche depuis l'écran ; sans aucune vue, cartes et statuts du projet |
| `vues` | Vues enregistrées (#196, #214) : créer une vue partagée ou perso, changer de vue, Annuler, colonnes de la vue, supprimer ; onglet actif et vues perso retenus par le navigateur (#202) |
| `liens` | Bloque / Bloquée par (#183, #222) : badges ⛔ / ➡️, bande de la fiche, confirmation avant de terminer une carte bloquée, carte liée créée depuis la fiche, suppression d'une carte liée |
| `enchainement` | Affichage « ⛓ Enchaînement » (#311) : switch, un cadre par EPIC, cartes liées hors de la vue, d'un autre EPIC ou projet en pointillés avec la raison, couleurs et classes de ⚙, vue filtrée, fiche, mise à jour, recherche, colonnes de liens non associées. Le dessin seul (positions, flèches) est vérifié par `py tests/enchainement/jouer.py` |
| `tri-recherche` | Tri sur toute colonne et enregistré dans la vue (#211) ; recherche 🔍 (#209) : accents, tous les mots, #numéro, références, colonnes masquées |
| `fiche` | Numéro #id (#203), couleur de statut choisie dans ⚙ (#212), cases à cocher de l'aperçu (#208), sauvegarde et fermeture de la fiche, saisie gardée si l'on reclique sur la même carte ou son ✏️ (#335), message qui ne cache pas « ✓ Sauvegarder » (fiche sur le côté ou au centre), Échap |
| `images-collees` | Images collées dans la description (#330) : astuce, ligne ajoutée à la table « Images » (source « Taches #1 »), renvoi court, sauvegarde sans base64, aperçu ; onglet ⑤ Images de ⚙ : table d'office, « Aucune » enregistré, collage refusé avec un message, autres réglages intacts, « Aucune » gardé à la réouverture |
| `fiche-epic` | EPIC modifiable depuis la fiche : changer, retirer (« — aucun — »), choisir s'il manque, EPIC d'un autre projet affiché et toujours proposé ; avis « la carte sera masquée par la vue » (EPIC, statut), menu rangé « Hors de la vue », rappel dans le message de confirmation, pas d'alerte pour une carte déjà hors de la vue ni pour une colonne calculée |
| `attributs-filtre` | Panneau des filtres compacté et bouton « Afficher ▾ » (#226, étape 1) |
| `attributs-menus` | Attributs dans les menus de la fiche et de « Nouvelle carte », colonnes masquées reçues (#226, étape 2) |
| `recherche-menus` | Recherche dans les menus de références (#227) : seuil commun `Fiche.SEUIL_RECHERCHE`, pas de champ sous le seuil (EPIC), champ sous « Afficher ▾ » et actif à l'ouverture (Assigné à, 14 personnes inventées), majuscules et accents ignorés, « Aucun résultat », recherche dans l'attribut affiché, Entrée qui coche et vide le champ, Échap, « Nouvelle carte » ; dans le module : « — aucune — » toujours proposé, séparateur « Hors de la vue » masqué s'il ne sépare plus rien, valeur actuelle mise en évidence, Entrée en choix simple, rien de changé sans l'option `recherche` |
| `nouvelle-carte-fiche` | Nouvelle carte dans la fiche (#356, #357) : ouverture au centre sans changer la disposition choisie, curseur dans le titre, confirmation avant d'abandonner une saisie, image collée (création refusée tant qu'elle n'est pas enregistrée), double clic, fiche ouverte sur la carte créée, « Créer et en ajouter une autre », Ctrl + Entrée, erreur de Grist, carte retenue par un filtre de Grist, place réservée au tableau quand la fiche est sur le côté |
| `nouvelle-carte-vue` | « Nouvelle carte » d'après la vue (#186) : règles de `_commun/filtres.js` vérifiées sur le module (préremplissage, dans la vue, filtres non respectés, rangement, `Colonnes.valeurAEcrire`) ; dans le Kanban : sans filtre rien ne change, EPIC prérempli, colonne hors formulaire préremplie et annoncée, menu EPIC rangé avec « Hors de la vue », alerte qui suit les choix, valeurs écrites, filtre à plusieurs valeurs, listes Priorité en deux groupes, « n'est pas » |
| `filtres` | Règle des filtres de `_commun/filtres.js` (#191), vérifiée directement sur le module : est / n'est pas, `(vide)`, cellule en erreur sous « ⚠️ invalide » (encodée, objet, élément d'une liste) qui ne préremplit rien (#303), listes, valeurs proposées et leur ordre, copie et signature des vues, attributs (listes de références, désaccords, couleurs), mémoire des attributs ; dans le Kanban, « 👤 Moi » (#202) ; panneau commun dans « Gérer la vue » : choix dans l'ordre de Grist et à leur couleur (#236), cocher, est / n'est pas, étiquette, supprimer |
| `moi` | « Qui suis-je ? » (#202), bouton et panneau de `_commun/moi.js` communs avec la Galerie (#371) : invitation, bouton rouge si un filtre « 👤 Moi » attend un nom, « Vous êtes : … », son nom coché et en tête, recherche, équipe projet de ⚙, oubli, fermetures (Échap, second clic, clic ailleurs), « Mes tâches » sans nom, mémoire du navigateur refusée |
| `filtres-ou` | Filtre sur plusieurs colonnes réunies par « ou » (#281) : règles du module (est, n'est pas, `(vide)`, valeurs réunies comptées une fois par ligne, copie, signature inchangée pour les anciens filtres, pas de préremplissage, avis jugé seulement si la carte donne toutes les colonnes) ; dans le Kanban, « ＋ ou » visible, grisé sans colonne de même nature, liste « ou » limitée à la même nature, cartes filtrées, étiquette, ✕ qui garde les valeurs, première colonne changée qui repart de zéro, choix réunis dans l'ordre de Grist, « 👤 Moi », avis de « Nouvelle carte » |
| `vues-interface` | Interface commune de `_commun/vues.js` (#231, étape 2), vérifiée sans le Kanban sur un mini-widget inventé : barre, « ＋ Vue » partagée, ⋯, « 🔽 n filtres », fenêtre (photographie, Annuler, 💾, écran « Choisissez une vue », nouvelle vue sans vue active), suppression en deux clics, Kanban non touché ; puis, dans le Kanban, barre construite par le module et onglets Tri et Colonnes ajoutés |
| `vues-registre` | Registre des vues de `_commun/vues.js` (#231), vérifié directement sur le module : ouverture (partagées puis perso, vue active retenue ou ancien réglage), rangement par projet (vues d'un autre projet masquées mais toujours réécrites), création partagée ou perso, renommage, suppression, autre projet, mémoire indisponible, écriture refusée ; dans le Kanban, vues enregistrées par la version précédente relues telles quelles (mêmes clés du navigateur) |
| `selectionner-par` | Projet de ⚙ et « Sélectionner par » (#248) : avis au-dessus du tableau quand aucune carte reçue n'est du projet de ⚙ (texte seul, singulier), jamais si Grist envoie aussi d'autres projets ni sans projet choisi ; ligne du mode d'emploi |
| `chargement` | Ouverture et relectures (#369), avec des lectures ralenties : « Chargement… », puis les cartes du projet, jamais celles d'un autre projet, même un instant ; cartes gardées pendant une relecture ou si elle échoue ; projets illisibles dès l'ouverture : message et « Réessayer » ; sans projet choisi, toutes les cartes |
| `recherche-hors-vue` | Recherche au-delà de la vue (#350) : cartes hors de la vue en pointillés avec la raison, colonne ajoutée le temps de la recherche, bilan, compteur de « Gérer la vue » inchangé, colonnes non déplaçables, jamais une carte d'un autre projet |
| `structure` | Structure du document lue par `_commun/colonnes.js` (#188) : une lecture par rafraîchissement, table des EPICs lue une fois, EPIC créé entre-temps connu à l'ouverture d'une fiche, libellés, colonnes rapportées, ordre et couleurs des choix, listes de ⚙, recherche sans lecture dans Grist, structure illisible sans plantage ; relecture commune (#234) : pas avant 10 s, au retour dans le widget et à un envoi de Grist après 10 s, nouvelle couleur et nouveau choix connus, références recalculées, tableau redessiné seulement si la structure a changé, deux retours simultanés en une lecture, ancienne structure et dernières références gardées si la relecture échoue |

Pour obtenir la page à coller dans le Custom Widget Builder :

```powershell
py tests/kanban/assembler.py    # → tests/kanban/genere/kanban-builder.html
```

## Comment ça marche

Le moteur est commun à tous les bancs d'essai, dans [`../_commun/`](../_commun/) :

| Fichier | Rôle |
|---|---|
| `../_commun/banc.py` | Recopie dans `index.html` les styles et scripts locaux (`_commun`, `kanban.js`) : une seule page, comme pour le builder ; construit une page par scénario, l'ouvre dans le navigateur sans affichage (profil neuf à chaque fois) et lit le bilan. |
| `../_commun/faux-images.js` | Partie commune des faux Grist, ajoutée par `banc.py` après chaque `faux-grist.js` : table « Images » des images collées (#312, #330), son ajout (`FAUX_GRIST.images`), sa lecture REST filtrée interceptée (`FAUX_GRIST.lecturesImages` ; `lectureRefusee` et `ancrageRefuse` imitent un refus) et un jeton inventé. Sans effet si le faux Grist ne déclare pas `avecImages: true` (tous les bancs le déclarent depuis #330). |
| `../_commun/outils-scenario.js` | Outils communs des scénarios : `Banc.ok`, `Banc.demarrer`, `Banc.cartes`, et pour les images `Banc.imageInventee`, `Banc.coller`, `Banc.attendreQue`… ; remplace `window.confirm` (aucune fenêtre, réponse choisie par le scénario). Une erreur JavaScript du widget compte comme un KO. |
| `assembler.py`, `jouer.py` | Relais vers `banc.py`, pour le Kanban. |
| `faux-grist.js` | Imite l'API Grist (`onRecords`, `fetchTable`…) avec des tables inventées ; note ce que le widget écrit (`FAUX_GRIST.actions`, `FAUX_GRIST.options`) et les tables qu'il lit (`FAUX_GRIST.lectures`) ; `FAUX_GRIST.donnees` permet d'ajouter une ligne en cours de scénario, `FAUX_GRIST.structureIllisible` et `FAUX_GRIST.tablesIllisibles` de simuler un refus de lecture, `FAUX_GRIST.delaiLecture` une lecture lente. |
| `scenarios/*.js` | Un scénario par fonction : il manipule le widget comme un utilisateur et écrit un bilan OK / KO. |

Les pages générées vont dans `genere/`, ignoré par Git.

## Ajouter un scénario

Créer `scenarios/<fonction>.js` sur le modèle de `fiche.js` :

```js
Banc.lancer(async () => {
  await Banc.demarrer();                    // options possibles : { couleursStatut: … }
  Banc.ok('quatre cartes affichées', Banc.cartes().length === 4);
  Banc.repondre(false);                     // le prochain confirm() répondra « Annuler »
});
```

Les fonctions du widget (`ouvrirFenetreVue`, `openEditPanel`, `FICHE.sauver`…)
sont appelables directement. Si une donnée manque, l'ajouter au faux Grist
(données inventées), puis rejouer **tous** les scénarios.

Pour s'assurer qu'une vérification sert à quelque chose, la faire échouer
une fois : casser la fonction dans une copie du widget, hors du dépôt, et
constater le KO.

## Limites connues

- Le navigateur sans affichage ne joue pas `requestAnimationFrame` : le
  placement des menus de `fiche.js` ne s'y vérifie pas (un scénario peut le
  simuler).
- Le faux Grist n'imite que ce dont les scénarios ont besoin. Un défaut qui
  dépend du vrai Grist (droits, colonnes du document réel) ne se verra qu'au
  test dans le builder.

## Sécurité (dépôt public)

- **Données inventées uniquement** : aucun nom réel de personne, d'EPIC ou de
  projet, aucun identifiant de document.
- Aucun secret, aucun chemin propre à un poste.
- Le banc n'écrit jamais dans Grist et ne modifie pas le code des widgets.
