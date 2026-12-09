// Images collées dans le texte (#312), 3/3 : préparation des images
// (réduction, JPEG redessiné, GIF, formats et poids refusés) par
// Images.versDataUrl, qui rend l'image en texte « data:image/… ».
// Les fichiers sont dessinés ici même : aucune image réelle. Banc d'essai
// découpé en trois scénarios : chacun dispose du même budget de temps.
Banc.lancer(async () => {
  const { ok } = Banc;
  // Battement de cœur (voir images-collage.js) : fait avancer l'horloge
  // virtuelle du banc à petits pas pendant le décodage des images.
  const battement = setInterval(() => {}, 4);

  /** Dessine une image inventée et la renvoie comme fichier. */
  const dessiner = (largeur, hauteur, type, nom) => new Promise((resolve) => {
    const c = document.createElement('canvas');
    c.width = largeur; c.height = hauteur;
    const ctx = c.getContext('2d');
    const degrade = ctx.createLinearGradient(0, 0, largeur, hauteur);
    degrade.addColorStop(0, '#667eea'); degrade.addColorStop(1, '#fbd38d');
    ctx.fillStyle = degrade;
    ctx.fillRect(0, 0, largeur, hauteur);
    c.toBlob(b => resolve(new File([b], nom, { type })), type, 0.95);
  });
  /** Fichier de `taille` octets quelconques, du type annoncé. */
  const fichierBrut = (taille, type, nom) => new File([new Uint8Array(taille)], nom, { type });
  /** Type et dimensions d'une image en texte « data:image/… ». */
  const examiner = async (url) => {
    const b = await createImageBitmap(await (await fetch(url)).blob());
    const r = { type: url.slice(5, url.indexOf(';')), largeur: b.width, hauteur: b.height };
    b.close();
    return r;
  };
  /** Longueur en base64 d'un fichier gardé tel quel. */
  const longueurTelleQuelle = (fichier) => `data:${fichier.type};base64,`.length + 4 * Math.ceil(fichier.size / 3);
  const refus = async (fichier) => { try { await Images.versDataUrl(fichier); return ''; } catch (err) { return err.message; } };

  ok('seuils réels : photo 800 px, capture 1200 px, 200 Ko', Images.SEUILS.photo === 800 && Images.SEUILS.capture === 1200
    && Images.SEUILS.octets === 200 * 1024);

  // Le navigateur sans affichage n'encode pas les grands canevas : on abaisse
  // les seuils de taille (capture 1200 → 100 px, photo 800 → 80 px) et l'on
  // vérifie les mêmes règles en petit.
  Images.SEUILS.capture = 100;
  Images.SEUILS.photo = 80;
  let r = await examiner(await Images.versDataUrl(await dessiner(200, 80, 'image/png', 'grande.png')));
  ok('grande capture : réduite au seuil, restée en PNG', r.largeur === 100 && r.hauteur === 40 && r.type === 'image/png', JSON.stringify(r));
  const petite = await dessiner(60, 40, 'image/png', 'petite.png');
  let url = await Images.versDataUrl(petite);
  ok('petite capture : gardée telle quelle', url.startsWith('data:image/png;base64,') && url.length === longueurTelleQuelle(petite));
  const photo = await dessiner(60, 40, 'image/jpeg', 'photo.jpg');
  url = await Images.versDataUrl(photo);
  r = await examiner(url);
  ok('JPEG même petit : redessiné (métadonnées effacées)', r.type === 'image/jpeg' && r.largeur === 60
    && url.length !== longueurTelleQuelle(photo), JSON.stringify(r));
  r = await examiner(await Images.versDataUrl(await dessiner(150, 120, 'image/jpeg', 'grande-photo.jpeg')));
  ok('grande photo : réduite au seuil des photos (plus petit), en JPEG', r.largeur === 80 && r.hauteur === 64 && r.type === 'image/jpeg',
    JSON.stringify(r));
  r = await examiner(await Images.versDataUrl(await dessiner(150, 120, 'image/webp', 'grande.webp')));
  ok('grand WebP : réduit, converti en PNG', r.largeur === 100 && r.type === 'image/png', JSON.stringify(r));

  // Image trop lourde, même réduite : seuil de poids abaissé à 50 octets
  Images.SEUILS.octets = 50;
  let message = await refus(await dessiner(150, 120, 'image/webp', 'lourde.webp'));
  ok('trop lourde même réduite : refusée, message', message.includes('trop lourde, même réduite'), message);
  Images.SEUILS.capture = 1200;
  Images.SEUILS.photo = 800;
  Images.SEUILS.octets = 200 * 1024;

  const petitGif = fichierBrut(2000, 'image/gif', 'anim.gif');
  url = await Images.versDataUrl(petitGif);
  ok('petit GIF : gardé tel quel', url.startsWith('data:image/gif;base64,') && url.length === longueurTelleQuelle(petitGif));
  message = await refus(fichierBrut(210 * 1024, 'image/gif', 'lourd.gif'));
  ok('GIF de plus de 200 Ko : refusé, message', message.includes('GIF trop lourd'), message);
  message = await refus(fichierBrut(100, 'image/bmp', 'ancien.bmp'));
  ok('format non accepté : refusé, message', message.includes('Format non accepté'), message);
  message = await refus(fichierBrut(100, 'image/png', 'abime.png'));
  ok('fichier abîmé : refusé, message', message.includes('illisible'), message);
  clearInterval(battement);
});
