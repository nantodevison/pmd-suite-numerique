/* ══════════════════════════════════════════════════════════════
   LISTE GRIST — liste.js
   ══════════════════════════════════════════════════════════════

   Affiche les lignes d'une table en LISTE, une ligne par élément : titre,
   description courte en gris, pastilles, et 🔗 pour ouvrir le lien de la
   ligne dans un nouvel onglet. Premier usage : la liste des documents d'un
   projet (Box, Docs…), d'où le besoin du lien (EPIC « Documents », #316).

   GÉNÉRIQUE : aucune table ni colonne n'est codée en dur.
     - La TABLE est celle que Grist relie au widget (choisie à son ajout).
     - Les COLONNES s'associent dans le panneau de droite de Grist :
         Titre (obligatoire) ;
         Lien, Description, Pastilles (plusieurs) : facultatives.

   CONSTRUITE PAR ÉTAPES (plan de #316) :
     1. affichage, recherche, tri par titre ;
     2. filtres, vues enregistrées, tri au choix, nom dans ⚙ (aujourd'hui) ;
     3. fiche : modification et création ;
     4. regroupement en zones, si l'usage le demande.
   Règle : une fonction de la Galerie dont la Liste a besoin n'est jamais
   recopiée ; elle est déplacée dans ../_commun/ et les deux l'utilisent.

   D'OÙ VIENNENT LES VALEURS ? De onRecords, comme dans la Galerie : Grist
   envoie l'id et les colonnes associées, les références sous leur NOM
   affiché. Les filtres et le tri portent sur TOUTES les colonnes de la
   table : les autres sont ajoutées par Colonnes.completerLignes (#239).

   FILTRES ET VUES (étape 2) : les mêmes que la Galerie et le Kanban. On
   filtre sur n'importe quelle colonne Choix ou Référence (le projet, par
   exemple) et l'on garde ses réglages dans des vues 👥 partagées ou 🔒
   personnelles. Le filtrage se fait ici, pas par « Sélectionner par » de
   Grist (décision du 2026-11-22, #248). Sans tri choisi, les lignes sont
   rangées par titre.

   Briques communes utilisées (../_commun/) :
     recherche.js  : règle de recherche (tous les mots, accents ignorés, #12) ;
     tri.js        : comparaison selon le type Grist, panneau du tri ;
     filtres.js    : règle et panneau des filtres ;
     vues.js       : vues enregistrées et fenêtre « Gérer la vue » ;
     barre-vues.js : branchement des trois précédents (comme la Galerie),
                     nom réglé dans ⚙ et clés de mémoire du navigateur ;
     fiche.js      : Markdown → texte brut, règle « lien sûr » ;
     pastilles.js  : texte et couleur des pastilles ;
     colonnes.js   : structure du document, colonnes non associées ;
     fenetre.js    : fenêtres « ? » et ⚙ ;
     messages.js   : petit message en bas de l'écran (toast).
   ══════════════════════════════════════════════════════════════ */

'use strict';

const ETAT = {
  lignes:    null,   // lignes reçues de Grist (complétées) ; null avant le premier envoi
  colonnes:  {},     // association : { Titre: 'colId', Lien: 'colId', Pastilles: [...] }
  table:     null,   // identifiant de la table reliée au widget
  docNom:    null,   // identifiant du document (clés de mémoire du navigateur)
  // Structure du document (libellés, types, couleurs des choix), lue une
  // fois par table affichée : voir ../_commun/colonnes.js
  doc:       null,
  // Colonnes de la table pour le tri et les filtres (Colonnes.decrireTable)
  colonnesTable:      [],
  colonnesFiltrables: [],
  // Filtres et tri affichés (formats de ../_commun/filtres.js et tri.js)
  filtres:   [],
  tri:       [],
  // Nom de cette Liste (réglage ⚙, #264), '' si aucun : il entre dans les
  // clés de mémoire du navigateur (voir cleMemoire)
  nomListe:  '',
  optionsChargees: false,   // vues lues à l'ouverture seulement (voir onOptions)
  recherche: '',     // texte saisi dans la recherche (jamais enregistré)
  selection: null,   // numéro de la ligne sélectionnée dans Grist
};

/**
 * Clé de mémoire du navigateur pour la donnée `nom` ('vueActive',
 * 'vuesPerso', 'attributs') : « liste.nom.document.table », suivie du nom
 * de cette Liste s'il est réglé dans ⚙. Règle : ../_commun/barre-vues.js.
 * NE PAS CHANGER : chacun perdrait ses vues perso.
 */
