/* ══════════════════════════════════════════════════════════════
   MOI — « Qui suis-je ? » et la valeur « 👤 Moi » des filtres,
   communs au Kanban et à la Galerie (#202, #297, #371)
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
   Le bouton 👤 et son panneau : voir Moi.creerInterface, plus bas (styles : moi.css).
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

  /* ── Bouton 👤 et panneau « Qui suis-je ? » (#371) ──────────────
     Même bouton et même panneau dans tous les widgets : « Vous êtes : … »,
     la liste des personnes (la sienne cochée, en tête), une recherche et
     « Oublier mon nom ». Le widget garde ce qui lui est propre : d'où
     viennent les personnes, et où il range l'identité choisie.

     DÉPENDANCES (à l'ouverture) : recherche.js, vues.js (Vues.placerSous),
     et les styles filtres.css, vues.css puis moi.css. */

  // Squelette du panneau : textes fixes seulement (les noms passent par textContent)
  const HTML_PANNEAU = `
    <p id="moi-actuel" class="moi-actuel"></p>
    <p id="moi-aide" class="vue-aide"></p>
    <input id="moi-recherche" class="filtre-recherche" type="search" placeholder="Rechercher…" autocomplete="off" />
    <div id="moi-liste" class="filtre-valeurs"></div>
    <div class="filtre-pied">
      <button type="button" id="moi-oublier" class="filtre-lien">Oublier mon nom</button>
    </div>`;

  /**
   * Branche le bouton 👤 du widget et construit son panneau.
   * @param {object}   o
   * @param {Element}  o.bouton       - bouton 👤 de la barre (classe btn-moi)
   * @param {function} o.disponible   - () → false s'il n'y a personne à choisir (bouton caché)
   * @param {function} o.idActuel     - () → numéro de la personne déclarée, ou null
   * @param {function} o.nomActuel    - () → son nom ('' si personne)
   * @param {function} o.filtreActif  - () → un filtre affiché utilise-t-il « 👤 Moi » ?
   * @param {function} o.colonne      - () → libellé d'une colonne de personnes, cité en exemple
   * @param {function} o.personnes    - () → [{ id, nom }] (ou une promesse) ; null si illisible :
   *                                    le widget a alors prévenu, le panneau ne s'ouvre pas
   * @param {function} o.choisir      - (id, ou null pour oublier) : le widget retient et redessine
   * @param {function} [o.avantOuverture] - ferme les autres panneaux du widget
   * @returns {{majBouton: function, ouvrir: function, fermer: function}}
   */
  function creerInterface(o) {
    const { bouton } = o;
    const panneau = document.createElement('div');
    panneau.id = 'moi-popover';
    panneau.className = 'filtre-popover hidden';
    panneau.innerHTML = HTML_PANNEAU;
    document.body.appendChild(panneau);
    const $ = (id) => panneau.querySelector('#' + id);
    let personnes = [];   // lues à chaque ouverture

    const estOuvert = () => !panneau.classList.contains('hidden');
    const fermer = () => panneau.classList.add('hidden');

    /** Bouton 👤 : invitation à se déclarer, puis réduit à 👤 pour laisser la place à la barre (#214). */
    function majBouton() {
      bouton.hidden = !o.disponible();
      if (bouton.hidden) fermer();
      const nom = o.nomActuel();
      bouton.textContent = nom ? '👤' : '👤 Qui suis-je ?';
      bouton.title = nom
        ? `Vous êtes ${nom} (retenu par ce navigateur). Cliquer pour changer.`
        : 'Indiquez qui vous êtes pour utiliser le filtre « 👤 Moi »';
      // Un filtre « Moi » est actif mais personne n'est déclaré : on attire l'œil
      bouton.classList.toggle('a-declarer', !nom && o.filtreActif());
    }

    const choisir = (id) => { fermer(); o.choisir(id); };

    /** Personnes qui répondent à la recherche : soi-même d'abord, puis de A à Z. */
    function remplir() {
      const moi = o.idActuel();
      const saisie = $('moi-recherche').value;
      const trouvees = personnes
        .filter(p => Recherche.correspond(saisie, Recherche.simplifier(p.nom || '')))
        .sort((a, b) => (b.id === moi) - (a.id === moi) || (a.nom || '').localeCompare(b.nom || '', 'fr'));
      const liste = $('moi-liste');
      liste.replaceChildren(...trouvees.map(p => {
        const ligne = document.createElement('label');
        ligne.className = 'filtre-valeur' + (p.id === moi ? ' moi-choisi' : '');
        const choix = document.createElement('input');
        choix.type = 'radio';
        choix.name = 'moi';
        choix.checked = p.id === moi;
        choix.addEventListener('change', () => choisir(p.id));
        const nom = document.createElement('span');
        nom.className = 'filtre-valeur-nom';
        nom.textContent = p.nom || `(ligne ${p.id})`;
        ligne.append(choix, nom);
        return ligne;
      }));
      if (!trouvees.length) {
        liste.appendChild(Object.assign(document.createElement('div'),
          { className: 'filtre-aucune', textContent: 'Aucune personne ne correspond.' }));
      }
    }

    /** Ouvre le panneau sous le bouton 👤, avec les personnes du moment. */
    async function ouvrir() {
      if (o.avantOuverture) o.avantOuverture();
      const lues = await o.personnes();
      if (!lues || !bouton.isConnected) return;
      personnes = lues;
      const nom = o.nomActuel();
      $('moi-actuel').textContent = nom ? 'Vous êtes : ' : 'Vous n\'avez pas encore indiqué votre nom.';
      if (nom) $('moi-actuel').appendChild(Object.assign(document.createElement('strong'), { textContent: nom }));
      $('moi-aide').textContent = 'Votre nom est retenu par ce navigateur seulement. '
        + `Il sert au filtre « ${o.colonne()} est ${LIBELLE} ».`;
      $('moi-oublier').hidden = !nom;
      $('moi-recherche').value = '';
      remplir();
      Vues.placerSous(panneau, bouton);
      $('moi-liste').scrollTop = 0;
      $('moi-recherche').focus();
    }

    bouton.addEventListener('click', () => { if (estOuvert()) fermer(); else ouvrir(); });
    $('moi-recherche').addEventListener('input', remplir);
    $('moi-oublier').addEventListener('click', () => choisir(null));
    // Un clic ailleurs ferme le panneau (Échap : le widget appelle fermer)
    document.addEventListener('mousedown', (e) => {
      if (!panneau.contains(e.target) && !bouton.contains(e.target)) fermer();
    });

    return { majBouton, ouvrir, fermer };
  }

  /**
   * Message affiché après un choix, le même dans tous les widgets.
   * @param {boolean} retenu - réponse de retenir()
   * @param {string}  nom    - nom choisi ('' si oublié)
   */
  function annoncer(retenu, nom) {
    if (!retenu) Messages.toast('⚠️ Ce navigateur ne peut pas retenir votre nom : il sera oublié au rechargement.', 3500);
    else Messages.toast(nom ? `✓ Vous êtes ${nom}` : '✓ Nom oublié', 2200);
  }

  // Seul objet rendu visible au reste de la page.
  window.Moi = { VALEUR, LIBELLE, cle, lire, retenir, remplacer, libelle, creerInterface, annoncer };
})();
