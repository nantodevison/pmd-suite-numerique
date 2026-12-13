/* ══════════════════════════════════════════════════════════════
   LISTE GRIST — liste.js
   ══════════════════════════════════════════════════════════════

   Affiche les lignes d'une table en LISTE, une ligne par élément : titre,
   description courte en gris, pastilles. Un clic sur la ligne ouvre son
   LIEN dans un nouvel onglet ; ✏️ ouvre sa fiche. Premier usage : la liste
   des documents d'un projet (Box, Docs…) (EPIC « Documents », #316).

   L'IDÉE (décision du 2026-12-10) : proche de la Galerie pour l'affichage
   (vues, filtres, tri, pastilles), mais SIMPLE une fois la fiche ouverte.
   On cherche la simplicité dans une liste, le détail dans une galerie.

   GÉNÉRIQUE : aucune table ni colonne n'est codée en dur.
     - La TABLE est celle que Grist relie au widget (choisie à son ajout).
     - Les COLONNES s'associent dans le panneau de droite de Grist :
         Titre (obligatoire) ;
         Lien, Description, Pastilles (plusieurs) : facultatives.

   CONSTRUITE PAR ÉTAPES (plan de #316) :
     1. affichage, recherche, tri par titre ;
     2. filtres, vues enregistrées, tri au choix, nom dans ⚙ ;
     3. clic qui ouvre le lien, fiche, création (aujourd'hui) ;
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
     fiche.js      : panneau de la fiche, titre, champ Markdown, « lien sûr » ;
     champs.js     : fiche « libellé : valeur », champ du lien ;
     edition.js    : menus des pastilles, préremplissage d'après la vue ;
     condition.js  : conditions de liste déroulante de Grist ;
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
  fiche:     null,   // fiche affichée : voir ficheVide (section 4)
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
  // lisible qu'avec l'accès complet, et la fiche écrit dans la table.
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

// Dernier envoi de Grist (lignes, colonnes), rejoué au retour dans la Liste
// si la structure du document a changé entre-temps (#234).
let _dernierRecu = null;

grist.onRecords(recevoirLignes);

// Retour dans la Liste (clic dans son cadre, onglet réaffiché) : une colonne
// a pu changer dans Grist (choix, couleur, libellé). Si la structure relue
// diffère, on refait l'affichage avec le dernier envoi (#234).
Colonnes.surRetour(async () => {
  if (_dernierRecu && await chargerStructure()) await recevoirLignes(..._dernierRecu);
});

async function recevoirLignes(lignes, colonnes) {
  _dernierRecu = [lignes, colonnes];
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
  rafraichirFiche();
}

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
 * Lit la structure du document (../_commun/colonnes.js) selon la règle
 * commune de relecture (#234) : relue si elle date de plus de 10 s ; si
 * elle a changé, les colonnes du tri et des filtres sont recalculées.
 * Renvoie true si la structure a changé.
 */
