// Étape 2 de la Liste (#319) : filtres, vues enregistrées et tri, branchés
// par le module commun avec la Galerie (../_commun/barre-vues.js) ;
// colonnes non associées complétées (Statut, Colonnes.completerLignes) ;
// valeurs possibles sans ligne (#302) ; nom réglé dans ⚙ (#264) et clés de
// mémoire « liste.… » ; onOptions rappelé ; changement fait dans Grist ; Échap.
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $, $$ } = Banc;
  const ids = () => $$('.element').map(l => Number(l.dataset.id)).join();
  const onglets = () => $$('#view-tabs .vue-enregistree').map(o => o.textContent.replace('⋯', '').trim());
  // Widget étroit : un sélecteur ▾ remplace les onglets (vues.js)
  const selecteur = () => $('#view-tabs .vue-selecteur');
  const vueAffichee = () => (selecteur() ? selecteur().querySelector('.vue-selecteur-nom').textContent : onglets().join('|'));
  const dialogue = () => AFFICHAGE.ui.fenetre.element;
  const noms = () => $$('#filtre-valeurs .filtre-valeur-nom').map(n => n.textContent);
  const valeur = (texte) => $$('#filtre-valeurs .filtre-valeur').find(v => v.querySelector('.filtre-valeur-nom')?.textContent === texte);

  // ── 1. Mise en place ──
  ok('barre des vues : « Toutes les lignes », « ＋ Vue », « 🔽 Filtres », « ⇅ Trier »',
    vueAffichee() === 'Toutes les lignes' && $('#view-tabs #vue-ajouter')
    && $('#resumes-vue').firstElementChild?.textContent === '🔽 Filtres' && $('#tri-bouton').textContent === '⇅ Trier', vueAffichee());
  ok('barre des vues visible sous la barre du haut', $('#barre-vues').getBoundingClientRect().top >= $('.barre').getBoundingClientRect().bottom - 1);
  const ligne6 = ETAT.lignes.find(l => l.id === 6);
  ok('colonne non associée complétée (Statut de la ligne 6 : « Archivé »)', ligne6?.Statut === 'Archivé', JSON.stringify(ligne6));
  ok('… et Projets garde ses noms (reçus de Grist)', ligne6?.Projets.join() === 'Vitrine');
  const filtrables = ETAT.colonnesFiltrables.map(c => c.label).join('|');
  ok('colonnes filtrables : Choix et Références, par libellé', filtrables === 'Projets|Statut|Type', filtrables);
  ok('sans filtre : sept lignes, par titre', ids() === '7,4,3,1,6,2,5', ids());

  // ── 2. Un filtre sur une colonne NON associée ──
  $('#filtres-bouton').click();
  ok('« 🔽 Filtres » ouvre « Gérer la vue »', dialogue().open);
  $('#filtre-ajouter').click();
  const colonne = $('#filtre-colonne');
  colonne.value = 'Statut';
  colonne.dispatchEvent(new Event('change'));
  await attendre(100);
  ok('Statut : (vide) puis les choix dans l\'ordre de Grist', noms().join('|') === '(vide)|En cours|Validé|Archivé', noms().join('|'));
  valeur('Validé').querySelector('input').click();
  await attendre(50);
  ok('Statut est Validé : lignes 4, 3, 1 (toujours par titre)', ids() === '4,3,1', ids());
  ok('compte de la barre « 3 / 7 »', $('#barre-compte').textContent === '3 / 7', $('#barre-compte').textContent);
  ok('compteur de la fenêtre', $('#fv-compteur').textContent.startsWith('3 '), $('#fv-compteur').textContent);

  // ── 3. 💾 : nouvelle vue perso, sous les clés de la Liste ──
  $('#fv-nom').value = 'Validés';
  AFFICHAGE.ui.enregistrerFenetre();
  await attendre(50);
  const vueValides = AFFICHAGE.vues.toutes().find(v => v.nom === 'Validés');
  ok('vue perso créée et active', vueValides?.perso && AFFICHAGE.vues.activeId() === vueValides.id);
  ok('vue perso retenue sous la clé « liste.vuesPerso.doc-invente.Documents »',
    (localStorage.getItem('liste.vuesPerso.doc-invente.Documents') || '').includes('Validés'));
  ok('vue active retenue par le navigateur', localStorage.getItem('liste.vueActive.doc-invente.Documents') === vueValides?.id);
  ok('vue perso : rien d\'écrit dans le document', !FAUX_GRIST.options.vues);
  ok('« 🔽 1 filtre »', $('#filtres-bouton').textContent === '🔽 1 filtre', $('#filtres-bouton').textContent);

  // ── 4. Valeurs possibles sans ligne (#302) : « Observatoire » proposé à 0 ──
  AFFICHAGE.ui.afficher(Vues.DEFAUT);
  await attendre(50);
  ok('« Toutes les lignes » : sept lignes, aucun filtre', ids() === '7,4,3,1,6,2,5' && ETAT.filtres.length === 0, ids());
  AFFICHAGE.ui.ouvrirFenetre('filtres');
  $('#filtre-ajouter').click();
  colonne.value = 'Projets';
  colonne.dispatchEvent(new Event('change'));
  await Banc.attendreQue(() => valeur('Observatoire'));
  ok('Projets : « Observatoire » proposé, à 0, sans aucun document',
    valeur('Observatoire')?.querySelector('.filtre-valeur-nb')?.textContent === '0', noms().join('|'));
  valeur('Vitrine').querySelector('input').click();
  await attendre(50);
  ok('Projets est Vitrine : lignes 4, 3, 6, 2', ids() === '4,3,6,2', ids());

  // ── 5. Tri au choix : onglet Tri de « Gérer la vue » ──
  AFFICHAGE.ui.ouvrirFenetre('tri');
  ok('onglet Tri dans « Gérer la vue », avec son texte « par titre »',
    dialogue().contains($('#fv-tri')) && $('#fv-tri').textContent.includes('rangées par titre'), $('#fv-tri').textContent.slice(0, 120));
  ETAT.tri = [{ col: 'Statut', sens: 'asc' }];
  afficher();
  ok('tri par Statut (ordre des choix), le titre départage : 2, 4, 3, 6', ids() === '2,4,3,6', ids());
  ok('bouton-résumé « ⇅ Statut ↑ »', $('#tri-bouton').textContent.includes('Statut'), $('#tri-bouton').textContent);
  ETAT.filtres = [];
  afficher();
  ok('sans filtre, toujours par Statut : vides à la fin', ids() === '7,2,4,3,1,6,5', ids());
  AFFICHAGE.ui.fenetre.fermer({ forcer: true });
  await attendre(50);
  // (la fenêtre a été ouverte sur l'onglet Tri avec le filtre Vitrine déjà posé)
  ok('Annuler : état d\'avant l\'onglet Tri (filtre Vitrine, pas de tri, par titre)',
    ETAT.tri.length === 0 && ids() === '4,3,6,2', ids());

  // ── 6. Vue partagée ──
  ETAT.filtres = [{ col: 'Statut', op: 'nestpas', valeurs: ['Archivé'] }];
  afficher();
  $('#vue-ajouter').click();
  $('#vue-nom').value = 'En service';
  $('#vue-nom-popover input[name="vue-portee"][value="partagee"]').checked = true;
  $('#vue-nom-valider').click();
  await attendre(50);
  const partagees = FAUX_GRIST.options.vues || [];
  ok('vue partagée écrite dans les options du widget', partagees.length === 1 && partagees[0].nom === 'En service',
    JSON.stringify(partagees));
  ok('vue partagée active : six lignes (sans l\'archivée)', ids() === '7,4,3,1,2,5', ids());
  ok('message : « Enregistrer » dans Grist', $('#toast').textContent.includes('Enregistrer'), $('#toast').textContent);

  // ── 7. La recherche dépasse la vue (#350) ──
  const bilan = () => $('#bilan-recherche');
  const recherche = $('#recherche');
  recherche.value = 'compte rendu';
  recherche.dispatchEvent(new Event('input'));
  ok('lignes de la vue : 4 et 3, sans marque', !$('.element.hors-vue') && bilan().textContent === '🔍 2 lignes trouvées' && ids() === '4,3' && $('#barre-compte').textContent === '2 / 7', ids());
  recherche.value = 'archivé';
  recherche.dispatchEvent(new Event('input'));
  ok('ligne hors de la vue : trouvée, en pointillés', ids() === '6' && $('.element').classList.contains('hors-vue'), ids());
  ok('… avec la raison', $('.hors-vue-raison')?.textContent === 'Hors de la vue (Statut)', $('.hors-vue-raison')?.textContent);
  ok('bilan : hors de la vue « En service »', bilan().textContent === '🔍 1 ligne trouvée, hors de la vue « En service »', bilan().textContent);
  recherche.value = 'introuvable';
  recherche.dispatchEvent(new Event('input'));
  ok('rien trouvé : message et bilan', ($('#contenu .message')?.textContent || '').includes('à la recherche')
    && bilan().textContent === '🔍 Aucune ligne trouvée', bilan().textContent);
  recherche.value = '';
  recherche.dispatchEvent(new Event('input'));
  ok('recherche vidée : la vue revient, sans marque', ids() === '7,4,3,1,2,5' && bilan().hidden && !$('.hors-vue'), ids());

  // ── 8. Changement fait dans Grist sur une colonne non associée ──
  FAUX_GRIST.modifier(2, { Statut: 'Archivé' });
  await Banc.attendreQue(() => ids() === '7,4,3,1,5');
  ok('Statut changé dans Grist : la ligne 2 sort de la vue', ids() === '7,4,3,1,5', ids());

  // ── 9. Grist rappelle onOptions (après un setOption) : rien n'est relu ──
  FAUX_GRIST.renvoyerOptions({ vues: [] });
  await attendre(50);
  ok('onOptions rappelé : même vue, mêmes lignes', AFFICHAGE.vues.active()?.nom === 'En service' && ids() === '7,4,3,1,5', ids());

  // ── 10. ⚙ : nom de la Liste (#264) ──
  $('#bouton-reglages').click();
  ok('⚙ ouvre les réglages, sur le nom (vide)', $('#reglages').open && $('#reglages-nom').value === '');
  $('#reglages-nom').value = '  Documents Atelier  ';
  $('#reglages-nom').dispatchEvent(new Event('input', { bubbles: true }));
  [...$('#reglages').querySelectorAll('button')].find(b => b.textContent.includes('Appliquer')).click();
  await attendre(100);
  ok('nom écrit dans les options, sans espaces autour', FAUX_GRIST.options.nom === 'Documents Atelier', FAUX_GRIST.options.nom);
  ok('fenêtre fermée, rappel « Enregistrer »', !$('#reglages').open && $('#toast').textContent.includes('Enregistrer'));
  ok('barre : « 📋 Liste · Documents Atelier », table au survol',
    $('#barre-titre').textContent === '📋 Liste · Documents Atelier' && $('#barre-titre').title === 'Table : Documents',
    $('#barre-titre').textContent);
  ok('nouvelles clés : la vue perso « Validés » n\'est plus proposée',
    !AFFICHAGE.vues.toutes().some(v => v.nom === 'Validés'));
  ok('… la vue partagée reste', AFFICHAGE.vues.toutes().some(v => v.nom === 'En service'));
  ok('… et l\'on revient sur « Toutes les lignes » : sept lignes, par titre',
    AFFICHAGE.vues.activeId() === Vues.DEFAUT && ids() === '7,4,3,1,6,2,5', ids());
  ETAT.filtres = [{ col: 'Type', op: 'est', valeurs: ['Thématique'] }];
  afficher();
  $('#vue-ajouter').click();
  $('#vue-nom').value = 'Thématiques';
  $('#vue-nom-popover input[name="vue-portee"][value="perso"]').checked = true;
  $('#vue-nom-valider').click();
  await attendre(50);
  ok('vue perso rangée sous la clé avec le nom',
    (localStorage.getItem('liste.vuesPerso.doc-invente.Documents.Documents Atelier') || '').includes('Thématiques'));

  // ── 11. Échap ferme le petit panneau ouvert ──
  $('#vue-ajouter').click();
  ok('panneau du nom de vue ouvert', !$('#vue-nom-popover').classList.contains('hidden'));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  ok('Échap : panneau fermé', $('#vue-nom-popover').classList.contains('hidden'));
});
