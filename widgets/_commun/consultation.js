/* ══════════════════════════════════════════════════════════════
   CONSULTATION — afficher une ligne de n'importe quelle table, en
   lecture seule ou modifiable, commune aux widgets (Galerie ; Kanban et
   Page plus tard)
   ══════════════════════════════════════════════════════════════

   Sert à la fiche d'un objet lié (#240) : dans la fiche d'un EPIC, un clic
   sur une de ses tâches affiche la tâche, sans quitter la Galerie.

   Rien n'est codé en dur : tout est déduit de la structure du document
   (../_commun/colonnes.js) :
     - titre    : la colonne passée par le widget (celle qu'affiche la
                  référence cliquée), sinon « #numéro » ;
     - pastilles : colonnes Choix, Choix multiple, Référence et Liste de
                  références (dessinées par ../_commun/pastilles.js) ;
     - textes   : colonnes Texte, en Markdown nettoyé (Fiche.markdownVersHtml),
                  sous leur libellé ;
     - le reste : « libellé : valeur » (dates, cases à cocher, nombres,
                  formules…) : « ✓ oui » ou une date seule ne disent pas de
                  quoi il s'agit (#300).
   Les colonnes techniques (« ID », « COULEUR_STATUT »…) ne se reconnaissent
   pas à coup sûr : elles se décochent dans ⚙, onglet « Objets liés »
   (creerOnglet, plus bas).
   Les colonnes vides (sauf si elles se modifient, voir plus bas), les pièces jointes et les colonnes internes de Grist
   ne sont pas affichées. L'ordre est celui des colonnes dans Grist.

   MODIFICATION (#300) : avec l'option `edition`, le titre et les textes se
   saisissent, et les choix, références, dates et cases à cocher ouvrent les
   menus de la fiche. Nombres et colonnes calculées restent en lecture seule.
   Une colonne modifiable mais vide donne « + Échéance », pour la remplir.
   Ce module n'ÉCRIT rien : il signale chaque changement au widget, qui
   sauvegarde (moteur-fiche.js). Chaque élément porte data-col, l'identifiant
   de sa colonne.

   SÉCURITÉ : textes posés par textContent ; Markdown seulement par
   Fiche.markdownVersHtml (liste blanche DOMPurify). Jamais d'innerHTML brut.

   DÉPENDANCES (chargées avant) : fiche.js, pastilles.js, colonnes.js ;
   styles dans fiche.css et pastilles.css.

   UTILISATION (exemple)
     const objet = await Consultation.lire(doc, 'Taches', 12);   // null si la ligne n'existe plus
     Consultation.dessiner(zone, doc, 'Taches', objet, { colTitre: 'Nom', masquees: ['ID'] });
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /** Types dessinés en pastilles : leur valeur se comprend sans son libellé. */
  const TYPES_PASTILLES = ['Choice', 'ChoiceList', 'Ref', 'RefList'];
  /** Types jamais affichés : pièces jointes, ordre manuel des lignes. */
  const TYPES_IGNORES = ['Attachments', 'ManualSortPos'];

  /**
   * Lit la ligne `id` de la table `tableId`, toujours fraîche (fetchTable à
   * chaque appel), au format d'onRecords : { id, colonne: valeur affichée }.
   * @returns {Promise<object|null>} null si la ligne n'existe plus
   */
  async function lire(doc, tableId, id) {
    const table = await grist.docApi.fetchTable(tableId);
    const i = table.id.indexOf(id);
    if (i === -1) return null;
    const ligne = { id };
    for (const c of doc.colonnes(tableId)) {
      if (!(c.colId in table)) continue;
      const f = await Colonnes.convertisseur(doc, tableId, c, table);
      ligne[c.colId] = f(table[c.colId][i], i);
    }
    return ligne;
  }

  /** Une cellule est-elle vide (rien à montrer) ? Une erreur n'est pas vide : on la signale. */
  function estVide(colonne, valeur) {
    if (Pastilles.estErreur(valeur)) return false;
    if (valeur === false) return false;   // case décochée : « ✗ non » a un sens
    return Pastilles.elements(colonne, valeur).length === 0;
  }

  /** Comment montrer une colonne : 'pastille', 'texte', 'paire' ou null (jamais). */
  function rangement(colonne) {
    if (TYPES_IGNORES.includes(colonne.typeBase)) return null;
    if (TYPES_PASTILLES.includes(colonne.typeBase)) return 'pastille';
    if (colonne.typeBase === 'Text') return 'texte';
    return 'paire';
  }

  /** Petit raccourci : élément avec une classe et, au besoin, un texte. */
  function el(balise, classe, texte) {
    const e = document.createElement(balise);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }

  /**
   * Dessine dans `zone` la ligne `ligne` (format de lire) de la table `tableId`.
   * @param {object} [o]
   * @param {string} [o.colTitre] - colonne du titre (celle qu'affiche la référence)
   * @param {string[]} [o.masquees] - colonnes à ne pas montrer (réglage de ⚙) ; le titre reste
   * @param {object} [o.edition] - rend la ligne modifiable (absent : lecture seule) :
   *     modifiable(colId)                 → un menu existe-t-il pour cette colonne ?
   *     pastilles(colId, ligne, surChoix) → ses pastilles cliquables (moteur-fiche.js) ;
   *     noter(colId, texte)               : titre ou texte modifié ;
   *     images(fichier)                   : image collée dans un texte (images.js)
   * @returns {{ titre: string }} le titre affiché (pour la barre de la fiche, par exemple)
   */
  function dessiner(zone, doc, tableId, ligne, o = {}) {
    zone.replaceChildren();
    const masquees = o.masquees || [];
    const racine = el('div', 'consultation');
    const colTitre = o.colTitre && doc.colonne(tableId, o.colTitre) ? o.colTitre : null;
    const titre = (colTitre && Pastilles.elements(doc.colonne(tableId, colTitre), ligne[colTitre]).join(', '))
      || `#${ligne.id}`;
    const { edition } = o;
    /** Texte saisissable : colonne Texte, ni calculée ni en erreur. */
    const saisissable = (c) => Boolean(edition) && c.typeBase === 'Text' && !c.formule && !Pastilles.estErreur(ligne[c.colId]);
    const zoneTitre = colTitre && saisissable(doc.colonne(tableId, colTitre))
      ? Fiche.champTitre(ligne[colTitre], { classe: 'consultation-titre', surChangement: (t) => edition.noter(colTitre, t) })
      : el('div', 'fiche-titre consultation-titre', titre);
    if (colTitre) zoneTitre.dataset.col = colTitre;
    racine.appendChild(zoneTitre);

    const colonnes = doc.colonnes(tableId)
      .filter(c => c.colId !== colTitre && !masquees.includes(c.colId) && rangement(c));

    // Pastilles et paires : redessinées ensemble après chaque choix
    const entete = el('div', 'consultation-entete');
    function dessinerEntete() {
      const pastilles = el('div', 'consultation-pastilles');
      const paires = el('dl', 'fiche-contexte consultation-paires');
      colonnes.filter(c => rangement(c) !== 'texte').forEach(c => {
        const modifiable = Boolean(edition) && edition.modifiable(c.colId);
        const valeur = ligne[c.colId];
        if (!modifiable && estVide(c, valeur)) return;
        const elements = modifiable ? edition.pastilles(c.colId, ligne, dessinerEntete) : Pastilles.creer(c, valeur);
        // Une colonne vide (« + Échéance ») porte déjà son nom : pas de libellé devant
        const vide = elements.some(p => p.classList.contains('pastille-vide'));
        if (rangement(c) === 'pastille' || vide) {
          elements.forEach(p => { p.dataset.col = c.colId; pastilles.appendChild(p); });
          return;
        }
        const paire = el('div', 'fiche-contexte-paire');
        paire.dataset.col = c.colId;
        const dd = el('dd');
        if (modifiable) dd.append(...elements);
        else dd.textContent = Pastilles.elements(c, valeur).join(', ');
        paire.append(el('dt', '', c.libelle), dd);
        paires.appendChild(paire);
      });
      entete.replaceChildren(...[pastilles, paires].filter(bloc => bloc.children.length));
    }
    dessinerEntete();

    // Textes, chacun sous son libellé ; les vides en « + Note », tous ensemble à la fin
    const textes = el('div', 'consultation-textes');
    const ajouts = el('div', 'consultation-pastilles');
    function ajouterTexte(c, enSaisie) {
      const valeur = ligne[c.colId];
      const bloc = el('div', 'consultation-texte');
      bloc.dataset.col = c.colId;
      bloc.appendChild(el('div', 'fiche-libelle-texte', c.libelle));
      if (saisissable(c)) {
        bloc.appendChild(Fiche.champMarkdown(valeur, (t) => edition.noter(c.colId, t), { images: edition.images, enSaisie }));
      } else {
        const rendu = el('div', 'fiche-md-rendu');
        rendu.innerHTML = Fiche.markdownVersHtml(String(valeur));   // HTML déjà nettoyé (liste blanche)
        // Images collées (image:Table/Colonne/N), si le widget charge images.js (#330)
        if (window.Images) window.Images.remplir(rendu);
        bloc.appendChild(rendu);
      }
      textes.appendChild(bloc);
      return bloc;
    }
    colonnes.filter(c => rangement(c) === 'texte').forEach(c => {
      if (!estVide(c, ligne[c.colId])) { ajouterTexte(c, false); return; }
      if (!saisissable(c)) return;
      const plus = el('button', 'pastille pastille-vide pastille-modifiable', `+ ${c.libelle}`);
      plus.type = 'button';
      plus.title = `${c.libelle} : vide — cliquer pour écrire`;
      plus.dataset.col = c.colId;
      plus.addEventListener('click', () => {
        plus.remove();
        ajouterTexte(c, true).querySelector('textarea').focus();
      });
      ajouts.appendChild(plus);
    });

    racine.append(entete, textes, ajouts);
    if (![entete, textes, ajouts].some(bloc => bloc.children.length)) {
      racine.appendChild(el('div', 'consultation-vide', 'Aucune autre information.'));
    }
    zone.appendChild(racine);
    return { titre };
  }

  /* ── Onglet « Objets liés » de ⚙ (#300) ────────────────────────
     Pour chaque table visée, une case par colonne : décochée, la colonne
     n'apparaît plus dans la consultation. On retient les colonnes MASQUÉES,
     pas les affichées : une colonne ajoutée plus tard dans Grist se voit.
     Réglage : { table: [colId, …] }, ex. { Taches: ['ID'] }. */

  /** Option lue dans le document → réglage bien formé ({} si rien de réglé). */
  function lireOption(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return {};
    return Object.fromEntries(Object.entries(r)
      .filter(([, cols]) => Array.isArray(cols))
      .map(([table, cols]) => [table, cols.filter(c => typeof c === 'string')])
      .filter(([, cols]) => cols.length));
  }

  /**
   * Contenu de l'onglet, à ranger dans la fenêtre ⚙ du widget.
   * @param {object}   o
   * @param {function} o.doc    - () → structure du document (colonnes.js)
   * @param {function} o.tables - () → [{ table, libelles, titres }] : tables visées,
   *                              libellés des colonnes qui y mènent, colonnes du titre
   * @returns {{ contenu, charger, valeur, etat }} valeur() → le réglage à enregistrer
   */
  function creerOnglet({ doc, tables }) {
    let brouillon = {};   // réglage en cours de modification
    const contenu = el('section', 'reglages-consultation');
    const listes = el('div', 'reglage-colonnes');
    contenu.append(
      el('h3', 'config-etape', 'Objets liés'),
      el('p', 'config-aide', 'Un clic sur un objet lié (une tâche d\'un EPIC…) affiche ses colonnes. '
        + 'Décochez celles qui n\'intéressent pas le lecteur : identifiants, couleurs, colonnes de calcul… '
        + 'Le titre est toujours affiché.'),
      listes);

    /** Coche ou décoche une colonne dans le brouillon. */
    function basculer(table, colId, affichee) {
      const autres = (brouillon[table] || []).filter(c => c !== colId);
      brouillon[table] = affichee ? autres : [...autres, colId];
    }

    function dessinerTable({ table, libelles, titres }) {
      const groupe = el('fieldset', 'reglage-colonnes-table');
      groupe.dataset.table = table;
      groupe.appendChild(el('legend', '', `${libelles.join(', ')} (table ${table})`));
      doc().colonnes(table)
        .filter(c => rangement(c) && !titres.every(t => t === c.colId))
        .forEach(c => {
          const ligne = el('label', 'reglage-colonne');
          const case_ = el('input');
          case_.type = 'checkbox';
          case_.dataset.col = c.colId;
          case_.checked = !(brouillon[table] || []).includes(c.colId);
          case_.addEventListener('change', () => basculer(table, c.colId, case_.checked));
          ligne.append(case_, el('span', '', c.libelle));
          ligne.title = c.colId;
          groupe.appendChild(ligne);
        });
      return groupe;
    }

    /** Remplit l'onglet d'après le réglage enregistré (copié : « Annuler » n'y touche pas). */
    function charger(reglage) {
      brouillon = lireOption(reglage);
      const possibles = doc() ? tables() : [];
      listes.replaceChildren(...possibles.map(dessinerTable));
      if (!possibles.length) {
        listes.appendChild(el('p', 'config-aide', 'Aucune colonne « Objets liés » vers une autre table '
          + 'n\'est associée à ce widget (panneau de droite de Grist).'));
      }
    }

    const valeur = () => lireOption(brouillon);

    function etat() {
      const n = Object.values(valeur()).flat().length;
      return n ? { etat: 'ok', aide: `${n} colonne${n > 1 ? 's' : ''} masquée${n > 1 ? 's' : ''}` }
        : { etat: '', aide: 'Facultatif : colonnes à ne pas montrer dans la fiche d\'un objet lié' };
    }

    return { contenu, charger, valeur, etat };
  }

  // Seul objet rendu visible au reste de la page.
  window.Consultation = { lire, dessiner, lireOption, creerOnglet };
})();