function cleMemoire(nom) {
  return BarreVues.cle('liste', nom, ETAT.docNom, ETAT.table, ETAT.nomListe);
}

/* Vues enregistrées, filtres et tri : module commun avec la Galerie
   (../_commun/barre-vues.js). Créé ici, avant que Grist n'appelle
   onOptions ; l'interface est construite en fin de fichier. */
const AFFICHAGE = BarreVues.creer({
  etat: ETAT,
  cle: cleMemoire,
  info: (colId) => info(colId),
  prevenir: (message, duree) => Messages.toast(message, duree),
  nomDefaut: 'Toutes les lignes',
});

/* ══════════════════════════════════════════════════════════════
   1. LIEN AVEC GRIST
   ══════════════════════════════════════════════════════════════ */

// grist.ready() doit précéder tout autre appel à l'API Grist.
grist.ready({
  // « full » : la structure du document (_grist_Tables_column) n'est
  // lisible qu'avec l'accès complet, et la fiche écrira (étape 3).
  requiredAccess: 'full',
  columns: [
    { name: 'Titre',       title: 'Titre', type: 'Text' },
    { name: 'Lien',        title: 'Lien (adresse https://…)', type: 'Text', optional: true },
    { name: 'Description', title: 'Description courte (en gris)', type: 'Text', optional: true },
    // Une pastille par valeur (une liste de références donne une pastille
    // par élément), aux couleurs des choix de Grist.
    { name: 'Pastilles',   title: 'Pastilles', allowMultiple: true, optional: true,
      type: 'Text,Numeric,Int,Bool,Date,DateTime,Choice,ChoiceList,Ref,RefList' },
  ],
});

// Identifiants du document et de la table, lus une fois au chargement : ils
// composent les clés de mémoire du navigateur. On garde la « promesse »
// pour pouvoir les attendre avant de lire les vues.
const _identitePrete = (async () => {
  try { ETAT.docNom = await grist.docApi.getDocName(); }
  catch (err) { console.warn('Liste – nom du document introuvable :', err); }
  try { ETAT.table = ETAT.table || await grist.getTable().getTableId(); }
  catch (err) { console.warn('Liste – nom de la table introuvable :', err); }
})();

// Numéro du dernier envoi de Grist : si un envoi arrive pendant qu'on lit
// la structure pour le précédent, seul le plus récent est affiché.
let _dernierEnvoi = 0;

grist.onRecords(async (lignes, colonnes) => {
  const envoi = ++_dernierEnvoi;
  try {
    await chargerStructure();
  } catch (err) {
    // Sans la structure, la liste s'affiche quand même : libellés = noms des
    // colonnes, pastilles sans les couleurs de Grist, tri du texte brut, et
    // pas de filtre (on ne sait pas quelles colonnes sont des choix).
    console.error('Liste – lecture de la structure impossible :', err);
  }
  // Colonnes non associées (#239), dont les filtres et le tri ont besoin
  const completes = await Colonnes.completerLignes(ETAT.doc, ETAT.table, lignes);
  if (envoi !== _dernierEnvoi) return;   // un envoi plus récent est arrivé entre-temps
  ETAT.colonnes = colonnes || {};
  ETAT.lignes = completes;
  afficher();
});

// Réglages du widget, enregistrés dans le document Grist (grist.setOption) :
// chaque Liste garde les siens.
grist.onOptions(async (options) => {
  // Lus à l'ouverture seulement. Grist rappelle onOptions après chaque
  // setOption (une vue partagée créée, le nom…), parfois dans le désordre :
  // relire ramènerait un état périmé. Le widget étant seul à les écrire,
  // sa copie en mémoire fait foi.
  if (ETAT.optionsChargees) return;
  ETAT.optionsChargees = true;   // tout de suite : onOptions peut revenir pendant l'attente
  ETAT.nomListe = BarreVues.nettoyerNom(options && options.nom);
  await _identitePrete;           // les clés de mémoire en dépendent
  AFFICHAGE.vues.charger(options && options.vues);
  AFFICHAGE.appliquerVue();
  afficher();
});

// Ligne sélectionnée dans Grist (autre vue, curseur) : surlignée dans la liste.
grist.onRecord((ligne) => {
  ETAT.selection = ligne ? ligne.id : null;
  document.querySelectorAll('.element').forEach(e =>
    e.classList.toggle('selectionnee', Number(e.dataset.id) === ETAT.selection));
});

/**
 * Lit la structure du document (../_commun/colonnes.js), une fois par
 * table, et en tire les colonnes du tri et des filtres.
 */
