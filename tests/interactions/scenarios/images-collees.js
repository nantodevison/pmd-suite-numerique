// Images collées dans la description d'une interaction (#330) : collage
// (table « Images » d'office, source « Interactions #1 »), sauvegarde,
// aperçu ; nouvelle interaction ; description calculée par une formule
// (image affichée) ; onglet « Images » de ⚙ (« Aucune » enregistré, collage
// refusé). Images dessinées ici même : aucune image réelle.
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
  const ongletImages = () => $$('dialog.fenetre .fenetre-onglet').find(o => o.textContent.includes('Images'));
  // Le widget ne lit ses options qu'une fois (comme dans Grist) : on les oublie avant chaque départ
  const relancer = async (options) => { ETAT.reglages = null; ETAT.reglagesProposes = true; await Banc.demarrer(options); };

  await relancer({ projet: 1 });

  // ── 1. Collage dans la description ────────────────────────────────
  ouvrirFiche(1);
  await attendre(100);
  passerEnSaisie();
  saisie().setSelectionRange(saisie().value.length, saisie().value.length);
  let avant = FAUX_GRIST.actions.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  const ajout = Banc.actionsDepuis(avant)[0] || [];
  ok('collage : une ligne dans « Images » (table d\'office), source « Interactions #1 »', ajout[0] === 'AddRecord'
    && ajout[1] === 'Images' && ajout[3]?.Source === 'Interactions #1', JSON.stringify(ajout).slice(0, 160));
  ok('collage : renvoi court ajouté au texte', saisie().value.endsWith(`![image 1](image:Images/Contenu/${FAUX_GRIST.images.length})`), saisie().value);
  avant = FAUX_GRIST.actions.length;
  $('#fiche-sauver').click();
  await attendre(300);
  const maj = Banc.actionsDepuis(avant).find(a => a[0] === 'UpdateRecord');
  ok('sauvegarde : la description garde le renvoi, sans base64', (maj?.[3]?.Description || '').includes('](image:Images/Contenu/')
    && !(maj?.[3]?.Description || '').includes('data:'), JSON.stringify(maj).slice(0, 160));
  await attendreQue(() => $('#fiche-corps .fiche-md-rendu img[src^="data:image/"]'));
  ok('aperçu : l\'image s\'affiche', Boolean($('#fiche-corps .fiche-md-rendu img[src^="data:image/"]')));
  fermerFiche(true);

  // ── 2. Nouvelle interaction : la source le dit ─────────────────────
  ouvrirFiche(null);
  await attendre(100);
  passerEnSaisie();
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  ok('nouvelle interaction : source « Interactions (nouvelle interaction) »',
    FAUX_GRIST.images.at(-1)?.Source === 'Interactions (nouvelle interaction)', FAUX_GRIST.images.at(-1)?.Source);
  fermerFiche(true);

  // ── 3. Description calculée par une formule : image affichée ───────
  FAUX_GRIST.records.find(r => r.id === 1).Lien_calcule = `Voir ![schéma](image:Images/Contenu/${FAUX_GRIST.images.length})`;
  await relancer({ projet: 1, colonnes: { Description: 'Lien_calcule' } });
  ouvrirFiche(1);
  await attendreQue(() => $('#fiche-corps .fiche-md-rendu img[src^="data:image/"]'));
  ok('description calculée (lecture seule) : l\'image s\'affiche', Boolean($('#fiche-corps .fiche-md-rendu img[src^="data:image/"]'))
    && !$('#fiche-corps .fiche-md-saisie'));
  fermerFiche(true);
  await relancer({ projet: 1 });

  // ── 4. Onglet « Images » de ⚙ ─────────────────────────────────────
  $('#bouton-reglages').click();
  await attendre(100);
  ok('⚙ : onglet « Images », table « Images » proposée d\'office (✓)', ongletImages()?.dataset.etat === 'ok'
    && $('#images-table').value === 'Images', `${ongletImages()?.dataset.etat} ${$('#images-table')?.value}`);
  $('#images-table').value = '';
  $('#images-table').dispatchEvent(new Event('change', { bubbles: true }));
  $$('.fenetre-pied button').find(b => b.textContent.includes('Appliquer')).click();
  await attendre(200);
  ok('⚙ : « Aucune » enregistré (false), projet gardé', FAUX_GRIST.options.images === false && FAUX_GRIST.options.projet === 1,
    JSON.stringify(FAUX_GRIST.options));
  ouvrirFiche(2);
  await attendre(100);
  passerEnSaisie();
  const n = FAUX_GRIST.images.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await attendreQue(preparee);
  ok('« Aucune » : collage refusé avec un message, rien d\'enregistré', alerte().textContent.includes('désactivé')
    && FAUX_GRIST.images.length === n, alerte().textContent);
  fermerFiche(true);
  // Options relues au départ suivant : « Aucune » est retenu
  await relancer({ projet: 1, images: false });
  $('#bouton-reglages').click();
  await attendre(100);
  ok('⚙ rouverte : « Aucune » gardé', $('#images-table').value === '' && ongletImages().dataset.etat === 'info');
  FENETRE.fermer({ forcer: true });
  clearInterval(battement);
});
