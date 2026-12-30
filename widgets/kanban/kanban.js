/* ══════════════════════════════════════════════════════════════
   KANBAN GRIST — kanban.js v4
   • Vues enregistrées (#196, #214) ; sans vue active, écran « Choisissez une vue » (#350)
   • Mode d'emploi derrière le bouton « ? », ouvert à la première visite (#214)
   • Filtres combinables sur les colonnes Choix et Référence (#195), avec
     les attributs de la référence affichables dans le panneau (#223)
   • Recherche passagère dans toutes les colonnes, et par #numéro (#209)
   • Tri des cartes sur n'importe quelle colonne, enregistré dans la vue (#211)
   • Sans tri choisi, cartes rangées par priorité : haute → moyenne → basse
   • Hauteur cartes fixe (flex-shrink:0)
   • Curseur horizontal natif
   • Un Kanban = un projet, choisi dans ⚙
   ══════════════════════════════════════════════════════════════ */

'use strict';

/* ── État global ─────────────────────────────────────────────── */
const STATE = {
  records:    [],
  columns:    [],
  selectedId: null,

  mapping: {
    titre:       '',
    statut:      '',
    description: '',
    priorite:    '',
    assigne:     '',
    date:        '',
    epic:        '',
    projet:      '',
    bloqueePar:  '',   // liens entre cartes (#183), voir la section 8 bis
    bloque:      '',
  },

  columnOrder: [],
  // activeView et vues : lus dans le registre des vues (VUES), voir plus bas

  // Filtres combinables (#195) : liste de conditions { col, op, valeurs },
  // voir la section 3. Non mémorisés : ce sera le rôle des vues (#196).
  filters: [],
  // Colonnes proposées dans les filtres : [{ colId, label, type }]
  colonnesFiltrables: [],
  // Tri des cartes (#211) : critères [{ col, sens: 'asc' | 'desc' }], du plus
  // important au moins important ; [] = tri par défaut (priorité). Enregistré
  // dans la vue, comme les filtres (voir la section 3 bis).
  tri: [],
  // Colonnes proposées dans le tri : toutes celles de la table [{ colId, label, type }]
  colonnesTriables: [],
  // Type et choix déclarés de chaque colonne, pour comparer : { colId: { type, choix } }
  infosColonnes: {},
  // Choix déclarés des colonnes Choix / Choix multiple : { colId: [choix…] }
  choix: {},

  // Recherche (#209) : texte saisi dans 🔍. Passagère : elle s'ajoute aux
  // filtres mais n'est enregistrée nulle part (ni vue, ni document, ni
  // navigateur). Règle commune dans ../_commun/recherche.js.
  recherche: '',

  // Vrai une fois les vues lues à l'ouverture (voir grist.onOptions)
  optionsChargees: false,

  // Vrai quand le tableau peut être dessiné sans se tromper : vues, projets et
  // identité lus (#369). Avant, on affiche « Chargement… » : sans la liste des
  // projets, on montrerait les cartes de TOUS les projets.
  pret: false,
  vuesLues: false,
  // Vrai si la liste des projets n'a pas pu être lue (voir assurerReferences)
  projetIllisible: false,

  // Dessin des cartes : 'kanban' (colonnes) ou 'schema' (enchaînement, #311).
  // Retenu nulle part : le widget s'ouvre toujours en colonnes.
  affichage: 'kanban',

  drag: { cardId: null, fromStatut: null, placeholder: null },
  colDrag: { statut: null },

  // ✅ Projet du Kanban : numéro de la ligne du projet choisi dans ⚙
  // (un Kanban = un projet). null tant qu'aucun projet n'est choisi.
  projetKanban: null,

  // Équipe projet (#148) : personnes proposées dans « Assigné à », choisies
  // dans ⚙. { table: table visée par « Assigné à », ids: [numéros de ligne] },
  // ou null tant qu'aucune équipe n'est choisie.
  equipe: null,
  // Rubrique « Équipe projet » de ⚙ en cours de modification :
  // référence affichée, numéros cochés, ordre des lignes (figé à l'ouverture)
  equipePanneau: { ref: null, cochees: new Set(), ordre: [] },

  // « Qui suis-je ? » (#202) : numéro de la ligne de la personne déclarée dans
  // la table visée par « Assigné à », retenu par le navigateur ; null sinon.
  moi: null,

  // Classes de statut (#183), réglées dans ⚙ : { statut: 'afaire' | 'encours'
  // | 'termine' | 'autre' }. Un statut absent reçoit la classe devinée par
  // Liens.devinerClasse. Servent aux badges ⛔ / ➡️ des cartes.
  classesStatut: {},

  // Couleurs des statuts (#212), réglées dans ⚙ : { statut: rang dans
  // PASTEL_PALETTE }. Un statut absent reçoit la couleur de sa position
  // (voir rangCouleur).
  couleursStatut: {},

  // Table des images collées dans la description (#330), réglée dans ⚙ :
  // null = table « Images » si elle existe, false = « Aucune », sinon
  // { table, colContenu, colSource }. Voir ../_commun/images.js.
  images: null,
};

/* ── Constantes ─────────────────────────────────────────────── */
const SELECT_IDS = {
  titre:       'col-titre',
  statut:      'col-statut',
  description: 'col-description',
  priorite:    'col-priorite',
  assigne:     'col-assigne',
  date:        'col-date',
  epic:        'col-epic',
  projet:      'col-projet',
  bloqueePar:  'col-bloquee-par',
  bloque:      'col-bloque',
};

/* Association proposée par défaut : colonnes de la table Taches de l'espace
   gestion de projets. Une colonne absente de la table est ignorée (voir
   oublierColonnesAbsentes). */
const PREREGLAGE_MAPPING = {
  titre:'Nom', statut:'statut', description:'Description',
  priorite:'Priorite', assigne:'qui_', date:'date_cible',
  epic:'EPIC', projet:'Projet',
  bloqueePar:'Bloquee_par', bloque:'Bloque',
};

const PROP_ICONS  = { statut:'📋', description:'📝', priorite:'🚦', assigne:'👤', date:'📅', epic:'🏷️' };
const PROP_LABELS = { statut:'Statut', description:'Description', priorite:'Priorité', assigne:'Assigné à', date:'Échéance', epic:'EPIC' };

/* Palette pastel : fond de colonne, accent (bordure, progression), titre.
   Une couleur de statut réglée dans ⚙ est enregistrée par son rang dans
   cette liste (#212) : ne pas changer l'ordre, seulement ajouter à la fin. */
const PASTEL_PALETTE = [
  { bg:'#dbeafe', accent:'#60a5fa', text:'#1d4ed8' },
  { bg:'#dcfce7', accent:'#4ade80', text:'#15803d' },
  { bg:'#fce7f3', accent:'#f472b6', text:'#be185d' },
  { bg:'#fef9c3', accent:'#facc15', text:'#a16207' },
  { bg:'#ede9fe', accent:'#a78bfa', text:'#6d28d9' },
  { bg:'#cffafe', accent:'#22d3ee', text:'#0e7490' },
  { bg:'#ffedd5', accent:'#fb923c', text:'#c2410c' },
  { bg:'#f1f5f9', accent:'#94a3b8', text:'#475569' },
];

/* Ordre de priorité pour le tri */
const PRIO_ORDER = { haute:0, high:0, urgent:0, critique:0, moyen:1, medium:1, normal:1, bas:2, low:2, faible:2 };

function getPrioRank(val) {
  if (!val) return 9;
  const v = String(val).toLowerCase().trim();
  for (const [k, rank] of Object.entries(PRIO_ORDER)) {
    if (v.includes(k)) return rank;
  }
  return 9;
}

/* Registre des vues enregistrées (#196, #202, #214), commun aux widgets :
   voir ../_commun/vues.js. Le Kanban lui fournit ses clés de mémoire (les
   mêmes qu'avant #231 : personne ne perd ses vues perso), son contexte (le
   projet du Kanban) et le champ propre à ses vues : `colonnes`, la liste
   ordonnée des statuts affichés, ou null pour tous les statuts présents.
   VUE_DEFAUT est l'état « sans vue » (#350) : ni filtre ni tri, pas d'onglet. */
const VUES = Vues.creer({
  cle: (nom) => cleMemoire(nom),
  contexte: () => STATE.projetKanban,
  prevenir: (message, duree) => showToast(message, duree),
  defaut: { colonnes: null },
});
const DEFAUT = Vues.DEFAUT;
const VUE_DEFAUT = VUES.VUE_DEFAUT;
// Lecture seule, pour le reste du code et les bancs d'essai :
//   STATE.vues : toutes les vues (partagées, même d'un autre projet, puis perso) ;
//   STATE.activeView : identifiant de la vue active.
Object.defineProperty(STATE, 'vues', { get: () => VUES.toutes() });
Object.defineProperty(STATE, 'activeView', { get: () => VUES.activeId() });

/* Adresse du mode d'emploi complet (README du widget sur GitHub) */
const URL_AIDE = 'https://github.com/nantodevison/pmd-suite-numerique/blob/master/widgets/kanban/README.md';

let _tableName = null;

/* ── Correctif références ──────────────────────────────────────
   Grist envoie au widget les colonnes de référence (EPIC, qui_) sous leur
   forme AFFICHÉE (des noms), mais attend en écriture leur forme STOCKÉE
   (des numéros de ligne). REFS mémorise, pour chaque champ de référence
   associé, la correspondance numéro ↔ nom :
     REFS.epic    = { estListe: false, tableVisee: 'EPICs',    options: [{id, nom}, …] }
     REFS.assigne = { estListe: true,  tableVisee: 'Contacts', options: [{id, nom}, …] }
     REFS.projet  = { estListe: false, tableVisee: 'Projets2', options: [{id, nom}, …] }
   Pour les EPICs, chaque option porte en plus le numéro de son projet
   (projetId), afin de ne proposer que les EPICs du projet du Kanban.
   Il vaut null si le champ n'est pas associé ou n'est pas une référence. */
const REFS = { epic: null, assigne: null, projet: null };

/* Structure du document Grist (libellés, types, choix et couleurs des
   colonnes…), lue par ../_commun/colonnes.js. Relue à chaque appel de
   assurerReferences (ouverture, ⚙ Appliquer, ouverture d'une fiche ou de
   « Nouvelle carte ») : un EPIC ou une colonne ajoutés dans Grist entre-temps
   y apparaissent. null si la lecture a échoué. */
let DOC = null;

/* ══════════════════════════════════════════════════════════════
   1. INITIALISATION GRIST
   ══════════════════════════════════════════════════════════════ */

grist.ready({ requiredAccess: 'full' });

// ✅ Correctif : récupérer le nom réel de la table liée au widget.
// Sans cela, getTableName() retombe sur 'Taches' et les écritures partent
// dans la table Taches même quand le widget affiche une autre table.
// On garde la « promesse » pour pouvoir attendre ce nom avant de lire les références.
const _tableNamePret = (async () => {
  try {
    _tableName = await grist.getTable().getTableId();
  } catch (err) {
    console.warn('Kanban – nom de table introuvable, repli sur « Taches »:', err);
  }
})();

// Identifiant du document Grist : sert à distinguer, dans la mémoire du
// navigateur, les Kanban de documents différents (voir cleMemoire).
let _docName = null;
const _docNamePret = (async () => {
  try {
    _docName = await grist.docApi.getDocName();
  } catch (err) {
    console.warn('Kanban – identifiant du document introuvable :', err);
  }
})();

// Toutes les colonnes de la table (#226), y compris celles masquées dans la
// section du widget : par défaut (« shown »), Grist n'envoie que les colonnes
// visibles. Or les listes du Kanban (tri, filtres, attributs « Afficher »)
// sont construites à partir de toutes les colonnes de la table : une colonne
// masquée y était proposée sans jamais avoir de valeur.
grist.onRecords((records, _mappings, tableId) => {
  if (tableId) _tableName = tableId;
  STATE.records = records;

  if (records.length > 0 && STATE.columns.length === 0) {
    STATE.columns = Object.keys(records[0]).filter(k => k !== 'id');
    oublierColonnesAbsentes();
    populateSelects();
    loadSavedMapping();
  }

  renderBoard();

  // Les liens (#183) sont relus à chaque changement : ceux des cartes liées,
  // et leurs statuts, ont pu changer. Puis on redessine les badges ⛔ / ➡️ du
  // tableau et, si elle est ouverte et non modifiée, la fiche.
  // (Sans colonnes de liens, chargerLiens ne fait rien et le tableau est déjà à jour.)
  chargerLiens().then(() => {
    if (liensAssocies()) renderBoard();
    FICHE.rafraichir();
  });

  // Structure du document relue si elle date de plus de 10 s (#234)
  structureAJour().catch(err => console.warn('Kanban – relecture de la structure impossible :', err));
}, { includeColumns: 'normal' });

// Retour dans le Kanban (clic dans son cadre, onglet réaffiché) : une colonne
// a pu changer dans Grist entre-temps (#234).
Colonnes.surRetour(structureAJour);

grist.onRecord((record) => {
  STATE.selectedId = record ? record.id : null;
  document.querySelectorAll('.card, .ench-carte').forEach(el => {
    el.classList.toggle('selected', Number(el.dataset.id) === STATE.selectedId);
  });
});

grist.onOptions(async (options) => {
  Object.assign(STATE.mapping, PREREGLAGE_MAPPING);
  if (options && options.mapping) Object.assign(STATE.mapping, options.mapping);
  // Le millésime, propre à l'Observatoire, a été retiré (#147) : on oublie
  // l'association qu'un ancien réglage aurait gardée.
  delete STATE.mapping.millesime;
  oublierColonnesAbsentes();
  syncSelectsToMapping();
  if (options && options.columnOrder)  STATE.columnOrder = options.columnOrder;
  // ✅ Projet du Kanban mémorisé dans les options du widget
  STATE.projetKanban = (options && options.projetKanban) ? Number(options.projetKanban) : null;
  // ✅ Équipe projet (#148), mémorisée elle aussi dans les options du widget
  STATE.equipe = (options && options.equipe) || null;
  // Classes de statut (#183), elles aussi dans les options du widget
  STATE.classesStatut = (options && options.classesStatut) || {};
  // Couleurs des statuts (#212), de même
  STATE.couleursStatut = (options && options.couleursStatut) || {};
  // Table des images (#330), de même ; réglage nettoyé par le code commun
  STATE.images = Images.lireOption(options && options.images);
  // Vue active et vues enregistrées (#196) : lues à l'ouverture seulement.
  // Grist rappelle onOptions après chaque setOption, parfois dans le désordre :
  // relire ces options ramènerait un état périmé (vue tout juste créée absente,
  // filtres en cours de modification perdus). Le widget étant seul à les
  // écrire, sa copie en mémoire fait foi.
  if (!STATE.optionsChargees) {
    // Marqué tout de suite : onOptions peut être rappelé pendant l'attente ci-dessous
    STATE.optionsChargees = true;
    // Onglet d'ouverture (#202) : celui mémorisé par ce navigateur, sinon
    // l'ancien réglage commun du document (options.activeView, qui n'est plus
    // écrit), sinon aucun. Une vue supprimée entre-temps, ou un ancien
    // onglet codé en dur (taches, standardiser, lineariser, retirés en #197),
    // est ignorée. La clé de mémoire dépend du document et de la table : on
    // attend de les connaître.
    await Promise.all([_docNamePret, _tableNamePret]);
    // Vues partagées (options du widget), puis vues perso de ce navigateur
    VUES.charger(options && options.vues, options && options.activeView);
    chargerFiltresDeLaVue();
    STATE.vuesLues = true;
  }
  renderBoard();   // « Chargement… » à l'ouverture (#369), le tableau ensuite
  await chargerPuisDessiner();
  if (STATE.pret) ouvrirAideSiPremiereVisite();
});

/**
 * Lit les noms des projets et des EPICs, nécessaires pour filtrer les cartes,
 * puis l'identité (« Qui suis-je ? », qui dépend de la table des personnes),
 * et dessine le tableau. Sert à l'ouverture et au bouton « Réessayer ».
 */
async function chargerPuisDessiner() {
  try {
    await assurerReferences();
    await chargerColonnesFiltrables();
    await chargerMoi();
  } catch (err) {
    // On dessine quand même : mieux vaut un tableau incomplet que « Chargement… » sans fin
    console.error('Kanban – chargement incomplet :', err);
  }
  // onOptions peut être rappelé pendant que le premier appel attend encore
  // les vues : dans ce cas, c'est le premier appel qui dessinera.
  if (STATE.vuesLues) STATE.pret = true;
  renderBoard();
}

/* ══════════════════════════════════════════════════════════════
   2. CONFIG
   ══════════════════════════════════════════════════════════════ */

function populateSelects() {
  Object.entries(SELECT_IDS).forEach(([key, selectId]) => {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    while (sel.options.length > 1) sel.remove(1);
    STATE.columns.forEach(col => {
      const opt = document.createElement('option');
      opt.value = col; opt.textContent = col;
      sel.appendChild(opt);
    });
  });
}

function syncSelectsToMapping() {
  Object.entries(SELECT_IDS).forEach(([key, selectId]) => {
    const sel = document.getElementById(selectId);
    if (sel && STATE.mapping[key]) sel.value = STATE.mapping[key];
  });
}

function loadSavedMapping() { syncSelectsToMapping(); }

/**
 * Oublie les colonnes associées qui n'existent pas dans la table : préréglage
 * pensé pour un autre document, ou colonne renommée depuis. Sans cela, le
 * widget proposerait ces champs à la création d'une carte et Grist refuserait
 * l'écriture. Rien n'est fait tant que les colonnes ne sont pas connues
 * (table vide, ou données pas encore reçues).
 */
function oublierColonnesAbsentes() {
  if (STATE.columns.length === 0) return;
  Object.keys(STATE.mapping).forEach(key => {
    if (STATE.mapping[key] && !STATE.columns.includes(STATE.mapping[key])) STATE.mapping[key] = '';
  });
}
/* ── Fenêtre ⚙ (#210) ───────────────────────────────────────────
   Cinq étapes en onglets (../_commun/fenetre.js) : ① Projet, ② Colonnes,
   ③ Statuts, ④ Équipe, ⑤ Images (#330, onglet commun de
   ../_commun/images.js). Chaque onglet affiche son état : ✓ réglé, ⚠️ à
   faire, ℹ️ à savoir. Les états sont calculés d'après ce qui est affiché
   dans la fenêtre, avant même « Appliquer ». */
let fenetreConfig = null;

const valeurConfig = (id) => document.getElementById(id)?.value || '';

function etatProjet() {
  if (!valeurConfig('col-projet')) return { etat: 'info', aide: 'Pas de Champ Projet : toutes les cartes de la table sont affichées' };
  if (!valeurConfig('col-projet-kanban')) return { etat: 'alerte', aide: 'Choisissez le projet du Kanban' };
  return { etat: 'ok', aide: 'Projet choisi' };
}

function etatColonnes() {
  if (!valeurConfig('col-titre') || !valeurConfig('col-statut')) return { etat: 'alerte', aide: 'Titre et Statut sont obligatoires' };
  return { etat: 'ok', aide: 'Colonnes obligatoires associées' };
}

function etatStatuts() {
  const lignes = document.querySelectorAll('#classes-liste .classe-ligne');
  if (!lignes.length) return { etat: 'alerte', aide: 'Aucun statut : associez la colonne Statut (②)' };
  if (document.querySelector('#classes-liste .classe-devinee')) {
    return { etat: 'alerte', aide: 'Classes proposées d\'après le libellé (en italique) : vérifiez-les puis appliquez' };
  }
  return { etat: 'ok', aide: 'Statuts réglés' };
}

function etatEquipe() {
  if (!STATE.equipePanneau || !STATE.equipePanneau.ref) return { etat: 'info', aide: '« Assigné à » n\'est pas une colonne Référence : pas d\'équipe à choisir' };
  if (!STATE.equipePanneau.cochees.size) return { etat: 'info', aide: 'Personne de coché : toute la table est proposée' };
  return { etat: 'ok', aide: 'Équipe choisie' };
}