async function chargerStructure() {
  const table = await grist.getTable().getTableId();
  if (table !== ETAT.table) { ETAT.table = table; ETAT.doc = null; }
  if (ETAT.doc) return;
  ETAT.doc = await Colonnes.lireDocument();
  const colonnes = Colonnes.decrireTable(ETAT.doc, ETAT.table);
  ETAT.colonnesTable = colonnes.toutes;
  ETAT.colonnesFiltrables = colonnes.filtrables;
}

/** Description d'une colonne de la table, ou une description minimale. */
function info(colId) {
  return (ETAT.doc && ETAT.doc.colonne(ETAT.table, colId))
    || { colId, libelle: colId, type: '', formule: false, couleurs: {}, choix: [], pourcentage: false };
}

/** Colonne associée à un champ simple (« Titre », « Lien »…), ou undefined. */
const col = (champ) => (typeof ETAT.colonnes[champ] === 'string' && ETAT.colonnes[champ]) || undefined;

/** Colonnes associées comme « Pastilles » (toujours une liste). */
function colonnesPastilles() {
  const c = ETAT.colonnes.Pastilles;
  return Array.isArray(c) ? c : (c ? [c] : []);
}

/* ══════════════════════════════════════════════════════════════
   2. LES LIGNES AFFICHÉES
   ══════════════════════════════════════════════════════════════ */

/**
 * Lignes affichées : celles qui respectent les filtres de la vue ET la
 * recherche, rangées selon le tri de la vue, puis par titre de A à Z.
 * Règles communes avec la Galerie et le Kanban :
 *   - filtres (../_commun/filtres.js) : tous les filtres (« et ») ; dans un
 *     filtre, une seule des valeurs cochées suffit (« ou ») ;
 *   - recherche (../_commun/recherche.js) : tous les mots, dans toutes les
 *     colonnes, accents ignorés ; « #12 » cherche la ligne n° 12 ;
 *   - tri (../_commun/tri.js) : majuscules et accents ignorés, « 2 » avant
 *     « 10 », valeurs vides à la fin.
 * Le titre sert toujours de dernier critère : sans tri choisi, la liste est
 * rangée par titre ; avec un tri, il départage les égalités.
 */
function lignesVisibles() {
  const titre = col('Titre');
  const visibles = ETAT.lignes.filter(l =>
    ETAT.filtres.every(f => Filtres.ligneRespecte(l, f)) && Recherche.ligneCorrespond(l, ETAT.recherche));
  const criteres = [...ETAT.tri, { col: titre, sens: 'asc' }];
  // Type et choix déclarés de chaque colonne du tri (ordre des choix de Grist…)
  const infos = Object.fromEntries(criteres.map(c => [c.col, info(c.col)]));
  return visibles.sort((a, b) => Tri.comparerLignes(a, b, criteres, infos));
}

/* ══════════════════════════════════════════════════════════════
   3. AFFICHAGE
   ══════════════════════════════════════════════════════════════ */

const contenu = () => document.getElementById('contenu');

/** Dessine la liste, ou un message s'il n'y a rien à afficher. */
function afficher() {
  AFFICHAGE.majBarre();   // onglets des vues, étiquettes des filtres
  if (ETAT.lignes === null) return;   // Grist n'a encore rien envoyé
  majTitre();

  if (!col('Titre')) {
    majCompte(null);
    afficherMessage('Associez au moins la colonne « Titre » dans le panneau de droite de Grist '
      + '(section « Colonnes » du widget), puis, si vous le souhaitez, le lien, la description et les pastilles.');
    return;
  }
  const visibles = lignesVisibles();
  majCompte(visibles.length);
  if (!visibles.length) {
    afficherMessage(!ETAT.lignes.length ? 'Aucune ligne à afficher.'
      : 'Aucune ligne ne correspond aux filtres ou à la recherche.');
    return;
  }
  const liste = document.createElement('section');
  liste.className = 'liste';
  visibles.forEach(l => liste.appendChild(construireElement(l)));
  contenu().replaceChildren(liste);
}

/**
 * Titre de la barre (#249) : « 📋 Liste », suivi en gris du nom réglé dans
 * ⚙ (pour se repérer d'un coup d'œil), sinon du nom de la table ; la table
 * reste lisible au survol. textContent : le nom est saisi par
 * l'utilisateur, il ne doit jamais être lu comme du HTML.
 */
function majTitre() {
  const titre = document.getElementById('barre-titre');
  titre.textContent = '📋 Liste';
  titre.title = ETAT.table ? `Table : ${ETAT.table}` : '';
  const precision = ETAT.nomListe || ETAT.table;
  if (precision) {
    const nom = document.createElement('span');
    nom.className = 'barre-nom';
    nom.textContent = ' · ' + precision;
    titre.appendChild(nom);
  }
}

