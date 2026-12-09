// Images collées dans le texte (#312), 2/3 : collage et glisser-déposer
// (marque d'attente, citation au curseur, définition en fin de texte),
// numérotation, refus, limite de poids du texte, champ sans images.
// Les fichiers sont dessinés ici même : aucune image réelle. Banc d'essai
// découpé en trois scénarios : chacun dispose du même budget de temps.
Banc.lancer(async () => {
  const { ok, $ } = Banc;
  // Battement de cœur. Le banc fait tourner le navigateur en temps
  // « virtuel » : pendant une attente, son horloge saute au prochain
  // minuteur. Le décodage d'une image se fait hors de la page ; sans
  // minuteur proche, l'horloge sautait de 10 s d'un coup et le budget du
  // banc était épuisé avant la fin. Ce minuteur la fait avancer à petits pas
  // (4 ms : à 20 ms, le scénario dépassait encore le budget une fois sur deux).
  const battement = setInterval(() => {}, 4);
  const relancer = async (options) => { ETAT.criteres = null; ETAT.reglagesProposes = true; await Banc.demarrer(options); };
  const visible = (el) => Boolean(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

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

  // ── 1. Collage d'une petite capture ──────────────────────────────
  FAUX_GRIST.modifier(2, { Presentation: '' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  ok('aide-mémoire : ligne « Image » (Ctrl + V)', $('.page .fiche-md-memo').textContent.includes('Ctrl + V'));
  passerEnSaisie();
  saisie().value = 'Début  fin';
  saisie().dispatchEvent(new Event('input'));
  saisie().setSelectionRange(6, 6);
  const actionsAvantCollage = FAUX_GRIST.actions.length;
  let e = coller([await dessiner(40, 30, 'image/png', 'capture.png')]);
  ok('collage : géré par le champ', e.defaultPrevented);
  ok('pendant la préparation : marque à l\'endroit du curseur', saisie().value.startsWith('Début ⏳[préparation de l\'image'), saisie().value);
  await attendreQue(preparee);
  ok('saisie : citation à la place de la marque, sans base64', saisie().value === 'Début ![image 1][image-1] fin', saisie().value);
  ok('texte : définition en fin de texte', /^Début !\[image 1\]\[image-1\] fin\n\n\[image-1\]: data:image\/png;base64,[A-Za-z0-9+/=]+$/
    .test(ETAT.texteModifie || ''), (ETAT.texteModifie || '').slice(0, 120));
  ok('texte : modifié, barre de sauvegarde visible', !$('#barre-sauver').hidden);
  ok('aucun envoi au serveur : seule la sauvegarde écrira', FAUX_GRIST.actions.length === actionsAvantCollage);

  // ── 2. Deuxième image : numéro suivant, à la suite ───────────────
  saisie().setSelectionRange(saisie().value.length, saisie().value.length);
  coller([await dessiner(40, 30, 'image/png', 'autre.png')]);
  await attendreQue(preparee);
  ok('deuxième image : « image-2 »', saisie().value === 'Début ![image 1][image-1] fin![image 2][image-2]', saisie().value);
  ok('deuxième image : deux définitions, dans l\'ordre', /\n\n\[image-1\]: data:[^\n]+\n\[image-2\]: data:[^\n]+$/.test(ETAT.texteModifie || ''));
  // Sauvegarde : le texte complet est écrit
  const avant = FAUX_GRIST.actions.length;
  $('#bouton-sauver').click();
  await Banc.attendre(300);
  const ecrit = Banc.actionsDepuis(avant)[0]?.[3]?.Presentation || '';
  ok('sauvegarde : texte avec ses deux images', ecrit.includes('[image-1]: data:image/png;base64,') && ecrit.includes('[image-2]: data:image/png;base64,'));
  ok('aperçu après sauvegarde : deux images', document.querySelectorAll('.page .fiche-md-rendu img.md-image').length === 2);

  // ── 3. Collage avec du texte : c'est le texte qui est collé ────────
  passerEnSaisie();
  e = coller([await dessiner(40, 30, 'image/png', 'image.png')], 'Un paragraphe copié depuis Word');
  await Banc.attendre(200);
  ok('presse-papiers avec texte : collage normal, pas d\'image', !e.defaultPrevented && !saisie().value.includes('⏳'));

  // ── 4. Refus : format, image abîmée ──────────────────────────────
  coller([fichierBrut(100, 'image/heic', 'photo.heic')]);
  await attendreQue(preparee);
  ok('format non accepté : message, marque retirée', alerte().textContent.includes('Format non accepté') && visible(alerte())
    && saisie().value === 'Début ![image 1][image-1] fin![image 2][image-2]', alerte().textContent);
  coller([fichierBrut(100, 'image/png', 'abime.png')]);
  await attendreQue(preparee);
  ok('image abîmée : message', alerte().textContent.includes('illisible'), alerte().textContent);

  // ── 5. Glisser-déposer ───────────────────────────────────────────
  const dt = new DataTransfer();
  dt.items.add(await dessiner(40, 30, 'image/webp', 'glissee.webp'));
  const depot = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
  saisie().dispatchEvent(depot);
  await attendreQue(() => saisie().value.includes('[image-3]'));
  ok('glisser-déposer : image insérée', depot.defaultPrevented && saisie().value.includes('![image 3][image-3]'), saisie().value);
  ok('glisser-déposer : message d\'erreur précédent effacé', alerte().hidden);
  remettre();

  // ── 6. Limite de poids du texte (≈ 1 Mo) ──────────────────────────
  // GIF de 190 Ko, gardés tels quels (jamais décodés) : chacun pèse
  // ≈ 260 000 caractères en base64 ; le 4e dépasse la limite.
  FAUX_GRIST.modifier(2, { Presentation: '' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  passerEnSaisie();
  for (let i = 1; i <= 3; i++) {
    coller([fichierBrut(190 * 1024, 'image/gif', `anim-${i}.gif`)]);
    await attendreQue(preparee);
  }
  ok('limite : trois GIF acceptés', saisie().value === '![image 1][image-1]![image 2][image-2]![image 3][image-3]'
    && (ETAT.texteModifie || '').length > 700 * 1000, `${saisie().value} / ${(ETAT.texteModifie || '').length}`);
  coller([fichierBrut(190 * 1024, 'image/gif', 'anim-4.gif')]);
  await attendreQue(preparee);
  ok('limite : le quatrième refusé, message', alerte().textContent.includes('Texte trop lourd') && !saisie().value.includes('image-4'),
    alerte().textContent);
  remettre();

  // ── 7. Champ sans images (Kanban, Galerie…) : message, rien d'inséré ─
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
