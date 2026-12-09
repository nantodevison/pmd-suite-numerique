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

   FRAÎCHEUR : un `doc` est une photo du document à l'instant de sa lecture
   (structure, et tables lues ensuite par lireLignes / lireReference). Pour
   voir les changements faits depuis dans Grist, relire avec lireDocument.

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
    return doc;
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

  // Seul objet rendu visible au reste de la page.
  window.Colonnes = { lireDocument, lireLignes, lireReference, valeurAEcrire, decoderListe, convertisseur };
})();