/** Nombre de lignes : « 12 », ou « 3 / 12 » quand filtres ou recherche en cachent. */
function majCompte(nombre) {
  const compte = document.getElementById('barre-compte');
  compte.hidden = nombre === null;
  if (nombre === null) return;
  const total = ETAT.lignes.length;
  compte.textContent = nombre === total ? String(total) : `${nombre} / ${total}`;
  compte.title = nombre > 1 ? `${nombre} lignes affichées` : `${nombre} ligne affichée`;
}

/** Message à la place de la liste (texte écrit ici, posé en textContent). */
function afficherMessage(texte) {
  const p = document.createElement('p');
  p.className = 'message';
  p.textContent = texte;
  contenu().replaceChildren(p);
}

/**
 * Un élément de la liste :
 *   Titre  description courte…  | pastilles | 🔗
 * Ce n'est pas un <button> : un lien ne peut pas se trouver dans un bouton.
 * role="button" et tabindex le rendent quand même utilisable au clavier.
 * Clic (ou Entrée) : la ligne devient la ligne courante de Grist ; la fiche
 * s'ouvrira ici à l'étape 3.
 */
function construireElement(ligne) {
  const el = document.createElement('div');
  el.className = 'element' + (ligne.id === ETAT.selection ? ' selectionnee' : '');
  el.dataset.id = ligne.id;
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.addEventListener('click', () => selectionner(ligne.id));
  el.addEventListener('keydown', (e) => {
    if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectionner(ligne.id); }
  });

  // Titre et description courte sur une ligne : la description prend la
  // place libre et se coupe par « … » (texte complet au survol).
  const corps = document.createElement('div');
  corps.className = 'element-corps';
  const titre = document.createElement('span');
  const texteTitre = String(ligne[col('Titre')] ?? '').trim();
  titre.className = 'element-titre' + (texteTitre ? '' : ' element-sans-titre');
  titre.textContent = texteTitre || 'Sans titre';   // textContent : jamais de HTML interprété
  titre.title = texteTitre;
  corps.appendChild(titre);
  // Markdown retiré (markdownVersTexte) : la ligne ne montre que du texte.
  const description = col('Description') ? Fiche.markdownVersTexte(String(ligne[col('Description')] ?? '')) : '';
  if (description) {
    const d = document.createElement('span');
    d.className = 'element-description';
    d.textContent = description;
    d.title = description;
    corps.appendChild(d);
  }

  // Pastilles : toutes les colonnes associées, dans l'ordre de l'association
  const pastilles = document.createElement('div');
  pastilles.className = 'element-pastilles';
  colonnesPastilles().forEach(colId => pastilles.append(...Pastilles.creer(info(colId), ligne[colId])));

  el.append(corps, pastilles, creerLien(ligne));
  return el;
}

/**
 * 🔗 qui ouvre le lien de la ligne dans un nouvel onglet, seulement pour une
 * adresse http(s) (règle commune ../_commun/fiche.js : jamais « javascript: »).
 * Sinon un <span> vide, qui garde les colonnes alignées.
 */
function creerLien(ligne) {
  const adresse = col('Lien') ? Fiche.lienSur(ligne[col('Lien')]) : null;
  if (!adresse) return document.createElement('span');
  const a = document.createElement('a');
  a.className = 'element-lien';
  a.href = adresse;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = '🔗';
  a.title = 'Ouvrir : ' + adresse;
  a.addEventListener('click', (e) => e.stopPropagation());   // ne sélectionne pas la ligne
  return a;
}

/** Place le curseur de Grist sur la ligne : les vues liées suivent. */
function selectionner(id) {
  ETAT.selection = id;
  document.querySelectorAll('.element').forEach(e =>
    e.classList.toggle('selectionnee', Number(e.dataset.id) === id));
  Promise.resolve(grist.setCursorPos({ rowId: id })).catch(() => {});
}

/* ══════════════════════════════════════════════════════════════
   4. RÉGLAGES (bouton ⚙) : NOM DE LA LISTE (#264)
   Fenêtre commune ../_commun/fenetre.js (barre du bas « Annuler /
   ✓ Appliquer », confirmation si l'on ferme sans appliquer, Échap).
   ══════════════════════════════════════════════════════════════ */