/* Onglet ⑤ Images (#330) : commun aux widgets, construit par ../_commun/images.js.
   Créé avec la fenêtre ⚙ (voir creerFenetreConfig). */
let ongletImages = null;

/** Crée la fenêtre ⚙ à partir des quatre sections de index.html et de
    l'onglet commun des images (une fois, au chargement). */
function creerFenetreConfig() {
  const section = (id) => document.getElementById(id);
  ongletImages = Images.creerOnglet({
    doc: () => DOC,
    surChangement: () => fenetreConfig.majEtats(),
  });
  fenetreConfig = Fenetre.creer({
    titre: '⚙️ Configuration du Kanban',
    onglets: [
      { id: 'projet',   libelle: '① Projet',      contenu: section('config-projet'),   etat: etatProjet },
      { id: 'colonnes', libelle: '② Colonnes',    contenu: section('config-colonnes'), etat: etatColonnes },
      { id: 'statuts',  libelle: '③ Statuts',     contenu: section('config-statuts'),  etat: etatStatuts },
      { id: 'equipe',   libelle: '④ Équipe projet', contenu: section('config-equipe'), etat: etatEquipe },
      // Facultatif : sans table des images, on ne peut pas coller d'image
      { id: 'images',   libelle: '⑤ Images',    contenu: ongletImages.contenu, etat: ongletImages.etat },
    ],
    actions: [
      { libelle: 'Annuler', classe: 'btn-ghost', fermer: true },
      { libelle: '✓ Appliquer', classe: 'btn-primary', surClic: saveConfig },
    ],
  });
}

function openConfig()  {
  populateSelects(); syncSelectsToMapping();
  STATE.configRefProjet = REFS.projet; // projets visés par le Champ Projet affiché (#210)
  remplirChoixProjet(REFS.projet); // ✅ liste « Projet du Kanban »
  remplirClasses();                // rubrique « Statuts » (#183, #212)
  preparerEquipe(REFS.assigne);    // ✅ rubrique « Équipe projet »
  ongletImages.charger(STATE.images); // table des images (#330)
  fenetreConfig.ouvrir();         // sur la première étape ⚠️, sinon la première
}

/* ✅ Remplit la liste « Projet du Kanban » du panneau ⚙ à partir des projets
   visés par la colonne « Champ Projet » (ref = REFS.projet, ou null). */
function remplirChoixProjet(ref) {
  const sel = document.getElementById('col-projet-kanban');
  if (!sel) return;
  sel.innerHTML = '<option value="">— choisir —</option>';
  sel.disabled = !ref;
  if (!ref) return;
  [...ref.options]
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
    .forEach(o => {
      const opt = document.createElement('option');
      opt.value = String(o.id); opt.textContent = o.nom || `(ligne ${o.id})`;
      sel.appendChild(opt);
    });
  sel.value = STATE.projetKanban ? String(STATE.projetKanban) : '';
}

async function saveConfig() {
  Object.entries(SELECT_IDS).forEach(([key, selectId]) => {
    const sel = document.getElementById(selectId);
    STATE.mapping[key] = sel ? sel.value : '';
  });
  if (!STATE.mapping.titre || !STATE.mapping.statut) {
    fenetreConfig.afficherOnglet('colonnes');
    showToast('⚠️ Titre et Statut sont obligatoires.', 3000); return;
  }
  // ✅ Projet du Kanban : mémorisé dans les options du widget
  const selProjet = document.getElementById('col-projet-kanban');
  STATE.projetKanban = (selProjet && selProjet.value) ? Number(selProjet.value) : null;
  // ✅ Équipe projet : gardée avec le nom de la table visée. Si « Assigné à »
  // n'est pas une référence, on ne touche pas à l'équipe déjà enregistrée.
  const { ref, cochees } = STATE.equipePanneau;
  if (ref) STATE.equipe = { table: ref.tableVisee, ids: [...cochees] };
  // Classes de statut (#183) : toutes celles affichées, devinées comprises,
  // pour qu'un réglage vu dans ⚙ ne change plus ensuite
  document.querySelectorAll('#classes-liste select').forEach(sel => {
    STATE.classesStatut[sel.dataset.statut] = sel.value;
  });
  // Couleurs des statuts (#212) : de même, toutes celles affichées
  document.querySelectorAll('#classes-liste .classe-ligne').forEach(ligne => {
    STATE.couleursStatut[ligne.dataset.statut] = Number(ligne.dataset.couleur);
  });
  // Table des images (#330) : écrite seulement si elle a changé
  const images = ongletImages.valeur();
  const imagesChangees = JSON.stringify(images) !== JSON.stringify(STATE.images);
  STATE.images = images;
  grist.setOption('mapping', STATE.mapping).catch(() => {});
  if (imagesChangees) grist.setOption('images', STATE.images).catch(() => {});
  grist.setOption('projetKanban', STATE.projetKanban).catch(() => {});
  grist.setOption('equipe', STATE.equipe).catch(() => {});
  grist.setOption('classesStatut', STATE.classesStatut).catch(() => {});
  grist.setOption('couleursStatut', STATE.couleursStatut).catch(() => {});
  fenetreConfig.fermer({ forcer: true });   // appliqué : rien à confirmer
  await assurerReferences(); // l'association des colonnes a pu changer
  await chargerMoi();        // … et avec elle la table des personnes
  await chargerLiens();      // … et les colonnes de liens (badges ⛔ / ➡️)
  // Les vues personnelles sont propres au projet : on relit celles du projet choisi
  if (VUES.relirePerso()) chargerFiltresDeLaVue();   // vue active disparue
  renderBoard();
  // Rien n'est encore dans le document : les options du widget n'y sont
  // gardées qu'après « Enregistrer » de Grist (même message que les autres widgets, #249)
  Messages.reglagesAppliques();
}

/* ── Classes et couleurs de statut (#183, #212) ─────────────────
   Chaque statut est rangé dans une classe (À faire, En cours, Terminé,
   Autre) : c'est ce qui dit au widget qu'une carte bloquante est finie, sans
   écrire aucun statut en dur. La classe proposée par défaut est devinée
   d'après le libellé (voir Liens.devinerClasse).
   Chaque statut a aussi sa couleur, choisie parmi les pastels du Kanban ;
   par défaut, celle de sa position (voir rangCouleur). Classe et couleur
   affichées sont retenues ensemble à « Appliquer ». */

/** Pastilles de couleur d'une ligne de statut ; le choix est noté sur la ligne. */
function choixCouleur(ligne, rang) {
  const groupe = document.createElement('span');
  groupe.className = 'couleurs-statut';
  PASTEL_PALETTE.forEach((palette, i) => {
    const pastille = document.createElement('button');
    pastille.type = 'button';
    pastille.className = 'couleur-pastille';
    pastille.style.background = palette.bg;
    pastille.style.borderColor = palette.accent;
    pastille.title = 'Couleur de la colonne';
    pastille.addEventListener('click', () => {
      marquer(i);
      // Un bouton ne déclenche pas « change » : on le signale à la fenêtre ⚙
      ligne.dispatchEvent(new Event('change', { bubbles: true }));
    });
    groupe.appendChild(pastille);
  });
  function marquer(i) {
    ligne.dataset.couleur = String(i);
    [...groupe.children].forEach((p, j) => p.setAttribute('aria-pressed', String(j === i)));
  }
  marquer(rang);
  return groupe;
}

/**
 * Cartes du projet choisi dans ⚙, avant même « Appliquer » (#210) : d'après
 * le Champ Projet et le Projet du Kanban affichés. Toutes, si aucun projet.
 */
function cartesDuProjetAffiche() {
  const colProjet = document.getElementById('col-projet')?.value;
  const id = Number(document.getElementById('col-projet-kanban')?.value);
  const ref = STATE.configRefProjet;
  if (!colProjet || !id || !ref) return STATE.records;
  const option = ref.options.find(o => o.id === id);
  const nom = option ? option.nom : '';
  return STATE.records.filter(r => String(r[colProjet] ?? '') === nom);
}

/**
 * (Re)dessine la rubrique : une ligne par statut, avec sa couleur et sa classe.
 * Les statuts sont ceux de la colonne Statut et du projet affichés dans ⚙
 * (#210) : changer l'un ou l'autre redessine aussitôt la liste.
 *   garderSaisie : true pour reprendre les couleurs et classes déjà changées
 *                  dans ⚙ (pas encore appliquées) des statuts toujours présents
 */
function remplirClasses(garderSaisie = false) {
  const liste = document.getElementById('classes-liste');
  if (!liste) return;
  const saisie = {};   // { statut: { couleur, classe, devinee } } en cours dans ⚙
  if (garderSaisie) {
    liste.querySelectorAll('.classe-ligne').forEach(l => {
      saisie[l.dataset.statut] = {
        couleur: Number(l.dataset.couleur),
        classe: l.querySelector('select').value,
        devinee: l.classList.contains('classe-devinee'),
      };
    });
  }
  liste.innerHTML = '';
  const colStatut = document.getElementById('col-statut')?.value || STATE.mapping.statut;
  const statuts = statutsDeColonne(colStatut, cartesDuProjetAffiche());
  if (statuts.length === 0) {
    liste.innerHTML = '<div class="filtre-aucune">Aucun statut connu : associez la colonne Statut.</div>';
    return;
  }
  statuts.forEach(statut => {
    const enCours = saisie[statut];
    // Une <div> et non un <label> : un clic sur le nom activerait sinon la
    // première pastille de couleur (premier élément cliquable de la ligne).
    const ligne = document.createElement('div');
    ligne.className = 'classe-ligne';
    ligne.dataset.statut = statut;
    const nom = document.createElement('span');
    nom.className = 'classe-nom';
    nom.textContent = statut;
    const sel = document.createElement('select');
    sel.dataset.statut = statut;
    Object.entries(Liens.CLASSES).forEach(([valeur, libelle]) => {
      const opt = document.createElement('option');
      opt.value = valeur; opt.textContent = libelle;
      sel.appendChild(opt);
    });
    sel.value = enCours ? enCours.classe : Liens.classeDe(statut, STATE.classesStatut);
    // Classe pas encore enregistrée : on le signale, elle sera retenue à « Appliquer »
    if (enCours ? enCours.devinee : !(statut in STATE.classesStatut)) {
      ligne.classList.add('classe-devinee');
      ligne.title = 'Classe proposée d\'après le libellé : vérifiez-la';
    }
    const rang = enCours ? enCours.couleur : rangCouleur(statut, statuts);
    ligne.append(nom, choixCouleur(ligne, rang), sel);
    liste.appendChild(ligne);
  });
}

/* ── Équipe projet (#148) ───────────────────────────────────────
   Personnes proposées dans « Assigné à » (fiche et création de carte) :
   une liste cochée dans ⚙. Des numéros de ligne n'ont de sens que pour une
   table : la liste est gardée avec le nom de la table visée, et ignorée si
   « Assigné à » vise une autre table. Sans liste valable, toutes les lignes
   de la table sont proposées. */

/** Numéros de l'équipe projet, ou null si aucune liste valable. */
function idsEquipe() {
  const eq = STATE.equipe, ref = REFS.assigne;
  if (!eq || !ref || eq.table !== ref.tableVisee || !eq.ids || !eq.ids.length) return null;
  return eq.ids;
}

/** Prépare la rubrique « Équipe projet » de ⚙ pour la référence `ref` (ou null). */
function preparerEquipe(ref) {
  const eq = STATE.equipe;
  const ids = (ref && eq && eq.table === ref.tableVisee && eq.ids) ? eq.ids : [];
  // Ordre figé à l'ouverture (les lignes ne sautent pas quand on coche) :
  // l'équipe actuelle d'abord, puis les autres, chaque groupe par nom
  const parNom = (a, b) => (a.nom || '').localeCompare(b.nom || '', 'fr');
  const options = ref ? [...ref.options] : [];
  STATE.equipePanneau = {
    ref,
    cochees: new Set(ids),
    ordre: [...options.filter(o => ids.includes(o.id)).sort(parNom),
            ...options.filter(o => !ids.includes(o.id)).sort(parNom)],
  };
  document.getElementById('equipe-recherche').value = '';
  remplirEquipe();
}

/** (Re)dessine la liste des personnes, selon le texte de recherche. */
function remplirEquipe() {
  const { ref, cochees, ordre } = STATE.equipePanneau;
  const recherche = document.getElementById('equipe-recherche');
  const liste = document.getElementById('equipe-liste');
  recherche.disabled = !ref;
  document.getElementById('equipe-aucun').disabled = !ref;
  liste.innerHTML = '';
  if (!ref) {
    liste.innerHTML = '<div class="filtre-aucune">Associez « Assigné à » à une colonne Référence ou Liste de références pour choisir l\'équipe.</div>';
    document.getElementById('equipe-compte').textContent = '';
    return;
  }
  const visibles = ordre.filter(o => Recherche.correspond(recherche.value, pourRecherche(o.nom || '')));
  visibles.forEach(o => {
    const ligne = document.createElement('label');
    ligne.className = 'filtre-valeur';
    const caseACocher = document.createElement('input');
    caseACocher.type = 'checkbox';
    caseACocher.checked = cochees.has(o.id);
    caseACocher.addEventListener('change', () => {
      if (caseACocher.checked) cochees.add(o.id); else cochees.delete(o.id);
      majCompteEquipe();
    });
    const nom = document.createElement('span');
    nom.className = 'filtre-valeur-nom';
    nom.textContent = o.nom || `(ligne ${o.id})`;
    ligne.append(caseACocher, nom);
    liste.appendChild(ligne);
  });
  if (visibles.length === 0) {
    liste.innerHTML = '<div class="filtre-aucune">Aucune personne ne correspond.</div>';
  }
  majCompteEquipe();
}

/** Compteur de la rubrique « Équipe projet ». */
function majCompteEquipe() {
  const n = STATE.equipePanneau.cochees.size;
  document.getElementById('equipe-compte').textContent = n
    ? `${n} sélectionnée${n > 1 ? 's' : ''}`
    : 'aucune : toute la table est proposée';
}

/* ══════════════════════════════════════════════════════════════
   3. VUES & FILTRES
   ══════════════════════════════════════════════════════════════ */

/* ── Vues enregistrées (#196) ───────────────────────────────────
   Une vue enregistrée = un nom, des filtres (même format qu'en #195), un tri
   (#211) et des colonnes : liste ordonnée des statuts affichés (même vides),
   ou null pour afficher tous les statuts présents. Le registre commun
   (VUES, ../_commun/vues.js) les garde : vues partagées dans les options du
   widget, vues perso (#202) dans le navigateur, vue active retenue par le
   navigateur, et rangement par projet du Kanban (#214).
   Règles propres au Kanban :
   - changer de vue recharge ses filtres et son tri ;
   - les colonnes et leur ordre sont enregistrés immédiatement ;
   - nom, filtres et tri se règlent dans « Gérer la vue » (#214) : dans la
     fenêtre, les colonnes aussi attendent 💾. */

/** Cette vue s'affiche-t-elle avec le projet du Kanban ? */
function vueDuProjet(vue) {
  return VUES.visible(vue);
}

/** La vue visible d'identifiant `id` (ou l'état « sans vue »), ou undefined. */
function vueEnregistree(id) {
  return VUES.trouver(id);
}

/** Copie indépendante d'une liste de filtres (pour ne pas modifier la vue par mégarde). */
function copieFiltres(filtres) {
  return Filtres.copier(filtres);
}

/** Filtres et tri (#211) de la vue active. */
function chargerFiltresDeLaVue() {
  const vue = VUES.active();
  STATE.filters = vue ? copieFiltres(vue.filtres) : [];
  // Tri.nettoyer renvoie une copie bien formée (la vue vient du document ou du navigateur)
  STATE.tri = vue ? Tri.nettoyer(vue.tri) : [];
}

/**
 * La vue active sous la forme attendue par le rendu : `preferredOrder` est la
 * liste des colonnes de la vue, ou une liste vide pour « tous les statuts
 * présents » (vue sans liste de colonnes).
 */
function vueCourante() {
  const vue = VUES.active();
  return {
    label: vue ? vue.nom : VUE_DEFAUT.nom,
    preferredOrder: (vue && vue.colonnes) || [],
  };
}

/** Résumé comparable d'une liste de filtres (ordre des valeurs ignoré). */
function signatureFiltres(filtres) {
  return Filtres.signature(filtres);
}

/** Mémorise les vues du même genre que `vue` : perso dans le navigateur, partagées dans le document. */
function enregistrerVues(vue) {
  VUES.enregistrer(vue);
}

function switchView(viewId) {
  fermerPopovers();
  VUES.activer(viewId);
  chargerFiltresDeLaVue();
  renderBoard();
}

/* ── Mémoire du navigateur (#202) ───────────────────────────────
   L'onglet actif, les vues perso et les attributs des filtres sont retenus
   par le navigateur (localStorage), sans toucher au document. Tous les
   widgets publiés sur nantodevison.github.io partagent cette mémoire : la
   clé contient donc le document, la table et le projet du Kanban. Un
   Kanban d'un autre projet a ainsi ses propres vues perso.
   NE PAS CHANGER le format de ces clés : chacun perdrait ses vues perso. */

/**
 * Clé de mémoire de ce Kanban pour la donnée `nom` (ex. 'vueActive'), ou
 * null si le document est inconnu.
 */
function cleMemoire(nom) {
  if (!_docName) return null;
  return `kanban.${nom}.${_docName}.${getTableName()}.${STATE.projetKanban || 'sans-projet'}`;
}

/* ── « Qui suis-je ? » (#202, étape 1) ──────────────────────────
   Chacun se déclare une fois parmi les personnes de « Assigné à » (l'équipe
   projet, ou toute la table). Son navigateur retient le numéro de la ligne,
   sous une clé propre au document et à la table des personnes : la même
   déclaration sert donc à tous les Kanban du document qui visent cette table.
   Elle donne son sens au filtre « 👤 Moi » (voir MOI) : une vue partagée
   « Assigné à est Moi » montre à chacun ses propres cartes.
   Rien n'est écrit dans le document. La mémoire est commune avec la
   Galerie (../_commun/moi.js, #297). */

/** Table des personnes (celle que vise « Assigné à »), ou null. */
function tablePersonnes() {
  return REFS.assigne ? REFS.assigne.tableVisee : null;
}

/**
 * Relit l'identité retenue par le navigateur. Elle est oubliée si la personne
 * n'existe plus dans la table. Si la mémoire est indisponible, on garde le
 * choix fait pendant la séance.
 */
async function chargerMoi() {
  await _docNamePret;
  if (!Moi.cle(_docName, tablePersonnes())) { STATE.moi = null; return; }
  const id = Moi.lire(_docName, tablePersonnes());
  STATE.moi = REFS.assigne.options.some(o => o.id === id) ? id : null;
}

/** Retient l'identité (numéro de ligne, ou null pour l'oublier), puis redessine. */
function choisirMoi(id) {
  STATE.moi = id;
  const retenu = Moi.retenir(_docName, tablePersonnes(), id);
  renderBoard();
  Moi.annoncer(retenu, nomMoi());
}

/** Nom de la personne déclarée, nettoyé comme les valeurs des cellules ('' si personne). */
function nomMoi() {
  return STATE.moi ? (valeursCellule(nomAffiche('assigne', STATE.moi))[0] || '') : '';
}

/** Un filtre affiché utilise-t-il la valeur « 👤 Moi » ? */
function filtreMoiActif() {
  return STATE.filters.some(f => f.valeurs.includes(MOI));
}

/* Bouton 👤 et panneau « Qui suis-je ? » : communs avec la Galerie
   (../_commun/moi.js, #371). Ici, les personnes de « Assigné à ». */
let UI_MOI = null;   // créée au chargement de la page

