// Filtre sur plusieurs colonnes réunies par « ou » (#281), par le module
// commun avec le Kanban (../_commun/filtres.js ; règles vérifiées en détail
// par le banc du Kanban) : éditeur (« ＋ ou », colonnes de même nature, ✕),
// étiquette, cartes filtrées, puis « + Nouvelle carte » (rien de prérempli,
// avis avec les colonnes réunies).
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $, $$ } = Banc;
  const cartes = () => Banc.cartes().sort((a, b) => a - b).join();
  const visible = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const plusOu = () => $('#filtre-ajouter-ou');
  const autres = () => $$('#filtre-autres .filtre-ou select');
  const noms = () => $$('#filtre-valeurs .filtre-valeur-nom').map(n => n.textContent);
  const cocher = async (texte) => {
    $$('#filtre-valeurs .filtre-valeur').find(v => v.querySelector('.filtre-valeur-nom').textContent === texte).querySelector('input').click();
    await attendre(50);
  };
  const etiquette = () => $('#filtres-actifs .filtre-chip')?.textContent || '';

  // ── A. L'éditeur ──
  $('#filtres-bouton').click();
  $('#filtre-ajouter').click();
  await attendre(50);
  ok('nouveau filtre sur Priorité', AFFICHAGE.panneauFiltres.edite()?.col === 'Priorite');
  ok('« ＋ ou » visible et proposé (Thèmes est aussi un choix)', visible(plusOu()) && !plusOu().disabled);
  plusOu().click();
  await attendre(50);
  ok('« ＋ ou » : Thèmes ajoutée', AFFICHAGE.panneauFiltres.edite()?.ou?.join() === 'Themes', JSON.stringify(AFFICHAGE.panneauFiltres.edite()));
  ok('« ou [Thèmes ▾] ✕ » affiché', autres().length === 1 && visible(autres()[0]) && autres()[0].value === 'Themes');
  ok('liste « ou » : les choix seulement (ni Projet, ni Rédacteurs…)',
    [...autres()[0].options].map(o => o.textContent).join() === 'Thèmes', [...autres()[0].options].map(o => o.textContent).join());
  ok('valeurs des deux colonnes réunies, dans l\'ordre des choix', noms().join('|') === '(vide)|Now|Later|Guide|Site|Formation', noms().join('|'));
  // #302 : les choix déclarés qu'aucune carte ne porte viennent en fin de liste, grisés, à 0
  const absentes = () => $$('#filtre-valeurs .filtre-valeur.absente .filtre-valeur-nom').map(n => n.textContent);
  ok('#302 : choix jamais utilisés grisés en fin de liste', absentes().join('|') === 'Site|Formation', absentes().join('|'));

  await cocher('Guide');
  ok('« Guide » (dans Thèmes) : carte 1', cartes() === '1', cartes());
  await cocher('Later');
  ok('et « Later » (dans Priorité) : cartes 1 et 2', cartes() === '1,2', cartes());
  ok('étiquette « Priorité ou Thèmes est : … »', etiquette().startsWith('Priorité ou Thèmes est : Guide, Later'), etiquette());

  $('#filtre-autres .filtre-ou-x').click();
  await attendre(50);
  ok('✕ : Thèmes retirée, valeurs gardées', !('ou' in AFFICHAGE.panneauFiltres.edite()) && AFFICHAGE.panneauFiltres.edite().valeurs.length === 2);
  ok('✕ : seule la carte 2 (Later) reste', cartes() === '2', cartes());

  // Une référence : seules les colonnes qui visent la même table
  const colonne = $('#filtre-colonne');
  colonne.value = 'Projet';
  colonne.dispatchEvent(new Event('change'));
  await attendre(50);
  ok('Projet : aucune autre référence vers les projets → « ＋ ou » grisé', plusOu().disabled);
  $('#filtre-supprimer').click();
  await attendre(50);
  AFFICHAGE.ui.fenetre.fermer({ forcer: true });
  ok('filtre supprimé : quatre cartes', cartes() === '1,2,3,4', cartes());

  // ── B. « + Nouvelle carte » ──
  const avis = () => $('#fiche-avis-vue');
  const alerte = () => avis()?.querySelector('.avis-vue-alerte')?.textContent || '';
  const pastilles = () => $$('#fiche-corps .fiche-entete-pastilles .pastille').map(p => p.textContent).join('|');
  ETAT.filtres = [{ col: 'Priorite', ou: ['Themes'], op: 'est', valeurs: ['Now'] }];
  afficherGrille();
  $('#btn-nouvelle').click();
  await attendre(150);
  ok('rien de prérempli : on ne sait pas quelle colonne remplir', pastilles() === '+ Priorité|+ Projet', pastilles());
  ok('alerte « masquée par la vue (Priorité ou Thèmes) »', /masquée par la vue \(Priorité ou Thèmes\)/.test(alerte()), alerte());
  ok('avis visible', visible(avis()));
  $$('#fiche-corps .fiche-entete-pastilles .pastille').find(p => p.textContent === '+ Priorité').click();
  await attendre(150);
  $$('.fiche-menu button.fiche-menu-item').find(b => b.textContent.startsWith('Now')).click();
  await attendre(100);
  ok('Priorité = Now : alerte retirée', alerte() === '', alerte());
  fermerFiche(true);
  ETAT.filtres = [];
});
