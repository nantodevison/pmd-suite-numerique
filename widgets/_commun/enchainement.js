/* ══════════════════════════════════════════════════════════════
   ENCHAÎNEMENT — schéma fléché des cartes liées (#311)
   ══════════════════════════════════════════════════════════════

   Dessine un cadre (par exemple un EPIC) :
     - en haut, les cartes sans lien, en grille ;
     - dessous, les chaînes, de gauche à droite : une carte est toujours
       à droite de toutes celles qui la bloquent.

   Ce module ne lit rien dans Grist et ne connaît aucun nom de colonne : il
   reçoit des cartes et leurs liens « bloque ». Deux fonctions :

   1. calculer(cartes) : le PLAN, sans aucun dessin. Chaque carte liée
      reçoit un rang (sa colonne) et une ligne.
   2. dessiner({ titre, cartes, surOuvrir }) : le cadre, prêt à insérer.

   Une carte :
     { id, titre, bloque: [numéros],     obligatoires
       statut, couleur,                  texte du statut, couleur du bord gauche
       terminee: true,                   grisée
       hors: 'EPIC « … »' }              en pointillés, avec cette précision

   VOCABULAIRE
     rang     colonne du schéma (0 : rien ne bloque la carte) ;
     passage  case laissée libre pour une flèche qui saute un rang : la flèche
              passe par cette case, donc jamais sur une carte ;
     couloir  espace entre deux rangs, où les flèches changent de ligne ;
     voie     trait vertical dans un couloir.

   DÉPENDANCE : la feuille de style ../_commun/enchainement.css. La taille des
   cartes est fixée ici (LARGEUR, HAUTEUR) : rien n'est mesuré à l'écran.
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // Tailles en pixels
  const LARGEUR = 190, HAUTEUR = 62;   // une carte
  const ECART_LIGNES = 18;             // entre deux lignes
  const HAUTEUR_PASSAGE = 10;          // ligne où ne passent que des flèches
  const COULOIR_MIN = 60;              // largeur minimale d'un couloir
  const BORD_COULOIR = 24;             // entre une carte et la première voie
  const ECART_VOIES = 12;              // entre deux voies
  const MARGE = 24;                    // autour d'une chaîne
  const RAYON = 8;                     // arrondi des angles
  const ECART_BOUCLES = 12;            // entre deux flèches de boucle

  /* ── 1. Le plan ────────────────────────────────────────────── */

  /**
   * Renvoie { isolees: [numéros], chaines: [chaîne] }. Une chaîne :
   *   cases   : [{ cle, id, rang, ligne }], id null pour un passage ;
   *   liens   : [{ de, vers, etapes: [clés des cases traversées] }] ;
   *   boucles : [{ de, vers }], liens qui reviennent en arrière.
   * L'ordre des cartes reçues est gardé autant que possible.
   */
  function calculer(cartes) {
    const ids = [...new Set(cartes.map(c => c.id))];
    const connus = new Set(ids);
    // Liens entre cartes présentes, sans doublon
    const suivantes = new Map(ids.map(id => [id, []]));
    cartes.forEach(c => (c.bloque || []).forEach(vers => {
      const liste = suivantes.get(c.id);
      if (connus.has(vers) && !liste.includes(vers)) liste.push(vers);
    }));

    const groupes = grouper(ids, suivantes);
    return {
      isolees: groupes.filter(g => g.length === 1 && !suivantes.get(g[0]).length).map(g => g[0]),
      chaines: groupes.filter(g => g.length > 1 || suivantes.get(g[0]).length)
        .map(g => planifier(g, suivantes)),
    };
  }

  /** Groupes de cartes reliées entre elles, dans l'ordre reçu. */
  function grouper(ids, suivantes) {
    const voisines = new Map(ids.map(id => [id, []]));
    ids.forEach(de => suivantes.get(de).forEach(vers => {
      voisines.get(de).push(vers);
      voisines.get(vers).push(de);
    }));
    const vues = new Set();
    const groupes = [];
    ids.forEach(depart => {
      if (vues.has(depart)) return;
      vues.add(depart);
      const groupe = new Set([depart]);
      // Un Set parcouru par for…of visite aussi les éléments ajoutés en route
      for (const id of groupe) voisines.get(id).forEach(v => { vues.add(v); groupe.add(v); });
      groupes.push(ids.filter(id => groupe.has(id)));
    });
    return groupes;
  }

  function planifier(ids, suivantes) {
    const boucles = trouverBoucles(ids, suivantes);
    const liens = [];
    ids.forEach(de => suivantes.get(de).forEach(vers => {
      if (!boucles.some(b => b.de === de && b.vers === vers)) liens.push({ de, vers });
    }));
    const rangs = calculerRangs(ids, liens);

    // Cases des cartes, puis passages des flèches qui sautent un rang
    const colonnes = [];
    const poser = (cle, id, rang) => {
      const c = { cle, id, rang, ligne: 0 };
      (colonnes[rang] = colonnes[rang] || []).push(c);
      return c;
    };
    ids.forEach(id => poser('c' + id, id, rangs.get(id)));
    const segments = [];   // d'une case à une case du rang suivant
    liens.forEach(lien => {
      lien.etapes = ['c' + lien.de];
      for (let r = rangs.get(lien.de) + 1; r < rangs.get(lien.vers); r++) {
        lien.etapes.push(poser(`p${lien.de}-${lien.vers}-${r}`, null, r).cle);
      }
      lien.etapes.push('c' + lien.vers);
      for (let i = 1; i < lien.etapes.length; i++) segments.push([lien.etapes[i - 1], lien.etapes[i]]);
    });

    const ordre = ordonner(colonnes, segments);
    placerLignes(ordre, segments);
    return { cases: ordre.flat(), liens, boucles };
  }

  /**
   * Liens à écarter pour qu'il n'y ait plus de boucle : ceux qui reviennent
   * sur une carte du chemin en cours. On part d'abord des cartes que rien ne
   * bloque, pour que la flèche rouge soit bien celle du retour.
   */
  function trouverBoucles(ids, suivantes) {
    const bloquees = new Set(ids.flatMap(id => suivantes.get(id)));
    const etat = new Map();   // 1 : sur le chemin en cours ; 2 : terminée
    const boucles = [];
    function visiter(id) {
      etat.set(id, 1);
      suivantes.get(id).forEach(vers => {
        if (etat.get(vers) === 1) boucles.push({ de: id, vers });
        else if (!etat.has(vers)) visiter(vers);
      });
      etat.set(id, 2);
    }
    [...ids.filter(id => !bloquees.has(id)), ...ids].forEach(id => { if (!etat.has(id)) visiter(id); });
    return boucles;
  }

  /** Rang d'une carte : un de plus que la plus à droite de celles qui la bloquent. */
  function calculerRangs(ids, liens) {
    const rangs = new Map();
    const rang = (id) => {
      if (!rangs.has(id)) {
        rangs.set(id, Math.max(-1, ...liens.filter(l => l.vers === id).map(l => rang(l.de))) + 1);
      }
      return rangs.get(id);
    };
    ids.forEach(rang);
    return rangs;
  }

  /**
   * Ordre de haut en bas dans chaque rang, pour croiser le moins de flèches
   * possible : chaque case se rapproche de la moyenne de ses voisines, en
   * balayant vers la droite puis vers la gauche ; on garde le meilleur essai.
   */
  function ordonner(colonnes, segments) {
    let essai = colonnes;
    let meilleur = colonnes;
    let croisements = compterCroisements(colonnes, segments);
    for (let tour = 0; tour < 8 && croisements > 0; tour++) {
      const versDroite = tour % 2 === 0;
      const place = new Map();
      const noter = (col) => col.forEach((c, i) => place.set(c.cle, i));
      essai = essai.map(col => [...col]);
      essai.forEach(noter);
      (versDroite ? essai : [...essai].reverse()).forEach(col => {
        const moyenne = new Map(col.map((c, i) => {
          const voisines = segments.filter(s => s[versDroite ? 1 : 0] === c.cle)
            .map(s => place.get(s[versDroite ? 0 : 1]));
          return [c.cle, voisines.length ? voisines.reduce((a, b) => a + b, 0) / voisines.length : i];
        }));
        col.sort((a, b) => moyenne.get(a.cle) - moyenne.get(b.cle));
        noter(col);
      });
      const n = compterCroisements(essai, segments);
      if (n < croisements) { croisements = n; meilleur = essai; }
    }
    return meilleur;
  }

  function compterCroisements(colonnes, segments) {
    const place = new Map();
    colonnes.forEach((col, r) => col.forEach((c, i) => place.set(c.cle, { r, i })));
    const s = segments.map(([de, vers]) => ({ r: place.get(de).r, a: place.get(de).i, b: place.get(vers).i }));
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      for (let j = i + 1; j < s.length; j++) {
        if (s[i].r === s[j].r && (s[i].a - s[j].a) * (s[i].b - s[j].b) < 0) n++;
      }
    }
    return n;
  }

  /** Une case se met sur la ligne la plus haute de celles qui la précèdent, si elle est libre. */
  function placerLignes(colonnes, segments) {
    const lignes = new Map();
    colonnes.forEach(col => {
      let libre = 0;
      col.forEach(c => {
        const avant = segments.filter(s => s[1] === c.cle).map(s => lignes.get(s[0]));
        c.ligne = Math.max(libre, avant.length ? Math.min(...avant) : 0);
        libre = c.ligne + 1;
        lignes.set(c.cle, c.ligne);
      });
    });
  }

  /* ── 2. Le tracé des flèches ───────────────────────────────── */

  /**
   * Voies d'un couloir. Les flèches qui arrivent sur une même carte partagent
   * leur voie, comme celles qui partent d'une même carte : elles fusionnent.
   * Deux voies sans rapport restent séparées, et rangées de façon qu'aucun
   * trait ne se confonde avec un autre (on lirait un lien qui n'existe pas).
   *   segments : [{ de, vers }] (cases)
   * Renvoie { nombre, voieDe(segment) } ; voie null : pas de rangement
   * possible, la flèche sera une courbe directe.
   */
  function rangerVoies(segments) {
    const arrivees = (cle) => segments.filter(s => s.vers.cle === cle).length;
    const nom = (s) => arrivees(s.vers.cle) > 1 ? 'v' + s.vers.cle : 'd' + s.de.cle;
    const obliques = segments.filter(s => s.de.ligne !== s.vers.ligne);
    const aPlacer = [...new Set(obliques.map(nom))];
    // Sur une même ligne, la voie qui part de la carte de gauche doit être
    // avant celle qui arrive sur la carte de droite.
    const avant = new Map(aPlacer.map(v => [v, new Set()]));
    obliques.forEach(part => obliques.forEach(arrive => {
      if (part.de.ligne === arrive.vers.ligne && nom(part) !== nom(arrive)) avant.get(nom(arrive)).add(nom(part));
    }));
    const places = new Map();
    let nombre = 0;
    while (aPlacer.length) {
      const enAttente = (v) => aPlacer.filter(x => avant.get(v).has(x)).length;
      let choix = aPlacer.find(v => enAttente(v) === 0);
      if (choix) places.set(choix, nombre++);
      else {
        // Deux flèches qui s'échangent leurs lignes : aucune ne peut passer avant l'autre
        choix = aPlacer.reduce((a, b) => enAttente(b) < enAttente(a) ? b : a);
        places.set(choix, null);
      }
      aPlacer.splice(aPlacer.indexOf(choix), 1);
    }
    return { nombre, voieDe: (s) => places.get(nom(s)) };
  }

  /** Positions en pixels d'une chaîne, et tracé de ses flèches. */
  function tracer(chaine) {
    const parCle = new Map(chaine.cases.map(c => [c.cle, c]));
    const nbRangs = Math.max(...chaine.cases.map(c => c.rang)) + 1;
    const nbLignes = Math.max(...chaine.cases.map(c => c.ligne)) + 1;

    // Lignes : moins hautes quand il n'y passe que des flèches
    const milieu = [];
    let y = MARGE;
    for (let l = 0; l < nbLignes; l++) {
      const h = chaine.cases.some(c => c.ligne === l && c.id !== null) ? HAUTEUR : HAUTEUR_PASSAGE;
      milieu[l] = y + h / 2;
      y += h + ECART_LIGNES;
    }
    const bas = y - ECART_LIGNES;

    // Rangs et couloirs : un couloir s'élargit avec le nombre de ses voies
    const segments = chaine.liens.flatMap(l => l.etapes.slice(1)
      .map((cle, i) => ({ de: parCle.get(l.etapes[i]), vers: parCle.get(cle) })));
    const gauche = [MARGE];
    const couloirs = [];
    for (let r = 0; r < nbRangs - 1; r++) {
      const voies = rangerVoies(segments.filter(s => s.de.rang === r));
      const etalement = Math.max(0, voies.nombre - 1) * ECART_VOIES;
      const largeur = Math.max(COULOIR_MIN, 2 * BORD_COULOIR + etalement);
      const debut = gauche[r] + LARGEUR;
      couloirs[r] = {
        fin: debut + largeur,
        x: (s) => {
          const voie = voies.voieDe(s);
          return voie == null ? null : debut + (largeur - etalement) / 2 + voie * ECART_VOIES;
        },
      };
      gauche[r + 1] = debut + largeur;
    }

    const droite = (id) => gauche[parCle.get('c' + id).rang] + LARGEUR;
    const centre = (id) => milieu[parCle.get('c' + id).ligne];

    const fleches = chaine.liens.map(l => {
      let d = `M${droite(l.de)} ${centre(l.de)}`;
      for (let i = 1; i < l.etapes.length; i++) {
        const s = { de: parCle.get(l.etapes[i - 1]), vers: parCle.get(l.etapes[i]) };
        const y1 = milieu[s.de.ligne], y2 = milieu[s.vers.ligne];
        const couloir = couloirs[s.de.rang];
        if (y1 !== y2) {
          const x = couloir.x(s);
          if (x === null) {
            const x1 = gauche[s.de.rang] + LARGEUR, m = (x1 + couloir.fin) / 2;
            d += ` H${x1} C${m} ${y1} ${m} ${y2} ${couloir.fin} ${y2}`;
          } else d += virage(x, y1, y2, 1);
        }
        d += ` H${couloir.fin}`;
      }
      return { de: l.de, vers: l.vers, d, pointe: pointe(gauche[parCle.get('c' + l.vers).rang], centre(l.vers)) };
    });

    // Boucles : la flèche repart en arrière, sous la chaîne
    const boucles = chaine.boucles.map((b, i) => {
      const decalage = 10 + (i % 4) * 3;
      const fond = bas + ECART_BOUCLES * (i + 1);
      const xCible = droite(b.vers) - LARGEUR;
      return {
        de: b.de, vers: b.vers, boucle: true,
        d: `M${droite(b.de)} ${centre(b.de)}`
          + virage(droite(b.de) + decalage, centre(b.de), fond, 1, -1)
          + virage(xCible - decalage, fond, centre(b.vers), -1, 1) + ` H${xCible}`,
        pointe: pointe(xCible, centre(b.vers)),
      };
    });

    return {
      largeur: gauche[nbRangs - 1] + LARGEUR + MARGE,
      hauteur: bas + MARGE + ECART_BOUCLES * boucles.length,
      cartes: chaine.cases.filter(c => c.id !== null)
        .map(c => ({ id: c.id, x: gauche[c.rang], y: milieu[c.ligne] - HAUTEUR / 2 })),
      fleches: [...fleches, ...boucles],
    };
  }

  /**
   * Passage de la ligne y1 à la ligne y2 par la verticale x, angles arrondis.
   * entree / sortie : sens horizontal avant et après (1 : vers la droite).
   */
  function virage(x, y1, y2, entree, sortie = entree) {
    const r = Math.min(RAYON, Math.abs(y2 - y1) / 2);
    const v = Math.sign(y2 - y1);
    return ` H${x - entree * r} Q${x} ${y1} ${x} ${y1 + v * r} V${y2 - v * r} Q${x} ${y2} ${x + sortie * r} ${y2}`;
  }

  /** Pointe de flèche qui touche le bord gauche d'une carte. */
  function pointe(x, y) { return `M${x - 7} ${y - 5} L${x - 1} ${y} L${x - 7} ${y + 5}`; }

  /* ── 3. Le dessin ──────────────────────────────────────────── */

  function element(balise, classe, texte) {
    const e = document.createElement(balise);
    e.className = classe;
    if (texte !== undefined) e.textContent = texte;   // textContent : jamais de HTML venu de Grist
    return e;
  }

  function dessinerCarte(carte, surOuvrir) {
    const b = element('button', 'ench-carte');
    b.type = 'button';
    b.dataset.id = carte.id;
    b.classList.toggle('ench-terminee', Boolean(carte.terminee));
    b.classList.toggle('ench-hors', Boolean(carte.hors));
    b.style.width = LARGEUR + 'px';
    b.style.height = HAUTEUR + 'px';
    if (carte.couleur) b.style.borderLeftColor = carte.couleur;
    b.title = [`#${carte.id} ${carte.titre}`, carte.statut, carte.hors].filter(Boolean).join('\n');
    b.append(element('span', 'ench-titre', carte.titre || '(sans titre)'),
      element('span', 'ench-pied', [`#${carte.id}`, carte.hors || carte.statut].filter(Boolean).join(' · ')));
    b.addEventListener('click', () => { if (surOuvrir) surOuvrir(carte.id); });
    return b;
  }

  function dessinerFleches(trace) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ench-fleches');
    svg.setAttribute('width', trace.largeur);
    svg.setAttribute('height', trace.hauteur);
    svg.setAttribute('aria-hidden', 'true');
    trace.fleches.forEach(f => [['ench-trait', f.d], ['ench-pointe', f.pointe]].forEach(([classe, d]) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', classe + (f.boucle ? ' ench-boucle' : ''));
      p.setAttribute('d', d);
      p.dataset.de = f.de;
      p.dataset.vers = f.vers;
      svg.appendChild(p);
    }));
    return svg;
  }

  /** Cadre complet (voir en tête de fichier). surOuvrir(id) : clic sur une carte. */
  function dessiner({ titre, cartes, surOuvrir }) {
    const parId = new Map(cartes.map(c => [c.id, c]));
    const plan = calculer(cartes);
    const cadre = element('section', 'ench-cadre');
    if (titre) cadre.appendChild(element('h3', 'ench-entete', titre));

    if (plan.isolees.length) {
      const grille = element('div', 'ench-isolees');
      plan.isolees.forEach(id => grille.appendChild(dessinerCarte(parId.get(id), surOuvrir)));
      cadre.appendChild(grille);
    }
    plan.chaines.forEach(chaine => {
      if (chaine.boucles.length) {
        // La couleur rouge ne suffit pas : on nomme aussi les liens en cause
        cadre.appendChild(element('p', 'ench-avis', '⚠️ Boucle : '
          + chaine.boucles.map(b => `#${b.de} bloque #${b.vers}`).join(', ')
          + ', qui passe pourtant avant. Un de ces liens est sans doute à retirer.'));
      }
      const trace = tracer(chaine);
      const defile = element('div', 'ench-defile');
      const zone = element('div', 'ench-chaine');
      zone.style.width = trace.largeur + 'px';
      zone.style.height = trace.hauteur + 'px';
      zone.appendChild(dessinerFleches(trace));
      // Dans l'ordre de lecture : c'est aussi celui de la touche Tab
      trace.cartes.sort((a, b) => a.x - b.x || a.y - b.y).forEach(({ id, x, y }) => {
        const c = dessinerCarte(parId.get(id), surOuvrir);
        c.style.left = x + 'px';
        c.style.top = y + 'px';
        zone.appendChild(c);
      });
      defile.appendChild(zone);
      cadre.appendChild(defile);
    });
    return cadre;
  }

  window.Enchainement = { calculer, dessiner };
})();
