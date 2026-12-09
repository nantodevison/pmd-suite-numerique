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
     - pastilles : colonnes Choix, Choix multiple, Référence, Liste de
                  références, Case à cocher, Date, et nombres affichés en %
                  (dessinées par ../_commun/pastilles.js) ;
     - textes   : colonnes Texte, en Markdown nettoyé (Fiche.markdownVersHtml),
                  sous leur libellé ;
     - le reste : « libellé : valeur » (nombres, formules…).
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
     Consultation.dessiner(zone, doc, 'Taches', objet, { colTitre: 'Nom' });
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /** Types dessinés en pastilles (le nombre en % est traité à part). */
  const TYPES_PASTILLES = ['Choice', 'ChoiceList', 'Ref', 'RefList', 'Bool', 'Date', 'DateTime'];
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
    if (TYPES_PASTILLES.includes(colonne.typeBase) || colonne.pourcentage) return 'pastille';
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
   * @returns {{ titre: string }} le titre affiché (pour la barre de la fiche, par exemple)
   */
  function dessiner(zone, doc, tableId, ligne, o = {}) {
    zone.replaceChildren();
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
      if (c.colId === colTitre) return;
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

  // Seul objet rendu visible au reste de la page.
  window.Consultation = { lire, dessiner };
})();
