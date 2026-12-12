# Feuille de route — pmd-suite-numerique

<!--
Ce fichier liste ce qui reste à faire. Il est lu par la compétence
"etat-des-lieux" en début de séance et mis à jour en fin de séance.
Gardez-le court : quelques lignes par section suffisent.
-->

<!-- début kanban : section régénérée par taches.py, ne pas modifier à la main -->
## Kanban (Grist)
_Projet « Gestion de projet » — toutes les tâches ouvertes — lu le 2026-12-10 23:07_

### 🖐️ À faire
- [ ] #335 Kanban : recliquer sur la carte dont la fiche est ouverte efface la saisie non sauvegardée (Moyenne, EPIC « Corriger les Bugs »)
- [ ] #200 Kanban : filtrer sur n'importe quelle colonne (texte, nombre, date…) (Basse, EPIC « Améliorer l'interface du kanban »)
- [ ] #227 Rechercher dans les menus de choix d'une référence quand la liste est longue (Basse, EPIC « Améliorer l'interface du kanban »)
- [ ] #228 Proposer les colonnes natives de la table visée comme attributs d'une référence (façon Notion) (Basse, EPIC « Améliorer l'interface du kanban »)
- [ ] #234 Relire la structure des colonnes (libellés, couleurs des choix, noms des références) quand le document change, au même moment dans le Kanban et la Galerie (_commun/colonnes.js) (Basse, EPIC « Mutualiser les fonctions communes du Kanban et de la Galerie »)
- [ ] #243 Préremplir une nouvelle carte avec la valeur de « Sélectionner par » de Grist (Galerie et Kanban liés) (Basse, EPIC « Améliorer l'Ux/Ui de la galerie »)
- [ ] #300 Galerie : modifier un objet lié depuis sa fiche de consultation (Basse, EPIC « Améliorer l'Ux/Ui de la galerie »)
- [ ] #303 Filtres : une référence en erreur est découpée en fausses valeurs (« E », « InvalidTypedValue »…) (Basse, EPIC « Corriger les Bugs »)
- [ ] #311 AJouter un vue de "causalité" traduisant les bloque et bloqué par (Basse, EPIC « Améliorer l'interface du kanban »)

### ♻️ En cours
- [ ] #247 Structurer les pages Grist dédiées à Andrea (Moyenne, EPIC « Créer un MVP pour Andrea »)
- [ ] #319 tester un MVP (Moyenne, EPIC « Proposer un widgets "Documents" »)

<!-- fin kanban -->

