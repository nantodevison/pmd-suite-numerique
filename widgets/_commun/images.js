/* ══════════════════════════════════════════════════════════════
   IMAGES — images collées dans un texte Markdown (#312)
   ══════════════════════════════════════════════════════════════

   On colle (Ctrl + V) ou l'on glisse une image dans la saisie d'un champ
   Markdown (fiche.js). Elle est réduite, convertie en texte
   (« data:image/jpeg;base64,… »), puis rangée dans une TABLE DES IMAGES
   du document (une ligne par image). Le texte ne garde qu'un renvoi court :

       ![image 1](image:Images/Contenu/42)
                        table / colonne / n° de ligne

   POURQUOI UNE TABLE À PART ? Les textes restent courts et lisibles (dans
   une cellule Grist comme dans un export), et légers à charger : le Kanban
   ou la Galerie lisent toutes les descriptions, mais une image n'est lue que
   quand une fiche l'affiche. Le renvoi nomme la table et la colonne : tout
   widget qui charge ce module affiche l'image, sans réglage.

   POURQUOI PAS UNE PIÈCE JOINTE ? Sur le Grist de la DINUM, l'API d'envoi de
   pièces jointes renvoie une erreur 500 dans tous les cas (constaté le
   2026-12-09 ; version gardée sur la branche wip/images-pieces-jointes-312).
   Ajouter une ligne passe, lui, par le canal habituel du widget.

   ÉTAPES D'UN COLLAGE (Images.coller) :
     1. versDataUrl : format vérifié, image réduite (voir plus bas) ;
     2. enregistrer : une ligne ajoutée dans la table des images (contenu,
                      et si l'on veut la source, ex. « Projets2 #15 ») ;
     3. le renvoi « image:Table/Colonne/N » est rendu à fiche.js.

   AFFICHAGE (Images.remplir) : fiche.js laisse ces images sans adresse
   (attributs data-image-…). Images.remplir lit les lignes citées par l'API
   REST, en une requête par table et par colonne, avec un jeton en LECTURE
   SEULE (comme la couverture des cartes de la Galerie). Le contenu lu n'est
   utilisé que s'il est bien une image en base64 : un renvoi vers une autre
   cellule (un nom, une adresse…) n'affiche rien.

   RÉGLAGE COMMUN (#330) : la Page, la Galerie et les Interactions gardent
   le choix de la table dans leurs options, et se comportent de la même
   façon (table « Images » d'office, « Aucune » retenu, mêmes messages) grâce
   à lireOption, collerPour et creerOnglet (onglet « Images » de ⚙, sections
   5 et 6 plus bas).
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── 1. Préparer l'image ───────────────────────────────────── */

  // Formats acceptés (type annoncé par le navigateur)
  const TYPES_ACCEPTES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
  // Seuils de réduction. Rangés dans un objet pour que le banc d'essai puisse
  // les abaisser (il ne sait pas encoder de grandes images) ; le widget ne
  // les change jamais.
  const SEUILS = {
    octets: 200 * 1024,   // 200 Ko par image, après réduction
    photo: 800,           // grand côté d'une photo (JPEG), en pixels
    capture: 1200,        // grand côté d'une capture (PNG, WebP) : son texte doit rester lisible
  };
  // Essais successifs pour faire passer une image sous la limite en JPEG :
  // d'abord en baissant la qualité, puis en réduisant encore la taille.
  const ESSAIS_JPEG = [
    { echelle: 1, qualite: 0.85 },
    { echelle: 1, qualite: 0.7 },
    { echelle: 0.75, qualite: 0.7 },
    { echelle: 0.5, qualite: 0.7 },
  ];
  // Contenu accepté comme image : un data URL d'image en base64, rien d'autre
  const MOTIF_CONTENU = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;

  /** Message lisible par l'utilisateur (affiché tel quel par fiche.js). */
  function erreur(message) { return new Error(message); }

  const enKo = (octets) => Math.ceil(octets / 1024) + ' Ko';

  /*
   * Règles :
   *   - GIF : gardé tel quel s'il pèse au plus 200 Ko, refusé sinon
   *     (le redessiner lui ferait perdre son animation) ;
   *   - JPEG (une photo, en général) : toujours redessiné, même petit, pour
   *     effacer ses métadonnées (un téléphone y écrit la position GPS de la
   *     prise de vue), et ramené à 800 px sur le grand côté ;
   *   - PNG ou WebP (une capture, en général) d'au plus 200 Ko et 1200 px :
   *     tel quel (son texte reste net) ;
   *   - sinon : ramené à 1200 px ; en PNG s'il passe alors sous la limite,
   *     en JPEG sinon (fond blanc, qualité puis taille baissées jusqu'à
   *     passer, voir ESSAIS_JPEG) ;
   *   - toujours trop lourde : refusée, avec un message.
   * Renvoie l'image sous forme de texte « data:image/…;base64,… ».
   */
  async function versDataUrl(fichier) {
    const type = fichier.type;
    if (!TYPES_ACCEPTES.includes(type)) {
      throw erreur('Format non accepté' + (type ? ` (${type})` : '') + ' : PNG, JPEG, GIF ou WebP seulement.');
    }
    if (type === 'image/gif') {
      if (fichier.size <= SEUILS.octets) return lireEnTexte(fichier);
      throw erreur(`GIF trop lourd (${enKo(fichier.size)}, au plus ${enKo(SEUILS.octets)}) : `
        + 'il ne peut pas être réduit sans perdre son animation.');
    }

    const image = await decoder(fichier);
    try {
      const grandCote = Math.max(image.width, image.height);
      const cote = type === 'image/jpeg' ? SEUILS.photo : SEUILS.capture;
      if (type !== 'image/jpeg' && fichier.size <= SEUILS.octets && grandCote <= cote) {
        return lireEnTexte(fichier);
      }
      const echelle = Math.min(1, cote / grandCote);
      const taille = (e) => [
        Math.max(1, Math.round(image.width * echelle * e)),
        Math.max(1, Math.round(image.height * echelle * e)),
      ];

      // Une capture (PNG, WebP) réduite reste en PNG si elle tient sous la limite
      if (type !== 'image/jpeg') {
        const png = await redessiner(image, ...taille(1), 'image/png');
        if (png.size <= SEUILS.octets) return lireEnTexte(png);
      }
      let jpeg = null;
      for (const essai of ESSAIS_JPEG) {
        jpeg = await redessiner(image, ...taille(essai.echelle), 'image/jpeg', essai.qualite);
        if (jpeg.size <= SEUILS.octets) return lireEnTexte(jpeg);
      }
      throw erreur(`Image trop lourde, même réduite (${enKo(jpeg.size)}, au plus ${enKo(SEUILS.octets)}).`);
    } finally {
      if (image.close) image.close();   // libère la mémoire de l'image décodée
    }
  }

  /** Décode le fichier en image dessinable (refus clair si le fichier est abîmé). */
  async function decoder(fichier) {
    try {
      return await createImageBitmap(fichier);
    } catch (err) {
      throw erreur('Image illisible : le fichier est peut-être abîmé.');
    }
  }

  /**
   * Redessine l'image à la taille voulue sur un canevas, puis l'enregistre
   * au format `type`. En JPEG, la transparence n'existe pas : fond blanc
   * (sinon elle deviendrait noire).
   */
  function redessiner(image, largeur, hauteur, type, qualite) {
    const canevas = document.createElement('canvas');
    canevas.width = largeur;
    canevas.height = hauteur;
    const ctx = canevas.getContext('2d');
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, largeur, hauteur);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, largeur, hauteur);
    return new Promise((resolve, reject) => {
      canevas.toBlob(b => (b ? resolve(b) : reject(erreur('Réduction de l\'image impossible.'))),
        type, qualite);
    });
  }

  /** Fichier (ou blob) → texte « data:image/…;base64,… ». */
  function lireEnTexte(blob) {
    return new Promise((resolve, reject) => {
      const lecteur = new FileReader();
      lecteur.onload = () => resolve(lecteur.result);
      lecteur.onerror = () => reject(erreur('Lecture de l\'image impossible.'));
      lecteur.readAsDataURL(blob);
    });
  }

  /* ── 2. Enregistrer l'image dans la table des images ───────── */

  /**
   * Ajoute une ligne dans la table des images ; renvoie son numéro.
   *   reglage : { table, colContenu, colSource } (colSource facultative)
   *   source  : texte qui dit d'où vient l'image (ex. « Projets2 #15 »)
   */
  async function enregistrer(reglage, contenu, source) {
    const champs = { [reglage.colContenu]: contenu };
    if (reglage.colSource) champs[reglage.colSource] = source || '';
    let reponse;
    try {
      reponse = await grist.docApi.applyUserActions([['AddRecord', reglage.table, null, champs]]);
    } catch (err) {
      console.error('Images – enregistrement impossible :', err);
      throw erreur(`Image non enregistrée dans la table « ${reglage.table} » : ${err.message || err}`);
    }
    const numero = reponse && reponse.retValues && reponse.retValues[0];
    if (!Number.isInteger(numero) || numero <= 0) {
      throw erreur('Réponse inattendue de Grist après l\'enregistrement de l\'image.');
    }
    // L'image vient d'être lue : inutile de la redemander au serveur
    CACHE.set(cle(reglage.table, reglage.colContenu, numero), Promise.resolve(contenu));
    return numero;
  }

  /**
   * Les étapes d'un collage. Renvoie le renvoi à écrire dans le texte
   * (« image:Images/Contenu/42 »). En cas de refus, l'erreur porte un
   * message lisible.
   */
  async function coller(fichier, reglage, source) {
    if (!reglageValide(reglage)) {
      throw erreur('Pour coller une image, choisissez d\'abord la table des images dans ⚙.');
    }
    const contenu = await versDataUrl(fichier);
    const numero = await enregistrer(reglage, contenu, source);
    return `image:${reglage.table}/${reglage.colContenu}/${numero}`;
  }

  /* ── 3. Réglage : quelle table, quelles colonnes ? ─────────── */

  // Identifiant de table ou de colonne Grist, tel qu'accepté dans un renvoi
  const MOTIF_ID = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

  /** Un réglage { table, colContenu, colSource? } bien formé ? */
  function reglageValide(r) {
    return Boolean(r) && typeof r.table === 'string' && MOTIF_ID.test(r.table)
      && typeof r.colContenu === 'string' && MOTIF_ID.test(r.colContenu)
      && (r.colSource === undefined || r.colSource === null
        || (typeof r.colSource === 'string' && MOTIF_ID.test(r.colSource) && r.colSource !== r.colContenu));
  }

  /**
   * Tables qui peuvent recevoir les images : celles qui ont au moins une
   * colonne Texte modifiable (pas une formule). `doc` : structure lue par
   * Colonnes.lireDocument(). Renvoie [{ table, colonnesTexte }].
   */
  function tablesPossibles(doc) {
    if (!doc) return [];
    return doc.tables()
      .filter(table => MOTIF_ID.test(table))
      .map(table => ({
        table,
        colonnesTexte: doc.colonnes(table).filter(c => !c.formule && c.typeBase === 'Text' && MOTIF_ID.test(c.colId)),
      }))
      .filter(t => t.colonnesTexte.length)
      .sort((a, b) => a.table.localeCompare(b.table, 'fr'));
  }

  /**
   * Vérifie un réglage contre la structure du document. Renvoie '' s'il est
   * utilisable, sinon la raison.
   */
  function probleme(reglage, doc) {
    if (!reglageValide(reglage)) return 'aucune table choisie';
    const t = tablesPossibles(doc).find(x => x.table === reglage.table);
    if (!t) return `table « ${reglage.table} » introuvable ou sans colonne Texte`;
    if (!t.colonnesTexte.some(c => c.colId === reglage.colContenu)) return `colonne « ${reglage.colContenu} » introuvable`;
    if (reglage.colSource && !t.colonnesTexte.some(c => c.colId === reglage.colSource)) {
      return `colonne « ${reglage.colSource} » introuvable`;
    }
    return '';
  }

  /* ── 4. Afficher les images d'un texte ─────────────────────── */

  const MARGE_JETON_MS = 60 * 1000;    // jeton renouvelé s'il lui reste moins d'une minute
  const JETON = { valeur: null, baseUrl: null, expire: 0, demande: null };
  // Contenus déjà lus (ou en cours de lecture) : « table/colonne/n » →
  // promesse du contenu (null si introuvable). Gardés le temps de la page.
  const CACHE = new Map();
  const cle = (table, col, numero) => `${table}/${col}/${numero}`;

  /** Jeton en lecture seule, renouvelé s'il expire bientôt ou si `forcer`. */
  function jetonLecture(forcer) {
    if (!forcer && JETON.valeur && Date.now() < JETON.expire - MARGE_JETON_MS) return Promise.resolve();
    if (!JETON.demande) {
      JETON.demande = grist.docApi.getAccessToken({ readOnly: true })
        .then((r) => {
          JETON.valeur = r.token;
          JETON.baseUrl = String(r.baseUrl).replace(/\/+$/, '');
          JETON.expire = Date.now() + (r.ttlMsecs || 0);
        })
        .finally(() => { JETON.demande = null; });
    }
    return JETON.demande;
  }

  /**
   * Lit, en une requête, les lignes `numeros` d'une colonne. Renvoie une Map
   * numéro → contenu (seulement les images valides). Un jeton refusé (il a
   * pu expirer) est renouvelé une fois.
   */
  async function lireLignes(table, col, numeros) {
    const filtre = encodeURIComponent(JSON.stringify({ id: numeros }));
    let reponse = null;
    for (let essai = 0; essai < 2; essai++) {
      await jetonLecture(essai > 0);
      const adresse = `${JETON.baseUrl}/tables/${encodeURIComponent(table)}/records`
        + `?filter=${filtre}&auth=${encodeURIComponent(JETON.valeur)}`;
      reponse = await fetch(adresse);
      if (reponse.status !== 401 && reponse.status !== 403) break;
    }
    if (!reponse.ok) throw erreur(`lecture de « ${table} » refusée (${reponse.status})`);
    const donnees = await reponse.json();
    const contenus = new Map();
    (donnees.records || []).forEach((ligne) => {
      const valeur = ligne.fields && ligne.fields[col];
      if (typeof valeur === 'string' && MOTIF_CONTENU.test(valeur)) contenus.set(ligne.id, valeur);
    });
    return contenus;
  }

  /** Remplace une image par « 🖼 [image introuvable] » (texte, jamais du HTML). */
  function introuvable(img) {
    const texte = document.createElement('span');
    texte.className = 'md-image-introuvable';
    texte.textContent = '🖼 [image introuvable]';
    img.replaceWith(texte);
  }

  /**
   * Donne leur contenu aux images « image:Table/Colonne/N » d'un rendu
   * (élément de la page). Les lignes pas encore lues le sont en une requête
   * par table et par colonne. Une image introuvable (ligne supprimée,
   * contenu qui n'est pas une image, lecture refusée) devient un texte.
   */
  async function remplir(conteneur) {
    const images = [...conteneur.querySelectorAll('img[data-image-ligne]')];
    if (!images.length) return;

    // Lignes à lire, regroupées par table et colonne
    const aLire = new Map();
    images.forEach((img) => {
      const { imageTable: table, imageCol: col } = img.dataset;
      const numero = Number(img.dataset.imageLigne);
      if (CACHE.has(cle(table, col, numero))) return;
      const groupe = cle(table, col, '');
      if (!aLire.has(groupe)) aLire.set(groupe, { table, col, numeros: new Set() });
      aLire.get(groupe).numeros.add(numero);
    });
    aLire.forEach(({ table, col, numeros }) => {
      const lecture = lireLignes(table, col, [...numeros]).catch((err) => {
        console.warn('Images – lecture impossible :', err);
        return new Map();
      });
      numeros.forEach((n) => {
        const promesse = lecture.then(contenus => contenus.get(n) || null);
        CACHE.set(cle(table, col, n), promesse);
        // Une lecture ratée n'est pas gardée : elle sera retentée au prochain affichage
        promesse.then((c) => { if (!c) CACHE.delete(cle(table, col, n)); });
      });
    });

    await Promise.all(images.map(async (img) => {
      const { imageTable: table, imageCol: col, imageLigne: numero } = img.dataset;
      const contenu = await CACHE.get(cle(table, col, Number(numero)));
      if (contenu) img.src = contenu;
      else introuvable(img);
    }));
  }

  /* ── 5. Réglage en vigueur, collage depuis un widget ───────── */
  /*
   * Le réglage est gardé dans les options du widget (grist.setOption), sous
   * l'une de trois formes :
   *   null  : rien de réglé : la table « Images » du document sert d'office,
   *           si elle existe (c'est le cas ordinaire, sans passer par ⚙) ;
   *   false : « Aucune » choisi exprès dans ⚙ : collage désactivé ;
   *   { table, colContenu, colSource } : la table choisie dans ⚙.
   * Toute la logique est ici : la Page, la Galerie, les Interactions et le
   * Kanban se comportent donc de la même façon.
   */

  // Table des images utilisée d'office quand rien n'est réglé
  const TABLE_PAR_DEFAUT = 'Images';
  const CONSEIL_CREER = `créez une table « ${TABLE_PAR_DEFAUT} » avec deux colonnes Texte, « Contenu » et « Source »`;

  /** Option lue dans le document → null, false ou un réglage bien formé. */
  function lireOption(r) {
    if (r === false) return false;
    if (!reglageValide(r)) return null;
    return { table: r.table, colContenu: r.colContenu, colSource: r.colSource || null };
  }

  /** Colonne dont l'identifiant ou le libellé fait partie de `noms` (en minuscules). */
  const colonneNommee = (colonnes, noms) => colonnes.find(c => noms.includes(c.colId.toLowerCase()) || noms.includes(String(c.libelle).toLowerCase()));

  /**
   * Réglage proposé d'office pour une table : contenu = colonne « Contenu »
   * (ou « Image ») sinon la première colonne Texte qui n'est pas « Source » ;
   * source = colonne « Source » si elle existe. null si la table ne convient pas.
   */
  function reglageParDefaut(doc, table) {
    const t = tablesPossibles(doc).find(x => x.table === table);
    if (!t) return null;
    const source = colonneNommee(t.colonnesTexte, ['source']);
    const contenu = colonneNommee(t.colonnesTexte, ['contenu', 'image', 'images'])
      || t.colonnesTexte.find(c => c !== source) || t.colonnesTexte[0];
    return { table, colContenu: contenu.colId, colSource: source && source !== contenu ? source.colId : null };
  }

  /**
   * Réglage en vigueur : celui de ⚙ ; à défaut, la table « Images » du
   * document si elle existe ; null si le collage est désactivé ou impossible.
   */
  function reglageEnVigueur(option, doc) {
    if (option === false) return null;
    return option || reglageParDefaut(doc, TABLE_PAR_DEFAUT);
  }

  /**
   * Collage depuis un widget : vérifie le réglage (message clair sinon),
   * puis Images.coller. À passer à Fiche.champMarkdown :
   *   { images: (fichier) => Images.collerPour(fichier, option, doc, 'Taches #12') }
   */
  async function collerPour(fichier, option, doc, source) {
    const reglage = reglageEnVigueur(option, doc);
    if (!reglage) {
      throw erreur(option === false
        ? 'Le collage d\'images est désactivé dans ⚙ (onglet « Images »).'
        : `Pour coller une image, ${CONSEIL_CREER}, ou choisissez une autre table dans ⚙ (onglet « Images »).`);
    }
    const raison = probleme(reglage, doc);
    if (raison) {
      throw erreur(`Pour coller une image, revoyez la table des images dans ⚙ (onglet « Images ») : ${raison}.`);
    }
    return coller(fichier, reglage, source);
  }

  /* ── 6. Onglet « Images » de la fenêtre ⚙ ──────────────────── */
  /*
   * Trois listes : la table (parmi celles qui ont une colonne Texte), la
   * colonne du contenu, et une autre colonne texte facultative pour la
   * source. Aucun nom n'est imposé : une colonne nommée « Contenu » (ou
   * « Image ») et une colonne « Source » sont proposées d'office.
   *
   * Utilisation dans un widget :
   *   const ONGLET_IMAGES = Images.creerOnglet({
   *     doc: () => ETAT.doc,                      // structure du document
   *     surChangement: () => FENETRE.majEtats(),  // redessine l'état de l'onglet
   *   });
   *   Fenetre.creer({ onglets: [ …, { id: 'images', libelle: 'Images',
   *     contenu: ONGLET_IMAGES.contenu, etat: ONGLET_IMAGES.etat } ] });
   *   à l'ouverture de ⚙ : ONGLET_IMAGES.charger(ETAT.images);
   *   à « Appliquer »    : ETAT.images = ONGLET_IMAGES.valeur();
   *                        grist.setOption('images', ETAT.images);
   * Les noms de tables et de colonnes sont posés en texte, jamais en HTML.
   */
  function creerOnglet({ doc, surChangement = () => {} }) {
    const SANS_TABLE = '';   // valeur de l'option « aucune table »
    // Réglage en cours de modification ; aucuneChoisie : « Aucune » choisi
    // exprès (collage désactivé, retenu) plutôt que rien de réglé
    let brouillon = null;
    let aucuneChoisie = false;

    const element = (balise, classe, texte) => {
      const e = document.createElement(balise);
      if (classe) e.className = classe;
      if (texte) e.textContent = texte;
      return e;
    };
    const contenu = element('section', 'reglages-images-onglet');
    const titre = element('h3', 'config-etape', 'Images collées dans le texte');
    const intro = element('p', 'config-aide',
      'Une image collée (Ctrl + V) ou glissée dans un texte est réduite, puis rangée dans une '
      + 'table des images : une ligne par image, dans une colonne Texte (et, si vous voulez, une '
      + 'autre colonne texte qui dira d\'où vient l\'image). Le texte ne garde qu\'un renvoi court '
      + 'vers cette ligne. Une même table peut servir à tous les widgets du document.');
    const grille = element('div', 'reglage-images');
    const liste = (id, libelle) => {
      const l = element('label', '', libelle);
      l.htmlFor = id;
      const s = element('select');
      s.id = id;
      grille.append(l, s);
      return s;
    };
    const choixTable = liste('images-table', 'Table des images');
    const choixContenu = liste('images-contenu', 'Colonne du contenu (Texte)');
    const choixSource = liste('images-source', 'Colonne « source » (facultatif)');
    const aide = element('p', 'config-aide');
    aide.id = 'images-aide';
    contenu.append(titre, intro, grille, aide);

    function dessiner() {
      const d = doc();
      const possibles = tablesPossibles(d);
      // Une table réglée mais disparue (ou sans colonne Texte) reste affichée,
      // signalée, pour que l'on comprenne pourquoi le collage échoue.
      const raison = brouillon ? probleme(brouillon, d) : '';
      choixTable.replaceChildren(new Option('Aucune : pas de collage d\'images', SANS_TABLE));
      possibles.forEach(t => choixTable.appendChild(new Option(t.table, t.table)));
      if (brouillon && !possibles.some(t => t.table === brouillon.table)) {
        choixTable.appendChild(new Option(`⚠️ ${brouillon.table} (introuvable)`, brouillon.table));
      }
      choixTable.value = brouillon ? brouillon.table : SANS_TABLE;

      const t = brouillon && possibles.find(x => x.table === brouillon.table);
      choixContenu.replaceChildren(...(t ? t.colonnesTexte.map(c => new Option(c.libelle, c.colId)) : []));
      choixContenu.disabled = !t;
      if (t) choixContenu.value = brouillon.colContenu;

      // La source ne peut pas être la colonne du contenu
      choixSource.replaceChildren(new Option('Aucune', ''),
        ...(t ? t.colonnesTexte.filter(c => c.colId !== brouillon.colContenu).map(c => new Option(c.libelle, c.colId)) : []));
      choixSource.disabled = !t;
      choixSource.value = (t && brouillon.colSource) || '';

      if (raison) {
        aide.textContent = `⚠️ Réglage à revoir : ${raison}.`;
      } else if (brouillon) {
        aide.textContent = `Chaque image collée ajoutera une ligne dans « ${brouillon.table} ». `
          + 'Prenez une table réservée aux images : son contenu est long et illisible à l\'œil.';
      } else if (aucuneChoisie) {
        aide.textContent = 'Collage d\'images désactivé. Choisissez une table pour le permettre.';
      } else {
        aide.textContent = `⚠️ Le document n'a pas de table « ${TABLE_PAR_DEFAUT} ». Créez-la dans Grist avec `
          + 'deux colonnes Texte, « Contenu » et « Source » : elle sera utilisée d\'office (rouvrez ensuite ⚙). '
          + 'Ou choisissez une autre table ci-dessus.';
      }
      surChangement();
    }

    choixTable.addEventListener('change', () => {
      aucuneChoisie = choixTable.value === SANS_TABLE;
      brouillon = aucuneChoisie ? null : reglageParDefaut(doc(), choixTable.value);
      dessiner();
    });
    choixContenu.addEventListener('change', () => {
      if (brouillon) {
        brouillon.colContenu = choixContenu.value;
        if (brouillon.colSource === choixContenu.value) brouillon.colSource = null;
      }
      dessiner();
    });
    choixSource.addEventListener('change', () => {
      if (brouillon) brouillon.colSource = choixSource.value || null;
      dessiner();
    });

    return {
      contenu,
      /** À l'ouverture de ⚙ : repart de l'option enregistrée (null, false ou réglage). */
      charger(option) {
        aucuneChoisie = option === false;
        // Rien de réglé : la table « Images » est proposée d'office, si elle existe
        brouillon = option ? { ...option } : (aucuneChoisie ? null : reglageParDefaut(doc(), TABLE_PAR_DEFAUT));
        dessiner();
      },
      /** Option à enregistrer : le réglage, false (« Aucune » choisi exprès) ou null. */
      valeur() {
        return brouillon ? { ...brouillon } : (aucuneChoisie ? false : null);
      },
      /** État de l'onglet pour la fenêtre : facultatif, donc jamais bloquant. */
      etat() {
        if (!brouillon) {
          return { etat: 'info', aide: aucuneChoisie ? 'Collage d\'images désactivé' : `Pas de table « ${TABLE_PAR_DEFAUT} » : collage d'images impossible` };
        }
        const raison = probleme(brouillon, doc());
        return raison
          ? { etat: 'alerte', aide: `Réglage à revoir : ${raison}` }
          : { etat: 'ok', aide: `Images rangées dans la table « ${brouillon.table} »` };
      },
    };
  }

  // Seul objet rendu visible au reste de la page. (Le collage lui-même, dans
  // la saisie, est géré par le champ Markdown de fiche.js.)
  window.Images = {
    SEUILS, TABLE_PAR_DEFAUT,
    versDataUrl, enregistrer, coller,
    reglageValide, tablesPossibles, probleme,
    lireOption, reglageParDefaut, reglageEnVigueur, collerPour, creerOnglet,
    remplir,
  };
})();
