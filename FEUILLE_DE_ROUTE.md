# Feuille de route — pmd-suite-numerique

<!--
Ce fichier liste ce qui reste à faire. Il est lu par la compétence
"etat-des-lieux" en début de séance et mis à jour en fin de séance.
Gardez-le court : quelques lignes par section suffisent.
-->

<!-- début kanban : section régénérée par taches.py, ne pas modifier à la main -->
## Kanban (Grist)
_Projet « Gestion de projet » — toutes les tâches ouvertes — lu le 2026-12-30 01:16_

_Aucune tâche._
<!-- fin kanban -->

## ⚠️ Prochaine séance
(rien de prévu)

## En cours
(rien en cours)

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
- 2026-12-28 — Liste avec une colonne Date : sans tri choisi, la plus récente en haut ; nouvelle ligne à la date du moment ; libellé du bouton de création dans ⚙ — de quoi remplacer Interactions sans changer les Listes existantes (#349)
- 2026-12-28 — widget Interactions retiré du dépôt, code gardé au tag archive-widget-interactions ; bascule faite dans tous les projets sans attendre le 4 janvier 2027 — même règle que pour les widgets du GT CBS : un widget inutilisé ne reste pas en ligne (#349)
- 2026-12-28 — page d'aide mise à jour par un petit outil (page_aide.py), limité à sa seule cellule Grist, simulation par défaut ; pas d'agent dédié — la séance qui change un widget sait déjà ce qui change pour les utilisateurs (#370)
- 2026-12-28 — taches.py ajoute le nouveau texte d'une description en haut, dans Grist comme dans Notion ; les commentaires restent à la suite, et les cartes déjà remplies ne sont pas réordonnées — lire le plus récent d'abord, l'historique en descendant
- 2026-12-29 — bouton 👤 et panneau « Qui suis-je ? » communs au Kanban et à la Galerie (_commun/moi.js) : « Vous êtes : … », nom coché et en tête ; chaque widget garde sa source de personnes — rien ne montrait qui est « moi » dans la Galerie (#371)
- 2026-12-29 — pas de « Qui suis-je ? » ni de filtre « 👤 Moi » dans la Liste, sauf demande d'un collègue — une vue 🔒 filtrée sur son nom suffit, et le panneau commun rend l'ajout simple plus tard (#371)
- 2026-12-29 — taches.py : un projet sans dossier sur le poste se décrit dans ~/.claude/outils/projets/<nom>.md, à passer avec --claude ; pas d'option --projet — ce ne serait qu'un raccourci
- 2026-12-29 — Galerie : les colonnes techniques d'un objet lié se masquent dans ⚙ (« Objets liés »), table par table ; une colonne ajoutée ensuite s'affiche d'office — les deviner d'après leur nom serait fragile (#300)
- 2026-12-29 — la Galerie écrit dans la table de l'objet lié, même non associée au widget — modifier une tâche sans quitter son EPIC ; les droits d'accès de Grist restent la barrière (#300)
- 2026-12-30 — enchaînement des tâches : second affichage du Kanban (switch « 📌 Kanban | ⛓ Enchaînement »), un cadre par EPIC, et non un widget à part — mêmes vues, filtres, réglages ⚙ et fiche (#311)
- 2026-12-30 — le Kanban s'ouvre toujours en colonnes, le choix du switch n'est retenu nulle part — à revoir si l'usage le demande (#311)
- 2026-12-30 — schéma : une carte liée d'un autre EPIC ou d'un autre projet est montrée en pointillés, sans suivre ses liens plus loin — sinon un cadre finirait par contenir tout le projet (#311)
