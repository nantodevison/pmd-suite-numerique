// EPIC modifiable depuis la fiche (2026-12-06) : changer, retirer, garder
// l'EPIC d'un autre projet, et avis « la carte sera masquée par la vue »
// quand les valeurs choisies dans la fiche ne respectent plus les filtres.
Banc.lancer(async () => {
  const { ok, $, $$, attendre } = Banc;

  // Un EPIC d'un AUTRE projet (n° 16), porté par la carte n° 3 : il ne fait
  // pas partie des EPICs proposés, mais doit rester affiché et sélectionnable.
  const E = FAUX_GRIST.donnees.EPICs;
  E.id.push(4); E.Nom.push('EPIC d\'un autre projet'); E.Priorite.push('Now'); E.Phase.push('Cadrage'); E.Projet.push(16);
  FAUX_GRIST.donnees.Projets2.id.push(16); FAUX_GRIST.donnees.Projets2.Nom.push('Autre projet');
  Object.assign(FAUX_GRIST.records.find(r => r.id === 3), { EPIC: 'EPIC d\'un autre projet', EPIC_Priorite: 'Now' });
  await Banc.demarrer();

  // Outils : pastille EPIC de la fiche, menu ouvert, avis, message
  const pastille = () => $('#edit-panel .fiche-rappel');
  const ouvrirMenu = async () => { pastille().click(); await attendre(100); };
  const lignesMenu = () => [...($('.fiche-menu')?.querySelectorAll('.fiche-menu-libelle, .fiche-menu-separateur') || [])]
    .map(e => e.textContent).filter(t => !t.startsWith('—'));
  const choisir = async (texte) => {
    [...$$('.fiche-menu button.fiche-menu-item')].find(b => b.textContent.startsWith(texte)).click();
    await attendre(50);
  };
  const avis = () => $('#fiche-avis-vue');
  const alerte = () => avis()?.querySelector('.avis-vue-alerte')?.textContent || '';
  const sauver = async () => {
    const avant = FAUX_GRIST.actions.length;
    await saveEditPanel();
    await attendre(50);
    return Banc.actionsDepuis(avant).find(a => a[0] === 'UpdateRecord');
  };
  const message = () => document.getElementById('toast')?.textContent || '';
  const filtre = (col, op, valeurs) => ({ col, op, valeurs });

  // ── A. Changer l'EPIC d'une carte qui en a déjà un ──
  STATE.filters = [];
  await openEditPanel(1);
  await attendre(200);
  ok('EPIC enregistré : pastille cliquable', pastille()?.tagName === 'BUTTON', pastille()?.tagName);
  ok('pastille : nom de l\'EPIC', pastille().textContent === '🏷️ Écrire la documentation', pastille().textContent);
  await ouvrirMenu();
  ok('menu : les EPICs du projet seulement, sans séparateur (pas de filtre)',
    lignesMenu().join('|') === 'Écrire la documentation|Préparer la démonstration|Archiver le site', lignesMenu().join('|'));
  await choisir('Archiver');
  ok('nouvel EPIC affiché dans la pastille', pastille().textContent === '🏷️ Archiver le site', pastille().textContent);
  ok('fiche marquée modifiée', STATE.editPanel.dirty && STATE.editPanel.fields.epic === 3, JSON.stringify(STATE.editPanel.fields));
  ok('sans filtre : pas d\'avis', avis()?.hidden === true);
  let maj = await sauver();
  ok('« Sauvegarder » écrit EPIC = 3', maj && maj[2] === 1 && maj[3].EPIC === 3, JSON.stringify(maj));
  ok('message habituel', message() === '✓ Modifications sauvegardées', message());

  // ── B. Retirer l'EPIC (« — aucun — ») ──
  await openEditPanel(2);
  await attendre(200);
  await ouvrirMenu();
  await choisir('—');
  ok('EPIC retiré : pastille « + Choisir un EPIC »', pastille().textContent === '🏷️ + Choisir un EPIC', pastille().textContent);
  maj = await sauver();
  ok('« Sauvegarder » écrit EPIC = 0 (vide)', maj && maj[2] === 2 && maj[3].EPIC === 0, JSON.stringify(maj));

  // ── C. Carte sans EPIC : on peut toujours le choisir ──
  await openEditPanel(4);
  await attendre(200);
  ok('sans EPIC : pastille « + Choisir un EPIC »', pastille()?.textContent === '🏷️ + Choisir un EPIC', pastille()?.textContent);
  await ouvrirMenu();
  await choisir('Préparer');
  maj = await sauver();
  ok('sans EPIC : « Sauvegarder » écrit EPIC = 2', maj && maj[3].EPIC === 2, JSON.stringify(maj));

  // ── D. EPIC d'un autre projet : affiché et toujours proposé ──
  await openEditPanel(3);
  await attendre(200);
  ok('autre projet : nom affiché', pastille().textContent === '🏷️ EPIC d\'un autre projet', pastille().textContent);
  await ouvrirMenu();
  ok('autre projet : proposé avec ceux du projet', lignesMenu().includes('EPIC d\'un autre projet') && lignesMenu().length === 4,
    lignesMenu().join('|'));
  await choisir('Écrire');
  await ouvrirMenu();
  ok('après un autre choix : l\'EPIC enregistré reste proposé (retour possible)', lignesMenu().includes('EPIC d\'un autre projet'),
    lignesMenu().join('|'));
  Fiche.fermerMenu();
  closeEditPanel(true);

  // ── E. Filtre « EPIC est … » : menu rangé, avis, message ──
  STATE.filters = [filtre('EPIC', 'est', ['Écrire la documentation'])];
  await openEditPanel(1);
  await attendre(200);
  ok('dans la vue : pas d\'avis à l\'ouverture', avis()?.hidden === true);
  await ouvrirMenu();
  ok('menu : EPIC de la vue, puis « Hors de la vue », puis les autres',
    lignesMenu().join('|') === 'Écrire la documentation|Hors de la vue|Préparer la démonstration|Archiver le site', lignesMenu().join('|'));
  await choisir('Archiver');
  ok('EPIC hors de la vue : alerte « masquée par la vue (EPIC) »', /masquée par la vue \(EPIC\)/.test(alerte()), alerte());
  await ouvrirMenu();
  await choisir('Écrire');
  ok('retour à l\'EPIC de la vue : alerte retirée', alerte() === '' && avis().hidden, alerte());
  await ouvrirMenu();
  await choisir('Préparer');
  maj = await sauver();
  ok('sortie de la vue : EPIC écrit quand même (2)', maj && maj[3].EPIC === 2, JSON.stringify(maj));
  ok('sortie de la vue : rappelée dans le message', /masquée par la vue \(EPIC\)/.test(message()), message());

  // ── F. Carte déjà hors de la vue (ouverte depuis un lien) : pas d'alerte ──
  STATE.filters = [filtre('EPIC', 'est', ['Préparer la démonstration'])];
  await openEditPanel(1);   // carte n° 1 : « Écrire la documentation », déjà hors de la vue
  await attendre(200);
  await ouvrirMenu();
  await choisir('Archiver');
  ok('carte déjà hors de la vue : pas d\'alerte', alerte() === '', alerte());
  closeEditPanel(true);

  // ── G. Colonne calculée (« EPIC › Priorite ») : non jugée ──
  // La carte n° 1 a EPIC_Priorite = Now ; après le changement d'EPIC, la
  // nouvelle valeur n'est connue qu'une fois Grist l'a recalculée.
  STATE.filters = [filtre('EPIC_Priorite', 'est', ['Now'])];
  await openEditPanel(1);
  await attendre(200);
  await ouvrirMenu();
  await choisir('Archiver');
  ok('filtre sur une colonne calculée : pas d\'alerte', alerte() === '', alerte());
  closeEditPanel(true);

  // ── H. Autre pastille (Statut) : même avis ──
  STATE.filters = [filtre('statut', 'nestpas', ['✅ Fait'])];
  await openEditPanel(1);
  await attendre(200);
  changerDepuisMenu('statut', '✅ Fait');
  ok('statut hors de la vue : alerte', /masquée par la vue/.test(alerte()), alerte());
  closeEditPanel(true);
  STATE.filters = [];
});
