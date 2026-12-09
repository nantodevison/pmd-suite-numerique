/* ══════════════════════════════════════════════════════════════
   IMAGES — préparation des images collées dans un texte Markdown (#312)
   ══════════════════════════════════════════════════════════════

   On colle (Ctrl + V) ou l'on glisse une image dans la saisie d'un champ
   Markdown (fiche.js). Ce module la vérifie, la réduit si besoin, puis la
   convertit en texte (« data:image/jpeg;base64,… ») : l'image est ainsi
   rangée DANS le texte de la cellule, comme le reste de la page.

   POURQUOI DANS LE TEXTE ? Le premier choix était d'en faire une pièce
   jointe du document. Mais sur le Grist de la DINUM, l'API d'envoi de
   pièces jointes renvoie une erreur 500 dans tous les cas (constaté le
   2026-12-09 ; version mise de côté sur la branche
   wip/images-pieces-jointes-312). L'image dans le texte ne demande aucun
   envoi : elle a les mêmes droits que le document, rien n'est public.

   LA CONTREPARTIE : le texte grossit. D'où une réduction plus forte qu'une
   pièce jointe (1200 px, environ 200 Ko au plus par image), et une limite
   de poids du texte entier, vérifiée par fiche.js.

   Ce module ne touche pas au texte : c'est fiche.js qui range l'image en
   fin de texte et la cite là où était le curseur (voir champMarkdown).
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // Formats acceptés (type annoncé par le navigateur)
  const TYPES_ACCEPTES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
  // Seuils de réduction. Rangés dans un objet pour que le banc d'essai puisse
  // les abaisser (il ne sait pas encoder de grandes images) ; le widget ne
  // les change jamais.
  const SEUILS = {
    octets: 200 * 1024,   // 200 Ko par image, après réduction
    cote: 1200,           // plus grand côté, en pixels
  };
  // Essais successifs pour faire passer une photo sous la limite :
  // d'abord en baissant la qualité du JPEG, puis en réduisant encore la taille.
  const ESSAIS_JPEG = [
    { echelle: 1, qualite: 0.85 },
    { echelle: 1, qualite: 0.7 },
    { echelle: 0.75, qualite: 0.7 },
    { echelle: 0.5, qualite: 0.7 },
  ];

  /** Message lisible par l'utilisateur (affiché tel quel par fiche.js). */
  function erreur(message) { return new Error(message); }

  const enKo = (octets) => Math.ceil(octets / 1024) + ' Ko';

  /*
   * Règles :
   *   - GIF : gardé tel quel s'il pèse au plus 200 Ko, refusé sinon
   *     (le redessiner lui ferait perdre son animation) ;
   *   - JPEG : toujours redessiné, même petit, pour effacer ses métadonnées
   *     (un téléphone y écrit la position GPS de la prise de vue) ;
   *   - PNG ou WebP d'au plus 200 Ko et 1200 px : tel quel (une capture
   *     d'écran garde un texte net) ;
   *   - sinon : réduit à 1200 px sur le grand côté ; en PNG s'il passe alors
   *     sous la limite, en JPEG sinon (fond blanc, qualité puis taille
   *     baissées jusqu'à passer, voir ESSAIS_JPEG) ;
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
      if (type !== 'image/jpeg' && fichier.size <= SEUILS.octets && grandCote <= SEUILS.cote) {
        return lireEnTexte(fichier);
      }
      const echelle = Math.min(1, SEUILS.cote / grandCote);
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

  // Seul objet rendu visible au reste de la page
  window.Images = { SEUILS, versDataUrl };
})();
