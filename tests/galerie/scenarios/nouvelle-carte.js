// « + Nouvelle carte » et modèle de texte (réglage ⚙) : titre exigé,
// création avec le modèle, carte masquée par un filtre, reprise du texte
// d'une carte comme modèle.
Banc.lancer(async () => {
  const MODELE = '## Objectif\n- [ ] première étape';
  await Banc.demarrer({ modele: MODELE });
  const { ok, $ } = Banc;
  // Boutons de la barre du bas de la fenêtre ⚙ (../_commun/fenetre.js, #249 étape B)
  const boutonReglages = (texte) => [...document.querySelectorAll('#reglages .fenetre-pied button')]
    .find(b => b.textContent.trim() === texte);

  $('#btn-nouvelle').click();
  await Banc.attendre(100);
  ok('fiche ouverte : « Nouvelle carte »', $('#fiche-libelle').textContent === 'Nouvelle carte');
  ok('titre vide', $('#fiche-corps .fiche-titre').value === '');
  // (la fenêtre ⚙ a aussi une zone .fiche-md-saisie : on vise celle de la fiche)
  const saisie = $('#fiche-corps .fiche-md-saisie');
  ok('texte prérempli avec le modèle', saisie?.value === MODELE, JSON.stringify(saisie?.value));
  ok('ni objets liés ni contexte', !$('.fiche-lies') && !$('.fiche-contexte'));
  ok('« Sauvegarder » actif (création possible telle quelle)', !$('#fiche-sauver').disabled);

  // Fiche au centre, en saisie : le champ prend toute la largeur de la fiche,
  // l'aide-mémoire Markdown tout à droite (autrefois borné à 110 caractères,
  // il laissait un grand vide à droite). Seul le texte affiché reste borné.
  const auCentre = Fiche.disposition($('#fiche')) === 'centre';
  if (!auCentre) $('#fiche .fiche-bascule').click();
  await Banc.attendre(50);
  const champ = $('#fiche-corps .fiche-md');
  const corps = $('#fiche-corps');
  const marges = parseFloat(getComputedStyle(corps).paddingLeft) + parseFloat(getComputedStyle(corps).paddingRight);
  // Avec un modèle, la fiche s'ouvre sur l'aperçu : on passe en « Modifier »
  const enApercu = !champ.classList.contains('en-saisie');
  if (enApercu) champ.querySelector('.fiche-md-onglet-saisie').click();
  if (champ.offsetWidth >= 700) {
    ok('centre : le champ occupe toute la largeur de la fiche', Math.abs(champ.offsetWidth - (corps.clientWidth - marges)) <= 2,
      `${champ.offsetWidth} px pour ${corps.clientWidth - marges} px`);
    ok('centre : aide-mémoire collé au bord droit', Math.abs(
      champ.querySelector('.fiche-md-memo').getBoundingClientRect().right - champ.getBoundingClientRect().right) <= 2);
  } else {
    ok('fiche étroite : vérification de largeur sans objet', window.innerWidth < 800, `${champ.offsetWidth} px`);
  }
  if (enApercu) champ.querySelector('.fiche-md-onglet-apercu').click();
  if (!auCentre) $('#fiche .fiche-bascule').click();

  // Sans titre : rien n'est créé
  let avant = FAUX_GRIST.actions.length;
  $('#fiche-sauver').click();
  await Banc.attendre(100);
  ok('sans titre : rien de créé', FAUX_GRIST.actions.length === avant);
  ok('sans titre : message', $('#toast').textContent.includes('Saisissez un titre'), $('#toast').textContent);

  // Avec un titre : AddRecord avec le modèle, la fiche reste ouverte sur la carte créée
  const titre = $('#fiche-corps .fiche-titre');
  titre.value = 'Carte inventée';
  titre.dispatchEvent(new Event('input'));
  avant = FAUX_GRIST.actions.length;
  $('#fiche-sauver').click();
  await Banc.attendre(600);
  const action = Banc.actionsDepuis(avant)[0];
  ok('création : AddRecord avec le titre et le modèle', JSON.stringify(action) === JSON.stringify(
    ['AddRecord', 'EPICs', null, { Description: MODELE, Titre: 'Carte inventée' }]), JSON.stringify(action));
  ok('création : carte n° 100 affichée', Banc.cartes().includes(100), Banc.cartes().join());
  ok('création : la fiche montre la carte créée, avec son numéro', $('#fiche-libelle').textContent === 'Fiche· #100'
    && $('#fiche-corps .fiche-titre').value === 'Carte inventée');
  ok('création : curseur de Grist sur la carte', FAUX_GRIST.curseur?.rowId === 100);
  ok('création : message', $('#toast').textContent.includes('Carte créée'), $('#toast').textContent);
  fermerFiche();

  // Vue filtrée : la carte créée n'est pas renvoyée par Grist
  FAUX_GRIST.masquerCreees = true;
  $('#btn-nouvelle').click();
  await Banc.attendre(100);
  const titre2 = $('#fiche-corps .fiche-titre');
  titre2.value = 'Carte masquée';
  titre2.dispatchEvent(new Event('input'));
  $('#fiche-sauver').click();
  await Banc.attendre(2600);   // le widget attend la carte jusqu'à 2 s
  ok('carte masquée : fiche fermée', !$('#fiche').classList.contains('open'));
  ok('carte masquée : message', $('#toast').textContent.includes('masquée par un filtre'), $('#toast').textContent);
  FAUX_GRIST.masquerCreees = false;

  // ⚙ : reprendre le texte d'une carte comme modèle, puis l'enregistrer
  ouvrirFiche(1);
  await Banc.attendre(100);
  ouvrirReglages();
  ok('⚙ : modèle actuel affiché', $('#reglages-modele').value === MODELE);
  ok('⚙ : propose de reprendre la carte ouverte',
    $('#reglages-reprendre').textContent.includes('Écrire la documentation') && !$('#reglages-reprendre').disabled);
  $('#reglages-reprendre').click();
  ok('⚙ : texte de la carte repris', $('#reglages-modele').value === '- [ ] Plan\n- [x] Sommaire');
  boutonReglages('✓ Appliquer').click();
  await Banc.attendre(100);
  ok('⚙ : modèle enregistré dans les options du widget', FAUX_GRIST.options.modele === '- [ ] Plan\n- [x] Sommaire');
  ok('⚙ : fenêtre fermée', !$('#reglages').open);
  fermerFiche();

  // Une carte au format Notepad est reprise convertie en Markdown
  ouvrirFiche(2);
  await Banc.attendre(100);
  ouvrirReglages();
  $('#reglages-reprendre').click();
  ok('⚙ : texte Notepad repris en Markdown', $('#reglages-modele').value.trim() === 'Ancien texte <u>souligné</u>',
    JSON.stringify($('#reglages-modele').value));
  // Texte repris = modification : « Annuler » demande confirmation (fenetre.js)
  ok('⚙ : texte repris marqué « modifications non appliquées »', $('#reglages').classList.contains('modifiee'));
  Banc.repondre(false);
  boutonReglages('Annuler').click();
  ok('⚙ : confirmation refusée, la fenêtre reste ouverte', $('#reglages').open);
  Banc.repondre(true);
  boutonReglages('Annuler').click();
  ok('⚙ : confirmation acceptée, fenêtre fermée', !$('#reglages').open);
  ok('⚙ : « Annuler » ne change pas le modèle', FAUX_GRIST.options.modele === '- [ ] Plan\n- [x] Sommaire');
});
