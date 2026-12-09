/* ══════════════════════════════════════════════════════════════
   IMAGES — images collées dans un texte Markdown (#312)
   ══════════════════════════════════════════════════════════════

   On colle (Ctrl + V) ou l'on glisse une image dans la saisie d'un champ
   Markdown (fiche.js). Elle devient une PIÈCE JOINTE du document Grist, et
   le texte ne garde qu'un renvoi court :

       ![image](piece:12)        12 = numéro de la pièce jointe

   POURQUOI DES PIÈCES JOINTES ? L'image reste dans le document : mêmes
   droits que lui, rien de public, aucun secret à porter dans le widget.
   (Écartés : base64 dans le texte, trop lourd ; dépôt GitHub, public ;
   Fichiers de la Suite, droits distincts. Voir la carte #312.)

   POURQUOI UNE TABLE « IMAGES » ? Grist efface, après un délai, toute pièce
   jointe qu'aucune cellule ne cite. Chaque image collée ajoute donc une
   ligne dans une table choisie dans ⚙ (une colonne « Pièces jointes », et
   si l'on veut une colonne texte « Source », par exemple « Projets2 #15 »,
   pour faire le ménage plus tard). Le texte, lui, ne cite que le numéro de
   la pièce jointe : l'affichage ne dépend pas de cette table.

   ÉTAPES D'UN COLLAGE (Images.coller) :
     1. preparer : format vérifié, image réduite si besoin (voir plus bas) ;
     2. envoyer  : POST <document>/attachments avec un jeton d'ÉCRITURE
                   demandé à Grist juste avant, jamais gardé ni journalisé ;
     3. ancrer   : une ligne ajoutée dans la table des images.

   AFFICHAGE (Images.remplir) : fiche.js laisse les images « piece:N » sans
   adresse (attribut data-piece). Images.remplir leur donne l'adresse de
   téléchargement, avec un jeton en LECTURE SEULE, comme la couverture des
   cartes de la Galerie. Le jeton n'est jamais écrit dans le texte.

   Rien ici ne connaît un nom de table ou de colonne : le widget passe le
   réglage { table, colPieces, colSource } choisi dans sa fenêtre ⚙.
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // Formats acceptés (type annoncé par le navigateur)
  const TYPES_ACCEPTES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
  // Seuils de réduction. Rangés dans un objet pour que le banc d'essai puisse
  // les abaisser (il ne sait pas encoder de grandes images) ; le widget ne
  // les change jamais.
  const SEUILS = {
    octets: 1024 * 1024,   // 1 Mo par image, après réduction
    cote: 1600,            // plus grand côté, en pixels
  };
  const QUALITE_JPEG = 0.85;
  const MARGE_JETON_MS = 60 * 1000;    // jeton renouvelé s'il lui reste moins d'une minute

  /** Message lisible par l'utilisateur (affiché tel quel par fiche.js). */
  function erreur(message) { return new Error(message); }

  const enMo = (octets) => (octets / 1024 / 1024).toFixed(1).replace('.', ',') + ' Mo';

  /* ── 1. Préparer l'image ───────────────────────────────────── */

  /*
   * Règles (décidées en cadrant #312) :
   *   - GIF : envoyé tel quel s'il fait moins de 1 Mo, refusé sinon
   *     (le redessiner lui ferait perdre son animation) ;
   *   - JPEG : toujours redessiné, même petit, pour effacer ses métadonnées
   *     (un téléphone y écrit la position GPS de la prise de vue) ;
   *   - PNG ou WebP de moins de 1 Mo et de 1600 px au plus : tel quel (une
   *     capture d'écran garde un texte net) ;
   *   - sinon : réduit à 1600 px sur le grand côté ; en PNG s'il passe alors
   *     sous 1 Mo, en JPEG (qualité 85 %, fond blanc) sinon ;
   *   - encore plus de 1 Mo : refusé, avec un message.
   * Renvoie { blob, nom }.
   */
  async function preparer(fichier) {
    const type = fichier.type;
    if (!TYPES_ACCEPTES.includes(type)) {
      throw erreur('Format non accepté' + (type ? ` (${type})` : '') + ' : PNG, JPEG, GIF ou WebP seulement.');
    }
    const nom = fichier.name || 'image';
    if (type === 'image/gif') {
      if (fichier.size <= SEUILS.octets) return { blob: fichier, nom };
      throw erreur(`GIF trop lourd (${enMo(fichier.size)}, au plus 1 Mo) : il ne peut pas être réduit sans perdre son animation.`);
    }

    const image = await decoder(fichier);
    const grandCote = Math.max(image.width, image.height);
    if (type !== 'image/jpeg' && fichier.size <= SEUILS.octets && grandCote <= SEUILS.cote) {
      fermer(image);
      return { blob: fichier, nom };
    }

    const echelle = Math.min(1, SEUILS.cote / grandCote);
    const largeur = Math.max(1, Math.round(image.width * echelle));
    const hauteur = Math.max(1, Math.round(image.height * echelle));
    const base = nom.replace(/\.[^.]*$/, '') || 'image';

    // Un PNG ou un WebP réduit reste en PNG s'il tient sous la limite
    if (type !== 'image/jpeg') {
      const png = await redessiner(image, largeur, hauteur, 'image/png');
      if (png.size <= SEUILS.octets) { fermer(image); return { blob: png, nom: base + '.png' }; }
    }
    const jpeg = await redessiner(image, largeur, hauteur, 'image/jpeg');
    fermer(image);
    if (jpeg.size > SEUILS.octets) {
      throw erreur(`Image trop lourde, même réduite (${enMo(jpeg.size)}, au plus 1 Mo).`);
    }
    return { blob: jpeg, nom: base + '.jpg' };
  }

  /** Décode le fichier en image dessinable (refus clair si le fichier est abîmé). */
  async function decoder(fichier) {
    try {
      return await createImageBitmap(fichier);
    } catch (err) {
      throw erreur('Image illisible : le fichier est peut-être abîmé.');
    }
  }

  function fermer(image) { if (image && image.close) image.close(); }

  /**
   * Redessine l'image à la taille voulue sur un canevas, puis l'enregistre
   * au format `type`. En JPEG, la transparence n'existe pas : fond blanc
   * (sinon elle deviendrait noire).
   */
  function redessiner(image, largeur, hauteur, type) {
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
        type, type === 'image/jpeg' ? QUALITE_JPEG : undefined);
    });
  }

  /* ── 2. Envoyer la pièce jointe ────────────────────────────── */

  /**
   * Envoie l'image au document Grist ; renvoie le numéro de la pièce jointe.
   * Le jeton d'écriture est demandé juste avant (il ne vit que quelques
   * minutes) et n'est gardé nulle part.
   */
  async function envoyer(blob, nom) {
    let acces;
    try {
      acces = await grist.docApi.getAccessToken({ readOnly: false });
    } catch (err) {
      throw erreur('Grist refuse l\'accès au document : vérifiez que le widget a l\'« accès complet ».');
    }
    const formulaire = new FormData();
    formulaire.append('upload', blob, nom);
    const adresse = `${String(acces.baseUrl).replace(/\/+$/, '')}/attachments?auth=${encodeURIComponent(acces.token)}`;
    let reponse;
    try {
      reponse = await fetch(adresse, { method: 'POST', body: formulaire });
    } catch (err) {
      // Requête bloquée avant toute réponse lisible : réseau, ou serveur qui
      // n'autorise pas les envois venant d'un widget (CORS)
      console.error('Images – envoi impossible :', err);
      throw erreur('Envoi de l\'image impossible (réseau, ou envoi refusé par le serveur Grist).');
    }
    if (!reponse.ok) {
      console.error('Images – envoi refusé :', reponse.status, reponse.statusText);
      if (reponse.status === 413) throw erreur('Image refusée par le serveur Grist : trop lourde.');
      if (reponse.status === 401 || reponse.status === 403) {
        throw erreur(`Envoi refusé par le serveur Grist (${reponse.status} : droits ou pare-feu).`);
      }
      throw erreur(`Envoi refusé par le serveur Grist (erreur ${reponse.status}).`);
    }
    const numeros = await reponse.json().catch(() => null);
    const numero = Array.isArray(numeros) ? numeros[0] : null;
    if (!Number.isInteger(numero) || numero <= 0) {
      throw erreur('Réponse inattendue du serveur Grist après l\'envoi de l\'image.');
    }
    return numero;
  }

  /* ── 3. Ancrer la pièce jointe dans la table des images ─────── */

  /**
   * Ajoute une ligne dans la table des images, pour que Grist ne purge pas
   * la pièce jointe.
   *   reglage : { table, colPieces, colSource } (colSource facultative)
   *   source  : texte qui dit d'où vient l'image (ex. « Projets2 #15 »)
   */
  async function ancrer(reglage, numero, source) {
    const champs = { [reglage.colPieces]: ['L', numero] };
    if (reglage.colSource) champs[reglage.colSource] = source || '';
    try {
      await grist.docApi.applyUserActions([['AddRecord', reglage.table, null, champs]]);
    } catch (err) {
      console.error('Images – ancrage impossible :', err);
      throw erreur(`Image envoyée, mais pas enregistrée dans la table « ${reglage.table} » : `
        + `${err.message || err}. Elle sera effacée par Grist.`);
    }
  }

  /**
   * Les trois étapes d'un collage. Renvoie le numéro de la pièce jointe.
   * En cas de refus, l'erreur porte un message lisible.
   */
  async function coller(fichier, reglage, source) {
    if (!reglageValide(reglage)) {
      throw erreur('Pour coller une image, choisissez d\'abord la table des images dans ⚙.');
    }
    const { blob, nom } = await preparer(fichier);
    const numero = await envoyer(blob, nom);
    await ancrer(reglage, numero, source);
    return numero;
  }

  /* ── 4. Réglage : quelle table, quelles colonnes ? ─────────── */

  /** Un réglage { table, colPieces, colSource? } bien formé ? */
  function reglageValide(r) {
    return Boolean(r) && typeof r.table === 'string' && r.table !== ''
      && typeof r.colPieces === 'string' && r.colPieces !== ''
      && (r.colSource === undefined || r.colSource === null || typeof r.colSource === 'string');
  }

  /**
   * Tables qui peuvent recevoir les images : celles qui ont au moins une
   * colonne « Pièces jointes » modifiable. `doc` : structure lue par
   * Colonnes.lireDocument(). Renvoie [{ table, colonnesPieces, colonnesTexte }].
   */
  function tablesPossibles(doc) {
    if (!doc) return [];
    return doc.tables()
      .map(table => {
        const cols = doc.colonnes(table).filter(c => !c.formule);
        return {
          table,
          colonnesPieces: cols.filter(c => c.typeBase === 'Attachments'),
          colonnesTexte:  cols.filter(c => c.typeBase === 'Text'),
        };
      })
      .filter(t => t.colonnesPieces.length)
      .sort((a, b) => a.table.localeCompare(b.table, 'fr'));
  }

  /**
   * Vérifie un réglage contre la structure du document. Renvoie '' s'il est
   * utilisable, sinon la raison.
   */
  function probleme(reglage, doc) {
    if (!reglageValide(reglage)) return 'aucune table choisie';
    const t = tablesPossibles(doc).find(x => x.table === reglage.table);
    if (!t) return `table « ${reglage.table} » introuvable ou sans colonne Pièces jointes`;
    if (!t.colonnesPieces.some(c => c.colId === reglage.colPieces)) return `colonne « ${reglage.colPieces} » introuvable`;
    if (reglage.colSource && !t.colonnesTexte.some(c => c.colId === reglage.colSource)) {
      return `colonne « ${reglage.colSource} » introuvable`;
    }
    return '';
  }

  /* ── 5. Afficher les images d'un texte ─────────────────────── */

  const JETON = { valeur: null, baseUrl: null, expire: 0, demande: null };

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

  function adresse(numero) {
    return `${JETON.baseUrl}/attachments/${numero}/download?auth=${encodeURIComponent(JETON.valeur)}`;
  }

  /** Remplace une image par « 🖼 [image introuvable] » (texte, jamais du HTML). */
  function introuvable(img) {
    const texte = document.createElement('span');
    texte.className = 'md-image-introuvable';
    texte.textContent = '🖼 [image introuvable]';
    img.replaceWith(texte);
  }

  /**
   * Donne leur adresse aux images « piece:N » d'un rendu (élément de la page).
   * Une image qui ne se charge pas est retentée une fois avec un jeton neuf
   * (l'ancien a pu expirer), puis remplacée par un texte.
   */
  async function remplir(conteneur) {
    const images = [...conteneur.querySelectorAll('img[data-piece]')];
    if (!images.length) return;
    try {
      await jetonLecture(false);
    } catch (err) {
      console.warn('Images – accès aux pièces jointes refusé :', err);
      images.forEach(introuvable);
      return;
    }
    images.forEach((img) => {
      const numero = img.dataset.piece;
      let jetonEssaye = JETON.valeur;
      let reessayee = false;
      img.addEventListener('error', async () => {
        if (reessayee) { introuvable(img); return; }
        reessayee = true;
        try {
          if (JETON.valeur === jetonEssaye) await jetonLecture(true);
          jetonEssaye = JETON.valeur;
          img.src = adresse(numero);
        } catch (err) {
          introuvable(img);
        }
      });
      img.src = adresse(numero);
    });
  }

  // Seul objet rendu visible au reste de la page. (Le collage lui-même, dans
  // la saisie, est géré par le champ Markdown de fiche.js.)
  window.Images = {
    SEUILS,
    preparer, envoyer, ancrer, coller,
    reglageValide, tablesPossibles, probleme,
    remplir,
  };
})();