function creerInterfaceMoi() {
  UI_MOI = Moi.creerInterface({
    bouton:         document.getElementById('btn-moi'),
    // Sans colonne Référence pour « Assigné à », il n'y a personne à choisir
    disponible:     () => !!REFS.assigne,
    idActuel:       () => STATE.moi,
    nomActuel:      nomMoi,
    filtreActif:    filtreMoiActif,
    colonne:        () => 'Assigné à',
    // L'équipe projet de ⚙, ou toute la table si aucune n'est choisie
    personnes:      () => optionsProposees('assigne', STATE.moi ? [STATE.moi] : []),
    choisir:        choisirMoi,
    avantOuverture: fermerPopovers,
  });
}

/** Met à jour le bouton 👤 (sans effet avant la création de l'interface). */
function majBoutonMoi() { if (UI_MOI) UI_MOI.majBouton(); }

/* ── Interface des vues (../_commun/vues.js, #231) ──────────────
   La barre (onglets ou sélecteur ▾, ⋯, « ＋ Vue », « 🔽 Filtres »), les
   petits panneaux (nom, menu ⋯, liste des vues) et la fenêtre « Gérer la
   vue » (#214) sont construits par le module commun, avec la Galerie.
   Le Kanban y branche :
   - son état affiché : filtres (STATE.filters) et tri (STATE.tri) ;
   - ses onglets Tri et Colonnes, remplis à l'ouverture de la fenêtre ;
   - les colonnes de la vue, photographiées avec le reste : Annuler les
     restaure, 💾 les garde (elles sont déjà écrites dans la vue) ;
   - ses boutons-résumés « ⇅ Trier » et « ▦ Colonnes », et « Mes tâches ». */

let UI_VUES = null;      // interface des vues, créée au chargement de la page
let fenetreVue = null;   // sa fenêtre « Gérer la vue » (lue aussi par les scénarios du banc)

function creerInterfaceVues() {
  const section = (id) => document.getElementById(id);
  creerPanneauTri(section('fv-tri'));   // avant l'interface, qui reçoit son onglet
  UI_VUES = Vues.creerInterface(VUES, {
    barre:            section('filterbar'),
    zoneVues:         section('view-tabs'),
    zoneResumes:      section('resumes-vue'),
    filtres:          () => STATE.filters,
    remplacerFiltres: (liste) => { STATE.filters = liste; },
    tri:              () => STATE.tri,
    remplacerTri:     (tri) => { STATE.tri = tri; },
    nettoyerTri:      Tri.nettoyer,
    appliquerVue:     chargerFiltresDeLaVue,
    redessiner:       renderBoard,
    compter:          compterCartes,
    panneauFiltres:   creerPanneauFiltres,
    // Une nouvelle vue reprend aussi les colonnes affichées (null : tous les statuts présents)
    contenu: () => {
      const colonnes = vueCourante().preferredOrder;
      return { colonnes: colonnes.length ? [...colonnes] : null };
    },
    decrireContenu:   'les filtres, le tri et les colonnes',
    onglets: [
      { id: 'tri',      libelle: 'Tri',      contenu: section('fv-tri') },
      { id: 'colonnes', libelle: 'Colonnes', contenu: section('fv-colonnes') },
    ],
    surOuverture:     () => { PANNEAU_TRI.remplir(); remplirColonnesVue(); },
    photographier:    (vue) => (vue.colonnes ? [...vue.colonnes] : null),
    restaurer:        (colonnes, vue) => { if (vue) vue.colonnes = colonnes; },
    modifiee:         (colonnes, vue) => JSON.stringify(vue?.colonnes ?? null) !== JSON.stringify(colonnes),
    prevenir:         showToast,
    fermerPanneaux:   fermerPopovers,   // y compris « Qui suis-je ? »
  });
  fenetreVue = UI_VUES.fenetre;
}

/** Les vues partagées puis les personnelles, par ordre alphabétique dans chaque groupe. */
function vuesRangees() {
  return VUES.rangees();
}

/** Onglets (ou sélecteur) de la barre, redessinés. */
function renderVueTabs() {
  if (UI_VUES) UI_VUES.dessinerBarre();
}

/** Ajoute une vue, la mémorise à sa place (navigateur ou document) et l'affiche. */
function ajouterVue(vue) {
  VUES.ajouter(vue);
  switchView(vue.id);   // ses filtres et son tri, puis le tableau
}

function renommerVue(nom) { UI_VUES.renommer(nom); }
function supprimerVue()   { UI_VUES.supprimer(); }

/** Panneau de saisie du nom : 'creer', 'renommer' ou 'copier' (voir vues.js). */
function ouvrirNomVue(mode, ancre) { UI_VUES.ouvrirNom(mode, ancre); }

/**
 * Vue « Mes tâches » déjà créée : une vue dont un filtre dit « Assigné à
 * est … 👤 Moi ». Une vue perso d'abord, sinon une vue partagée du projet
 * (« Mes tâches » a pu être partagée, #348). undefined s'il n'y en a pas.
 */
function vueMesTaches() {
  const surMoi = vuesRangees().filter(v => (v.filtres || []).some(f =>
    f.col === STATE.mapping.assigne && f.op === 'est' && f.valeurs.includes(MOI)));
  return surMoi.find(v => v.perso) || surMoi[0];
}

/**
 * Bouton du mode d'emploi : ouvre la vue « Mes tâches », ou la crée (vue perso,
 * « Assigné à est 👤 Moi », tous les statuts présents). Si personne n'est
 * déclaré, le panneau « Qui suis-je ? » s'ouvre ensuite.
 */
function ouvrirMesTaches() {
  const existante = vueMesTaches();
  if (existante) { switchView(existante.id); return; }
  ajouterVue(VUES.construire('Mes tâches', true, {
    filtres: [{ col: STATE.mapping.assigne, op: 'est', valeurs: [MOI] }],
    colonnes: null,
  }));
  if (STATE.moi) {
    showToast('✓ Vue « Mes tâches » créée. Masquez les statuts inutiles avec ▦ Colonnes', 4500);
  } else {
    UI_MOI.ouvrir();
    showToast('✓ Vue « Mes tâches » créée : indiquez qui vous êtes pour y voir vos cartes', 4500);
  }
}

/* ── Fenêtre « Gérer la vue » (#214) : relais vers vues.js ── */

/** Ouvre la fenêtre sur la vue active, à l'onglet `onglet` (le premier par défaut). */
function ouvrirFenetreVue(onglet) { UI_VUES.ouvrirFenetre(onglet); }

/** 💾 de la fenêtre. */
function enregistrerFenetreVue() { UI_VUES.enregistrerFenetre(); }

/** Met à jour le bas de la fenêtre (appelé à chaque nouveau dessin du tableau). */
function majFenetreVue() {
  if (UI_VUES) UI_VUES.majFenetre();
}

/** Nombre de cartes à l'écran, et sur l'ensemble du projet, dans les colonnes de la vue. */
function compterCartes() {
  const colonnes = vueCourante().preferredOrder;
  const cartes = recordsDuProjet().filter(r => !colonnes.length || colonnes.includes(statutDe(r)));
  // La recherche ne compte pas : elle dépasse la vue (#350)
  return { affichees: cartes.filter(r => !raisonsHorsVue(r).length).length, total: cartes.length };
}

/* ── Mode d'emploi (#214) ───────────────────────────────────────
   Derrière le bouton « ? », et ouvert de lui-même à la première visite. */

let fenetreAide = null;

/* Une seule fois par navigateur, tous documents confondus */
const CLE_AIDE_VUE = 'kanban.aideVue';

function creerFenetreAide() {
  fenetreAide = Fenetre.creer({
    titre: '📖 Mode d\'emploi',
    onglets: [{ id: 'aide', libelle: 'Mode d\'emploi', contenu: document.getElementById('aide-contenu') }],
    actions: [{ libelle: 'Fermer', classe: 'btn-primary', fermer: true }],
  });
  fenetreAide.element.classList.add('fenetre-aide');
}

function ouvrirAide() {
  remplirAide();
  fenetreAide.ouvrir();
}

/**
 * Ouvre le mode d'emploi si ce navigateur ne l'a jamais montré. Si sa mémoire
 * est refusée, on n'ouvre rien : sinon il s'ouvrirait à chaque chargement.
 */
function ouvrirAideSiPremiereVisite() {
  try {
    if (localStorage.getItem(CLE_AIDE_VUE)) return;
    localStorage.setItem(CLE_AIDE_VUE, 'oui');
  } catch (err) {
    return;
  }
  ouvrirAide();
}

/* ── Petits panneaux ── */

/** Place un panneau en position fixe sous `ancre` (voir vues.js). */
function placerSous(pop, ancre) {
  Vues.placerSous(pop, ancre);
}

/** Ferme tous les panneaux ouverts : ceux des vues, l'éditeur de filtre, « Qui suis-je ? ». */
function fermerPopovers() {
  if (UI_VUES) UI_VUES.fermerMenus(); else fermerFiltre();
  if (UI_MOI) UI_MOI.fermer();
}

/* ── Éditeur de colonnes ── */

/**
 * Statuts proposés dans l'éditeur : choix déclarés de la colonne Statut
 * (dans l'ordre de Grist), puis statuts présents dans les cartes du projet,
 * puis ceux déjà retenus par la vue.
 */
function statutsConnus(vue) {
  const liste = statutsDeColonne(STATE.mapping.statut, recordsDuProjet());
  (vue.colonnes || []).forEach(s => { if (s && !liste.includes(s)) liste.push(s); });
  return liste;
}

/**
 * Statuts d'une colonne : ses choix déclarés dans Grist, dans leur ordre,
 * puis les autres valeurs présentes dans les cartes données. La colonne est
 * passée en paramètre : ⚙ s'en sert avant que l'association soit appliquée.
 */
function statutsDeColonne(col, cartes) {
  if (!col) return [];
  const liste = [...(STATE.choix[col] || [])];
  cartes.map(r => r[col]).filter(Boolean).map(String)
    .sort((a, b) => a.localeCompare(b, 'fr'))
    .forEach(s => { if (!liste.includes(s)) liste.push(s); });
  return liste;
}

/** (Re)dessine l'éditeur : statuts affichés (ordre, ↑ ↓) puis statuts masqués. */
function remplirColonnesVue() {
  const vue = vueEnregistree(STATE.activeView);
  if (!vue) return;
  const toutes = !vue.colonnes;
  document.getElementById('colonnes-toutes').checked = toutes;

  const liste = document.getElementById('colonnes-liste');
  liste.innerHTML = '';
  liste.classList.toggle('desactivee', toutes);
  const affichees = vue.colonnes || [];
  const masquees  = statutsConnus(vue).filter(s => !affichees.includes(s));

  const ligne = (statut, cochee, index) => {
    const el = document.createElement('div');
    el.className = 'filtre-valeur colonne-ligne';
    const caseACocher = document.createElement('input');
    caseACocher.type = 'checkbox';
    caseACocher.checked = cochee;
    caseACocher.disabled = toutes || (cochee && affichees.length === 1); // au moins une colonne
    caseACocher.addEventListener('change', () => basculerColonne(statut, caseACocher.checked));
    const nom = document.createElement('span');
    nom.className = 'filtre-valeur-nom';
    nom.textContent = statut;
    el.append(caseACocher, nom);
    if (cochee && !toutes) {
      [['↑', -1], ['↓', 1]].forEach(([fleche, sens]) => {
        const b = document.createElement('button');
        b.className = 'colonne-fleche';
        b.textContent = fleche;
        b.disabled = (sens === -1 && index === 0) || (sens === 1 && index === affichees.length - 1);
        b.addEventListener('click', () => deplacerColonne(index, sens));
        el.appendChild(b);
      });
    }
    liste.appendChild(el);
  };
  affichees.forEach((s, i) => ligne(s, true, i));
  masquees.forEach(s => ligne(s, false));
}

/**
 * Applique un changement de colonnes, et l'enregistre aussitôt. Sauf dans la
 * fenêtre « Gérer la vue » (#214) : c'est alors 💾 qui enregistre, ou Annuler
 * qui revient en arrière.
 */
function majColonnesVue(colonnes) {
  const vue = vueEnregistree(STATE.activeView);
  vue.colonnes = colonnes;
  if (!UI_VUES?.fenetreEnCours()) enregistrerVues(vue);
  remplirColonnesVue();
  renderBoard();
}

/**
 * Case « Tous les statuts présents ». En la décochant, on part des colonnes
 * affichées à l'écran, dans leur ordre actuel.
 */
function basculerToutesColonnes(toutes) {
  if (toutes) { majColonnesVue(null); return; }
  const aLEcran = [...document.querySelectorAll('#board .column')].map(c => c.dataset.statut);
  majColonnesVue(aLEcran.length ? aLEcran : statutsConnus(vueEnregistree(STATE.activeView)));
}

function basculerColonne(statut, cochee) {
  const actuelles = vueEnregistree(STATE.activeView).colonnes || [];
  majColonnesVue(cochee ? [...actuelles, statut] : actuelles.filter(s => s !== statut));
}

function deplacerColonne(index, sens) {
  const colonnes = [...vueEnregistree(STATE.activeView).colonnes];
  [colonnes[index], colonnes[index + sens]] = [colonnes[index + sens], colonnes[index]];
  majColonnesVue(colonnes);
}

/* ✅ Projet du Kanban : une carte appartient-elle au projet choisi ?
   Grist envoie le NOM affiché du projet de la carte : on le compare au nom
   du projet choisi. Si aucun projet n'est choisi (ou pas de colonne Projet),
   toutes les cartes sont gardées. Si la liste des projets est illisible, aucune
   ne l'est : on ne montre pas les cartes d'autres projets (#369). */
function estDuProjet(record) {
  if (projetInconnu()) return false;
  if (!STATE.projetKanban || !STATE.mapping.projet || !REFS.projet) return true;
  return String(getField(record, 'projet') ?? '') === nomAffiche('projet', STATE.projetKanban);
}

/** Un projet est choisi dans ⚙, mais la liste des projets n'a pas pu être lue (#369). */
function projetInconnu() {
  return Boolean(STATE.projetKanban && STATE.mapping.projet && STATE.projetIllisible);
}

/** Les cartes du projet du Kanban (toutes, si aucun projet n'est choisi). */
function recordsDuProjet() {
  return STATE.records.filter(estDuProjet);
}

/* ── Filtres combinables (#195) ─────────────────────────────────
   La règle (un filtre { col, op, valeurs }, « ou » entre les valeurs,
   « et » entre les filtres) et les attributs d'une référence sont dans
   ../_commun/filtres.js, communs aux widgets. Ici : la valeur « 👤 Moi »,
   les cartes comptées (celles du projet du Kanban) et le panneau.
   Seules les colonnes Choix, Choix multiple, Référence et Liste de
   références sont proposées (les autres types viendront avec #200). */

const VIDE = Filtres.VIDE;
const LIBELLE_VIDE = Filtres.LIBELLE_VIDE;

/** Valeur « 👤 Moi » du filtre « Assigné à » (#202) : remplacée, au moment de
    filtrer, par le nom de la personne déclarée (« Qui suis-je ? »).
    Voir ../_commun/moi.js. */
const MOI = Moi.VALEUR;

/**
 * Texte affiché pour une valeur de filtre. `detaille` ajoute, pour « Moi »,
 * le nom de la personne déclarée (dans le panneau du filtre).
 */
function libelleValeur(valeur, detaille = false) {
  if (valeur === VIDE) return LIBELLE_VIDE;
  if (valeur !== MOI) return valeur;
  return Moi.libelle(detaille, nomMoi());
}

/**
 * Colonnes de la table, d'après la structure du document (DOC, lue par
 * assurerReferences avec ../_commun/colonnes.js) : toutes servent au tri
 * (#211) ; les colonnes Choix et Référence servent aussi aux filtres.
 */
async function chargerColonnesFiltrables() {
  STATE.colonnesFiltrables = [];
  STATE.colonnesTriables = [];
  STATE.infosColonnes = {};
  STATE.choix = {};
  await _tableNamePret;
  if (!DOC) return;   // structure illisible : ni tri ni filtres par colonne
  const toutes = DOC.colonnes(getTableName()).map(c => {
    const estChoix = c.type === 'Choice' || c.type === 'ChoiceList';
    // Choix déclarés (pour proposer des colonnes de statut encore vides, #196,
    // et pour trier dans l'ordre des choix, #211) ; couleurs des choix,
    // reprises par les attributs affichés dans le panneau d'un filtre (#223)
    if (estChoix) STATE.choix[c.colId] = c.choix;
    STATE.infosColonnes[c.colId] = {
      type:     c.type,
      choix:    STATE.choix[c.colId],
      couleurs: estChoix ? c.couleurs : {},
    };
    const r = c.rapportee;   // colonne rapportée d'une autre table (#223), ex. $EPIC.Priorite
    return {
      colId: c.colId,
      type:  c.type,
      // Colonne rapportée : toujours précédée de sa référence, « EPIC › Priorite »,
      // pour ne pas la confondre avec une colonne de même nom de la table (#223)
      label: r ? `${r.via} › ${r.attribut}` : c.libelle,
      via:   r ? r.via : null,
      // Référence dont elle est un attribut (ex. 'EPIC') et libellé court de l'attribut
      ref:      r ? r.colRef : null,
      attribut: r ? r.attribut : null,
    };
  });
  // Colonne associée dans ⚙ à un champ du Kanban qui porte un autre nom :
  // on rappelle ce champ, « qui ? (Assigné à) », pour faire le lien avec ⚙
  // et le mode d'emploi (#202)
  toutes.forEach(c => {
    const champ = Object.keys(PROP_LABELS).find(k => STATE.mapping[k] === c.colId);
    if (champ && pourRecherche(c.label) !== pourRecherche(PROP_LABELS[champ])) {
      c.label += ` (${PROP_LABELS[champ]})`;
    }
  });
  toutes.sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  STATE.colonnesTriables   = toutes;
  STATE.colonnesFiltrables = toutes.filter(c => /^(Choice|ChoiceList|Ref:.+|RefList:.+)$/.test(c.type));
}

/** Valeurs d'une cellule, nettoyées, sous forme de liste (voir ../_commun/filtres.js). */
function valeursCellule(valeur) {
  return Filtres.valeursCellule(valeur);
}

/** « 👤 Moi » devient le nom de la personne déclarée ; si personne n'est déclaré, il ne correspond à aucune carte. */
function remplacerMoi(valeurs) {
  return Moi.remplacer(valeurs, nomMoi());
}

/** Une carte respecte-t-elle un filtre ? */
function carteRespecte(record, filtre) {
  return Filtres.ligneRespecte(record, filtre, remplacerMoi);
}

/**
 * Valeurs proposées pour un filtre : celles des cartes du projet, avec
 * leur nombre de cartes, plus les valeurs déjà cochées.
 * @param {string|string[]} colonnes - colonne du filtre, ou ses colonnes
 *   réunies par « ou » (#281) : leurs valeurs sont réunies
 * @returns {Array<{valeur:string, nb:number}>} « 👤 Moi » puis « (vide) » en tête, puis
 *   les choix dans l'ordre de Grist (#236), puis les autres valeurs de A à Z
 */
function valeursProposees(colonnes, dejaCochees) {
  const cols = [].concat(colonnes);
  const choix = [...new Set(cols.flatMap(c => STATE.choix[c] || []))];
  const proposees = Filtres.valeursProposees(recordsDuProjet(), cols, dejaCochees, [MOI], choix);
  // « 👤 Moi » tout en tête quand le filtre lit la colonne « Assigné à » (#202),
  // avec le nombre de cartes de la personne déclarée
  if ((cols.includes(STATE.mapping.assigne) && REFS.assigne) || dejaCochees.includes(MOI)) {
    const nom = nomMoi();
    const sienne = nom ? proposees.find(p => p.valeur === nom) : null;
    proposees.unshift({ valeur: MOI, nb: sienne ? sienne.nb : 0 });
  }
  return proposees;
}

/**
 * Toutes les valeurs que peuvent prendre les colonnes d'un filtre (#302),
 * même si aucune carte ne les porte ; le panneau (../_commun/filtres.js)
 * ajoute celles qui manquent, grisées, à 0 :
 *   - colonne Choix : ses choix déclarés ;
 *   - EPIC, Assigné à, Projet : les mêmes listes que les menus de la carte
 *     (EPICs du projet du Kanban, équipe choisie dans ⚙…) ;
 *   - autre référence : toutes les lignes de la table visée.
 * Lu dans la structure du document chargée par assurerReferences (DOC).
 * @param {string[]} colonnes - colonne(s) du filtre, réunies par « ou » (#281)
 */
