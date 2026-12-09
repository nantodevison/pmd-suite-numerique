// Images collées dans le texte (#312), 1/3 : affichage des « piece:N »
// (jeton en lecture seule, image introuvable), nettoyage, onglet ⚙
// « Images », table des images disparue.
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

  // ── 1. Affichage d'un texte qui contient des images ──────────────
  // Adresse posée par Images.remplir, vérifiée tout de suite : le faux
  // serveur n'existant pas, l'image échoue très vite ensuite.
  const essai = document.createElement('div');
  essai.innerHTML = Fiche.markdownVersHtml('![schéma](piece:12)');
  await Images.remplir(essai);
  let img = essai.querySelector('img');
  ok('affichage : image du document, sans « piece: » dans l\'adresse', img?.dataset.piece === '12' && img.classList.contains('md-image'),
    essai.innerHTML);
  ok('affichage : adresse de téléchargement avec jeton', (img?.getAttribute('src') || '').startsWith(
    'https://grist.invalid/api/docs/doc-de-test/attachments/12/download?auth=jeton-lecture-'), img?.getAttribute('src'));
  ok('affichage : jeton demandé en lecture seule', FAUX_GRIST.jetons.length > 0 && FAUX_GRIST.jetons.every(j => j.readOnly === true),
    JSON.stringify(FAUX_GRIST.jetons));
  ok('affichage : légende gardée', img?.getAttribute('alt') === 'schéma');
  // Dans la page : l'image échoue, est retentée avec un jeton neuf, puis remplacée
  FAUX_GRIST.modifier(2, { Presentation: 'Avant\n\n![schéma](piece:12)\n\nAprès' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  await attendreQue(() => $('.page .md-image-introuvable'));
  ok('image qui ne se charge pas : retentée avec un jeton neuf', FAUX_GRIST.jetons.length >= 2, JSON.stringify(FAUX_GRIST.jetons));
  ok('image qui ne se charge pas : « 🖼 [image introuvable] »', $('.page .md-image-introuvable')?.textContent === '🖼 [image introuvable]'
    && !$('.page .fiche-md-rendu img'), $('.page .fiche-md-rendu')?.innerHTML);
  ok('affichage : le jeton n\'est jamais dans le texte', !FAUX_GRIST.records.find(r => r.id === 2).Presentation.includes('jeton'));

  // ── 2. Nettoyage : seule la forme exacte « piece:N » passe ─────────
  const html = Fiche.markdownVersHtml('![a](piece:abc) ![b](piece:12/../x) ![c](piece:7)'
    + ' <img src="piece:5" onerror="window.PIEGE_IMG=1"> <img src="https://ailleurs.example/x.png">');
  const zone = document.createElement('div');
  zone.innerHTML = html;
  const pieces = [...zone.querySelectorAll('img')].map(i => i.dataset.piece);
  ok('nettoyage : « piece:7 » et « piece:5 » gardées, rien d\'autre', JSON.stringify(pieces) === '["7","5"]', html);
  ok('nettoyage : formes approchantes et image externe masquées', (html.match(/image externe masquée/g) || []).length === 3, html);
  ok('nettoyage : aucun attribut onerror', !/onerror/i.test(html), html);
  await Banc.attendre(100);
  ok('nettoyage : rien d\'exécuté', window.PIEGE_IMG === undefined);
  ok('texte brut (aperçu des cartes) : image sans texte parasite', Fiche.markdownVersTexte('Avant ![x](piece:3) après') === 'Avant après',
    Fiche.markdownVersTexte('Avant ![x](piece:3) après'));

  // ── 3. Onglet ⚙ « Images » ────────────────────────────────────────
  $('#bouton-reglages').click();
  const ongletImages = $$('.fenetre-onglets button').find(b => b.textContent.includes('Images'));
  ok('⚙ : onglet « Images »', Boolean(ongletImages));
  ok('⚙ : sans réglage, onglet en « info », pas en alerte', ongletImages?.dataset.etat === 'info', ongletImages?.dataset.etat);
  ongletImages.click();
  const choixTable = $('#images-table');
  ok('⚙ : tables proposées = aucune, puis celles qui ont une colonne Pièces jointes',
    JSON.stringify([...choixTable.options].map(o => o.value)) === '["","Images"]', [...choixTable.options].map(o => o.textContent).join(' | '));
  ok('⚙ : colonnes grisées sans table', $('#images-pieces').disabled && $('#images-source').disabled);
  choixTable.value = 'Images';
  choixTable.dispatchEvent(new Event('change', { bubbles: true }));
  ok('⚙ : colonne des pièces jointes proposée d\'office', $('#images-pieces').value === 'Fichier');
  ok('⚙ : colonne « Source » proposée d\'office', $('#images-source').value === 'Source');
  ok('⚙ : colonnes texte proposées pour la source', [...$('#images-source').options].map(o => o.value).join(',') === ',Source,Remarque');
  await Banc.attendre(50);
  ok('⚙ : onglet « Images » en ✓', ongletImages.dataset.etat === 'ok', ongletImages.dataset.etat);
  const appliquer = () => $$('.fenetre-pied button').find(b => b.textContent.includes('Appliquer')).click();
  appliquer();
  await Banc.attendre(100);
  ok('⚙ : réglage enregistré dans les options du widget', JSON.stringify(FAUX_GRIST.options.images) === JSON.stringify(REGLAGE),
    JSON.stringify(FAUX_GRIST.options.images));
  ok('⚙ : critères gardés', JSON.stringify(FAUX_GRIST.options.criteres) === '[{"col":"id","valeur":2}]');

  // ── 11. Table des images disparue ────────────────────────────────
  await relancer({ criteres: [{ col: 'id', valeur: 2 }], images: { table: 'Absente', colPieces: 'Fichier', colSource: null } });
  passerEnSaisie();
  const avantEnvois = FAUX_GRIST.envois.length;
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await Banc.attendre(200);
  ok('table disparue : collage refusé, raison donnée', alerte().textContent.includes('Absente') && FAUX_GRIST.envois.length === avantEnvois,
    alerte().textContent);
  $('#bouton-reglages').click();
  const onglet = $$('.fenetre-onglets button').find(b => b.textContent.includes('Images'));
  onglet.click();
  ok('table disparue : signalée dans ⚙', [...$('#images-table').options].some(o => o.textContent.includes('Absente (introuvable)'))
    && $('#images-aide').textContent.includes('Réglage à revoir'), $('#images-aide').textContent);
  $$('.fenetre-pied button').find(b => b.textContent.includes('Annuler')).click();
  remettre();
  clearInterval(battement);
});
