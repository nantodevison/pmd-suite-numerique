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
  const items = () => $$('.fiche-menu .fiche-menu-item');
  const saisie = () => $('.fiche-menu .fiche-menu-saisie');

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

  // ── D. Changer de nom, puis l'oublier (14 personnes > 12 : menu avec recherche) ──
  ETAT.filtres = [{ col: 'Redacteurs', op: 'est', valeurs: [Moi.VALEUR] }];
  afficherGrille();
  bouton().click();
  await attendre(150);
  ok('menu 👤 : champ de recherche', !!saisie());
  ok('menu 👤 : « oublier mon nom » en tête', items()[0]?.textContent === '— oublier mon nom —', items()[0]?.textContent);
  saisie().value = '01';
  saisie().dispatchEvent(new Event('input'));
  await attendre(50);
  items().find(i => i.textContent === 'Personne 01').click();
  await attendre(100);
  ok('Personne 01 retenue (clé commune)', localStorage.getItem(CLE) === '1', localStorage.getItem(CLE));
  ok('toujours la carte 3', cartes() === '3', cartes());

  bouton().click();
  await attendre(150);
  items()[0].click();   // — oublier mon nom —
  await attendre(100);
  ok('nom oublié : clé effacée', localStorage.getItem(CLE) === null);
  ok('sans déclaration : aucune carte', cartes() === '', cartes());
  ok('message : invite à se déclarer avec 👤', /Qui suis-je/.test($('#grille .message')?.textContent || ''),
    $('#grille .message')?.textContent);
  ok('bouton 👤 en rouge, « Qui suis-je ? »', bouton().classList.contains('a-declarer')
    && bouton().textContent === '👤 Qui suis-je ?', bouton().className);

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
