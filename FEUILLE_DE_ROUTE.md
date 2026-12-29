# Feuille de route — pmd-suite-numerique

<!--
Ce fichier liste ce qui reste à faire. Il est lu par la compétence
"etat-des-lieux" en début de séance et mis à jour en fin de séance.
Gardez-le court : quelques lignes par section suffisent.
-->

<!-- début kanban : section régénérée par taches.py, ne pas modifier à la main -->
## Kanban (Grist)
_Projet « Gestion de projet » — toutes les tâches ouvertes — lu le 2026-12-29 19:08_

### 🖐️ À faire
- [ ] #311 AJouter un vue de "causalité" traduisant les bloque et bloqué par (Basse, EPIC « Améliorer l'interface du kanban »)

<!-- fin kanban -->

## ⚠️ Prochaine séance
(rien de prévu)

## En cours
- [ ] Refaire le modèle ⚙ de la Galerie dans le document réel

## Prochaines étapes
(Les étapes du projet sont désormais suivies dans Grist : voir « Kanban (Grist) » ci-dessus.)

## Plus tard / idées
(suggestions de Claude, à valider)
- Écoute client : modèle Docs, puis synchronisation vers Grist (en base64 pour les images : dépôt public)
- Nettoyer le schéma de l'espace gestion de projets (voir `espaces/gestion-projets/README.md`)
- Vérifier que la sync fonctionne encore (cookies Docs probablement expirés depuis avril)
- Éviter les doublons dans Chapitres quand on relance la sync
- Sécurité : vider les sorties des notebooks avant chaque commit (contrôle automatique type nbstripout ?) — à formaliser à l'étape 6 de #201
- Sécurité : CSP dans index.html, reportée (#201) — protège contre un texte piégé, pas contre un code modifié sur GitHub

## Décisions récentes
<!-- Une ligne par décision : date — décision — raison en quelques mots.
Au moins les 10 plus récentes, par journées entières ; les plus anciennes
sont déplacées par la clôture de séance à la fin de DECISIONS.md. -->
- 2026-12-26 — la « Nouvelle carte » du Kanban est la fiche elle-même, vide et au centre, et non une fenêtre à part ; « Créer et en ajouter une autre » garde statut, EPIC et personnes — un seul dessin à maintenir, et des cartes souvent créées par 2 ou 3 (#356, #357)
- 2026-12-26 — moteur de fiche commun au Kanban, à la Galerie et à la Liste (_commun/moteur-fiche.js), chaque widget gardant son dessin ; ce qui diffère passe par des options — mêmes comportements partout, sans « si Kanban… si Galerie… » dans le code commun
- 2026-12-26 — association des colonnes du Kanban laissée dans ⚙, pas de passage au panneau de Grist — aucun cas concret de pastille ou de contexte manquant
- 2026-12-26 — « Toutes les cartes » n'est plus une vue : sans vue active, écran « Choisissez une vue » ; s'il n'en existe aucune, toutes les cartes du projet — elle n'était ni réglable ni filtrée, donc déroutante (#350)
- 2026-12-26 — la recherche porte sur toutes les cartes, celles hors de la vue en pointillés avec la raison — une vue sert à afficher un ensemble de cartes, pas à limiter la recherche (#350)
- 2026-12-26 — nature 🔒/👥 d'une vue modifiable dans « Gérer la vue », avertissement et copie proposée pour 👥 → 🔒 ; pas de vue privée qui suit d'un poste à l'autre — partager la vue suffit à la retrouver ailleurs (#348)
- 2026-12-26 — vue rendue 👥 : la copie 🔒 du navigateur est masquée, jamais purgée — protège d'un « Enregistrer » oublié, et deux pages du même projet partagent cette mémoire (#348)
- 2026-12-26 — sections repliables : un titre commençant par « > » (`## > Titre`, ou `▸`) replie la suite jusqu'au prochain titre de même niveau ou supérieur ; construites par fiche.js après le nettoyage, liste blanche inchangée — facile à taper, même esprit que les encadrés (#370)
- 2026-12-26 — une seule page d'aide dans Grist, rangée par usages (« Je veux… »), nouveautés repliées en haut, droits d'accès côté utilisateurs compris ; le guide de l'administrateur reste une page à part ; le texte ne vit que dans Grist — une seule adresse à retenir, pas deux versions à tenir (#370)
- 2026-12-26 — fusion d'Interactions dans Liste : le clic ouvre la note, ✏️ la fiche ; date et images collées ajoutées à Liste, facultatives ; bascule page par page après le 4 janvier 2027 — un seul comportement partout, et Liste couvre déjà l'essentiel (#349)
- 2026-12-26 — Liste : le projet se choisit par les vues (vue 👥 filtrée, écran « Choisissez une vue »), pas de réglage « Projet » dans ⚙ comme dans Interactions — un seul système de filtre (#349)
- 2026-12-28 — Liste avec une colonne Date : sans tri choisi, la plus récente en haut ; nouvelle ligne à la date du moment ; libellé du bouton de création dans ⚙ — de quoi remplacer Interactions sans changer les Listes existantes (#349)
- 2026-12-28 — widget Interactions retiré du dépôt, code gardé au tag archive-widget-interactions ; bascule faite dans tous les projets sans attendre le 4 janvier 2027 — même règle que pour les widgets du GT CBS : un widget inutilisé ne reste pas en ligne (#349)
- 2026-12-28 — page d'aide mise à jour par un petit outil (page_aide.py), limité à sa seule cellule Grist, simulation par défaut ; pas d'agent dédié — la séance qui change un widget sait déjà ce qui change pour les utilisateurs (#370)
- 2026-12-28 — taches.py ajoute le nouveau texte d'une description en haut, dans Grist comme dans Notion ; les commentaires restent à la suite, et les cartes déjà remplies ne sont pas réordonnées — lire le plus récent d'abord, l'historique en descendant
- 2026-12-29 — bouton 👤 et panneau « Qui suis-je ? » communs au Kanban et à la Galerie (_commun/moi.js) : « Vous êtes : … », nom coché et en tête ; chaque widget garde sa source de personnes — rien ne montrait qui est « moi » dans la Galerie (#371)
- 2026-12-29 — pas de « Qui suis-je ? » ni de filtre « 👤 Moi » dans la Liste, sauf demande d'un collègue — une vue 🔒 filtrée sur son nom suffit, et le panneau commun rend l'ajout simple plus tard (#371)
- 2026-12-29 — taches.py : un projet sans dossier sur le poste se décrit dans ~/.claude/outils/projets/<nom>.md, à passer avec --claude ; pas d'option --projet — ce ne serait qu'un raccourci
- 2026-12-29 — Galerie : les colonnes techniques d'un objet lié se masquent dans ⚙ (« Objets liés »), table par table ; une colonne ajoutée ensuite s'affiche d'office — les deviner d'après leur nom serait fragile (#300)
- 2026-12-29 — la Galerie écrit dans la table de l'objet lié, même non associée au widget — modifier une tâche sans quitter son EPIC ; les droits d'accès de Grist restent la barrière (#300)
