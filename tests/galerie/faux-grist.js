/* ══════════════════════════════════════════════════════════════
   FAUX GRIST — banc d'essai de la Galerie
   ══════════════════════════════════════════════════════════════

   Le widget appelle `grist.onRecords`, `grist.docApi.fetchTable`… Ici, ces
   fonctions répondent avec des tables INVENTÉES (dépôt public : aucune
   donnée réelle) :
     - EPICs    : la table affichée par la Galerie (4 cartes) ;
     - Projets  : visée par la référence EPICs.Projet ;
     - Taches   : visée par la liste de références EPICs.Taches ; ses
                  colonnes (note, échéance, responsable, pilote…) servent
                  à la fiche de consultation d'un objet lié (#240) ;
     - Personnes : visée par la liste de références EPICs.Redacteurs
                  (14 lignes, plus que le seuil de la recherche, dont deux
                  homonymes : « Personne 02 », numéros 2 et 14).
   Particularité de Redacteurs : le faux Grist la range sous ses NUMÉROS
   (comme le vrai), et non sous ses noms comme les autres références, pour
   vérifier que le widget distingue deux homonymes.
   Comme le vrai Grist :
     - onRecords envoie les références sous leur NOM affiché (et non leur
       numéro), avec l'association des colonnes en second argument ;
     - fetchTable renvoie une table « en colonnes » : { colId: [valeurs…] } ;
     - après une écriture (applyUserActions), les cartes sont renvoyées au
       widget ; une carte créée reçoit un numéro à partir de 100.
   FAUX_GRIST.actions note tout ce que le widget écrit, FAUX_GRIST.options
   les réglages enregistrés (grist.setOption).
   ══════════════════════════════════════════════════════════════ */
