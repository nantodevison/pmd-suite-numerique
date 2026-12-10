/* ══════════════════════════════════════════════════════════════
   BARRE DES VUES — branchement des vues, des filtres et du tri sur un
   widget (Galerie, Liste)
   ══════════════════════════════════════════════════════════════

   Les briques existent déjà : le registre et l'interface des vues
   (vues.js), le panneau des filtres (filtres.js), le panneau du tri
   (tri.js). Ce module les BRANCHE ensemble, comme le faisait la Galerie,
   pour qu'un second widget (la Liste, #319) n'ait pas à recopier ce
   branchement. Le Kanban garde le sien (projet, colonnes du tableau).

   CE QUE LE WIDGET GARDE : son état affiché, dans un objet `etat` qu'il
   prête au module, avec ces champs (lus et écrits ici) :
     etat.filtres, etat.tri      : filtres et tri affichés ;
     etat.lignes                 : lignes reçues de Grist ;
     etat.table                  : identifiant de la table ;
     etat.colonnesTable,
     etat.colonnesFiltrables     : voir Colonnes.decrireTable.
   Ce qui lui est propre (le regroupement de la Galerie…) passe par des
   options, toutes facultatives.

   CE QUE LA PAGE DOIT CONTENIR (identifiants fixes, comme dans vues.js) :
     #barre-vues > #view-tabs, #resumes-vue > #tri-bouton
     #fv-tri : section (cachée) qui devient l'onglet Tri de « Gérer la vue »
   Styles : filtres.css, vues.css, tri.css, fenetre.css.
   Scripts avant celui-ci : fenetre.js, filtres.js, tri.js, vues.js, colonnes.js.

   UTILISATION (exemple)
     const AFFICHAGE = BarreVues.creer({ etat: ETAT, cle: cleMemoire, info, prevenir });
     AFFICHAGE.vues.charger(options.vues);   // à l'ouverture (onOptions)
     AFFICHAGE.appliquerVue();               // filtres et tri de la vue active → etat
     AFFICHAGE.construire({ redessiner, compter, … });   // une fois la page chargée
     AFFICHAGE.majBarre();                   // à chaque dessin du widget
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── Nom du widget réglé dans ⚙ (#264) et clés de mémoire ──────── */

  const LONGUEUR_NOM = 60;   // assez pour « EPICs Observatoire des trafics »

  /** Nom tel qu'on le range : texte, sans espaces autour, 60 caractères au plus. */
  function nettoyerNom(nom) {
    return typeof nom === 'string' ? nom.trim().slice(0, LONGUEUR_NOM) : '';
  }

  /**
   * Clé de mémoire du navigateur : « widget.nom.document.table », suivie
   * du nom réglé dans ⚙ s'il y en a un ; null si le document ou la table
   * sont encore inconnus.
   * Tous les widgets publiés sur nantodevison.github.io partagent la même
   * mémoire : la clé contient donc le widget, le document et la table.
   * Pourquoi un nom saisi par l'utilisateur (#264) ? Sans lui, deux widgets
   * sur la même table (une page par projet…) partagent vue active et vues
   * perso. Le widget ne peut pas se distinguer seul : il ne voit pas
   * l'adresse de sa page, et un identifiant tiré au hasard serait copié
   * avec la page dupliquée.
   * NE PAS CHANGER ce format : chacun perdrait ses vues perso.
   * @param {string} widget - 'galerie', 'liste'…
   * @param {string} nom    - 'vueActive', 'vuesPerso', 'attributs'…
   */
  function cle(widget, nom, docNom, table, nomPropre) {
    if (!docNom || !table) return null;
    const c = `${widget}.${nom}.${docNom}.${table}`;
    return nomPropre ? `${c}.${nomPropre}` : c;
  }

  /* ── Branchement ─────────────────────────────────────────────── */

  /**
   * Crée le registre des vues et ce qui l'applique. L'interface (barre,
   * panneaux, « Gérer la vue ») se construit ensuite, page chargée, par
   * construire().
   * @param {object}   o
   * @param {object}   o.etat      - état affiché du widget (voir l'en-tête)
   * @param {function} o.cle       - (nom) → clé de mémoire, ou null
   * @param {function} o.info      - (colId) → description de la colonne (colonnes.js)
   * @param {function} [o.prevenir] - (message, durée) : petit message à l'utilisateur
   * @param {function} [o.appliquerPropre] - (vue) : applique les champs propres
   *                                 du widget (la Galerie : son regroupement)
   * @param {string}   [o.nomDefaut] - nom de la vue par défaut (par défaut
   *                                 « Toutes les cartes » ; la Liste : « Toutes les lignes »)
   */
  function creer(o) {
    const etat = o.etat;
    const prevenir = o.prevenir || (() => {});
    const B = {
      vues: Vues.creer({ cle: o.cle, prevenir, defaut: o.nomDefaut ? { nom: o.nomDefaut } : undefined }),
      // Attributs affichés à côté des valeurs d'une référence (ex. le statut
      // de chaque tâche) : retenus par le navigateur (#223)
      memoireAttributs: Filtres.memoireAttributs(() => o.cle('attributs')),
      ui: null,              // interface des vues (après construire)
      panneauFiltres: null,  // panneau des filtres, onglet Filtres de « Gérer la vue »
      panneauTri: null,      // panneau du tri, onglet Tri (#232)
    };

    /** Filtres et tri de la vue active, copiés dans etat : les modifier ne touche pas la vue. */
    B.appliquerVue = function () {
      const vue = B.vues.active();
      etat.filtres = vue ? Filtres.copier(vue.filtres) : [];
      // Tri.nettoyer renvoie une copie bien formée (la vue vient du document ou du navigateur)
      etat.tri = vue ? Tri.nettoyer(vue.tri) : [];
      if (o.appliquerPropre) o.appliquerPropre(vue);
    };

    /**
     * Le nom réglé dans ⚙ a changé : les clés de mémoire aussi. Vues perso
     * et vue active sont relues sous les nouvelles clés (rien n'est repris
     * de l'ancien nom, choix du 2026-11-19) ; les vues 👥 partagées,
     * rangées dans le document, ne changent pas.
     */
    B.recharger = function () {
      B.vues.charger(B.vues.toutes().filter(v => !v.perso));
      B.appliquerVue();
    };

    /** Onglets des vues, étiquettes des filtres et bas de « Gérer la vue », à jour. */
    B.majBarre = function () {
      if (!B.ui) return;
      B.panneauFiltres.dessinerEtiquettes();   // qui met aussi à jour « 🔽 Filtres »
      B.ui.dessinerBarre();
      B.ui.majFenetre();
    };

    /** Colonnes rapportées de la référence `colId` (ex. pour 'Projet' : Projet › Statut). */
    B.attributsDe = function (colId) {
      return etat.colonnesTable.filter(c => c.ref === colId);
    };

    /**
     * Couleur Grist d'un choix ({ fond, texte }), ou null s'il n'en a pas.
     * Une colonne rapportée ($Taches.statut) n'a pas de couleurs à elle : on
     * prend celles de sa colonne d'origine (#184).
     */
    B.styleChoix = function (colId, texte) {
      const source = (etat.colonnesTable.find(c => c.colId === colId) || {}).source;
      return (o.info(colId).couleurs || {})[texte] || (source && source.couleurs[texte]) || null;
    };

    /**
     * Un petit panneau flottant (vues, filtres) est-il ouvert ? Ceux posés
     * dans la fenêtre « Gérer la vue » (le panneau du tri) ne comptent pas.
     */
    B.panneauOuvert = function () {
      return [...document.querySelectorAll('.filtre-popover')]
        .some(p => !p.classList.contains('hidden') && !p.closest('.fenetre'));
    };

    /**
     * Construit la barre des vues, ses panneaux et « Gérer la vue ».
     * @param {object}   u
     * @param {function} u.redessiner - redessine le widget (qui rappelle majBarre)
     * @param {function} u.compter    - () → { affichees, total }
     * Tri (tri.js) : u.preferees, u.texteVide, u.aide, u.bulleVide.
     * Filtres (filtres.js) : u.valeursProposees, u.valeursPossibles (par
     *   défaut Colonnes.valeursPossibles), u.libelleValeur, u.classeValeur,
     *   u.surEtiquettes (en plus des résumés « 🔽 Filtres » et « ⇅ Trier »).
     * Vues (vues.js) : u.onglets (après Tri), u.surOuverture, u.contenu,
     *   u.garderContenu, u.photographier, u.restaurer, u.modifiee,
     *   u.decrireContenu, u.aideDefaut.
     */
    B.construire = function (u) {
      const zoneTri = document.getElementById('fv-tri');
      const boutonTri = document.getElementById('tri-bouton');
      // Le panneau du tri d'abord : l'interface reçoit son onglet, et le
      // panneau des filtres met à jour son bouton.
      B.panneauTri = Tri.creerPanneau({
        zone:          zoneTri,
        bouton:        boutonTri,
        colonnes:      () => etat.colonnesTable,
        typeDe:        (colId) => o.info(colId).type,
        tri:           () => etat.tri,
        remplacerTri:  (tri) => { etat.tri = tri; },
        preferees:     u.preferees,
        texteVide:     u.texteVide,
        aide:          u.aide,
        bulleVide:     u.bulleVide,
        surChangement: u.redessiner,
      });
      B.ui = Vues.creerInterface(B.vues, {
        barre:            document.getElementById('barre-vues'),
        zoneVues:         document.getElementById('view-tabs'),
        zoneResumes:      document.getElementById('resumes-vue'),
        filtres:          () => etat.filtres,
        remplacerFiltres: (liste) => { etat.filtres = liste; },
        tri:              () => etat.tri,
        remplacerTri:     (tri) => { etat.tri = tri; },
        nettoyerTri:      Tri.nettoyer,
        appliquerVue:     B.appliquerVue,
        redessiner:       u.redessiner,
        compter:          u.compter,
        panneauFiltres:   (zone) => (B.panneauFiltres = Filtres.creerPanneau({
          zone,
          colonnes:         () => etat.colonnesFiltrables,
          filtres:          () => etat.filtres,
          remplacerFiltres: (liste) => { etat.filtres = liste; },
          lignes:           () => etat.lignes || [],
          choixDe:          (colId) => o.info(colId).choix,   // ordre des choix de Grist (#236)
          styleChoix:       B.styleChoix,
          attributsDe:      B.attributsDe,
          valeursProposees: u.valeursProposees,
          // Toutes les valeurs possibles, même sans ligne (#302)
          valeursPossibles: u.valeursPossibles || ((colonnes) => Colonnes.valeursPossibles(etat.table, colonnes)),
          libelleValeur:    u.libelleValeur,
          classeValeur:     u.classeValeur,
          memoire:          B.memoireAttributs,
          surChangement:    u.redessiner,
          // Résumés de la barre, à jour après chaque dessin des étiquettes
          surEtiquettes:    () => {
            if (B.ui) B.ui.majBoutonFiltres();
            if (B.panneauTri) B.panneauTri.majBouton();
            if (u.surEtiquettes) u.surEtiquettes();
          },
        })),
        onglets: [{ id: 'tri', libelle: 'Tri', contenu: zoneTri }, ...(u.onglets || [])],
        surOuverture:     () => { B.panneauTri.remplir(); if (u.surOuverture) u.surOuverture(); },
        contenu:          u.contenu,
        garderContenu:    u.garderContenu,
        photographier:    u.photographier,
        restaurer:        u.restaurer,
        modifiee:         u.modifiee,
        decrireContenu:   u.decrireContenu,
        aideDefaut:       u.aideDefaut,
        prevenir,
      });
      // « ⇅ Trier » (#232) : ouvre « Gérer la vue » sur l'onglet Tri
      boutonTri.addEventListener('click', () => B.ui.ouvrirFenetre('tri'));
      // Un clic ailleurs ferme les panneaux des vues et des filtres (sauf sur ce qui en ouvre un)
      document.addEventListener('mousedown', (e) => {
        if (e.target.closest('.fenetre, .filtre-popover, #vue-ajouter, .vue-menu-btn, .vue-selecteur, .fiche-menu')) return;
        B.ui.fermerMenus();
      });
      // Grist a pu envoyer ses données avant : la barre se dessine tout de suite
      B.majBarre();
    };

    return B;
  }

  window.BarreVues = { creer, cle, nettoyerNom, LONGUEUR_NOM };
})();
