# Feuille de route — pmd-suite-numerique

<!--
Ce fichier liste ce qui reste à faire. Il est lu par la compétence
"etat-des-lieux" en début de séance et mis à jour en fin de séance.
Gardez-le court : quelques lignes par section suffisent.
-->

<!-- début kanban : section régénérée par taches.py, ne pas modifier à la main -->
## Kanban (Grist)
_Projet « Gestion de projet » — toutes les tâches ouvertes — lu le 2026-12-26 19:42_

### 🖐️ À faire
- [ ] #300 Galerie : modifier un objet lié depuis sa fiche de consultation (Basse, EPIC « Améliorer l'Ux/Ui de la galerie »)
- [ ] #311 AJouter un vue de "causalité" traduisant les bloque et bloqué par (Basse, EPIC « Améliorer l'interface du kanban »)

### ♻️ En cours
- [ ] #349 [Liste] : Ramener le widget Interaction dans Liste (Haute, EPIC « Fusionner `Interactions` dans `Listes` »)
- [ ] #370 Page « Usages et nouveautés » et sections repliables (Haute, EPIC « Améliorer l'Ux générale »)

<!-- fin kanban -->

## ⚠️ Prochaine séance
- [ ] Le 4 janvier 2027 : envoyer aux collègues le message qui présente la page d'aide et ses nouveautés (#370) ; il remplace les six annonces en attente
- [ ] #349 : développer dans Liste la date, les images collées et le libellé du bouton de création (choix faits, voir la carte)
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