async function valeursPossibles(colonnes) {
  const valeurs = [];
  for (const col of colonnes) {
    valeurs.push(...(STATE.choix[col] || []));
    const champ = ['epic', 'assigne', 'projet'].find(k => STATE.mapping[k] === col);
    if (champ && REFS[champ]) {
      valeurs.push(...optionsProposees(champ, []).map(o => o.nom));
    } else if (DOC && /^Ref(List)?:/.test((STATE.infosColonnes[col] || {}).type || '')) {
      const ref = await Colonnes.lireReference(DOC, getTableName(), col);
      if (ref) valeurs.push(...ref.options.map(o => o.nom));
    }
  }
  return valeurs;
}

/* ── Attributs d'une référence (#223, #226) ──
   Dans le panneau d'un filtre sur une référence (ex. EPIC), et dans les
   menus de choix d'une référence (fiche, « Nouvelle carte »), on peut
   afficher, en gris à côté de chaque valeur, des attributs de l'objet visé
   (ex. sa priorité). Valable pour une Référence ou une Liste de références.
   Sont proposées les colonnes « rapportées » de la table, c'est-à-dire dont
   la formule est exactement $EPIC.X (menu de Grist « ajouter une colonne
   depuis la référence ») : aucun réglage, il suffit d'ajouter la colonne.
   La valeur de l'attribut est lue dans les cartes qui portent cette valeur.
   Le choix des attributs est retenu par le navigateur, pour chaque colonne
   filtrée : chacun le sien, rien n'est écrit dans le document. */

/** Colonnes rapportées de la référence `colId` (ex. pour 'EPIC' : EPIC_Priorite…). */
function attributsDe(colId) {
  return STATE.colonnesTriables.filter(c => c.ref === colId);
}

/** Mémoire des attributs affichés (../_commun/filtres.js), propre au document et au projet du Kanban. */
const MEMOIRE_ATTRIBUTS = Filtres.memoireAttributs(() => cleMemoire('attributs'));

/** Attributs affichés pour la colonne `colId`, limités à ceux qui existent encore. */
function attributsAffiches(colId) {
  return MEMOIRE_ATTRIBUTS.affiches(colId, attributsDe(colId).map(c => c.colId));
}

/** Retient dans ce navigateur les attributs affichés pour la colonne `colId`. */
function definirAttributs(colId, choisis) {
  // Le panneau du filtre, s'il montre cette colonne, suit le nouveau choix
  PANNEAU_FILTRES.definirAttributs(colId, choisis);
}

/**
 * Style Grist d'un choix (couleur de fond et de texte réglées dans la
 * colonne), ou null s'il n'en a pas. Seules les colonnes Choix en ont.
 */
function styleChoix(colId, texte) {
  return STATE.infosColonnes[colId]?.couleurs?.[texte] || null;
}

/**
 * Attributs affichés pour chaque valeur de la référence `colId` (#223, #226),
 * lus dans les cartes `records` : Map « nom de la valeur » → morceaux.
 * Commun au panneau des filtres et aux menus de la fiche et de la création.
 */
function morceauxParValeur(colId, records) {
  const attributs = attributsAffiches(colId)
    .map(a => STATE.colonnesTriables.find(c => c.colId === a))
    .filter(Boolean);
  return Filtres.morceauxParValeur(records, colId, attributs, styleChoix);
}

/** Texte entier des morceaux (« Then · Cerema »), pour la recherche et la bulle. */
function texteMorceaux(morceaux) {
  return Filtres.texteMorceaux(morceaux);
}

/**
 * Réglage des attributs pour un menu de choix d'une référence (#226), à
 * passer à Fiche.menuChoix ; null si la colonne n'a pas d'attribut. Le choix
 * est le même que dans le panneau du filtre de cette colonne.
 * Les valeurs sont lues dans toutes les cartes de la table : un EPIC qui
 * n'a encore aucune carte n'a donc pas d'attribut (voir #228).
 * @param {string} colId - colonne de référence (ex. 'EPIC', 'qui_')
 * @param {(valeur) => string} nomDe - nom affiché d'une option du menu
 */
function attributsPourMenu(colId, nomDe) {
  const possibles = attributsDe(colId);
  if (!colId || !possibles.length) return null;
  let parValeur = morceauxParValeur(colId, STATE.records);
  return {
    possibles: possibles.map(c => ({ valeur: c.colId, libelle: c.attribut })),
    choisis: attributsAffiches(colId),
    surChoix: (choisis) => {
      definirAttributs(colId, choisis);
      parValeur = morceauxParValeur(colId, STATE.records);
    },
    // Nom nettoyé comme dans les cartes (espaces en trop retirés)
    detail: (valeur) => parValeur.get(valeursCellule(nomDe(valeur))[0]) || [],
  };
}

/** Texte comparable pour la recherche : sans accents ni majuscules. */
function pourRecherche(texte) {
  return Recherche.simplifier(texte);
}

function isAnyUserFilterActive() {
  return STATE.filters.some(f => f.valeurs.length > 0);
}

/**
 * Personne à préremplir dans « Assigné à » d'une nouvelle carte (#202) : la
 * personne déclarée, si un filtre dit « Assigné à est … 👤 Moi » (même avec
 * d'autres personnes cochées ; une seule valeur : voir #186). Sans cela,
 * une carte créée depuis « Mes tâches » disparaîtrait aussitôt de la vue.
 * @returns {number|null} numéro de ligne de la personne, ou null
 */
function moiDuFiltre() {
  const f = STATE.filters.find(f =>
    f.col === STATE.mapping.assigne && f.op === 'est' && f.valeurs.includes(MOI));
  return f ? STATE.moi : null;
}

/* ── Panneau des filtres (../_commun/filtres.js) ──
   Étiquettes, « ＋ Filtre » et éditeur d'un filtre sont construits par
   Filtres.creerPanneau, dans l'onglet Filtres de « Gérer la vue »
   (creerPanneauFiltres, appelée par vues.js depuis creerInterfaceVues). Le Kanban lui fournit
   ses cartes (celles du projet), sa liste de filtres et « 👤 Moi ». */

let PANNEAU_FILTRES = null;

// Filtre en cours de modification dans le panneau (null : fermé), lu par les scénarios du banc
Object.defineProperty(STATE, 'filtreEdite', { get: () => PANNEAU_FILTRES ? PANNEAU_FILTRES.edite() : null });

function creerPanneauFiltres(zone) {
  PANNEAU_FILTRES = Filtres.creerPanneau({
    zone,
    colonnes:         () => STATE.colonnesFiltrables,
    filtres:          () => STATE.filters,
    remplacerFiltres: (liste) => { STATE.filters = liste; },
    lignes:           recordsDuProjet,
    valeursProposees,                       // avec « 👤 Moi » en tête pour Assigné à
    valeursPossibles,                       // même sans carte, grisées (#302)
    choixDe:         (colId) => STATE.choix[colId],
    styleChoix,
    libelleValeur,
    classeValeur:     (v) => v === MOI ? 'speciale moi' : '',
    attributsDe,
    memoire:          MEMOIRE_ATTRIBUTS,
    surChangement:    renderBoard,          // qui redessine aussi les étiquettes
    surEtiquettes:    () => { majBoutonFiltres(); PANNEAU_TRI?.majBouton(); majBoutonColonnes(); },
  });
  return PANNEAU_FILTRES;
}

/** Redessine les étiquettes des filtres et les résumés de la barre. */
function renderFilterChips() {
  if (PANNEAU_FILTRES) PANNEAU_FILTRES.dessinerEtiquettes();
}

function ajouterFiltre()         { PANNEAU_FILTRES.ajouter(); }
function supprimerFiltre(filtre) { PANNEAU_FILTRES.supprimer(filtre); }
function ouvrirFiltre(filtre)    { PANNEAU_FILTRES.ouvrir(filtre); }
function fermerFiltre()          { if (PANNEAU_FILTRES) PANNEAU_FILTRES.fermer(); }

/** Bouton « 🔽 Filtres » de la barre (construit par vues.js) : leur nombre, et le détail au survol. */
function majBoutonFiltres() {
  if (UI_VUES) UI_VUES.majBoutonFiltres();
}

/** Bouton « ▦ Colonnes » de la barre : nombre de statuts retenus par la vue, et leur liste au survol. */
function majBoutonColonnes() {
  const bouton = document.getElementById('colonnes-bouton');
  if (!bouton) return;
  const colonnes = vueEnregistree(STATE.activeView)?.colonnes || [];
  const nb = colonnes.length;
  bouton.classList.toggle('actif', nb > 0);
  bouton.textContent = nb ? `▦ ${nb} colonne${nb > 1 ? 's' : ''}` : '▦ Colonnes';
  bouton.title = nb ? colonnes.join(', ') : 'Tous les statuts présents';
}

/* ── 3 bis. Tri des cartes (#211) ──────────────────────────────
   Le tri range les cartes à l'intérieur de chaque colonne de statut. C'est
   une liste de critères { col, sens } : la carte est d'abord rangée selon le
   premier critère, puis, à égalité, selon le suivant. Toutes les colonnes de
   la table sont proposées, plus le numéro de la carte (# Numéro). Comment
   chaque type se compare (ordre des choix de Grist, dates, A → Z…) : voir
   ../_commun/tri.js. Les cartes sans valeur restent en bas.
   Sans critère, ou à égalité sur tous, les cartes sont rangées par priorité
   (haute → moyenne → basse), comme avant #211.
   Le tri fait partie de la vue, comme les filtres : il se règle dans
   « Gérer la vue » (#214) et 💾 le garde.
   Le panneau (critères, sens, ✕, bouton « ⇅ Trier ») est commun avec la
   Galerie (#232) : Tri.creerPanneau, dans ../_commun/tri.js. */

let PANNEAU_TRI = null;   // panneau du tri, dans l'onglet Tri de « Gérer la vue »

/** Ordre de deux cartes d'une même colonne : critères du tri, puis priorité. */
function comparerCartes(a, b) {
  return Tri.comparerLignes(a, b, STATE.tri, STATE.infosColonnes)
    || getPrioRank(getField(a, 'priorite')) - getPrioRank(getField(b, 'priorite'));
}

function creerPanneauTri(zone) {
  PANNEAU_TRI = Tri.creerPanneau({
    zone,
    bouton:       document.getElementById('tri-bouton'),
    colonnes:     () => STATE.colonnesTriables,
    typeDe:       (colId) => (STATE.infosColonnes[colId] || {}).type,
    tri:          () => STATE.tri,
    remplacerTri: (tri) => { STATE.tri = tri; },
    // « Par échéance, puis par priorité » est le tri le plus courant
    preferees:    () => [STATE.mapping.date, STATE.mapping.priorite],
    texteVide:    'Aucun tri choisi : les cartes sont rangées par priorité.',
    aide:         'Range les cartes dans chaque colonne. Les cartes sans valeur restent en bas ; à égalité, la priorité départage.',
    bulleVide:    'Trier les cartes de chaque colonne (par défaut : par priorité)',
    surChangement: renderBoard,
  });
}

/** Le tri a changé (STATE.tri remplacé) : on redessine le panneau et le tableau. */
function changerTri() {
  PANNEAU_TRI.remplir();
  renderBoard();
}

/** Statut affiché d'une carte (« Sans statut » si la cellule est vide). */
function statutDe(record) {
  return String(getField(record, 'statut') ?? 'Sans statut');
}

/* Cartes affichées, toujours prises dans le projet choisi :
   - sans recherche, celles qui respectent tous les filtres de la vue ;
   - pendant une recherche (#209), toutes celles qui correspondent, même hors
     de la vue (#350) : buildCard les signale en pointillés. */
function getFilteredRecords() {
  const cartes = recordsDuProjet();
  return rechercheActive()
    ? cartes.filter(r => Recherche.ligneCorrespond(r, STATE.recherche))
    : cartes.filter(r => STATE.filters.every(f => carteRespecte(r, f)));
}

/**
 * Pourquoi la vue active masque-t-elle cette carte ? Libellés des colonnes en
 * cause, [] si elle est dans la vue : ses filtres, puis le statut si la vue
 * n'affiche pas sa colonne (▦ Colonnes).
 */
function raisonsHorsVue(record) {
  const raisons = Filtres.colonnesQuiMasquent(record, STATE.filters, libelleColonne, remplacerMoi);
  const colonnes = vueCourante().preferredOrder;
  const statut = libelleColonne(STATE.mapping.statut);
  if (colonnes.length && !colonnes.includes(statutDe(record)) && !raisons.includes(statut)) raisons.push(statut);
  return raisons;
}

/** Au-dessus du tableau : « 🔍 5 cartes trouvées, dont 3 hors de la vue « … » » (#350). */
function majBilanRecherche() {
  const cartes = rechercheActive() ? getFilteredRecords() : [];
  Filtres.dessinerBilanRecherche(document.getElementById('bilan-recherche'), {
    active:   rechercheActive(),
    trouvees: cartes.length,
    hors:     cartes.filter(r => raisonsHorsVue(r).length).length,
    vue:      vueCourante().label,
  });
}

/* ── Recherche (#209) ──
   La règle (accents ignorés, chaque mot, #numéro) et la lecture des
   colonnes sont dans ../_commun/recherche.js, communes avec la Galerie.
   Ici : le champ 🔍. Rien à lire dans Grist : les références arrivent déjà
   sous leur nom affiché. */

function rechercheActive() {
  return STATE.recherche.trim() !== '';
}

/** Change le texte recherché (champ 🔍, Échap), puis redessine. */
function changerRecherche(texte) {
  STATE.recherche = texte;
  const champ = document.getElementById('recherche');
  if (champ && champ.value !== texte) champ.value = texte;
  renderBoard();
}

/* ══════════════════════════════════════════════════════════════
   4. RENDU DU BOARD
   ══════════════════════════════════════════════════════════════ */

function renderBoard() {
  const board = document.getElementById('board');
  const defilement = lireDefilement(board);
  board.classList.remove('en-schema');
  // Ouverture : ni cartes ni onglets tant que le projet et la vue ne sont pas connus (#369)
  if (!STATE.pret) {
    board.innerHTML = `<div class="empty-state"><div class="empty-icon">⏳</div><p>Chargement…</p></div>`;
    return;
  }
  renderFilterChips();
  renderVueTabs();
  majBarreProjet();
  majAvisProjet();
  majBilanRecherche();
  majBoutonMoi();
  majFenetreVue();
  majChoixAffichage();

  if (!STATE.mapping.titre || !STATE.mapping.statut) {
    board.innerHTML = `<div class="empty-state"><div class="empty-icon">⚙️</div><p>Configuration requise</p><p class="empty-hint">Cliquez sur ⚙ pour associer les colonnes.</p></div>`;
    return;
  }
  if (projetInconnu()) {
    board.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><p>Projet impossible à lire</p><p class="empty-hint">La liste des projets n'a pas pu être lue dans Grist : les cartes sont masquées pour ne pas mélanger les projets.</p><button id="projet-reessayer" class="btn-primary">Réessayer</button></div>`;
    document.getElementById('projet-reessayer').addEventListener('click', chargerPuisDessiner);
    return;
  }
  if (STATE.records.length === 0) {
    board.innerHTML = `<div class="empty-state"><div class="empty-icon">📌</div><p>Aucune donnée</p></div>`;
    return;
  }
  // Des vues, mais aucune active : on demande laquelle afficher (#350)
  if (!rechercheActive() && UI_VUES && UI_VUES.dessinerChoix(board)) return;

  if (enSchema()) {
    dessinerSchema(board);
    remettreDefilement(board, defilement);
    return;
  }

  const view = vueCourante();
  const filteredRecords = getFilteredRecords();
  const filterActive = isAnyUserFilterActive() || rechercheActive();

  // ✨ Une vue "restreinte" est une vue dont preferredOrder n'est pas vide
  const hasPreferredOrder = view.preferredOrder && view.preferredOrder.length > 0;

  const allStatuts = new Set();

  if (hasPreferredOrder) {
    // ✨ Vue restreinte : uniquement les colonnes de preferredOrder
    view.preferredOrder.forEach(s => allStatuts.add(s));
  } else {
    // Pas de liste de colonnes : les statuts des cartes du projet (#350). Projet
    // encore sans carte : ceux de toutes les cartes, sinon il n'y aurait aucune
    // colonne, donc aucun bouton « Ajouter une carte ».
    const duProjet = recordsDuProjet();
    (duProjet.length ? duProjet : STATE.records).forEach(r => allStatuts.add(statutDe(r)));
  }

  // Grouper
  const groups = {};
  allStatuts.forEach(s => { groups[s] = []; });
  filteredRecords.forEach(r => {
    const s = String(getField(r, 'statut') ?? 'Sans statut');
    if (!groups[s]) {
      // Statut hors de la liste autorisée pour une vue restreinte → on l'ignore,
      // sauf pendant une recherche : sa colonne s'ajoute, le temps de la recherche (#350)
      if (hasPreferredOrder && !rechercheActive()) return;
      groups[s] = [];
    }
    groups[s].push(r);
  });

  // Tri des cartes dans chaque colonne : critères du tri (#211), puis priorité
  Object.keys(groups).forEach(s => groups[s].sort(comparerCartes));

  const statutList = getOrderedStatuts(Object.keys(groups), view);
  board.innerHTML = '';

  const totalFiltered = filteredRecords.length;

  statutList.forEach((statut) => {
    const isEmptyCol = (groups[statut] || []).length === 0;

    // ✨ Colonne "de base" = colonne définie par preferredOrder de la vue active
    const isBaseCol = hasPreferredOrder && view.preferredOrder.includes(statut);

    // Masquer les colonnes vides si filtre actif (sauf colonnes de base, choisies dans la vue)
    if (filterActive && isEmptyCol && !isBaseCol) return;

    const palette = couleurStatut(statut);
    const col = buildColumn(statut, groups[statut] || [], palette, totalFiltered, view);
    board.appendChild(col);
  });

  if (board.children.length === 0) dessinerAucunResultat(board);
}