async function chargerStructure() {
  const table = await grist.getTable().getTableId();
  if (table !== ETAT.table) { ETAT.table = table; ETAT.doc = null; }
  const { doc, change } = await Colonnes.documentAJour(ETAT.doc);
  ETAT.doc = doc;
  if (change) {
    const colonnes = Colonnes.decrireTable(ETAT.doc, ETAT.table);
    ETAT.colonnesTable = colonnes.toutes;
    ETAT.colonnesFiltrables = colonnes.filtrables;
  }
  return change;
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

  // Sans titre associé, rien à créer : « ＋ Nouveau » reste caché
  document.getElementById('bouton-nouveau').hidden = !col('Titre');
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
 *   Titre ↗  description courte…  | pastilles | ✏️
 *
 * CE QUE FAIT UN CLIC (à l'essai, décision du 2026-12-10) : dans une liste de
 * documents, on cherche le document, pas sa fiche.
 *   - la ligne ouvre le LIEN dans un nouvel onglet ; « ↗ » le signale ;
 *   - sans lien valable, elle ouvre la FICHE (pas de « ↗ ») ;
 *   - ✏️ ouvre toujours la fiche.
 * Dans tous les cas, la ligne devient la ligne courante de Grist.
 *
 * Le titre est un vrai lien <a> (ou un <button> sans lien), que le style
 * étend à toute la ligne (.element-titre::after). Le navigateur sait alors
 * tout faire seul : Ctrl + clic, clic molette, « Copier l'adresse », Tab puis
 * Entrée ; et aucun bloqueur de fenêtres ne s'en mêle.
 */
function construireElement(ligne) {
  const el = document.createElement('div');
  el.className = 'element' + (ligne.id === ETAT.selection ? ' selectionnee' : '');
  el.dataset.id = ligne.id;

  const adresse = adresseDe(ligne);
  const texteTitre = String(ligne[col('Titre')] ?? '').trim();
  // Markdown retiré (markdownVersTexte) : la ligne ne montre que du texte.
  const description = col('Description') ? Fiche.markdownVersTexte(String(ligne[col('Description')] ?? '')) : '';

  // Titre et description courte sur une ligne : la description prend la
  // place libre et se coupe par « … ».
  const corps = document.createElement('div');
  corps.className = 'element-corps';
  const titre = document.createElement(adresse ? 'a' : 'button');
  titre.className = 'element-titre' + (texteTitre ? '' : ' element-sans-titre');
  titre.textContent = texteTitre || 'Sans titre';   // textContent : jamais de HTML interprété
  // Au survol de la ligne : les textes complets, et ce que fera le clic
  titre.title = [texteTitre, description, adresse ? `↗ Ouvrir : ${adresse}` : '✏️ Pas de lien : ouvrir la fiche']
    .filter(Boolean).join('\n');
  if (adresse) {
    titre.href = adresse;
    titre.target = '_blank';
    titre.rel = 'noopener noreferrer';
    titre.addEventListener('click', () => selectionner(ligne.id));   // le navigateur ouvre le lien
  } else {
    titre.type = 'button';
    titre.addEventListener('click', () => ouvrirFiche(ligne.id));
  }
  corps.appendChild(titre);
  if (adresse) {
    const fleche = document.createElement('span');
    fleche.className = 'element-fleche';
    fleche.textContent = '↗';
    fleche.setAttribute('aria-hidden', 'true');
    corps.appendChild(fleche);
  }
  if (description) {
    const d = document.createElement('span');
    d.className = 'element-description';
    d.textContent = description;
    corps.appendChild(d);
  }

  // Pastilles : toutes les colonnes associées, dans l'ordre de l'association
  const pastilles = document.createElement('div');
  pastilles.className = 'element-pastilles';
  colonnesPastilles().forEach(colId => pastilles.append(...Pastilles.creer(info(colId), ligne[colId])));

  const details = document.createElement('button');
  details.type = 'button';
  details.className = 'element-details';
  details.textContent = '✏️';
  details.title = 'Détails et modification';
  details.setAttribute('aria-label', `Détails et modification : ${texteTitre || 'Sans titre'}`);
  details.addEventListener('click', () => ouvrirFiche(ligne.id));

  el.append(corps, pastilles, details);
  return el;
}

/**
 * Adresse du lien de la ligne, ou null : seulement une adresse http(s)
 * (règle commune ../_commun/fiche.js : jamais « javascript: »).
 */
function adresseDe(ligne) {
  return col('Lien') ? Fiche.lienSur(ligne[col('Lien')]) : null;
}

/** Place le curseur de Grist sur la ligne : les vues liées suivent. */
function selectionner(id) {
  ETAT.selection = id;
  document.querySelectorAll('.element').forEach(e =>
    e.classList.toggle('selectionnee', Number(e.dataset.id) === id));
  Promise.resolve(grist.setCursorPos({ rowId: id })).catch(() => {});
}

/* ══════════════════════════════════════════════════════════════
   4. LA FICHE (✏️, et « ＋ Nouveau »)
   Volontairement SIMPLE (décision du 2026-12-10) : le titre, puis une ligne
   « libellé : valeur » par colonne associée, et la description. Ni objets
   liés, ni contexte, ni modèle, ni images collées : qui veut plus de détails
   ouvre une Galerie sur la même table.
   Les changements attendent « ✓ Sauvegarder » ; rien n'est créé avant.
   ══════════════════════════════════════════════════════════════ */

const panneau = document.getElementById('fiche');
ETAT.fiche = ficheVide();

/* Menus des pastilles et préremplissage d'après la vue (#186) : module
   commun avec la Galerie (../_commun/edition.js). */
const EDITION = Edition.creer({
  etat: ETAT, info,
  prevenir: (message, duree) => Messages.toast(message, duree),
});

/** État d'une fiche fermée ; ouvrirFiche et nouvelleFiche partent de là. */
function ficheVide() {
  return {
    ouverte:  false,
    nouvelle: false,   // ligne pas encore créée dans Grist
    id:       null,    // numéro de la ligne (null pour une nouvelle)
    modifs:   {},      // { colId: valeur au format d'écriture de Grist }
    apercu:   {},      // { colId: valeur affichée } des pastilles choisies
    vue:      null,    // nouvelle ligne : ce que la vue lui impose (#186)
  };
}

const ficheModifiee = () => Object.keys(ETAT.fiche.modifs).length > 0;

/** Ouvre la fiche d'une ligne existante. */
function ouvrirFiche(id) {
  // Même ligne, déjà ouverte : on ne touche pas à une saisie en cours
  if (ETAT.fiche.ouverte && ETAT.fiche.id === id) return;
  if (ficheModifiee() && !Messages.abandonner('fiche')) return;
  ETAT.fiche = { ...ficheVide(), ouverte: true, id };
  selectionner(id);
  dessinerFiche();
  Fiche.ouvrir(panneau);
}

/**
 * Ouvre une fiche vide, préremplie d'après les filtres de la vue : dans une
 * vue filtrée sur un projet, la nouvelle ligne reçoit ce projet (#186).
 */
async function nouvelleFiche() {
  if (ficheModifiee() && !Messages.abandonner('fiche')) return;
  const vue = await EDITION.preparerNouvelle();
  ETAT.fiche = { ...ficheVide(), ouverte: true, nouvelle: true, vue };
  dessinerFiche();
  Fiche.ouvrir(panneau);
  const titre = panneau.querySelector('.fiche-titre');
  if (titre && !titre.readOnly) titre.focus();
}

/** Ferme la fiche ; demande confirmation si elle a des modifications (sauf forcer). */
function fermerFiche(forcer = false) {
  if (!forcer && ficheModifiee() && !Messages.abandonner('fiche')) return;
  Fiche.fermer(panneau);
  ETAT.fiche = ficheVide();
}

/** Retient une modification, au format d'écriture de Grist. */
function noterModif(colId, valeur) {
  ETAT.fiche.modifs[colId] = valeur;
  majIndicateur();
}

/** Point « non sauvegardé » et bouton « ✓ Sauvegarder ». */
function majIndicateur() {
  document.getElementById('fiche-modifie').classList.toggle('visible', ficheModifiee());
  document.getElementById('fiche-sauver').disabled = !(ficheModifiee() || ETAT.fiche.nouvelle);
}

/** Valeurs pas encore écrites dans Grist : celles de la vue, puis les choix faits. */
function enAttente() {
  return { ...(ETAT.fiche.vue ? ETAT.fiche.vue.ecrites : {}), ...ETAT.fiche.modifs };
}

/** Colonnes de pastilles à montrer dans la fiche, sans celles qui y ont déjà leur champ. */
function colonnesFiche() {
  const dejaLa = [col('Titre'), col('Lien'), col('Description')];
  return colonnesPastilles().filter(colId => !dejaLa.includes(colId));
}

/** Dessine toute la fiche, d'après Grist (une ligne existante) ou la vue (une nouvelle). */
function dessinerFiche() {
  const f = ETAT.fiche;
  const ligne = f.nouvelle ? { id: null, ...f.vue.affichees } : ETAT.lignes.find(l => l.id === f.id);
  if (!ligne) {   // supprimée dans Grist, ou écartée par un filtre de la vue Grist
    fermerFiche(true);
    Messages.toast('⚠️ Cette ligne n\'est plus dans la liste', 3000);
    return;
  }
  f.apercu = {};
  document.getElementById('fiche-libelle').textContent = f.nouvelle ? 'Nouvelle ligne' : `Détails · #${ligne.id}`;
  const corps = document.getElementById('fiche-corps');
  corps.replaceChildren();

  const titre = col('Titre');
  corps.appendChild(Fiche.champTitre(String(ligne[titre] ?? ''), {
    placeholder: 'Titre', lectureSeule: info(titre).formule,
    surChangement: (texte) => noterModif(titre, texte),
  }));
  if (info(titre).formule) corps.appendChild(Champs.aide(Champs.NOTE_CALCULEE));

  const grille = Champs.grille();
  if (col('Lien')) {
    const champ = Champs.lien(ligne[col('Lien')], {
      lectureSeule: info(col('Lien')).formule,
      invite: 'Collez ici l\'adresse du document : un clic sur la ligne l\'ouvrira.',
      surChangement: (adresse) => noterModif(col('Lien'), adresse),
    });
    champ[0].id = 'fiche-lien';
    Champs.ajouter(grille, info(col('Lien')).libelle, ...champ);
  }
  colonnesFiche().forEach(colId => {
    const zone = Champs.ajouter(grille, info(colId).libelle);
    zone.dataset.colonne = colId;
    dessinerValeur(zone, colId, ligne);
  });
  if (grille.children.length) corps.appendChild(grille);

  // Avis d'une nouvelle ligne : valeurs reprises de la vue, ligne masquée ? (#186)
  if (f.nouvelle) {
    const avis = document.createElement('div');
    avis.id = 'fiche-avis-vue';
    corps.appendChild(avis);
    majAvis();
  }
  if (col('Description')) corps.appendChild(blocDescription(ligne));
  majIndicateur();
}

/**
 * Pastilles d'une colonne, dans sa ligne de la grille. Une pastille choisie
 * s'affiche tout de suite (f.apercu), et sera écrite par « ✓ Sauvegarder ».
 * Seule cette ligne est redessinée : une saisie en cours ailleurs est gardée.
 */
function dessinerValeur(zone, colId, ligne) {
  const f = ETAT.fiche;
  const valeur = colId in f.apercu ? f.apercu[colId] : ligne[colId];
  const pastilles = EDITION.pastilles(colId, valeur, (ecrite, affichee) => {
    f.apercu[colId] = affichee;
    noterModif(colId, ecrite);
    dessinerValeur(zone, colId, ligne);
    majAvis();
    EDITION.alerteCoherence(ligne, colId, enAttente())
      .then(alerte => { if (alerte) Messages.toast(alerte, 8000); });
  }, {
    avecVide: true,
    contexte: () => ({ idLigne: ligne.id, enAttente: enAttente(), selonVue: f.nouvelle }),
  });
  zone.replaceChildren(...(pastilles.length ? pastilles : [Champs.vide()]));
}

/** Avis d'une nouvelle ligne, à jour des choix faits dans la fiche. */
function majAvis() {
  const zone = document.getElementById('fiche-avis-vue');
  const { vue, apercu } = ETAT.fiche;
  if (zone && vue) EDITION.dessinerAvis(zone, { vue, apercu, montrees: colonnesFiche(), objet: 'la ligne' });
}

/** Description : champ Markdown commun, ou simple rendu si la colonne est calculée. */
function blocDescription(ligne) {
  const colId = col('Description');
  const bloc = document.createElement('div');
  bloc.className = 'fiche-description';
  const libelle = document.createElement('span');
  libelle.className = 'fiche-libelle-texte';
  libelle.textContent = info(colId).libelle;
  bloc.appendChild(libelle);
  if (info(colId).formule) {
    const rendu = document.createElement('div');
    rendu.className = 'fiche-md-rendu';
    rendu.innerHTML = Fiche.markdownVersHtml(String(ligne[colId] ?? ''));   // HTML nettoyé par DOMPurify
    bloc.append(rendu, Champs.aide(Champs.NOTE_CALCULEE));
  } else {
    bloc.appendChild(Fiche.champMarkdown(String(ligne[colId] ?? ''), (texte) => noterModif(colId, texte)));
  }
  return bloc;
}

/** « ✓ Sauvegarder » : écrit les modifications, ou crée la ligne. La fiche reste ouverte (#249). */
async function sauverFiche() {
  const f = ETAT.fiche;
  if (!f.ouverte || !(f.nouvelle || ficheModifiee())) return;
  const titre = col('Titre');
  if (f.nouvelle && !info(titre).formule && !String(f.modifs[titre] ?? '').trim()) {
    Messages.toast('⚠️ Donnez un titre avant de sauvegarder', 3000);
    const champ = panneau.querySelector('.fiche-titre');
    if (champ) champ.focus();
    return;
  }
  const bouton = document.getElementById('fiche-sauver');
  bouton.disabled = true;
  bouton.textContent = '…';
  try {
    if (f.nouvelle) await creerLigne();
    else await modifierLigne(f);
  } catch (err) {
    Messages.toast(`⚠️ Erreur : ${err.message || err}`, 4000);
    console.error('Liste – erreur de sauvegarde :', err);
  } finally {
    bouton.textContent = '✓ Sauvegarder';
    majIndicateur();
  }
}

/** Écrit les colonnes modifiées de la ligne. */
async function modifierLigne(f) {
  const envoyees = { ...f.modifs };
  await grist.docApi.applyUserActions([['UpdateRecord', ETAT.table, f.id, envoyees]]);
  // Ce qui a été retouché pendant l'envoi reste à sauvegarder
  Object.keys(envoyees).forEach(colId => { if (f.modifs[colId] === envoyees[colId]) delete f.modifs[colId]; });
  Messages.toast('✓ Modifications sauvegardées');
}

/**
 * Crée la ligne : valeurs imposées par la vue, puis ce qui a été saisi ou
 * choisi (qui l'emporte). La fiche passe ensuite sur la ligne créée.
 */
async function creerLigne() {
  const resultat = await grist.docApi.applyUserActions([['AddRecord', ETAT.table, null, enAttente()]]);
  const id = resultat.retValues[0];   // numéro de la ligne créée
  const creee = { ...ficheVide(), ouverte: true, id, attendue: true };   // attendue : pas encore reçue de Grist
  ETAT.fiche = creee;
  selectionner(id);
  const recue = await EDITION.attendreLigne(id);
  delete creee.attendue;
  const suivie = ETAT.fiche === creee;   // la fiche a pu être fermée, ou une autre ouverte, entre-temps
  if (!recue) {
    if (suivie) fermerFiche(true);
    Messages.toast(`✓ Ligne créée (n° ${id}) ; elle est peut-être masquée par un filtre de la vue Grist`, 6000);
    return;
  }
  if (suivie && !ficheModifiee()) dessinerFiche();
  Messages.toast(lignesVisibles().some(l => l.id === id) ? '✓ Ligne créée'
    : '✓ Ligne créée ; elle est masquée par les filtres de la vue ou la recherche', 4000);
}

/** Grist a renvoyé les lignes : fiche à jour, sauf pendant une saisie ou une création. */
function rafraichirFiche() {
  const f = ETAT.fiche;
  if (f.ouverte && !f.nouvelle && !f.attendue && !ficheModifiee()) dessinerFiche();
}

Fiche.installer(panneau, { actions: document.getElementById('fiche-actions'), fermer: () => fermerFiche() });
document.getElementById('fiche-sauver').addEventListener('click', sauverFiche);
document.getElementById('fiche-annuler').addEventListener('click', () => fermerFiche());
document.getElementById('fiche-fermer').addEventListener('click', () => fermerFiche());
document.getElementById('bouton-nouveau').addEventListener('click', nouvelleFiche);

/* ══════════════════════════════════════════════════════════════
   5. RÉGLAGES (bouton ⚙) : NOM DE LA LISTE (#264)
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
   6. BARRE DU HAUT ET ÉVÉNEMENTS DE LA PAGE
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

// Échap ferme un petit panneau ouvert (vues, filtres), sinon la fiche ;
// Ctrl + S (ou Cmd + S) la sauvegarde. Les fenêtres (« ? », ⚙, « Gérer la
// vue ») et les menus des pastilles gèrent Échap eux-mêmes.
document.addEventListener('keydown', (e) => {
  const sauver = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's';
  if (e.key !== 'Escape' && !sauver) return;
  if (FENETRE_REGLAGES.estOuverte() || FENETRE_AIDE.estOuverte() || AFFICHAGE.ui.fenetre.estOuverte()) return;
  if (sauver) {
    if (ETAT.fiche.ouverte) { e.preventDefault(); sauverFiche(); }
  } else if (AFFICHAGE.panneauOuvert()) {
    AFFICHAGE.ui.fermerMenus();
  } else if (ETAT.fiche.ouverte) {
    fermerFiche();
  }
});
