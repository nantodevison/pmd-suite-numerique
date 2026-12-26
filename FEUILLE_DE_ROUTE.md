# Feuille de route — pmd-suite-numerique

<!--
Ce fichier liste ce qui reste à faire. Il est lu par la compétence
"etat-des-lieux" en début de séance et mis à jour en fin de séance.
Gardez-le court : quelques lignes par section suffisent.
-->

<!-- début kanban : section régénérée par taches.py, ne pas modifier à la main -->
## Kanban (Grist)
_Projet « Gestion de projet » — toutes les tâches ouvertes — lu le 2026-12-26 16:29_

### 🖐️ À faire
- [ ] #349 [Liste] : Ramener le widget Interaction dans Liste (Haute, EPIC « Fusionner `Interactions` dans `Listes` »)
- [ ] #300 Galerie : modifier un objet lié depuis sa fiche de consultation (Basse, EPIC « Améliorer l'Ux/Ui de la galerie »)
- [ ] #311 AJouter un vue de "causalité" traduisant les bloque et bloqué par (Basse, EPIC « Améliorer l'interface du kanban »)

<!-- fin kanban -->

## ⚠️ Prochaine séance
- [ ] Prévenir l'équipe de l'Observatoire des changements de la barre (#214), de la création de carte liée (#222), des attributs dans les filtres (#223, colonnes « EPIC › … ») et de #226 (panneau des filtres compacté, « Afficher ▾ » dans les menus, EPIC / Assigné en pastilles dans « Nouvelle carte »), et recueillir leur avis
- [ ] Prévenir la personne pilote du MVP des changements de #249 : ⚙ de la Galerie en deux onglets avec « ✓ Appliquer » (puis « Enregistrer » de Grist), « ? » et ⚙ à gauche, titre « 🖼️ Galerie · … », questions « … Les abandonner ? », barre du haut d'Interactions et fiche qui y reste ouverte après « Sauvegarder »
- [ ] Prévenir la personne pilote du MVP et l'équipe de l'Observatoire des changements du champ Markdown (#278 : onglets « Aperçu / Modifier / ⓘ Markdown », aide-mémoire, souligné `<u>`, fiche centrée du Kanban plus large ; dans la Page, titres hiérarchisés et grande zone de saisie) et de la description courte des Interactions (#280 : modifiable dans la fiche, en gris dans la liste)
- [ ] Prévenir l'équipe de l'Observatoire des nouveautés du Kanban : recherche dans les menus EPIC / Assigné à au-delà de 12 valeurs (#227), référence en erreur rangée sous « ⚠️ invalide » dans les filtres (#303), couleurs, choix et libellés relus sans recharger la page, au plus toutes les 10 s (#234), saisie gardée si l'on reclique sur la carte ouverte (#335)
- [ ] Prévenir l'équipe de l'Observatoire de la nouvelle création de carte du Kanban : la fiche elle-même, vide et en grand, avec Markdown et images collées ; « ✓ Créer la carte » (ou Ctrl + Entrée), « Créer et en ajouter une autre » (#356, #357)
- [ ] Prévenir l'équipe des nouveautés des vues (Kanban, Galerie, Liste) : « Toutes les cartes » remplacée par l'écran « Choisissez une vue » (vu une fois ; pour tout voir, créer une vue sans filtre), recherche dans toutes les cartes avec celles hors de la vue en pointillés, vue 🔒 ↔ 👥 dans « Gérer la vue » ; Ctrl + F5 (#350, #348)
- [ ] Interactions : vérifier dans Grist que la colonne Description reste associée (libellé devenu « Description courte (aide-mémoire) », #280)
- [ ] Essayer taches.py voir sur un vrai projet Notion (testé sur faux serveur seulement)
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
- 2026-12-24 — guides de gestion des droits placés dans une page Grist (widget Page) plutôt que dans Docs : un pour tous, un pour l'administrateur — l'aide est là où les utilisateurs la cherchent (#368)
- 2026-12-24 — encadrés en couleur : une citation commençant par 💡, ⚠️, ✅ ou ⛔, classe posée par fiche.js, liste blanche inchangée — rien de nouveau à apprendre, et un texte ne peut toujours écrire ni classe ni style (#368)
- 2026-12-24 — tables d'accès (`Acces`, `Cle_…`) sous des noms génériques dans grist_schema.py — leurs vrais noms désignent des personnes et des projets, et le dépôt est public (#360)
- 2026-12-26 — la « Nouvelle carte » du Kanban est la fiche elle-même, vide et au centre, et non une fenêtre à part ; « Créer et en ajouter une autre » garde statut, EPIC et personnes — un seul dessin à maintenir, et des cartes souvent créées par 2 ou 3 (#356, #357)
- 2026-12-26 — moteur de fiche commun au Kanban, à la Galerie et à la Liste (_commun/moteur-fiche.js), chaque widget gardant son dessin ; ce qui diffère passe par des options — mêmes comportements partout, sans « si Kanban… si Galerie… » dans le code commun
- 2026-12-26 — association des colonnes du Kanban laissée dans ⚙, pas de passage au panneau de Grist — aucun cas concret de pastille ou de contexte manquant
- 2026-12-26 — « Toutes les cartes » n'est plus une vue : sans vue active, écran « Choisissez une vue » ; s'il n'en existe aucune, toutes les cartes du projet — elle n'était ni réglable ni filtrée, donc déroutante (#350)
- 2026-12-26 — la recherche porte sur toutes les cartes, celles hors de la vue en pointillés avec la raison — une vue sert à afficher un ensemble de cartes, pas à limiter la recherche (#350)
- 2026-12-26 — nature 🔒/👥 d'une vue modifiable dans « Gérer la vue », avertissement et copie proposée pour 👥 → 🔒 ; pas de vue privée qui suit d'un poste à l'autre — partager la vue suffit à la retrouver ailleurs (#348)
- 2026-12-26 — vue rendue 👥 : la copie 🔒 du navigateur est masquée, jamais purgée — protège d'un « Enregistrer » oublié, et deux pages du même projet partagent cette mémoire (#348)
