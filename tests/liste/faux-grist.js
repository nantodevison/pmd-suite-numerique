/* ══════════════════════════════════════════════════════════════
   FAUX GRIST — banc d'essai du widget Liste
   ══════════════════════════════════════════════════════════════

   Le widget appelle `grist.onRecords`, `grist.docApi.fetchTable`… Ici, ces
   fonctions répondent avec des tables INVENTÉES (dépôt public : aucune
   donnée réelle, les liens pointent vers exemple.org) :
     - Documents : la table reliée au widget (7 lignes) ;
     - Projets   : visée par la liste de références Documents.Projets.
   Comme le vrai Grist :
     - onRecords envoie l'id et les colonnes ASSOCIÉES seulement, les
       références sous leur NOM affiché (liste simple de noms) ;
     - fetchTable ne sert ici qu'à lire la structure du document
       (_grist_Tables, _grist_Tables_column).
   FAUX_GRIST.curseur note les lignes où le widget place le curseur de Grist.
   ══════════════════════════════════════════════════════════════ */
(function () {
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
    [3,  1, 'Projets',   'RefList:Projets',  'Projets',   '', false, '', 20],
    [4,  1, 'url',       'Text',             'url',       '', false, '', 0],
    [5,  1, 'Resume',    'Text',             'Résumé',    '', false, '', 0],
    [6,  1, 'manualSort', 'ManualSortPos',   'manualSort', '', false, '', 0],
    [20, 2, 'Titre',     'Text',             'Titre',     '', false, '', 0],
  ];
  const meta = {
    _grist_Tables: { id: [1, 2], tableId: ['Documents', 'Projets'] },
    _grist_Tables_column: ['id', 'parentId', 'colId', 'type', 'label', 'formula', 'isFormula', 'widgetOptions', 'visibleCol', 'displayCol']
      .reduce((o, k, i) => (o[k] = colonnes.map(c => c[i] ?? 0), o), {}),
  };

  // Titre piégé : ni l'image ni le script ne doivent s'exécuter
  const PIEGE_TITRE = 'Document <img src="x" onerror="window.PIEGE=1">';

  // Les lignes, au format d'onRecords (références sous leur nom). L'ordre
  // n'est PAS alphabétique : le widget doit les ranger lui-même.
  const LIGNES = [
    { id: 1, Titre: 'Convention de partenariat', Type: ['Administratif'], Projets: ['Atelier vélo'],
      url: 'https://docs.exemple.org/convention', Resume: 'Version **signée** par les deux parties' },
    // Accent en tête : se range avec les « E »
    { id: 2, Titre: 'Étude de trafic', Type: ['Thématique'], Projets: ['Atelier vélo', 'Vitrine'],
      url: 'docs.exemple.org/etude', Resume: '' },   // adresse sans https:// : pas de 🔗
    // Numéros : « n° 2 » avant « n° 10 »
    { id: 3, Titre: 'Compte rendu n° 10', Type: ['Compte rendu'], Projets: ['Vitrine'], url: '', Resume: '' },
    { id: 4, Titre: 'compte rendu n° 2', Type: ['Compte rendu'], Projets: ['Vitrine'], url: '', Resume: '' },
    { id: 5, Titre: '', Type: [], Projets: [], url: '', Resume: '' },
    // Lien piégé : jamais un lien cliquable
    { id: 6, Titre: PIEGE_TITRE, Type: [], Projets: ['Vitrine'], url: 'javascript:window.PIEGE=2', Resume: '' },
    { id: 7, Titre: 'Annexe technique', Type: ['Thématique', 'Administratif'], Projets: ['Atelier vélo'],
      url: 'http://exemple.org/annexe', Resume: '' },
  ];
  let records = LIGNES.map(r => ({ ...r }));

  // Association des colonnes faite dans le panneau de droite de Grist
  const ASSOCIATION = { Titre: 'Titre', Lien: 'url', Description: 'Resume', Pastilles: ['Type', 'Projets'] };
  const rappels = {};
  let association = { ...ASSOCIATION };

  /** Envoie les lignes au widget : id et colonnes associées seulement. */
  function envoyer() {
    const associees = new Set(['id', ...Object.values(association).flat().filter(Boolean)]);
    const envoi = records.map(r => Object.fromEntries(Object.entries(r)
      .filter(([c]) => associees.has(c))
      .map(([c, v]) => [c, Array.isArray(v) ? [...v] : v])));
    rappels.records(envoi, association);
  }

  window.FAUX_GRIST = {
    curseur: [],    // lignes où le widget a placé le curseur de Grist
    meta,
    get records() { return records; },
  };
  window.grist = {
    ready() {},
    onRecords(f) { rappels.records = f; },
    onRecord(f) { rappels.record = f; },
    onOptions(f) { rappels.options = f; },
    setOption() { return Promise.resolve(); },
    setCursorPos({ rowId }) { window.FAUX_GRIST.curseur.push(rowId); return Promise.resolve(); },
    getTable() { return { getTableId: async () => 'Documents' }; },
    docApi: {
      fetchTable: async (t) => {
        if (meta[t]) return meta[t];
        throw new Error('table inattendue : ' + t);
      },
      applyUserActions: async () => { throw new Error('la Liste n\'écrit rien à cette étape'); },
    },
  };

  /**
   * Appelé par Banc.demarrer : envoie les options du widget, puis les lignes.
   *   reglages.colonnes : association à modifier (null retire un champ).
   */
  window.FAUX_GRIST.demarrer = (reglages = {}) => {
    const { colonnes: autre, ...options } = reglages;
    association = Object.fromEntries(Object.entries({ ...ASSOCIATION, ...(autre || {}) }).filter(([, v]) => v !== null));
    if (rappels.options) rappels.options(options);
    envoyer();
  };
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
