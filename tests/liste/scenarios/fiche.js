// Étape 3 de la Liste (#319) : fiche simple « libellé : valeur ».
// Ouverture (✏️, ou clic sur une ligne sans lien), contenu limité aux
// colonnes associées, modification (titre, lien, pastilles, description),
// sauvegarde, abandon, erreur d'écriture ; création préremplie d'après la
// vue (#186), avis « ligne masquée », titre obligatoire.
Banc.lancer(async () => {
  const { ok, $, $$, attendre } = Banc;
  const ligne = (id) => $(`.element[data-id="${id}"]`);
  const visible = (e) => Boolean(e) && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0;
  const ouverte = () => $('#fiche').classList.contains('open');
  const corps = () => $('#fiche-corps');
  const zone = (colId) => corps().querySelector(`[data-colonne="${colId}"]`);
  const pastilles = (colId) => [...zone(colId).querySelectorAll('.pastille')].map(p => p.textContent).join();
  const toast = () => $('#toast').textContent;
  const saisir = (champ, texte) => { champ.value = texte; champ.dispatchEvent(new Event('input', { bubbles: true })); };
  const ecrites = () => FAUX_GRIST.actions.flat();
  const item = (texte) => $$('.fiche-menu-item').find(i => i.textContent.trim().startsWith(texte));
  const crayon = async (id) => { ligne(id).querySelector('.element-details').click(); await attendre(400); };
  const sauver = async () => { $('#fiche-sauver').click(); await attendre(500); };
  const echap = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

  await Banc.demarrer();

  // 1. Ouverture : ✏️ sur une ligne avec lien, clic sur une ligne sans lien
  ok('fiche fermée au départ', !ouverte());
  await crayon(1);
  ok('✏️ : fiche ouverte', ouverte() && $('#fiche-libelle').textContent === 'Détails · #1', $('#fiche-libelle').textContent);
  ok('✏️ : curseur de Grist sur la ligne', FAUX_GRIST.curseur.at(-1) === 1 && ligne(1).classList.contains('selectionnee'));
  ok('« Sauvegarder » grisé sans modification', $('#fiche-sauver').disabled);
  $('#fiche-fermer').click();
  await attendre(50);
  ok('✕ : fiche fermée, sans question', !ouverte() && Banc.confirmations.length === 0);
  ligne(3).querySelector('.element-titre').click();
  await attendre(400);
  ok('ligne sans lien : un clic ouvre la fiche', ouverte() && $('#fiche-libelle').textContent === 'Détails · #3');

  // 2. Contenu : colonnes associées seulement, avec leur libellé
  await crayon(1);
  ok('autre ligne sans modification : pas de question', Banc.confirmations.length === 0);
  ok('titre', corps().querySelector('.fiche-titre').value === 'Convention de partenariat');
  ok('libellés, dans l\'ordre', [...corps().querySelectorAll('.champ-libelle')].map(l => l.textContent).join() === 'url,Type,Projets',
    [...corps().querySelectorAll('.champ-libelle')].map(l => l.textContent).join());
  ok('libellés et valeurs visibles', [...corps().querySelectorAll('.champ-libelle, .champ-valeur')].every(visible));
  ok('lien : adresse et « 🔗 Ouvrir »', $('#fiche-lien').value === 'https://docs.exemple.org/convention'
    && corps().querySelector('.champ-aide a')?.getAttribute('href') === 'https://docs.exemple.org/convention');
  ok('pastilles', pastilles('Type') === 'Administratif' && pastilles('Projets') === 'Atelier vélo');
  ok('description mise en forme', corps().querySelector('.fiche-md-rendu strong')?.textContent === 'signée');
  ok('colonne non associée (Statut) absente', !corps().textContent.includes('Statut'));
  ok('✓ Sauvegarder visible', visible($('#fiche-sauver')));

  // 3. Modifier : rien n'est écrit avant « Sauvegarder »
  saisir(corps().querySelector('.fiche-titre'), 'Convention 2027');
  zone('Type').querySelector('.pastille').click();
  await attendre(300);
  item('Thématique').querySelector('input').click();
  await attendre(100);
  Fiche.fermerMenu();
  ok('pastille choisie affichée tout de suite', pastilles('Type') === 'Administratif,Thématique', pastilles('Type'));
  ok('titre en cours de saisie gardé', corps().querySelector('.fiche-titre').value === 'Convention 2027');
  ok('rien d\'écrit avant « Sauvegarder »', FAUX_GRIST.actions.length === 0 && !$('#fiche-sauver').disabled
    && $('#fiche-modifie').classList.contains('visible'));
  await crayon(1);
  ok('✏️ sur la même ligne : saisie gardée, sans question', Banc.confirmations.length === 0
    && corps().querySelector('.fiche-titre').value === 'Convention 2027');
  // Grist renvoie les lignes pendant la saisie : elle n'est pas écrasée
  FAUX_GRIST.renvoyer();
  await attendre(200);
  ok('envoi de Grist pendant la saisie : saisie gardée', corps().querySelector('.fiche-titre').value === 'Convention 2027');
  await sauver();
  ok('sauvegarde : seules les colonnes modifiées', JSON.stringify(ecrites())
    === JSON.stringify([['UpdateRecord', 'Documents', 1, { Titre: 'Convention 2027', Type: ['L', 'Administratif', 'Thématique'] }]]),
    JSON.stringify(ecrites()));
  ok('sauvegarde : fiche ouverte, message, bouton grisé', ouverte() && toast() === '✓ Modifications sauvegardées' && $('#fiche-sauver').disabled);
  ok('sauvegarde : liste à jour', ligne(1).querySelector('.element-titre').textContent === 'Convention 2027');

  // 4. Liste de références : numéros écrits, valeur retirée
  zone('Projets').querySelector('.pastille').click();
  await attendre(400);
  item('Vitrine').querySelector('input').click();
  await attendre(50);
  item('Atelier vélo').querySelector('input').click();
  await attendre(100);
  Fiche.fermerMenu();
  ok('projets : choix affiché', pastilles('Projets') === 'Vitrine', pastilles('Projets'));
  await sauver();
  ok('projets : numéros de ligne écrits', JSON.stringify(ecrites().at(-1)[3]) === '{"Projets":["L",2]}', JSON.stringify(ecrites().at(-1)));

  // 5. Lien : avertissement, puis la ligne devient un lien
  await crayon(3);
  ok('lien vide : invite à coller l\'adresse', corps().querySelector('.champ-aide').textContent.includes('Collez ici'));
  saisir($('#fiche-lien'), 'javascript:window.PIEGE=3');
  ok('adresse dangereuse : avertissement, pas de lien', corps().querySelector('.champ-aide').textContent.startsWith('⚠️')
    && corps().querySelector('.champ-aide a') === null);
  saisir($('#fiche-lien'), '  https://docs.exemple.org/cr-10 ');
  await sauver();
  ok('lien écrit sans espaces', JSON.stringify(ecrites().at(-1)[3]) === '{"url":"https://docs.exemple.org/cr-10"}');
  ok('la ligne devient un lien', ligne(3).querySelector('a.element-titre')?.getAttribute('href') === 'https://docs.exemple.org/cr-10'
    && visible(ligne(3).querySelector('.element-fleche')));

  // 6. Description : champ Markdown commun ; Ctrl + S
  corps().querySelector('.fiche-md-onglet-saisie').click();
  saisir(corps().querySelector('.fiche-md-saisie'), 'Relu **hier**');
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }));
  await attendre(500);
  ok('Ctrl + S : description écrite', JSON.stringify(ecrites().at(-1)[3]) === '{"Resume":"Relu **hier**"}', JSON.stringify(ecrites().at(-1)));
  ok('description à jour dans la liste', ligne(3).querySelector('.element-description')?.textContent === 'Relu hier');

  // 7. Abandon : question, « Annuler » garde, « OK » abandonne
  saisir(corps().querySelector('.fiche-titre'), 'Brouillon');
  Banc.repondre(false);
  echap();
  ok('Échap avec modifications : question, « Annuler » garde la fiche', ouverte()
    && Banc.confirmations.at(-1) === Messages.QUESTIONS.fiche && corps().querySelector('.fiche-titre').value === 'Brouillon');
  Banc.repondre(true);
  const avantAbandon = FAUX_GRIST.actions.length;
  $('#fiche-annuler').click();
  await attendre(50);
  ok('Annuler puis OK : fiche fermée, rien d\'écrit', !ouverte() && FAUX_GRIST.actions.length === avantAbandon);

  // 8. Écriture refusée : message, saisie gardée
  await crayon(4);
  saisir(corps().querySelector('.fiche-titre'), 'Titre refusé');
  FAUX_GRIST.refuser = true;
  await sauver();
  ok('écriture refusée : message et saisie gardée', toast().includes('écriture refusée') && !$('#fiche-sauver').disabled
    && corps().querySelector('.fiche-titre').value === 'Titre refusé');
  $('#fiche-annuler').click();
  await attendre(50);

  // 9. Nouvelle ligne, sans filtre : pastilles vides à remplir, titre obligatoire
  ok('« ＋ Nouveau » visible', visible($('#bouton-nouveau')));
  $('#bouton-nouveau').click();
  await attendre(400);
  ok('nouvelle fiche', ouverte() && $('#fiche-libelle').textContent === 'Nouvelle ligne' && !$('#fiche-sauver').disabled);
  ok('pastilles vides : « + Type », « + Projets »', pastilles('Type') === '+ Type' && pastilles('Projets') === '+ Projets');
  const avantCreation = FAUX_GRIST.actions.length;
  await sauver();
  ok('sans titre : refus expliqué, rien de créé', toast().includes('Saisissez un titre') && FAUX_GRIST.actions.length === avantCreation);
  $('#fiche-annuler').click();
  await attendre(50);
  ok('abandon : aucune ligne créée', !ouverte() && FAUX_GRIST.actions.length === avantCreation);

  // 10. Vue filtrée sur un projet et un statut : la nouvelle ligne les reçoit (#186)
  ETAT.filtres = [{ col: 'Projets', op: 'est', valeurs: ['Vitrine'] }, { col: 'Statut', op: 'est', valeurs: ['Validé'] }];
  afficher();
  $('#bouton-nouveau').click();
  await attendre(500);
  ok('projet de la vue prérempli', pastilles('Projets') === 'Vitrine', pastilles('Projets'));
  const avis = () => $('#fiche-avis-vue');
  ok('valeur préremplie hors de la fiche : annoncée', avis().textContent.includes('Statut = Validé') && visible(avis()), avis().textContent);
  ok('projet visible dans la fiche : pas répété', !avis().textContent.includes('Vitrine') && !avis().textContent.includes('⚠️'));
  // Changer de projet : la ligne serait masquée, on prévient
  zone('Projets').querySelector('.pastille').click();
  await attendre(400);
  item('Vitrine').querySelector('input').click();
  await attendre(100);
  ok('ligne qui sera masquée : avertissement', avis().textContent.includes('la ligne sera masquée par la vue (Projets)'), avis().textContent);
  item('Vitrine').querySelector('input').click();
  await attendre(100);
  Fiche.fermerMenu();
  ok('projet remis : plus d\'avertissement', !avis().textContent.includes('⚠️'));
  saisir(corps().querySelector('.fiche-titre'), 'Cahier des charges');
  saisir($('#fiche-lien'), 'https://docs.exemple.org/cahier');
  await sauver();
  await Banc.attendreQue(() => $('#fiche-libelle').textContent.startsWith('Détails'));
  const creation = ecrites().at(-1);
  ok('création : valeurs saisies et valeurs de la vue', creation[0] === 'AddRecord' && creation[3].Titre === 'Cahier des charges'
    && creation[3].url === 'https://docs.exemple.org/cahier' && JSON.stringify(creation[3].Projets) === '["L",2]'
    && creation[3].Statut === 'Validé', JSON.stringify(creation));
  ok('création : une seule ligne', ecrites().filter(a => a[0] === 'AddRecord').length === 1);
  ok('création : fiche sur la ligne créée', ouverte() && $('#fiche-libelle').textContent === 'Détails · #100', $('#fiche-libelle').textContent);
  ok('création : ligne dans la liste, curseur dessus', visible(ligne(100)) && FAUX_GRIST.curseur.at(-1) === 100 && toast() === '✓ Ligne créée', toast());

  // 11. Ligne créée mais masquée par la recherche : on le dit
  $('#fiche-fermer').click();
  saisir($('#recherche'), 'introuvable');
  $('#bouton-nouveau').click();
  await attendre(400);
  saisir(corps().querySelector('.fiche-titre'), 'Autre document');
  await sauver();
  await Banc.attendreQue(() => toast().includes('créée'));
  ok('ligne créée mais masquée : annoncé', toast().includes('masquée par les filtres de la vue ou la recherche'), toast());
  saisir($('#recherche'), '');
  $('#fiche-fermer').click();

  // 12. Colonnes facultatives absentes : la fiche se réduit au titre
  await Banc.demarrer({ colonnes: { Lien: null, Description: null, Pastilles: null } });
  ligne(1).querySelector('.element-titre').click();
  await attendre(400);
  ok('titre seul associé : fiche réduite au titre', ouverte() && corps().children.length === 1, corps().children.length);
  $('#fiche-fermer').click();
  await Banc.demarrer({ colonnes: { Titre: null } });
  ok('titre non associé : « ＋ Nouveau » caché', $('#bouton-nouveau').hidden);
  ok('rien de piégé exécuté', window.PIEGE === undefined);
});
