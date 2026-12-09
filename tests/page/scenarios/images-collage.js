// Images collées dans le texte (#312), 2/3 : collage et glisser-déposer
// (marque d'attente, ligne ajoutée dans la table des images, renvoi court
// au curseur), numérotation des légendes, refus, champ sans images.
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
  const REGLAGE = { table: 'Images', colContenu: 'Contenu', colSource: 'Source' };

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
  /** Fichier de `taille` octets quelconques, du type annoncé (jamais décodé). */
  const fichierBrut = (taille, type, nom) => new File([new Uint8Array(taille)], nom, { type });

  /** Colle des fichiers (et éventuellement du texte) dans une zone de saisie. */
  const coller = (fichiers, texte = '', zone = $('.page .fiche-md-saisie')) => {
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
  /** Attend que `condition()` soit vraie (au plus `max` ms) : une préparation dure plus ou moins longtemps. */
  const attendreQue = async (condition, max = 5000) => {
    for (let t = 0; t < max && !condition(); t += 50) await Banc.attendre(50);
  };
  const preparee = () => !saisie().value.includes('⏳');

  // ── 1. Collage désactivé, puis sans réglage ──────────────────────
  FAUX_GRIST.modifier(2, { Presentation: '' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }], images: false });
  ok('aide-mémoire : ligne « Image, capture d\'écran » (Ctrl + V)', $('.page .fiche-md-memo').textContent.includes('Ctrl + V'));
  passerEnSaisie();
  ok('astuce visible en mode Modifier', visible($('.page .fiche-md-astuce')) && $('.page .fiche-md-astuce').textContent.includes('capture d\'écran'));
  let e = coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await attendreQue(preparee);
  ok('« Aucune » choisi dans ⚙ : collage refusé, message', e.defaultPrevented && visible(alerte()) && alerte().textContent.includes('désactivé'),
    alerte()?.textContent);
  ok('« Aucune » : rien enregistré, aucune marque restée', FAUX_GRIST.images.length === 0 && saisie().value === '', saisie().value);
  ok('message d\'alerte affiché : l\'astuce s\'efface', !visible($('.page .fiche-md-astuce')));
  // Rien de réglé : la table « Images » du document sert d'office
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  passerEnSaisie();
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await attendreQue(preparee);
  ok('sans réglage : table « Images » utilisée d\'office', FAUX_GRIST.images.length === 1 && saisie().value === '![image 1](image:Images/Contenu/1)',
    saisie().value);
  remettre();

  // ── 2. Collage d'une petite capture ──────────────────────────────
  await relancer({ criteres: [{ col: 'id', valeur: 2 }], images: REGLAGE });
  passerEnSaisie();
  saisie().value = 'Début  fin';
  saisie().dispatchEvent(new Event('input'));
  saisie().setSelectionRange(6, 6);
  let avantActions = FAUX_GRIST.actions.length;
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  ok('pendant la préparation : marque à l\'endroit du curseur', saisie().value.startsWith('Début ⏳[préparation de l\'image'), saisie().value);
  await attendreQue(preparee);
  const actions = Banc.actionsDepuis(avantActions);
  const champs = actions[0]?.[3] || {};
  ok('enregistrement : une ligne ajoutée dans Images (contenu et source)', actions.length === 1 && actions[0][0] === 'AddRecord'
    && actions[0][1] === 'Images' && /^data:image\/png;base64,/.test(champs.Contenu || '') && champs.Source === 'Projets #2',
  JSON.stringify(actions).slice(0, 200));
  const n1 = FAUX_GRIST.images.length;
  ok('texte : renvoi court à la place de la marque', saisie().value === `Début ![image 1](image:Images/Contenu/${n1}) fin`, saisie().value);
  ok('texte : aucun base64 dans le texte', !saisie().value.includes('data:'));
  ok('texte : modifié, barre de sauvegarde visible', !$('#barre-sauver').hidden);

  // ── 3. Deuxième image : légende suivante ─────────────────────────
  saisie().setSelectionRange(saisie().value.length, saisie().value.length);
  coller([await dessiner(40, 30, 'image/png', 'autre.png')]);
  await attendreQue(preparee);
  const n2 = FAUX_GRIST.images.length;
  ok('deuxième image : « image 2 », ligne suivante', n2 === n1 + 1 && saisie().value.endsWith(`![image 2](image:Images/Contenu/${n2})`), saisie().value);
  // Sauvegarde : seul le texte de la ligne est écrit ; l'aperçu n'a rien à relire
  avantActions = FAUX_GRIST.actions.length;
  const avantLectures = FAUX_GRIST.lecturesImages.length;
  $('#bouton-sauver').click();
  await Banc.attendre(300);
  await attendreQue(() => document.querySelectorAll('.page .fiche-md-rendu img[src^="data:"]').length === 2);
  ok('sauvegarde : texte avec les deux renvois', (Banc.actionsDepuis(avantActions)[0]?.[3]?.Presentation || '').split('](image:').length === 3,
    JSON.stringify(Banc.actionsDepuis(avantActions)));
  ok('aperçu après sauvegarde : deux images, sans relecture (gardées en mémoire)',
    document.querySelectorAll('.page .fiche-md-rendu img[src^="data:"]').length === 2 && FAUX_GRIST.lecturesImages.length === avantLectures);

  // ── 4. Collage avec du texte : c'est le texte qui est collé ────────
  passerEnSaisie();
  const avantImages = FAUX_GRIST.images.length;
  e = coller([await dessiner(40, 30, 'image/png', 'image.png')], 'Un paragraphe copié depuis Word');
  await Banc.attendre(200);
  ok('presse-papiers avec texte : collage normal, aucune image enregistrée', !e.defaultPrevented && FAUX_GRIST.images.length === avantImages);

  // ── 5. Refus : enregistrement, format, image abîmée ───────────────
  saisie().value = '';
  saisie().dispatchEvent(new Event('input'));
  FAUX_GRIST.ancrageRefuse = true;
  coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  await attendreQue(preparee);
  ok('enregistrement refusé : message, marque retirée', alerte().textContent.includes('non enregistrée') && saisie().value === '',
    alerte().textContent);
  FAUX_GRIST.ancrageRefuse = false;
  coller([fichierBrut(100, 'image/heic', 'photo.heic')]);
  await attendreQue(preparee);
  ok('format non accepté : message, marque retirée', alerte().textContent.includes('Format non accepté') && saisie().value === '',
    alerte().textContent);
  coller([fichierBrut(100, 'image/png', 'abime.png')]);
  await attendreQue(preparee);
  ok('image abîmée : message', alerte().textContent.includes('illisible'), alerte().textContent);

  // ── 6. Glisser-déposer ───────────────────────────────────────────
  const dt = new DataTransfer();
  dt.items.add(await dessiner(40, 30, 'image/webp', 'glissee.webp'));
  const depot = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
  saisie().dispatchEvent(depot);
  await attendreQue(() => saisie().value.includes('](image:'));
  ok('glisser-déposer : image enregistrée et insérée', depot.defaultPrevented
    && saisie().value === `![image 1](image:Images/Contenu/${FAUX_GRIST.images.length})`, saisie().value);
  ok('glisser-déposer : message d\'erreur précédent effacé', alerte().hidden);

  // ── 7. Régler les images sans changer de ligne : saisie gardée ────
  const enCours = saisie().value;
  $('#bouton-reglages').click();
  const nb = Banc.confirmations.length;
  $$('.fenetre-pied button').find(b => b.textContent.includes('Appliquer')).click();
  await Banc.attendre(100);
  ok('⚙ sans changer de ligne : aucune question, saisie gardée', Banc.confirmations.length === nb && saisie().value === enCours
    && !$('#barre-sauver').hidden);
  remettre();

  // ── 8. Champ sans images (Kanban, Galerie…) : message, rien d'inséré ─
  let note = null;
  const champ = Fiche.champMarkdown('Texte', (t) => { note = t; });
  document.body.appendChild(champ);
  champ.querySelector('.fiche-md-onglet-saisie').click();
  const zoneSans = champ.querySelector('.fiche-md-saisie');
  e = coller([await dessiner(40, 30, 'image/png', 'capture.png')], '', zoneSans);
  await Banc.attendre(100);
  ok('champ sans images : collage bloqué, message', e.defaultPrevented
    && champ.querySelector('.fiche-md-alerte').textContent.includes('ne se collent pas encore') && zoneSans.value === 'Texte' && note === null);
  ok('champ sans images : pas de ligne « Image » dans l\'aide-mémoire', !champ.querySelector('.fiche-md-memo').textContent.includes('Ctrl + V'));
  champ.remove();
  clearInterval(battement);
});
