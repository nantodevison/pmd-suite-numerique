// Fiche et cartes : numéro #id (#203), couleurs des statuts (#212),
// cases à cocher de l'aperçu (#208), enregistrement de la fiche.
Banc.lancer(async () => {
  const { ok, attendre } = Banc;
  const enCours = '♻️ En cours';
  const rose = 'rgb(252, 231, 243)'; // PASTEL_PALETTE[2].bg (#fce7f3)

  // Couleur n° 2 de la palette choisie dans ⚙ pour « En cours »
  await Banc.demarrer({ couleursStatut: { [enCours]: 2 } });

  // ── Numéro et couleurs ──
  const carte2 = document.querySelector('.card[data-id="2"]');
  ok('numéro « #2 » affiché sur la carte', /#2\b/.test(carte2?.textContent || ''));
  const colonne = document.querySelector(`.column[data-statut="${enCours}"]`);
  ok('couleur choisie dans ⚙ appliquée à la colonne', getComputedStyle(colonne).backgroundColor === rose, getComputedStyle(colonne).backgroundColor);

  // ── Cases à cocher de l'aperçu (#1 : « - [ ] Plan / - [x] Sommaire ») ──
  await openEditPanel(1);
  await attendre(200);
  const cases = [...document.querySelectorAll('#fiche .fiche-md-rendu input[type="checkbox"]')];
  ok('deux cases dans l\'aperçu, cliquables', cases.length === 2 && cases.every(c => !c.disabled), `${cases.length} case(s)`);
  ok('état lu dans le texte : vide puis cochée', cases[0] && !cases[0].checked && cases[1].checked);
  cases[0].click();
  await attendre(50);
  ok('cocher la 1re case modifie le texte', FICHE.etat().modifs.description === '- [x] Plan\n- [x] Sommaire',
    JSON.stringify(FICHE.etat().modifs.description));
  ok('la fiche est marquée modifiée', FICHE.modifiee());
  const avant = FAUX_GRIST.actions.length;
  await FICHE.sauver();
  const maj = Banc.actionsDepuis(avant).find(a => a[0] === 'UpdateRecord');
  ok('« Sauvegarder » écrit la description', maj && maj[2] === 1 && maj[3].Description === '- [x] Plan\n- [x] Sommaire', JSON.stringify(maj));
  ok('après sauvegarde : plus de modification en attente', !FICHE.modifiee());
  // Le message « ✓ Modifications sauvegardées » ne cache pas « ✓ Sauvegarder »,
  // fiche sur le côté ou au centre (écran peu haut, retour du 2026-11-22, #249)
  const toast = document.getElementById('toast');
  const piedFiche = document.querySelector('#fiche .fiche-panneau-pied');
  const auDessus = () => toast.getBoundingClientRect().bottom <= piedFiche.getBoundingClientRect().top;
  await attendre(400);   // fin de l'animation d'ouverture
  showToast('Essai côté');
  ok('message au-dessus du pied de la fiche (côté)', auDessus(),
    `${toast.getBoundingClientRect().bottom} / ${piedFiche.getBoundingClientRect().top}`);
  document.getElementById('fiche').classList.add('fiche-centre');
  await attendre(100);
  showToast('Essai centre');
  ok('message au-dessus du pied de la fiche (centre)', auDessus(),
    `${toast.getBoundingClientRect().bottom} / ${piedFiche.getBoundingClientRect().top}`);
  document.getElementById('fiche').classList.remove('fiche-centre');

  // ── Recliquer sur la MÊME carte, fiche sur le côté : saisie gardée (#335) ──
  // Par la carte elle-même, puis par son bouton ✏️ : aucune question, la
  // modification en attente reste à sauvegarder.
  changerDepuisMenu('priorite', 'Basse');
  const questionsAvant = Banc.confirmations.length;
  document.querySelector('.card[data-id="1"]').click();
  await attendre(100);
  ok('même carte recliquée : saisie gardée', FICHE.etat().modifs.priorite === 'Basse',
    JSON.stringify(FICHE.etat().modifs));
  document.querySelector('.card[data-id="1"] .card-edit-btn').click();
  await attendre(100);
  ok('✏️ de la même carte : saisie gardée', FICHE.etat().modifs.priorite === 'Basse',
    JSON.stringify(FICHE.etat().modifs));
  ok('même carte : toujours à sauvegarder, sans question', FICHE.modifiee()
    && !document.getElementById('fiche-sauver').disabled
    && Banc.confirmations.length === questionsAvant);

  // ── Fermer sans sauvegarder demande confirmation ──
  Banc.repondre(false);
  FICHE.fermer();
  ok('fermer une fiche modifiée demande confirmation', (Banc.confirmations.at(-1) || '') === Messages.QUESTIONS.fiche);
  ok('« Annuler » : la fiche reste ouverte', FICHE.etat().id === 1);
  FICHE.fermer(true);
  ok('fermeture forcée', FICHE.etat().id === null);

  // ── Échap ferme la fiche ── (les panneaux Tri et Colonnes, posés dans la
  // fenêtre « Gérer la vue » fermée, ne comptent pas comme panneaux ouverts)
  await openEditPanel(2);
  await attendre(100);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await attendre(50);
  ok('Échap : fiche fermée', FICHE.etat().id === null && !document.getElementById('fiche').classList.contains('open'));
});