## ⚠️ Prochaine séance
- [ ] Prévenir l'équipe de l'Observatoire des changements de la barre (#214), de la création de carte liée (#222), des attributs dans les filtres (#223, colonnes « EPIC › … ») et de #226 (panneau des filtres compacté, « Afficher ▾ » dans les menus, EPIC / Assigné en pastilles dans « Nouvelle carte »), et recueillir leur avis
- [ ] Prévenir la personne pilote du MVP des changements de #249 : ⚙ de la Galerie en deux onglets avec « ✓ Appliquer » (puis « Enregistrer » de Grist), « ? » et ⚙ à gauche, titre « 🖼️ Galerie · … », questions « … Les abandonner ? », barre du haut d'Interactions et fiche qui y reste ouverte après « Sauvegarder »
- [ ] Prévenir la personne pilote du MVP et l'équipe de l'Observatoire des changements du champ Markdown (#278 : onglets « Aperçu / Modifier / ⓘ Markdown », aide-mémoire, souligné `<u>`, fiche centrée du Kanban plus large ; dans la Page, titres hiérarchisés et grande zone de saisie) et de la description courte des Interactions (#280 : modifiable dans la fiche, en gris dans la liste)
- [ ] Interactions : vérifier dans Grist que la colonne Description reste associée (libellé devenu « Description courte (aide-mémoire) », #280)
- [ ] Essayer taches.py voir sur un vrai projet Notion (testé sur faux serveur seulement)
- [ ] MVP (#247) : structurer les pages Grist du MVP avec la Page et les Interactions (par URL) ; la Page peut servir de source « Sélectionner par » pour la Galerie ; passer Page et Interactions « en test » au catalogue une fois branchées ; donner un nom spécifique à chaque Galerie dans ⚙ (#264), y compris sur les pages dupliquées, puis « Enregistrer » ; retirer la pastille `identifiant` des Galeries d'EPICs (doublon du numéro, #244)
- [ ] « 👤 Moi » dans la Galerie (#297, publié) : dans ⚙ de chaque Galerie qui en a besoin, onglet « Qui suis-je ? », choisir la table des personnes, « Appliquer » puis « Enregistrer » dans Grist (Ctrl + F5 d'abord)
- [ ] Widget Liste (#319) : le brancher par URL dans le document réel (accès complet, nom dans ⚙, puis « Enregistrer »), essayer en usage réel le clic qui ouvre le lien et l'icône de la fiche, puis le passer « en test » au catalogue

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
- Dépôt .claude : ajouter à taches.py des options --bloque / --bloquee-par (colonnes Bloque / Bloquee_par de Grist), pour lier les tâches sans passer par Grist à la main — demandé le 2026-10-26
- Sécurité : vider les sorties des notebooks avant chaque commit (contrôle automatique type nbstripout ?) — à formaliser à l'étape 6 de #201
- Sécurité : CSP dans index.html, reportée (#201) — protège contre un texte piégé, pas contre un code modifié sur GitHub

## Décisions récentes
<!-- Une ligne par décision : date — décision — raison en quelques mots.
Au moins les 10 plus récentes, par journées entières ; les plus anciennes
sont déplacées par la clôture de séance à la fin de DECISIONS.md. -->
- 2026-11-29 — champ Markdown commun en trois onglets Aperçu / Modifier / ⓘ Markdown, aide-mémoire sans colonne « vous obtenez », en colonne à droite si le champ fait au moins 700 px (requête de conteneur) — l'aide sert pendant la saisie, les onglets règlent la place dans les fiches étroites (#278)
- 2026-11-29 — titres et zone de saisie agrandis pour la Page seule, fiche centrée du Kanban à 1200 px — des titres à 24 px seraient trop gros dans les fiches étroites (#278)
- 2026-11-29 — souligné par la balise <u> (seule balise HTML admise, sans attributs), pas de syntaxe maison ++ — compris par les autres outils Markdown (#278)
- 2026-11-29 — Interactions : Description = court aide-mémoire de la réunion, modifiable et en gris à la suite du titre dans la liste ; la note complète reste dans Docs — un titre seul ne suffit pas à se repérer, une réunion par ligne (#280) ; revient en partie sur la décision du 2026-11-17
- 2026-11-29 — bancs d'essai : vérifier la visibilité des éléments, pas seulement leur présence — le bug « Vous obtenez » vide était passé inaperçu
- 2026-12-06 — EPIC modifiable depuis la fiche du Kanban, même déjà enregistré (changer ou retirer), avec avis « la carte sera masquée par la vue » et menu rangé « Hors de la vue » dans la fiche — quand un EPIC évolue, certaines de ses tâches doivent pouvoir être réaffectées à un autre EPIC (#304)
- 2026-12-08 — images collées dans le texte Markdown (#312, #330) : pièces jointes Grist, pour la Page, le Kanban et la Galerie, ancrées dans une table Images commune au document plutôt que dans une colonne par table ; le texte garde `piece:N` (numéro de la pièce jointe) — l'image reste dans le document (mêmes droits, rien de public, aucun secret) et le champ Markdown est commun aux trois widgets ; base64, dépôt GitHub et Fichiers de la Suite écartés (pièces jointes : remplacé le 2026-12-09)
- 2026-12-08 — redimensionnement automatique dans le navigateur, puis limite à 1 Mo par image — une limite seule refuserait les photos de téléphone et les grandes captures d'écran
- 2026-12-09 — images collées rangées dans une table Images (contenu en data:image/…, source), le texte garde `image:Table/Colonne/N` — l'API d'envoi de pièces jointes renvoie 500 sur l'instance DINUM
- 2026-12-09 — réglage des images commun aux quatre widgets (_commun/images.js) : table Images d'office si elle existe, autre table ou « Aucune » dans un onglet ⚙ — un seul code, même parcours partout (#330)
- 2026-12-10 — widget Liste : proche de la Galerie pour l'affichage (vues, filtres, tri, pastilles), fiche simple « libellé : valeur » proche d'Interactions, limitée aux colonnes associées — simplicité dans une liste, détail dans une galerie. À l'essai : le clic ouvre le lien (la fiche s'il n'y en a pas), ✏️ ouvre la fiche. Interactions inchangé, fusion dans Liste envisagée plus tard (#319)
- 2026-12-12 — anciennes décisions archivées dans DECISIONS.md (non lu par l'état des lieux) ; la feuille de route en garde au moins 10, par journées entières, et la clôture fait la bascule — environ 7 000 tokens de moins à chaque état des lieux
- 2026-12-12 — prénoms réels remplacés par des rôles dans la documentation ; crédit d'auteur du Kanban (README) conservé — dépôt public, attribution voulue