/** Aucune carte à montrer, en colonnes comme en schéma : on dit pourquoi. */
function dessinerAucunResultat(board) {
  const aide = rechercheActive() ? 'Aucune carte du projet ne correspond à la recherche.'
    : (filtreMoiActif() && !STATE.moi)
    ? 'Le filtre « 👤 Moi » ne retient aucune carte tant que vous n\'avez pas indiqué qui vous êtes : cliquez sur « 👤 Qui suis-je ? », en haut à droite.'
    : 'Aucune carte ne correspond aux filtres actifs.';
  board.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>Aucun résultat</p><p class="empty-hint">${aide}</p></div>`;
}

/* ── Affichage « ⛓ Enchaînement » (#311) ────────────────────────
   Les mêmes cartes que le tableau (filtres, colonnes de la vue, recherche),
   dessinées en schéma fléché : un cadre par EPIC. Le dessin lui-même est
   dans ../_commun/enchainement.js ; ici, le choix des cartes de chaque cadre.

   Cartes ajoutées, en pointillés, pour ne pas couper une chaîne :
     - même EPIC, mais masquée par la vue : on continue de suivre ses liens ;
     - autre EPIC ou autre projet : on la montre, sans aller plus loin
       (sinon un cadre finirait par contenir tout le projet). */

/** Vrai si le schéma est affiché (jamais sans colonnes de liens dans ⚙). */
function enSchema() {
  return STATE.affichage === 'schema' && liensAssocies();
}

/** Switch de la barre : masqué sans colonnes de liens, bouton actif enfoncé. */
function majChoixAffichage() {
  const zone = document.getElementById('choix-affichage');
  if (!zone) return;
  zone.hidden = !liensAssocies();
  const actif = enSchema() ? 'schema' : 'kanban';
  zone.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.affichage === actif)));
}

function changerAffichage(affichage) {
  STATE.affichage = affichage;
  renderBoard();
}

/** Nom de l'EPIC d'une carte ('' : aucun). */
function nomEpic(record) {
  const epic = getField(record, 'epic');
  return !epic ? '' : typeof epic === 'number' ? getReferenceName('epic', epic) : String(epic);
}

function dessinerSchema(board) {
  board.innerHTML = '';
  board.classList.add('en-schema');
  // Hors recherche, la vue masque aussi des statuts (▦ Colonnes)
  const cartes = getFilteredRecords()
    .filter(r => rechercheActive() || !raisonsHorsVue(r).length)
    .sort(comparerCartes);
  if (!cartes.length) { dessinerAucunResultat(board); return; }

  const parEpic = new Map();
  cartes.forEach(r => {
    const nom = nomEpic(r);
    if (!parEpic.has(nom)) parEpic.set(nom, []);
    parEpic.get(nom).push(r);
  });
  // Ordre alphabétique, « Sans EPIC » à la fin
  const noms = [...parEpic.keys()].sort((a, b) => (!a - !b) || a.localeCompare(b, 'fr', { numeric: true }));
  noms.forEach(nom => board.appendChild(Enchainement.dessiner({
    titre: STATE.mapping.epic ? (nom ? '🏷️ ' + nom : 'Sans EPIC') : '',
    cartes: cartesDuCadre(parEpic.get(nom), nom),
    surOuvrir: ouvrirDepuisSchema,
  })));
  board.querySelector(`.ench-carte[data-id="${STATE.selectedId}"]`)?.classList.add('selected');
}

/** Cartes d'un cadre, au format d'enchainement.js : celles de l'EPIC, puis les cartes liées ajoutées. */
function cartesDuCadre(records, epic) {
  const parId = new Map(STATE.records.map(r => [r.id, r]));
  const duProjet = new Set(recordsDuProjet().map(r => r.id));
  const ids = new Set(records.map(r => r.id));
  const ailleurs = (id) => !duProjet.has(id) || nomEpic(parId.get(id)) !== epic;
  // Un Set parcouru par for…of visite aussi les éléments ajoutés en route
  for (const id of ids) {
    const liens = INDEX_LIENS.get(id);
    if (!liens || ailleurs(id)) continue;
    [...liens.bloqueePar, ...liens.bloque].forEach(x => { if (INDEX_LIENS.has(x)) ids.add(x); });
  }

  return [...ids].map(id => {
    const record = parId.get(id);
    const lue = INDEX_LIENS.get(id) || { titre: '', statut: '', bloque: [] };
    const statut = record ? statutDe(record) : lue.statut;
    let hors = '';
    if (!duProjet.has(id)) hors = 'Autre projet';
    else if (nomEpic(record) !== epic) hors = nomEpic(record) ? `EPIC « ${nomEpic(record)} »` : 'Sans EPIC';
    else {
      const raisons = raisonsHorsVue(record);
      if (raisons.length) hors = `${Filtres.HORS_VUE} (${raisons.join(', ')})`;
    }
    return {
      id, statut, hors,
      titre:    String((record && getField(record, 'titre')) || lue.titre || ''),
      bloque:   lue.bloque,
      couleur:  couleurStatut(statut).accent,
      terminee: Liens.classeDe(statut, STATE.classesStatut) === 'termine',
    };
  });
}

/** Clic sur une carte du schéma : sa fiche, si Grist a envoyé la carte au widget. */
function ouvrirDepuisSchema(id) {
  if (STATE.records.some(r => r.id === id)) openEditPanel(id);
  else showToast(`La carte #${id} n'est pas dans ce Kanban : ouvrez-la depuis son projet.`, 3000);
}

/* Le schéma est redessiné à chaque changement dans Grist : on garde l'endroit
   que l'on regardait (hauteur du tableau, décalage de chaque chaîne). */
function lireDefilement(board) {
  if (!board.classList.contains('en-schema')) return null;
  return { haut: board.scrollTop, chaines: [...board.querySelectorAll('.ench-defile')].map(z => z.scrollLeft) };
}

function remettreDefilement(board, defilement) {
  if (!defilement) return;
  board.querySelectorAll('.ench-defile').forEach((z, i) => { z.scrollLeft = defilement.chaines[i] || 0; });
  board.scrollTop = defilement.haut;
}

/* Avis « aucune carte de ce projet » (#248).
   Sans liaison, Grist envoie les tâches de TOUS les projets et le Kanban ne
   garde que celles du projet de ⚙ : recevoir des cartes d'autres projets est
   donc normal. Le cas à signaler : des cartes reçues, mais AUCUNE du projet
   de ⚙. C'est ce qui arrive quand « Sélectionner par » relie le Kanban à une
   Page qui montre un autre projet (le tableau resterait vide sans
   explication). Un projet encore sans tâche affiche aussi l'avis : le texte
   reste juste (« si ce Kanban est lié… »). C'est le projet de ⚙ qui commande :
   il sert aussi à remplir les nouvelles cartes, ranger les vues, limiter les
   EPIC. */
function majAvisProjet() {
  const avis = document.getElementById('avis-projet');
  if (!avis) return;
  const aSignaler = Boolean(
    STATE.projetKanban && STATE.mapping.projet && REFS.projet
    && STATE.records.length > 0
    && recordsDuProjet().length === 0
  );
  avis.hidden = !aSignaler;
  if (!aSignaler) { avis.textContent = ''; return; }
  const n = STATE.records.length;
  // textContent : le nom du projet vient de Grist, il n'est jamais lu comme du HTML
  avis.textContent = `ℹ️ Grist a envoyé ${n} carte${n > 1 ? 's' : ''}, `
    + `aucune du projet « ${nomAffiche('projet', STATE.projetKanban)} ». `
    + 'Si ce Kanban est lié par « Sélectionner par », vérifiez que la sélection désigne bien ce projet : '
    + 'c\'est le projet choisi dans ⚙ qui commande.';
}

/** Barre du haut : nom du projet du Kanban, ou alerte si aucun projet n'est choisi. */
function majBarreProjet() {
  const tn = document.getElementById('toolbar-table-name');
  // ✅ Barre du haut : projet du Kanban (ou alerte si aucun projet choisi).
  // La vue active n'y figure plus : l'onglet sélectionné l'indique déjà.
  if (tn) {
    if (STATE.mapping.projet && !STATE.projetKanban) {
      tn.textContent = '⚠️ Choisissez le projet du Kanban dans ⚙';
      tn.style.color = 'var(--danger)';
    } else {
      const nomProjet = STATE.projetKanban ? nomAffiche('projet', STATE.projetKanban) : '';
      tn.textContent = nomProjet ? `Projet : ${nomProjet}` : '';
      tn.style.color = '';
    }
    // Pastille grise masquée quand il n'y a rien à afficher
    tn.style.display = tn.textContent ? '' : 'none';
  }
}

/**
 * Court mode d'emploi du widget.
 * Texte fixe (aucune donnée de Grist), d'où l'usage d'innerHTML.
 */
function remplirAide() {
  const premiere = vuesRangees().length === 0;
  // Bouton « Mes tâches » (#202) : seulement si « Assigné à » est une référence
  const mesTaches = (STATE.mapping.assigne && REFS.assigne)
    ? `<button id="aide-mes-taches" class="btn-primary">👤 ${vueMesTaches() ? 'Ouvrir' : 'Créer'} ma vue Mes tâches</button>`
    : '';
  document.getElementById('aide-contenu').innerHTML = `
    <div class="aide">
      <h2>Bienvenue dans le Kanban</h2>
      <p class="aide-intro">Les cartes s'affichent dans des <strong>vues</strong>, chacune avec ses filtres,
        son tri et ses colonnes. Tant qu'il n'y a aucune vue, tout le projet est
        affiché ; créez vos vues pour retrouver d'un clic ce qui vous intéresse.</p>
      <div class="aide-boutons">
        ${mesTaches}
        <button id="aide-creer" class="${mesTaches ? 'btn-ghost' : 'btn-primary'}">＋ ${premiere ? 'Créer ma première vue' : 'Créer une vue'}</button>
      </div>
      <ol class="aide-etapes">
        <li><strong>⚙ Configurer</strong> : cinq étapes, une par onglet : ① le projet du Kanban, ② les colonnes de la table, ③ la couleur et la classe des statuts, ④ l'équipe projet (personnes proposées dans « Assigné à »), ⑤ la table des images collées dans la description. Un ⚠️ signale une étape à faire. Cliquez sur <strong>Appliquer</strong>, puis sur <strong>Enregistrer</strong>, en haut à droite de Grist.</li>
        <li><strong>Lier le Kanban à une Page</strong> (« Sélectionner par » de Grist) : c'est toujours le projet choisi dans ⚙ qui commande. La liaison ne fait que réduire les cartes envoyées au Kanban ; si elle désigne un autre projet, le Kanban reste vide. Pour suivre un autre projet, ajoutez un autre Kanban.</li>
        <li><strong>＋ Vue</strong> : crée une vue à partir de l'affichage actuel, <strong>🔒 pour vous</strong> (par défaut : gardée aussitôt dans votre navigateur) ou <strong>👥 pour tous</strong> (puis cliquez sur <strong>Enregistrer</strong> de Grist pour la garder). Le menu <strong>⋯</strong> de l'onglet actif permet de la renommer, de la supprimer, ou de copier une vue partagée en vue perso pour l'adapter sans gêner les autres. Pour changer une vue 🔒 en 👥, ou l'inverse : <strong>Gérer la vue</strong>, onglet Vue.</li>
        <li><strong>👤 Qui suis-je ?</strong> (en haut à droite) : indiquez votre nom, une fois (rien à enregistrer). Le filtre sur la colonne « Assigné à » propose alors <strong>👤 Moi</strong>, qui montre vos propres cartes ; dans une vue partagée, il montre à chacun les siennes.</li>
        <li><strong>🔽 Filtres</strong>, <strong>⇅ Trier</strong> et <strong>▦ Colonnes</strong> : ces boutons résument la vue et ouvrent <strong>Gérer la vue</strong>, qui règle son nom, ses filtres (« EPIC est … », « Assigné n'est pas … »), son tri et ses colonnes. <strong>💾 Enregistrer</strong> garde tout, <strong>Annuler</strong> ne change rien. Sans vue active, 💾 en crée une nouvelle. Dans le filtre d'une référence, et dans les menus EPIC ou Assigné à de la fiche et de la création, le bouton <strong>Afficher ▾</strong> montre des attributs de chaque valeur (la priorité d'un EPIC…), si la table a une colonne ajoutée « depuis la référence ».</li>
        <li><strong>Tri</strong> : range les cartes de chaque colonne selon n'importe quelle colonne (échéance, priorité, titre, # numéro…), puis selon une deuxième à égalité. Les cartes sans valeur restent en bas.</li>
        <li><strong>🔍 Rechercher</strong> (en haut) : garde les cartes qui contiennent tous les mots tapés, dans n'importe quelle colonne, sans tenir compte des accents ni des majuscules ; <strong>#203</strong> retrouve une carte par son numéro. Elle porte sur toutes les cartes du projet : celles que la vue masque apparaissent en pointillés, avec la raison. Elle ne s'enregistre nulle part : Échap l'efface.</li>
        <li><strong>Cartes</strong> : glissez une carte dans une autre colonne pour changer son statut ; cliquez dessus pour ouvrir sa fiche. Dans la fiche, la bande <strong>⛔ Bloquée par / ➡️ Bloque</strong> relie la carte à celles qu'elle attend ou qu'elle retient ; dans la description, <strong>Ctrl + V</strong> (ou un glisser-déposer) ajoute une image, rangée dans la table « Images » (voir ⚙ ⑤).</li>
        <li><strong>⛓ Enchaînement</strong> (dans la barre, si les liens sont associés dans ⚙ ②) : montre les mêmes cartes reliées par des flèches, un cadre par EPIC. Une carte est toujours à droite de celles qu'elle attend ; en pointillés, les cartes liées qui sont hors de la vue, d'un autre EPIC ou d'un autre projet. Cliquez sur une carte pour ouvrir sa fiche et changer ses liens ; <strong>📌 Kanban</strong> ramène aux colonnes.</li>
        <li><strong>⚠️ Deux « Enregistrer »</strong> : <strong>💾 Enregistrer</strong> garde les réglages dans la vue ; pour une vue 👥 partagée, le bouton <strong>Enregistrer</strong> de Grist, en haut à droite, l'inscrit ensuite dans le document, pour tous. Sans ce dernier clic, elle est perdue au rechargement de la page, comme les réglages de ⚙. Les vues 🔒 personnelles, les cartes, l'onglet actif et votre nom sont gardés aussitôt.</li>
      </ol>
      <p class="aide-plus"><a href="${URL_AIDE}" target="_blank" rel="noopener">📖 En savoir plus (mode d'emploi complet)</a></p>
    </div>`;
  // La fenêtre passe au-dessus de tout : on la ferme d'abord
  document.getElementById('aide-creer')?.addEventListener('click', () => {
    fenetreAide.fermer();
    ouvrirNomVue('creer', document.getElementById('vue-ajouter'));
  });
  document.getElementById('aide-mes-taches')?.addEventListener('click', () => {
    fenetreAide.fermer();
    ouvrirMesTaches();
  });
}

function getOrderedStatuts(statutList, view) {
  // ✨ preferredOrder s'applique désormais à toutes les vues qui le définissent
  const preferred = (view.preferredOrder && view.preferredOrder.length > 0) ? view.preferredOrder : [];
  const inPreferred = preferred.filter(s => statutList.includes(s));
  const inSaved     = STATE.columnOrder.filter(s => statutList.includes(s) && !inPreferred.includes(s));
  const rest        = statutList.filter(s => !inPreferred.includes(s) && !STATE.columnOrder.includes(s)).sort((a, b) => a.localeCompare(b, 'fr'));
  return [...inPreferred, ...inSaved, ...rest];
}

/* ── Colonne DOM ─────────────────────────────────────────────── */
function buildColumn(statut, cards, palette, totalFiltered, view) {
  const col = document.createElement('div');
  // Colonne absente de la vue, montrée le temps d'une recherche (#350)
  const ajoutee = view.preferredOrder.length > 0 && !view.preferredOrder.includes(statut);
  col.className      = 'column' + (ajoutee ? ' hors-vue' : '');
  if (ajoutee) col.title = 'Colonne masquée par la vue, affichée le temps de la recherche';
  col.dataset.statut = statut;
  col.style.background   = palette.bg;
  col.style.borderColor  = palette.accent + '60';

  // Header
  const header = document.createElement('div');
  header.className = 'column-header';
  // Pas de déplacement pendant une recherche : les colonnes affichées ne sont pas celles de la vue
  header.draggable = !rechercheActive();

  const pct = totalFiltered > 0 ? Math.round((cards.length / totalFiltered) * 100) : 0;

  header.innerHTML = `
    <div class="column-title-wrap">
      ${'<span class="column-drag-handle">⠿</span>'}
      <span class="column-title" style="color:${palette.text}">${escHtml(statut)}</span>
    </div>
    <span class="column-count">${cards.length}</span>
  `;

  if (cards.length > 0 && totalFiltered > 0) {
    const progWrap = document.createElement('div');
    progWrap.className = 'column-progress-bar';
    const progFill = document.createElement('div');
    progFill.className = 'column-progress-fill';
    progFill.style.width = pct + '%';
    progFill.style.background = palette.accent;
    progWrap.appendChild(progFill);
    header.appendChild(progWrap);
  }

  col.appendChild(header);

  // Liste de cartes
  const list = document.createElement('div');
  list.className      = 'cards-list';
  list.dataset.statut = statut;
  cards.forEach(r => list.appendChild(buildCard(r, palette)));
  col.appendChild(list);

  // Bouton ajout
  const addBtn = document.createElement('button');
  addBtn.className = 'btn-add-card';
  addBtn.dataset.statut = statut;
  addBtn.innerHTML = `<span class="add-icon">＋</span> Ajouter une carte`;
  addBtn.addEventListener('click', () => ouvrirNouvelleCarte(statut));
  col.appendChild(addBtn);

  // Drag cartes
  list.addEventListener('dragover',  onDragOver);
  list.addEventListener('dragenter', onDragEnter);
  list.addEventListener('dragleave', onDragLeave);
  list.addEventListener('drop',      onDrop);

  // Drag colonnes

  header.addEventListener('dragstart', onColumnHeaderDragStart);
  header.addEventListener('dragend',   onColumnHeaderDragEnd);
  col.addEventListener('dragover',  onColumnDragOver);
  col.addEventListener('dragleave', onColumnDragLeave);
  col.addEventListener('drop',      onColumnDrop);
  return col;
}

/* ── Carte DOM ───────────────────────────────────────────────── */
function buildCard(record, palette) {
  const card = document.createElement('div');
  card.className  = 'card' + (record.id === STATE.selectedId ? ' selected' : '');
  card.dataset.id = record.id;
  card.draggable  = true;
  card.style.borderLeftColor = palette.accent;

  //Bouton de modification
  const editBtn = document.createElement('button');
  editBtn.className   = 'card-edit-btn';
  editBtn.title       = 'Modifier';
  editBtn.textContent = '✏️';
  editBtn.addEventListener('click', (e) => { e.stopPropagation(); openEditPanel(record.id); });
  card.appendChild(editBtn);

  //Bouton de suppression
  const deleteBtn = document.createElement('button');
  deleteBtn.className   = 'card-delete-btn';
  deleteBtn.title       = 'Supprimer';
  deleteBtn.textContent = '🗑️';
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteCard(record.id, getField(record, 'titre') || '(sans titre)');
  });
  card.appendChild(deleteBtn);

  const titre = getField(record, 'titre') || '(sans titre)';
  const titleEl = document.createElement('div');
  titleEl.className   = 'card-title';
  titleEl.textContent = titre;
  card.appendChild(titleEl);

  // La carte est un aperçu : titre, EPIC, puis priorité, personne(s) et
  // échéance. Le détail (dont la description) se lit dans la fiche.

  // EPIC : sous le titre, en petit et en italique, comme dans la fiche
  const epic = getField(record, 'epic');
  if (epic) {
    const epicEl = document.createElement('div');
    epicEl.className   = 'card-epic';
    epicEl.textContent = '🏷️ ' + (typeof epic === 'number' ? getReferenceName('epic', epic) : epic);
    card.appendChild(epicEl);
  }

  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const priorite = getField(record, 'priorite');
  if (priorite) footer.appendChild(buildPrioBadge(priorite));

  // Assigné : afficher le nom si c'est une référence
  const assigne = getField(record, 'assigne');
  if (assigne) {
    const assigneDisplay = typeof assigne === 'number' ? (nomAffiche('assigne', assigne) || String(assigne)) : assigne;
    footer.appendChild(buildBadge('👤 ' + assigneDisplay, 'badge-assigne'));
  }

  const date = getField(record, 'date');
  if (date) footer.appendChild(buildBadge('📅 ' + formatDate(date), 'badge-date'));

  // Enchaînement (#183) : « ⛔ n » cartes à terminer avant, « ➡️ n » cartes
  // qui attendent ; liste au survol. Rien si la carte est terminée ou « autre ».
  Liens.badges(INDEX_LIENS, record.id, STATE.classesStatut).forEach(b => footer.appendChild(b));

  // Numéro de la carte (#203), en petit gris, poussé à droite du pied : c'est
  // le numéro de ligne Grist, celui qu'on cite (« #183 ») dans les échanges.
  const numero = document.createElement('span');
  numero.className   = 'card-id';
  numero.textContent = '#' + record.id;
  footer.appendChild(numero);

  card.appendChild(footer);
  if (rechercheActive()) Filtres.marquerHorsVue(card, raisonsHorsVue(record));   // #350

  card.addEventListener('dragstart', onDragStart);
  card.addEventListener('dragend',   onDragEnd);
  // Un clic ouvre la fiche de la carte (et sélectionne la ligne dans Grist,
  // ce que fait openEditPanel). Pas de conflit avec le glisser-déposer : le
  // navigateur n'émet pas de « click » quand la carte a été déplacée.
  card.addEventListener('click', () => openEditPanel(record.id));

  return card;
}

