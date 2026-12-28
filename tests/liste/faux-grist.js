/* ══════════════════════════════════════════════════════════════
   FAUX GRIST — banc d'essai du widget Liste
   ══════════════════════════════════════════════════════════════

   Le widget appelle `grist.onRecords`, `grist.docApi.fetchTable`… Ici, ces
   fonctions répondent avec des tables INVENTÉES (dépôt public : aucune
   donnée réelle, les liens pointent vers exemple.org) :
     - Documents : la table reliée au widget (7 lignes), avec une colonne
       Statut jamais associée (filtres et tri de l'étape 2) ;
     - Projets   : visée par la liste de références Documents.Projets ;
       « Observatoire » n'a aucun document (valeur possible grisée, #302).
   Comme le vrai Grist :
     - onRecords envoie l'id et les colonnes ASSOCIÉES seulement, les
       références sous leur NOM affiché (liste simple de noms) ;
     - fetchTable donne les valeurs BRUTES : références sous leur numéro,
       listes encodées ['L', …], nom affiché dans la colonne cachée
       gristHelper_Display (#239).
     - après une écriture (applyUserActions), les lignes sont renvoyées au
       widget ; une ligne créée reçoit un numéro à partir de 100.
   FAUX_GRIST.curseur note les lignes où le widget place le curseur de Grist ;
   FAUX_GRIST.actions, tout ce que le widget écrit dans la table ;
   FAUX_GRIST.options, les options écrites par le widget (grist.setOption).
   ══════════════════════════════════════════════════════════════ */
