// Images collées dans la description de la fiche (#330) : collage (table
// « Images » d'office, source « Taches #1 »), sauvegarde, aperçu ; onglet
// ⑤ Images de ⚙ (« Aucune » retenu, collage refusé, autres réglages
// intacts). Images dessinées ici même : aucune image réelle.
Banc.lancer(async () => {
  const { ok, attendre, attendreQue, $, $$ } = Banc;
  // Battement de cœur : fait avancer l'horloge « virtuelle » du banc à
  // petits pas pendant le décodage des images (voir tests/page/README.md).
  const battement = setInterval(() => {}, 4);
  const saisie = () => $('#edit-panel .fiche-md-saisie');
  const alerte = () => $('#edit-panel .fiche-md-alerte');
  const passerEnSaisie = () => {
    if (!$('#edit-panel .fiche-md').classList.contains('en-saisie')) $('#edit-panel .fiche-md-onglet-saisie').click();
  };
  const preparee = () => !saisie().value.includes('⏳');
  const ongletImages = () => $$('.fenetre-onglet').find(o => o.textContent.includes('Images'));

  await Banc.demarrer();

  // ── 1. Collage dans la description d'une carte ────────────────────
  await openEditPanel(1);
  await attendre(100);
  passerEnSaisie();
  ok('fiche : astuce « Collez une capture d\'écran » en mode Modifier', $('#edit-panel .fiche-md-astuce')?.textContent.includes('capture d\'écran'));
  saisie().setSelectionRange(saisie().value.length, saisie().value.length);
  let avant = FAUX_GRIST.actions.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  const ajout = Banc.actionsDepuis(avant)[0] || [];
  ok('collage : une ligne dans « Images » (table d\'office), source « Taches #1 »', ajout[0] === 'AddRecord' && ajout[1] === 'Images'
    && /^data:image\/png;base64,/.test(ajout[3]?.Contenu || '') && ajout[3]?.Source === 'Taches #1', JSON.stringify(ajout).slice(0, 160));
  ok('collage : renvoi court ajouté au texte', saisie().value.endsWith(`![image 1](image:Images/Contenu/${FAUX_GRIST.images.length})`), saisie().value);
  ok('collage : fiche marquée modifiée', STATE.editPanel.dirty);

  avant = FAUX_GRIST.actions.length;
  await saveEditPanel();
  const maj = Banc.actionsDepuis(avant).find(a => a[0] === 'UpdateRecord');
  ok('sauvegarde : la description garde le renvoi, sans base64', (maj?.[3]?.Description || '').includes('](image:Images/Contenu/')
    && !(maj?.[3]?.Description || '').includes('data:'), JSON.stringify(maj).slice(0, 160));
  // Le Kanban reste en mode Modifier après la sauvegarde : on passe à l'aperçu
  $('#edit-panel .fiche-md-onglet-apercu').click();
  await attendreQue(() => $('#edit-panel .fiche-md-rendu img[src^="data:image/"]'));
  ok('aperçu : l\'image s\'affiche', Boolean($('#edit-panel .fiche-md-rendu img[src^="data:image/"]')));
  closeEditPanel(true);

  // ── 2. Onglet ⑤ Images de ⚙ ───────────────────────────────────────
  const projetAvant = STATE.projetKanban;
  openConfig();
  await attendre(100);
  ok('⚙ : onglet « ⑤ Images », table « Images » proposée d\'office (✓)', ongletImages()?.dataset.etat === 'ok'
    && $('#images-table').value === 'Images' && $('#images-contenu').value === 'Contenu' && $('#images-source').value === 'Source',
    `${ongletImages()?.dataset.etat} ${$('#images-table')?.value}`);
  $('#images-table').value = '';
  $('#images-table').dispatchEvent(new Event('change', { bubbles: true }));
  ok('⚙ : « Aucune » → onglet en ℹ️, collage désactivé', ongletImages().dataset.etat === 'info'
    && $('#images-aide').textContent.includes('désactivé'));
  await saveConfig();
  await attendre(200);
  ok('⚙ : « Aucune » enregistré (false)', FAUX_GRIST.options.images === false && STATE.images === false,
    JSON.stringify(FAUX_GRIST.options.images));
  ok('⚙ : les autres réglages sont intacts', STATE.projetKanban === projetAvant && FAUX_GRIST.options.mapping?.titre === 'Nom');

  await openEditPanel(2);
  await attendre(100);
  passerEnSaisie();
  const n = FAUX_GRIST.images.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  ok('« Aucune » : collage refusé avec un message, rien d\'enregistré', (alerte()?.textContent || '').includes('désactivé')
    && FAUX_GRIST.images.length === n, alerte()?.textContent);
  closeEditPanel(true);

  // Rouverte, ⚙ garde « Aucune » (pas la table d'office)
  openConfig();
  await attendre(100);
  ok('⚙ rouverte : « Aucune » gardé', $('#images-table').value === '' && ongletImages().dataset.etat === 'info');
  fenetreConfig.fermer({ forcer: true });
  clearInterval(battement);
});