const FENETRE_REGLAGES = Fenetre.creer({
  titre: '⚙️ Réglages de la Liste',
  onglets: [
    { id: 'nom', libelle: 'Nom de la Liste', contenu: document.getElementById('reglages-onglet-nom'),
      // Sans nom, la mémoire du navigateur est partagée avec les autres
      // Listes sans nom de la même table : à savoir, pas une erreur
      etat: () => (BarreVues.nettoyerNom(document.getElementById('reglages-nom').value)
        ? { etat: 'ok', aide: 'Nom donné' }
        : { etat: 'info', aide: 'Sans nom : réglages du navigateur partagés avec les autres Listes sans nom de cette table' }) },
  ],
  actions: [
    { libelle: 'Annuler', classe: 'btn-ghost', fermer: true },
    // « Appliquer » et non « Enregistrer » : le bouton de Grist reste à cliquer ensuite (#249)
    { libelle: '✓ Appliquer', classe: 'btn-primary', surClic: enregistrerReglages },
  ],
});
FENETRE_REGLAGES.element.id = 'reglages';   // repère pour le banc d'essai

function ouvrirReglages() {
  document.getElementById('reglages-nom').value = ETAT.nomListe;
  FENETRE_REGLAGES.ouvrir('nom');
}

/**
 * Enregistre le nom dans les options du widget. Un nom changé change les
 * clés de mémoire : vues perso et vue active sont relues sous les nouvelles
 * (rien n'est repris de l'ancien nom) ; les vues 👥 partagées ne changent pas.
 */
async function enregistrerReglages() {
  const nom = BarreVues.nettoyerNom(document.getElementById('reglages-nom').value);
  try {
    if (nom !== ETAT.nomListe) {
      await grist.setOption('nom', nom);
      ETAT.nomListe = nom;
      AFFICHAGE.recharger();
      afficher();
    }
    FENETRE_REGLAGES.fermer({ forcer: true });
    Messages.reglagesAppliques();
  } catch (err) {
    Messages.toast(`⚠️ Erreur : ${err.message || err}`, 4000);
    console.error('Liste – enregistrement des réglages impossible :', err);
  }
}

/* ══════════════════════════════════════════════════════════════
   5. BARRE DU HAUT ET ÉVÉNEMENTS DE LA PAGE
   (liste.js est chargé en fin de page : les éléments existent déjà)
   ══════════════════════════════════════════════════════════════ */

// Barre des vues, filtres, tri et « Gérer la vue » (module commun)
AFFICHAGE.construire({
  redessiner: afficher,
  compter:    () => ({ affichees: ETAT.lignes ? lignesVisibles().length : 0,
                       total: ETAT.lignes ? ETAT.lignes.length : 0 }),
  // « ＋ Ajouter un critère » propose d'abord une colonne de pastilles, puis le titre
  preferees:  () => [...colonnesPastilles(), col('Titre')].filter(Boolean),
  texteVide:  'Aucun tri choisi : les lignes sont rangées par titre.',
  aide:       'Les lignes sans valeur restent en bas ; à égalité, le titre départage.',
  bulleVide:  'Trier les lignes (par défaut : par titre)',
  aideDefaut: 'Toutes les lignes que Grist envoie à la Liste',
});

document.getElementById('recherche').addEventListener('input', (e) => {
  ETAT.recherche = e.target.value;
  afficher();
});

/* Mode d'emploi, derrière le bouton « ? » (#249), comme les autres widgets.
   Le texte est écrit dans index.html (#aide-contenu) : rien de Grist n'y
   entre. Un seul onglet, donc pas de colonne d'onglets (classe
   « fenetre-aide », style dans ../_commun/fenetre.css). */
const FENETRE_AIDE = Fenetre.creer({
  titre: '📖 Mode d\'emploi',
  onglets: [{ id: 'aide', libelle: 'Mode d\'emploi', contenu: document.getElementById('aide-contenu') }],
  actions: [{ libelle: 'Fermer', classe: 'btn-primary', fermer: true }],
});
FENETRE_AIDE.element.classList.add('fenetre-aide');
document.getElementById('bouton-aide').addEventListener('click', () => FENETRE_AIDE.ouvrir());
document.getElementById('bouton-reglages').addEventListener('click', ouvrirReglages);

// Échap ferme un petit panneau ouvert (vues, filtres) ; les fenêtres
// (« ? », ⚙, « Gérer la vue ») gèrent Échap elles-mêmes.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (FENETRE_REGLAGES.estOuverte() || FENETRE_AIDE.estOuverte() || AFFICHAGE.ui.fenetre.estOuverte()) return;
  if (AFFICHAGE.panneauOuvert()) AFFICHAGE.ui.fermerMenus();
});
