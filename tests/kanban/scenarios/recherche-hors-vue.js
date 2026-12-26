// Recherche au-delà de la vue (#350) : toutes les cartes du projet, celles
// que la vue masque en pointillés avec la raison, colonne ajoutée le temps de
// la recherche, bilan au-dessus du tableau ; jamais une carte d'un autre projet.
Banc.lancer(async () => {
  const { ok, $, $$ } = Banc;
  const bilan = () => document.getElementById('bilan-recherche');
  const trouvees = () => Banc.cartes().sort((a, b) => a - b).join();
  const horsVue = () => $$('.card.hors-vue').map(c => Number(c.dataset.id)).sort((a, b) => a - b).join();
  const raison = (id) => $(`.card[data-id="${id}"] .hors-vue-raison`)?.textContent;
  const colonnes = () => $$('.column').map(c => c.dataset.statut);

  // Vue : priorité Haute, colonnes « À faire » et « En cours » seulement (carte #1)
  const vue = { id: 'vue-essai', nom: 'Urgent', projet: 15, tri: [], colonnes: ['🖐️ À faire', '♻️ En cours'],
    filtres: [{ col: 'Priorite', op: 'est', valeurs: ['Haute'] }] };
  await Banc.demarrer({ vues: [vue] });
  switchView('vue-essai');
  ok('vue : la carte #1 seule', trouvees() === '1', trouvees());
  ok('sans recherche : ni bilan ni pointillés', bilan().hidden && !$('.hors-vue'));

  // ── Carte de la vue et carte hors de la vue ──
  changerRecherche('guide');   // #1, et #2 bloquée par elle
  ok('« guide » : #1 et #2', trouvees() === '1,2', trouvees());
  ok('seule #2 est en pointillés', horsVue() === '2', horsVue());
  ok('raison de #2 : la priorité', /^Hors de la vue \(Priorit/.test(raison(2) || ''), raison(2));
  ok('bilan : 2 trouvées, dont 1 hors de la vue', bilan().textContent === '🔍 2 cartes trouvées, dont 1 hors de la vue « Urgent »', bilan().textContent);

  // ── Statut dont la vue n'affiche pas la colonne ──
  changerRecherche('#3');
  ok('« #3 » : trouvée, sa colonne ajoutée à la fin', trouvees() === '3' && colonnes().at(-1) === '✅ Fait', colonnes().join());
  ok('colonne ajoutée en pointillés', $$('.column.hors-vue').map(c => c.dataset.statut).join() === '✅ Fait');
  ok('raisons de #3 : priorité et statut', /\(Priorit.*, .*[Ss]tatut.*\)/.test(raison(3) || ''), raison(3));
  ok('bilan au singulier', bilan().textContent === '🔍 1 carte trouvée, hors de la vue « Urgent »', bilan().textContent);
  ok('colonnes non déplaçables pendant la recherche', $$('.column-header').every(h => !h.draggable));
  ok('la vue n\'a pas changé', STATE.vues[0].colonnes.join() === '🖐️ À faire,♻️ En cours' && !('vues' in FAUX_GRIST.options));

  // ── « Gérer la vue » compte les cartes de la vue, pas celles de la recherche ──
  const compte = compterCartes();
  ok('compteur de la vue : 1 sur 3', compte.affichees === 1 && compte.total === 3, JSON.stringify(compte));

  // ── Fiche d'une carte hors de la vue ──
  await openEditPanel(3);
  ok('la fiche de #3 s\'ouvre', FICHE.etat().id === 3, JSON.stringify(FICHE.etat().id));
  FICHE.fermer(true);

  // ── Rien trouvé, puis recherche effacée ──
  changerRecherche('introuvable');
  ok('rien trouvé : « Aucune carte trouvée »', trouvees() === '' && bilan().textContent === '🔍 Aucune carte trouvée', bilan().textContent);
  changerRecherche('');
  ok('effacée : la vue revient', trouvees() === '1' && bilan().hidden && !$('.hors-vue') && !colonnes().includes('✅ Fait'), colonnes().join());

  // ── Jamais une carte d'un autre projet ──
  FAUX_GRIST.records.find(r => r.id === 2).Projet = 'Projet inventé B';
  FAUX_GRIST.renvoyer();
  await Banc.attendre(100);
  changerRecherche('guide');
  ok('autre projet : #2 n\'est pas trouvée', trouvees() === '1', trouvees());
  changerRecherche('');

  // ── Sans vue active : la recherche marche depuis l'écran de choix, rien « hors de la vue » ──
  switchView(DEFAUT);
  changerRecherche('#3');
  ok('sans filtre : trouvée, sans pointillés', trouvees() === '3' && !$('.hors-vue') && bilan().textContent === '🔍 1 carte trouvée', bilan().textContent);
});
