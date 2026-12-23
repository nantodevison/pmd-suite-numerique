# Feuille de route — pmd-suite-numerique

<!--
Ce fichier liste ce qui reste à faire. Il est lu par la compétence
"etat-des-lieux" en début de séance et mis à jour en fin de séance.
Gardez-le court : quelques lignes par section suffisent.
-->

<!-- début kanban : section régénérée par taches.py, ne pas modifier à la main -->
## Kanban (Grist)
_Projet « Gestion de projet » — toutes les tâches ouvertes — lu le 2026-12-23 14:48_

### 🖐️ À faire
- [ ] #349 [Liste] : Ramener le widget Interaction dans Liste (Haute, EPIC « Fusionner `Interactions` dans `Listes` »)
- [ ] #350 Rendre la vue "toute les cartes" supprimable (Haute, EPIC « Améliorer l'interface du kanban »)
- [ ] #356 Agrandir la carte lors de sa création (Haute, EPIC « Améliorer l'interface du kanban »)
- [ ] #357 AJouter les fonctionalité de markdown et image dans la description des cartes Kanban (Haute, EPIC « Améliorer l'interface du kanban »)
- [ ] #368 Rédiger le guide utilisateurs de la gestion des droits (Haute, EPIC « Améliorer l'Ux générale »)
- [ ] #348 Modifier la nature privéee/publique d'une vue (Moyenne, EPIC « Améliorer l'Ux générale »)
- [ ] #300 Galerie : modifier un objet lié depuis sa fiche de consultation (Basse, EPIC « Améliorer l'Ux/Ui de la galerie »)
- [ ] #311 AJouter un vue de "causalité" traduisant les bloque et bloqué par (Basse, EPIC « Améliorer l'interface du kanban »)

### ♻️ En cours
- [ ] #360 Permettre l'utilisation d'1 seul jeu de bdd (Projet, Interaction, etc...) dans ls espcaes de chacun (Haute, EPIC « Améliorer l'Ux générale »)
- [ ] #247 Structurer les pages Grist dédiées à Andrea (Moyenne, EPIC « Créer un MVP pour Andrea »)

<!-- fin kanban -->

