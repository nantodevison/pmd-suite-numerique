// Images collées dans le texte (#312), 2/3 : collage et glisser-déposer
// (envoi, ancrage dans la table Images, texte « piece:N »), refus du
// serveur et de l'ancrage, réglage sans changer de ligne.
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

  const appliquer = () => $$('.fenetre-pied button').find(b => b.textContent.includes('Appliquer')).click();

  // ── 4. Collage sans réglage ──────────────────────────────────────
  FAUX_GRIST.modifier(2, { Presentation: '' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  ok('aide-mémoire : ligne « Image » (Ctrl + V)', $('.page .fiche-md-memo').textContent.includes('Ctrl + V'));
  passerEnSaisie();
  let avantEnvois = FAUX_GRIST.envois.length;
  let e = coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await Banc.attendre(200);
  ok('sans réglage : collage refusé, message', e.defaultPrevented && visible(alerte()) && alerte().textContent.includes('onglet « Images »'),
    alerte()?.textContent);
  ok('sans réglage : rien envoyé, aucune marque restée', FAUX_GRIST.envois.length === avantEnvois && saisie().value === '', saisie().value);

  // ── 5. Collage d'une petite capture ──────────────────────────────
  await relancer({ criteres: [{ col: 'id', valeur: 2 }], images: REGLAGE });
  passerEnSaisie();
  saisie().value = 'Début  fin';
  saisie().dispatchEvent(new Event('input'));
  saisie().setSelectionRange(6, 6);
  avantEnvois = FAUX_GRIST.envois.length;
  let avantJetons = FAUX_GRIST.jetons.length;
  let avantActions = FAUX_GRIST.actions.length;
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  ok('pendant l\'envoi : marque à l\'endroit du curseur', saisie().value.startsWith('Début ⏳[envoi de l\'image'), saisie().value);
  await attendreQue(() => !saisie().value.includes('⏳'));
  const envoi = FAUX_GRIST.envois[avantEnvois];
  ok('petite capture : envoyée telle quelle (PNG, même nom)', envoi?.type === 'image/png' && envoi?.nom === 'capture.png', JSON.stringify(envoi));
  ok('envoi : jeton d\'écriture demandé juste avant', FAUX_GRIST.jetons.slice(avantJetons).some(j => j.readOnly === false)
    && envoi?.jeton.startsWith('jeton-ecriture-'), JSON.stringify(FAUX_GRIST.jetons.slice(avantJetons)));
  ok('ancrage : une ligne dans Images (pièce jointe et source)', JSON.stringify(Banc.actionsDepuis(avantActions)) === JSON.stringify(
    [['AddRecord', 'Images', null, { Fichier: ['L', 41 + FAUX_GRIST.envois.length], Source: 'Projets #2' }]]),
  JSON.stringify(Banc.actionsDepuis(avantActions)));
  ok('texte : « ![image](piece:N) » à la place de la marque', saisie().value === `Début ![image](piece:${41 + FAUX_GRIST.envois.length}) fin`,
    saisie().value);
  ok('texte : modifié, barre de sauvegarde visible', !$('#barre-sauver').hidden);
  ok('texte : le jeton n\'y est pas', !saisie().value.includes('jeton'));
  // Sauvegarde : seul le texte de la ligne est écrit
  avantActions = FAUX_GRIST.actions.length;
  $('#bouton-sauver').click();
  await Banc.attendre(300);
  ok('sauvegarde : texte avec le renvoi à l\'image', (Banc.actionsDepuis(avantActions)[0]?.[3]?.Presentation || '').includes('](piece:'),
    JSON.stringify(Banc.actionsDepuis(avantActions)));
  ok('aperçu après sauvegarde : image du document', Boolean($('.page .fiche-md-rendu img[data-piece], .page .md-image-introuvable')));

  // ── 6. Collage avec du texte : c'est le texte qui est collé ────────
  passerEnSaisie();
  avantEnvois = FAUX_GRIST.envois.length;
  e = coller([await dessiner(40, 30, 'image/png', 'image.png')], 'Un paragraphe copié depuis Word');
  await Banc.attendre(200);
  ok('presse-papiers avec texte : collage normal, aucune image envoyée', !e.defaultPrevented && FAUX_GRIST.envois.length === avantEnvois);

  // ── 8. Refus du serveur et de l'ancrage ──────────────────────────
  passerEnSaisie();
  saisie().value = '';
  saisie().dispatchEvent(new Event('input'));
  FAUX_GRIST.envoiRefuse = 403;
  avantActions = FAUX_GRIST.actions.length;
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await attendreQue(() => !saisie().value.includes('⏳'));
  ok('envoi refusé (403) : message, marque retirée, rien ancré', alerte().textContent.includes('403') && saisie().value === ''
    && Banc.actionsDepuis(avantActions).length === 0, `${alerte().textContent} / ${saisie().value}`);
  FAUX_GRIST.envoiRefuse = 413;
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await attendreQue(() => !saisie().value.includes('⏳'));
  ok('envoi refusé (413) : « trop lourde »', alerte().textContent.includes('trop lourde'), alerte().textContent);
  FAUX_GRIST.envoiRefuse = 0;
  FAUX_GRIST.ancrageRefuse = true;
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await attendreQue(() => !saisie().value.includes('⏳'));
  ok('ancrage refusé : message, marque retirée', alerte().textContent.includes('pas enregistrée') && saisie().value === '',
    alerte().textContent);
  FAUX_GRIST.ancrageRefuse = false;
  coller([fichierBrut(100, 'image/heic', 'photo.heic')]);
  await Banc.attendre(200);
  ok('format non accepté au collage : message', alerte().textContent.includes('Format non accepté'), alerte().textContent);

  // ── 9. Glisser-déposer ───────────────────────────────────────────
  avantEnvois = FAUX_GRIST.envois.length;
  const dt = new DataTransfer();
  dt.items.add(await dessiner(40, 30, 'image/webp', 'glissee.webp'));
  const depot = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
  saisie().dispatchEvent(depot);
  await attendreQue(() => /piece:/.test(saisie().value));
  ok('glisser-déposer : image envoyée et insérée', depot.defaultPrevented && FAUX_GRIST.envois.length === avantEnvois + 1
    && /!\[image\]\(piece:\d+\)/.test(saisie().value), saisie().value);
  ok('glisser-déposer : message d\'erreur précédent effacé', alerte().hidden);

  // ── 10. Régler les images sans changer de ligne : saisie gardée ────
  const enCours = saisie().value;
  $('#bouton-reglages').click();
  const nb = Banc.confirmations.length;
  appliquer();
  await Banc.attendre(100);
  ok('⚙ sans changer de ligne : aucune question, saisie gardée', Banc.confirmations.length === nb && saisie().value === enCours
    && !$('#barre-sauver').hidden);
  remettre();
  clearInterval(battement);
});
