/* ══════════════════════════════════════════════════════════════
   MOI — « Qui suis-je ? » et la valeur « 👤 Moi » des filtres,
   communs au Kanban et à la Galerie (#202, #297)
   ══════════════════════════════════════════════════════════════

   Chacun se déclare une fois parmi les lignes d'une table de personnes
   (Contacts…). Son navigateur retient le NUMÉRO de sa ligne, sous une clé
   propre au document et à cette table : la même déclaration sert donc à
   tous les Kanban et à toutes les Galeries du document qui visent cette
   table (les widgets publiés sur nantodevison.github.io partagent la
   mémoire du navigateur). Rien n'est écrit dans le document.

   Dans un filtre, la valeur Moi.VALEUR (affichée « 👤 Moi ») est
   remplacée, au moment de filtrer, par le nom de la personne déclarée :
   une vue partagée « Chef de projet est 👤 Moi » montre à chacun les siens.

   Ce module ne connaît AUCUN nom de table ni de colonne : le widget lui
   donne le nom du document et la table des personnes.

   UTILISATION (exemple)
     const id = Moi.lire(docNom, 'Contacts');        // numéro de ligne, ou null
     Moi.retenir(docNom, 'Contacts', 12);            // true si le navigateur l'a gardé
     Filtres.ligneRespecte(ligne, filtre, (v) => Moi.remplacer(v, 'Alice Durand'));
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /** Valeur « 👤 Moi » d'un filtre. Elle commence par un caractère
      invisible, qu'aucune vraie valeur ne contient. NE PAS CHANGER : elle
      est enregistrée dans les vues. */
  const VALEUR = '\u0000moi';
  const LIBELLE = '👤 Moi';

  /**
   * Clé de mémoire de l'identité, ou null si le document ou la table est inconnu.
   * Le préfixe « kanban. » vient du Kanban, qui l'a créée (#202) : la garder
   * évite à chacun de se redéclarer. NE PAS CHANGER le format.
   */
  function cle(docNom, table) {
    return docNom && table ? `kanban.moi.${docNom}.${table}` : null;
  }

  /** Numéro de ligne de la personne déclarée pour cette table, ou null (inconnue, mémoire indisponible). */
  function lire(docNom, table) {
    const c = cle(docNom, table);
    if (!c) return null;
    try {
      const id = Number(localStorage.getItem(c));
      return Number.isInteger(id) && id > 0 ? id : null;
    } catch (err) {
      return null;   // mémoire refusée par le navigateur
    }
  }

  /**
   * Retient (numéro) ou oublie (null) l'identité pour cette table.
   * @returns {boolean} false si le navigateur ne peut pas la garder :
   *   le widget prévient alors qu'elle sera oubliée au rechargement.
   */
  function retenir(docNom, table, id) {
    const c = cle(docNom, table);
    try {
      if (!c) throw new Error('document inconnu');
      if (id) localStorage.setItem(c, String(id));
      else    localStorage.removeItem(c);
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * Valeurs cochées d'un filtre, « 👤 Moi » remplacé par `nom`. Sans
   * personne déclarée (nom vide), « Moi » ne correspond à aucune ligne.
   */
  function remplacer(valeurs, nom) {
    return valeurs.includes(VALEUR) ? valeurs.filter(v => v !== VALEUR).concat(nom || []) : valeurs;
  }

  /**
   * Texte de « 👤 Moi » dans un filtre : court dans l'étiquette, avec le nom
   * (ou une invitation à se déclarer) dans la liste des valeurs (`detaille`).
   */
  function libelle(detaille, nom) {
    if (!detaille) return LIBELLE;
    return nom ? `${LIBELLE} (${nom})` : `${LIBELLE} (à déclarer avec 👤)`;
  }

  // Seul objet rendu visible au reste de la page.
  window.Moi = { VALEUR, LIBELLE, cle, lire, retenir, remplacer, libelle };
})();