function buildBadge(text, cssClass) {
  const b = document.createElement('span');
  b.className = 'badge ' + cssClass;
  b.textContent = text;
  return b;
}

function buildPrioBadge(val) {
  return buildBadge('● ' + val, 'badge ' + classePriorite(val));
}

/** Classe CSS (couleur) d'une priorité : haute, moyenne, basse ou neutre. */
function classePriorite(val) {
  const v = String(val).toLowerCase();
  if (/haute|high|urgent|critique/i.test(v)) return 'badge-prio-haute';
  if (/moyen|medium|normal/i.test(v))        return 'badge-prio-moyenne';
  if (/bas|low|faible/i.test(v))             return 'badge-prio-basse';
  return 'badge-prio-default';
}

/* ══════════════════════════════════════════════════════════════
   5. NOUVELLE CARTE
   ══════════════════════════════════════════════════════════════
   Une carte se crée dans la fiche elle-même (#356, #357), et non plus dans
   une fenêtre à part : mêmes pastilles, même description en Markdown avec ses
   images. Le dessin est donc celui de la section 6 ; ici, seulement ce qui
   est propre à la création :
     - les valeurs de départ (statut de la colonne, filtres de la vue) ;
     - la ligne envoyée à Grist (rien n'est créé avant « Créer la carte »).

   D'après la vue (#186), règles communes dans ../_commun/filtres.js : une
   carte créée dans une vue filtrée reçoit les valeurs que la vue impose ; les
   menus montrent d'abord les valeurs de la vue ; un avis prévient, avant la
   création, si la carte sera masquée. */

/** Champs du Kanban remplis par la fiche, ou par le Kanban lui-même (projet). */
const CHAMPS_NOUVELLE_CARTE = ['titre', 'description', 'priorite', 'statut', 'epic', 'assigne', 'date', 'projet', 'bloque', 'bloqueePar'];

/**
 * Ouvre une fiche vide, en grand, pour créer une carte dans la colonne `statut`.
 *   garder : facultatif, { champ: valeur } repris de la carte précédente
 *            (« Créer et en ajouter une autre »)
 */
async function ouvrirNouvelleCarte(statut, garder = {}) {
  // Projet du Kanban : pas de création de carte tant que le projet n'est pas
  // choisi (sinon la tâche serait créée sans projet, donc « orpheline »).
  if (STATE.mapping.projet && !STATE.projetKanban) {
    showToast('⚠️ Choisissez d\'abord le projet du Kanban dans ⚙', 3500);
    return;
  }
  await assurerReferences(); // correspondances numéro ↔ nom à jour
  await chargerLiens();      // cartes proposées dans l'enchaînement (#183)
  const vue = await preparerVueNouvelleCarte();
  // En grand (#356) : voir dispositionNouvelle, section 6
  FICHE.nouvelle({ ...vue, depart: ligneDeDepart(statut, vue.valeurs, garder) });
}

/**
 * Ligne « vierge » d'où part la fiche : { colId: valeur }. Les références y
 * sont des numéros de ligne. Ces valeurs ne comptent pas comme une saisie :
 * fermer la fiche sans y avoir touché ne demande pas de confirmation.
 */
function ligneDeDepart(statut, valeursVue, garder) {
  const m = STATE.mapping;
  const ligne = { id: null };
  const poser = (key, valeur) => { if (m[key]) ligne[m[key]] = valeur; };

  poser('statut', statut);   // la colonne où l'on a cliqué « + » l'emporte sur la vue
  poser('priorite', valeursVue[m.priorite] || '');

  // EPIC : seulement s'il est proposé (EPICs du projet du Kanban, #144)
  const epicVue = valeursVue[m.epic] || '';
  if (REFS.epic) {
    const trouve = getReferenceOptions('epic').find(e => e.nom === epicVue || e.id === epicVue);
    poser('epic', trouve ? [trouve.id] : []);
  } else poser('epic', epicVue);

  // Assigné à : personne de la vue, ou « 👤 Moi » si le filtre le contient (#202)
  const personneVue = valeursVue[m.assigne];
  if (REFS.assigne) {
    const equipe = getReferenceOptions('assigne');
    const ids = personneVue ? nomsVersIds('assigne', personneVue) : [moiDuFiltre()];
    poser('assigne', ids.filter(id => equipe.some(c => c.id === id)));
  } else poser('assigne', personneVue || '');

  Object.entries(garder).forEach(([key, valeur]) => poser(key, valeur));
  return ligne;
}

/**
 * Ce que la vue active impose à une nouvelle carte :
 *   valeurs : { colId: valeur affichée } des filtres « est » à une seule valeur ;
 *   cachees : colonnes hors du formulaire préremplies sans rien demander,
 *             [{ colId, libelle, affichee, ecrite }] (écrites avec la carte) ;
 *   vides   : colonnes hors du formulaire qui resteront vides (pour l'avis).
 * Les colonnes calculées par une formule ne sont ni l'un ni l'autre :
 * leur valeur n'est connue qu'après la création.
 */
async function preparerVueNouvelleCarte() {
  const valeurs = Filtres.valeursAPreremplir(STATE.filters, remplacerMoi);
  const cachees = [], vides = [];
  if (!DOC) return { valeurs, cachees, vides };
  const formulaire = CHAMPS_NOUVELLE_CARTE.map(k => STATE.mapping[k]).filter(Boolean);
  for (const c of DOC.colonnes(getTableName())) {
    if (c.formule || formulaire.includes(c.colId)) continue;
    const affichee = valeurs[c.colId];
    let ecrite;
    try {
      if (affichee !== undefined) ecrite = await Colonnes.valeurAEcrire(DOC, getTableName(), c.colId, affichee);
    } catch (err) {
      console.warn(`Kanban – préremplissage de « ${c.colId} » impossible :`, err);
    }
    if (ecrite !== undefined) cachees.push({ colId: c.colId, libelle: libelleColonne(c.colId), affichee, ecrite });
    else vides.push(c.colId);
  }
  return { valeurs, cachees, vides };
}

/** Libellé d'une colonne, tel que l'affichent les filtres (« EPIC », « Assigné à »…). */
function libelleColonne(colId) {
  return (STATE.colonnesTriables.find(c => c.colId === colId) || {}).label || colId;
}

/** La valeur affichée `valeur` de la colonne `colId` garde-t-elle la carte dans la vue ? */
function dansLaVue(colId, valeur) {
  return Filtres.valeurDansLaVue(STATE.filters, colId, valeur, remplacerMoi);
}

/**
 * La carte telle qu'elle sera créée, en valeurs affichées (noms des
 * références), pour la comparer aux filtres : champs de la fiche, colonnes
 * préremplies, et '' pour les colonnes qui resteront vides.
 */
function carteACreer() {
  const m = STATE.mapping;
  const { cachees, vides } = FICHE.etat().vue;
  const carte = {};
  vides.forEach(colId => { carte[colId] = ''; });
  cachees.forEach(c => { carte[c.colId] = c.affichee; });
  ['statut', 'priorite'].forEach(key => { if (m[key]) carte[m[key]] = valeurFiche(key) || ''; });
  ['epic', 'assigne'].forEach(key => {
    if (m[key]) carte[m[key]] = REFS[key] ? idsFiche(key).map(id => nomAffiche(key, id)) : valeurFiche(key) || '';
  });
  return carte;
}

/** Libellés des colonnes dont les filtres masqueront la carte une fois créée ([] : visible). */
function filtresQuiMasquent() {
  const masquee = Filtres.filtresNonRespectes(carteACreer(), STATE.filters, remplacerMoi);
  // « Chef de projet ou Contributeurs » pour un filtre sur plusieurs colonnes (#281)
  return [...new Set(masquee.map(f => Filtres.colonnesDe(f).map(libelleColonne).join(' ou ')))];
}

/** Ligne à envoyer à Grist : { colId: valeur au format d'écriture }, sans les champs vides. */
function champsNouvelleCarte() {
  const m = STATE.mapping;
  const champs = {};
  FICHE.etat().vue.cachees.forEach(c => { champs[c.colId] = c.ecrite; });   // d'après la vue (#186)
  if (m.projet && STATE.projetKanban) champs[m.projet] = STATE.projetKanban;
  ['titre', 'statut', 'description', 'priorite', 'epic', 'assigne', 'date', 'bloqueePar', 'bloque'].forEach(key => {
    if (!m[key]) return;
    const ecrite = valeurAEcrireFiche(key, REFS[key] ? idsFiche(key) : valeurFiche(key));
    if (ecrite !== null && ecrite !== undefined && ecrite !== '' && ecrite !== 0) champs[m[key]] = ecrite;
  });
  if (champs[m.titre]) champs[m.titre] = String(champs[m.titre]).trim();
  return champs;
}

/**
 * « Créer et en ajouter une autre » : prépare la fiche d'après, avec ce que
 * partagent souvent des cartes créées à la suite (statut, EPIC, personnes).
 * Renvoie la fonction que le moteur appellera une fois la carte créée.
 */
function preparerCarteSuivante() {
  const statut = String(valeurFiche('statut') || '');
  const garder = {
    epic:    REFS.epic    ? idsFiche('epic')    : valeurFiche('epic'),
    assigne: REFS.assigne ? idsFiche('assigne') : valeurFiche('assigne'),
  };
  return () => ouvrirNouvelleCarte(statut, garder);
}

async function deleteCard(recordId, titre) {
  // Enchaînement (#183) : les liens de la carte disparaissent avec elle
  if (liensAssocies()) await chargerLiens();
  const liens = Liens.messageSuppression(INDEX_LIENS, recordId);
  const confirmed = window.confirm(`Supprimer définitivement la carte « ${titre} » ?${liens}`);
  if (!confirmed) return;

  try {
    await grist.docApi.applyUserActions([['RemoveRecord', getTableName(), recordId]]);
    showToast(`✓ Carte « ${titre} » supprimée`);

    if (STATE.selectedId === recordId) STATE.selectedId = null;
    if (FICHE.etat().id === recordId) FICHE.fermer();

  } catch (err) {
    showToast(`⚠️ Erreur suppression : ${err.message || err}`, 4000);
    console.error('Kanban – erreur suppression:', err);
  }
}

/* ══════════════════════════════════════════════════════════════
   6. PANNEAU D'ÉDITION
   ══════════════════════════════════════════════════════════════ */

/*
 * Ouvrir, modifier, créer, sauvegarder, demander avant d'abandonner une
 * saisie : c'est le moteur commun avec la Galerie et la Liste
 * (../_commun/moteur-fiche.js). Ici, ce qui est propre au Kanban : le dessin
 * de la fiche, l'enchaînement des cartes et les messages.
 *
 * Particularité : les modifications en attente (FICHE.etat().modifs) sont
 * rangées par CHAMP du Kanban ('statut', 'epic'…), et les références y sont
 * des listes de numéros. valeursAEcrire les traduit pour Grist.
 */
const FICHE = MoteurFiche.creer({
  nom:      'Kanban',
  panneau:  document.getElementById('fiche'),
  table:    getTableName,
  lignes:   () => STATE.records,
  colTitre: () => 'titre',
  dessiner: dessinerFiche,
  selectionner:  (id) => grist.setSelectedRows([id]),
  aEcrire:       valeursAEcrire,
  avantEcriture: controlerAvantEcriture,
  messageSauve:  messageSauve,
  messageCree:   messageCree,
  libelleCreer:  '✓ Créer la carte',
  dispositionNouvelle: 'centre',
  suivante:      preparerCarteSuivante,
  // Sur le côté, on réserve la place de la fiche ; au centre, elle recouvre le tableau
  surDisposition: (d) => document.getElementById('board').classList.toggle('panel-open', d === 'cote'),
});

/**
 * Ce que montre la fiche :
 *   record : la carte telle que Grist l'a envoyée (ou la ligne de départ
 *            d'une nouvelle carte) ;
 *   zones  : les parties redessinées à chaque choix { encart, ligneEpic, avis }.
 */
const DESSIN = { record: null, zones: null };

/** Ouvre la fiche d'une carte, une fois à jour ce dont son dessin a besoin. */
async function openEditPanel(recordId) {
  if (!STATE.records.some(r => r.id === recordId)) return;
  await assurerReferences(); // correspondances numéro ↔ nom
  await chargerLiens();      // liens « Bloque / Bloquée par » (#183)
  FICHE.ouvrir(recordId);
}

/*
 * Fiche d'une carte, en forme « dense » (styles dans ../_commun/fiche.css) :
 *   - à gauche, le titre, et dessous l'EPIC en petit et en italique
 *     (un clic ouvre le menu pour le choisir, le changer ou le retirer) ;
 *   - à droite (au centre) ou sous le titre (sur le côté), les pastilles
 *     Statut, Priorité, Assigné(s) et Échéance ; un clic sur l'une d'elles
 *     ouvre un petit menu pour la changer ;
 *   - dessous, la description en Markdown.
 * Le contenu et le comportement sont les mêmes dans les deux dispositions ;
 * seule la mise en page change.
 * Chaque changement est noté (FICHE.noter) et enregistré par « Sauvegarder ».
 * Sert aussi à créer une carte : `record` est alors la ligne de départ, sans
 * numéro (voir ligneDeDepart).
 * Appelée par le moteur, avec l'état de la fiche.
 */
function dessinerFiche({ id, nouvelle, vue }) {
  const record = nouvelle ? vue.depart : STATE.records.find(r => r.id === id);
  if (!record) return;   // carte que Grist n'envoie plus (filtrée) : la fiche reste telle quelle
  Fiche.fermerMenu();   // un menu resté ouvert viserait l'ancienne fiche
  DESSIN.record = record;
  // Numéro de la carte (#203), dans la barre de la fiche, au-dessus du titre
  document.getElementById('fiche-libelle').textContent = nouvelle ? '＋ Nouvelle carte' : '✏️ Détails de la carte';
  document.getElementById('fiche-numero').textContent = nouvelle ? '' : '· #' + record.id;
  const body = document.getElementById('fiche-corps');
  body.innerHTML = '';

  const entete = document.createElement('div');
  entete.className = 'fiche-entete';
  const principal = document.createElement('div');
  principal.className = 'fiche-entete-principal';
  const encart = document.createElement('div');
  encart.className = 'fiche-entete-pastilles';
  entete.append(principal, encart);
  body.appendChild(entete);

  // Titre sur plusieurs lignes si besoin (voir champTitre dans _commun/fiche.js)
  const titleInput = Fiche.champTitre(getField(record, 'titre') || '', {
    placeholder:   nouvelle ? 'Titre de la nouvelle carte' : 'Titre de la carte…',
    surChangement: (texte) => FICHE.noter('titre', texte),
  });
  const ligneEpic = document.createElement('div');
  principal.append(titleInput, ligneEpic);
  // Avis « la carte sera masquée par la vue », sous l'en-tête (voir majAvisFiche)
  const avis = document.createElement('div');
  avis.id = 'fiche-avis-vue';
  body.appendChild(avis);
  DESSIN.zones = { encart, ligneEpic, avis };

  // Enchaînement (#183) : cartes qui bloquent celle-ci, et cartes qu'elle
  // bloque. Écrit à « Sauvegarder », comme le reste ; Grist met alors à jour
  // les cartes liées. Exception (#222) : une carte créée depuis la bande est
  // enregistrée aussitôt, avec son lien (voir creerCarteLiee).
  if (liensAssocies()) {
    // Nouvelle carte : numéro 0, et rien à créer ni à ouvrir depuis la bande
    body.appendChild(bandeLiens(nouvelle ? 0 : record.id, getField(record, 'titre') || '',
      (liens, { dejaEnregistre } = {}) => {
        ['bloqueePar', 'bloque'].forEach(key => {
          if (!STATE.mapping[key]) return;
          // Lien déjà écrit dans Grist : rien à sauvegarder de ce côté, sauf
          // s'il a déjà des modifications en attente (la liste notée doit
          // alors inclure la nouvelle carte, sinon « Sauvegarder » l'effacerait).
          if (dejaEnregistre && !(key in FICHE.etat().modifs)) return;
          FICHE.noter(key, liens[key]);
        });
      },
      nouvelle ? undefined : (id) => openEditPanel(id),
      nouvelle ? undefined : creerCarteLiee));
  }

  if (STATE.mapping.description) {
    // Description en Markdown : affichée mise en forme, modifiable en brut.
    const row = document.createElement('div'); row.className = 'edit-prop edit-prop-description';
    const label = document.createElement('div'); label.className = 'edit-prop-label';
    label.innerHTML = `<span class="prop-icon">${PROP_ICONS.description}</span>${PROP_LABELS.description}`;
    const wrap = document.createElement('div');
    // Une image collée ou glissée va dans la table des images (#330,
    // ../_commun/images.js) ; sa source dit de quelle carte elle vient.
    const source = nouvelle ? `${getTableName()} (nouvelle carte)` : `${getTableName()} #${record.id}`;
    wrap.appendChild(Fiche.champMarkdown(getField(record, 'description'),
      (texte) => FICHE.noter('description', texte),
      {
        images: (fichier) => Images.collerPour(fichier, STATE.images, DOC, source),
        enSaisie: nouvelle,   // rien à lire encore : on écrit directement
      }));
    row.append(label, wrap);
    body.appendChild(row);
  }

  majPastillesFiche();
}

/* ── Pastilles de la fiche ───────────────────────────────────── */

/** Valeur d'un champ dans la fiche : la valeur modifiée si elle existe, sinon celle de Grist. */
function valeurFiche(key) {
  const f = FICHE.etat().modifs;
  return key in f ? f[key] : getField(DESSIN.record, key);
}

/** Pour un champ de référence : numéros de ligne actuels dans la fiche (liste). */
function idsFiche(key) {
  const f = FICHE.etat().modifs;
  if (key in f) return Array.isArray(f[key]) ? f[key] : (f[key] ? [f[key]] : []);
  return nomsVersIds(key, getField(DESSIN.record, key));
}

/** (Re)construit les pastilles et la ligne de l'EPIC, d'après les valeurs actuelles. */
function majPastillesFiche() {
  const { encart, ligneEpic } = DESSIN.zones;
  encart.innerHTML = '';
  if (STATE.mapping.statut)   encart.appendChild(pastilleStatut());
  if (STATE.mapping.priorite) encart.appendChild(pastillePriorite());
  if (STATE.mapping.assigne)  encart.append(...pastillesAssigne());
  if (STATE.mapping.date)     encart.appendChild(pastilleDate());
  ligneEpic.innerHTML = '';
  if (STATE.mapping.epic) ligneEpic.appendChild(rappelEpic());
  majAvisFiche();
}

/** Note un changement fait depuis un menu, puis redessine les pastilles. */
function changerDepuisMenu(key, valeur) {
  FICHE.noter(key, valeur);
  majPastillesFiche();
}

/** Pastille cliquable ; « vide » = valeur absente (pointillés « + … »). */
function boutonPastille(texte, { vide = false, classe = '', titre = '', surClic }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'fiche-pastille' + (vide ? ' fiche-pastille-vide' : '') + (classe ? ' ' + classe : '');
  b.textContent = texte;
  b.title = titre;
  b.addEventListener('click', (e) => { e.stopPropagation(); surClic(b); });
  return b;
}

/** Options d'un menu pour un champ de référence, ou, à défaut, pour un champ texte. */
function optionsMenu(key, idsActuels) {
  if (REFS[key]) {
    return optionsProposees(key, idsActuels).map(o => ({ valeur: o.id, libelle: o.nom || `(ligne ${o.id})` }));
  }
  return getUniqueFieldValues(key).map(v => ({ valeur: v, libelle: v }));
}

