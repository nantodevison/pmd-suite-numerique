/* ══════════════════════════════════════════════════════════════
   FICHE — briques communes aux widgets (Kanban, Galerie…)
   ══════════════════════════════════════════════════════════════

   La « fiche » est le panneau qui affiche et modifie une carte. Ce module
   ne connaît AUCUN nom de table ni de colonne : chaque widget construit le
   contenu de sa fiche, et s'appuie ici sur trois briques :

   1. Deux dispositions pour un même panneau, au choix de l'utilisateur :
        « côté »   : panneau étroit à droite (le tableau reste visible) ;
        « centre » : grande fenêtre au milieu, plus lisible.
      Le dernier choix est mémorisé dans le navigateur (chaque personne
      garde le sien).

   2. Le Markdown : rendu mis en forme (titres, listes, gras, liens…) et
      champ de saisie qui bascule entre « Aperçu » et « Modifier ».

   3. La version « texte brut » d'un Markdown, pour les aperçus courts
      (sur une carte, on ne veut voir ni « ** » ni « # »).

   4. La conversion des textes écrits avec l'ancien widget « Notepad » de
      Grist (format JSON {"ops": […]}) en Markdown. Elle s'applique d'office
      à l'affichage ; un widget peut aussi s'en servir pour réécrire les
      cellules une fois pour toutes (voir la Galerie).

   5. Un petit menu (choix simple ou multiple, date, ou recherche dans une
      liste) qui s'ouvre au clic sur une pastille de la fiche, pour en
      changer la valeur.

   6. Un champ de titre qui passe à la ligne au lieu de couper le texte.

   DÉPENDANCES (à charger AVANT ce fichier, depuis cdnjs) :
     - marked     : transforme le Markdown en HTML ;
     - DOMPurify  : nettoie ce HTML. Indispensable : le widget a l'accès
                    complet au document, et une description contenant du
                    HTML malveillant pourrait sinon exécuter du code. Seules
                    les balises du Markdown sont gardées (voir section 2).
   Et, chargés avant lui : la feuille de style ../_commun/fiche.css, et
   ../_commun/recherche.js (règle de recherche du menuRecherche).

   UTILISATION (exemple)
     Fiche.installer(panneau, { actions, fermer, surBascule });
     Fiche.ouvrir(panneau);  …  Fiche.fermer(panneau);
     corps.appendChild(Fiche.champMarkdown(texte, v => noterModif(v)));
     carte.textContent = Fiche.markdownVersTexte(texte);
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const CLE_DISPOSITION = 'fiche-disposition';   // clé du choix mémorisé
  const DISPOSITIONS = ['cote', 'centre'];

  // Un seul « voile » (fond assombri derrière la fiche centrée) par page.
  let voile = null;

  /* ── 1. Format Notepad → Markdown ──────────────────────────── */

  /*
   * Le widget Notepad enregistre un texte sous la forme
   *   {"ops":[{"insert":"Titre"},{"insert":"\n","attributes":{"header":2}}, …]}
   * Chaque « insert » est un morceau de texte ; ses « attributes » disent
   * comment l'écrire (gras, lien…). La mise en forme d'une LIGNE (titre,
   * liste, citation) est portée par le « \n » qui termine cette ligne.
   */

  /** Renvoie les opérations Notepad d'un texte, ou null s'il n'en est pas un. */
  function operationsNotepad(texte) {
    if (typeof texte !== 'string' || !texte.trimStart().startsWith('{"ops"')) return null;
    try {
      const objet = JSON.parse(texte);
      return Array.isArray(objet.ops) ? objet.ops : null;
    } catch (_) { return null; }
  }

  function estNotepad(texte) { return operationsNotepad(texte) !== null; }

  // Écrit un morceau de texte en Markdown selon ses attributs. Les espaces
  // de début et de fin restent hors des « ** » : « ** gras** » ne serait
  // pas compris comme du gras.
  function morceauMarkdown(texte, attr) {
    if (!texte) return '';
    if (attr.code) return '`' + texte + '`';
    const [, avant, coeur, apres] = /^(\s*)([\s\S]*?)(\s*)$/.exec(texte);
    if (!coeur) return texte;
    // \ * et ` ont un sens en Markdown : on les protège dans le texte simple.
    let md = coeur.replace(/([\\*`])/g, '\\$1');
    if (attr.bold)   md = `**${md}**`;
    if (attr.italic) md = `*${md}*`;
    if (attr.strike) md = `~~${md}~~`;
    if (attr.underline) md = `<u>${md}</u>`;   // seule balise HTML admise (#278)
    if (attr.link)   md = `[${md}](${attr.link})`;
    // Couleurs, surlignage : pas d'équivalent Markdown, le texte reste.
    return avant + md + apres;
  }

  // Nature d'une ligne : sert à savoir où laisser une ligne vide, sans
  // laquelle un paragraphe placé après une liste serait avalé par la liste.
  function natureLigne(attr) {
    if (attr.header) return 'titre';
    if (attr.list) return 'liste';
    if (attr.blockquote) return 'citation';
    if (attr['code-block']) return 'code';
    return 'texte';
  }

  function prefixeLigne(attr) {
    if (attr.header) return '#'.repeat(Math.min(attr.header, 6)) + ' ';
    if (attr.blockquote) return '> ';
    if (attr.list) {
      const retrait = '    '.repeat(attr.indent || 0);   // listes imbriquées
      const puce = { ordered: '1. ', checked: '- [x] ', unchecked: '- [ ] ' }[attr.list] || '- ';
      return retrait + puce;
    }
    return '';
  }

  /** Texte Notepad → Markdown ; un texte qui n'est pas du Notepad est rendu tel quel. */
  function notepadVersMarkdown(texte) {
    const ops = operationsNotepad(texte);
    if (!ops) return texte;

    // 1. Découpage en lignes. Les morceaux d'une ligne sont gardés bruts
    //    jusqu'à son « \n » : c'est lui qui dit si c'est une ligne de code
    //    (écrite telle quelle) ou de texte (mise en forme Markdown).
    const lignes = [];
    let morceaux = [];   // [{ texte, attr }] de la ligne en cours
    const finirLigne = (attrLigne) => {
      const md = attrLigne['code-block']
        ? morceaux.map(m => m.texte).join('')
        : morceaux.map(m => m.image ? `![](${m.image})` : morceauMarkdown(m.texte, m.attr)).join('');
      lignes.push({ md, attr: attrLigne });
      morceaux = [];
    };
    ops.forEach(op => {
      const attr = op.attributes || {};
      if (typeof op.insert !== 'string') {
        // Objet inséré : seule l'image a un équivalent Markdown.
        if (op.insert && op.insert.image) morceaux.push({ image: op.insert.image });
        return;
      }
      op.insert.split('\n').forEach((texte, i) => {
        if (i > 0) finirLigne(attr);
        if (texte) morceaux.push({ texte, attr });
      });
    });
    if (morceaux.length) finirLigne({});

    // 2. Assemblage, avec une ligne vide quand la nature change
    const sortie = [];
    let precedente = null;
    lignes.forEach(({ md, attr }) => {
      const nature = natureLigne(attr);
      if (precedente === 'code' && nature !== 'code') sortie.push('```');
      if (precedente !== null && nature !== precedente && sortie[sortie.length - 1] !== '') sortie.push('');
      if (nature === 'code' && precedente !== 'code') sortie.push('```');
      sortie.push(nature === 'code' ? md : prefixeLigne(attr) + md);
      precedente = nature;
    });
    if (precedente === 'code') sortie.push('```');
    return sortie.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ── 2. Markdown ───────────────────────────────────────────── */

  /*
   * Nettoyage du HTML par liste blanche : on ne garde que ce que le Markdown
   * produit. DOMPurify retire déjà tout code (<script>, onerror=…), mais
   * laisserait passer des formulaires, des boutons ou des styles : de quoi
   * dessiner, dans une description, une fausse page de connexion. Le texte
   * des balises retirées est conservé.
   */
  const BALISES_MARKDOWN = ['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'strong', 'em', 'del',
    'u',   // souligné, écrit <u>…</u> (#278)
    'code', 'pre', 'blockquote', 'ul', 'ol', 'li', 'a', 'img',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'input'];   // uniquement les cases à cocher des listes « - [ ] » (voir plus bas)
  const ATTRIBUTS_MARKDOWN = ['href', 'title', 'src', 'alt', 'align', 'start',
    'type', 'checked', 'disabled'];

  // Images acceptées : celles que publie la synchronisation Docs → Grist (dépôt
  // du projet) et celles embarquées dans le texte. Une image venue d'ailleurs
  // permettrait à son site de savoir qui ouvre la fiche, et quand.
  const IMAGES_AUTORISEES = [
    'https://raw.githubusercontent.com/nantodevison/pmd-suite-numerique/',
    'data:image/',
  ];

  // Appelé par DOMPurify sur chaque élément, une fois ses attributs nettoyés.
  // Le nettoyage a lieu dans un document « inerte » : l'image refusée n'est
  // jamais téléchargée.
  DOMPurify.addHook('afterSanitizeAttributes', function (noeud) {
    if (noeud.nodeName === 'IMG') {
      const src = noeud.getAttribute('src') || '';
      if (src.startsWith('data:image/')) {
        // Image embarquée dans le texte (collée, #312) : mise en page à part
        noeud.setAttribute('class', 'md-image');
      } else if (!IMAGES_AUTORISEES.some(debut => src.startsWith(debut))) {
        const alt = noeud.getAttribute('alt');
        noeud.replaceWith(noeud.ownerDocument.createTextNode(
          '🖼 [image externe masquée' + (alt ? ' : ' + alt : '') + ']'));
      }
    } else if (noeud.nodeName === 'INPUT') {
      // Une case à cocher reste un simple affichage ; tout autre champ est retiré.
      if (noeud.getAttribute('type') === 'checkbox') noeud.setAttribute('disabled', '');
      else noeud.remove();
    }
  });

  /** Markdown → HTML nettoyé, prêt à être inséré avec innerHTML. */
  function markdownVersHtml(texte) {
    if (!texte) return '';
    // Un ancien texte Notepad est d'abord converti en Markdown.
    texte = notepadVersMarkdown(String(texte));
    // breaks : un simple retour à la ligne est conservé, comme dans Grist.
    const html = marked.parse(texte, { breaks: true, gfm: true });
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: BALISES_MARKDOWN,
      ALLOWED_ATTR: ATTRIBUTS_MARKDOWN,
    });
  }

  /*
   * Cases à cocher cliquables (#208). Le rendu ne dit pas de quelle ligne du
   * texte vient une case : on les relie par leur rang. La 3e case affichée
   * est la 3e ligne « - [ ] » du texte, en ignorant les blocs de code (un
   * « - [ ] » cité dans un exemple de code n'est pas une case).
   * Motif d'une ligne-case : « - [ ] », « * [x] », « 1. [ ] »…, éventuellement
   * dans une citation (« > - [ ] ») ; le crochet est suivi d'une espace.
   */
  const MOTIF_CASE = /^((?:\s*>)*\s*(?:[-*+]|\d+[.)])\s+)\[[ xX]\](?=\s)/;

  /**
   * Coche ou décoche la case de rang « rang » (à partir de 0) d'un texte Markdown.
   *   total  : nombre de cases affichées dans le rendu
   *   cochee : nouvel état de la case
   * Renvoie le nouveau texte, ou null si le texte ne compte pas exactement
   * « total » cases : rendu et texte ne concordent pas (Markdown inhabituel),
   * et l'on préfère ne rien toucher plutôt que cocher la mauvaise ligne.
   */
  function basculerCase(texte, rang, total, cochee) {
    const lignes = texte.split('\n');
    const lignesCases = [];   // numéros des lignes qui portent une case
    let dansCode = false;
    lignes.forEach((ligne, i) => {
      if (/^\s*(```|~~~)/.test(ligne)) { dansCode = !dansCode; return; }
      if (!dansCode && MOTIF_CASE.test(ligne)) lignesCases.push(i);
    });
    if (lignesCases.length !== total || rang < 0 || rang >= total) return null;
    const i = lignesCases[rang];
    lignes[i] = lignes[i].replace(MOTIF_CASE, (_, debut) => debut + (cochee ? '[x]' : '[ ]'));
    return lignes.join('\n');
  }

  /** Markdown → texte brut sur une ligne (pour les aperçus sur les cartes). */
  function markdownVersTexte(texte) {
    if (!texte) return '';
    // DOMParser crée un document « inerte » : rien n'y est chargé ni exécuté,
    // contrairement à un élément de la page (une image y serait téléchargée).
    const doc = new DOMParser().parseFromString(markdownVersHtml(texte), 'text/html');
    return doc.body.textContent.replace(/\s+/g, ' ').trim();
  }

  /*
   * Aide-mémoire du Markdown (#278) : ce que l'on tape, avec un court libellé.
   * Pas de colonne « ce que l'on obtient » : l'aperçu est à un clic.
   */
  const MEMO_MARKDOWN = [
    ['Titres', '# Titre 1\n## Titre 2\n### Titre 3'],
    ['Gras, italique, barré', '**gras**  *italique*\n~~barré~~'],
    ['Souligné', '<u>souligné</u>'],
    ['Code dans une phrase', 'du `code` ici'],
    ['Bloc de code', '```\nbloc de code\n```'],
    ['Liste à puces', '- une puce\n- une autre'],
    ['Liste numérotée', '1. premier\n2. deuxième'],
    ['Cases à cocher', '- [ ] à faire\n- [x] fait'],
    ['Citation', '> citation'],
    ['Lien', '[texte](https://…)'],
    ['Tableau', '| A | B |\n|---|---|\n| 1 | 2 |'],
    ['Séparateur', '---'],
  ];

  /**
   * Images d'un presse-papiers ou d'un glisser-déposer (DataTransfer).
   *   ignorerSiTexte : renvoie [] si le transfert contient aussi du texte
   *                    (cas d'une copie depuis Word ou une page web).
   */
  function imagesDe(transfert, ignorerSiTexte) {
    if (!transfert) return [];
    if (ignorerSiTexte && (transfert.getData('text/plain') || '').trim()) return [];
    return [...(transfert.files || [])].filter(f => f.type.startsWith('image/'));
  }

  /*
   * Images embarquées dans le texte (#312). Une image collée est rangée EN FIN
   * de texte, sous la forme d'une « définition » Markdown, et citée là où
   * était le curseur :
   *
   *     Voici le schéma : ![image 1][image-1]
   *     …
   *     [image-1]: data:image/jpeg;base64,/9j/4AAQ…   (des centaines de milliers de caractères)
   *
   * La saisie ne montre pas ces définitions (elles rendraient le texte
   * illisible) : elles sont mises de côté à l'ouverture, puis recollées en
   * fin de texte à chaque frappe. Une image dont on efface la citation
   * disparaît du texte enregistré ; elle reste en mémoire jusqu'à la
   * fermeture du champ, pour qu'un Ctrl + Z la fasse revenir.
   */
  // Une définition d'image, et RIEN d'autre sur la ligne : seuls les
  // caractères du base64 sont admis (une adresse ordinaire ne correspond pas).
  const MOTIF_DEF_IMAGE = /^\[(image-\d{1,4})\]:[ \t]*(data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+)[ \t]*$/;
  // Poids maximal d'un texte avec ses images, en caractères (≈ 1 Mo) : au-delà,
  // la cellule alourdirait trop le document.
  const LIMITE_TEXTE_IMAGES = 1000 * 1000;

  /**
   * Sépare un texte en { visible, images } : le texte sans les définitions
   * d'images, et une Map « image-1 » → « data:image/… ». Un texte sans image
   * est rendu tel quel.
   */
  function separerImages(texte) {
    const images = new Map();
    const lignes = texte.split('\n').filter((ligne) => {
      const def = MOTIF_DEF_IMAGE.exec(ligne);
      if (def) images.set(def[1], def[2]);
      return !def;
    });
    if (!images.size) return { visible: texte, images };
    return { visible: lignes.join('\n').replace(/\s+$/, ''), images };
  }

  /**
   * Recolle au texte visible les définitions des images qu'il cite encore
   * (« [image-1] »), à la fin, après une ligne vide.
   */
  function joindreImages(visible, images) {
    const citees = [...images].filter(([nom]) => visible.includes(`[${nom}]`));
    if (!citees.length) return visible;
    return visible.replace(/\s+$/, '') + '\n\n' + citees.map(([nom, url]) => `[${nom}]: ${url}`).join('\n');
  }

  /** Premier nom « image-N » libre (ni défini, ni cité dans le texte visible). */
  function nomImageLibre(visible, images) {
    let n = 0;
    images.forEach((_, nom) => { n = Math.max(n, Number(nom.slice(6))); });
    for (const m of visible.matchAll(/\[image-(\d{1,4})\]/g)) n = Math.max(n, Number(m[1]));
    return 'image-' + (n + 1);
  }

  // Ligne ajoutée à l'aide-mémoire quand le champ accepte les images (#312)
  const MEMO_IMAGE = ['Image', 'Collez-la (Ctrl + V)\nou glissez-la ici'];

  /** Construit l'aide-mémoire : un libellé et sa syntaxe, en texte brut. */
  function memoMarkdown(avecImages) {
    const memo = document.createElement('div');
    memo.className = 'fiche-md-memo';
    const titre = document.createElement('div');
    titre.className = 'fiche-md-memo-titre';
    titre.textContent = 'Aide-mémoire Markdown';
    memo.appendChild(titre);
    (avecImages ? [...MEMO_MARKDOWN, MEMO_IMAGE] : MEMO_MARKDOWN).forEach(([libelle, syntaxe]) => {
      const nom = document.createElement('div');
      nom.className = 'fiche-md-memo-libelle';
      nom.textContent = libelle;
      const code = document.createElement('pre');
      code.textContent = syntaxe;               // texte brut, jamais interprété
      memo.append(nom, code);
    });
    return memo;
  }

  /*
   * Champ Markdown modifiable, en trois onglets (#278) :
   *   👁 Aperçu   : le texte mis en forme ; les cases (« - [ ] ») s'y cochent ;
   *   ✏️ Modifier : la saisie brute (aussi par un double-clic sur l'aperçu) ;
   *   ⓘ Markdown  : l'aide-mémoire de la syntaxe.
   * Quand le champ est assez large (Page, fiche « au centre »), l'onglet
   * « Modifier » montre en plus l'aide-mémoire en colonne à droite, et
   * l'onglet « ⓘ Markdown » disparaît : c'est fiche.css qui en décide, d'après
   * la largeur du champ lui-même (requête de conteneur), pas celle de l'écran.
   *   valeur        : texte Markdown de départ
   *   surChangement : fonction appelée à chaque frappe ou case cochée, avec
   *                   le nouveau texte (le widget l'enregistre ensuite avec
   *                   le bouton « Sauvegarder » de sa fiche)
   *   options.images : facultatif (#312). Fonction async (fichier) → image en
   *                   texte « data:image/… », ou erreur au message lisible
   *                   (voir Images.versDataUrl, ../_commun/images.js). Fournie,
   *                   elle permet de coller (Ctrl + V) ou de glisser une image
   *                   dans la saisie : le texte reçoit « ![image 1][image-1] »
   *                   à l'endroit du curseur, et l'image en fin de texte (voir
   *                   separerImages).
   * Renvoie l'élément à insérer dans la fiche.
   */
  const ONGLETS_MARKDOWN = [
    ['apercu', '👁 Aperçu', 'Le texte mis en forme'],
    ['saisie', '✏️ Modifier', 'Modifier le texte (ou double-clic sur l\'aperçu)'],
    ['memo', 'ⓘ Markdown', 'Aide-mémoire de la mise en forme'],
  ];

  function champMarkdown(valeur, surChangement, options = {}) {
    const preparerImage = typeof options.images === 'function' ? options.images : null;
    // Un ancien texte Notepad se modifie directement en Markdown : il sera
    // enregistré dans ce format à la prochaine sauvegarde.
    let texte = notepadVersMarkdown(valeur || '');

    const bloc = document.createElement('div');
    bloc.className = 'fiche-md';

    // Barre des onglets
    const barre = document.createElement('div');
    barre.className = 'fiche-md-barre';
    const onglets = {};
    ONGLETS_MARKDOWN.forEach(([mode, libelle, bulle]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fiche-md-onglet fiche-md-onglet-' + mode;
      b.dataset.mode = mode;
      b.textContent = libelle;
      b.title = bulle;
      b.addEventListener('click', () => afficher(mode));
      onglets[mode] = b;
      barre.appendChild(b);
    });
    // Message affiché si une case ne peut pas être cochée depuis l'aperçu.
    const alerte = document.createElement('span');
    alerte.className = 'fiche-md-alerte';
    alerte.hidden = true;
    barre.appendChild(alerte);

    // Contenu : aperçu, saisie et aide-mémoire ; un seul visible à la fois,
    // sauf la saisie et l'aide-mémoire côte à côte quand la place le permet.
    const corps = document.createElement('div');
    corps.className = 'fiche-md-corps';

    const rendu = document.createElement('div');
    rendu.className = 'fiche-md-rendu';

    const saisie = document.createElement('textarea');
    saisie.className = 'fiche-md-saisie';
    saisie.placeholder = 'Ajouter une description…';
    // Les images embarquées (#312) sont mises de côté : la saisie ne montre
    // que le texte visible ; `texte` reste le texte complet, images comprises.
    const { visible, images } = separerImages(texte);
    saisie.value = visible;
    saisie.addEventListener('input', () => {
      texte = joindreImages(saisie.value, images);
      surChangement(texte);
    });

    const memo = memoMarkdown(Boolean(preparerImage));
    corps.append(rendu, saisie, memo);

    /* Images collées ou glissées dans la saisie (#312). Pendant la
       préparation (réduction), une marque « ⏳[préparation de l'image 1…] »
       tient la place à l'endroit du curseur : on peut continuer à écrire.
       Elle est remplacée par « ![image 1][image-1] » une fois l'image prête,
       ou retirée (avec un message) en cas de refus. */
    let nbEnvois = 0;

    /** Remplace la marque `ancien` par `nouveau` dans la saisie, curseur gardé. */
    function remplacerDansSaisie(ancien, nouveau) {
      const position = saisie.value.indexOf(ancien);
      if (position === -1) return;   // marque effacée à la main : on n'insère rien
      const { selectionStart: debut, selectionEnd: fin } = saisie;
      const decalage = (p) => (p > position ? Math.max(position, p + nouveau.length - ancien.length) : p);
      saisie.value = saisie.value.slice(0, position) + nouveau + saisie.value.slice(position + ancien.length);
      saisie.setSelectionRange(decalage(debut), decalage(fin));
      saisie.dispatchEvent(new Event('input'));   // texte et hauteur de la zone à jour
    }

    async function insererImage(fichier) {
      const marque = `⏳[préparation de l'image ${++nbEnvois}…]`;
      saisie.setRangeText(marque, saisie.selectionStart, saisie.selectionEnd, 'end');
      saisie.dispatchEvent(new Event('input'));
      try {
        const url = await preparerImage(fichier);
        // Poids du texte une fois l'image ajoutée (nom et citation comptés large)
        const poids = joindreImages(saisie.value, images).length + url.length + 40;
        if (poids > LIMITE_TEXTE_IMAGES) {
          throw new Error(`Texte trop lourd avec cette image (${Math.ceil(poids / 1000)} Ko, `
            + `au plus ${LIMITE_TEXTE_IMAGES / 1000} Ko) : retirez une image du texte, ou collez-en une plus petite.`);
        }
        const nom = nomImageLibre(saisie.value, images);
        images.set(nom, url);
        remplacerDansSaisie(marque, `![image ${nom.slice(6)}][${nom}]`);
      } catch (err) {
        remplacerDansSaisie(marque, '');
        alerte.textContent = '⚠️ ' + (err && err.message ? err.message : err);
        alerte.hidden = false;
      }
    }

    function recevoirImages(e, fichiers) {
      if (!fichiers.length) return;
      e.preventDefault();
      if (!preparerImage) {
        alerte.textContent = '⚠️ Les images ne se collent pas encore dans ce champ.';
        alerte.hidden = false;
        return;
      }
      alerte.hidden = true;
      fichiers.forEach(insererImage);
    }

    // Coller : seulement si le presse-papiers ne contient PAS de texte (une
    // copie depuis Word apporte texte et image : c'est le texte qu'on veut).
    saisie.addEventListener('paste', (e) => recevoirImages(e, imagesDe(e.clipboardData, true)));
    // Glisser-déposer : l'image s'insère à l'endroit du curseur de la saisie.
    saisie.addEventListener('dragover', (e) => {
      if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault();
    });
    saisie.addEventListener('drop', (e) => recevoirImages(e, imagesDe(e.dataTransfer, false)));

    // Change d'onglet. La classe « en-saisie » (ou « en-memo ») du bloc dit à
    // fiche.css quoi montrer ; l'aperçu est recalculé à chaque retour, pour
    // refléter ce qui vient d'être saisi.
    function afficher(mode) {
      bloc.classList.toggle('en-saisie', mode === 'saisie');
      bloc.classList.toggle('en-memo', mode === 'memo');
      Object.entries(onglets).forEach(([m, b]) => {
        b.classList.toggle('actif', m === mode);
        b.setAttribute('aria-pressed', String(m === mode));
      });
      alerte.hidden = true;
      if (mode === 'saisie') {
        saisie.focus();
      } else if (mode === 'apercu') {
        if (texte.trim()) {
          rendu.innerHTML = markdownVersHtml(texte);
          // Le nettoyage grise toutes les cases ; on ne les rend cliquables
          // qu'ici, dans un champ modifiable (voir basculerCase).
          rendu.querySelectorAll('input[type="checkbox"]').forEach(c => { c.disabled = false; });
        } else {
          rendu.innerHTML = '<p class="fiche-md-vide">Aucune description — cliquez sur « Modifier ».</p>';
        }
      }
    }

    // Un double-clic sur une case la coche deux fois : il n'ouvre pas la saisie.
    rendu.addEventListener('dblclick', (e) => { if (!e.target.matches('input')) afficher('saisie'); });
    // Case cochée dans l'aperçu : on reporte « [ ] » ↔ « [x] » dans le texte.
    rendu.addEventListener('change', (e) => {
      const caseCliquee = e.target;
      if (caseCliquee.type !== 'checkbox') return;
      const cases = [...rendu.querySelectorAll('input[type="checkbox"]')];
      const nouveau = basculerCase(texte, cases.indexOf(caseCliquee), cases.length, caseCliquee.checked);
      if (nouveau === null) {
        caseCliquee.checked = !caseCliquee.checked;   // la case reprend son état
        alerte.textContent = '⚠️ Case introuvable dans le texte : cochez-la avec « Modifier ».';
        alerte.hidden = false;
        return;
      }
      texte = nouveau;
      saisie.value = separerImages(texte).visible;   // la saisie ne montre pas les images
      surChangement(texte);
    });
    // Un lien du texte s'ouvre dans un nouvel onglet, pas dans le widget.
    rendu.addEventListener('click', (e) => {
      const lien = e.target.closest('a');
      if (lien) { e.preventDefault(); window.open(lien.href, '_blank', 'noopener'); }
    });

    bloc.append(barre, corps);
    afficher('apercu');
    return bloc;
  }

  /* ── 3. Titre sur plusieurs lignes ─────────────────────────── */

  /*
   * Un <input> coupe un titre trop long ; une zone de texte (<textarea>)
   * passe à la ligne. On l'agrandit à la hauteur de son contenu, et l'on
   * interdit les sauts de ligne : un titre reste une seule phrase.
   */

  /** Donne à une zone de titre la hauteur de son texte. */
  function ajusterHauteur(zone) {
    zone.style.height = 'auto';                    // repart de zéro (le texte a pu raccourcir)
    zone.style.height = zone.scrollHeight + 'px';  // hauteur réelle du texte
  }

  // Une largeur qui change (fenêtre, passage côté ↔ centre) change le nombre
  // de lignes : on réajuste tous les titres affichés.
  function ajusterTitres(conteneur = document) {
    conteneur.querySelectorAll('textarea.fiche-titre').forEach(ajusterHauteur);
  }
  window.addEventListener('resize', () => ajusterTitres());

  /**
   * Champ de titre.
   *   valeur        : titre de départ
   *   placeholder   : texte affiché quand le champ est vide
   *   lectureSeule  : true pour une colonne calculée par une formule
   *   classe        : classe CSS en plus de « fiche-titre » (style du widget)
   *   surChangement : fonction appelée à chaque frappe, avec le nouveau titre
   */
  function champTitre(valeur, { placeholder = '', lectureSeule = false, classe = '', surChangement } = {}) {
    const zone = document.createElement('textarea');
    zone.className = 'fiche-titre' + (classe ? ' ' + classe : '');
    zone.rows = 1;
    zone.value = valeur || '';
    zone.placeholder = placeholder;
    zone.readOnly = lectureSeule;
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    zone.addEventListener('input', () => {
      // Un texte collé peut contenir des retours à la ligne : on les remplace.
      if (zone.value.includes('\n')) zone.value = zone.value.replace(/\s*\n\s*/g, ' ');
      ajusterHauteur(zone);
      if (surChangement) surChangement(zone.value);
    });
    // La hauteur ne se mesure qu'une fois la zone affichée dans la page.
    requestAnimationFrame(() => ajusterHauteur(zone));
    return zone;
  }

  /* ── 4. Petit menu ouvert au clic sur une pastille ─────────── */

  /*
   * Un seul menu à la fois, flottant sous la pastille cliquée (ou au-dessus
   * s'il manque de place). Il se ferme par un clic ailleurs ou par Échap ;
   * dans ce cas, Échap ne ferme PAS la fiche (l'événement est arrêté).
   */
  let menuOuvert = null;

  function fermerMenu() {
    if (!menuOuvert) return;
    menuOuvert.remove();
    menuOuvert = null;
    document.removeEventListener('mousedown', clicHorsMenu, true);
    document.removeEventListener('keydown', echapMenu, true);
  }

  function clicHorsMenu(e) {
    if (menuOuvert && !menuOuvert.contains(e.target)) fermerMenu();
  }

  function echapMenu(e) {
    if (e.key !== 'Escape') return;
    e.stopImmediatePropagation();   // la fiche reste ouverte
    e.preventDefault();
    fermerMenu();
  }

  // Ouvre un menu vide près de « ancre » et le renvoie, pour le remplir.
  function ouvrirMenu(ancre) {
    fermerMenu();
    const menu = document.createElement('div');
    menu.className = 'fiche-menu';
    // Dans une fenêtre <dialog> (ex. « Gérer la vue » du Kanban), le menu doit
    // être ajouté à la fenêtre elle-même : elle s'affiche par-dessus toute la
    // page, et un menu ajouté à la page resterait caché derrière elle (#226).
    (ancre.closest('dialog') || document.body).appendChild(menu);
    menuOuvert = menu;
    // « true » : ces écouteurs passent avant ceux du widget (Échap → fiche).
    document.addEventListener('mousedown', clicHorsMenu, true);
    document.addEventListener('keydown', echapMenu, true);
    // Placement après remplissage (taille connue) : voir placerMenu.
    requestAnimationFrame(() => placerMenu(menu, ancre));
    return menu;
  }

  function placerMenu(menu, ancre) {
    const r = ancre.getBoundingClientRect();
    const largeur = menu.offsetWidth, hauteur = menu.offsetHeight;
    const enDessous = r.bottom + 4 + hauteur <= window.innerHeight || r.top < hauteur;
    menu.style.top  = `${Math.max(4, enDessous ? r.bottom + 4 : r.top - hauteur - 4)}px`;
    menu.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - largeur - 8))}px`;
  }

  /**
   * Menu de choix.
   *   options   : [{ valeur, libelle }] ; un élément { separateur: 'texte' }
   *               trace une ligne de séparation titrée, non cliquable (#186)
   *   selection : valeurs actuellement choisies (liste)
   *   multiple  : true → cases à cocher, le menu reste ouvert ;
   *               false → un clic choisit et ferme le menu
   *   vide      : libellé d'une option « aucune valeur » (choix simple), ou absent
   *   valeurVide: valeur renvoyée pour cette option ('' par défaut)
   *   surChoix  : appelée avec la valeur (simple) ou la liste (multiple)
   *   attributs : facultatif (#226), pour afficher à côté de chaque option
   *               des attributs de l'objet (ex. la priorité d'un EPIC) :
   *     { possibles: [{ valeur, libelle }],  attributs proposés
   *       choisis:   [valeur…],              attributs affichés à l'ouverture
   *       surChoix:  (choisis) => …,         appelée quand on coche / décoche
   *       detail:    (valeurOption) => morceaux }  voir dessinerAttributs
   *     Le menu porte alors en tête un bouton « Afficher (n) ▾ » qui déplie
   *     la liste des attributs à cocher, sans fermer le menu.
   */
  function menuChoix(ancre, { options, selection = [], multiple = false, vide, valeurVide = '', surChoix, attributs = null }) {
    const menu = ouvrirMenu(ancre);
    const choisis = new Set(selection);
    const lignes = (vide && !multiple) ? [{ valeur: valeurVide, libelle: vide, estVide: true }, ...options] : options;

    // Zones « détail » de chaque option, redessinées quand les attributs changent
    const details = [];
    const redessinerDetails = () => details.forEach(({ zone, valeur }) => {
      zone.textContent = '';
      dessinerAttributs(zone, attributs.detail(valeur) || []);
      zone.title = zone.textContent;
    });
    if (attributs && attributs.possibles.length) {
      // Menu plus large quand il montre des attributs (voir fiche.css)
      menu.classList.add('fiche-menu-avec-attributs');
      menu.appendChild(enteteAttributs(attributs, () => {
        redessinerDetails();
        // Sa largeur a pu changer : on le replace pour qu'il ne sorte pas de l'écran
        requestAnimationFrame(() => placerMenu(menu, ancre));
      }));
    }

    if (!lignes.length) {
      menu.appendChild(Object.assign(document.createElement('div'), { className: 'fiche-menu-vide', textContent: 'Aucun choix possible' }));
    }
    lignes.forEach(o => {
      if (o.separateur) { menu.appendChild(separateurMenu(o.separateur)); return; }
      const item = document.createElement(multiple ? 'label' : 'button');
      item.className = 'fiche-menu-item' + (o.estVide ? ' fiche-menu-item-vide' : '');
      // Libellé (coupé par « … » s'il est trop long), puis attributs en gris
      const libelle = document.createElement('span');
      libelle.className = 'fiche-menu-libelle';
      libelle.textContent = o.libelle;
      libelle.title = o.libelle;
      if (multiple) {
        const caseACocher = document.createElement('input');
        caseACocher.type = 'checkbox';
        caseACocher.checked = choisis.has(o.valeur);
        caseACocher.addEventListener('change', () => {
          if (caseACocher.checked) choisis.add(o.valeur); else choisis.delete(o.valeur);
          // On garde l'ordre des options, plus lisible que l'ordre des clics.
          surChoix(options.filter(x => !x.separateur).map(x => x.valeur).filter(v => choisis.has(v)));
        });
        item.append(caseACocher, libelle);
      } else {
        item.type = 'button';
        item.appendChild(libelle);
        if (choisis.has(o.valeur)) item.classList.add('choisi');
        item.addEventListener('click', () => { fermerMenu(); surChoix(o.valeur); });
      }
      if (attributs && !o.estVide) {
        const zone = document.createElement('span');
        zone.className = 'fiche-menu-detail fiche-menu-attributs-valeur';
        item.appendChild(zone);
        details.push({ zone, valeur: o.valeur });
      }
      menu.appendChild(item);
    });
    if (attributs) redessinerDetails();
    return menu;
  }

  /** Ligne de séparation titrée d'un menu (#186), ex. « Hors de la vue ». */
  function separateurMenu(texte) {
    return Object.assign(document.createElement('div'), { className: 'fiche-menu-separateur', textContent: texte });
  }

  /**
   * Garde les séparateurs qui ont une option avant ET après eux : une
   * recherche peut vider l'un des deux groupes, le séparateur n'a plus lieu d'être.
   */
  function separateursUtiles(lignes) {
    return lignes.filter((o, i) => !o.separateur
      || (lignes.slice(0, i).some(x => !x.separateur) && lignes.slice(i + 1).some(x => !x.separateur)));
  }

  /**
   * En-tête du menu (#226) : bouton « Afficher (n) ▾ » à droite, qui déplie
   * dessous la liste des attributs à cocher. Cocher ne ferme pas le menu
   * (le clic reste à l'intérieur) ; les détails des options sont redessinés.
   */
  function enteteAttributs(attributs, redessinerDetails) {
    const choisis = new Set(attributs.choisis);
    const entete = document.createElement('div');
    entete.className = 'fiche-menu-entete';
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'fiche-menu-afficher';
    const liste = document.createElement('div');
    liste.className = 'fiche-menu-attributs';
    liste.hidden = true;

    const majBouton = () => {
      const n = choisis.size;
      bouton.textContent = n ? `Afficher (${n}) ▾` : 'Afficher ▾';
      bouton.classList.toggle('actif', n > 0);
      bouton.title = 'Attributs affichés à côté de chaque valeur (retenu par ce navigateur)';
    };
    attributs.possibles.forEach(a => {
      const ligne = document.createElement('label');
      ligne.className = 'fiche-menu-item';
      const caseACocher = document.createElement('input');
      caseACocher.type = 'checkbox';
      caseACocher.checked = choisis.has(a.valeur);
      caseACocher.addEventListener('change', () => {
        if (caseACocher.checked) choisis.add(a.valeur); else choisis.delete(a.valeur);
        attributs.surChoix(attributs.possibles.map(x => x.valeur).filter(v => choisis.has(v)));
        majBouton();
        redessinerDetails();
      });
      ligne.append(caseACocher, document.createTextNode(' ' + a.libelle));
      liste.appendChild(ligne);
    });
    bouton.addEventListener('click', () => { liste.hidden = !liste.hidden; });
    majBouton();
    entete.append(bouton, liste);
    return entete;
  }

  /**
   * Dessine des attributs dans `zone` (#223, #226) : morceaux =
   * [[{ texte, style }…] par attribut]. Texte gris, ou pastille aux couleurs
   * de Grist si le choix en a (style = { fond, texte }) ; « · » entre deux
   * attributs, « , » entre deux valeurs d'un même attribut.
   * Chaque attribut est coupé séparément (classe fiche-attribut) : un texte
   * long ne cache pas les attributs suivants ; il se lit en entier au survol.
   */
  function dessinerAttributs(zone, morceaux) {
    morceaux.forEach((attribut, i) => {
      if (i) zone.append(' · ');
      const bloc = document.createElement('span');
      bloc.className = 'fiche-attribut';
      bloc.title = attribut.map(m => m.texte).join(', ');
      attribut.forEach((m, j) => {
        if (j) bloc.append(', ');
        if (!m.style) { bloc.append(m.texte); return; }
        const pastille = document.createElement('span');
        pastille.className = 'fiche-attribut-pastille';
        pastille.textContent = m.texte;
        if (m.style.fond)  pastille.style.background = m.style.fond;
        if (m.style.texte) pastille.style.color = m.style.texte;
        bloc.appendChild(pastille);
      });
      zone.appendChild(bloc);
    });
  }

  /**
   * Menu de date : un calendrier du navigateur et un bouton « Effacer ».
   *   valeur   : date actuelle au format AAAA-MM-JJ ('' si aucune)
   *   surChoix : appelée avec la nouvelle date (AAAA-MM-JJ, ou '' pour effacer)
   */
  function menuDate(ancre, { valeur = '', surChoix }) {
    const menu = ouvrirMenu(ancre);
    const saisie = document.createElement('input');
    saisie.type = 'date';
    saisie.className = 'fiche-menu-date';
    saisie.value = valeur;
    saisie.addEventListener('change', () => { if (saisie.value) { surChoix(saisie.value); fermerMenu(); } });
    const effacer = document.createElement('button');
    effacer.type = 'button';
    effacer.className = 'fiche-menu-item fiche-menu-item-vide';
    effacer.textContent = 'Effacer la date';
    effacer.addEventListener('click', () => { fermerMenu(); surChoix(''); });
    menu.append(saisie, effacer);
    setTimeout(() => saisie.focus(), 0);
    return menu;
  }

  /**
   * Menu de recherche : un champ de saisie filtre une liste d'options.
   *   options     : [{ valeur, libelle, detail }] (detail : texte gris, facultatif) ;
   *                 { separateur: 'texte' } comme dans menuChoix (#186)
   *   placeholder : texte affiché dans le champ vide
   *   surChoix    : appelée avec la valeur choisie (le menu se ferme)
   *   creer       : facultatif, appelée avec le texte saisi pour créer un
   *                 nouvel élément (le menu se ferme). Une ligne « ＋ Créer
   *                 « … » » est alors proposée en fin de liste, sauf si le
   *                 nom existe déjà (aux majuscules et accents près) : on
   *                 évite ainsi les doublons.
   *   existants   : facultatif, avec creer : tous les noms déjà pris, y compris
   *                 ceux qui ne sont pas proposés dans le menu ; à défaut, les
   *                 noms des options (champ « nom », sinon le libellé).
   *   multiple    : facultatif (false par défaut). true → plusieurs choix :
   *                 une case à cocher par option, le menu reste ouvert, et
   *                 surChoix reçoit à chaque case la LISTE des valeurs
   *                 cochées (dans l'ordre des options, comme menuChoix).
   *                 « creer » est alors ignoré.
   *   selection   : avec multiple, valeurs cochées à l'ouverture (liste)
   * La recherche ignore majuscules et accents, et chaque mot saisi doit
   * figurer dans le libellé. Entrée choisit le premier résultat (la ligne
   * « Créer » quand rien d'autre ne correspond) ; avec multiple, Entrée
   * coche (ou décoche) le premier résultat et vide le champ, pour enchaîner.
   */
  function menuRecherche(ancre, { options, placeholder = 'Rechercher…', surChoix, creer, existants,
    multiple = false, selection = [] }) {
    if (multiple) creer = null;   // pas de création en mode plusieurs choix
    const choisis = new Set(selection);
    const menu = ouvrirMenu(ancre);
    menu.classList.add('fiche-menu-recherche');
    const saisie = document.createElement('input');
    saisie.type = 'search';
    saisie.className = 'fiche-menu-saisie';
    saisie.placeholder = placeholder;
    const liste = document.createElement('div');

    function afficher() {
      // Règle commune à toutes les recherches (../_commun/recherche.js)
      // Les séparateurs (#186) restent, s'ils séparent encore des résultats
      const trouvees = separateursUtiles(options.filter(o => o.separateur
        || Recherche.correspond(saisie.value, Recherche.simplifier(o.libelle))));
      liste.replaceChildren();
      if (!trouvees.length) {
        liste.appendChild(Object.assign(document.createElement('div'), { className: 'fiche-menu-vide', textContent: 'Aucun résultat' }));
      }
      trouvees.slice(0, 50).forEach(o => {   // au-delà, mieux vaut préciser la recherche
        if (o.separateur) { liste.appendChild(separateurMenu(o.separateur)); return; }
        // Plusieurs choix : une étiquette <label> qui contient sa case à
        // cocher (un clic n'importe où sur la ligne coche la case).
        const item = document.createElement(multiple ? 'label' : 'button');
        item.className = 'fiche-menu-item';
        const libelle = document.createElement('span');
        libelle.className = 'fiche-menu-libelle';
        libelle.textContent = o.libelle;
        if (multiple) {
          const caseACocher = document.createElement('input');
          caseACocher.type = 'checkbox';
          caseACocher.checked = choisis.has(o.valeur);
          caseACocher.addEventListener('change', () => basculer(o.valeur, caseACocher.checked));
          item.append(caseACocher, libelle);
        } else {
          item.type = 'button';
          item.appendChild(libelle);
          item.addEventListener('click', () => { fermerMenu(); surChoix(o.valeur); });
        }
        if (o.detail) {
          const detail = document.createElement('span');
          detail.className = 'fiche-menu-detail';
          detail.textContent = o.detail;
          item.appendChild(detail);
        }
        liste.appendChild(item);
      });
      if (creer) ligneCreer();
    }

    // Ligne « ＋ Créer « texte saisi » », en fin de liste
    function ligneCreer() {
      const texte = saisie.value.trim();
      if (!texte) return;
      const cle = Recherche.simplifier(texte);
      const noms = existants || options.map(o => o.nom ?? o.libelle);
      if (noms.some(n => Recherche.simplifier(String(n)) === cle)) return;
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'fiche-menu-item fiche-menu-creer';
      item.textContent = `＋ Créer « ${texte} »`;   // textContent : aucun HTML interprété
      item.addEventListener('click', () => { fermerMenu(); creer(texte); });
      liste.appendChild(item);
    }

    // Plusieurs choix : coche ou décoche une valeur, puis prévient l'appelant
    // avec toutes les valeurs cochées, dans l'ordre des options.
    function basculer(valeur, coche) {
      if (coche) choisis.add(valeur); else choisis.delete(valeur);
      surChoix(options.filter(x => !x.separateur).map(x => x.valeur).filter(v => choisis.has(v)));
    }

    saisie.addEventListener('input', afficher);
    saisie.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (multiple) {
        // Coche le premier résultat, puis vide le champ pour la saisie suivante
        const premiere = liste.querySelector('input[type="checkbox"]');
        if (!premiere) return;
        e.preventDefault();
        premiere.checked = !premiere.checked;
        premiere.dispatchEvent(new Event('change'));
        saisie.value = '';
        afficher();
        return;
      }
      const premier = liste.querySelector('button');
      if (premier) { e.preventDefault(); premier.click(); }
    });
    menu.append(saisie, liste);
    afficher();
    setTimeout(() => saisie.focus(), 0);
    return menu;
  }

  /* ── 5. Dispositions « côté » / « centre » ─────────────────── */

  function dispositionMemorisee() {
    // try/catch : le stockage du navigateur peut être bloqué (navigation
    // privée, réglages de sécurité). On retombe alors sur « côté ».
    try {
      const d = localStorage.getItem(CLE_DISPOSITION);
      return DISPOSITIONS.includes(d) ? d : 'cote';
    } catch (_) { return 'cote'; }
  }

  function memoriserDisposition(d) {
    try { localStorage.setItem(CLE_DISPOSITION, d); } catch (_) { /* sans gravité */ }
  }

  /** Disposition actuelle d'un panneau : 'cote' ou 'centre'. */
  function disposition(panneau) {
    return panneau.classList.contains('fiche-centre') ? 'centre' : 'cote';
  }

  function estOuvert(panneau) { return panneau.classList.contains('open'); }

  // Applique une disposition : classe CSS du panneau, voile, bouton.
  function appliquer(panneau, d) {
    panneau.classList.toggle('fiche-centre', d === 'centre');
    if (voile) voile.classList.toggle('visible', d === 'centre' && estOuvert(panneau));
    const bouton = panneau.querySelector('.fiche-bascule');
    if (bouton) {
      bouton.textContent = d === 'centre' ? '⇥' : '⤢';
      bouton.title = d === 'centre' ? 'Afficher sur le côté' : 'Agrandir au centre';
    }
    // La largeur du titre a changé : son nombre de lignes aussi.
    requestAnimationFrame(() => ajusterTitres(panneau));
  }

  /**
   * Prépare un panneau à être une fiche (à appeler une fois, au chargement).
   *   panneau : l'élément du panneau (il doit utiliser la classe « open »)
   *   options.actions    : conteneur où placer le bouton de bascule ⤢ / ⇥
   *   options.fermer     : fonction de fermeture (appelée par un clic sur le voile)
   *   options.surBascule : fonction appelée avec 'cote' ou 'centre' après une bascule
   */
  function installer(panneau, options = {}) {
    if (!voile) {
      voile = document.createElement('div');
      voile.className = 'fiche-voile';
      document.body.appendChild(voile);
    }
    voile.addEventListener('click', () => { if (estOuvert(panneau) && options.fermer) options.fermer(); });

    if (options.actions) {
      const bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.className = 'fiche-bascule';
      bouton.addEventListener('click', () => {
        const nouvelle = disposition(panneau) === 'centre' ? 'cote' : 'centre';
        memoriserDisposition(nouvelle);
        appliquer(panneau, nouvelle);
        if (options.surBascule) options.surBascule(nouvelle);
      });
      options.actions.prepend(bouton);
    }
    appliquer(panneau, dispositionMemorisee());
  }

  /** Ouvre le panneau dans la disposition mémorisée ; la renvoie. */
  function ouvrir(panneau) {
    panneau.classList.add('open');
    const d = dispositionMemorisee();
    appliquer(panneau, d);
    return d;
  }

  function fermer(panneau) {
    fermerMenu();
    panneau.classList.remove('open');
    if (voile) voile.classList.remove('visible');
  }

  // Seul objet rendu visible au reste de la page.
  window.Fiche = {
    markdownVersHtml, markdownVersTexte, champMarkdown,
    estNotepad, notepadVersMarkdown,
    menuChoix, menuDate, menuRecherche, fermerMenu, champTitre, dessinerAttributs,
    installer, ouvrir, fermer, disposition,
  };
})();