(function () {
  const choixStatut = JSON.stringify({ choices: ['En cours', 'Validé', 'Archivé'] });
  const choixType = JSON.stringify({
    choices: ['Administratif', 'Thématique', 'Compte rendu'],
    // « Administratif » a une couleur dans Grist, les autres non (→ pastel)
    choiceOptions: { 'Administratif': { fillColor: '#FED7AA', textColor: '#7C2D12' } },
  });
  // Description des colonnes (numéros de table : 1 Documents, 2 Projets)
  //   id, parentId, colId, type, label, formula, isFormula, widgetOptions, visibleCol, displayCol
  const colonnes = [
    [1,  1, 'Titre',     'Text',             'Titre',     '', false, '', 0],
    [2,  1, 'Type',      'ChoiceList',       'Type',      '', false, choixType, 0],
    [3,  1, 'Projets',   'RefList:Projets',  'Projets',   '', false, '', 20, 7],
    [4,  1, 'url',       'Text',             'url',       '', false, '', 0],
    [5,  1, 'Resume',    'Text',             'Résumé',    '', false, '', 0],
    [6,  1, 'manualSort', 'ManualSortPos',   'manualSort', '', false, '', 0],
    [7,  1, 'gristHelper_Display', 'Any',    'gristHelper_Display', '$Projets.Titre', true, '', 0],
    [8,  1, 'Statut',    'Choice',           'Statut',    '', false, choixStatut, 0],
    // Dates, associées seulement par le scénario « dates » (#349)
    [9,  1, 'Quand',     'DateTime:Europe/Paris', 'Quand', '', false, '', 0],
    [10, 1, 'Jour',      'Date',             'Jour',      '', false, '', 0],
    [11, 1, 'Jour_calcule', 'Date',          'Jour calculé', '$Jour', true, '', 0],
    [20, 2, 'Titre',     'Text',             'Titre',     '', false, '', 0],
  ];
  const meta = {
    _grist_Tables: { id: [1, 2], tableId: ['Documents', 'Projets'] },
    _grist_Tables_column: ['id', 'parentId', 'colId', 'type', 'label', 'formula', 'isFormula', 'widgetOptions', 'visibleCol', 'displayCol']
      .reduce((o, k, i) => (o[k] = colonnes.map(c => c[i] ?? 0), o), {}),
  };

  // Titre piégé : ni l'image ni le script ne doivent s'exécuter
  const PIEGE_TITRE = 'Document <img src="x" onerror="window.PIEGE=1">';

  // Les projets (table visée), au format de fetchTable
  const PROJETS = { id: [1, 2, 3], Titre: ['Atelier vélo', 'Vitrine', 'Observatoire'], manualSort: [1, 2, 3] };
  const idProjet = (nom) => PROJETS.id[PROJETS.Titre.indexOf(nom)];

  // Les lignes, au format d'onRecords (références sous leur nom). L'ordre
  // n'est PAS alphabétique : le widget doit les ranger lui-même.
  const LIGNES = [
    { id: 1, Statut: 'Validé', Titre: 'Convention de partenariat', Type: ['Administratif'], Projets: ['Atelier vélo'],
      url: 'https://docs.exemple.org/convention', Resume: 'Version **signée** par les deux parties' },
    // Accent en tête : se range avec les « E »
    { id: 2, Statut: 'En cours', Titre: 'Étude de trafic', Type: ['Thématique'], Projets: ['Atelier vélo', 'Vitrine'],
      url: 'docs.exemple.org/etude', Resume: '' },   // adresse sans https:// : pas de 🔗
    // Numéros : « n° 2 » avant « n° 10 »
    { id: 3, Statut: 'Validé', Titre: 'Compte rendu n° 10', Type: ['Compte rendu'], Projets: ['Vitrine'], url: '', Resume: '' },
    { id: 4, Statut: 'Validé', Titre: 'compte rendu n° 2', Type: ['Compte rendu'], Projets: ['Vitrine'], url: '', Resume: '' },
    { id: 5, Statut: '', Titre: '', Type: [], Projets: [], url: '', Resume: '' },
    // Lien piégé : jamais un lien cliquable
    { id: 6, Statut: 'Archivé', Titre: PIEGE_TITRE, Type: [], Projets: ['Vitrine'], url: 'javascript:window.PIEGE=2', Resume: '' },
    { id: 7, Statut: 'En cours', Titre: 'Annexe technique', Type: ['Thématique', 'Administratif'], Projets: ['Atelier vélo'],
      url: 'http://exemple.org/annexe', Resume: '' },
  ];
  // Dates en secondes, comme dans Grist (heure de Paris : UTC+1 l'hiver, UTC+2
  // l'été). Lignes 1 et 2 : même date, le titre les départage ; 5 à 7 : aucune.
  const secondes = (iso) => Date.parse(iso) / 1000;
  const DATES = {
    1: { Quand: secondes('2026-03-10T09:30:00+01:00'), Jour: secondes('2026-03-10T00:00:00Z') },
    2: { Quand: secondes('2026-03-10T09:30:00+01:00'), Jour: secondes('2026-03-10T00:00:00Z') },
    3: { Quand: secondes('2026-07-02T14:00:00+02:00'), Jour: secondes('2026-07-02T00:00:00Z') },
    4: { Quand: secondes('2025-12-31T23:45:00+01:00'), Jour: secondes('2025-12-31T00:00:00Z') },
  };
  const COLONNES_DATE = ['Quand', 'Jour', 'Jour_calcule'];
  let records = LIGNES.map(r => {
    const { Quand = null, Jour = null } = DATES[r.id] || {};
    return { ...r, Quand, Jour, Jour_calcule: Jour };
  });

  // Association des colonnes faite dans le panneau de droite de Grist
  const ASSOCIATION = { Titre: 'Titre', Lien: 'url', Description: 'Resume', Pastilles: ['Type', 'Projets'] };
  const rappels = {};
  let association = { ...ASSOCIATION };

  /**
   * La table Documents comme la donne fetchTable : une liste par colonne,
   * valeurs brutes (Projets en numéros, nom affiché dans la colonne cachée).
   */
  function tableBrute() {
    const liste = (v) => (v && v.length ? ['L', ...v] : null);
    return {
      id:         records.map(r => r.id),
      Titre:      records.map(r => r.Titre),
      Type:       records.map(r => liste(r.Type)),
      Projets:    records.map(r => liste(r.Projets.map(idProjet))),
      gristHelper_Display: records.map(r => liste(r.Projets)),
      url:        records.map(r => r.url),
      Resume:     records.map(r => r.Resume),
      Statut:     records.map(r => r.Statut),
      ...Object.fromEntries(COLONNES_DATE.map(c => [c, records.map(r => r[c] ?? null)])),
      manualSort: records.map(r => r.id),
    };
  }

  /**
   * Applique une action du widget, au format d'ÉCRITURE de Grist (listes
   * ['L', …], projets en numéros), et renvoie ce que rendrait Grist : le
   * numéro de la ligne créée, ou null. Toute autre action est une erreur.
   */
  function appliquer([action, table, id, champs]) {
    if (table !== 'Documents') throw new Error('écriture inattendue dans ' + table);
    const lus = {};
    Object.entries(champs).forEach(([c, v]) => {
      if (c === 'Projets') lus[c] = (v || []).slice(1).map(n => PROJETS.Titre[PROJETS.id.indexOf(n)]);
      else if (c === 'Type') lus[c] = (v || []).slice(1);
      else lus[c] = v;
    });
    if (action === 'UpdateRecord') {
      records = records.map(r => (r.id === id ? { ...r, ...lus } : r));
      return null;
    }
    if (action !== 'AddRecord') throw new Error('action inattendue : ' + action);
    const nouveau = Math.max(99, ...records.map(r => r.id)) + 1;
    records = [...records, { id: nouveau, Statut: '', Titre: '', Type: [], Projets: [], url: '', Resume: '', ...lus }];
    return nouveau;
  }

  /** Envoie les lignes au widget : id et colonnes associées seulement. */
  function envoyer() {
    const associees = new Set(['id', ...Object.values(association).flat().filter(Boolean)]);
    const envoi = records.map(r => Object.fromEntries(Object.entries(r)
      .filter(([c]) => associees.has(c))
      // Comme Grist : une date associée arrive en objet Date, pas en secondes
      .map(([c, v]) => [c, Array.isArray(v) ? [...v]
        : COLONNES_DATE.includes(c) && typeof v === 'number' ? new Date(v * 1000) : v])));
    rappels.records(envoi, association);
  }

  window.FAUX_GRIST = {
    curseur: [],    // lignes où le widget a placé le curseur de Grist
    actions: [],    // actions écrites par le widget (un tableau par appel)
    refuser: false, // true : la prochaine écriture échoue (droits insuffisants…)
    options: {},    // options écrites par le widget (grist.setOption)
    meta,
    avecImages: true,   // table « Images » : ../_commun/faux-images.js (#349)
    get records() { return records; },
  };
  window.grist = {
    ready() {},
    onRecords(f) { rappels.records = f; },
    onRecord(f) { rappels.record = f; },
    onOptions(f) { rappels.options = f; },
    setOption(cle, valeur) { window.FAUX_GRIST.options[cle] = valeur; return Promise.resolve(); },
    setCursorPos({ rowId }) { window.FAUX_GRIST.curseur.push(rowId); return Promise.resolve(); },
    getTable() { return { getTableId: async () => 'Documents' }; },
    docApi: {
      getDocName: async () => 'doc-invente',
      fetchTable: async (t) => {
        if (meta[t]) return meta[t];
        if (t === 'Documents') return tableBrute();
        if (t === 'Projets') return PROJETS;
        throw new Error('table inattendue : ' + t);
      },
      applyUserActions: async (actions) => {
        if (window.FAUX_GRIST.refuser) { window.FAUX_GRIST.refuser = false; throw new Error('écriture refusée (test)'); }
        window.FAUX_GRIST.actions.push(actions);
        const retValues = actions.map(appliquer);
        setTimeout(envoyer, 50);   // comme Grist : les lignes reviennent juste après
        return { retValues };
      },
    },
  };

  /**
   * Appelé par Banc.demarrer : envoie les options du widget, puis les lignes.
   *   reglages.colonnes : association à modifier (null retire un champ).
   */
  window.FAUX_GRIST.demarrer = (reglages = {}) => {
    const { colonnes: autre, ...options } = reglages;
    association = Object.fromEntries(Object.entries({ ...ASSOCIATION, ...(autre || {}) }).filter(([, v]) => v !== null));
    window.FAUX_GRIST.options = { ...options };
    if (rappels.options) rappels.options(options);
    envoyer();
  };
  /** Grist rappelle onOptions (après un setOption, par exemple). */
  window.FAUX_GRIST.renvoyerOptions = (options) => rappels.options && rappels.options(options);
  /** Renvoie les lignes (comme Grist après un changement fait ailleurs). */
  window.FAUX_GRIST.renvoyer = envoyer;
  /** Modifie une ligne « dans Grist » (sans passer par le widget), puis la renvoie. */
  window.FAUX_GRIST.modifier = (id, champs) => {
    records = records.map(r => r.id === id ? { ...r, ...champs } : r);
    envoyer();
  };
  /** Sélection d'une ligne dans Grist (curseur placé par une autre vue). */
  window.FAUX_GRIST.selectionner = (id) => rappels.record && rappels.record(id ? { id } : null);
})();
