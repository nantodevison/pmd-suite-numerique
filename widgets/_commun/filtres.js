/* ══════════════════════════════════════════════════════════════
   FILTRES — règle de filtrage commune aux widgets (Kanban, Galerie…)
   ══════════════════════════════════════════════════════════════

   Un filtre est une condition { col, ou, op, valeurs } :
     col     : identifiant Grist de la colonne (ex. 'EPIC', 'qui_') ;
     ou      : (facultatif) autres colonnes lues avec `col` (#281), ex.
               { col: 'Chef_de_projet', ou: ['Contributeurs'] } ;
     op      : 'est' ou 'nestpas' ;
     valeurs : valeurs cochées ; Filtres.VIDE désigne les cellules vides.
   Une ligne respecte une condition si l'UNE de ses valeurs est cochée
   (« ou » entre les valeurs) ; elle doit respecter TOUTES les conditions
   (« et » entre les filtres). Une condition sans valeur cochée est ignorée.

   Filtre sur plusieurs colonnes (#281) : les valeurs des colonnes `col`
   et `ou` sont réunies, comme si elles formaient une seule cellule.
   « Chef de projet ou Contributeurs est : Alice » garde les lignes où
   Alice figure dans l'une OU l'autre colonne ; « n'est pas : Alice »,
   celles où il ne figure dans aucune ; « est : (vide) », celles où toutes
   sont vides. Les colonnes réunies sont de même nature (même table visée,
   ou des choix) : voir natureColonne. Un widget plus ancien qui ignore
   `ou` filtre simplement sur `col`.

   Attributs d'une référence (#223, #226) : à côté de chaque valeur d'une
   référence (ex. un EPIC), on peut afficher des attributs de l'objet visé
   (ex. sa priorité), lus dans les colonnes « rapportées » de la table
   ($EPIC.Priorite). Le choix des attributs est retenu par le navigateur.

   Panneau (#191, étape 2) : Filtres.creerPanneau construit les étiquettes
   des filtres, « ＋ Filtre » et l'éditeur d'un filtre ; styles dans
   filtres.css. Un choix coloré dans Grist s'y affiche en pastille, et les
   valeurs d'une colonne Choix suivent l'ordre des choix (#236).
   Toutes les valeurs possibles sont proposées (#302) : celles des lignes,
   avec leur nombre, puis, grisées à 0, les choix déclarés et les lignes
   de la table visée par une référence qu'aucune ligne ne porte encore
   (option valeursPossibles, fournie par le widget).

   Nouvelle carte (#186) : préremplissage d'après les filtres « est »,
   menus rangés « dans la vue » / « hors de la vue », avis si la carte
   sera masquée (section 2 bis).

   Ce module ne connaît AUCUN nom de table ni de colonne, et ne lit rien
   dans Grist. Les valeurs propres à un widget (« 👤 Moi » du Kanban) se
   branchent par le paramètre `remplacer` de ligneRespecte, et par les
   options valeursProposees, libelleValeur et classeValeur du panneau.

   UTILISATION (exemple)
     const visibles = lignes.filter(l => filtres.every(f => Filtres.ligneRespecte(l, f)));
     const proposees = Filtres.valeursProposees(lignes, 'Priorite', filtre.valeurs);
       → [{ valeur: '', nb: 2 }, { valeur: 'Basse', nb: 5 }, …]
     const panneau = Filtres.creerPanneau({ zone, colonnes, filtres, remplacerFiltres, lignes, … });
     panneau.ajouter();   // nouveau filtre, éditeur ouvert
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── 1. La règle ───────────────────────────────────────────── */

  /** Valeur qui représente une cellule vide (jamais produite par une vraie valeur). */
  const VIDE = '';
  const LIBELLE_VIDE = '(vide)';
  // Valeur d'une cellule en erreur (#303), même libellé que sa pastille
  // (../_commun/pastilles.js). Comme « (vide) », elle se filtre mais ne
  // préremplit jamais une nouvelle carte.
  const INVALIDE = '⚠️ invalide';

  /**
   * Une cellule en erreur (ex. référence vers une ligne qui n'existe plus)
   * arrive soit « encodée » : ['E', 'InvalidTypedValue', 'Ref:Projets', 99],
   * soit comme un objet { name, message }. Même règle que Pastilles.estErreur,
   * recopiée ici : filtres.js ne dépend pas de pastilles.js.
   */
  function estErreur(v) {
    if (Array.isArray(v)) return v[0] === 'E';
    return Boolean(v) && typeof v === 'object' && !(v instanceof Date)
      && typeof v.name === 'string' && 'message' in v;
  }

  /**
   * Valeurs d'une cellule, nettoyées, sous forme de liste ([] = cellule vide).
   * Rend équivalentes les valeurs dont le sens est le même :
   *   null, '', '   ', [] et 0 (référence vide) → [] ;
   *   ' Alice  Durand ' → 'Alice Durand' (espaces en trop retirés) ;
   *   cellule en erreur, ou élément en erreur d'une liste → '⚠️ invalide'
   *   (sans ce test, la liste ['E', 'InvalidTypedValue', …] serait lue
   *   comme quatre fausses valeurs, #303).
   * Les majuscules sont conservées : deux choix « Fait » et « fait » restent distincts.
   */
  function valeursCellule(valeur) {
    const brutes = Array.isArray(valeur) && !estErreur(valeur) ? valeur : [valeur];
    const propres = brutes
      .filter(v => v !== null && v !== undefined && v !== 0)
      .map(v => estErreur(v) ? INVALIDE : String(v).replace(/\s+/g, ' ').trim())
      .filter(v => v !== '');
    return [...new Set(propres)];
  }

  /**
   * Colonnes lues par un filtre : `col`, puis celles de `ou` (#281), sans doublon.
   * ex. { col: 'Chef_de_projet', ou: ['Contributeurs'] } → ['Chef_de_projet', 'Contributeurs']
   */
  function colonnesDe(filtre) {
    const autres = Array.isArray(filtre.ou) ? filtre.ou : [];
    return [...new Set([filtre.col, ...autres])];
  }

  /**
   * Nature d'une colonne, d'après son type Grist : deux colonnes de même
   * nature peuvent être réunies dans un filtre (#281).
   *   'Ref:Personnes' et 'RefList:Personnes' → 'ref:Personnes' (mêmes objets visés) ;
   *   'Choice' et 'ChoiceList' → 'choix' ;
   *   autre type (ou type inconnu) → le type lui-même.
   */
  function natureColonne(type) {
    const t = String(type || '');
    const ref = t.match(/^Ref(?:List)?:(.+)$/);
    if (ref) return 'ref:' + ref[1];
    if (t === 'Choice' || t === 'ChoiceList') return 'choix';
    return t;
  }

  /** Valeurs d'une ligne pour un filtre : celles de toutes ses colonnes, réunies sans doublon. */
  function valeursLigne(ligne, colonnes) {
    return [...new Set(colonnes.flatMap(c => valeursCellule(ligne[c])))];
  }

  /**
   * Une ligne respecte-t-elle un filtre ?
   * @param {(valeurs: string[]) => string[]} [remplacer] - transforme les
   *   valeurs cochées avant la comparaison : c'est là qu'un widget remplace
   *   une valeur spéciale (« 👤 Moi » → nom de la personne déclarée).
   */
  function ligneRespecte(ligne, filtre, remplacer = (v) => v) {
    if (filtre.valeurs.length === 0) return true; // condition incomplète : ignorée
    const valeurs = remplacer(filtre.valeurs);
    const vals = valeursLigne(ligne, colonnesDe(filtre));
    const cochee = vals.length === 0
      ? valeurs.includes(VIDE)
      : vals.some(v => valeurs.includes(v));
    return filtre.op === 'nestpas' ? !cochee : cochee;
  }

  /**
   * Valeurs proposées pour une colonne : celles présentes dans `lignes`, avec
   * leur nombre de lignes, plus les valeurs déjà cochées (pour pouvoir les
   * décocher même si plus aucune ligne ne les porte), sauf les `speciales`,
   * que le widget ajoute lui-même.
   * @param {string|string[]} colId - une colonne, ou les colonnes d'un filtre
   *   (#281) : leurs valeurs sont réunies, et une ligne qui porte la même
   *   valeur dans deux colonnes n'est comptée qu'une fois
   * @param {string[]} [choix] - choix déclarés dans Grist (colonne Choix) :
   *   ils passent dans leur ordre, avant les autres valeurs (#236)
   * @returns {Array<{valeur:string, nb:number}>} « (vide) » en tête, puis les
   *   choix dans l'ordre de Grist, puis les autres valeurs de A à Z
   */
  function valeursProposees(lignes, colId, dejaCochees = [], speciales = [], choix = []) {
    const colonnes = [].concat(colId);
    const comptes = new Map();
    lignes.forEach(l => {
      const vals = valeursLigne(l, colonnes);
      (vals.length ? vals : [VIDE]).forEach(v => comptes.set(v, (comptes.get(v) || 0) + 1));
    });
    dejaCochees.forEach(v => { if (!speciales.includes(v) && !comptes.has(v)) comptes.set(v, 0); });
    // Rang d'une valeur : (vide) d'abord, puis l'ordre des choix, puis les autres
    const rang = (v) => {
      if (v === VIDE) return -1;
      const i = (choix || []).indexOf(v);
      return i === -1 ? Infinity : i;
    };
    return [...comptes.entries()]
      .map(([valeur, nb]) => ({ valeur, nb }))
      .sort((a, b) => (rang(a.valeur) - rang(b.valeur)) || a.valeur.localeCompare(b.valeur, 'fr'));
  }

  /**
   * Valeurs possibles qu'aucune ligne ne porte (#302) : à ajouter, avec 0,
   * en fin de liste du panneau. Exemple : un filtre sur « Projet » propose
   * aussi les projets qui n'ont encore aucune carte, pour préparer une vue
   * avant la première carte. Rangées comme les autres : les choix dans
   * l'ordre de Grist, puis le reste de A à Z.
   * @param {Array<{valeur}>} proposees - valeurs déjà proposées (valeursProposees)
   * @param {string[]} possibles - toutes les valeurs possibles (choix déclarés,
   *   noms des lignes de la table visée par une référence)
   * @param {string[]} [choix] - choix déclarés, pour l'ordre
   * @returns {Array<{valeur:string, nb:0}>}
   */
  function valeursAbsentes(proposees, possibles, choix = []) {
    const deja = new Set(proposees.map(p => p.valeur));
    const absentes = [...new Set((possibles || [])
      .flatMap(v => valeursCellule(v)))]          // nettoyées comme celles des lignes
      .filter(v => !deja.has(v));
    const rang = (v) => {
      const i = (choix || []).indexOf(v);
      return i === -1 ? Infinity : i;
    };
    return absentes
      .sort((a, b) => (rang(a) - rang(b)) || a.localeCompare(b, 'fr'))
      .map(valeur => ({ valeur, nb: 0 }));
  }

  /**
   * Copie indépendante d'une liste de filtres (pour une vue, une annulation…).
   * `ou` n'est recopié que s'il contient une colonne (#281) : un filtre sur
   * une seule colonne garde exactement son ancien format.
   */
  function copier(filtres) {
    return (filtres || []).map(f => {
      const copie = { col: f.col, op: f.op, valeurs: [...f.valeurs] };
      const autres = colonnesDe(f).slice(1);
      if (autres.length) copie.ou = autres;
      return copie;
    });
  }

  /**
   * Résumé comparable d'une liste de filtres (filtres vides et ordre des
   * valeurs ignorés). Les colonnes `ou` n'y figurent que si elles existent,
   * triées : une vue enregistrée avant #281 garde la même signature.
   */
  function signature(filtres) {
    return JSON.stringify((filtres || [])
      .filter(f => f.valeurs.length > 0)
      .map(f => {
        const autres = colonnesDe(f).slice(1).sort();
        const resume = [f.col, f.op, [...f.valeurs].sort()];
        return autres.length ? [...resume, autres] : resume;
      }));
  }

  /* ── 2. Attributs d'une référence (#223, #226) ─────────────── */

  /**
   * Texte lisible d'une cellule d'attribut : dates en jj/mm/aaaa (Grist les
   * envoie en secondes depuis 1970), case cochée en ✓, listes séparées par
   * des virgules. '' si la cellule est vide.
   */
  function texteAttribut(valeur, type) {
    if (valeur === null || valeur === undefined || valeur === '') return '';
    if (Array.isArray(valeur)) return valeur.map(v => texteAttribut(v, type)).filter(Boolean).join(', ');
    if (/^Date/.test(type) && typeof valeur === 'number') {
      return new Date(valeur * 1000).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
    }
    if (type === 'Bool') return valeur ? '✓' : '';
    return String(valeur).replace(/\s+/g, ' ').trim();
  }

  /**
   * Attributs de chaque valeur de la référence `colId` :
   * Map « nom de la valeur » → morceaux [[{ texte, style }…] par attribut].
   * Lus dans les `lignes` qui portent cette valeur ; si elles ne sont pas
   * d'accord, toutes les valeurs rencontrées sont données.
   * Liste de références (ex. qui_) : la colonne rapportée ($qui_.Equipe) donne
   * une liste dans le même ordre que les personnes ; on les apparie une à une.
   * @param {Array<{colId, type}>} attributs - colonnes rapportées à afficher
   * @param {(colId, texte) => ({fond, texte}|null)} [styleChoix] - couleur Grist d'un choix
   */
  function morceauxParValeur(lignes, colId, attributs, styleChoix = () => null) {
    const textes = new Map(); // valeur → [Set de textes, par attribut]
    if (attributs.length) {
      // Une liste peut arriver « encodée » par Grist : ['L', a, b…] → [a, b…]
      const decoder = (v) => (Array.isArray(v) && v[0] === 'L') ? v.slice(1) : v;
      lignes.forEach(l => {
        const brute = decoder(l[colId]);
        const liste = Array.isArray(brute);
        const noms = liste ? brute : [brute];
        noms.forEach((nom, k) => {
          const v = valeursCellule(nom)[0];
          if (v === undefined) return;
          if (!textes.has(v)) textes.set(v, attributs.map(() => new Set()));
          attributs.forEach((a, i) => {
            const cellule = decoder(l[a.colId]);
            // Même longueur que la liste des références : la k-ième va avec la k-ième
            const propre = liste && Array.isArray(cellule) && cellule.length === brute.length ? cellule[k] : cellule;
            const t = texteAttribut(propre, a.type);
            if (t) textes.get(v)[i].add(t);
          });
        });
      });
    }
    const resultat = new Map();
    textes.forEach((ensembles, v) => {
      resultat.set(v, ensembles
        .map((e, i) => [...e].map(t => ({ texte: t, style: styleChoix(attributs[i].colId, t) })))
        .filter(m => m.length));
    });
    return resultat;
  }

  /** Texte entier des morceaux (« Then · Cerema »), pour la recherche et la bulle. */
  function texteMorceaux(morceaux) {
    return morceaux.map(m => m.map(x => x.texte).join(', ')).join(' · ');
  }

  /**
   * Mémoire des attributs affichés, colonne par colonne, retenue par le
   * navigateur (localStorage) : chacun la sienne, rien dans le document.
   * @param {() => string|null} cleMemoire - clé de stockage du moment ; elle
   *   peut changer (document ou projet connus plus tard) : la mémoire est
   *   alors relue. null = inconnue, le choix ne vaut que pour la séance.
   */
  function memoireAttributs(cleMemoire) {
    let lus = null;   // { colId: [colId d'attribut…] } ; null = pas encore relu
    let cleLue = null;

    function assurer() {
      const cle = cleMemoire();
      if (lus && cleLue === cle) return;
      lus = {};
      cleLue = cle;
      try {
        const memoire = cle && JSON.parse(localStorage.getItem(cle) || '{}');
        if (memoire && typeof memoire === 'object') lus = memoire;
      } catch (err) { /* mémoire indisponible : rien d'affiché par défaut */ }
    }

    return {
      /** Attributs affichés pour `colId`, limités aux `possibles` (ceux qui existent encore). */
      affiches(colId, possibles) {
        assurer();
        return (lus[colId] || []).filter(a => possibles.includes(a));
      },
      /** Retient les attributs `choisis`, dans l'ordre des `possibles` plutôt que des clics. */
      definir(colId, choisis, possibles) {
        assurer();
        lus[colId] = possibles.filter(a => choisis.includes(a));
        try {
          if (!cleLue) throw new Error('document inconnu');
          localStorage.setItem(cleLue, JSON.stringify(lus));
        } catch (err) { /* le choix vaut pour la séance seulement */ }
      },
    };
  }

  /* ── 2 bis. Nouvelle carte d'après la vue (#186) ──────────────
     Une carte créée dans une vue filtrée doit, autant que possible, rester
     visible. Trois aides, communes au Kanban et à la Galerie :
       - préremplir les colonnes qu'un filtre « est » fixe à une seule valeur ;
       - ranger les menus : valeurs de la vue d'abord, puis « Hors de la vue » ;
       - prévenir, avant la création, si la carte sera masquée.
     Les valeurs sont celles qu'affiche Grist (nom d'une référence), comme
     dans les filtres ; le widget les convertit pour l'écriture. */

  /**
   * Valeurs à préremplir dans une nouvelle carte : pour chaque filtre
   * « est » qui ne coche qu'une valeur (autre que « (vide) »), cette valeur.
   * Un filtre à plusieurs valeurs ne préremplit rien : on ne sait pas laquelle choisir.
   * Un filtre sur plusieurs colonnes (#281) non plus : on ne sait pas laquelle
   * remplir (chef de projet ou contributeur ?).
   * @param {(valeurs: string[]) => string[]} [remplacer] - valeurs spéciales
   *   du widget (« 👤 Moi » → nom de la personne déclarée)
   * @returns {Object<string, string>} { colId: valeur }
   */
  function valeursAPreremplir(filtres, remplacer = (v) => v) {
    const resultat = {};
    (filtres || []).forEach(f => {
      if (f.op !== 'est' || f.col in resultat || colonnesDe(f).length > 1) return;
      const valeurs = remplacer(f.valeurs);
      if (valeurs.length === 1 && valeurs[0] !== VIDE && valeurs[0] !== INVALIDE) resultat[f.col] = valeurs[0];
    });
    return resultat;
  }

  /**
   * Une carte qui porte `valeur` dans la colonne `colId` passerait-elle les
   * filtres de cette colonne ? (Les filtres des autres colonnes ne comptent pas.)
   * Un filtre sur plusieurs colonnes (#281) est jugé sur `colId` seule : avec
   * « Chef de projet ou Contributeurs est : Alice », Alice passe en tête du
   * menu du chef de projet, même si un contributeur suffirait à garder la carte.
   */
  function valeurDansLaVue(filtres, colId, valeur, remplacer = (v) => v) {
    return (filtres || []).every(f =>
      !colonnesDe(f).includes(colId) || ligneRespecte({ [colId]: valeur }, f, remplacer));
  }

  /**
   * Filtres qu'une carte en préparation ne respecte pas. Seuls sont jugés
   * les filtres dont la carte donne la valeur de TOUTES les colonnes (clé
   * présente dans `carte`, '' si elle restera vide) : une colonne calculée
   * par une formule, inconnue avant la création, est laissée de côté.
   */
  function filtresNonRespectes(carte, filtres, remplacer = (v) => v) {
    return (filtres || []).filter(f =>
      f.valeurs.length > 0 && colonnesDe(f).every(c => c in carte) && !ligneRespecte(carte, f, remplacer));
  }

  /** Libellé du séparateur des menus, entre les valeurs de la vue et les autres. */
  const HORS_VUE = 'Hors de la vue';

  /**
   * Range les options d'un menu ([{ valeur, libelle }]) : d'abord celles qui
   * gardent la carte dans la vue, puis un séparateur { separateur: 'Hors de
   * la vue' }, puis les autres. Chaque groupe garde son ordre. Si toutes les
   * options sont du même côté, la liste est rendue telle quelle (sans séparateur).
   * @param {(option) => boolean} dansLaVue
   */
  function rangerSelonVue(options, dansLaVue) {
    const dans = options.filter(o => dansLaVue(o));
    const hors = options.filter(o => !dansLaVue(o));
    if (!dans.length || !hors.length) return options;
    return [...dans, { separateur: HORS_VUE }, ...hors];
  }

  /**
   * Dessine dans `zone` l'avis d'une nouvelle carte (styles : filtres.css) :
   *   - « ℹ️ D'après la vue : Type = Atelier » pour les colonnes préremplies
   *     qui ne figurent pas dans le formulaire (sinon on ne le saurait pas) ;
   *   - « ⚠️ Avec ces valeurs, la carte sera masquée par la vue (EPIC) ».
   * La zone est masquée s'il n'y a rien à dire.
   * @param {{ preremplies?: Array<{libelle, valeur}>, masqueePar?: string[], objet?: string }} avis
   *   objet : nom de ce qu'on crée (« la carte » par défaut, « la ligne » pour la Liste)
   */
  function dessinerAvisVue(zone, { preremplies = [], masqueePar = [], objet = 'la carte' } = {}) {
    zone.replaceChildren();
    zone.classList.add('avis-vue');
    if (preremplies.length) {
      zone.append(el('div', {
        className: 'avis-vue-info',
        textContent: 'ℹ️ D\'après la vue : ' + preremplies.map(p => `${p.libelle} = ${p.valeur}`).join(' · '),
      }));
    }
    if (masqueePar.length) {
      zone.append(el('div', {
        className: 'avis-vue-alerte',
        textContent: `⚠️ Avec ces valeurs, ${objet} sera masquée par la vue (${masqueePar.join(', ')})`,
      }));
    }
    zone.hidden = !preremplies.length && !masqueePar.length;
  }

  /* ── 2 ter. Recherche au-delà de la vue (#350) ─────────────────
     Une vue affiche un ensemble de cartes ; la recherche 🔍, elle, retrouve
     une carte où qu'elle soit. Elle cherche donc dans toutes les cartes, et
     celles que la vue masque sont affichées avec les autres, en pointillés,
     avec la raison. Commun au Kanban, à la Galerie et à la Liste. */

  /**
   * Libellés des colonnes dont les filtres écartent `ligne` (ex. ['EPIC']),
   * ou [] si elle est dans la vue.
   * @param {(colId: string) => string} libelleDe - libellé affiché d'une colonne
   */
  function colonnesQuiMasquent(ligne, filtres, libelleDe, remplacer = (v) => v) {
    const masquent = (filtres || []).filter(f => !ligneRespecte(ligne, f, remplacer));
    // « Chef de projet ou Contributeurs » pour un filtre sur plusieurs colonnes (#281)
    return [...new Set(masquent.map(f => colonnesDe(f).map(libelleDe).join(' ou ')))];
  }

  /**
   * Signale qu'une carte trouvée est hors de la vue : pointillés, et la raison
   * en petit (« Hors de la vue (EPIC) »). Ne fait rien si `raisons` est vide.
   * @param {HTMLElement} [zone] - où écrire la raison (par défaut, en bas de l'élément)
   */
  function marquerHorsVue(element, raisons, zone = element) {
    if (!raisons.length) return;
    element.classList.add('hors-vue');
    zone.append(el('span', { className: 'hors-vue-raison', textContent: `${HORS_VUE} (${raisons.join(', ')})` }));
  }

  /**
   * Écrit dans `zone` le bilan d'une recherche : « 🔍 5 cartes trouvées, dont
   * 3 hors de la vue « Mes tâches » ». Zone masquée sans recherche.
   * @param {{ active: boolean, trouvees: number, hors: number, vue: string, nom?: string }} bilan
   *   nom : ce qu'on cherche, au singulier et au féminin (« carte », « ligne »)
   */
  function dessinerBilanRecherche(zone, { active, trouvees, hors, vue, nom = 'carte' }) {
    zone.hidden = !active;
    let texte = '';
    if (active) {
      const s = trouvees > 1 ? 's' : '';
      texte = trouvees ? `🔍 ${trouvees} ${nom}${s} trouvée${s}` : `🔍 Aucune ${nom} trouvée`;
      if (hors) {
        const combien = hors < trouvees ? `dont ${hors} ` : trouvees > 1 ? 'toutes ' : '';
        texte += `, ${combien}hors de la vue « ${vue} »`;
      }
    }
    // textContent : le nom de la vue est saisi par l'utilisateur
    zone.textContent = texte;
  }

  /* ── 3. Le panneau des filtres (interface) ─────────────────── */

  /** Petit raccourci : crée un élément HTML avec ses propriétés (jamais de innerHTML). */
  function el(balise, proprietes = {}, ...enfants) {
    const e = document.createElement(balise);
    Object.assign(e, proprietes);
    e.append(...enfants);
    return e;
  }

  /**
   * Crée le panneau des filtres dans `zone` : étiquettes des filtres
   * (« EPIC est : A, B ✕ »), bouton « ＋ Filtre », et éditeur d'un filtre
   * (colonne, est / n'est pas, recherche, valeurs à cocher, attributs).
   * Un seul panneau par page (ses éléments portent des identifiants fixes,
   * #filtre-popover…). Styles : filtres.css.
   *
   * @param {object} o
   * @param {HTMLElement} o.zone - où construire le panneau
   * @param {() => Array<{colId, label, type}>} o.colonnes - colonnes filtrables ;
   *   `type` (type Grist) dit quelles colonnes peuvent être réunies par « ou » (#281)
   * @param {() => object[]} o.filtres - liste des filtres du widget (lue à chaque fois)
   * @param {(liste) => void} o.remplacerFiltres - remplace cette liste
   * @param {() => object[]} o.lignes - lignes comptées et lues pour les attributs
   * @param {(colonnes: string[], cochees) => Array<{valeur, nb}>} [o.valeursProposees] - à
   *   fournir pour ajouter des valeurs spéciales (« 👤 Moi ») ; reçoit les
   *   colonnes du filtre (une seule, ou plusieurs réunies par « ou ») ; par
   *   défaut, Filtres.valeursProposees sur o.lignes() et les choix o.choixDe
   * @param {(colId) => string[]|undefined} [o.choixDe] - choix déclarés (ordre, #236)
   * @param {(colonnes: string[]) => string[]|Promise<string[]>} [o.valeursPossibles] -
   *   toutes les valeurs que peuvent prendre les colonnes du filtre (#302),
   *   même si aucune ligne ne les porte : celles qui manquent sont ajoutées
   *   en fin de liste, avec 0, en grisé. Peut être une promesse (lecture de
   *   la table visée par une référence) : la liste se complète à son arrivée.
   *   Par défaut, les choix déclarés (o.choixDe)
   * @param {(colId, texte) => ({fond, texte}|null)} [o.styleChoix] - couleur Grist d'un choix
   * @param {(valeur, detaille) => string} [o.libelleValeur] - texte d'une valeur
   * @param {(valeur) => string} [o.classeValeur] - classe CSS en plus pour une valeur ('moi'…)
   * @param {(colId) => Array<{colId, attribut, type}>} [o.attributsDe] - colonnes rapportées d'une référence
   * @param {object} [o.memoire] - mémoire des attributs (Filtres.memoireAttributs)
   * @param {() => void} [o.surChangement] - les filtres ont changé : redessiner les lignes
   * @param {() => void} [o.surEtiquettes] - les étiquettes viennent d'être redessinées
   */
  function creerPanneau(o) {
    const libelleValeur = o.libelleValeur || ((v) => v === VIDE ? LIBELLE_VIDE : v);
    const classeValeur  = o.classeValeur  || (() => '');
    const choixDe       = o.choixDe       || (() => undefined);
    const styleChoix    = o.styleChoix    || (() => null);
    const attributsDe   = o.attributsDe   || (() => []);
    const surChangement = o.surChangement || (() => {});
    const surEtiquettes = o.surEtiquettes || (() => {});
    // Choix déclarés de toutes les colonnes du filtre, dans l'ordre des colonnes
    const choixDesColonnes = (colonnes) => [...new Set(colonnes.flatMap(c => choixDe(c) || []))];
    const proposer = o.valeursProposees
      || ((colonnes, cochees) => valeursProposees(o.lignes(), colonnes, cochees, [], choixDesColonnes(colonnes)));
    const possiblesDe = o.valeursPossibles || choixDesColonnes;

    let edite = null;   // filtre en cours de modification (null : panneau fermé)
    let ordre = [];     // valeurs du panneau : [{ valeur, nb, morceaux, detail }]
    let calcul = 0;     // numéro du dernier calcul de l'ordre (voir completerOrdre)

    // ── Construction (mêmes identifiants et classes que l'ancien HTML du Kanban)
    const etiquettes = el('div', { id: 'filtres-actifs', className: 'filtres-actifs' });
    const ajouter = el('button', { id: 'filtre-ajouter', className: 'filtre-ajouter', type: 'button', textContent: '＋ Filtre' });
    const colonne = el('select', { id: 'filtre-colonne', className: 'filter-select', title: 'Colonne' });
    // Autres colonnes réunies par « ou » (#281) : « ou [colonne ▾] ✕ », puis « ＋ ou »
    const autres = el('span', { id: 'filtre-autres', className: 'filtre-autres' });
    const ajouterOu = el('button', { id: 'filtre-ajouter-ou', className: 'filtre-lien', type: 'button', textContent: '＋ ou' });
    const ops = el('div', { className: 'filtre-ops' });
    [['est', 'est'], ['nestpas', "n'est pas"]].forEach(([op, texte]) => {
      const b = el('button', { className: 'filtre-op', type: 'button', textContent: texte });
      b.dataset.op = op;
      ops.append(b);
    });
    const recherche = el('input', { id: 'filtre-recherche', className: 'filtre-recherche', type: 'search',
      placeholder: 'Rechercher…', autocomplete: 'off' });
    const tout   = el('button', { id: 'filtre-tout',  className: 'filtre-lien', type: 'button', textContent: 'Tout cocher' });
    const aucun  = el('button', { id: 'filtre-aucun', className: 'filtre-lien', type: 'button', textContent: 'Aucun' });
    const compte = el('span',   { id: 'filtre-compte', className: 'filtre-compte' });
    // « Afficher ▾ » : attributs d'une référence (#223, #226)
    const afficher = el('button', { id: 'filtre-afficher', className: 'filtre-afficher hidden', type: 'button' });
    const valeurs = el('div', { id: 'filtre-valeurs', className: 'filtre-valeurs' });
    const supprimerBouton = el('button', { id: 'filtre-supprimer', className: 'filtre-lien danger', type: 'button',
      textContent: 'Supprimer le filtre' });
    const pop = el('div', { id: 'filtre-popover', className: 'filtre-popover hidden' },
      // Ligne 1 (#226) : colonne(s), opérateur, recherche (qui passe à la ligne si la place manque)
      el('div', { className: 'filtre-entete' }, colonne, autres, ajouterOu, ops, recherche),
      // Ligne 2 (#226) : outils et compteur à gauche, « Afficher » à droite
      el('div', { className: 'filtre-outils' }, tout, aucun, compte, afficher),
      valeurs,
      el('div', { className: 'filtre-pied' }, supprimerBouton));
    o.zone.append(el('div', { className: 'filtres-tete' }, etiquettes, ajouter), pop);

    const libelleColonne = (colId) => (o.colonnes().find(c => c.colId === colId) || {}).label || colId;
    const texteOp = (op) => op === 'est' ? 'est' : "n'est pas";

    /** Colonnes d'un filtre en toutes lettres : « Chef de projet ou Contributeurs » (#281). */
    function libelleColonnes(filtre) {
      return colonnesDe(filtre).map(libelleColonne).join(' ou ');
    }

    /** Résumé d'un filtre : « EPIC est : A, B » (… si aucune valeur cochée). */
    function resume(filtre, vide = '…') {
      const noms = filtre.valeurs.map(v => libelleValeur(v));
      return `${libelleColonnes(filtre)} ${texteOp(filtre.op)} : ${noms.join(', ') || vide}`;
    }

    // ── Attributs (#223, #226)
    const possibles = (colId) => attributsDe(colId).map(c => c.colId);
    const attributsAffiches = (colId) => o.memoire ? o.memoire.affiches(colId, possibles(colId)) : [];

    /** Attributs de chaque valeur du panneau : p.morceaux (affichage), p.detail (recherche, bulle). */
    function calculerDetails() {
      const attributs = attributsAffiches(edite.col)
        .map(a => attributsDe(edite.col).find(c => c.colId === a)).filter(Boolean);
      const parValeur = morceauxParValeur(o.lignes(), edite.col, attributs, styleChoix);
      ordre.forEach(p => {
        p.morceaux = parValeur.get(p.valeur) || [];
        p.detail = texteMorceaux(p.morceaux);
      });
    }

    /** Retient les attributs choisis ; le panneau, s'il montre cette colonne, suit. */
    function definirAttributs(colId, choisis) {
      if (o.memoire) o.memoire.definir(colId, choisis, possibles(colId));
      if (edite && edite.col === colId) { calculerDetails(); remplir(); }
    }

    /** Bouton « Afficher (n) ▾ » : caché sans attribut possible ; (n) = attributs affichés. */
    function majAfficher() {
      const tous = attributsDe(edite.col);
      const choisis = attributsAffiches(edite.col);
      afficher.classList.toggle('hidden', tous.length === 0);
      afficher.classList.toggle('actif', choisis.length > 0);
      afficher.textContent = choisis.length ? `Afficher (${choisis.length}) ▾` : 'Afficher ▾';
      afficher.title = choisis.length
        ? 'Attributs affichés à côté de chaque valeur : '
          + tous.filter(c => choisis.includes(c.colId)).map(c => c.attribut).join(', ')
          + ' (retenu par ce navigateur)'
        : 'Afficher des attributs à côté de chaque valeur (retenu par ce navigateur)';
    }

    // ── Étiquettes

    /** Redessine les étiquettes (« EPIC n'est pas : A, B ✕ ») et l'état de « ＋ Filtre ». */
    function dessinerEtiquettes() {
      etiquettes.replaceChildren();
      o.filtres().forEach(filtre => {
        const chip = el('button', {
          className: 'filtre-chip' + (filtre === edite ? ' actif' : ''),
          type: 'button',
          title: resume(filtre, '—'),
          textContent: resume(filtre),
        });
        chip.addEventListener('click', () => ouvrir(filtre));
        const croix = el('span', { className: 'filtre-chip-x', textContent: '✕', title: 'Retirer ce filtre' });
        croix.addEventListener('click', (e) => { e.stopPropagation(); supprimer(filtre); });
        chip.append(croix);
        etiquettes.append(chip);
      });
      ajouter.disabled = o.colonnes().length === 0;
      ajouter.title = ajouter.disabled ? 'Aucune colonne Choix ou Référence dans la table' : 'Ajouter un filtre';
      surEtiquettes();
    }

    // ── Ouvrir, fermer, ajouter, supprimer

    /** Crée un filtre sur la première colonne pas encore filtrée, puis l'ouvre. */
    function ajouterFiltre() {
      const colonnes = o.colonnes();
      if (colonnes.length === 0) return;
      fermer();
      const dejaFiltrees = o.filtres().flatMap(colonnesDe);
      const c = colonnes.find(c => !dejaFiltrees.includes(c.colId)) || colonnes[0];
      const filtre = { col: c.colId, op: 'est', valeurs: [] };
      o.filtres().push(filtre);
      ouvrir(filtre);
    }

    function supprimer(filtre) {
      if (edite === filtre) fermer();
      o.remplacerFiltres(o.filtres().filter(f => f !== filtre));
      surChangement();
    }

    /** Affiche l'éditeur d'un filtre, sous les étiquettes. */
    function ouvrir(filtre) {
      if (edite && edite !== filtre) fermer();
      edite = filtre;
      colonne.replaceChildren(...o.colonnes().map(c => el('option', { value: c.colId, textContent: c.label })));
      colonne.value = filtre.col;
      recherche.value = '';
      dessinerAutres();
      calculerOrdre();
      remplir();
      pop.classList.remove('hidden');
      recherche.focus();
      dessinerEtiquettes();
    }

    /** Ferme l'éditeur ; un filtre laissé sans valeur cochée est retiré. */
    function fermer() {
      pop.classList.add('hidden');
      if (!edite) return;
      if (window.Fiche) Fiche.fermerMenu();   // la liste « Afficher » (#226), si elle est ouverte
      edite = null;
      o.remplacerFiltres(o.filtres().filter(f => f.valeurs.length > 0));
      dessinerEtiquettes();
    }

    // ── Autres colonnes, réunies par « ou » (#281)

    /** Type Grist d'une colonne filtrable ('' s'il est inconnu). */
    const typeColonne = (colId) => (o.colonnes().find(c => c.colId === colId) || {}).type || '';

    /**
     * Colonnes qui peuvent rejoindre le filtre édité : même nature que sa
     * première colonne (même table visée, ou des choix), pas déjà dans le filtre.
     * `garder` : colonne à garder dans la liste (celle d'une liste déroulante déjà posée).
     */
    function colonnesReunissables(garder) {
      const nature = natureColonne(typeColonne(edite.col));
      const deja = colonnesDe(edite);
      return o.colonnes().filter(c =>
        c.colId === garder || (!deja.includes(c.colId) && natureColonne(c.type) === nature));
    }

    /** Remplace les colonnes « ou » du filtre édité ; une liste vide retire la propriété. */
    function definirAutres(liste) {
      if (liste.length) edite.ou = liste;
      else delete edite.ou;
      dessinerAutres();
      calculerOrdre();
      remplir();
      dessinerEtiquettes();
      surChangement();
    }

    /** (Re)dessine « ou [colonne ▾] ✕ » pour chaque colonne réunie, et l'état de « ＋ ou ». */
    function dessinerAutres() {
      autres.replaceChildren();
      const liste = colonnesDe(edite).slice(1);
      liste.forEach((colId, i) => {
        const choix = el('select', { className: 'filter-select', title: 'Autre colonne lue par ce filtre' });
        choix.append(...colonnesReunissables(colId).map(c => el('option', { value: c.colId, textContent: c.label })));
        choix.value = colId;
        // Changer de colonne garde les valeurs cochées : les deux colonnes visent les mêmes objets
        choix.addEventListener('change', () => definirAutres(liste.map((c, j) => j === i ? choix.value : c)));
        const retirer = el('button', { className: 'filtre-ou-x', type: 'button', textContent: '✕',
          title: 'Ne plus lire cette colonne' });
        retirer.addEventListener('click', () => definirAutres(liste.filter((c, j) => j !== i)));
        autres.append(el('span', { className: 'filtre-ou' }, el('span', { className: 'filtre-ou-mot', textContent: 'ou' }), choix, retirer));
      });
      const possibles = colonnesReunissables();
      ajouterOu.disabled = possibles.length === 0;
      ajouterOu.title = possibles.length
        ? 'Lire aussi une autre colonne : une carte passe si l\'une OU l\'autre porte une valeur cochée'
        : 'Aucune autre colonne de même nature (mêmes objets visés, ou des choix)';
    }

    // ── Valeurs

    /**
     * Fige l'ordre d'affichage des valeurs : les cochées d'abord, puis les
     * autres. Calculé à l'ouverture seulement, pour que la liste ne saute pas
     * sous la souris à chaque case cochée.
     */
    function calculerOrdre() {
      const proposees = proposer(colonnesDe(edite), edite.valeurs);
      ordre = [
        ...proposees.filter(p => edite.valeurs.includes(p.valeur)),
        ...proposees.filter(p => !edite.valeurs.includes(p.valeur)),
      ];
      calculerDetails();
      completerOrdre();
    }

    /**
     * Ajoute en fin de liste les valeurs possibles qu'aucune ligne ne porte
     * (#302). Les valeurs possibles peuvent arriver plus tard (promesse) :
     * on ne les ajoute que si le panneau montre encore le même calcul (même
     * filtre, mêmes colonnes), sinon elles sont simplement oubliées.
     */
    async function completerOrdre() {
      const numero = ++calcul;
      const colonnes = colonnesDe(edite);
      let possibles;
      try {
        possibles = await possiblesDe(colonnes);
      } catch (err) {
        console.warn('Filtres – valeurs possibles illisibles, seules celles des lignes sont proposées :', err);
        return;
      }
      if (numero !== calcul || !edite) return;   // panneau fermé ou recalculé entre-temps
      const absentes = valeursAbsentes(ordre, possibles, choixDesColonnes(colonnes));
      if (!absentes.length) return;
      ordre.push(...absentes);
      calculerDetails();
      remplir();
    }

    /** Valeurs affichées compte tenu de la recherche (qui porte aussi sur les attributs, #223). */
    function visibles() {
      return ordre.filter(p => window.Recherche
        ? Recherche.correspond(recherche.value, Recherche.simplifier(`${libelleValeur(p.valeur, true)} ${p.detail || ''}`))
        : true);
    }

    /** (Re)dessine opérateur, cases à cocher et compteur. */
    function remplir() {
      ops.querySelectorAll('.filtre-op').forEach(b => b.classList.toggle('actif', b.dataset.op === edite.op));
      majAfficher();
      valeurs.replaceChildren();
      const liste = visibles();
      liste.forEach(({ valeur, nb, detail, morceaux }) => {
        const special = classeValeur(valeur);
        const caseACocher = el('input', { type: 'checkbox', checked: edite.valeurs.includes(valeur) });
        caseACocher.addEventListener('change', () => basculer(valeur, caseACocher.checked));
        const texte = libelleValeur(valeur, true);
        const nom = el('span', { className: 'filtre-valeur-nom', title: texte });
        // Choix coloré dans Grist (#236) : en pastille, comme dans Grist ;
        // filtre sur plusieurs colonnes (#281) : couleur de la première qui en a une
        const style = valeur === VIDE || special ? null
          : colonnesDe(edite).map(c => styleChoix(c, valeur)).find(Boolean) || null;
        if (style) {
          const pastille = el('span', { className: 'filtre-valeur-pastille', textContent: texte });
          pastille.style.background = style.fond || '';
          pastille.style.color = style.texte || '';
          nom.append(pastille);
        } else {
          nom.textContent = texte;
        }
        // Attributs affichés (#223), en gris ou aux couleurs de Grist ; le texte entier au survol
        const attributs = el('span', { className: 'filtre-valeur-detail', title: detail || '' });
        if (window.Fiche) Fiche.dessinerAttributs(attributs, morceaux || []);
        const nombre = el('span', { className: 'filtre-valeur-nb', textContent: nb });
        // Valeur qu'aucune ligne ne porte (0) : grisée (#302)
        const classe = valeur === VIDE ? ' vide' : special ? ' ' + special : nb === 0 ? ' absente' : '';
        valeurs.append(el('label', {
          className: 'filtre-valeur' + classe,
          title: classe === ' absente' ? 'Aucune ligne ne porte cette valeur pour l\'instant' : '',
        }, caseACocher, nom, attributs, nombre));
      });
      if (liste.length === 0) {
        valeurs.append(el('div', { className: 'filtre-aucune', textContent: 'Aucune valeur ne correspond.' }));
      }
      majCompte();
    }

    /** Compteur « n cochées sur m ». */
    function majCompte() {
      const n = edite.valeurs.length;
      compte.textContent = `${n} cochée${n > 1 ? 's' : ''} sur ${ordre.length}`;
    }

    function basculer(valeur, cochee) {
      edite.valeurs = edite.valeurs.filter(v => v !== valeur);
      if (cochee) edite.valeurs.push(valeur);
      majCompte();
      surChangement();
    }

    /** « Tout cocher » / « Aucun » : n'agit que sur les valeurs visibles (après recherche). */
    function cocherVisibles(cochee) {
      const vues = visibles().map(p => p.valeur);
      edite.valeurs = edite.valeurs.filter(v => !vues.includes(v));
      if (cochee) edite.valeurs.push(...vues);
      remplir();
      surChangement();
    }

    // ── Événements
    ajouter.addEventListener('click', ajouterFiltre);
    colonne.addEventListener('change', () => {
      // Nouvelle colonne : les valeurs cochées n'ont plus de sens, on repart de
      // zéro ; les colonnes « ou » aussi, qui ne sont peut-être plus de même nature
      edite.col = colonne.value;
      edite.valeurs = [];
      delete edite.ou;
      recherche.value = '';
      dessinerAutres();
      calculerOrdre();
      remplir();
      surChangement();
    });
    ops.querySelectorAll('.filtre-op').forEach(b => b.addEventListener('click', () => {
      edite.op = b.dataset.op;
      remplir();
      surChangement();
    }));
    // « ＋ ou » : ajoute la première colonne de même nature pas encore lue (#281)
    ajouterOu.addEventListener('click', () => {
      const premiere = colonnesReunissables()[0];
      if (premiere) definirAutres([...colonnesDe(edite).slice(1), premiere.colId]);
    });
    recherche.addEventListener('input', remplir);
    tout.addEventListener('click', () => cocherVisibles(true));
    aucun.addEventListener('click', () => cocherVisibles(false));
    supprimerBouton.addEventListener('click', () => supprimer(edite));
    // Liste à cocher des attributs, sous « Afficher » : reste ouverte tant
    // qu'on coche (menu « multiple » de fiche.js), se ferme par un clic ailleurs ou Échap
    afficher.addEventListener('click', () => {
      if (!edite || !window.Fiche) return;
      const col = edite.col;
      Fiche.menuChoix(afficher, {
        options: attributsDe(col).map(c => ({ valeur: c.colId, libelle: c.attribut })),
        selection: attributsAffiches(col),
        multiple: true,
        surChoix: (choisis) => definirAttributs(col, choisis),
      });
    });

    return {
      ouvrir, fermer, supprimer, resume, libelleColonnes, dessinerEtiquettes, definirAttributs, attributsAffiches,
      ajouter: ajouterFiltre,
      /** Filtre en cours de modification, ou null. */
      edite: () => edite,
    };
  }

  // Seul objet rendu visible au reste de la page.
  window.Filtres = {
    VIDE, LIBELLE_VIDE, INVALIDE,
    valeursCellule, colonnesDe, natureColonne, ligneRespecte, valeursProposees, valeursAbsentes, copier, signature,
    texteAttribut, morceauxParValeur, texteMorceaux, memoireAttributs,
    valeursAPreremplir, valeurDansLaVue, filtresNonRespectes, rangerSelonVue, dessinerAvisVue, HORS_VUE,
    colonnesQuiMasquent, marquerHorsVue, dessinerBilanRecherche,
    creerPanneau,
  };
})();
