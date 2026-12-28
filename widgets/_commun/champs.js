/* ══════════════════════════════════════════════════════════════
   CHAMPS — fiche simple, une ligne « libellé : valeur » par champ
   ══════════════════════════════════════════════════════════════

   Utilisé par la Liste (#319, étape 3). Même présentation que la fiche
   d'Interactions, qui garde pour l'instant son propre code : il rejoindra
   ce module si Interactions est un jour fusionné dans la Liste.

   Ce module ne dessine que des champs : le panneau de la fiche, le titre et
   le texte en Markdown viennent de fiche.js, les pastilles modifiables de
   edition.js. Il ne lit et n'écrit rien dans Grist.

   Scripts avant celui-ci : fiche.js (règle « lien sûr ») et dates.js (champ
   de date). Styles : champs.css.

   UTILISATION (exemple)
     const grille = Champs.grille();
     Champs.ajouter(grille, 'Lien', ...Champs.lien(adresse, { surChangement }));
     corps.appendChild(grille);
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /** Note affichée sous une colonne calculée par une formule. */
  const NOTE_CALCULEE = '🔒 Calculé par une formule : non modifiable ici';

  /** Crée un élément avec sa classe et son texte (jamais lu comme du HTML). */
  function el(balise, classe, texte = '') {
    const e = document.createElement(balise);
    e.className = classe;
    e.textContent = texte;
    return e;
  }

  /** Grille vide, à remplir avec ajouter(). */
  const grille = () => el('div', 'champs');

  /** Petit texte d'aide sous un champ. */
  const aide = (texte = '') => el('span', 'champ-aide', texte);

  /** Valeur absente : « — » en gris. */
  const vide = () => el('span', 'champ-vide', '—');

  /** Ajoute une ligne « libellé : valeur » à la grille ; renvoie la zone de la valeur. */
  function ajouter(zone, libelle, ...elements) {
    const valeur = el('div', 'champ-valeur');
    valeur.append(...elements);
    zone.append(el('div', 'champ-libelle', libelle), valeur);
    return valeur;
  }

  /**
   * Champ d'une adresse web, avec sous lui « 🔗 Ouvrir » si elle est valable,
   * ou un avertissement sinon. Renvoie [saisie, aide].
   *   surChangement : appelée à chaque frappe, avec l'adresse sans espaces autour
   *   lectureSeule  : true pour une colonne calculée par une formule
   *   invite        : aide affichée tant que le champ est vide
   */
  function lien(valeur, { surChangement, lectureSeule = false, invite = '' } = {}) {
    const saisie = el('input', 'champ-saisie');
    saisie.type = 'url';
    saisie.placeholder = 'https://…';
    saisie.value = String(valeur ?? '');
    saisie.disabled = lectureSeule;
    const note = aide();

    function majNote() {
      note.replaceChildren();
      const adresse = Fiche.lienSur(saisie.value);   // http(s) seulement, jamais « javascript: »
      if (adresse) {
        const a = el('a', '', '🔗 Ouvrir');
        a.href = adresse;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        note.append(a);
        if (lectureSeule) note.append(' · ' + NOTE_CALCULEE);
      } else if (lectureSeule) {
        note.textContent = NOTE_CALCULEE;
      } else {
        note.textContent = saisie.value.trim()
          ? '⚠️ Adresse non reconnue : elle doit commencer par https://'
          : invite;
      }
    }
    saisie.addEventListener('input', () => {
      if (surChangement) surChangement(saisie.value.trim());
      majNote();
    });
    majNote();
    return [saisie, note];
  }

  /**
   * Champ d'une date, avec l'heure si la colonne la garde. Renvoie [saisie, aide].
   *   type          : type Grist de la colonne (« Date », « DateTime:Europe/Paris »)
   *   surChangement : appelée avec la date en secondes, ou null si on l'efface
   *   lectureSeule  : true pour une colonne calculée par une formule
   */
  function date(valeur, { type, surChangement, lectureSeule = false }) {
    const saisie = el('input', 'champ-saisie champ-date');
    saisie.type = Dates.avecHeure(type) ? 'datetime-local' : 'date';
    saisie.value = Dates.versSaisie(valeur, type);
    saisie.disabled = lectureSeule;
    const note = aide(lectureSeule ? NOTE_CALCULEE : '');
    saisie.addEventListener('input', () => {
      // Date tapée à moitié : le navigateur la donne comme vide. On ne la prend
      // pas pour un effacement, qui ferait perdre l'ancienne sans prévenir.
      const incomplete = saisie.validity.badInput;
      note.textContent = incomplete ? '⚠️ Date incomplète : elle ne sera pas enregistrée' : '';
      if (!incomplete) surChangement(Dates.depuisSaisie(saisie.value, type));
    });
    return [saisie, note];
  }

  // Seul objet rendu visible au reste de la page.
  window.Champs = { grille, ajouter, aide, vide, lien, date, NOTE_CALCULEE };
})();
