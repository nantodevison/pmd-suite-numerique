// « Qui suis-je ? » et le filtre « 👤 Moi » (#297), communs avec le Kanban
// (../_commun/moi.js) : table des personnes réglée dans ⚙ (liste des tables
// visées, présélection si l'on est déjà déclaré), bouton 👤 de la barre
// (caché, à déclarer, déclaré, oubli), « 👤 Moi » dans le filtre Rédacteurs
// (et pas dans Projet), cartes filtrées, nouvelle carte préremplie, et
// mémoire commune avec le Kanban (même clé du navigateur).
// Personnes inventées du faux Grist : Personne 01 … Personne 13.
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $, $$ } = Banc;
  // Clé du Kanban (#202), gardée telle quelle : déclaré dans l'un, on l'est dans l'autre
  const CLE = 'kanban.moi.doc-invente.Personnes';
  const cartes = () => Banc.cartes().sort((a, b) => a - b).join();
  const bouton = () => $('#btn-moi');
  const select = () => $('#reglages-personnes');
  const appliquer = async () => {
    [...document.querySelectorAll('#reglages .fenetre-pied button')]
      .find(b => b.textContent.trim() === '✓ Appliquer').click();
    await attendre(200);
  };
  // Panneau « Qui suis-je ? » commun avec le Kanban (#371)
  const ouvert = () => !$('#moi-popover').classList.contains('hidden');
  const lignes = () => $$('#moi-liste .filtre-valeur');
  const nomsPanneau = () => lignes().map(l => l.textContent);

  // ── A. Sans table des personnes ──
  ok('sans table réglée : bouton 👤 caché', bouton().hidden);
  ok('Moi.cle : préfixe du Kanban', Moi.cle('doc-invente', 'Personnes') === CLE);

  // ── B. ⚙, onglet « Qui suis-je ? » ──
  $('#btn-reglages').click();
  await attendre(100);
  const libelles = [...select().options].map(o => o.textContent);
  ok('⚙ : « aucune » en tête', libelles[0] === '(aucune : pas de filtre « 👤 Moi »)', libelles[0]);
  ok('⚙ : Personnes proposée avec sa colonne', libelles.includes('Personnes (Rédacteurs)'), libelles.join('|'));
  ok('⚙ : les autres tables visées aussi (Projets…)', libelles.some(l => l.startsWith('Projets (')), libelles.join('|'));
  ok('⚙ : pas la table affichée elle-même (Voir aussi → EPICs)', !libelles.some(l => l.startsWith('EPICs')), libelles.join('|'));
  ok('⚙ : rien de réglé, personne de déclaré → « aucune » sélectionnée', select().value === '', select().value);
  fenetreReglages().fermer({ forcer: true });

  // Déjà déclaré dans le Kanban (même clé) : Personnes présélectionnée
  localStorage.setItem(CLE, '3');
  $('#btn-reglages').click();
  await attendre(100);
  ok('⚙ : déjà déclaré pour Personnes → présélectionnée', select().value === 'Personnes', select().value);
  fenetreReglages().ouvrir('moi');
  ok('⚙ : onglet « Qui suis-je ? » en ✓', $$('#reglages .fenetre-onglet')[2]?.dataset.etat === 'ok',
    $$('#reglages .fenetre-onglet')[2]?.dataset.etat);
  await appliquer();
  ok('Appliquer : option « personnes » enregistrée', FAUX_GRIST.options.personnes === 'Personnes', FAUX_GRIST.options.personnes);
  ok('identité du Kanban reprise : Personne 03', nomMoi() === 'Personne 03', nomMoi());
  ok('bouton 👤 visible et réduit (déclaré)', !bouton().hidden && bouton().textContent === '👤');
  ok('bulle du bouton : le nom déclaré', bouton().title.includes('Personne 03'), bouton().title);

  // ── C. « 👤 Moi » dans le panneau des filtres ──
  $('#filtres-bouton').click();
  $('#filtre-ajouter').click();
  await attendre(50);
  const colonne = $('#filtre-colonne');
  const noms = () => $$('#filtre-valeurs .filtre-valeur-nom').map(n => n.textContent);
  colonne.value = 'Projet';
  colonne.dispatchEvent(new Event('change'));
  await attendre(50);
  ok('Projet (autre table) : pas de « 👤 Moi »', !noms().some(n => n.startsWith('👤')), noms().join('|'));
  colonne.value = 'Redacteurs';
  colonne.dispatchEvent(new Event('change'));
  await attendre(50);
  ok('Rédacteurs : « 👤 Moi (Personne 03) » en tête', noms()[0] === '👤 Moi (Personne 03)', noms().join('|'));
  ok('« 👤 Moi » en gras (valeur spéciale)',
    $$('#filtre-valeurs .filtre-valeur')[0]?.classList.contains('speciale'));
  $$('#filtre-valeurs .filtre-valeur')[0].querySelector('input').click();
  await attendre(50);
  ok('Rédacteurs est 👤 Moi : la carte 3 (Personne 01 et 03)', cartes() === '3', cartes());
  ok('étiquette courte « 👤 Moi »', ($('#filtres-actifs .filtre-chip')?.textContent || '').includes('👤 Moi'),
    $('#filtres-actifs .filtre-chip')?.textContent);
  AFFICHAGE.ui.fenetre.fermer({ forcer: true });

  // ── D. Panneau 👤 : qui est « moi », changer de nom, puis l'oublier ──
  ETAT.filtres = [{ col: 'Redacteurs', op: 'est', valeurs: [Moi.VALEUR] }];
  afficherGrille();
  bouton().click();
  await attendre(150);
  ok('panneau 👤 : ouvert, dans la fenêtre', ouvert()
    && $('#moi-popover').getBoundingClientRect().right <= window.innerWidth);
  ok('panneau 👤 : « Vous êtes : Personne 03 »', $('#moi-actuel').textContent === 'Vous êtes : Personne 03', $('#moi-actuel').textContent);
  ok('panneau 👤 : la colonne citée en exemple', $('#moi-aide').textContent.includes('« Rédacteurs est 👤 Moi »'), $('#moi-aide').textContent);
  ok('panneau 👤 : soi-même en tête et seul coché', nomsPanneau()[0] === 'Personne 03'
    && $$('#moi-liste input:checked').length === 1 && lignes()[0].querySelector('input').checked, nomsPanneau().join('|'));
  ok('panneau 👤 : toute la table, le reste de A à Z', lignes().length > 12
    && nomsPanneau().slice(1).join() === nomsPanneau().slice(1).sort((a, b) => a.localeCompare(b, 'fr')).join(), nomsPanneau().join('|'));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok('Échap ferme le panneau', !ouvert());
  bouton().click();
  await attendre(150);
  bouton().click();
  await attendre(150);
  ok('un second clic sur 👤 le referme', !ouvert());
  bouton().click();
  await attendre(150);
  document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  ok('un clic ailleurs le ferme', !ouvert());

  bouton().click();
  await attendre(150);
  $('#moi-recherche').value = 'zzz';
  $('#moi-recherche').dispatchEvent(new Event('input'));
  ok('recherche sans résultat : message', /Aucune personne/.test($('#moi-liste').textContent), $('#moi-liste').textContent);
  $('#moi-recherche').value = '01';
  $('#moi-recherche').dispatchEvent(new Event('input'));
  lignes().find(l => l.textContent === 'Personne 01').querySelector('input').click();
  await attendre(100);
  ok('choix fait : panneau fermé', !ouvert());
  ok('Personne 01 retenue (clé commune)', localStorage.getItem(CLE) === '1', localStorage.getItem(CLE));
  ok('toujours la carte 3', cartes() === '3', cartes());

  bouton().click();
  await attendre(150);
  $('#moi-oublier').click();
  await attendre(100);
  ok('nom oublié : clé effacée', localStorage.getItem(CLE) === null);
  ok('sans déclaration : aucune carte', cartes() === '', cartes());
  ok('message : invite à se déclarer avec 👤', /Qui suis-je/.test($('#grille .message')?.textContent || ''),
    $('#grille .message')?.textContent);
  ok('bouton 👤 en rouge, « Qui suis-je ? »', bouton().classList.contains('a-declarer')
    && bouton().textContent === '👤 Qui suis-je ?', bouton().className);

  bouton().click();
  await attendre(150);
  ok('sans nom : le panneau le dit, rien à oublier, rien de coché', /pas encore indiqué/.test($('#moi-actuel').textContent)
    && getComputedStyle($('#moi-oublier')).display === 'none' && !$('#moi-liste input:checked'), $('#moi-actuel').textContent);
  document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

  // ── E. Nouvelle carte : « Moi » prérempli par le nom déclaré ──
  choisirMoi(5);
  await attendre(50);
  ok('Personne 05 : aucune carte, plus de rouge', cartes() === '' && !bouton().classList.contains('a-declarer'), cartes());
  $('#btn-nouvelle').click();
  await attendre(200);
  ok('nouvelle carte : Rédacteurs = [5] à écrire', JSON.stringify(ETAT.fiche.vue?.ecrites?.Redacteurs) === JSON.stringify(['L', 5]),
    JSON.stringify(ETAT.fiche.vue?.ecrites));
  ok('nouvelle carte : pas d\'alerte « masquée »', ($('#fiche-avis-vue .avis-vue-alerte')?.textContent || '') === '',
    $('#fiche-avis-vue .avis-vue-alerte')?.textContent);
  fermerFiche(true);

  // ── F. Table des personnes retirée dans ⚙ : plus de bouton ──
  $('#btn-reglages').click();
  await attendre(100);
  select().value = '';
  select().dispatchEvent(new Event('change'));
  await appliquer();
  ok('« aucune » : option vidée, bouton 👤 caché', FAUX_GRIST.options.personnes === '' && bouton().hidden);
  ok('« aucune » : message pour choisir la table dans ⚙', /dans ⚙/.test($('#grille .message')?.textContent || ''),
    $('#grille .message')?.textContent);
  ok('l\'identité reste retenue pour le Kanban', localStorage.getItem(CLE) === '5');
  ETAT.filtres = [];
  afficherGrille();
});