/**
 * Menu de choix d'un champ de référence du Kanban (EPIC, Assigné à…) : les
 * options de optionsMenu, et les attributs de la référence s'il y en a (#226),
 * avec le bouton « Afficher ▾ » en tête du menu. Générique : vaut pour toute
 * colonne Référence ou Liste de références associée au champ `key`.
 *   reglages : selection, multiple, vide, valeurVide, surChoix (voir Fiche.menuChoix)
 *   selonVue : true dans « Nouvelle carte » (#186) : valeurs de la vue
 *              d'abord, puis un séparateur « Hors de la vue »
 * Au-delà de Fiche.SEUIL_RECHERCHE valeurs (seuil commun avec la Galerie et
 * la Liste), un champ de recherche s'ajoute en tête du menu (#227).
 */
function menuChamp(ancre, key, idsActuels, { selonVue = false, ...reglages }) {
  if (!REFS[key]) return menuTexte(ancre, key, reglages);
  let options = optionsMenu(key, idsActuels);
  const libelles = new Map(options.map(o => [o.valeur, o.libelle]));
  if (selonVue) options = Filtres.rangerSelonVue(options, o => dansLaVue(STATE.mapping[key], o.libelle));
  return Fiche.menuChoix(ancre, {
    ...reglages,
    recherche: true,
    options,
    attributs: attributsPourMenu(STATE.mapping[key], (v) => libelles.get(v)),
  });
}

/**
 * Menu d'une colonne de texte libre : les valeurs déjà utilisées, « vide » en
 * dernier, et la possibilité d'en taper une nouvelle.
 */
function menuTexte(ancre, key, { vide, surChoix }) {
  return Fiche.menuRecherche(ancre, {
    options:     [...optionsMenu(key, []), { valeur: '', libelle: vide }],
    placeholder: 'Choisir ou saisir…',
    surChoix,
    creer:       surChoix,
  });
}

/**
 * Valeurs proposées pour une pastille Statut ou Priorité : choix déclarés dans
 * Grist, puis autres valeurs présentes. Pour une nouvelle carte, celles de la
 * vue d'abord, puis « Hors de la vue » (#186).
 */
function optionsPastille(key) {
  const col = STATE.mapping[key];
  const valeurs = statutsDeColonne(col, [...STATE.records, DESSIN.record]);
  const options = valeurs.map(v => ({ valeur: v, libelle: v }));
  return FICHE.etat().nouvelle ? Filtres.rangerSelonVue(options, o => dansLaVue(col, o.valeur)) : options;
}

function pastilleStatut() {
  const statut = String(valeurFiche('statut') || '');
  const b = boutonPastille(statut || '+ Statut', {
    vide: !statut, titre: 'Statut — cliquer pour changer',
    surClic: (ancre) => Fiche.menuChoix(ancre, {
      options: optionsPastille('statut'),
      selection: [statut],
      surChoix: (v) => changerDepuisMenu('statut', v),
    }),
  });
  // Même couleur que la colonne du tableau
  const palette = statut && couleurStatut(statut);
  if (palette) { b.style.background = palette.bg; b.style.color = palette.text; }
  return b;
}

/**
 * Rang dans PASTEL_PALETTE de la couleur d'un statut (#212) : celle choisie
 * dans ⚙, sinon celle de sa position (ordre des colonnes enregistré, puis
 * statuts connus), comme avant #212. Une fois retenue à « Appliquer », la
 * couleur suit le statut : déplacer une colonne ne la change plus.
 */
function rangCouleur(statut, statuts = statutsConnus({})) {
  const choisie = STATE.couleursStatut[statut];
  if (Number.isInteger(choisie) && choisie >= 0) return choisie % PASTEL_PALETTE.length;
  const i = STATE.columnOrder.indexOf(statut);
  const rang = i >= 0 ? i : Math.max(statuts.indexOf(statut), 0);
  return rang % PASTEL_PALETTE.length;
}

/** Couleurs (fond, accent, titre) de la colonne d'un statut, reprises par la fiche. */
function couleurStatut(statut) {
  return PASTEL_PALETTE[rangCouleur(statut)];
}

function pastillePriorite() {
  const prio = String(valeurFiche('priorite') || '');
  return boutonPastille(prio ? '● ' + prio : '+ Priorité', {
    vide: !prio, classe: prio ? classePriorite(prio) : '', titre: 'Priorité — cliquer pour changer',
    surClic: (ancre) => {
      const options = optionsPastille('priorite');
      const surChoix = (v) => changerDepuisMenu('priorite', v);
      // Colonne de texte encore vide : rien à proposer, on laisse saisir
      if (!options.length) return menuTexte(ancre, 'priorite', { vide: '— aucune —', surChoix });
      return Fiche.menuChoix(ancre, { options, selection: [prio], vide: '— aucune —', surChoix });
    },
  });
}

/** Une pastille « 👤 Nom » par personne assignée ; un clic sur l'une ouvre le choix. */
function pastillesAssigne() {
  const ref = REFS.assigne;
  const ids = ref ? idsFiche('assigne') : [];
  const ouvrir = (ancre) => menuChamp(ancre, 'assigne', ids, {
    selonVue: FICHE.etat().nouvelle,
    selection: ref ? ids : [valeurFiche('assigne')],
    multiple: Boolean(ref && ref.estListe),
    vide: '— personne —', valeurVide: ref ? 0 : '',
    surChoix: (v) => changerDepuisMenu('assigne', v),
  });
  const noms = ref
    ? ids.map(id => nomAffiche('assigne', id) || `(ligne ${id})`)
    : (valeurFiche('assigne') ? [String(valeurFiche('assigne'))] : []);
  if (!noms.length) return [boutonPastille('👤 + Assigner', { vide: true, titre: 'Assigné à', surClic: ouvrir })];
  return noms.map(nom => boutonPastille('👤 ' + nom, {
    classe: 'badge-assigne', titre: 'Assigné à — cliquer pour changer', surClic: ouvrir,
  }));
}

function pastilleDate() {
  const iso = dateVersIso(valeurFiche('date'));
  // « T00:00:00 » : date lue comme une date locale (sans décalage horaire)
  const texte = iso ? '📅 ' + new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR') : '📅 + Échéance';
  return boutonPastille(texte, {
    vide: !iso, classe: iso ? 'badge-date' : '', titre: 'Échéance — cliquer pour changer',
    surClic: (ancre) => Fiche.menuDate(ancre, { valeur: iso, surChoix: (d) => changerDepuisMenu('date', d) }),
  });
}

/** Date de Grist (secondes depuis 1970) ou texte → « AAAA-MM-JJ » ('' si aucune). */
function dateVersIso(v) {
  if (!v) return '';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  try {
    return (typeof v === 'number' ? new Date(v * 1000) : new Date(v)).toISOString().slice(0, 10);
  } catch (_) { return ''; }
}

/**
 * EPIC de la carte, en petit et en italique : une pastille discrète qui ouvre
 * le menu des EPICs du projet du Kanban, pour le choisir, le changer ou le
 * retirer (« — aucun — »). Jusqu'au 2026-12-06, un EPIC déjà enregistré
 * n'était pas modifiable.
 * Le menu garde toujours l'EPIC enregistré dans Grist, même s'il appartient à
 * un autre projet : on peut ainsi revenir en arrière avant de sauvegarder.
 * Comme dans « Nouvelle carte », les EPICs qui gardent la carte dans la vue
 * passent en tête du menu ; si le choix la fait sortir de la vue, l'avis de
 * la fiche le dit (majAvisFiche).
 */
function rappelEpic() {
  const ref = REFS.epic;
  const ids = ref ? idsFiche('epic') : [];
  const nom = ref ? (ids.length ? nomAffiche('epic', ids[0]) : '') : String(valeurFiche('epic') || '');
  // EPIC enregistré + EPIC choisi : tous deux restent proposés dans le menu
  const enregistres = ref ? nomsVersIds('epic', getField(DESSIN.record, 'epic')) : [];
  const aProposer = [...new Set([...enregistres, ...ids])];

  return boutonPastille(nom ? '🏷️ ' + nom : '🏷️ + Choisir un EPIC', {
    vide: !nom, classe: 'fiche-rappel',
    titre: nom ? 'EPIC — cliquer pour changer' : 'EPIC — cliquer pour choisir',
    surClic: (ancre) => menuChamp(ancre, 'epic', aProposer, {
      selonVue: true,
      selection: ref ? ids : [valeurFiche('epic')],
      vide: '— aucun —', valeurVide: ref ? 0 : '',
      surChoix: (v) => changerDepuisMenu('epic', v),
    }),
  });
}

/* ── Avis de la fiche : la carte va-t-elle sortir de la vue ? ────
   Même idée que l'avis de « Nouvelle carte » (#186) : si les valeurs
   choisies dans la fiche (EPIC, Statut, Priorité, Assigné à…) ne respectent
   plus les filtres de la vue, la carte disparaîtra du tableau à
   l'enregistrement. On le dit avant, pour que ce ne soit pas pris pour un bug. */

/**
 * La carte telle qu'elle sera après « Sauvegarder », en valeurs affichées
 * (noms des références), pour la comparer aux filtres. On part de la carte
 * reçue de Grist et on y reporte les modifications de la fiche. Sont retirées
 * (donc non jugées, voir Filtres.filtresNonRespectes) :
 *   - les colonnes calculées par une formule, dont la valeur peut changer avec
 *     la modification (ex. « EPIC › Priorite » quand l'EPIC change) ;
 *   - les modifications qu'on ne sait pas traduire en valeur affichée
 *     (échéance, liens Bloque / Bloquée par).
 */
function carteDeLaFiche() {
  const carte = { ...DESSIN.record };
  if (DOC) DOC.colonnes(getTableName()).forEach(c => { if (c.formule) delete carte[c.colId]; });
  Object.entries(FICHE.etat().modifs).forEach(([key, valeur]) => {
    const col = STATE.mapping[key];
    if (!col) return;
    if (REFS[key]) {
      // Numéros de ligne (0 = vide) → noms affichés
      const ids = (Array.isArray(valeur) ? valeur : [valeur]).filter(id => id > 0);
      carte[col] = ids.map(id => nomAffiche(key, id));
    } else if (['date', 'bloque', 'bloqueePar'].includes(key)) {
      delete carte[col];
    } else {
      carte[col] = valeur === null || valeur === undefined ? '' : valeur;
    }
  });
  return carte;
}

/**
 * Libellés des colonnes dont les filtres masqueront la carte après
 * « Sauvegarder » (ex. ['EPIC']), ou [] si elle reste dans la vue.
 * Seuls comptent les filtres que la carte respecte aujourd'hui et ne
 * respectera plus : une carte ouverte depuis la bande des liens, déjà hors
 * de la vue, ne déclenche pas d'alerte inutile.
 */
function sortieDeLaVue() {
  if (!DESSIN.record) return [];
  const avant = DESSIN.record;
  const masquee = Filtres.filtresNonRespectes(carteDeLaFiche(), STATE.filters, remplacerMoi)
    .filter(f => carteRespecte(avant, f));
  // « Chef de projet ou Contributeurs » pour un filtre sur plusieurs colonnes (#281)
  return [...new Set(masquee.map(f => Filtres.colonnesDe(f).map(libelleColonne).join(' ou ')))];
}

/** Redessine l'avis de la fiche (« ⚠️ … la carte sera masquée par la vue (EPIC) »). */
function majAvisFiche() {
  const zone = DESSIN.zones && DESSIN.zones.avis;
  if (!zone) return;
  if (FICHE.etat().nouvelle) {
    Filtres.dessinerAvisVue(zone, {
      preremplies: FICHE.etat().vue.cachees.map(c => ({ libelle: c.libelle, valeur: c.affichee })),
      masqueePar:  filtresQuiMasquent(),
    });
    return;
  }
  Filtres.dessinerAvisVue(zone, { masqueePar: sortieDeLaVue() });
}

/** Valeur d'un champ de la fiche → format d'écriture de Grist (null : cellule vidée). */
function valeurAEcrireFiche(key, valeur) {
  if (key === 'date') {
    const d = new Date(valeur);
    return !valeur ? null : (isNaN(d) ? valeur : Math.floor(d.getTime() / 1000));
  }
  const estListe = key === 'bloqueePar' || key === 'bloque' || (REFS[key] && REFS[key].estListe);
  // Liste de références (dont les liens, #183) : ['L', n1, n2, …]
  if (estListe) return valeur && valeur.length ? ['L', ...valeur] : null;
  // Référence simple : un numéro de ligne (0 = vide)
  if (REFS[key] && Array.isArray(valeur)) return valeur[0] || 0;
  return valeur;
}

/** Ce que la fiche envoie à Grist : { colId: valeur au format d'écriture }. */
function valeursAEcrire({ nouvelle, modifs }) {
  if (nouvelle) return champsNouvelleCarte();
  const champs = {};
  Object.entries(modifs).forEach(([key, valeur]) => {
    if (STATE.mapping[key]) champs[STATE.mapping[key]] = valeurAEcrireFiche(key, valeur);
  });
  return champs;
}

/**
 * Juste avant l'envoi : avertit si l'enchaînement est contredit (#183), nouveau
 * statut et nouveaux liens pris ensemble. Sur « Annuler », renvoie null : la
 * fiche garde sa saisie. Sinon, renvoie de quoi composer le message final.
 */
function controlerAvantEcriture({ id, nouvelle, modifs }) {
  const titre  = nouvelle ? String(modifs.titre).trim() : modifs.titre;
  const statut = nouvelle ? String(valeurFiche('statut') || '') : modifs.statut;
  const info = avertirEnchainement(id || 0, { titre, statut, bloqueePar: modifs.bloqueePar, bloque: modifs.bloque });
  if (info === null) return null;
  // Carte qui sort de la vue : on le rappelle dans le message, puisqu'elle va
  // disparaître du tableau (l'avis de la fiche l'annonçait déjà)
  return { info, titre, statut, masquee: nouvelle ? filtresQuiMasquent() : sortieDeLaVue() };
}

function messageSauve({ info, masquee }) {
  if (info) return info;
  if (masquee.length) return `✓ Modifications sauvegardées — la carte est masquée par la vue (${masquee.join(', ')})`;
  return '✓ Modifications sauvegardées';
}

function messageCree(_id, recue, { info, titre, statut, masquee }) {
  if (info) return info;
  if (masquee.length) return `✓ Carte « ${titre} » créée — elle est masquée par la vue (${masquee.join(', ')})`;
  if (recue === false) return `✓ Carte « ${titre} » créée — elle est peut-être masquée par un filtre de Grist`;
  return `✓ Carte « ${titre} » créée dans « ${statut} »`;
}

/* ══════════════════════════════════════════════════════════════
   7. DRAG & DROP — CARTES
   ══════════════════════════════════════════════════════════════ */

function onDragStart(e) {
  const card = e.currentTarget;
  STATE.drag.cardId     = Number(card.dataset.id);
  STATE.drag.fromStatut = card.closest('[data-statut]').dataset.statut;
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  removePlaceholder();
  STATE.drag = { cardId: null, fromStatut: null, placeholder: null };
}

function onDragEnter(e) {
  if (STATE.drag.cardId === null) return;
  e.preventDefault();
  e.currentTarget.closest('.column').classList.add('drag-over');
  insertPlaceholder(e.currentTarget, e.clientY);
}

function onDragLeave(e) {
  if (STATE.drag.cardId === null) return;
  if (e.currentTarget.contains(e.relatedTarget)) return;
  e.currentTarget.closest('.column').classList.remove('drag-over');
}

function onDragOver(e) {
  if (STATE.drag.cardId === null) return;
  e.preventDefault(); e.stopPropagation();
  e.dataTransfer.dropEffect = 'move';
  insertPlaceholder(e.currentTarget, e.clientY);
}

async function onDrop(e) {
  if (STATE.drag.cardId === null) return;
  e.preventDefault(); e.stopPropagation();
  const list     = e.currentTarget;
  const toStatut = list.dataset.statut;
  list.closest('.column').classList.remove('drag-over');
  removePlaceholder();
  if (toStatut === STATE.drag.fromStatut) return;

  // Enchaînement (#183) : sur « Annuler », la carte reste dans sa colonne
  const cardId = STATE.drag.cardId;
  const info = avertirEnchainement(cardId, { statut: toStatut });
  if (info === null) return;

  try {
    await grist.docApi.applyUserActions([['UpdateRecord', getTableName(), cardId, { [STATE.mapping.statut]: toStatut }]]);
    if (info) showToast(info, 6000);
    else showToast(`✓ Déplacé vers « ${toStatut} »`);
  } catch (err) {
    showToast(`⚠️ Erreur : ${err.message || err}`, 4000);
  }
}

function insertPlaceholder(list, mouseY) {
  if (!STATE.drag.placeholder) {
    STATE.drag.placeholder = document.createElement('div');
    STATE.drag.placeholder.className = 'drop-placeholder';
  }
  const ph    = STATE.drag.placeholder;
  const cards = [...list.querySelectorAll('.card:not(.dragging)')];
  let insertBefore = null;
  for (const c of cards) {
    const rect = c.getBoundingClientRect();
    if (mouseY < rect.top + rect.height / 2) { insertBefore = c; break; }
  }
  if (insertBefore) list.insertBefore(ph, insertBefore);
  else list.appendChild(ph);
}

function removePlaceholder() {
  if (STATE.drag.placeholder) { STATE.drag.placeholder.remove(); STATE.drag.placeholder = null; }
  document.querySelectorAll('.column.drag-over').forEach(el => el.classList.remove('drag-over'));
}

/* ══════════════════════════════════════════════════════════════
   8. DRAG & DROP — COLONNES
   ══════════════════════════════════════════════════════════════ */

function onColumnHeaderDragStart(e) {
  const col = e.currentTarget.closest('.column');
  STATE.colDrag.statut = col.dataset.statut;
  col.classList.add('column-dragging');
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', 'col'); } catch (_) {}
}

function onColumnHeaderDragEnd(e) {
  e.currentTarget.closest('.column').classList.remove('column-dragging');
  document.querySelectorAll('.column.column-drag-over').forEach(c => c.classList.remove('column-drag-over'));
  STATE.colDrag.statut = null;
}

function onColumnDragOver(e) {
  if (!STATE.colDrag.statut) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const col = e.currentTarget;
  if (col.dataset.statut !== STATE.colDrag.statut) col.classList.add('column-drag-over');
}

function onColumnDragLeave(e) {
  if (!STATE.colDrag.statut) return;
  if (e.currentTarget.contains(e.relatedTarget)) return;
  e.currentTarget.classList.remove('column-drag-over');
}

function onColumnDrop(e) {
  if (!STATE.colDrag.statut) return;
  e.preventDefault();
  const target = e.currentTarget.dataset.statut;
  e.currentTarget.classList.remove('column-drag-over');
  const source = STATE.colDrag.statut;
  STATE.colDrag.statut = null;
  if (source === target) return;

  const order = [...document.querySelectorAll('.column')].map(c => c.dataset.statut);
  const from  = order.indexOf(source);
  const to    = order.indexOf(target);
  if (from === -1 || to === -1) return;
  order.splice(from, 1); order.splice(to, 0, source);

  // Vue enregistrée avec une liste de colonnes : c'est son ordre qui change
  // (#196, #187). Sinon, ordre commun à tout le widget, comme avant.
  const vue = vueEnregistree(STATE.activeView);
  if (vue && vue.colonnes) {
    vue.colonnes = [...order.filter(s => vue.colonnes.includes(s)),
                    ...vue.colonnes.filter(s => !order.includes(s))];
    enregistrerVues(vue);
  } else {
    STATE.columnOrder = order;
    grist.setOption('columnOrder', STATE.columnOrder).catch(() => {});
  }
  renderBoard();
  showToast('✓ Ordre des colonnes mis à jour');
}

/* ══════════════════════════════════════════════════════════════
   8 bis. RÉFÉRENCES (correctif)
   ══════════════════════════════════════════════════════════════
   Pourquoi : Grist envoie au widget le NOM affiché d'une référence
   (ex. « Alice Durand »), mais une écriture doit fournir le NUMÉRO
   de la ligne visée (ex. 20). ../_commun/colonnes.js lit la structure du
   document (table visée, colonne affichée) puis la liste {id, nom} de
   toutes les lignes visées (Colonnes.lireReference). */

