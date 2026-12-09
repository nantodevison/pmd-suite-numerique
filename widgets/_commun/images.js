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

  // Seul objet rendu visible au reste de la page. (Le collage lui-même, dans
  // la saisie, est géré par le champ Markdown de fiche.js.)
  window.Images = {
    SEUILS,
    versDataUrl, enregistrer, coller,
    reglageValide, tablesPossibles, probleme,
    remplir,
  };
})();