## ⚠️ Prochaine séance
- [ ] Pages masquées par utilisateur (#360), essai concluant sur une copie : dans le document réel, 1) lister les pages de premier niveau et qui doit les voir, 2) créer la table `Acces` et les tables clés, 3) poser les blocs clés, 4) activer les règles en dernier ; noter ce qui surprend au passage pour le guide (#368)
- [ ] Prévenir l'équipe de l'Observatoire des changements de la barre (#214), de la création de carte liée (#222), des attributs dans les filtres (#223, colonnes « EPIC › … ») et de #226 (panneau des filtres compacté, « Afficher ▾ » dans les menus, EPIC / Assigné en pastilles dans « Nouvelle carte »), et recueillir leur avis
- [ ] Prévenir la personne pilote du MVP des changements de #249 : ⚙ de la Galerie en deux onglets avec « ✓ Appliquer » (puis « Enregistrer » de Grist), « ? » et ⚙ à gauche, titre « 🖼️ Galerie · … », questions « … Les abandonner ? », barre du haut d'Interactions et fiche qui y reste ouverte après « Sauvegarder »
- [ ] Prévenir la personne pilote du MVP et l'équipe de l'Observatoire des changements du champ Markdown (#278 : onglets « Aperçu / Modifier / ⓘ Markdown », aide-mémoire, souligné `<u>`, fiche centrée du Kanban plus large ; dans la Page, titres hiérarchisés et grande zone de saisie) et de la description courte des Interactions (#280 : modifiable dans la fiche, en gris dans la liste)
- [ ] Prévenir l'équipe de l'Observatoire des nouveautés du Kanban : recherche dans les menus EPIC / Assigné à au-delà de 12 valeurs (#227), référence en erreur rangée sous « ⚠️ invalide » dans les filtres (#303), couleurs, choix et libellés relus sans recharger la page, au plus toutes les 10 s (#234), saisie gardée si l'on reclique sur la carte ouverte (#335)
- [ ] Interactions : vérifier dans Grist que la colonne Description reste associée (libellé devenu « Description courte (aide-mémoire) », #280)
- [ ] Essayer taches.py voir sur un vrai projet Notion (testé sur faux serveur seulement)
- [ ] MVP (#247) : structurer les pages Grist du MVP avec la Page et les Interactions (par URL) ; la Page peut servir de source « Sélectionner par » pour la Galerie ; passer Page et Interactions « en test » au catalogue une fois branchées ; donner un nom spécifique à chaque Galerie dans ⚙ (#264), y compris sur les pages dupliquées, puis « Enregistrer » ; retirer la pastille `identifiant` des Galeries d'EPICs (doublon du numéro, #244)
- [ ] « 👤 Moi » dans la Galerie (#297, publié) : dans ⚙ de chaque Galerie qui en a besoin, onglet « Qui suis-je ? », choisir la table des personnes, « Appliquer » puis « Enregistrer » dans Grist (Ctrl + F5 d'abord)

## En cours
- [ ] Refaire le modèle ⚙ de la Galerie dans le document réel

## Prochaines étapes
(Les étapes du projet sont désormais suivies dans Grist : voir « Kanban (Grist) » ci-dessus.)
- [ ] Réparer les cellules EPIC / `qui_` invalides du document réel (en cours, par le responsable du dépôt)
- [ ] Valider la fiche type d'écoute client (Docs) avec la personne référente de l'écoute client — à suivre dans le projet Grist « Fiche écoute client »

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
- 2026-12-10 — widget Liste : proche de la Galerie pour l'affichage (vues, filtres, tri, pastilles), fiche simple « libellé : valeur » proche d'Interactions, limitée aux colonnes associées — simplicité dans une liste, détail dans une galerie. À l'essai : le clic ouvre le lien (la fiche s'il n'y en a pas), ✏️ ouvre la fiche. Interactions inchangé, fusion dans Liste envisagée plus tard (#319)
- 2026-12-12 — anciennes décisions archivées dans DECISIONS.md (non lu par l'état des lieux) ; la feuille de route en garde au moins 10, par journées entières, et la clôture fait la bascule — environ 7 000 tokens de moins à chaque état des lieux
- 2026-12-12 — prénoms réels remplacés par des rôles dans la documentation ; crédit d'auteur du Kanban (README) conservé — dépôt public, attribution voulue
- 2026-12-12 — widget Liste validé à l'usage : le clic ouvre le lien (la fiche s'il n'y en a pas), ✏️ ouvre la fiche ; passé « en test » au catalogue — essai concluant dans le document réel (#319)
- 2026-12-13 — #243 (préremplir d'après « Sélectionner par »), #228 (attributs façon Notion) et #200 (filtrer toute colonne) annulées — besoin couvert par le préremplissage d'après les filtres et la recherche 🔍, ou trop lourd pour le gain ; à rouvrir si la demande revient
- 2026-12-13 — recherche des menus de références ajoutée au menu de choix commun (option `recherche` de Fiche.menuChoix) plutôt que par Fiche.menuRecherche ; seuil commun Fiche.SEUIL_RECHERCHE = 12, repris par edition.js — garder « Afficher ▾ » et les séparateurs, un seul seuil pour tous les widgets (#227)
- 2026-12-13 — filtres : une cellule en erreur est rangée sous « ⚠️ invalide » (libellé de sa pastille), filtrable, jamais préremplie dans une nouvelle carte — plus de fausses valeurs « E », « InvalidTypedValue »… (#303)
- 2026-12-13 — structure du document relue selon une règle commune (_commun/colonnes.js) : au plus toutes les 10 s, à chaque envoi de Grist et au retour dans le widget, redessin seulement si elle a changé — Grist ne prévient pas d'un changement de colonne (#234)
- 2026-12-23 — barre latérale encombrée par les pages des autres : tester d'abord le masquage par utilisateur (table « clé » vide sur chaque page personnelle, lecture refusée aux autres par une règle d'accès), en gardant un seul document — clé d'API dans un widget écartée (en-tête Authorization refusé par le CORS de l'instance, clé lisible par tous), synchronisation entre documents jugée trop fragile (#360)
- 2026-12-23 — masquage retenu : un bloc clé réduit par page de premier niveau (ses sous-pages suivent) et une table `Acces` (une ligne par personne, une case par clé) lue par un attribut utilisateur, plutôt que des e-mails écrits dans chaque règle — ouvrir un projet à quelqu'un revient à cocher une case ; une liste d'e-mails lue par `$colonne` filtrerait les lignes sans masquer la page. Rangement, pas confidentialité (#360)
