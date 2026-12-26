// Écran « Choisissez une vue » (#350) : à l'ouverture sans vue mémorisée,
// après une suppression, création depuis l'écran, recherche ; et, sans aucune
// vue, toutes les cartes du projet dans les colonnes qui en ont.
Banc.lancer(async () => {
  const { ok, attendre, $, $$ } = Banc;
  const ecran = () => $('#board .choix-vue');
  const noms = () => $$('.choix-vue-nom').map(n => n.textContent).join('|');
  const colonnes = () => $$('.column').map(c => c.dataset.statut).sort().join('|');
  const cleActive = 'kanban.vueActive.docTest.Taches.15';
  const vues = () => [
    { id: 'v1', nom: 'Urgent <b>', projet: 15, tri: [], colonnes: null, filtres: [{ col: 'Priorite', op: 'est', valeurs: ['Haute'] }] },
    { id: 'v2', nom: 'Tout', projet: 15, tri: [], colonnes: null, filtres: [] },
    { id: 'v3', nom: 'Autre projet', projet: 7, tri: [], colonnes: null, filtres: [] },
  ];
  // Rouvre le Kanban, comme au chargement de la page
  const rouvrir = async (options) => {
    STATE.optionsChargees = STATE.vuesLues = STATE.pret = false;
    FAUX_GRIST.demarrer(options);
    await attendre(400);
    $$('dialog[open]').forEach(d => d.close());
  };

  // ── Aucune vue : toutes les cartes du projet ──
  FAUX_GRIST.records.find(r => r.id === 3).Projet = 'Projet inventé B';   // seule carte « Fait »
  await Banc.demarrer();
  ok('aucune vue : pas d\'écran de choix, les cartes du projet', !ecran() && Banc.cartes().sort().join() === '1,2,4', Banc.cartes().join());
  ok('une colonne par statut du projet, pas celle d\'un autre projet', colonnes() === ['♻️ En cours', '🖐️ À faire'].sort().join('|'), colonnes());
  ok('aucun onglet dans la barre', $$('.vue-enregistree').length === 0);
  ok('mode d\'emploi : « Créer ma première vue »', (remplirAide(), $('#aide-creer').textContent.includes('première vue')));
  const projets = FAUX_GRIST.records.map(r => r.Projet);
  FAUX_GRIST.records.forEach(r => { r.Projet = 'Projet inventé B'; });
  FAUX_GRIST.renvoyer();
  await attendre(100);
  ok('projet sans carte : des colonnes quand même, pour en créer une', $$('.btn-add-card').length > 0);
  FAUX_GRIST.records.forEach((r, i) => { r.Projet = projets[i]; });

  // ── Des vues, aucune retenue : écran de choix ──
  await rouvrir({ vues: vues() });
  ok('écran de choix à la place des cartes', !!ecran() && Banc.cartes().length === 0);
  ok('vues du projet seulement, de A à Z, en texte seul', noms() === 'Tout|Urgent <b>' && !$('.choix-vue-nom b'), noms());
  const details = $$('.choix-vue-detail').map(d => d.textContent);
  ok('filtres rappelés sous le nom', details[0] === 'Sans filtre' && details[1].includes('Haute'), details.join('|'));
  ok('un seul groupe : « Partagées »', $$('.choix-vue-groupe').map(g => g.textContent).join() === '👥 Partagées');
  ok('aucun onglet actif', !$('.vue-enregistree.active:not(.vue-selecteur)'));

  // ── Recherche depuis l'écran ──
  changerRecherche('guide');
  ok('la recherche marche depuis l\'écran', Banc.cartes().sort().join() === '1,2' && !$('.hors-vue'), Banc.cartes().join());
  changerRecherche('');
  ok('recherche effacée : l\'écran revient', !!ecran());

  // ── Choisir ──
  $$('.choix-vue-bouton')[1].click();
  ok('clic : la vue s\'affiche', !ecran() && Banc.cartes().join() === '1' && STATE.activeView === 'v1', STATE.activeView);
  ok('choix retenu par le navigateur', localStorage.getItem(cleActive) === 'v1');
  await rouvrir({ vues: vues() });
  ok('réouverture : la vue retenue, sans écran', !ecran() && STATE.activeView === 'v1');

  // ── Ancien réglage « Toutes les cartes » (identifiant « defaut ») ──
  localStorage.setItem(cleActive, 'defaut');
  await rouvrir({ vues: vues() });
  ok('ancien « Toutes les cartes » retenu : écran de choix', !!ecran());

  // ── Créer depuis l'écran ──
  $('.choix-vue-creer').click();
  await attendre(50);
  ok('« ＋ Créer une vue » : « Gérer la vue », cartes visibles derrière', $('dialog[open] #fv-nom') && !ecran() && Banc.cartes().length === 3, Banc.cartes().join());
  fenetreVue.fermer({ forcer: true });
  await attendre(50);
  ok('Annuler : l\'écran revient', !!ecran());
  $('#vue-ajouter').click();
  ok('« ＋ Vue » de la barre : la même fenêtre', !!$('dialog[open] #fv-nom'));
  $('#fv-nom').value = 'Mienne';
  enregistrerFenetreVue();
  await attendre(50);
  ok('vue créée et affichée', !ecran() && VUES.active().nom === 'Mienne' && Banc.cartes().length === 3);

  // ── Supprimer la vue active ──
  supprimerVue();
  ok('vue supprimée : écran de choix', !!ecran() && noms() === 'Tout|Urgent <b>', noms());
  switchView('v1'); supprimerVue();
  switchView('v2'); supprimerVue();
  ok('dernière vue du projet supprimée : les cartes, sans écran', !ecran() && Banc.cartes().length === 3, Banc.cartes().join());
  await attendre(20);
  ok('… et la vue de l\'autre projet est gardée', (FAUX_GRIST.options.vues || []).map(v => v.id).join() === 'v3');
});
