// Nouvelle carte dans la fiche (#356, #357) : fiche au centre sans changer la
// disposition choisie, description en Markdown et images collées, création,
// « Créer et en ajouter une autre », saisie protégée, erreur de Grist.
Banc.lancer(async () => {
  const { ok, $, $$, attendre, attendreQue } = Banc;
  const battement = setInterval(() => {}, 4);   // voir tests/page/README.md
  const fiche = $('#fiche');
  const pastille = (debut) => $$('#fiche .fiche-pastille').find(b => b.textContent.startsWith(debut));
  const saisie = () => $('#fiche .fiche-md-saisie');
  const titre = () => $('#fiche .fiche-titre');
  const ecrire = (zone, texte) => { zone.value = texte; zone.dispatchEvent(new Event('input', { bubbles: true })); };
  const ajouts = (depuis) => Banc.actionsDepuis(depuis).filter(a => a[0] === 'AddRecord' && a[1] === 'Taches').map(a => a[3]);
  const ouverte = () => fiche.classList.contains('open');
  const suivante = $('#fiche-suivante');
  const affiche = (e) => getComputedStyle(e).display !== 'none';
  // Comme Grist : la carte créée revient par onRecords
  const renvoyer = (id, champs) => {
    FAUX_GRIST.records.push({ id, ...champs, EPIC: null, qui_: [], Projet: 'Kanban', Bloque: [], Bloquee_par: [] });
    FAUX_GRIST.renvoyer();
  };
  await Banc.demarrer();

  // ── A. Ouverture ──
  $('.btn-add-card').click();
  await attendre(200);
  const statut = $('.btn-add-card').dataset.statut;
  ok('« Ajouter une carte » ouvre la fiche, au centre', ouverte() && fiche.classList.contains('fiche-centre'));
  ok('la disposition choisie n\'est pas changée', !Object.values(localStorage).includes('centre'));
  ok('en-tête « Nouvelle carte », sans numéro', $('#fiche-libelle').textContent.includes('Nouvelle carte') && $('#fiche-numero').textContent === '');
  ok('statut de la colonne prérempli', valeurFiche('statut') === statut, valeurFiche('statut'));
  ok('boutons « Créer la carte » et « Créer et en ajouter une autre »',
    $('#fiche-sauver').textContent.includes('Créer la carte') && !$('#fiche-sauver').disabled && affiche(suivante));
  ok('curseur dans le titre', document.activeElement === titre(), document.activeElement?.className);
  ok('description en Markdown, ouverte sur « Modifier »', $('#fiche .fiche-md').classList.contains('en-saisie'));
  const cadre = fiche.getBoundingClientRect();
  ok('la fiche tient dans la fenêtre', cadre.left >= 0 && cadre.right <= innerWidth + 1 && cadre.top >= 0 && cadre.bottom <= innerHeight + 1);

  // ── B. Fermer : confirmation seulement si l'on a saisi quelque chose ──
  FICHE.fermer();
  ok('rien de saisi : fermée sans question', !ouverte() && Banc.confirmations.length === 0);
  await ouvrirNouvelleCarte(statut);
  ecrire(titre(), 'Brouillon');
  Banc.repondre(false);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok('saisie en cours : Échap demande, et « Annuler » garde la saisie', ouverte() && Banc.confirmations.length === 1 && titre().value === 'Brouillon');
  Banc.repondre(true);

  // ── C. Sans titre : refus ──
  ecrire(titre(), '   ');
  let avant = FAUX_GRIST.actions.length;
  await FICHE.sauver();
  ok('sans titre : rien n\'est créé', FAUX_GRIST.actions.length === avant && ouverte());

  // ── D. Image collée, puis création ──
  ecrire(titre(), 'Carte illustrée');
  ecrire(saisie(), '- [ ] à faire\n');
  saisie().setSelectionRange(saisie().value.length, saisie().value.length);
  avant = FAUX_GRIST.actions.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await FICHE.sauver();
  ok('image en cours d\'enregistrement : création refusée', ajouts(avant).length === 0 && ouverte());
  await attendreQue(() => !saisie().value.includes('⏳'));
  const image = Banc.actionsDepuis(avant).find(a => a[1] === 'Images');
  ok('image : source « Taches (nouvelle carte) »', image?.[3]?.Source === 'Taches (nouvelle carte)', image?.[3]?.Source);
  changerDepuisMenu('date', '2026-12-31');
  avant = FAUX_GRIST.actions.length;
  const creation = FICHE.sauver();
  FICHE.sauver();   // double clic
  await attendre(50);
  ok('double clic : une seule carte', ajouts(avant).length === 1, ajouts(avant).length);
  let champs = ajouts(avant)[0];
  ok('titre, statut, projet et échéance écrits', champs.Nom === 'Carte illustrée' && champs.statut === statut
    && champs.Projet === 15 && champs.date_cible === 1798675200, JSON.stringify(champs).slice(0, 200));
  ok('description avec le renvoi de l\'image, sans marque', /^- \[ \] à faire/.test(champs.Description)
    && champs.Description.includes('](image:Images/Contenu/') && !champs.Description.includes('⏳'), champs.Description);
  ok('champs vides non envoyés', !('Priorite' in champs) && !('EPIC' in champs) && !('qui_' in champs) && !('Bloque' in champs), Object.keys(champs).join());
  // Le numéro donné par le faux Grist n'est pas connu d'avance : c'est celui juste avant le suivant
  const numero = (await grist.docApi.applyUserActions([['AddRecord', 'Essai', null, {}]])).retValues[0] - 1;
  renvoyer(numero, champs);
  await creation;
  ok('la fiche reste ouverte sur la carte créée', ouverte() && FICHE.etat().id === numero
    && $('#fiche-numero').textContent === `· #${numero}` && $('#fiche-sauver').textContent.includes('Sauvegarder'), FICHE.etat().id);
  ok('« Créer et en ajouter une autre » masqué sur une carte existante', !affiche(suivante));
  ok('la fiche est de nouveau modifiable', !$('#fiche-corps').inert);
  FICHE.fermer(true);

  // ── E. Créer et en ajouter une autre ──
  await ouvrirNouvelleCarte(statut);
  ecrire(titre(), 'Première');
  ecrire(saisie(), 'Texte de la première');
  changerDepuisMenu('epic', 3);
  changerDepuisMenu('assigne', [2]);
  changerDepuisMenu('priorite', 'Haute');
  avant = FAUX_GRIST.actions.length;
  suivante.click();
  await attendre(300);
  champs = ajouts(avant)[0] || {};
  ok('première carte créée', champs.Nom === 'Première' && champs.EPIC === 3 && JSON.stringify(champs.qui_) === '["L",2]' && champs.Priorite === 'Haute', JSON.stringify(champs));
  ok('fiche repartie : titre et texte vides, curseur dans le titre', FICHE.etat().nouvelle && titre().value === '' && saisie().value === '' && document.activeElement === titre());
  ok('statut, EPIC et personnes gardés, pas la priorité', valeurFiche('statut') === statut && !!pastille('🏷️ Archiver le site') && !!pastille('👤 Bruno') && !!pastille('+ Priorité'));
  ecrire(titre(), 'Deuxième');
  avant = FAUX_GRIST.actions.length;
  titre().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
  await attendre(100);
  champs = ajouts(avant)[0] || {};
  ok('Ctrl + Entrée : deuxième carte créée avec l\'EPIC gardé', champs.Nom === 'Deuxième' && champs.EPIC === 3, JSON.stringify(champs));
  FICHE.fermer(true);

  // ── F. Erreur de Grist : la saisie est gardée ──
  await ouvrirNouvelleCarte(statut);
  ecrire(titre(), 'Refusée');
  const envoyer = grist.docApi.applyUserActions;
  grist.docApi.applyUserActions = async () => { throw new Error('refus simulé'); };
  await FICHE.sauver();
  grist.docApi.applyUserActions = envoyer;
  ok('erreur : fiche ouverte, saisie gardée, bouton réactivé', ouverte() && titre().value === 'Refusée' && !$('#fiche-sauver').disabled && !$('#fiche-corps').inert);
  FICHE.fermer(true);

  // ── G. Carte qu'un filtre de Grist retient : la fiche se ferme et le dit ──
  await ouvrirNouvelleCarte(statut);
  ecrire(titre(), '  Retenue  ');
  avant = FAUX_GRIST.actions.length;
  await FICHE.sauver();
  ok('titre écrit sans espaces autour', ajouts(avant)[0]?.Nom === 'Retenue', ajouts(avant)[0]?.Nom);
  ok('carte jamais renvoyée : fiche fermée, message', !ouverte() && $('#toast').textContent.includes('masquée par un filtre de Grist'), $('#toast').textContent);

  // ── H. Place réservée au tableau : seulement fiche ouverte sur le côté ──
  const reservee = () => $('#board').classList.contains('panel-open');
  await openEditPanel(1);
  ok('fiche sur le côté : place réservée', ouverte() && !fiche.classList.contains('fiche-centre') && reservee());
  $('#fiche .fiche-bascule').click();
  ok('bascule au centre : place rendue', fiche.classList.contains('fiche-centre') && !reservee());
  $('#fiche .fiche-bascule').click();
  ok('retour sur le côté : place réservée', reservee());
  FICHE.fermer();
  ok('fiche fermée : place rendue', !reservee());
  clearInterval(battement);
});
