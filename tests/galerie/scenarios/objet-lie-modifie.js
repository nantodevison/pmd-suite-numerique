// Modifier un objet lié d'une autre table depuis la fiche d'une carte (#300) :
// titre, choix, référence, date, texte ; colonnes vides « + … » ; nombres et
// colonnes calculées en lecture seule ; écriture dans la table de l'OBJET,
// une seule action ; objet relu et redessiné ; carte à jour au retour ;
// confirmation avant de perdre une saisie (Retour, Échap, ✕) ; retour pendant
// l'envoi ; refus de Grist ; condition de liste déroulante lue dans la table
// de l'objet ; image collée ; réglage ⚙ appliqué pendant une saisie.
//
// Données du faux Grist : carte 1, tâches 1 « Rédiger le guide » (tout
// rempli) et 2 « Relire le guide » (statut seul).
Banc.lancer(async () => {
  const battement = setInterval(() => {}, 4);   // voir tests/page/README.md
  await Banc.demarrer();
  const { ok, attendre, attendreQue, $, $$ } = Banc;
  const corps = (sel) => $(`#fiche-corps ${sel}`);
  const val = (col) => corps(`[data-col="${col}"]`);
  const titre = () => corps('.fiche-titre');
  const sauver = $('#fiche-sauver');
  const ecrire = (zone, texte) => { zone.value = texte; zone.dispatchEvent(new Event('input', { bubbles: true })); };
  const item = (libelle) => $$('.fiche-menu .fiche-menu-item').find(i => i.textContent.trim() === libelle);
  const echap = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  const actions = () => JSON.stringify(FAUX_GRIST.actions.at(-1));
  const ouvrirTache = async (nom) => {
    $$('#fiche-corps .fiche-lie').find(p => p.querySelector('.fiche-lie-nom').textContent === nom).click();
    await attendre(200);
  };

  // ── A. Plusieurs valeurs, une seule écriture, dans la table des tâches ──
  ouvrirFiche(1);
  await attendre(100);
  await ouvrirTache('Relire le guide');
  ecrire(titre(), 'Relire le guide complet');
  ok('titre modifié : « Sauvegarder » actif, rien d\'écrit', !sauver.disabled && FAUX_GRIST.actions.length === 0);
  val('statut').click();
  await attendre(50);
  ok('menu du statut : les choix de la table Taches', Boolean(item('À faire') && item('Fait')));
  item('Fait').click();
  await attendre(50);
  ok('statut choisi : pastille à jour, titre saisi gardé', val('statut').textContent === 'Fait' && titre().value === 'Relire le guide complet');
  val('Echeance').click();
  await attendre(50);
  const calendrier = $('.fiche-menu input[type="date"]');
  calendrier.value = '2026-03-15';
  calendrier.dispatchEvent(new Event('change'));
  await attendre(50);
  ok('« + Échéance » remplie : devient « Échéance 15/03/2026 »', val('Echeance').textContent === 'Échéance15/03/2026', val('Echeance').textContent);
  val('Pilote').click();
  await attendre(150);
  ok('référence : personnes proposées, avec recherche (plus de 12)', Boolean($('.fiche-menu .fiche-menu-saisie') && item('Personne 05')));
  item('Personne 05').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  item('Personne 05')?.click();
  await attendre(100);
  ok('pilote choisi', val('Pilote').textContent === 'Personne 05', val('Pilote').textContent);
  val('Note').click();
  await attendre(50);
  ok('« + Note » : champ de saisie ouvert sous son libellé', corps('.consultation-texte .fiche-libelle-texte')?.textContent === 'Note'
    && Boolean(corps('.fiche-md-saisie')) && document.activeElement === corps('.fiche-md-saisie'));
  ecrire(corps('.fiche-md-saisie'), 'Une **note**');
  ok('toujours rien d\'écrit avant « Sauvegarder »', FAUX_GRIST.actions.length === 0);
  sauver.click();
  await attendre(300);
  const secondes = Date.parse('2026-03-15') / 1000;
  ok('une seule écriture, dans Taches, ligne 2, au format de Grist', FAUX_GRIST.actions.length === 1
    && actions() === `[["UpdateRecord","Taches",2,{"Nom":"Relire le guide complet","statut":"Fait","Echeance":${secondes},"Pilote":5,"Note":"Une **note**"}]]`, actions());
  ok('on reste sur l\'objet, relu et redessiné', ETAT.fiche.consultation?.id === 2 && !ficheModifiee() && sauver.disabled
    && titre().value === 'Relire le guide complet' && corps('.fiche-md-rendu strong')?.textContent === 'note');
  ok('message de sauvegarde', $('#toast').textContent === '✓ Modifications sauvegardées', $('#toast').textContent);
  $('#fiche-libelle .fiche-retour').click();
  await attendre(100);
  ok('retour sans question : la carte montre le nouveau nom', Banc.confirmations.length === 0 && !ETAT.fiche.consultation
    && $$('#fiche-corps .fiche-lie-nom').some(n => n.textContent === 'Relire le guide complet'));
  ok('la carte elle-même n\'a pas été écrite', !FAUX_GRIST.actions.flat().some(a => a[1] === 'EPICs'));

  // ── B. Lecture seule : nombres ; colonne calculée ──
  const structure = FAUX_GRIST.meta._grist_Tables_column;
  const rangNote = structure.id.indexOf(32);
  structure.isFormula[rangNote] = true;   // Note calculée
  structure.formula[rangNote] = '"…"';
  ETAT.doc = null;
  await chargerInfosColonnes();
  await ouvrirTache('Rédiger le guide');
  ok('nombres : pas de menu', !val('Duree').querySelector('.pastille-modifiable') && !val('Avancement').querySelector('.pastille-modifiable'));
  ok('date : modifiable', Boolean(val('Echeance').querySelector('.pastille-modifiable')));
  ok('texte calculé : affiché, sans saisie', corps('.consultation-texte strong')?.textContent === 'Plan' && !corps('.fiche-md-saisie'));
  structure.isFormula[rangNote] = false;
  structure.formula[rangNote] = '';
  ETAT.doc = null;
  await chargerInfosColonnes();
  echap();
  await attendre(100);

  // ── C. Ne pas perdre une saisie : Retour, Échap, ✕ ──
  await ouvrirTache('Rédiger le guide');
  ecrire(titre(), 'Titre en cours');
  Banc.repondre(false);
  $('#fiche-libelle .fiche-retour').click();
  echap();
  $('#fiche-fermer').click();
  await attendre(50);
  ok('Retour, Échap, ✕ refusés : trois questions, saisie gardée', Banc.confirmations.length === 3
    && ETAT.fiche.consultation?.id === 1 && titre().value === 'Titre en cours', Banc.confirmations.length);

  // ── D. ⚙ appliqué pendant une saisie : elle n'est pas perdue ──
  ouvrirReglages();
  await attendre(50);
  $$('#reglages .reglage-colonne input').find(c => c.dataset.col === 'Duree').click();
  $$('#reglages .fenetre-pied button').find(b => b.textContent.trim() === '✓ Appliquer').click();
  await attendre(200);
  ok('⚙ appliqué : saisie gardée', titre().value === 'Titre en cours' && ficheModifiee());

  // ── E. Refus de Grist (droits d'accès) : message, rien de perdu ──
  const envoyer = grist.docApi.applyUserActions;
  grist.docApi.applyUserActions = async () => { throw new Error('Blocked by table update access rules'); };
  sauver.click();
  await attendre(100);
  ok('refus : message et saisie gardée', $('#toast').textContent.includes('Blocked') && ficheModifiee() && titre().value === 'Titre en cours'
    && !sauver.disabled, $('#toast').textContent);

  // ── F. Retour pendant l'envoi : la carte affichée n'est pas remplacée ──
  let liberer;
  grist.docApi.applyUserActions = (a) => new Promise(r => { liberer = () => r(envoyer(a)); });
  Banc.repondre(true);
  sauver.click();
  $('#fiche-libelle .fiche-retour').click();
  await attendre(50);
  liberer();
  await attendre(300);
  grist.docApi.applyUserActions = envoyer;
  ok('retour pendant l\'envoi : on est sur la carte, sans modification en attente', !ETAT.fiche.consultation && !ficheModifiee()
    && titre().value === 'Écrire la documentation', titre().value);
  ok('la tâche, elle, a été écrite', FAUX_GRIST.donnees.Taches.Nom[0] === 'Titre en cours');

  // ── G. La carte se modifie toujours dans SA table ──
  ecrire(titre(), 'Carte modifiée');
  sauver.click();
  await attendre(200);
  ok('carte : écrite dans EPICs', actions() === '[["UpdateRecord","EPICs",1,{"Titre":"Carte modifiée"}]]', actions());

  // ── H. Condition de liste déroulante : lue dans la table de l'objet (#238) ──
  // Condition inventée : seulement la personne pilote de la tâche ($Pilote = 3)
  structure.widgetOptions[structure.id.indexOf(34)] = JSON.stringify({ dropdownCondition: {
    text: 'choice.id == $Pilote',
    parsed: JSON.stringify(['Eq', ['Attr', ['Name', 'choice'], 'id'], ['Attr', ['Name', 'rec'], 'Pilote']]),
  } });
  ETAT.doc = null;
  await chargerInfosColonnes();
  await ouvrirTache('Titre en cours');
  ok('colonne masquée dans ⚙ : absente', !val('Duree') && Boolean(val('Avancement')));
  val('Responsable').click();
  await attendre(200);
  const proposees = $$('.fiche-menu .fiche-menu-libelle').map(e => e.textContent).join('|');
  ok('condition appliquée (pilote, et valeur actuelle gardée)', proposees === '— aucune —|Personne 02|Personne 03', proposees);
  item('— aucune —').click();
  await attendre(50);
  ok('référence vidée : « + Responsable »', val('Responsable').textContent === '+ Responsable');

  // ── I. Image collée dans le texte de l'objet (#330) ──
  corps('.fiche-md-onglet-saisie').click();
  Banc.coller(corps('.fiche-md-saisie'), [await Banc.imageInventee()]);
  await attendreQue(() => corps('.fiche-md-saisie').value.includes('image:Images/Contenu/'));
  const ajout = FAUX_GRIST.actions.flat().find(a => a[0] === 'AddRecord' && a[1] === 'Images');
  ok('image collée : source « Taches #1 »', ajout?.[3].Source === 'Taches #1', ajout?.[3].Source);
  sauver.click();
  await attendre(300);
  ok('sauvegarde : référence vide (0) et renvoi vers l\'image', FAUX_GRIST.donnees.Taches.Responsable[0] === 0
    && FAUX_GRIST.donnees.Taches.Note[0].includes('image:Images/Contenu/'));
  fermerFiche(true);
  clearInterval(battement);
});
