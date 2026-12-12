/* ══════════════════════════════════════════════════════════════
   ÉDITION — modifier les valeurs d'une ligne depuis un widget
   (Galerie, Liste)
   ══════════════════════════════════════════════════════════════

   Deux aides sorties de la Galerie pour la Liste (#319, étape 3) :

   1. MODIFIER UNE PASTILLE (#205, #206). Un clic sur une pastille ouvre un
      petit menu (fiche.js), choisi d'après le TYPE de la colonne :
        - Choix               → les choix de Grist, plus « — aucun — » ;
        - Choix multiple      → la même liste, en cases à cocher ;
        - Référence           → les lignes de la table visée, plus
                                « — aucune — » (recherche au-delà de
                                SEUIL_RECHERCHE) ;
        - Liste de références → les mêmes lignes, en cases à cocher ;
        - Case à cocher       → oui / non ;
        - Date                → un calendrier, avec « Effacer la date ».
      Les autres colonnes (texte, nombre, colonne calculée par une formule)
      restent en lecture seule. Le menu ne fait que CHOISIR : c'est le
      widget qui décide quoi faire de la valeur (l'écrire tout de suite, ou
      la garder jusqu'à « ✓ Sauvegarder »).

   2. NOUVELLE LIGNE D'APRÈS LA VUE (#186). Une ligne créée dans une vue
      filtrée reçoit les valeurs que les filtres « est » imposent (le projet
      affiché, par exemple), et un avis prévient si elle sera masquée.
      Règles communes avec le Kanban : filtres.js, section 2 bis.

   CE QUE LE WIDGET PRÊTE : son état, dans un objet `etat`, avec ces champs
   (lus ici, jamais modifiés) :
     etat.table, etat.doc   : table affichée et structure (colonnes.js) ;
     etat.colonnes          : association des colonnes (Titre, Description…) ;
     etat.colonnesTable     : voir Colonnes.decrireTable ;
     etat.lignes            : lignes reçues de Grist ;
     etat.filtres           : filtres affichés.

   Le module n'ÉCRIT rien dans Grist ; il relit les tables à l'ouverture
   d'un menu, pour proposer des valeurs à jour.

   Scripts avant celui-ci : fiche.js, pastilles.js, colonnes.js,
   condition.js, filtres.js. Styles : fiche.css, pastilles.css, filtres.css.

   UTILISATION (exemple)
     const EDITION = Edition.creer({ etat: ETAT, info, prevenir });
     zone.append(...EDITION.pastilles('Type', valeur, (ecrite, affichee) => …,
       { contexte: () => ({ idLigne: 12 }), avecVide: true }));
     const vue = await EDITION.preparerNouvelle();   // { ecrites, affichees, vides }
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // Types de colonnes (sans le nom de table : « Ref » pour « Ref:Projets »)
  // dont la pastille se modifie d'un clic.
  const TYPES_MODIFIABLES = ['Choice', 'ChoiceList', 'Ref', 'RefList', 'Bool', 'Date'];
  // Au-delà de ce nombre de lignes visées, le menu d'une référence devient un
  // champ de recherche : une longue liste se parcourt mal. Seuil commun à
  // tous les widgets, défini dans fiche.js (#227).
  const SEUIL_RECHERCHE = Fiche.SEUIL_RECHERCHE;

  /** Date reçue de Grist (Date, secondes ou texte) → « AAAA-MM-JJ » ('' si aucune). Même règle que le Kanban. */
  function dateVersIso(v) {
    if (!v) return '';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    try {
      return (typeof v === 'number' ? new Date(v * 1000) : new Date(v)).toISOString().slice(0, 10);
    } catch (_) { return ''; }
  }

  /**
   * @param {object}   o
   * @param {object}   o.etat       - état du widget (voir l'en-tête)
   * @param {function} o.info       - (colId) → description de la colonne (colonnes.js)
   * @param {function} o.prevenir   - (message, durée) : petit message à l'utilisateur
   * @param {function} [o.remplacer] - valeurs spéciales des filtres (« 👤 Moi »
   *                                  de la Galerie), voir Filtres.ligneRespecte
   */
  function creer({ etat, info, prevenir, remplacer = (v) => v }) {
    const libelle = (colId) => info(colId).libelle;

    /* ── 1. Modifier une pastille ──────────────────────────────── */

    /** La pastille de cette colonne peut-elle être modifiée depuis le widget ? */
    function modifiable(colId) {
      const colonne = info(colId);
      return !colonne.formule && TYPES_MODIFIABLES.includes(colonne.typeBase);
    }

    /**
     * Rend une pastille cliquable (et utilisable au clavier : Tab, puis Entrée).
     * Le clic ne « remonte » pas jusqu'à la carte : il n'ouvre pas sa fiche.
     *   ouvrir : fonction appelée avec la pastille, qui ouvre le menu
     */
    function rendreModifiable(pastille, ouvrir) {
      pastille.classList.add('pastille-modifiable');
      pastille.tabIndex = 0;
      pastille.setAttribute('role', 'button');
      pastille.title += ' — cliquer pour modifier';
      pastille.addEventListener('click', (e) => { e.stopPropagation(); ouvrir(pastille); });
      pastille.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        ouvrir(pastille);
      });
    }

    /** Pastille « + Priorité » d'une colonne vide, dans la fiche (#206). */
    function pastilleVide(colId) {
      const p = document.createElement('span');
      p.className = 'pastille pastille-vide';
      p.textContent = '+ ' + libelle(colId);
      p.title = `${libelle(colId)} : vide`;
      return p;
    }

    /**
     * Pastilles d'une cellule (une par valeur), cliquables si la colonne est
     * modifiable. Une liste vide si la cellule l'est, sauf avec `avecVide`.
     *   surChoix : (ecrite, affichee) → …, voir ouvrirMenuPastille
     *   options.contexte : () → { idLigne, enAttente, selonVue }, lu au
     *                      moment du clic (voir ouvrirMenuPastille)
     *   options.avecVide : une colonne modifiable mais vide donne « + Priorité »
     */
    function pastilles(colId, valeur, surChoix, { contexte = () => ({}), avecVide = false } = {}) {
      let elements = Pastilles.creer(info(colId), valeur);
      if (!modifiable(colId)) return elements;
      if (!elements.length && avecVide) elements = [pastilleVide(colId)];
      elements.forEach(p => rendreModifiable(p, (ancre) =>
        ouvrirMenuPastille(ancre, colId, valeur, surChoix, contexte())));
      return elements;
    }

    /**
     * Ouvre près de `ancre` le menu qui convient au type de la colonne.
     *   valeur   : valeur actuelle, telle que Grist l'envoie au widget
     *   surChoix : appelée avec deux formes de la valeur choisie :
     *     ecrite   → ce qu'attend Grist pour l'écrire (numéro de ligne pour une
     *                référence, ['L', …] pour une liste, secondes pour une date) ;
     *     affichee → ce qu'il renverra ensuite au widget (nom de la référence…),
     *                pour afficher la pastille avant même la sauvegarde.
     *   ligne    : { idLigne, enAttente, selonVue } — la carte, et dans la fiche
     *              ses choix pas encore sauvegardés (format d'écriture de
     *              Grist) : la condition de liste déroulante en dépend (#238).
     *              selonVue (nouvelle carte, #186) : les valeurs de la vue
     *              d'abord, puis un séparateur « Hors de la vue ».
     */
    async function ouvrirMenuPastille(ancre, colId, valeur, surChoix, ligne = {}) {
      const colonne = info(colId);
      const erreur = Pastilles.estErreur(valeur);
      // Condition de liste déroulante (#238) : options à proposer, ou toutes
      const garder = await filtreCondition(colonne, ligne);
      if (!ancre.isConnected) return;   // grille redessinée pendant la lecture
      // Options rangées selon la vue (#186), ou laissées telles quelles
      const ranger = (options) => ligne.selonVue
        ? Filtres.rangerSelonVue(options, o => dansLaVue(colId, o.libelle))
        : options;

      if (colonne.typeBase === 'Choice') {
        // Une valeur absente de la liste des choix (choix retiré dans Grist,
        // ou exclu par la condition) reste proposée : c'est la valeur actuelle.
        const choix = colonne.choix.filter(v => garder(v));
        if (!erreur && valeur && !choix.includes(valeur)) choix.push(valeur);
        Fiche.menuChoix(ancre, {
          options: ranger(choix.map(v => ({ valeur: v, libelle: v }))),
          selection: [valeur || ''], vide: '— aucun —', valeurVide: '',
          surChoix: (v) => surChoix(v, v),
        });

      } else if (colonne.typeBase === 'ChoiceList') {
        // Grist peut envoyer la liste « encodée » : ['L', a, b…]
        const liste = Array.isArray(valeur) && !erreur ? (valeur[0] === 'L' ? valeur.slice(1) : valeur) : [];
        const permis = colonne.choix.filter(v => garder(v));
        const choix = [...permis, ...liste.filter(v => !permis.includes(v))];
        // Menu à cases : il reste ouvert, chaque case cochée ou décochée compte.
        Fiche.menuChoix(ancre, {
          options: ranger(choix.map(v => ({ valeur: v, libelle: v }))),
          selection: liste, multiple: true,
          surChoix: (choisis) => surChoix(choisis.length ? ['L', ...choisis] : null, choisis),
        });

      } else if (colonne.typeBase === 'Bool') {
        Fiche.menuChoix(ancre, {
          options: [{ valeur: true, libelle: '✓ oui' }, { valeur: false, libelle: '✗ non' }],
          selection: [valeur === true],
          surChoix: (v) => surChoix(v, v),
        });

      } else if (colonne.typeBase === 'Date') {
        Fiche.menuDate(ancre, {
          valeur: erreur ? '' : dateVersIso(valeur),
          // Grist range une date en secondes depuis le 1er janvier 1970 (minuit UTC)
          surChoix: (iso) => {
            const secondes = iso ? Date.parse(iso) / 1000 : null;
            surChoix(secondes, secondes);
          },
        });

      } else if (colonne.typeBase === 'Ref') {
        await ouvrirMenuReference(ancre, colId, valeur, surChoix, garder, ranger);

      } else if (colonne.typeBase === 'RefList') {
        await ouvrirMenuListeReferences(ancre, colId, valeur, surChoix, ligne, garder, ranger);
      }
    }

    /**
     * Condition de liste déroulante de la colonne (#238) : renvoie une fonction
     * (option) → faut-il la proposer ? Pour une référence, l'option est une
     * ligne de la table visée ; pour un choix, son texte.
     * La carte ($Projet) est relue telle que Grist la range (références sous
     * leur numéro, comme l'option), complétée des choix en attente de la fiche.
     * Sans condition, ou si la carte ne peut pas être relue : tout est proposé.
     */
    async function filtreCondition(colonne, { idLigne, enAttente } = {}) {
      const tout = () => true;
      if (!colonne.condition || !idLigne) return tout;
      try {
        const table = await grist.docApi.fetchTable(etat.table);
        const i = table.id.indexOf(idLigne);
        if (i === -1) return tout;
        const rec = {};
        Object.keys(table).forEach(c => { rec[c] = table[c][i]; });
        Object.assign(rec, enAttente || {});
        return (choice) => Condition.garder(colonne.condition, { choice, rec });
      } catch (err) {
        console.warn('Édition – condition de liste déroulante ignorée :', err);
        return tout;
      }
    }

    /**
     * Menu d'une référence. La table visée est relue à CHAQUE ouverture : une
     * ligne ajoutée entre-temps dans Grist (un nouveau projet…) est proposée
     * tout de suite. Elle n'est jamais lue au chargement du widget (#188).
     * ranger : range les options (selon la vue pour une nouvelle carte, #186).
     */
    async function ouvrirMenuReference(ancre, colId, valeur, surChoix, garder = () => true, ranger = (o) => o) {
      let ref = null, lignes = null;
      try {
        // Structure relue elle aussi : elle dit quelle colonne la référence affiche.
        const doc = await Colonnes.lireDocument();
        ref = await Colonnes.lireReference(doc, etat.table, colId);
        // Lignes de la table visée (déjà lues par lireReference) : la condition
        // de liste déroulante porte sur elles (choice.Projet…, #238)
        if (ref) lignes = await Colonnes.lireLignes(doc, ref.tableVisee);
      } catch (err) {
        console.error('Édition – lecture de la table visée impossible :', err);
      }
      if (!ref) { prevenir('⚠️ Impossible de lire les valeurs possibles', 3000); return; }
      // Pendant la lecture, la grille a pu être redessinée : la pastille cliquée
      // n'est plus à l'écran, et le menu n'aurait plus où s'accrocher.
      if (!ancre.isConnected) return;

      // Grist envoie la référence sous son nom : on retrouve son numéro.
      const actuel = Pastilles.estErreur(valeur) ? undefined : (valeur ? ref.id(valeur) : 0);
      // Une ligne de la table visée, colonne par colonne (l'option « choice »)
      const ligneVisee = (i) => Object.fromEntries(Object.keys(lignes).map(c => [c, lignes[c][i]]));
      const options = ranger(ref.options
        // Condition de liste déroulante ; la valeur actuelle reste toujours proposée
        .filter((o, i) => o.id === actuel || garder(ligneVisee(i)))
        .map(o => ({ valeur: o.id, libelle: o.nom || `n° ${o.id}` }))
        .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')));
      // Le nom renvoyé ensuite par Grist ('' pour une référence vide, numéro 0)
      const choisir = (id) => surChoix(id, id ? ref.nom(id) : '');

      if (options.length > SEUIL_RECHERCHE) {
        Fiche.menuRecherche(ancre, {
          options: [{ valeur: 0, libelle: '— aucune —' }, ...options],
          placeholder: `Rechercher : ${libelle(colId)}`,
          surChoix: choisir,
        });
      } else {
        Fiche.menuChoix(ancre, {
          options, selection: [actuel], vide: '— aucune —', valeurVide: 0,
          surChoix: choisir,
        });
      }
    }

    /**
     * Menu d'une liste de références (ex. les chefs d'un projet) : des cases à
     * cocher, ou une recherche à cases au-delà de SEUIL_RECHERCHE lignes visées.
     * Le menu reste ouvert ; chaque case cochée ou décochée appelle surChoix
     * avec la liste complète : ['L', 3, 7] pour Grist (null si vide), et les
     * noms pour l'affichage.
     * Comme pour une référence simple, la table visée est relue à chaque
     * ouverture, et la condition de liste déroulante (#238) s'applique.
     *   ligne : { idLigne, enAttente, selonVue } (voir ouvrirMenuPastille)
     */
    async function ouvrirMenuListeReferences(ancre, colId, valeur, surChoix, ligne = {},
      garder = () => true, ranger = (o) => o) {
      let ref = null, lignes = null, actuels = [];
      try {
        const doc = await Colonnes.lireDocument();
        ref = await Colonnes.lireReference(doc, etat.table, colId);
        if (ref) {
          lignes = await Colonnes.lireLignes(doc, ref.tableVisee);
          actuels = await numerosActuels(colId, valeur, ligne, ref);
        }
      } catch (err) {
        console.error('Édition – lecture de la table visée impossible :', err);
      }
      if (!ref) { prevenir('⚠️ Impossible de lire les valeurs possibles', 3000); return; }
      if (!ancre.isConnected) return;   // grille redessinée pendant la lecture

      const ligneVisee = (i) => Object.fromEntries(Object.keys(lignes).map(c => [c, lignes[c][i]]));
      const options = ref.options
        // Condition de liste déroulante ; les valeurs actuelles restent proposées
        .filter((o, i) => actuels.includes(o.id) || garder(ligneVisee(i)))
        .map(o => ({ valeur: o.id, libelle: o.nom || `n° ${o.id}` }));
      // Un numéro qui ne correspond à aucune ligne (ligne supprimée) reste
      // proposé, coché : sinon la première case cochée l'effacerait en silence.
      actuels.filter(id => !options.some(o => o.valeur === id))
        .forEach(id => options.push({ valeur: id, libelle: `n° ${id}` }));
      options.sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
      const rangees = ranger(options);

      // Grist renverra ensuite les noms affichés : on les donne pour l'aperçu.
      const choisir = (ids) => surChoix(ids.length ? ['L', ...ids] : null,
        ids.map(id => ref.nom(id) || `n° ${id}`));

      if (options.length > SEUIL_RECHERCHE) {
        Fiche.menuRecherche(ancre, {
          options: rangees, multiple: true, selection: actuels,
          placeholder: `Rechercher : ${libelle(colId)}`,
          surChoix: choisir,
        });
      } else {
        Fiche.menuChoix(ancre, { options: rangees, selection: actuels, multiple: true, surChoix: choisir });
      }
    }

    /**
     * Numéros des lignes visées par la liste de références `colId` d'une carte.
     * Grist envoie au widget les NOMS affichés : deux contacts homonymes y sont
     * indiscernables. On prend donc, dans l'ordre :
     *   1. le choix en attente de la fiche (déjà au format ['L', numéros…]) ;
     *   2. la cellule relue dans la table (fetchTable donne les numéros) ;
     *   3. à défaut (nouvelle carte, lecture impossible), les noms traduits en
     *      numéros, le premier homonyme l'emportant.
     */
    async function numerosActuels(colId, valeur, { idLigne, enAttente } = {}, ref) {
      const numeros = (v) => {
        const liste = Colonnes.decoderListe(v);
        return Array.isArray(liste) ? liste.filter(n => typeof n === 'number' && n > 0) : [];
      };
      if (enAttente && colId in enAttente) return numeros(enAttente[colId]);
      if (idLigne) {
        try {
          const table = await grist.docApi.fetchTable(etat.table);
          const i = table.id.indexOf(idLigne);
          if (i !== -1 && colId in table) return numeros(table[colId][i]);
        } catch (err) {
          console.warn('Édition – cellule non relue, les noms servent :', err);
        }
      }
      if (Pastilles.estErreur(valeur)) return [];
      const noms = Colonnes.decoderListe(valeur);
      return (Array.isArray(noms) ? noms : []).map(nom => ref.id(nom)).filter(Boolean);
    }

    /**
     * Cohérence entre deux références d'une carte. Exemple : un EPIC a un
     * Projet et un Objectif ; or chaque objectif appartient lui-même à un
     * projet. Changer le projet de l'EPIC sans changer son objectif (ou
     * choisir l'objectif d'un autre projet) rend la carte incohérente.
     *
     * Règle générique, lue dans la structure du document : pour deux colonnes
     * de référence A et B de la table (non calculées), si la table visée par B
     * a une colonne qui vise la même table que A, alors la ligne visée par B
     * doit avoir, dans cette colonne, la même valeur que la carte dans A.
     * On ne vérifie que les paires qui contiennent la colonne modifiée, et
     * seulement si les deux références sont remplies.
     *
     *   ligne      : la carte, telle que Grist l'a envoyée (références par nom)
     *   colId      : la colonne qui vient d'être modifiée
     *   idsConnus  : { colId: numéro } des références déjà connues par leur
     *                numéro (la valeur choisie, les choix en attente de la fiche)
     * Renvoie le texte de l'alerte, ou '' si tout concorde. Une erreur de
     * lecture ne bloque rien : pas d'alerte.
     */
    async function alerteCoherence(ligne, colId, idsConnus = {}) {
      if (info(colId).typeBase !== 'Ref') return '';
      try {
        const doc = await Colonnes.lireDocument();   // relu : données fraîches
        const refs = doc.colonnes(etat.table).filter(c => c.typeBase === 'Ref' && c.tableVisee && !c.formule);
        const refsLues = {};
        const reference = async (c) => (refsLues[c.colId] ??= await Colonnes.lireReference(doc, etat.table, c.colId));
        // Numéro de la ligne visée par la colonne c de la carte (0 si vide)
        const numero = async (c) => {
          if (c.colId in idsConnus) return Number(idsConnus[c.colId]) || 0;
          const v = ligne[c.colId];
          if (!v || Pastilles.estErreur(v)) return 0;
          const ref = await reference(c);
          return (ref && ref.id(v)) || 0;
        };

        const alertes = [];
        for (const a of refs) {
          for (const b of refs) {
            if (a === b || (a.colId !== colId && b.colId !== colId)) continue;
            // Colonnes de la table visée par B qui visent la table de A (objectif → projet)
            const liens = doc.colonnes(b.tableVisee).filter(d => d.tableVisee === a.tableVisee);
            if (!liens.length) continue;
            const idA = await numero(a), idB = await numero(b);
            if (!idA || !idB) continue;
            const lignesB = await Colonnes.lireLignes(doc, b.tableVisee);
            const i = lignesB.id.indexOf(idB);
            if (i === -1) continue;
            // fetchTable donne les références par numéro ; une liste arrive ['L', …]
            const concorde = liens.every(d => {
              const v = lignesB[d.colId][i];
              const valeurs = Array.isArray(v) ? (v[0] === 'L' ? v.slice(1) : v) : (v ? [v] : []);
              return !valeurs.length || valeurs.includes(idA);   // non rattaché : rien à dire
            });
            if (!concorde) {
              const nomA = (await reference(a)).nom(idA), nomB = (await reference(b)).nom(idB);
              alertes.push(`⚠️ « ${nomB} » (${b.libelle}) relève d'un autre ${a.libelle.toLowerCase()} `
                + `que « ${nomA} » : pensez à le changer`);
            }
          }
        }
        return alertes.join(' ; ');
      } catch (err) {
        console.warn('Édition – vérification de cohérence impossible :', err);
        return '';
      }
    }

    /* ── 2. Nouvelle ligne d'après la vue (#186) ───────────────── */

    /** Libellé d'une colonne, tel que l'affichent les filtres (« Projet › Statut »…). */
    function libelleFiltre(colId) {
      return (etat.colonnesTable.find(c => c.colId === colId) || {}).label || libelle(colId);
    }

    /** La valeur affichée `valeur` de la colonne `colId` garde-t-elle la ligne dans la vue ? */
    function dansLaVue(colId, valeur) {
      return Filtres.valeurDansLaVue(etat.filtres, colId, valeur, remplacer);
    }

    /**
     * Ce que la vue active impose à une nouvelle carte :
     *   ecrites   : { colId: valeur au format d'écriture de Grist } ;
     *   affichees : { colId: valeur au format d'onRecords } (nom d'une référence,
     *               liste pour un choix multiple), pour les pastilles et l'avis ;
     *   vides     : colonnes modifiables qui resteront vides (pour l'avis).
     * Titre, texte principal et colonnes calculées ne sont pas concernés.
     */
    async function preparerNouvelle() {
      const vue = { ecrites: {}, affichees: {}, vides: [] };
      if (!etat.doc || !etat.colonnes) return vue;
      const valeurs = Filtres.valeursAPreremplir(etat.filtres, remplacer);
      // Structure relue s'il faut retrouver des numéros de références : une
      // ligne ajoutée entre-temps dans la table visée doit être trouvée.
      let doc = etat.doc;
      try {
        if (Object.keys(valeurs).length) doc = await Colonnes.lireDocument();
      } catch (err) {
        console.warn('Édition – structure non relue, celle du chargement sert :', err);
      }
      const exclues = [etat.colonnes.Titre, etat.colonnes.Description];
      for (const c of doc.colonnes(etat.table)) {
        if (c.formule || exclues.includes(c.colId)) continue;
        let ecrite;
        if (c.colId in valeurs) {
          try {
            ecrite = await Colonnes.valeurAEcrire(doc, etat.table, c.colId, valeurs[c.colId]);
          } catch (err) {
            console.warn(`Édition – préremplissage de « ${c.colId} » impossible :`, err);
          }
        }
        if (ecrite === undefined) { vue.vides.push(c.colId); continue; }
        vue.ecrites[c.colId] = ecrite;
        const estListe = c.typeBase === 'ChoiceList' || c.typeBase === 'RefList';
        vue.affichees[c.colId] = estListe ? [valeurs[c.colId]] : valeurs[c.colId];
      }
      return vue;
    }

    /**
     * Avis d'une nouvelle fiche, dessiné dans `zone` : colonnes préremplies
     * qu'on ne voit pas dans la fiche, et alerte si, avec les valeurs
     * choisies, la ligne sera masquée par la vue.
     *   vue      : résultat de preparerNouvelle
     *   apercu   : { colId: valeur affichée } des choix faits dans la fiche
     *   montrees : colonnes déjà visibles dans la fiche (pas rappelées)
     *   objet    : nom de la ligne dans l'alerte (« la carte », « la ligne »)
     */
    function dessinerAvis(zone, { vue, apercu = {}, montrees = [], objet }) {
      // La ligne telle qu'elle sera créée, en valeurs affichées
      const ligne = {};
      vue.vides.forEach(colId => { ligne[colId] = ''; });
      Object.assign(ligne, vue.affichees, apercu);
      const masquee = Filtres.filtresNonRespectes(ligne, etat.filtres, remplacer);
      Filtres.dessinerAvisVue(zone, {
        preremplies: Object.keys(vue.affichees)
          .filter(colId => !montrees.includes(colId))
          .map(colId => ({ libelle: libelleFiltre(colId), valeur: Pastilles.elements(info(colId), vue.affichees[colId]).join(', ') })),
        // « Chef de projet ou Contributeurs » pour un filtre sur plusieurs colonnes (#281)
        masqueePar: [...new Set(masquee.map(f => Filtres.colonnesDe(f).map(libelleFiltre).join(' ou ')))],
        objet,
      });
    }

    /**
     * Attend que Grist renvoie (par onRecords) une ligne qui vient d'être
     * créée. Renvoie false si elle n'arrive pas : elle est alors filtrée.
     */
    async function attendreLigne(id, delaiMax = 2000) {
      for (let attente = 0; attente < delaiMax; attente += 100) {
        if (etat.lignes.some(l => l.id === id)) return true;
        await new Promise(r => setTimeout(r, 100));
      }
      return etat.lignes.some(l => l.id === id);
    }

    return {
      modifiable, pastilles, alerteCoherence, libelleFiltre,
      preparerNouvelle, dessinerAvis, attendreLigne,
    };
  }

  // Seul objet rendu visible au reste de la page.
  window.Edition = { creer, SEUIL_RECHERCHE };
})();
