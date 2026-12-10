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
     1. affichage, recherche, tri par titre (ce fichier, aujourd'hui) ;
     2. filtres, vues enregistrées et tri au choix ;
     3. fiche : modification et création ;
     4. regroupement en zones, si l'usage le demande.
   Règle : une fonction de la Galerie dont la Liste a besoin n'est jamais
   recopiée ; elle est déplacée dans ../_commun/ et les deux l'utilisent.

   D'OÙ VIENNENT LES VALEURS ? De onRecords, comme dans la Galerie : Grist
   envoie l'id et les colonnes associées, les références sous leur NOM
   affiché. À cette étape, la Liste n'a besoin d'aucune autre colonne : la
   table n'est donc pas relue.

   Briques communes utilisées (../_commun/) :
     recherche.js : règle de recherche (tous les mots, accents ignorés, #12) ;
     tri.js       : comparaison selon le type Grist (textes « à la française ») ;
     fiche.js     : Markdown → texte brut, règle « lien sûr » ;
     pastilles.js : texte et couleur des pastilles ;
     colonnes.js  : structure du document (libellés, types, couleurs) ;
     fenetre.js   : fenêtre du mode d'emploi « ? ».
   ══════════════════════════════════════════════════════════════ */

'use strict';

const ETAT = {
  lignes:    null,   // lignes reçues de Grist ; null avant le premier envoi
  colonnes:  {},     // association : { Titre: 'colId', Lien: 'colId', Pastilles: [...] }
  table:     null,   // identifiant de la table reliée au widget
  // Structure du document (libellés, types, couleurs des choix), lue une
  // fois par table affichée : voir ../_commun/colonnes.js
  doc:       null,
  recherche: '',     // texte saisi dans la recherche (jamais enregistré)
  selection: null,   // numéro de la ligne sélectionnée dans Grist
};

/* ══════════════════════════════════════════════════════════════
   1. LIEN AVEC GRIST
   ══════════════════════════════════════════════════════════════ */

// grist.ready() doit précéder tout autre appel à l'API Grist.
grist.ready({
  // « full » dès cette étape : la structure du document (_grist_Tables_column)
  // n'est lisible qu'avec l'accès complet, et la fiche écrira (étape 3).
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

// Numéro du dernier envoi de Grist : si un envoi arrive pendant qu'on lit
// la structure pour le précédent, seul le plus récent est affiché.
let _dernierEnvoi = 0;

grist.onRecords(async (lignes, colonnes) => {
  const envoi = ++_dernierEnvoi;
  try {
    await chargerStructure();
  } catch (err) {
    // Sans la structure, la liste s'affiche quand même : libellés = noms des
    // colonnes, pastilles sans les couleurs de Grist, tri du texte brut.
    console.error('Liste – lecture de la structure impossible :', err);
  }
  if (envoi !== _dernierEnvoi) return;   // un envoi plus récent est arrivé entre-temps
  ETAT.colonnes = colonnes || {};
  ETAT.lignes = lignes;
  afficher();
});

// Ligne sélectionnée dans Grist (autre vue, curseur) : surlignée dans la liste.
grist.onRecord((ligne) => {
  ETAT.selection = ligne ? ligne.id : null;
  document.querySelectorAll('.element').forEach(e =>
    e.classList.toggle('selectionnee', Number(e.dataset.id) === ETAT.selection));
});

/** Lit la structure du document (../_commun/colonnes.js), une fois par table. */
async function chargerStructure() {
  const table = await grist.getTable().getTableId();
  if (table !== ETAT.table) { ETAT.table = table; ETAT.doc = null; }
  if (!ETAT.doc) ETAT.doc = await Colonnes.lireDocument();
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
 * Lignes affichées : celles qui correspondent à la recherche, rangées par
 * titre de A à Z. Règles communes avec la Galerie et le Kanban :
 *   - recherche (../_commun/recherche.js) : tous les mots, dans toutes les
 *     colonnes reçues, accents ignorés ; « #12 » cherche la ligne n° 12 ;
 *   - tri (../_commun/tri.js) : majuscules et accents ignorés, « 2 » avant
 *     « 10 », titres vides à la fin.
 * Le tri au choix de l'utilisateur viendra avec les vues (étape 2).
 */
function lignesVisibles() {
  const titre = col('Titre');
  const visibles = ETAT.lignes.filter(l => Recherche.ligneCorrespond(l, ETAT.recherche));
  const criteres = [{ col: titre, sens: 'asc' }];
  return visibles.sort((a, b) => Tri.comparerLignes(a, b, criteres, { [titre]: info(titre) }));
}

/* ══════════════════════════════════════════════════════════════
   3. AFFICHAGE
   ══════════════════════════════════════════════════════════════ */

const contenu = () => document.getElementById('contenu');

/** Dessine la liste, ou un message s'il n'y a rien à afficher. */
function afficher() {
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
      : 'Aucune ligne ne correspond à la recherche.');
    return;
  }
  const liste = document.createElement('section');
  liste.className = 'liste';
  visibles.forEach(l => liste.appendChild(construireElement(l)));
  contenu().replaceChildren(liste);
}

/**
 * Titre de la barre (#249) : « 📋 Liste », suivi en gris du nom de la table
 * (le nom réglé dans ⚙ le remplacera à l'étape 2, comme dans la Galerie).
 * textContent : rien de Grist n'est lu comme du HTML.
 */
function majTitre() {
  const titre = document.getElementById('barre-titre');
  titre.textContent = '📋 Liste';
  if (ETAT.table) {
    const nom = document.createElement('span');
    nom.className = 'barre-nom';
    nom.textContent = ' · ' + ETAT.table;
    titre.appendChild(nom);
  }
}

/** Nombre de lignes : « 12 », ou « 3 / 12 » quand la recherche en cache. */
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
   4. BARRE DU HAUT : RECHERCHE ET MODE D'EMPLOI
   ══════════════════════════════════════════════════════════════ */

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
