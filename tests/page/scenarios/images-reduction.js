// Images collées dans le texte (#312), 3/3 : préparation des images avant
// envoi (réduction, JPEG redessiné, GIF, formats et poids refusés).
// Les fichiers sont dessinés ici même : aucune image réelle. Banc d'essai
// découpé en trois scénarios : chacun dispose du même budget de temps.
Banc.lancer(async () => {
  const { ok, $, $$ } = Banc;
  // Battement de cœur. Le banc fait tourner le navigateur en temps
  // « virtuel » : pendant une attente, son horloge saute au prochain
  // minuteur. Le décodage d'une image se fait hors de la page ; sans
  // minuteur proche, l'horloge sautait de 10 s d'un coup et le budget du
  // banc était épuisé avant la fin. Ce minuteur la fait avancer à petits pas
  // (4 ms : à 20 ms, le scénario dépassait encore le budget une fois sur deux).
  const battement = setInterval(() => {}, 4);
  const relancer = async (options) => { ETAT.criteres = null; ETAT.reglagesProposes = true; await Banc.demarrer(options); };
  const visible = (el) => Boolean(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const REGLAGE = { table: 'Images', colPieces: 'Fichier', colSource: 'Source' };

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

  /** Colle des fichiers (et éventuellement du texte) dans la saisie. */
  const coller = (fichiers, texte = '') => {
    const zone = $('.page .fiche-md-saisie');
    const dt = new DataTransfer();
    fichiers.forEach(f => dt.items.add(f));
    if (texte) dt.setData('text/plain', texte);
    const e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    zone.dispatchEvent(e);
    return e;
  };
  const passerEnSaisie = () => {
    if (!$('.page .fiche-md').classList.contains('en-saisie')) $('.page .fiche-md-onglet-saisie').click();
  };
  const saisie = () => $('.page .fiche-md-saisie');
  const alerte = () => $('.page .fiche-md-alerte');
  const remettre = () => { Banc.repondre(true); if (!$('#barre-sauver').hidden) $('#bouton-annuler').click(); };
  /** Attend que `condition()` soit vraie (au plus `max` ms) : un envoi dure plus ou moins longtemps. */
  const attendreQue = async (condition, max = 5000) => {
    for (let t = 0; t < max && !condition(); t += 50) await Banc.attendre(50);
  };

  // ── 7. Réduction des images ──────────────────────────────────────
  // Le navigateur sans affichage n'encode pas les grands canevas : on abaisse
  // les seuils (1600 px → 100 px) et l'on vérifie les mêmes règles en petit.
  ok('seuils réels : 1600 px et 1 Mo', Images.SEUILS.cote === 1600 && Images.SEUILS.octets === 1024 * 1024);
  Images.SEUILS.cote = 100;
  const dimensions = async (blob) => { const b = await createImageBitmap(blob); const d = [b.width, b.height]; b.close(); return d; };
  let r = await Images.preparer(await dessiner(200, 80, 'image/png', 'grande.png'));
  let d = await dimensions(r.blob);
  ok('grande capture : réduite au seuil, restée en PNG', d[0] === 100 && d[1] === 40 && r.blob.type === 'image/png' && r.nom === 'grande.png',
    `${d} ${r.blob.type} ${r.nom}`);
  const petite = await dessiner(60, 40, 'image/png', 'petite.png');
  r = await Images.preparer(petite);
  ok('petite capture : envoyée telle quelle', r.blob === petite);
  const photo = await dessiner(60, 40, 'image/jpeg', 'photo.jpg');
  r = await Images.preparer(photo);
  ok('JPEG même petit : redessiné (métadonnées effacées)', r.blob !== photo && r.blob.type === 'image/jpeg' && r.nom === 'photo.jpg');
  r = await Images.preparer(await dessiner(150, 120, 'image/jpeg', 'grande-photo.jpeg'));
  d = await dimensions(r.blob);
  ok('grande photo : réduite au seuil, en JPEG', d[0] === 100 && d[1] === 80 && r.blob.type === 'image/jpeg' && r.nom === 'grande-photo.jpg',
    `${d} ${r.nom}`);
  // Image trop lourde, même réduite : seuil de poids abaissé à 50 octets
  Images.SEUILS.octets = 50;
  let message = '';
  try { await Images.preparer(await dessiner(150, 120, 'image/webp', 'lourde.webp')); } catch (err) { message = err.message; }
  ok('trop lourde même réduite : refusée, message', message.includes('trop lourde, même réduite'), message);
  Images.SEUILS.cote = 1600;
  Images.SEUILS.octets = 1024 * 1024;
  const petitGif = fichierBrut(2000, 'image/gif', 'anim.gif');
  r = await Images.preparer(petitGif);
  ok('petit GIF : envoyé tel quel', r.blob === petitGif);
  const refus = async (fichier) => { try { await Images.preparer(fichier); return ''; } catch (err) { return err.message; } };
  message = await refus(fichierBrut(1100 * 1024, 'image/gif', 'lourd.gif'));
  ok('GIF de plus de 1 Mo : refusé, message', message.includes('GIF trop lourd'), message);
  message = await refus(fichierBrut(100, 'image/bmp', 'ancien.bmp'));
  ok('format non accepté : refusé, message', message.includes('Format non accepté'), message);
  message = await refus(fichierBrut(100, 'image/png', 'abime.png'));
  ok('fichier abîmé : refusé, message', message.includes('illisible'), message);
  clearInterval(battement);
});