(function () {
  // Description des colonnes, une ligne par colonne (numéros de table :
  // 1 EPICs, 2 Projets, 3 Taches). visibleCol = numéro de la colonne
  // qu'affiche une référence (0 = aucune).
  //   id, parentId, colId, type, label, formula, isFormula, widgetOptions, visibleCol
  const choixPriorite = JSON.stringify({
    choices: ['Now', 'Later'],
    // « Now » a une couleur dans Grist, « Later » n'en a pas (→ pastel)
    choiceOptions: { Now: { fillColor: '#FECACA', textColor: '#7F1D1D' } },
  });
  const choixThemes = JSON.stringify({ choices: ['Guide', 'Site', 'Formation'] });
  // Statut d'une tâche : ordre des choix = ordre de tri des objets liés (#184)
  const choixStatut = JSON.stringify({
    choices: ['À faire', 'En cours', 'Fait'],
    choiceOptions: { Fait: { fillColor: '#C6F6D5', textColor: '#22543D' } },
  });
  const colonnes = [
    [1,  1, 'Titre',       'Text',           'Titre',       '',                 false, '', 0],
    [2,  1, 'Description', 'Text',           'Description', '',                 false, '', 0],
    [3,  1, 'Priorite',    'Choice',         'Priorité',    '',                 false, choixPriorite, 0],
    // Colonne calculée sans type déclaré, affichée en pourcentage dans Grist
    [4,  1, 'Avancement',  'Any',            'Avancement',  '$Fait / $Total',   true,  '{"numMode":"percent"}', 0],
    [5,  1, 'Projet',      'Ref:Projets',    'Projet',      '',                 false, '', 20],
    [6,  1, 'Taches',      'RefList:Taches', 'Tâches',      '',                 false, '', 30],
    [7,  1, 'Objectif',    'Text',           'Objectif',    '',                 false, '', 0],
    [8,  1, 'Echeance',    'Date',           'Échéance',    '',                 false, '', 0],
    // Titre calculé par une formule : sert à vérifier la lecture seule
    [9,  1, 'Code',        'Any',            'Code',        '"E" + str($id)',   true,  '', 0],
    [10, 1, 'manualSort',  'ManualSortPos',  'manualSort',  '',                 false, '', 0],
    // Colonne « rapportée » du projet ($Projet.Etat) : attribut de la référence Projet (#204)
    [11, 1, 'Projet_Etat', 'Any',            'Projet_Etat', '$Projet.Etat',     true,  '', 0],
    // Case à cocher : sert au regroupement « ✓ oui » / « ✗ non » (#233)
    [12, 1, 'Urgent',      'Bool',           'Urgent',      '',                 false, '', 0],
    // Choix multiple : sert aux pastilles à cases à cocher (#205, #206)
    [13, 1, 'Themes',      'ChoiceList',     'Thèmes',      '',                 false, choixThemes, 0],
    // Version : chaque version relève d'un projet → cohérence Projet / Version (#205)
    // displayCol 50 : colonne cachée où Grist range le nom affiché de la version (#239)
    [14, 1, 'Version',       'Ref:Versions',     'Version',       '',                 false, '', 40, 50],
    [50, 1, 'gristHelper_Display', 'Any',    'gristHelper_Display', '$Version.Nom', true, '', 0],
    // Statut de chaque tâche, rapporté de la table Taches ($Taches.statut) : attribut des objets liés (#184)
    [15, 1, 'Taches_statut', 'Any',          'Taches_statut', '$Taches.statut', true,  '', 0],
    // Cartes liées de la MÊME table : un clic ouvre leur fiche (#184)
    [16, 1, 'Voir_aussi',  'RefList:EPICs',  'Voir aussi',  '',                 false, '', 1],
    // Couleur des cartes (#241) : nom d'une couleur de la palette, et la même calculée par une formule
    [17, 1, 'Couleur',       'Text',         'Couleur',       '',                 false, '', 0],
    [18, 1, 'Couleur_calc',  'Any',          'Couleur calculée', '"vert"',        true,  '', 0],
    // Image des cartes (#241, étape B) : numéros de pièces jointes (_grist_Attachments)
    [19, 1, 'Image',         'Attachments',  'Image',         '',                 false, '', 0],
    // Liste de références modifiable en pastilles (cases à cocher, recherche à cases)
    [22, 1, 'Redacteurs', 'RefList:Personnes', 'Rédacteurs', '',            false, '', 60],
    [20, 2, 'Nom',         'Text',           'Nom',         '',                 false, '', 0],
    [21, 2, 'Etat',        'Text',           'État',        '',                 false, '', 0],
    [30, 3, 'Nom',         'Text',           'Nom',         '',                 false, '', 0],
    [31, 3, 'statut',      'Choice',         'Statut',      '',                 false, choixStatut, 0],
    // Colonnes d'une tâche, pour sa fiche de consultation (#240) : texte en
    // Markdown, date, deux références (nom lu dans la table visée / dans la
    // colonne cachée de Grist), pourcentage, nombre, pièce jointe (jamais affichée)
    [32, 3, 'Note',        'Text',           'Note',        '',                 false, '', 0],
    [33, 3, 'Echeance',    'Date',           'Échéance',    '',                 false, '', 0],
    [34, 3, 'Responsable', 'Ref:Personnes',  'Responsable', '',                 false, '', 60],
    [35, 3, 'Pilote',      'Ref:Personnes',  'Pilote',      '',                 false, '', 60, 36],
    [36, 3, 'gristHelper_Display2', 'Any',   'gristHelper_Display2', '$Pilote.Nom', true, '', 0],
    [37, 3, 'Avancement',  'Numeric',        'Avancement',  '',                 false, '{"numMode":"percent"}', 0],
    [38, 3, 'Duree',       'Numeric',        'Durée (jours)', '',               false, '', 0],
    [39, 3, 'Fichier',     'Attachments',    'Fichier',     '',                 false, '', 0],
    [40, 4, 'Nom',         'Text',           'Nom',         '',                 false, '', 0],
    [41, 4, 'Projet',      'Ref:Projets',    'Projet',      '',                 false, '', 20],
    [60, 5, 'Nom',         'Text',           'Nom',         '',                 false, '', 0],
  ];
  const meta = {
    _grist_Tables: { id: [1, 2, 3, 4, 5], tableId: ['EPICs', 'Projets', 'Taches', 'Versions', 'Personnes'] },
    // displayCol (10e champ) : 0 si absent, comme une référence sans colonne cachée
    _grist_Tables_column: ['id', 'parentId', 'colId', 'type', 'label', 'formula', 'isFormula', 'widgetOptions', 'visibleCol', 'displayCol']
      .reduce((o, k, i) => (o[k] = colonnes.map(c => c[i] ?? 0), o), {}),
    // Pièces jointes du document (#241) : un PDF, deux images présentes dans
    // ../pieces-jointes, et une image dont le fichier manque (téléchargement en échec)
    _grist_Attachments: {
      id: [1, 2, 3, 4],
      fileName: ['compte-rendu.pdf', 'schema.png', 'photo.jpg', 'perdue.png'],
      fileExt: ['.pdf', '.png', '.jpg', '.png'],
    },
  };
  // Tables visées par les références
  const donnees = {
    Projets: { id: [1, 2], Nom: ['Atelier', 'Vitrine'], Etat: ['Ouvert', 'Fermé'] },
    // Comme fetchTable : références sous leur NUMÉRO, nom du pilote dans la
    // colonne cachée gristHelper_Display2 ; 1er janvier 2026 en secondes.
    // Tâche 1 : tout rempli (Responsable 14 = le second « Personne 02 ») ;
    // tâche 2 : rien d'autre que son statut ; tâche 3 : une note piégée.
    Taches:  { id: [1, 2, 3], Nom: ['Rédiger le guide', 'Relire le guide', 'Copier les pages'],
               statut: ['Fait', 'En cours', 'À faire'],
               Note: ['**Plan** validé\n\n- [x] Introduction', '', '<img src=x onerror="window.PIEGE=1">Texte'],
               Echeance: [1767225600, null, null],
               Responsable: [14, 0, 0],
               Pilote: [3, 0, 0],
               gristHelper_Display2: ['Personne 03', '', ''],
               Avancement: [0.5, null, null],
               Duree: [3, null, null],
               Fichier: [['L', 1], null, null] },
    // Comme fetchTable : une référence sous son NUMÉRO (Version A → Atelier, Version B → Vitrine)
    Versions:  { id: [1, 2], Nom: ['Version A', 'Version B'], Projet: [1, 2] },
    // Personne 01 … Personne 13, puis un homonyme de Personne 02 (numéro 14)
    Personnes: {
      id:  Array.from({ length: 14 }, (_, k) => k + 1),
      Nom: [...Array.from({ length: 13 }, (_, k) => `Personne ${String(k + 1).padStart(2, '0')}`), 'Personne 02'],
    },
  };
  // Colonnes rangées sous leurs numéros (voir l'en-tête)
  const PAR_NUMEROS = new Set(['Redacteurs']);
  /** Numéros → noms (format d'onRecords) pour une colonne rangée sous ses numéros. */
  function nomsDe(col, numeros) {
    if (!Array.isArray(numeros)) return numeros ?? null;
    const t = donnees.Personnes;
    return numeros.map(n => { const i = t.id.indexOf(n); return i === -1 ? n : t.Nom[i]; });
  }

  // Ancien texte du widget Notepad (JSON), à convertir en Markdown
  const NOTEPAD = '{"ops":[{"insert":"Ancien texte "},{"insert":"souligné","attributes":{"underline":true}},{"insert":"\\n"}]}';
  // 1er janvier 2026, en secondes depuis 1970 (format des dates Grist)
  const JANVIER_2026 = 1767225600;

  // Les cartes, telles que Grist les envoie : références sous leur NOM affiché
  let records = [
    { id: 1, Titre: 'Écrire la documentation', Description: '- [ ] Plan\n- [x] Sommaire', Priorite: 'Now',
      Avancement: 0.67, Projet: 'Atelier', Taches: ['Rédiger le guide', 'Relire le guide'],
      Objectif: 'Guide publié', Echeance: JANVIER_2026, Code: 'E1', Projet_Etat: 'Ouvert', Urgent: true,
      Themes: ['Guide'], Version: 'Version A', Taches_statut: ['Fait', 'En cours'], Voir_aussi: [],
      Couleur: ' Rose ', Couleur_calc: 'vert', Image: [1, 2],
      Redacteurs: [14] },   // le SECOND « Personne 02 » (homonyme)
    { id: 2, Titre: 'Préparer la démonstration', Description: NOTEPAD, Priorite: 'Later',
      Avancement: 1, Projet: 'Atelier', Taches: [], Objectif: 'Démonstration jouée', Echeance: null, Code: 'E2',
      Projet_Etat: 'Ouvert', Urgent: false, Themes: null, Version: '', Taches_statut: [], Voir_aussi: ['Carte en erreur'],
      Couleur: '', Couleur_calc: 'vert', Image: [3], Redacteurs: [] },
    { id: 3, Titre: 'Archiver le site', Description: 'Texte simple', Priorite: null,
      Avancement: 0.1, Projet: 'Vitrine', Taches: ['Copier les pages'], Objectif: '', Echeance: null, Code: 'E3',
      Projet_Etat: 'Fermé', Urgent: true, Themes: null, Version: 'Version B', Taches_statut: ['À faire'], Voir_aussi: [],
      Couleur: 'pourpre', Couleur_calc: 'vert', Image: [4], Redacteurs: [1, 3] },
    // Référence vers une ligne qui n'existe pas : cellule en erreur
    { id: 4, Titre: 'Carte en erreur', Description: '', Priorite: null, Avancement: 0,
      Projet: ['E', 'InvalidTypedValue', 'Ref:Projets', 99], Taches: [], Objectif: '', Echeance: null, Code: 'E4',
      Projet_Etat: null, Urgent: false, Themes: null, Version: '', Taches_statut: [], Voir_aussi: [] },
  ];

  // Association des colonnes faite dans le panneau de droite de Grist
  const ASSOCIATION = {
    Titre: 'Titre', Description: 'Description',
    Pastilles: ['Priorite', 'Avancement', 'Projet'],
    ObjetsLies: ['Taches'],
    Contexte: ['Objectif', 'Echeance'],
  };

  const rappels = {};
  let association = { ...ASSOCIATION };
  let prochainNumero = 100;

  /**
   * Envoie les cartes au widget (de nouveaux objets, comme Grist à chaque
   * changement). Comme le vrai Grist (#239) : seulement l'id et les colonnes
   * ASSOCIÉES, même si le widget demande includeColumns 'normal'.
   */
  function envoyer() {
    const associees = new Set(['id', ...Object.values(association).flat().filter(Boolean)]);
    // Une carte créée alors que la vue est filtrée n'est pas renvoyée
    const visibles = records.filter(r => !(window.FAUX_GRIST.masquerCreees && r.id >= 100));
    const envoi = visibles.map(r => Object.fromEntries(Object.entries(r).filter(([col]) => associees.has(col))
      // Comme Grist : une référence part sous son NOM affiché
      .map(([col, v]) => [col, PAR_NUMEROS.has(col) ? nomsDe(col, v) : v])));
    window.FAUX_GRIST.dernierEnvoi = envoi;
    rappels.records(envoi.map(r => ({ ...r })), association);
  }

  /** Lignes visées par une référence ({ id, Nom }) ; EPICs : les cartes elles-mêmes, nommées par leur titre. */
  function tableVisee(nom) {
    if (nom === 'EPICs') return { id: records.map(r => r.id), Nom: records.map(r => r.Titre) };
    return donnees[nom];
  }

  /**
   * Valeurs écrites par le widget → valeurs que Grist lui renverra :
   * une liste « encodée » ['L', a, b] revient [a, b] ; une référence écrite
   * sous son NUMÉRO revient sous son NOM ('' pour 0, la référence vide).
   */
  function commeGristLesRenvoie(champs) {
    return Object.fromEntries(Object.entries(champs).map(([col, v]) => {
      const c = colonnes.find(x => x[1] === 1 && x[2] === col);
      const ref = c && /^Ref(?:List)?:(.+)$/.exec(c[3]);
      if (Array.isArray(v) && v[0] === 'L') v = v.slice(1);
      if (PAR_NUMEROS.has(col)) return [col, v];   // gardée sous ses numéros
      if (ref) {
        const t = tableVisee(ref[1]);
        const nom = (n) => { const i = t.id.indexOf(n); return i === -1 ? n : t.Nom[i]; };
        v = Array.isArray(v) ? v.map(nom) : (v ? nom(v) : '');
      }
      return [col, v];
    }));
  }

  /**
   * Modifie une tâche (#300), rangée au format de fetchTable, donc d'écriture.
   * Comme Grist, met à jour ce qui en dépend : le nom affiché du pilote, et
   * dans les cartes le nom et le statut de la tâche.
   */
  function modifierTache(id, champs) {
    const t = donnees.Taches;
    const i = t.id.indexOf(id);
    if (i === -1) throw new Error('tâche inconnue : ' + id);
    const ancienNom = t.Nom[i];
    Object.entries(champs).forEach(([col, v]) => {
      if (!(col in t)) throw new Error('colonne inconnue : ' + col);
      t[col][i] = v;
    });
    if ('Pilote' in champs) t.gristHelper_Display2[i] = donnees.Personnes.Nom[donnees.Personnes.id.indexOf(champs.Pilote)] || '';
    records = records.map(r => {
      const Taches = (r.Taches || []).map(n => (n === ancienNom ? t.Nom[i] : n));
      return { ...r, Taches, Taches_statut: Taches.map(n => t.statut[t.Nom.indexOf(n)]) };
    });
    return null;
  }

  /** Applique une action Grist aux cartes ; renvoie sa valeur de retour. */
  function appliquer([nom, table, id, champs]) {
    if (table === 'Taches' && nom === 'UpdateRecord') return modifierTache(id, champs);   // objet lié (#300)
    if (table !== 'EPICs') throw new Error('table inattendue : ' + table);
    if (champs && !Array.isArray(id)) champs = commeGristLesRenvoie(champs);
    if (nom === 'AddRecord') {
      const nouveau = { id: prochainNumero++, ...champs };
      records.push(nouveau);
      return nouveau.id;
    }
    if (nom === 'UpdateRecord') {
      records = records.map(r => r.id === id ? { ...r, ...champs } : r);
      return null;
    }
    if (nom === 'BulkUpdateRecord') {
      // id est ici une liste de numéros, champs { colId: [valeurs…] }
      id.forEach((n, i) => {
        const modifs = Object.fromEntries(Object.entries(champs).map(([c, vals]) => [c, vals[i]]));
        records = records.map(r => r.id === n ? { ...r, ...modifs } : r);
      });
      return null;
    }
    throw new Error('action inattendue : ' + nom);
  }

  /**
   * La table des cartes « en colonnes », comme la renvoie fetchTable : TOUTES
   * les colonnes, références sous leur NUMÉRO, listes encodées ['L', …], et la
   * colonne cachée gristHelper_Display (nom affiché de la version).
   */
  function tableEnColonnes() {
    const cles = colonnes.filter(c => c[1] === 1 && !c[2].startsWith('gristHelper_')).map(c => c[2]);
    const t = { id: records.map(r => r.id) };
    cles.forEach(col => { t[col] = records.map(r => commeFetchTable(col, r[col] ?? null)); });
    t.gristHelper_Display = records.map(r => r.Version ?? '');
    return t;
  }

  /** Valeur d'une carte (format d'onRecords) → format de fetchTable. */
  function commeFetchTable(col, v) {
    if (v === null || (Array.isArray(v) && v[0] === 'E')) return v;   // vide ou cellule en erreur
    if (PAR_NUMEROS.has(col)) return ['L', ...v];   // déjà sous ses numéros
    const c = colonnes.find(x => x[1] === 1 && x[2] === col);
    const ref = c && /^Ref(?:List)?:(.+)$/.exec(c[3]);
    if (ref) {
      const t = tableVisee(ref[1]);
      const numero = (nom) => { const i = t.Nom.indexOf(nom); return i === -1 ? 0 : t.id[i]; };
      v = Array.isArray(v) ? v.map(numero) : (v ? numero(v) : 0);
    }
    return Array.isArray(v) ? ['L', ...v] : v;
  }

  window.FAUX_GRIST = {
    actions: [], options: {}, curseur: null,
    masquerCreees: false,   // true : une carte créée n'est pas renvoyée (vue filtrée)
    get records() { return records; },
    // Tables visées par les références : un scénario peut y ajouter des lignes
    donnees,
    // Structure du document (_grist_Tables_column…) : un scénario peut y poser une condition de liste déroulante (#238)
    meta,
    // Tables lues par le widget (fetchTable), dans l'ordre
    lectures: [],
    // Options passées à onRecords (ex. { includeColumns: 'normal' })
    optionsRecords: null,
    // Jetons d'accès aux pièces jointes (#241) : options de chaque demande,
    // et durée de vie des prochains jetons (un scénario peut la raccourcir)
    jetons: [],
    dureeJeton: 5 * 60 * 1000,
    // Table des images collées (#330) : partie commune ../_commun/faux-images.js
    avecImages: true,
  };
  window.grist = {
    ready() {},
    onRecords(f, options) { rappels.records = f; window.FAUX_GRIST.optionsRecords = options || null; },
    onRecord(f) { rappels.record = f; },
    onOptions(f) { rappels.options = f; },
    setOption(cle, valeur) { window.FAUX_GRIST.options[cle] = valeur; return Promise.resolve(); },
    setCursorPos(pos) { window.FAUX_GRIST.curseur = pos; return Promise.resolve(); },
    getTable() { return { getTableId: async () => 'EPICs' }; },
    docApi: {
      getDocName: async () => 'doc-invente',
      // Comme Grist : un jeton temporaire et l'adresse du document ; ici, le
      // dossier ../pieces-jointes, où attachments/<n>/download sont de vrais fichiers
      getAccessToken: async (options) => {
        window.FAUX_GRIST.jetons.push(options || {});
        return {
          token: 'jeton-' + window.FAUX_GRIST.jetons.length,
          baseUrl: new URL('../pieces-jointes/', location.href).href,
          ttlMsecs: window.FAUX_GRIST.dureeJeton,
        };
      },
      fetchTable: async (t) => {
        window.FAUX_GRIST.lectures.push(t);
        if (t === 'EPICs') return tableEnColonnes();
        return meta[t] || donnees[t] || (() => { throw new Error('table ' + t); })();
      },
      applyUserActions: async (actions) => {
        window.FAUX_GRIST.actions.push(actions);
        const retValues = actions.map(appliquer);
        // Comme Grist : les cartes reviennent au widget juste après l'écriture
        setTimeout(envoyer, 50);
        return { retValues };
      },
    },
  };

  /**
   * Appelé par Banc.demarrer : envoie les réglages du widget, puis les cartes.
   *   reglages.colonnes : association à modifier (ex. { Titre: 'Code' }) ;
   *   les autres clés sont les options du widget (ex. modele).
   */
  window.FAUX_GRIST.demarrer = (reglages = {}) => {
    const { colonnes: autre, ...options } = reglages;
    association = { ...ASSOCIATION, ...(autre || {}) };
    rappels.options(options);
    envoyer();
  };
  /** Renvoie les cartes seules, comme Grist après un changement de données (#234). */
  window.FAUX_GRIST.envoyer = () => envoyer();
  /** Rappelle onOptions, comme Grist après chaque setOption (le widget ne doit pas relire ses vues). */
  window.FAUX_GRIST.renvoyerOptions = (options) => rappels.options(options);
  /** Renvoie les cartes avec une autre association (null retire un champ). */
  window.FAUX_GRIST.associer = (autre) => {
    association = Object.fromEntries(Object.entries({ ...ASSOCIATION, ...autre }).filter(([, v]) => v !== null));
    envoyer();
  };
})();
