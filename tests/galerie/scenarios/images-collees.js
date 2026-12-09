// Images collées dans le texte des fiches (#330) : collage dans la fiche
// (table « Images » d'office, source « EPICs #1 »), sauvegarde, aperçu ;
// nouvelle carte ; texte calculé par une formule et fiche de consultation
// d'un objet lié (images affichées) ; onglet « Images » de ⚙ (« Aucune »
// retenu, collage refusé). Images dessinées ici même : aucune image réelle.
Banc.lancer(async () => {
  const { ok, attendre, attendreQue, $, $$ } = Banc;
  // Battement de cœur : fait avancer l'horloge « virtuelle » du banc à
  // petits pas pendant le décodage des images (voir tests/page/README.md).
  const battement = setInterval(() => {}, 4);
  const saisie = () => $('#fiche-corps .fiche-md-saisie');
  const alerte = () => $('#fiche-corps .fiche-md-alerte');
  const passerEnSaisie = () => {
    if (!$('#fiche-corps .fiche-md').classList.contains('en-saisie')) $('#fiche-corps .fiche-md-onglet-saisie').click();
  };
  const preparee = () => !saisie().value.includes('⏳');
  const ongletImages = () => $$('#reglages .fenetre-onglet').find(o => o.textContent.includes('Images'));

  await Banc.demarrer();

  // ── 1. Collage dans la fiche d'une carte ──────────────────────────
  ouvrirFiche(1);
  await attendre(100);
  passerEnSaisie();
  ok('fiche : astuce « Collez une capture d\'écran » en mode Modifier', $('#fiche-corps .fiche-md-astuce')?.textContent.includes('capture d\'écran'));
  saisie().setSelectionRange(saisie().value.length, saisie().value.length);
  let avant = FAUX_GRIST.actions.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  const ajout = Banc.actionsDepuis(avant)[0] || [];
  ok('collage : une ligne dans « Images » (table d\'office), source « EPICs #1 »', ajout[0] === 'AddRecord' && ajout[1] === 'Images'
    && /^data:image\/png;base64,/.test(ajout[3]?.Contenu || '') && ajout[3]?.Source === 'EPICs #1', JSON.stringify(ajout).slice(0, 160));
  ok('collage : renvoi court ajouté au texte', saisie().value.endsWith(`![image 1](image:Images/Contenu/${FAUX_GRIST.images.length})`), saisie().value);
  ok('collage : fiche modifiée, « Sauvegarder » actif', !$('#fiche-sauver').disabled);

  avant = FAUX_GRIST.actions.length;
  $('#fiche-sauver').click();
  await attendre(300);
  const maj = Banc.actionsDepuis(avant).find(a => a[0] === 'UpdateRecord');
  ok('sauvegarde : le texte de la carte garde le renvoi, sans base64', (maj?.[3]?.Description || '').includes('](image:Images/Contenu/')
    && !(maj?.[3]?.Description || '').includes('data:'), JSON.stringify(maj).slice(0, 160));
  await attendreQue(() => $('#fiche-corps .fiche-md-rendu img[src^="data:image/"]'));
  ok('aperçu : l\'image s\'affiche', Boolean($('#fiche-corps .fiche-md-rendu img[src^="data:image/"]')));
  fermerFiche(true);

  // ── 2. Nouvelle carte : la source le dit ──────────────────────────
  await ouvrirNouvelleFiche();
  await attendre(100);
  passerEnSaisie();
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  ok('nouvelle carte : source « EPICs (nouvelle carte) »', FAUX_GRIST.images.at(-1)?.Source === 'EPICs (nouvelle carte)',
    FAUX_GRIST.images.at(-1)?.Source);
  Banc.repondre(true);
  fermerFiche(true);

  // ── 3. Texte calculé par une formule : images affichées ───────────
  const numero = FAUX_GRIST.images.length;
  FAUX_GRIST.records.find(r => r.id === 3).Couleur_calc = `Avant ![schéma](image:Images/Contenu/${numero}) après`;
  FAUX_GRIST.associer({ Description: 'Couleur_calc' });
  await attendre(300);
  ouvrirFiche(3);
  await attendreQue(() => $('#fiche-corps .fiche-md-rendu img[src^="data:image/"]'));
  ok('texte calculé (lecture seule) : l\'image s\'affiche', Boolean($('#fiche-corps .fiche-md-rendu img[src^="data:image/"]'))
    && !$('#fiche-corps .fiche-md-saisie'));
  fermerFiche(true);
  FAUX_GRIST.associer({});
  await attendre(300);

  // ── 4. Consultation d'un objet lié : images affichées ─────────────
  FAUX_GRIST.donnees.Taches.Note[1] = `Note avec ![capture](image:Images/Contenu/${numero})`;
  ouvrirFiche(1);
  await attendre(100);
  $$('#fiche-corps .fiche-lie').find(p => p.querySelector('.fiche-lie-nom').textContent === 'Relire le guide').click();
  await attendreQue(() => $('#fiche-corps .consultation-texte img[src^="data:image/"]'));
  ok('consultation d\'un objet lié : l\'image s\'affiche', Boolean($('#fiche-corps .consultation-texte img[src^="data:image/"]')));
  // Image d'une ligne qui n'existe pas : un texte, jamais une image cassée
  FAUX_GRIST.donnees.Taches.Note[1] = 'Note avec ![perdue](image:Images/Contenu/999)';
  $('#fiche-libelle .fiche-retour').click();
  await attendre(100);
  $$('#fiche-corps .fiche-lie').find(p => p.querySelector('.fiche-lie-nom').textContent === 'Relire le guide').click();
  await attendreQue(() => $('#fiche-corps .consultation-texte .md-image-introuvable'));
  ok('consultation : image introuvable → « 🖼 [image introuvable] »',
    $('#fiche-corps .consultation-texte .md-image-introuvable')?.textContent === '🖼 [image introuvable]');
  FAUX_GRIST.donnees.Taches.Note[1] = '';
  fermerFiche(true);

  // ── 5. Onglet « Images » de ⚙ ─────────────────────────────────────
  ouvrirReglages();
  await attendre(100);
  ok('⚙ : onglet « Images », table « Images » proposée d\'office (✓)', ongletImages()?.dataset.etat === 'ok'
    && $('#images-table').value === 'Images' && $('#images-contenu').value === 'Contenu' && $('#images-source').value === 'Source',
    `${ongletImages()?.dataset.etat} ${$('#images-table')?.value}`);
  $('#images-table').value = '';
  $('#images-table').dispatchEvent(new Event('change', { bubbles: true }));
  ok('⚙ : « Aucune » → onglet en ℹ️, collage désactivé', ongletImages().dataset.etat === 'info'
    && $('#images-aide').textContent.includes('désactivé'));
  $$('#reglages .fenetre-pied button').find(b => b.textContent.includes('Appliquer')).click();
  await attendre(200);
  ok('⚙ : « Aucune » enregistré (false)', FAUX_GRIST.options.images === false && ETAT.images === false,
    JSON.stringify(FAUX_GRIST.options.images));
  ouvrirFiche(2);
  await attendre(100);
  passerEnSaisie();
  const n = FAUX_GRIST.images.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  ok('« Aucune » : collage refusé avec un message, rien d\'enregistré', alerte().textContent.includes('désactivé')
    && FAUX_GRIST.images.length === n, alerte().textContent);
  fermerFiche(true);
  // Rouverte, ⚙ garde « Aucune » (pas la table d'office)
  ouvrirReglages();
  await attendre(100);
  ok('⚙ rouverte : « Aucune » gardé', $('#images-table').value === '' && ongletImages().dataset.etat === 'info');
  fenetreReglages().fermer({ forcer: true });
  clearInterval(battement);
});