/**
 * (Re)lit la structure du document, puis REFS pour les champs EPIC, Assigné à et Projet.
 * Les anciennes références restent en place pendant la lecture, et si elle
 * échoue : vidées, le tableau ne saurait plus filtrer par projet et montrerait
 * les cartes de tous les projets (#369).
 * @param {Object} [doc] - structure déjà lue (structureAJour, #234) : pas de nouvelle lecture
 */
async function assurerReferences(doc = null) {
  await _tableNamePret; // le nom réel de la table doit être connu
  let lu = doc;
  try {
    lu = lu || await Colonnes.lireDocument();
  } catch (err) {
    console.error('Kanban – lecture de la structure du document impossible:', err);
    lu = DOC;   // la dernière structure connue
    if (!lu) { STATE.projetIllisible = true; return; }   // jamais lue : rien à relire
  }
  // Préparées à part, puis mises en place toutes ensemble, plus bas
  const nouvelles = { epic: null, assigne: null, projet: null };
  let projetIllisible = false;
  for (const key of ['epic', 'assigne', 'projet']) {
    const col = STATE.mapping[key];
    if (!col) continue;
    try {
      const ref = await Colonnes.lireReference(lu, getTableName(), col);
      if (ref) nouvelles[key] = { ...ref, colonne: col };
    } catch (err) {
      console.error(`Kanban – lecture de la référence « ${col} » impossible:`, err);
      // On garde l'ancienne, si elle concerne toujours la même colonne
      if (REFS[key] && REFS[key].colonne === col) nouvelles[key] = REFS[key];
      else if (key === 'projet') projetIllisible = true;
    }
  }

  // ✅ Projet du Kanban : pour chaque EPIC, retenir le numéro de son projet,
  // en cherchant dans la table des EPICs la colonne qui vise la table des projets.
  // La table des EPICs, déjà lue pour REFS.epic, n'est pas relue (lireLignes).
  if (nouvelles.epic && nouvelles.projet) {
    try {
      const colProjet = lu.colonneQuiVise(nouvelles.epic.tableVisee, nouvelles.projet.tableVisee);
      if (colProjet) {
        const lignes = await Colonnes.lireLignes(lu, nouvelles.epic.tableVisee);
        nouvelles.epic.options.forEach(o => {
          const i = lignes.id.indexOf(o.id);
          o.projetId = i !== -1 ? lignes[colProjet][i] : 0;
        });
      }
    } catch (err) {
      console.error('Kanban – lien EPIC → projet introuvable:', err);
    }
  }

  DOC = lu;
  Object.assign(REFS, nouvelles);
  STATE.projetIllisible = projetIllisible;
}

/**
 * Règle commune de relecture de la structure (#234, ../_commun/colonnes.js) :
 * appelée à chaque envoi de Grist et au retour dans le Kanban. La structure
 * n'est relue que si elle date de plus de 10 s ; si elle a changé (choix
 * ajouté, couleur, libellé…), les références, les colonnes du tri et des
 * filtres sont recalculées et le tableau redessiné.
 * Sans structure (pas encore lue, ou illisible), rien à faire : le
 * chargement (onOptions) et l'ouverture d'une fiche la lisent.
 */
async function structureAJour() {
  if (!DOC) return;
  const { doc, change } = await Colonnes.documentAJour(DOC);
  if (!change) return;
  await assurerReferences(doc);
  await chargerColonnesFiltrables();
  renderBoard();
}

/**
 * Référence d'une colonne de la table, lue dans une structure du document
 * relue pour l'occasion (listes de ⚙ : projets, personnes).
 * null si la colonne n'est pas une référence.
 */
async function lireReferenceFraiche(colId) {
  return Colonnes.lireReference(await Colonnes.lireDocument(), getTableName(), colId);
}

/** Nom affiché d'une ligne visée par un champ de référence ('' si inconnu). */
function nomAffiche(key, id) {
  const ref = REFS[key];
  const option = ref && ref.options.find(o => o.id === id);
  return option ? option.nom : '';
}

/**
 * Convertit la valeur reçue de Grist (nom, ou liste de noms) en numéros de ligne.
 * Accepte aussi une cellule invalide (texte seul) : si le texte correspond à un
 * nom connu, on retrouve le bon numéro, ce qui répare la cellule à l'enregistrement.
 */
function nomsVersIds(key, valeur) {
  const ref = REFS[key];
  if (!ref || valeur === null || valeur === undefined || valeur === '') return [];
  const noms = Array.isArray(valeur) ? valeur : [valeur];
  return noms
    .map(n => typeof n === 'number' ? n : (ref.options.find(o => o.nom === String(n)) || {}).id)
    .filter(id => id > 0);
}

/**
 * Lignes proposées dans la liste de choix d'un champ de référence.
 * Pour « Assigné à », on se limite à l'équipe projet choisie dans ⚙ (#148),
 * en gardant toujours les personnes déjà assignées : sinon, un simple
 * enregistrement les retirerait sans prévenir.
 */
function optionsProposees(key, idsActuels) {
  const ref = REFS[key];
  const equipe = key === 'assigne' ? idsEquipe() : null;
  if (equipe) {
    return ref.options.filter(o => equipe.includes(o.id) || idsActuels.includes(o.id));
  }
  // ✅ Projet du Kanban : seuls les EPICs du projet choisi (#144), en gardant
  // l'EPIC actuel de la carte même s'il appartient à un autre projet.
  if (key === 'epic' && STATE.projetKanban && ref.options.some(o => 'projetId' in o)) {
    return ref.options.filter(o => o.projetId === STATE.projetKanban || idsActuels.includes(o.id));
  }
  return ref.options;
}

/* ══════════════════════════════════════════════════════════════
   8 bis. LIENS « BLOQUE / BLOQUÉE PAR » (#183)
   ══════════════════════════════════════════════════════════════
   Le dessin et la recherche sont dans ../_commun/liens.js (commun avec la
   Galerie). Ici : la lecture des cartes et de leurs liens. La table est
   relue avec fetchTable, qui donne les numéros des cartes liées ; onRecords
   ne donne que leurs titres, ambigus si deux cartes portent le même. */

/** Cartes du document et leurs liens (voir Liens.indexer), relues à chaque ouverture de fiche. */
let INDEX_LIENS = new Map();

/** Vrai si au moins une des deux colonnes de liens est associée dans ⚙. */
function liensAssocies() {
  return Boolean(STATE.mapping.bloque || STATE.mapping.bloqueePar);
}

async function chargerLiens() {
  if (!liensAssocies()) { INDEX_LIENS = new Map(); return; }
  await _tableNamePret;
  try {
    const table = await grist.docApi.fetchTable(getTableName());
    INDEX_LIENS = Liens.indexer(table, {
      titre:      STATE.mapping.titre,
      statut:     STATE.mapping.statut,
      projet:     STATE.mapping.projet,
      bloque:     STATE.mapping.bloque,
      bloqueePar: STATE.mapping.bloqueePar,
    });
  } catch (err) {
    console.error('Kanban – lecture des liens impossible:', err);
  }
}

/** Cartes que l'on peut lier : celles du projet du Kanban (toutes, si aucun projet n'est choisi). */
function candidatsLiens() {
  const memeProjet = STATE.projetKanban && STATE.mapping.projet;
  return [...INDEX_LIENS.values()]
    .filter(c => !memeProjet || c.projet === STATE.projetKanban)
    .map(c => c.id);
}

/**
 * Bande « enchaînement » d'une carte (id 0 : carte en cours de création).
 * Un côté dont la colonne n'est pas associée est masqué (valeur null).
 * surCreer (facultatif) : voir creerCarteLiee.
 */
function bandeLiens(id, titre, surChangement, surOuvrir, surCreer) {
  const enregistree = INDEX_LIENS.get(id) || { bloqueePar: [], bloque: [] };
  return Liens.bande({
    index:      INDEX_LIENS,
    carte:      { id, titre },
    bloqueePar: STATE.mapping.bloqueePar ? enregistree.bloqueePar : null,
    bloque:     STATE.mapping.bloque     ? enregistree.bloque     : null,
    candidats:  candidatsLiens(),
    surChangement,
    surOuvrir,
    surCreer,
  });
}

/**
 * Statut d'une carte créée depuis la bande (#222) : le premier statut rangé
 * en « À faire », dans l'ordre de ⚙ ③ Statuts (choix déclarés dans Grist,
 * puis autres valeurs) ; à défaut, le premier statut de cette liste.
 * Aucun statut n'est écrit en dur. (L'ordre des colonnes du tableau ne
 * convient pas : il dépend de la vue et range les statuts non classés par
 * ordre alphabétique.)
 */
function statutNouvelleCarteLiee() {
  const statuts = statutsDeColonne(STATE.mapping.statut, STATE.records);
  return statuts.find(s => Liens.classeDe(s, STATE.classesStatut) === 'afaire') || statuts[0] || '';
}

/**
 * Crée une carte depuis la bande de la fiche ouverte (#222), sans quitter
 * cette fiche. La nouvelle carte reçoit :
 *   - le titre tapé dans le menu ;
 *   - le projet du Kanban (choisi dans ⚙) ;
 *   - le statut donné par statutNouvelleCarteLiee ;
 *   - l'EPIC de la carte ouverte (une chaîne reste en général dans le même EPIC) ;
 *   - son lien vers la carte ouverte : si celle-ci « Bloque » la nouvelle,
 *     la nouvelle est « Bloquée par » elle, et inversement. Grist complète
 *     alors de lui-même la carte ouverte (référence à double sens).
 * Le lien est écrit avec la nouvelle carte, et non à « Sauvegarder » : fermer
 * la fiche sans sauvegarder ne laisse pas de carte orpheline. Si la colonne
 * du sens inverse n'est pas associée dans ⚙, le lien attend « Sauvegarder ».
 *   cote : 'bloque' ou 'bloqueePar', côté de la bande où la carte est ajoutée
 * Renvoie { id, statut, enregistre }, ou null en cas d'échec.
 */
async function creerCarteLiee(titre, cote) {
  const carteOuverte = FICHE.etat().id;
  if (!carteOuverte) return null;
  const statut = statutNouvelleCarteLiee();

  const nouvelle = {};
  if (STATE.mapping.titre)  nouvelle[STATE.mapping.titre]  = titre;
  if (STATE.mapping.statut && statut) nouvelle[STATE.mapping.statut] = statut;
  if (STATE.mapping.projet && STATE.projetKanban) nouvelle[STATE.mapping.projet] = STATE.projetKanban;

  // EPIC de la carte ouverte (valeur affichée dans la fiche, modifiée ou non)
  if (STATE.mapping.epic) {
    if (REFS.epic) {
      const ids = idsFiche('epic');
      if (ids.length) nouvelle[STATE.mapping.epic] = REFS.epic.estListe ? ['L', ...ids] : ids[0];
    } else {
      const texte = valeurFiche('epic');
      if (texte) nouvelle[STATE.mapping.epic] = texte;
    }
  }

  // Lien, écrit dans la colonne du sens inverse de la nouvelle carte
  const inverse = cote === 'bloque' ? 'bloqueePar' : 'bloque';
  const enregistre = Boolean(STATE.mapping[inverse]);
  if (enregistre) nouvelle[STATE.mapping[inverse]] = ['L', carteOuverte];

  try {
    const resultat = await grist.docApi.applyUserActions([['AddRecord', getTableName(), null, nouvelle]]);
    const id = resultat && resultat.retValues && resultat.retValues[0];
    if (!id) throw new Error('numéro de la nouvelle carte inconnu');
    showToast(`✓ Carte #${id} « ${titre} » créée` + (statut ? ` dans « ${statut} »` : ''));
    return { id, statut, enregistre };
  } catch (err) {
    showToast(`⚠️ Erreur : ${err.message || err}`, 4000);
    console.error('Kanban – erreur création carte liée:', err);
    return null;
  }
}

/**
 * Avant d'enregistrer un changement de carte (statut, liens) : avertit s'il
 * contredit l'enchaînement (voir Liens.avertissements). Le widget prévient,
 * l'utilisateur décide.
 *   id    : carte modifiée (0 : carte en cours de création)
 *   apres : { titre, statut, bloqueePar, bloque } : la carte après le
 *           changement ; une valeur absente reprend l'état enregistré
 * Renvoie null si l'utilisateur annule, sinon le texte à afficher une fois
 * le changement enregistré (vide s'il n'y a rien à signaler).
 */
function avertirEnchainement(id, apres) {
  if (!liensAssocies()) return '';
  const enregistree = INDEX_LIENS.get(id) || { titre: '', statut: '' };
  const { aConfirmer, aSignaler } = Liens.avertissements(INDEX_LIENS, STATE.classesStatut, {
    id,
    titre:      apres.titre  ?? enregistree.titre,
    statut:     apres.statut ?? enregistree.statut,
    bloqueePar: apres.bloqueePar || null,
    bloque:     apres.bloque     || null,
  });
  if (aConfirmer && !confirm(aConfirmer)) return null;
  return aSignaler;
}

/* ══════════════════════════════════════════════════════════════
   9. UTILITAIRES
   ══════════════════════════════════════════════════════════════ */

/**
 * Obtenir les options pour un champ de référence
 * @param {string} fieldKey - 'assigne', 'epic', etc.
 * @returns {Array} - [{id: number, nom: string}, ...]
 */
function getReferenceOptions(fieldKey) {
  switch (fieldKey) {
    case 'assigne':
      // Équipe projet, ou toute la table visée ; [] si ce n'est pas une référence
      return REFS.assigne ? optionsProposees('assigne', []) : [];
    case 'epic':
      // ✅ Projet du Kanban : si la référence est connue, seuls les EPICs du projet (#144)
      if (REFS.epic) return optionsProposees('epic', []);
      // Sinon (colonne texte, ou références pas encore chargées) : valeurs présentes
      return getUniqueFieldValues('epic').map(v => ({ id: v, nom: v }));
    default:
      return [];
  }
}

/**
 * Obtenir le nom d'affichage d'une référence
 * @param {string} fieldKey
 * @param {number|string} refId
 * @returns {string}
 */
function getReferenceName(fieldKey, refId) {
  const options = getReferenceOptions(fieldKey);
  const found = options.find(opt => opt.id === refId);
  return found ? found.nom : String(refId);
}

function getField(record, key) {
  const col = STATE.mapping[key]; if (!col) return null;
  const val = record[col];
  return (val === null || val === undefined) ? null : val;
}

function getTableName() { return _tableName || 'Taches'; }

function getUniqueFieldValues(key) {
  const set = new Set();
  STATE.records.forEach(r => {
    const v = getField(r, key);
    if (v !== null && v !== undefined && String(v).trim()) set.add(String(v));
  });
  return [...set].sort((a, b) => a.localeCompare(b, 'fr'));
}

function formatDate(val) {
  if (!val) return '';
  try {
    const d = typeof val === 'number' ? new Date(val * 1000) : new Date(val);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  } catch (_) { return String(val); }
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/** Petit message en bas de l'écran : module commun ../_commun/messages.js (#249). */
function showToast(msg, duration = 2200) {
  Messages.toast(msg, duration);
}

/* ══════════════════════════════════════════════════════════════
   10. ÉVÉNEMENTS UI
   ══════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {

  // Config : fenêtre à onglets (#210)
  creerFenetreConfig();
  creerInterfaceVues();   // barre des vues et « Gérer la vue » (vues.js, #231)
  creerFenetreAide();
  document.getElementById('btn-config')       ?.addEventListener('click', openConfig);
  // ✅ Si l'on change le « Champ Projet », on recharge la liste des projets proposés
  document.getElementById('col-projet')?.addEventListener('change', async (e) => {
    const col = e.target.value;
    let ref = null;
    if (col) {
      try { ref = await lireReferenceFraiche(col); }
      catch (err) { console.error('Kanban – lecture des projets impossible:', err); }
    }
    // Une réponse arrivée après un autre changement de colonne est périmée
    if (e.target.value !== col) return;
    STATE.configRefProjet = ref;
    remplirChoixProjet(ref);
    remplirClasses(true);   // le projet a pu changer : ses statuts aussi (#210)
    fenetreConfig.majEtats();   // la liste est arrivée après le changement
  });
  // Statuts de ⚙ redessinés aussitôt si la colonne Statut ou le projet change (#210)
  document.getElementById('col-statut')        ?.addEventListener('change', () => remplirClasses(true));
  document.getElementById('col-projet-kanban') ?.addEventListener('change', () => remplirClasses(true));
  // ✅ Équipe projet : recherche, « Tout décocher », et nouvelle liste de
  // personnes si l'on change la colonne « Assigné à »
  document.getElementById('equipe-recherche')?.addEventListener('input', remplirEquipe);
  document.getElementById('equipe-aucun')?.addEventListener('click', () => {
    STATE.equipePanneau.cochees.clear();
    remplirEquipe();
    // Un bouton ne déclenche pas « change » : on signale la modification à la fenêtre
    document.getElementById('equipe-liste').dispatchEvent(new Event('change', { bubbles: true }));
  });
  document.getElementById('col-assigne')?.addEventListener('change', async (e) => {
    const col = e.target.value;
    let ref = null;
    if (col) {
      try { ref = await lireReferenceFraiche(col); }
      catch (err) { console.error('Kanban – lecture des personnes impossible:', err); }
    }
    if (e.target.value !== col) return;   // réponse périmée (voir col-projet)
    preparerEquipe(ref);
    fenetreConfig.majEtats();
  });

  // Résumés de la barre (#214) : ouvrent « Gérer la vue » sur le bon onglet.
  // « 🔽 Filtres », les onglets des vues et leurs panneaux sont branchés par vues.js.
  document.getElementById('btn-aide')        ?.addEventListener('click', ouvrirAide);
  document.getElementById('tri-bouton')      ?.addEventListener('click', () => ouvrirFenetreVue('tri'));
  document.getElementById('colonnes-bouton') ?.addEventListener('click', () => ouvrirFenetreVue('colonnes'));
  // Switch « 📌 Kanban | ⛓ Enchaînement » (#311)
  document.getElementById('choix-affichage') ?.addEventListener('click', (e) => {
    const bouton = e.target.closest('button');
    if (bouton) changerAffichage(bouton.dataset.affichage);
  });
  // 🔍 Recherche (#209). Échap vide le champ, sans fermer la fiche ouverte.
  const champRecherche = document.getElementById('recherche');
  champRecherche?.addEventListener('input', (e) => changerRecherche(e.target.value));
  champRecherche?.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    changerRecherche('');
  });
  // Colonnes de la vue (onglet du Kanban dans « Gérer la vue »)
  document.getElementById('colonnes-toutes')?.addEventListener('change', (e) => basculerToutesColonnes(e.target.checked));

  // « Qui suis-je ? » (#202)
  creerInterfaceMoi();
  majBoutonMoi();   // Grist a pu envoyer ses données avant

  // Un clic ailleurs ferme les panneaux (sauf sur ce qui en ouvre un)
  document.addEventListener('mousedown', (e) => {
    if (e.target.closest('.fenetre, .filtre-popover, #vue-ajouter, .vue-menu-btn, .vue-selecteur, #btn-moi')) return;
    fermerPopovers();
  });

  // Ctrl + Entrée crée la carte, depuis n'importe quel champ de la fiche
  document.getElementById('fiche').addEventListener('keydown', (e) => {
    if (FICHE.etat().nouvelle && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); FICHE.sauver(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      // ⚙ ouverte : Échap ne concerne qu'elle (la fenêtre le gère elle-même)
      if (fenetreConfig && fenetreConfig.estOuverte()) return;
      // Les panneaux posés dans une fenêtre fermée (Tri, Colonnes de « Gérer
      // la vue ») ne sont jamais masqués : ils ne comptent pas, sinon Échap
      // ne fermerait jamais la fiche (#232)
      const panneauOuvert = [...document.querySelectorAll('.filtre-popover')]
        .some(p => !p.classList.contains('hidden') && !p.closest('.fenetre:not([open])'));
      if (panneauOuvert) { fermerPopovers(); return; }
      if (FICHE.etat().ouverte) FICHE.fermer();
    }
  });
});
