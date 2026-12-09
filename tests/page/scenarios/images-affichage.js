// Images collées dans le texte (#312), 1/3 : affichage des renvois
// « image:Table/Colonne/N » (lecture REST filtrée, jeton en lecture seule,
// mémoire, contenu qui n'est pas une image, lecture refusée), nettoyage,
// onglet ⚙ « Images », table des images disparue.
// Les images sont dessinées ici même : aucune image réelle. Banc d'essai
// découpé en trois scénarios : chacun dispose du même budget de temps.
Banc.lancer(async () => {
  const { ok, $, $$ } = Banc;
  // Battement de cœur (voir images-collage.js) : fait avancer l'horloge
  // virtuelle du banc à petits pas pendant le décodage des images.
  const battement = setInterval(() => {}, 4);
  const relancer = async (options) => { ETAT.criteres = null; ETAT.reglagesProposes = true; await Banc.demarrer(options); };
  const passerEnSaisie = () => {
    if (!$('.page .fiche-md').classList.contains('en-saisie')) $('.page .fiche-md-onglet-saisie').click();
  };
  const alerte = () => $('.page .fiche-md-alerte');
  const remettre = () => { Banc.repondre(true); if (!$('#barre-sauver').hidden) $('#bouton-annuler').click(); };
  const attendreQue = async (condition, max = 5000) => {
    for (let t = 0; t < max && !condition(); t += 50) await Banc.attendre(50);
  };
  const REGLAGE = { table: 'Images', colContenu: 'Contenu', colSource: 'Source' };

  // Petites images inventées (4 × 3 px), sous forme de texte
  const image = (couleur) => {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 3;
    const ctx = c.getContext('2d');
    ctx.fillStyle = couleur;
    ctx.fillRect(0, 0, 4, 3);
    return c.toDataURL('image/png');
  };
  const ROUGE = image('#e53e3e');
  const BLEU = image('#3182ce');
  FAUX_GRIST.images.push(
    { Contenu: ROUGE, Source: 'Projets #1', Remarque: '' },              // ligne 1
    { Contenu: 'un texte, pas une image', Source: '', Remarque: '' },    // ligne 2
    { Contenu: BLEU, Source: 'Projets #2', Remarque: '' },               // ligne 3
  );
  /** Rendu détaché de la page, images remplies. */
  const rendre = async (markdown) => {
    const zone = document.createElement('div');
    zone.innerHTML = Fiche.markdownVersHtml(markdown);
    await Images.remplir(zone);
    return zone;
  };

  // ── 1. Rendu d'un renvoi ─────────────────────────────────────────
  const brut = document.createElement('div');
  brut.innerHTML = Fiche.markdownVersHtml('![schéma](image:Images/Contenu/1)');
  let img = brut.querySelector('img');
  ok('nettoyage : renvoi gardé, sans adresse (rien n\'est chargé)', !img?.hasAttribute('src') && img?.dataset.imageTable === 'Images'
    && img.dataset.imageCol === 'Contenu' && img.dataset.imageLigne === '1' && img.classList.contains('md-image'), brut.innerHTML);
  ok('nettoyage : légende gardée', img?.getAttribute('alt') === 'schéma');

  // ── 2. Lecture des images ────────────────────────────────────────
  let avantLectures = FAUX_GRIST.lecturesImages.length;
  let zone = await rendre('![a](image:Images/Contenu/1) ![b](image:Images/Contenu/3)');
  let srcs = [...zone.querySelectorAll('img')].map(i => i.getAttribute('src'));
  ok('affichage : contenu posé comme adresse de l\'image', srcs[0] === ROUGE && srcs[1] === BLEU);
  const lectures = FAUX_GRIST.lecturesImages.slice(avantLectures);
  ok('lecture : une seule requête pour les deux images, lignes demandées seulement', lectures.length === 1
    && lectures[0].table === 'Images' && JSON.stringify(lectures[0].ids) === '[1,3]', JSON.stringify(lectures));
  ok('lecture : jeton en lecture seule', (lectures[0]?.jeton || '').startsWith('jeton-lecture-')
    && FAUX_GRIST.jetons.every(j => j.readOnly === true), JSON.stringify(FAUX_GRIST.jetons));
  avantLectures = FAUX_GRIST.lecturesImages.length;
  zone = await rendre('![a](image:Images/Contenu/1)');
  ok('mémoire : image déjà lue, aucune nouvelle requête', FAUX_GRIST.lecturesImages.length === avantLectures
    && zone.querySelector('img')?.getAttribute('src') === ROUGE);

  // ── 3. Contenus refusés : « 🖼 [image introuvable] » ────────────────
  zone = await rendre('![a](image:Images/Contenu/2) ![b](image:Images/Contenu/9) ![c](image:Projets/Titre/1) ![d](image:Inconnue/X/1)');
  ok('contenu qui n\'est pas une image, ligne absente, autre table, table inconnue : introuvables',
    zone.querySelectorAll('.md-image-introuvable').length === 4 && !zone.querySelector('img'), zone.innerHTML);
  ok('introuvable : texte affiché', zone.querySelector('.md-image-introuvable')?.textContent === '🖼 [image introuvable]');
  // Jeton refusé : renouvelé une fois, puis abandon
  FAUX_GRIST.lectureRefusee = 401;
  const avantJetons = FAUX_GRIST.jetons.length;
  avantLectures = FAUX_GRIST.lecturesImages.length;
  zone = await rendre('![a](image:Images/Source/1)');
  ok('jeton refusé (401) : renouvelé et retenté une fois, puis introuvable', FAUX_GRIST.lecturesImages.length === avantLectures + 2
    && FAUX_GRIST.jetons.length === avantJetons + 1 && zone.querySelector('.md-image-introuvable'),
  `${FAUX_GRIST.lecturesImages.length - avantLectures} lectures, ${FAUX_GRIST.jetons.length - avantJetons} jeton`);
  FAUX_GRIST.lectureRefusee = 0;
  // Une lecture ratée n'est pas gardée en mémoire : elle est retentée
  avantLectures = FAUX_GRIST.lecturesImages.length;
  await rendre('![a](image:Images/Source/1)');
  ok('lecture ratée : retentée au prochain affichage', FAUX_GRIST.lecturesImages.length === avantLectures + 1);

  // ── 4. Nettoyage : seule la forme exacte passe ────────────────────
  const html = Fiche.markdownVersHtml('![a](image:Images/Contenu/abc) ![b](image:Images/../Contenu/1) ![c](image:_grist_Tables/id/1)'
    + ' ![d](image:Images/Contenu/1/2) ![e](image:Images/Contenu/7)'
    + ' <img src="image:Images/Contenu/5" onerror="window.PIEGE_IMG=1"> <img src="https://ailleurs.example/x.png">');
  const essai = document.createElement('div');
  essai.innerHTML = html;
  const lignes = [...essai.querySelectorAll('img')].map(i => i.dataset.imageLigne);
  ok('nettoyage : « …/7 » et « …/5 » gardées, rien d\'autre', JSON.stringify(lignes) === '["7","5"]', html);
  ok('nettoyage : formes approchantes et image externe masquées', (html.match(/image externe masquée/g) || []).length === 5, html);
  ok('nettoyage : aucun attribut onerror', !/onerror/i.test(html), html);
  await Banc.attendre(100);
  ok('nettoyage : rien d\'exécuté', window.PIEGE_IMG === undefined);
  ok('texte brut (aperçu des cartes) : image sans texte parasite',
    Fiche.markdownVersTexte('Avant ![x](image:Images/Contenu/3) après') === 'Avant après');

  // ── 5. Dans la page ──────────────────────────────────────────────
  FAUX_GRIST.modifier(2, { Presentation: 'Avant\n\n![schéma](image:Images/Contenu/3)\n\nAprès' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  await attendreQue(() => $('.page .fiche-md-rendu img')?.getAttribute('src'));
  ok('page : image affichée dans l\'aperçu', $('.page .fiche-md-rendu img')?.getAttribute('src') === BLEU);
  passerEnSaisie();
  ok('page : la saisie ne montre que le renvoi court', $('.page .fiche-md-saisie').value.includes('](image:Images/Contenu/3)')
    && !$('.page .fiche-md-saisie').value.includes('data:'));

  // ── 6. Onglet ⚙ « Images » ────────────────────────────────────────
  $('#bouton-reglages').click();
  const ongletImages = $$('.fenetre-onglets button').find(b => b.textContent.includes('Images'));
  ok('⚙ : onglet « Images »', Boolean(ongletImages));
  ongletImages.click();
  const choixTable = $('#images-table');
  const tables = [...choixTable.options].map(o => o.value);
  ok('⚙ : tables proposées = aucune, puis celles qui ont une colonne Texte', tables[0] === '' && tables.includes('Images'), tables.join(','));
  ok('⚙ : sans réglage, table « Images » présélectionnée, onglet en ✓', choixTable.value === 'Images'
    && $('#images-contenu').value === 'Contenu' && ongletImages.dataset.etat === 'ok', `${choixTable.value} ${ongletImages.dataset.etat}`);
  // « Aucune » choisi exprès : collage désactivé, retenu
  choixTable.value = '';
  choixTable.dispatchEvent(new Event('change', { bubbles: true }));
  await Banc.attendre(50);
  ok('⚙ : « Aucune » : colonnes grisées, onglet en « info »', $('#images-contenu').disabled && $('#images-source').disabled
    && ongletImages.dataset.etat === 'info' && $('#images-aide').textContent.includes('désactivé'), $('#images-aide').textContent);
  $$('.fenetre-pied button').find(b => b.textContent.includes('Appliquer')).click();
  await Banc.attendre(100);
  ok('⚙ : « Aucune » enregistré (false)', FAUX_GRIST.options.images === false, JSON.stringify(FAUX_GRIST.options.images));
  $('#bouton-reglages').click();
  $$('.fenetre-onglets button').find(b => b.textContent.includes('Images')).click();
  ok('⚙ rouverte : « Aucune » retenu', $('#images-table').value === '');
  choixTable.value = 'Images';
  choixTable.dispatchEvent(new Event('change', { bubbles: true }));
  ok('⚙ : colonne « Contenu » proposée d\'office', $('#images-contenu').value === 'Contenu');
  ok('⚙ : colonne « Source » proposée d\'office', $('#images-source').value === 'Source');
  ok('⚙ : source proposée parmi les autres colonnes texte', [...$('#images-source').options].map(o => o.value).join(',') === ',Source,Remarque');
  // Contenu mis sur la colonne de la source : la source est retirée
  $('#images-contenu').value = 'Source';
  $('#images-contenu').dispatchEvent(new Event('change', { bubbles: true }));
  ok('⚙ : contenu et source jamais la même colonne', $('#images-source').value === ''
    && ![...$('#images-source').options].some(o => o.value === 'Source'));
  $('#images-contenu').value = 'Contenu';
  $('#images-contenu').dispatchEvent(new Event('change', { bubbles: true }));
  $('#images-source').value = 'Source';
  $('#images-source').dispatchEvent(new Event('change', { bubbles: true }));
  await Banc.attendre(50);
  ok('⚙ : onglet « Images » en ✓', ongletImages.dataset.etat === 'ok', ongletImages.dataset.etat);
  $$('.fenetre-pied button').find(b => b.textContent.includes('Appliquer')).click();
  await Banc.attendre(100);
  ok('⚙ : réglage enregistré dans les options du widget', JSON.stringify(FAUX_GRIST.options.images) === JSON.stringify(REGLAGE),
    JSON.stringify(FAUX_GRIST.options.images));
  ok('⚙ : critères gardés', JSON.stringify(FAUX_GRIST.options.criteres) === '[{"col":"id","valeur":2}]');
  remettre();

  // ── 7. Table des images disparue ─────────────────────────────────
  await relancer({ criteres: [{ col: 'id', valeur: 2 }], images: { table: 'Absente', colContenu: 'Contenu', colSource: null } });
  passerEnSaisie();
  const avantImages = FAUX_GRIST.images.length;
  const dt = new DataTransfer();
  const c = document.createElement('canvas');
  c.width = 40; c.height = 30;
  dt.items.add(await new Promise(r => c.toBlob(b => r(new File([b], 'capture.png', { type: 'image/png' })), 'image/png')));
  $('.page .fiche-md-saisie').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  await attendreQue(() => !$('.page .fiche-md-saisie').value.includes('⏳'));
  ok('table disparue : collage refusé, raison donnée', alerte().textContent.includes('Absente') && FAUX_GRIST.images.length === avantImages,
    alerte().textContent);
  $('#bouton-reglages').click();
  $$('.fenetre-onglets button').find(b => b.textContent.includes('Images')).click();
  ok('table disparue : signalée dans ⚙', [...$('#images-table').options].some(o => o.textContent.includes('Absente (introuvable)'))
    && $('#images-aide').textContent.includes('Réglage à revoir'), $('#images-aide').textContent);
  $$('.fenetre-pied button').find(b => b.textContent.includes('Annuler')).click();
  remettre();

  // ── 8. Pas de table « Images » dans le document ──────────────────
  // (la table est cachée au widget le temps de ce test)
  const tablesDuDoc = ETAT.doc.tables;
  ETAT.doc.tables = () => tablesDuDoc.call(ETAT.doc).filter(t => t !== 'Images');
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  passerEnSaisie();
  const dt2 = new DataTransfer();
  dt2.items.add(await new Promise(r => c.toBlob(b => r(new File([b], 'capture.png', { type: 'image/png' })), 'image/png')));
  $('.page .fiche-md-saisie').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt2, bubbles: true, cancelable: true }));
  await attendreQue(() => !$('.page .fiche-md-saisie').value.includes('⏳'));
  ok('sans table « Images » : collage refusé, comment la créer', alerte().textContent.includes('créez une table « Images »')
    && alerte().textContent.includes('Contenu'), alerte().textContent);
  $('#bouton-reglages').click();
  const onglet8 = $$('.fenetre-onglets button').find(b => b.textContent.includes('Images'));
  onglet8.click();
  ok('sans table « Images » : ⚙ le dit, onglet en « info »', $('#images-table').value === ''
    && $('#images-aide').textContent.includes('pas de table « Images »') && onglet8.dataset.etat === 'info', $('#images-aide').textContent);
  $$('.fenetre-pied button').find(b => b.textContent.includes('Annuler')).click();
  ETAT.doc.tables = tablesDuDoc;
  remettre();
  clearInterval(battement);
});
