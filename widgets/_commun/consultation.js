/* ══════════════════════════════════════════════════════════════
   CONSULTATION — afficher une ligne de n'importe quelle table, en
   lecture seule, commune aux widgets (Galerie ; Kanban et Page plus tard)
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
   Les colonnes vides, les pièces jointes et les colonnes internes de Grist
   ne sont pas affichées. L'ordre est celui des colonnes dans Grist.

   PRÉVU POUR LA MODIFICATION (#300) : chaque valeur est dessinée d'après
   la description de sa colonne, et chaque élément porte data-col (son
   identifiant) : une étape suivante pourra rendre ces éléments cliquables
   avec les menus de la fiche, sans changer ce dessin.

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
   * @returns {{ titre: string }} le titre affiché (pour la barre de la fiche, par exemple)
   */
  function dessiner(zone, doc, tableId, ligne, o = {}) {
    zone.replaceChildren();
    const masquees = o.masquees || [];
    const racine = el('div', 'consultation');
    const colTitre = o.colTitre && doc.colonne(tableId, o.colTitre) ? o.colTitre : null;
    const titre = (colTitre && Pastilles.elements(doc.colonne(tableId, colTitre), ligne[colTitre]).join(', '))
      || `#${ligne.id}`;
    const zoneTitre = el('div', 'fiche-titre consultation-titre', titre);
    if (colTitre) zoneTitre.dataset.col = colTitre;
    racine.appendChild(zoneTitre);

    const pastilles = el('div', 'consultation-pastilles');
    const paires = el('dl', 'fiche-contexte consultation-paires');
    const textes = el('div', 'consultation-textes');
    doc.colonnes(tableId).forEach(c => {
      if (c.colId === colTitre || masquees.includes(c.colId)) return;
      const maniere = rangement(c);
      const valeur = ligne[c.colId];
      if (!maniere || estVide(c, valeur)) return;
      if (maniere === 'pastille') {
        Pastilles.creer(c, valeur).forEach(p => { p.dataset.col = c.colId; pastilles.appendChild(p); });
      } else if (maniere === 'texte') {
        const bloc = el('div', 'consultation-texte');
        bloc.dataset.col = c.colId;
        bloc.appendChild(el('div', 'fiche-libelle-texte', c.libelle));
        const rendu = el('div', 'fiche-md-rendu');
        rendu.innerHTML = Fiche.markdownVersHtml(String(valeur));   // HTML déjà nettoyé (liste blanche)
        // Images collées (image:Table/Colonne/N), si le widget charge images.js (#330)
        if (window.Images) window.Images.remplir(rendu);
        bloc.appendChild(rendu);
        textes.appendChild(bloc);
      } else {
        const paire = el('div', 'fiche-contexte-paire');
        paire.dataset.col = c.colId;
        paire.append(el('dt', '', c.libelle), el('dd', '', Pastilles.elements(c, valeur).join(', ')));
        paires.appendChild(paire);
      }
    });
    [pastilles, paires, textes].forEach(bloc => { if (bloc.children.length) racine.appendChild(bloc); });
    if (racine.children.length === 1) racine.appendChild(el('div', 'consultation-vide', 'Aucune autre information.'));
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
        + 'Le titre est toujours affiché, les colonnes vides jamais.'),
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
