// Liste comme journal d'interactions (#349) : colonne Date facultative (avec
// ou sans heure, fuseau de la colonne, plus récente en haut, « maintenant » à
// la création), images collées dans la description, libellé du bouton dans ⚙.
// Images dessinées ici même : aucune image réelle.
Banc.lancer(async () => {
  const { ok, $, $$, attendre, attendreQue } = Banc;
  // Battement de cœur : fait avancer l'horloge « virtuelle » du banc à
  // petits pas pendant le décodage des images (voir tests/page/README.md).
  const battement = setInterval(() => {}, 4);
  const ids = () => $$('.element').map(l => Number(l.dataset.id)).join();
  const ligne = (id) => $(`.element[data-id="${id}"]`);
  const cadre = (e) => e.getBoundingClientRect();
  const visible = (e) => Boolean(e) && cadre(e).width > 0 && cadre(e).height > 0;
  const date = (id) => ligne(id).querySelector('.element-date').textContent;
  const corps = () => $('#fiche-corps');
  const saisir = (champ, texte) => { champ.value = texte; champ.dispatchEvent(new Event('input', { bubbles: true })); };
  const derniere = () => FAUX_GRIST.actions.flat().filter(a => a[1] === 'Documents').at(-1);
  const crayon = async (id) => { ligne(id).querySelector('.element-details').click(); await attendre(400); };
  const sauver = async () => { $('#fiche-sauver').click(); await attendre(500); };
  const secondes = (iso) => Date.parse(iso) / 1000;
  const avecDate = (colId, autres = {}) => Banc.demarrer({ colonnes: { Date: colId, ...autres } });
  // Le widget ne lit ses options qu'une fois (comme dans Grist) : on les oublie
  const relireOptions = async (options) => { ETAT.optionsChargees = false; await Banc.demarrer(options); };
  const appliquer = async () => {
    [...$('#reglages').querySelectorAll('button')].find(b => b.textContent.includes('Appliquer')).click();
    await attendre(200);
  };

  // ── 1. Sans colonne Date : rien ne change ─────────────────────────
  await Banc.demarrer();
  ok('sans Date : ni date affichée, ni changement d\'ordre', !$('.element-date') && !$('.avec-date') && ids() === '7,4,3,1,6,2,5', ids());

  // ── 2. Date et heure : affichage et ordre ─────────────────────────
  await avecDate('Quand');
  ok('plus récente en haut, titre à égalité, sans date à la fin', ids() === '3,1,2,4,7,6,5', ids());
  ok('heure d\'été et d\'hiver, fuseau de la colonne', date(3) === '2 juil. 2026 · 14:00' && date(1) === '10 mars 2026 · 09:30'
    && date(4) === '31 déc. 2025 · 23:45', `${date(3)} | ${date(1)} | ${date(4)}`);
  ok('« Sans date »', date(5) === 'Sans date');
  ok('dates visibles, sur une ligne', $$('.element-date').every(d => visible(d) && cadre(d).height < 24));
  const etroit = innerWidth <= 520;
  ok('date : à gauche du titre, ou au-dessus si le widget est étroit', $$('.element').every(l => {
    const d = cadre(l.querySelector('.element-date')), t = cadre(l.querySelector('.element-titre'));
    return etroit ? d.bottom <= t.top + 1 : d.left + l.querySelector('.element-date').scrollWidth <= t.left;
  }));
  ok('titres alignés', new Set($$('.element-titre').map(t => Math.round(cadre(t).left))).size === 1);
  ok('✏️ dans la ligne, alignés', $$('.element').every(l => cadre(l.querySelector('.element-details')).right <= cadre(l).right + 1)
    && new Set($$('.element-details').map(b => Math.round(cadre(b).left))).size === 1);
  ETAT.tri = [{ col: 'Quand', sens: 'asc' }];
  afficher();
  ok('un tri choisi l\'emporte', ids() === '4,1,2,3,7,6,5', ids());
  ETAT.tri = [];
  afficher();

  // ── 3. Date dans la fiche ─────────────────────────────────────────
  await crayon(1);
  const champ = () => $('#fiche-date');
  ok('fiche : date et heure', champ().type === 'datetime-local' && champ().value === '2026-03-10T09:30' && visible(champ()), champ().value);
  ok('ouvrir ne modifie rien', $('#fiche-sauver').disabled);
  saisir(champ(), '2026-08-01T10:15');
  ok('rien d\'écrit avant « Sauvegarder »', FAUX_GRIST.actions.length === 0 && !$('#fiche-sauver').disabled);
  await sauver();
  ok('date écrite en secondes, seule', JSON.stringify(derniere()[3]) === JSON.stringify({ Quand: secondes('2026-08-01T10:15:00+02:00') }),
    JSON.stringify(derniere()));
  ok('la ligne remonte en haut', ids().startsWith('1,3') && date(1) === '1 août 2026 · 10:15', `${ids()} ${date(1)}`);
  // Date tapée à moitié : le navigateur annonce une saisie incomplète et une valeur vide
  Object.defineProperty(champ(), 'validity', { value: { badInput: true }, configurable: true });
  saisir(champ(), '');
  ok('date incomplète : signalée, pas prise pour un effacement', $('#fiche-sauver').disabled
    && champ().nextElementSibling.textContent.includes('incomplète'));
  delete champ().validity;
  saisir(champ(), '');
  await sauver();
  ok('date effacée : null écrit', JSON.stringify(derniere()[3]) === '{"Quand":null}' && date(1) === 'Sans date', JSON.stringify(derniere()));
  $('#fiche-fermer').click();

  // ── 4. Création : « maintenant », projet de la vue ────────────────
  ETAT.filtres = [{ col: 'Projets', op: 'est', valeurs: ['Vitrine'] }];
  afficher();
  const avant = Math.floor(Date.now() / 60000) * 60;
  $('#bouton-nouveau').click();
  await attendre(400);
  ok('nouvelle ligne : date remplie, pas répétée dans l\'avis', champ().value !== '' && !$('#fiche-avis-vue').textContent.includes('Quand'),
    $('#fiche-avis-vue').textContent);
  Banc.repondre(false);
  const questions = Banc.confirmations.length;
  $('#fiche-fermer').click();
  ok('fermer sans rien saisir : pas de question', Banc.confirmations.length === questions && !$('#fiche').classList.contains('open'));
  Banc.repondre(true);
  $('#bouton-nouveau').click();
  await attendre(400);
  saisir(corps().querySelector('.fiche-titre'), 'Point du jour');
  await sauver();
  await attendreQue(() => $('#fiche-libelle').textContent.startsWith('Détails'));
  const creee = derniere();
  ok('création : date du moment et projet de la vue', creee[0] === 'AddRecord' && creee[3].Quand >= avant && creee[3].Quand <= Date.now() / 1000
    && JSON.stringify(creee[3].Projets) === '["L",2]', JSON.stringify(creee));
  $('#fiche-fermer').click();
  ETAT.filtres = [];

  // ── 5. Date sans heure, et date calculée par une formule ──────────
  await avecDate('Jour');
  ok('sans heure : jour seul', date(3) === '2 juil. 2026' && !$('.avec-heure'), date(3));
  await crayon(3);
  ok('fiche : champ de date sans heure', champ().type === 'date' && champ().value === '2026-07-02');
  saisir(champ(), '2026-07-14');
  await sauver();
  ok('jour écrit à minuit universel', derniere()[3].Jour === secondes('2026-07-14T00:00:00Z'), JSON.stringify(derniere()));
  $('#fiche-fermer').click();
  await avecDate('Jour_calcule');
  await crayon(4);
  ok('date calculée : lecture seule', champ().disabled && champ().nextElementSibling.textContent.includes('formule'));
  $('#fiche-fermer').click();
  $('#bouton-nouveau').click();
  await attendre(400);
  saisir(corps().querySelector('.fiche-titre'), 'Sans date imposée');
  await sauver();
  ok('date calculée : jamais écrite à la création', derniere()[0] === 'AddRecord' && !('Jour_calcule' in derniere()[3]), JSON.stringify(derniere()));
  $('#fiche-fermer').click();

  // ── 6. Images collées dans la description ─────────────────────────
  await Banc.demarrer();
  const saisie = () => corps().querySelector('.fiche-md-saisie');
  const passerEnSaisie = () => {
    if (!corps().querySelector('.fiche-md').classList.contains('en-saisie')) corps().querySelector('.fiche-md-onglet-saisie').click();
  };
  const preparee = () => !saisie().value.includes('⏳');
  const image = () => corps().querySelector('.fiche-md-rendu img[src^="data:image/"]');
  await crayon(1);
  passerEnSaisie();
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  $('#fiche-sauver').click();
  ok('image en préparation : sauvegarde retenue', $('#toast').textContent.includes('image est en cours'), $('#toast').textContent);
  await attendreQue(preparee);
  ok('image rangée dans « Images », source « Documents #1 »', FAUX_GRIST.images.length === 1
    && FAUX_GRIST.images[0].Source === 'Documents #1', JSON.stringify(FAUX_GRIST.images).slice(0, 120));
  await sauver();
  ok('description : renvoi court, sans base64', derniere()[3].Resume.includes('](image:Images/Contenu/1)')
    && !derniere()[3].Resume.includes('data:'), JSON.stringify(derniere()).slice(0, 200));
  await attendreQue(image);
  ok('aperçu : l\'image s\'affiche', visible(image()));
  $('#fiche-fermer').click();
  $('#bouton-nouveau').click();
  await attendre(400);
  passerEnSaisie();
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  ok('nouvelle ligne : source « (nouvelle ligne) »', FAUX_GRIST.images.at(-1).Source === 'Documents (nouvelle ligne)', FAUX_GRIST.images.at(-1).Source);
  $('#fiche-fermer').click();

  // ── 7. ⚙ : libellé du bouton, table des images ────────────────────
  ok('bouton par défaut : « ＋ Nouveau »', $('#bouton-nouveau').textContent === '＋ Nouveau');
  $('#bouton-reglages').click();
  ok('⚙ : libellé vide, « Images » proposée d\'office', $('#reglages-bouton').value === '' && $('#images-table').value === 'Images');
  saisir($('#reglages-bouton'), '  <b>Rendez-vous</b> ');
  $('#images-table').value = '';
  $('#images-table').dispatchEvent(new Event('change', { bubbles: true }));
  await appliquer();
  ok('⚙ : libellé et « Aucune » enregistrés, nom non touché', FAUX_GRIST.options.libelleBouton === '<b>Rendez-vous</b>'
    && FAUX_GRIST.options.images === false && !('nom' in FAUX_GRIST.options), JSON.stringify(FAUX_GRIST.options));
  ok('bouton : libellé affiché comme du texte', $('#bouton-nouveau').textContent === '＋ <b>Rendez-vous</b>' && !$('#bouton-nouveau b'));
  await crayon(2);
  passerEnSaisie();
  const n = FAUX_GRIST.images.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  ok('« Aucune » : collage refusé avec un message', corps().querySelector('.fiche-md-alerte').textContent.includes('désactivé')
    && FAUX_GRIST.images.length === n);
  FICHE.fermer(true);
  await relireOptions({ libelleBouton: 'Compte rendu de rendez-vous trimestriel', images: false });
  ok('options relues au départ', $('#bouton-nouveau').textContent === '＋ Compte rendu de rendez-vous trimestriel' && ETAT.images === false);
  ok('libellé long : la barre ne déborde pas', document.documentElement.scrollWidth <= innerWidth
    && cadre($('#bouton-nouveau')).right <= innerWidth, `${cadre($('#bouton-nouveau')).right} / ${innerWidth}`);
  $('#bouton-nouveau').click();
  await attendre(400);
  ok('fiche : « Nouveau : … »', $('#fiche-libelle').textContent === 'Nouveau : Compte rendu de rendez-vous trimestriel');
  $('#fiche-fermer').click();
  clearInterval(battement);
});
