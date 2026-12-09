/* ══════════════════════════════════════════════════════════════
   FAUX GRIST, PARTIE COMMUNE — table des images collées (#312, #330)
   ══════════════════════════════════════════════════════════════

   Ajouté par banc.py juste après le faux-grist.js du widget. Sans effet si
   ce faux Grist ne déclare pas `avecImages: true` dans window.FAUX_GRIST.

   Ce qu'il ajoute, avec des données INVENTÉES (dépôt public) :
     - une table « Images » dans la structure du document (FAUX_GRIST.meta) :
       colonnes Texte Contenu, Source et Remarque ;
     - l'ajout d'une image : applyUserActions([['AddRecord', 'Images', …]])
       range la ligne dans FAUX_GRIST.images (n° de ligne = rang + 1) ; les
       actions sur les autres tables vont au faux Grist du widget ;
     - la lecture REST filtrée des lignes
       (GET …/tables/<table>/records?filter={"id":[…]}&auth=…), comme Grist :
       { records: [{ id, fields: {…} }] }. Aucune requête ne sort du poste ;
     - un jeton d'accès (getAccessToken), si le faux Grist n'en a pas déjà.

   Réglages et relevés pour les scénarios :
     FAUX_GRIST.images         lignes de la table Images
     FAUX_GRIST.lecturesImages lectures REST reçues : { table, ids, jeton }
     FAUX_GRIST.jetons         jetons demandés (options de chaque demande)
     FAUX_GRIST.lectureRefusee code HTTP à renvoyer à la lecture (0 = acceptée)
     FAUX_GRIST.ancrageRefuse  true : l'ajout d'une image échoue
     FAUX_GRIST.lignesRest     facultatif, (table) → lignes d'une autre table
                               lisibles en REST (ou null)
   ══════════════════════════════════════════════════════════════ */
(function () {
  const F = window.FAUX_GRIST;
  if (!F || !F.avecImages) return;

  // ── Structure : une table « Images » de plus ──
  const meta = F.meta;
  const TABLE = 'Images';
  const NUMERO_TABLE = 90;
  if (!meta._grist_Tables.tableId.includes(TABLE)) {
    meta._grist_Tables.id.push(NUMERO_TABLE);
    meta._grist_Tables.tableId.push(TABLE);
    const c = meta._grist_Tables_column;
    [['Contenu', 'Contenu'], ['Source', 'Source'], ['Remarque', 'Remarque']].forEach(([colId, label], k) => {
      const valeurs = { id: 900 + k, parentId: NUMERO_TABLE, colId, type: 'Text', label,
        formula: '', isFormula: false, widgetOptions: '', visibleCol: 0, displayCol: 0 };
      Object.keys(c).forEach(cle => c[cle].push(cle in valeurs ? valeurs[cle] : 0));
    });
  }

  Object.assign(F, {
    images: [], lecturesImages: [], lectureRefusee: 0, ancrageRefuse: false,
  });
  F.jetons = F.jetons || [];

  // ── Ajout d'une image ──
  const docApi = window.grist.docApi;
  const appliquerAutres = docApi.applyUserActions;
  docApi.applyUserActions = async (actions) => {
    if (!actions.every(a => a[1] === TABLE)) return appliquerAutres(actions);
    F.actions.push(actions);
    const retValues = actions.map(([nom, , , champs]) => {
      if (nom !== 'AddRecord') throw new Error('action inattendue sur Images : ' + nom);
      if (F.ancrageRefuse) throw new Error('accès refusé à la table Images');
      F.images.push(champs);
      return F.images.length;
    });
    return { retValues };
  };

  // ── Jeton d'accès (si le faux Grist n'en fournit pas) ──
  // L'adresse du document est une adresse qui n'existe pas (grist.invalid).
  if (!docApi.getAccessToken) {
    docApi.getAccessToken = async (options = {}) => {
      F.jetons.push(options);
      return { token: (options.readOnly ? 'jeton-lecture-' : 'jeton-ecriture-') + F.jetons.length,
        baseUrl: 'https://grist.invalid/api/docs/doc-de-test', ttlMsecs: 5 * 60 * 1000 };
    };
  }

  // ── Lecture REST filtrée ──
  // Reconnue à la fin de son chemin (…/tables/<table>/records), quelle que soit
  // l'adresse du document rendue par le jeton.
  const vraiFetch = window.fetch;
  window.fetch = async (adresse, init = {}) => {
    const url = new URL(String(adresse), location.href);
    const m = /\/tables\/([^/]+)\/records$/.exec(url.pathname);
    if (!m || !url.searchParams.has('filter') || (init.method && init.method !== 'GET')) return vraiFetch(adresse, init);
    const table = decodeURIComponent(m[1]);
    const ids = (JSON.parse(url.searchParams.get('filter') || '{}').id) || [];
    F.lecturesImages.push({ table, ids, jeton: url.searchParams.get('auth') });
    if (F.lectureRefusee) return new Response('refusé', { status: F.lectureRefusee });
    const lignes = table === TABLE ? F.images.map((champs, i) => ({ id: i + 1, ...champs }))
      : (F.lignesRest ? F.lignesRest(table) : null);
    if (!lignes) return new Response(JSON.stringify({ error: 'Table not found' }), { status: 404 });
    const choisies = lignes.filter(l => ids.includes(l.id)).map(({ id, ...fields }) => ({ id, fields }));
    return new Response(JSON.stringify({ records: choisies }), { status: 200 });
  };
})();
