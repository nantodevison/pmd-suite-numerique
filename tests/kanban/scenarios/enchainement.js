// Affichage « ⛓ Enchaînement » (#311) : switch, cadres par EPIC, cartes liées
// hors de la vue, couleurs de ⚙, fiche, recherche.
// Cartes inventées ajoutées au faux Grist : #5 → #6 → #7 → #8 (EPIC 1),
// #6 bloque aussi #2 (EPIC 2), et #90, d'un autre projet, bloque #5.
Banc.lancer(async () => {
  const { ok, attendre, $, $$ } = Banc;
  const FAIT = '✅ Fait', AFAIRE = '🖐️ À faire', COURS = '♻️ En cours';
  const DOC = 'Écrire la documentation';

  const ajouter = (id, Nom, statut, EPIC, Projet = 'Kanban') => FAUX_GRIST.records.push({ id, Nom, statut,
    Description: '', Priorite: 'Moyenne', qui_: [], date_cible: null, Projet, EPIC, EPIC_Priorite: null, EPIC_Phase: null,
    Bloque: [], Bloquee_par: [] });
  ajouter(5, 'Lister les pages', FAIT, DOC);
  ajouter(6, 'Écrire les pages', COURS, DOC);
  ajouter(7, 'Relire les pages', AFAIRE, DOC);
  ajouter(8, 'Publier les pages', AFAIRE, DOC);
  ajouter(90, 'Choisir un outil', AFAIRE, null, 'Autre');
  const liens = { 1: [2], 5: [6], 6: [7, 2], 7: [8], 90: [5] };
  const ids = FAUX_GRIST.records.map(r => r.id);
  FAUX_GRIST.donnees.Projets2 = { id: [15, 16], Nom: ['Kanban', 'Autre'] };
  FAUX_GRIST.donnees.Taches = {   // lue par fetchTable, avec les numéros
    id: ids, Nom: FAUX_GRIST.records.map(r => r.Nom), statut: FAUX_GRIST.records.map(r => r.statut),
    Projet: FAUX_GRIST.records.map(r => r.Projet === 'Autre' ? 16 : 15),
    Bloque: ids.map(id => liens[id] ? ['L', ...liens[id]] : null),
    Bloquee_par: ids.map(id => { const l = ids.filter(x => (liens[x] || []).includes(id)); return l.length ? ['L', ...l] : null; }),
  };

  await Banc.demarrer();
  await attendre(300);

  const bouton = (nom) => $(`#choix-affichage [data-affichage="${nom}"]`);
  const cadre = (titre) => $$('.ench-cadre').find(c => c.querySelector('.ench-entete')?.textContent.includes(titre));
  const dans = (c, choix = '') => c ? [...c.querySelectorAll('.ench-carte' + choix)].map(x => Number(x.dataset.id)).sort((a, b) => a - b).join() : 'pas de cadre';
  const fleches = (c) => [...c.querySelectorAll('.ench-trait')].map(t => `${t.dataset.de}>${t.dataset.vers}`).sort().join(' ');
  const carte = (c, id) => c.querySelector(`.ench-carte[data-id="${id}"]`);

  // ── Switch ──
  ok('ouverture en colonnes', $$('.column').length > 0 && !$$('.ench-cadre').length);
  ok('switch visible, « Kanban » enfoncé', !$('#choix-affichage').hidden && bouton('kanban').getAttribute('aria-pressed') === 'true');
  const couleurs = Object.fromEntries($$('.card').map(c => [c.dataset.id, c.style.borderLeftColor]));
  const avant = FAUX_GRIST.actions.length;
  bouton('schema').click();
  ok('clic : schéma à la place des colonnes', $$('.ench-cadre').length > 0 && !$$('.column').length);
  ok('« Enchaînement » enfoncé', bouton('schema').getAttribute('aria-pressed') === 'true' && bouton('kanban').getAttribute('aria-pressed') === 'false');

  // ── Cadres ──
  const entetes = $$('.ench-entete').map(e => e.textContent).join(' | ');
  ok('un cadre par EPIC, « Sans EPIC » à la fin',
    entetes === '🏷️ Archiver le site | 🏷️ Écrire la documentation | 🏷️ Préparer la démonstration | Sans EPIC', entetes);
  let doc = cadre(DOC);
  ok('cadre de l\'EPIC : ses cartes et leurs voisines', dans(doc) === '1,2,5,6,7,8,90', dans(doc));
  ok('flèches', fleches(doc) === '1>2 5>6 6>2 6>7 7>8 90>5', fleches(doc));
  ok('autre EPIC et autre projet en pointillés, avec la raison', dans(doc, '.ench-hors') === '2,90'
    && /Préparer la démonstration/.test(carte(doc, 2).textContent) && /Autre projet/.test(carte(doc, 90).textContent), dans(doc, '.ench-hors'));
  ok('carte sans lien : en grille', !!cadre('Sans EPIC').querySelector('.ench-isolees .ench-carte[data-id="4"]'));
  ok('carte terminée grisée', dans(doc, '.ench-terminee') === '5', dans(doc, '.ench-terminee'));
  const differentes = $$('.ench-carte').filter(c => couleurs[c.dataset.id] && c.style.borderLeftColor !== couleurs[c.dataset.id]);
  ok('mêmes couleurs que dans les colonnes', !differentes.length && Object.keys(couleurs).length === 8, differentes.map(c => c.dataset.id).join());

  // ── Vue : colonnes et filtres ──
  VUES.ajouter(VUES.construire('Documentation', true, { colonnes: [AFAIRE],
    filtres: [{ col: 'EPIC', op: 'est', valeurs: [DOC] }], tri: [] }));
  switchView(VUES.activeId());
  ok('vue filtrée sur un EPIC : un seul cadre', $$('.ench-cadre').length === 1 && !!cadre(DOC), $$('.ench-entete').map(e => e.textContent).join(' | '));
  doc = cadre(DOC);
  ok('statuts masqués par la vue : chaîne gardée, en pointillés', dans(doc) === '1,2,5,6,7,8,90' && dans(doc, '.ench-hors') === '2,5,6,90', dans(doc, '.ench-hors'));
  ok('raison : la colonne en cause', /Hors de la vue \(statut\)/.test(carte(doc, 6).textContent), carte(doc, 6).textContent);

  // ── Fiche ──
  carte(doc, 7).click();
  await attendre(300);
  ok('clic : fiche de la carte', FICHE.etat().ouverte && /Relire les pages/.test($('#fiche').textContent + [...$('#fiche').querySelectorAll('input, textarea')].map(i => i.value).join()));
  FICHE.fermer(true);
  FAUX_GRIST.records.find(r => r.id === 7).statut = FAIT;
  FAUX_GRIST.donnees.Taches.statut[ids.indexOf(7)] = FAIT;
  FAUX_GRIST.demarrer();   // Grist renvoie les cartes
  await attendre(800);
  ok('changement dans Grist : schéma à jour, toujours affiché', !!cadre(DOC) && dans(cadre(DOC), '.ench-terminee') === '5,7', dans(cadre(DOC), '.ench-terminee'));

  // ── Recherche ──
  changerRecherche('relire');
  ok('recherche : la carte et sa chaîne', dans(cadre(DOC)).includes('7'), dans(cadre(DOC)));
  changerRecherche('introuvable');
  ok('recherche sans résultat : message', /Aucun résultat/.test($('#board').textContent) && !$$('.ench-cadre').length);
  changerRecherche('');

  // ── Retour, et colonnes de liens non associées ──
  const { bloque, bloqueePar } = STATE.mapping;
  STATE.mapping.bloque = STATE.mapping.bloqueePar = '';
  renderBoard();
  ok('sans colonnes de liens : switch masqué, retour aux colonnes', $('#choix-affichage').hidden && $$('.column').length > 0);
  Object.assign(STATE.mapping, { bloque, bloqueePar });
  bouton('kanban').click();
  ok('« Kanban » : colonnes', $$('.column').length > 0 && !$$('.ench-cadre').length && !$('#board').classList.contains('en-schema'));
  ok('rien n\'est écrit dans Grist', FAUX_GRIST.actions.length === avant);
});
