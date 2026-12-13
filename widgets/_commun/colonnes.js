/* ══════════════════════════════════════════════════════════════
   COLONNES — structure des tables d'un document Grist, commune aux
   widgets (Kanban, Galerie…)
   ══════════════════════════════════════════════════════════════

   Grist décrit chaque table et chaque colonne du document dans deux tables
   internes : _grist_Tables et _grist_Tables_column. On y lit, pour chaque
   colonne : son libellé, son type, si elle est calculée par une formule,
   ses choix et leurs couleurs, la table que vise une référence…

   Ce module les lit UNE fois pour tout le document, puis répond aux
   questions des widgets sans nouvel appel à Grist. Il ne connaît AUCUN nom
   de table ni de colonne.

   UTILISATION (exemple)
     const doc = await Colonnes.lireDocument();
     doc.colonne('Taches', 'Priorite')
       → { colId: 'Priorite', libelle: 'Priorité', type: 'Choice', typeBase: 'Choice',
           formule: false, choix: ['Haute', …], couleurs: { Haute: { fond, texte } }, … }
     doc.colonnes('Taches')                   → toutes les colonnes de la table
     doc.colonneQuiVise('EPICs', 'Projets2')  → 'Projet'
     const ref = await Colonnes.lireReference(doc, 'Taches', 'qui_');
       → { estListe: true, tableVisee: 'Contacts', options: [{ id, nom }…], nom(id), id(nom) }
     const lignes = await Colonnes.lireLignes(doc, 'EPICs');   // comme fetchTable, lu une fois
     await Colonnes.valeurAEcrire(doc, 'Taches', 'EPIC', 'Refonte')  → 12 (numéro à écrire)
     const f = await Colonnes.convertisseur(doc, 'Taches', doc.colonne('Taches', 'EPIC'), table);
     f(table.EPIC[i], i)  → 'Refonte' (valeur de fetchTable → valeur d'onRecords)
     await Colonnes.completerLignes(doc, 'EPICs', lignes)  → lignes d'onRecords + colonnes non associées
     Colonnes.decrireTable(doc, 'EPICs')  → { toutes, filtrables, groupables } (tri, filtres)
     await Colonnes.valeursPossibles('EPICs', ['Projet'])  → toutes les valeurs d'un filtre (#302)

   FRAÎCHEUR : un `doc` est une photo du document à l'instant de sa lecture
   (structure, et tables lues ensuite par lireLignes / lireReference). Pour
   voir les changements faits depuis dans Grist, relire avec lireDocument.

   RÈGLE COMMUNE DE RELECTURE (#234) : Grist ne prévient pas un widget quand
   une colonne change (choix ajouté, couleur, libellé). Chaque widget appelle
   donc documentAJour à chaque envoi de Grist (onRecords) et quand on revient
   dans le widget (surRetour) ; la structure n'est relue que si sa dernière
   lecture date de plus de AGE_MAX (10 s), et le widget ne redessine que si
   elle a changé :
     const { doc, change } = await Colonnes.documentAJour(ETAT.doc);
     ETAT.doc = doc;  if (change) …redessiner…
     Colonnes.surRetour(() => …même chose…);

   BON À SAVOIR : Grist envoie aux widgets (onRecords) les références sous
   leur NOM affiché, mais attend leur NUMÉRO de ligne pour les écrire ;
   lireReference donne la correspondance entre les deux. fetchTable, lui,
  donne le numéro ; le nom est dans la colonne cachée `colAffichage`.
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // Colonnes internes de Grist, jamais montrées à l'utilisateur
  const estInterne = colId => colId === 'manualSort' || colId.startsWith('gristHelper_');

  /**
   * Réglages d'affichage d'une colonne, rangés par Grist dans ses
   * « widgetOptions » (texte JSON) :
   *   choix       : liste ordonnée des choix (colonnes Choix, Choix multiple) ;
   *   couleurs    : { choix: { fond, texte } }, '' quand Grist n'en a pas ;
   *   pourcentage : true pour un nombre affiché en % dans Grist ;
   *   condition   : « condition de liste déroulante » d'une colonne Choix ou
   *                 Référence (ex. choice.Projet == $Projet), sous la forme
   *                 déjà analysée par Grist (un arbre, voir condition.js), ou
   *                 null s'il n'y en a pas (#238).
   */
  function lireOptions(widgetOptions) {
    try {
      const options = JSON.parse(widgetOptions || '{}');
      const couleurs = {};
      Object.entries(options.choiceOptions || {}).forEach(([choix, o]) => {
        if (o.fillColor || o.textColor) couleurs[choix] = { fond: o.fillColor || '', texte: o.textColor || '' };
      });
      return {
        choix:       Array.isArray(options.choices) ? options.choices : [],
        couleurs,
        pourcentage: options.numMode === 'percent',
        condition:   lireCondition(options.dropdownCondition),
      };
    } catch (_) {
      return { choix: [], couleurs: {}, pourcentage: false, condition: null };
    }
  }

  /** Arbre d'une condition de liste déroulante ({ text, parsed }), ou null. */
  function lireCondition(condition) {
    try {
      const p = condition && condition.parsed;
      const arbre = typeof p === 'string' ? JSON.parse(p) : p;
      return Array.isArray(arbre) ? arbre : null;
    } catch (_) {
      return null;   // condition illisible : comme s'il n'y en avait pas
    }
  }

  /**
   * Lit la structure de tout le document (deux appels à Grist).
   * @returns {Promise<Document>} voir la classe Document ci-dessous
   */
  async function lireDocument() {
    const [tables, cols] = await Promise.all([
      grist.docApi.fetchTable('_grist_Tables'),
      grist.docApi.fetchTable('_grist_Tables_column'),
    ]);

    // Numéro interne d'une table → son identifiant (ex. 3 → 'EPICs')
    const nomTable = {};
    tables.id.forEach((n, i) => { nomTable[n] = tables.tableId[i]; });

    // 1. Une fiche par colonne, rangée par table
    const parTable = {};
    cols.id.forEach((_, i) => {
      const table = nomTable[cols.parentId[i]];
      const colId = cols.colId[i];
      if (!table || estInterne(colId)) return;
      const type = String(cols.type[i]);
      const ref  = /^(Ref|RefList):(.+)$/.exec(type);
      // visibleCol : numéro (dans _grist_Tables_column) de la colonne qu'une
      // référence affiche, par exemple « Nom » pour une référence vers EPICs ;
      // 0 = aucune, Grist montre alors le numéro de la ligne.
      const iAffichee = cols.id.indexOf(cols.visibleCol[i]);
      // displayCol : colonne cachée (« gristHelper_Display… ») que Grist tient
      // à jour pour une référence : le nom affiché de chaque ligne visée, déjà
      // calculé. fetchTable la renvoie avec la table (#239).
      const iAffichage = cols.displayCol ? cols.id.indexOf(cols.displayCol[i]) : -1;
      (parTable[table] = parTable[table] || []).push({
        colId,
        table,
        libelle:     cols.label[i] || colId,
        type,                                         // 'Text', 'Ref:EPICs', 'DateTime:Europe/Paris'…
        typeBase:    type.split(':')[0],              // 'Text', 'Ref', 'DateTime'…
        tableVisee:  ref ? ref[2] : null,             // références seulement
        estListe:    Boolean(ref) && ref[1] === 'RefList',
        colAffichee: iAffichee !== -1 ? cols.colId[iAffichee] : null,
        colAffichage: iAffichage !== -1 ? cols.colId[iAffichage] : null,
        // isFormula avec une formule vide = colonne vide, encore modifiable
        formule:     Boolean(cols.isFormula[i]) && Boolean(cols.formula[i]),
        texteFormule: String(cols.formula[i] || ''),
        ...lireOptions(cols.widgetOptions[i]),
        rapportee:   null,                            // complété ci-dessous
      });
    });

    // 2. Colonnes « rapportées » d'une autre table : formule exactement
    //    « $EPIC.Priorite » (menu de Grist « ajouter une colonne depuis la
    //    référence »). Grist les nomme « EPIC_Priorite » ; on retient le
    //    libellé de la référence (via) et celui de la colonne d'origine (attribut).
    const doc = new Document(parTable);
    Object.values(parTable).flat().forEach(c => {
      const m = /^\$(\w+)\.(\w+)$/.exec(c.texteFormule.trim());
      if (!c.formule || !m) return;
      const [, colRef, colSource] = m;
      const reference = doc.colonne(c.table, colRef);
      const source = reference && reference.tableVisee && doc.colonne(reference.tableVisee, colSource);
      // colSource : la colonne d'origine (ses choix et leurs couleurs, #184)
      if (source) c.rapportee = { colRef, via: reference.libelle, attribut: source.libelle, colSource };
    });
    // Pour documentAJour (#234) : heure de la lecture, et « empreinte » de la
    // structure (tout ce qui a été lu, en texte) pour savoir si elle a changé.
    doc.luLe = Date.now();
    doc.empreinte = JSON.stringify(parTable);
    return doc;
  }

  /* ── Relecture de la structure (#234) ─────────────────────────── */

  // Âge au-delà duquel documentAJour relit la structure (en millisecondes) :
  // assez court pour voir vite un changement, assez long pour ne pas relire
  // à chaque envoi quand Grist en enchaîne plusieurs.
  const AGE_MAX = 10000;

  // Lecture en cours : deux demandes simultanées (retour dans le widget et
  // envoi de Grist) n'en font qu'une.
  let _lectureEnCours = null;

  /**
   * Structure à jour : `ancien` s'il a moins de AGE_MAX, sinon une nouvelle
   * lecture. `change` dit si le widget doit redessiner (première lecture, ou
   * structure différente de l'ancienne).
   * Si la relecture échoue alors qu'on avait déjà une structure, on garde
   * l'ancienne (change: false) : mieux vaut des couleurs un peu anciennes
   * qu'un widget sans couleurs. Sans ancienne structure, l'erreur remonte.
   * @param {Document|null} ancien - structure actuelle du widget
   * @returns {Promise<{doc: Document, change: boolean}>}
   */
  async function documentAJour(ancien) {
    if (ancien && Date.now() - ancien.luLe < AGE_MAX) return { doc: ancien, change: false };
    if (!_lectureEnCours) _lectureEnCours = lireDocument().finally(() => { _lectureEnCours = null; });
    try {
      const doc = await _lectureEnCours;
      return { doc, change: !ancien || doc.empreinte !== ancien.empreinte };
    } catch (err) {
      if (!ancien) throw err;
      console.warn('Colonnes – relecture de la structure impossible, ancienne gardée :', err);
      return { doc: ancien, change: false };
    }
  }

  /**
   * Appelle `rappel` quand on revient dans le widget : clic dans son cadre
   * (focus), ou onglet du navigateur de nouveau affiché. C'est le moment
   * typique d'un changement de structure : on modifie une colonne dans Grist,
   * puis on reclique dans le widget. Une erreur du rappel est seulement notée.
   */
  function surRetour(rappel) {
    const lancer = () => Promise.resolve().then(rappel)
      .catch(err => console.warn('Colonnes – relecture au retour impossible :', err));
    window.addEventListener('focus', lancer);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') lancer();
    });
  }

  /** Structure du document lue par lireDocument : on l'interroge sans appel à Grist. */
  class Document {
    constructor(parTable) {
      this._parTable = parTable;
      this._lignes = {};   // tables visées déjà lues par lireReference : { table: promesse }
    }

    /** Identifiants des tables du document qui ont au moins une colonne (ex. ['Projets', 'Images']). */
    tables() { return Object.keys(this._parTable); }

    /** Colonnes de la table (sans les colonnes internes), dans l'ordre de Grist ; [] si inconnue. */
    colonnes(tableId) { return [...(this._parTable[tableId] || [])]; }

    /** Description d'une colonne, ou null si elle n'existe pas. */
    colonne(tableId, colId) {
      return (this._parTable[tableId] || []).find(c => c.colId === colId) || null;
    }

    /** Première colonne de `tableId` qui est une référence simple vers `tableCible`, ou null. */
    colonneQuiVise(tableId, tableCible) {
      const c = (this._parTable[tableId] || []).find(c => c.type === `Ref:${tableCible}`);
      return c ? c.colId : null;
    }
  }

  /**
   * Contenu d'une table, au format de fetchTable ({ id: [...], colonne: [...] }).
   * Lu une seule fois par document : les appels suivants avec le même `doc`
   * reçoivent la même lecture. Pour des données fraîches, relire le document
   * (lireDocument) et passer le nouveau `doc`.
   */
  async function lireLignes(doc, tableId) {
    if (!doc._lignes[tableId]) doc._lignes[tableId] = grist.docApi.fetchTable(tableId);
    try {
      return await doc._lignes[tableId];
    } catch (err) {
      delete doc._lignes[tableId];   // échec (droits…) : un prochain appel réessaiera
      throw err;
    }
  }

  /**
   * Lignes visées par une colonne de référence, avec leur nom affiché.
   * La table visée n'est lue qu'une fois par document (lectures suivantes
   * mémorisées), même si plusieurs colonnes la visent.
   * @returns {Promise<{estListe, tableVisee, options: Array<{id, nom}>, nom, id}|null>}
   *   null si la colonne n'existe pas ou n'est pas une référence.
   *   nom(id) : nom affiché de la ligne n° id ('' si inconnue) ;
   *   id(nom) : numéro de la ligne qui porte ce nom (undefined si aucune).
   */
  async function lireReference(doc, tableId, colId) {
    const c = doc.colonne(tableId, colId);
    if (!c || !c.tableVisee) return null;
    const lignes = await lireLignes(doc, c.tableVisee);
    const options = lignes.id.map((id, i) => ({
      id,
      nom: c.colAffichee ? String(lignes[c.colAffichee][i] ?? '') : String(id),
    }));
    return {
      estListe:   c.estListe,
      tableVisee: c.tableVisee,
      options,
      nom: (id) => (options.find(o => o.id === id) || { nom: '' }).nom,
      id:  (nom) => (options.find(o => o.nom === String(nom)) || {}).id,
    };
  }

  /**
   * Valeur à écrire dans Grist pour une valeur AFFICHÉE (celle d'un filtre :
   * nom d'une référence, texte d'un choix), dans une colonne Choix, Choix
   * multiple, Référence ou Liste de références (#186).
   *   Choix → 'Atelier' ; Choix multiple → ['L', 'Atelier'] ;
   *   Référence → numéro de la ligne qui porte ce nom ; Liste → ['L', numéro].
   * @returns {Promise<*>} undefined si c'est impossible : colonne calculée,
   *   autre type, ou nom introuvable dans la table visée.
   */
  async function valeurAEcrire(doc, tableId, colId, affichee) {
    const c = doc.colonne(tableId, colId);
    if (!c || c.formule) return undefined;
    if (c.typeBase === 'Choice') return affichee;
    if (c.typeBase === 'ChoiceList') return ['L', affichee];
    if (c.typeBase !== 'Ref' && c.typeBase !== 'RefList') return undefined;
    const ref = await lireReference(doc, tableId, colId);
    const id = ref && ref.id(affichee);
    if (!id) return undefined;
    return c.estListe ? ['L', id] : id;
  }

  /* ── Valeurs lues par fetchTable → valeurs affichées ──────────────
     fetchTable donne les valeurs « brutes » : référence sous son NUMÉRO,
     liste encodée ['L', a, b…]. onRecords, lui, donne le NOM affiché et une
     liste simple. convertisseur passe du premier format au second, pour
     qu'un widget puisse afficher une ligne lue par fetchTable comme une
     ligne reçue de Grist (Galerie : colonnes non associées, #239 ; fiche de
     consultation d'un objet lié, #240). */

  /** Liste « encodée » par Grist ['L', a, b…] → [a, b…] ; autre valeur inchangée. */
  function decoderListe(v) {
    return Array.isArray(v) && v[0] === 'L' ? v.slice(1) : v;
  }

  /** Cellule en erreur, telle que la renvoie Grist : ['E', …] ou { name, message }. */
  function estErreur(v) {
    if (Array.isArray(v)) return v[0] === 'E';
    return Boolean(v) && typeof v === 'object' && typeof v.name === 'string' && 'message' in v;
  }

  /**
   * Fonction (valeur brute, rang) → valeur au format d'onRecords, pour la
   * colonne `c` (description de doc.colonne) de la table `tableId`, lue par
   * fetchTable dans `table`. Une référence devient son nom affiché :
   *   1. lu dans la colonne cachée que Grist tient à jour (colAffichage),
   *      si fetchTable l'a renvoyée — rien à lire de plus ;
   *   2. sinon, dans la table visée (lireReference, lue une fois par `doc`).
   * Une cellule en erreur est gardée telle quelle (Pastilles l'affiche « ⚠️ invalide »).
   */
  async function convertisseur(doc, tableId, c, table) {
    const estRef = c.typeBase === 'Ref' || c.typeBase === 'RefList';
    // Une référence qui n'affiche aucune colonne montre son numéro : rien à traduire.
    if (!estRef || !c.colAffichee) return (v) => decoderListe(v);
    const noms = c.colAffichage && table[c.colAffichage];
    if (noms) return (v, i) => (estErreur(v) ? v : decoderListe(noms[i]));
    // Lecture mémorisée avec la structure : un nom changé dans Grist
    // n'apparaît qu'à la prochaine lecture du document.
    const ref = await lireReference(doc, tableId, c.colId);
    const nom = (id) => (id ? ref.nom(id) || String(id) : '');
    return (v) => {
      if (estErreur(v)) return v;
      const brute = decoderListe(v);
      return Array.isArray(brute) ? brute.map(nom) : nom(brute);
    };
  }

  /* ── Lignes d'onRecords complétées, colonnes filtrables ───────────
     Fonctions sorties de la Galerie pour la Liste (#319, étape 2) : un
     widget qui déclare des associations ne reçoit d'onRecords que les
     colonnes associées (#239) ; filtres, tri et attributs ont besoin des
     autres. */

  /**
   * Complète les lignes reçues d'onRecords avec les colonnes NON associées
   * de la table `tableId` (#239). La table est relue (fetchTable donne
   * toutes ses colonnes), puis chaque ligne reçoit, par son numéro, les
   * valeurs qui lui manquent, au format d'onRecords (convertisseur) : le
   * widget ne voit aucune différence.
   * Seules les lignes envoyées par Grist sont complétées : « Sélectionner
   * par » et les filtres de la vue Grist restent respectés.
   * En cas d'échec, les lignes sont rendues telles quelles.
   * @param {Document|null} doc - structure lue par lireDocument (null : rien à faire)
   */
  async function completerLignes(doc, tableId, lignes) {
    if (!doc || !lignes.length) return lignes;
    const recues = new Set(Object.keys(lignes[0]));
    const manquantes = doc.colonnes(tableId).filter(c => !recues.has(c.colId));
    if (!manquantes.length) return lignes;
    try {
      const table = await grist.docApi.fetchTable(tableId);
      const rang = new Map(table.id.map((id, i) => [id, i]));   // numéro de ligne → rang dans la table
      const convertir = {};
      for (const c of manquantes) {
        if (c.colId in table) convertir[c.colId] = await convertisseur(doc, tableId, c, table);
      }
      return lignes.map(ligne => {
        const i = rang.get(ligne.id);
        if (i === undefined) return ligne;
        const complete = { ...ligne };
        Object.entries(convertir).forEach(([colId, f]) => { complete[colId] = f(table[colId][i], i); });
        return complete;
      });
    } catch (err) {
      console.warn('Colonnes – colonnes non associées illisibles :', err);
      return lignes;
    }
  }

  /**
   * Colonnes de la table pour le tri, les filtres et le regroupement (#204,
   * #233), rangées par libellé :
   *   toutes     : { colId, type, label, ref, attribut, source } ;
   *   filtrables : Choix, Choix multiple, Référence, Liste de références
   *                (même règle que le Kanban) ;
   *   groupables : les mêmes, plus les cases à cocher (oui / non).
   * Une colonne « rapportée » d'une autre table ($Projet.Statut) est nommée
   * « Projet › Statut » : elle sert d'attribut à sa référence (#223) ; ref
   * est alors la référence, attribut son libellé court, et source la
   * colonne d'origine (ses choix et couleurs, #184).
   */
  function decrireTable(doc, tableId) {
    const toutes = doc.colonnes(tableId).map(c => {
      const r = c.rapportee;
      const reference = r && doc.colonne(tableId, r.colRef);
      return {
        colId:    c.colId,
        type:     c.type,
        label:    r ? `${r.via} › ${r.attribut}` : c.libelle,
        ref:      r ? r.colRef : null,
        attribut: r ? r.attribut : null,
        source:   reference ? doc.colonne(reference.tableVisee, r.colSource) : null,
      };
    }).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    return {
      toutes,
      filtrables: toutes.filter(c => /^(Choice|ChoiceList|Ref:.+|RefList:.+)$/.test(c.type)),
      groupables: toutes.filter(c => /^(Choice|ChoiceList|Ref:.+|RefList:.+|Bool)$/.test(c.type)),
    };
  }

  /**
   * Toutes les valeurs que peuvent prendre les colonnes d'un filtre (#302),
   * même si aucune ligne ne les porte : les choix déclarés d'une colonne
   * Choix, toutes les lignes de la table visée par une référence. La
   * structure est relue à chaque fois : une ligne ajoutée dans Grist
   * depuis l'ouverture du widget est proposée.
   * @param {string[]} colonnes - colonne(s) du filtre, réunies par « ou » (#281)
   */
  async function valeursPossibles(tableId, colonnes) {
    const doc = await lireDocument();
    const valeurs = [];
    for (const colId of colonnes) {
      const c = doc.colonne(tableId, colId);
      if (!c) continue;
      valeurs.push(...(c.choix || []));
      if (c.tableVisee) {
        const ref = await lireReference(doc, tableId, colId);
        if (ref) valeurs.push(...ref.options.map(o => o.nom));
      }
    }
    return valeurs;
  }

  // Seul objet rendu visible au reste de la page.
  window.Colonnes = {
    lireDocument, lireLignes, lireReference, valeurAEcrire, decoderListe, convertisseur,
    completerLignes, decrireTable, valeursPossibles,
    documentAJour, surRetour, AGE_MAX,
  };
})();
