// Filtre sur plusieurs colonnes réunies par « ou » (#281), dans
// ../_commun/filtres.js : règles vérifiées sur le module (données inventées),
// puis dans le Kanban : éditeur (« ＋ ou », colonnes de même nature, ✕),
// étiquette, cartes filtrées, « 👤 Moi », avis de « Nouvelle carte ».
Banc.lancer(async () => {
  const { ok, $, $$, attendre } = Banc;
  await Banc.demarrer();
  const F = Filtres;

  // ── A. Règles, sur le module ──
  ok('colonnesDe : col seule (ancien format)', F.colonnesDe({ col: 'A', op: 'est', valeurs: [] }).join() === 'A');
  ok('colonnesDe : col puis ou, sans doublon',
    F.colonnesDe({ col: 'A', ou: ['B', 'A', 'C'], op: 'est', valeurs: [] }).join() === 'A,B,C');
  ok('nature : Ref et RefList vers la même table',
    F.natureColonne('Ref:Personnes') === F.natureColonne('RefList:Personnes')
    && F.natureColonne('Ref:Personnes') !== F.natureColonne('Ref:Projets'));
  ok('nature : Choice et ChoiceList', F.natureColonne('Choice') === F.natureColonne('ChoiceList'));

  const chef = { Chef: 'Alice', Contrib: ['Bruno'] };
  const contributeur = { Chef: 'Bruno', Contrib: ['Alice', 'Chloé'] };
  const sans = { Chef: null, Contrib: [] };
  const autre = { Chef: 'Bruno', Contrib: [] };
  const ou = (op, valeurs) => ({ col: 'Chef', ou: ['Contrib'], op, valeurs });
  ok('« est » : la valeur dans la première colonne suffit', F.ligneRespecte(chef, ou('est', ['Alice'])));
  ok('« est » : la valeur dans l\'autre colonne suffit', F.ligneRespecte(contributeur, ou('est', ['Alice'])));
  ok('« est » : dans aucune colonne', !F.ligneRespecte(autre, ou('est', ['Alice'])));
  ok('« n\'est pas » : présente dans l\'une des colonnes → exclue',
    !F.ligneRespecte(contributeur, ou('nestpas', ['Alice'])) && !F.ligneRespecte(chef, ou('nestpas', ['Alice'])));
  ok('« n\'est pas » : absente partout → gardée', F.ligneRespecte(autre, ou('nestpas', ['Alice'])));
  ok('(vide) : toutes les colonnes vides', F.ligneRespecte(sans, ou('est', [F.VIDE])));
  ok('(vide) : une colonne remplie suffit à ne pas être vide', !F.ligneRespecte(autre, ou('est', [F.VIDE])));
  ok('ancien filtre (sans ou) : inchangé', !F.ligneRespecte(contributeur, { col: 'Chef', op: 'est', valeurs: ['Alice'] }));

  const proposees = F.valeursProposees([chef, contributeur, sans, autre, { Chef: 'Alice', Contrib: ['Alice'] }], ['Chef', 'Contrib']);
  const nb = (v) => proposees.find(p => p.valeur === v)?.nb;
  ok('valeurs proposées : réunies sur les deux colonnes', proposees.map(p => p.valeur || '(vide)').join('|') === '(vide)|Alice|Bruno|Chloé',
    proposees.map(p => p.valeur).join('|'));
  ok('valeurs proposées : une ligne qui porte la valeur deux fois comptée une fois', nb('Alice') === 3 && nb('Bruno') === 3, JSON.stringify(proposees));

  const copie = F.copier([ou('est', ['Alice']), { col: 'P', op: 'est', valeurs: ['a'] }]);
  copie[0].ou.push('X');
  ok('copie : ou recopié et indépendant', copie[0].ou.join() === 'Contrib,X' && ou('est', []).ou.length === 1);
  ok('copie : pas de « ou » ajouté à un filtre sur une colonne', !('ou' in copie[1]));
  const ancien = [{ col: 'P', op: 'est', valeurs: ['b', 'a'] }];
  ok('signature d\'un ancien filtre : inchangée par #281', F.signature(ancien) === JSON.stringify([['P', 'est', ['a', 'b']]]), F.signature(ancien));
  ok('signature : ajouter une colonne « ou » modifie la vue',
    F.signature([{ col: 'Chef', op: 'est', valeurs: ['Alice'] }]) !== F.signature([ou('est', ['Alice'])]));
  ok('signature : ordre des colonnes « ou » ignoré',
    F.signature([{ col: 'A', ou: ['B', 'C'], op: 'est', valeurs: ['x'] }]) === F.signature([{ col: 'A', ou: ['C', 'B'], op: 'est', valeurs: ['x'] }]));

  ok('préremplissage : rien pour un filtre sur plusieurs colonnes', Object.keys(F.valeursAPreremplir([ou('est', ['Alice'])])).length === 0);
  ok('dans la vue : valeur cochée, dans l\'une des colonnes du filtre',
    F.valeurDansLaVue([ou('est', ['Alice'])], 'Contrib', 'Alice') && !F.valeurDansLaVue([ou('est', ['Alice'])], 'Contrib', 'Bruno'));
  ok('non respecté : jugé seulement si la carte donne toutes les colonnes',
    F.filtresNonRespectes({ Chef: 'Bruno' }, [ou('est', ['Alice'])]).length === 0
    && F.filtresNonRespectes({ Chef: 'Bruno', Contrib: '' }, [ou('est', ['Alice'])]).length === 1
    && F.filtresNonRespectes({ Chef: '', Contrib: ['Alice'] }, [ou('est', ['Alice'])]).length === 0);

  // ── B. Dans le Kanban : l'éditeur du filtre ──
  ouvrirFenetreVue('filtres');
  await attendre(200);
  ajouterFiltre();
  const colonne = $('#filtre-colonne');
  const choisirColonne = async (colId) => { colonne.value = colId; colonne.dispatchEvent(new Event('change')); await attendre(100); };
  const plusOu = () => $('#filtre-ajouter-ou');
  const autres = () => $$('#filtre-autres .filtre-ou select');
  const visible = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const noms = () => $$('#filtre-valeurs .filtre-valeur-nom').map(n => n.textContent);
  const cocher = async (texte) => {
    $$('#filtre-valeurs .filtre-valeur').find(v => v.querySelector('.filtre-valeur-nom').textContent === texte).querySelector('input').click();
    await attendre(100);
  };
  const etiquette = () => $('#filtres-actifs .filtre-chip')?.textContent || '';

  await choisirColonne('qui_');
  ok('« ＋ ou » visible dans l\'éditeur', visible(plusOu()));
  ok('qui ? : aucune autre colonne de personnes → « ＋ ou » grisé', plusOu().disabled);

  await choisirColonne('Bloque');
  ok('Bloque : « ＋ ou » proposé (Bloquée par vise aussi les tâches)', !plusOu().disabled);
  plusOu().click();
  await attendre(100);
  const filtre = STATE.filtreEdite;
  ok('« ＋ ou » : Bloquée par ajoutée au filtre', filtre?.col === 'Bloque' && filtre.ou?.join() === 'Bloquee_par', JSON.stringify(filtre));
  ok('« ou [Bloquée par ▾] ✕ » affiché', autres().length === 1 && visible(autres()[0]) && autres()[0].value === 'Bloquee_par'
    && $('#filtre-autres .filtre-ou-mot')?.textContent === 'ou');
  ok('liste « ou » : seulement les colonnes de même nature', [...autres()[0].options].map(o => o.value).join() === 'Bloquee_par',
    [...autres()[0].options].map(o => o.value).join());
  ok('plus aucune colonne à ajouter : « ＋ ou » grisé', plusOu().disabled);
  ok('valeurs des deux colonnes réunies', noms().join('|') === '(vide)|Carte statique|Rédiger le guide|Ranger les fichiers|Sans EPIC', noms().join('|'));
  // #302 : les tâches qu'aucune carte ne cite viennent en fin de liste, grisées, à 0
  const absentes = () => $$('#filtre-valeurs .filtre-valeur.absente .filtre-valeur-nom').map(n => n.textContent);
  ok('#302 : tâches jamais citées grisées en fin de liste', absentes().join('|') === 'Ranger les fichiers|Sans EPIC', absentes().join('|'));

  await cocher('Rédiger le guide');
  ok('« Rédiger le guide » (dans Bloquée par) : carte 2', Banc.cartes().join() === '2', Banc.cartes().join());
  await cocher('Carte statique');
  const triees = () => Banc.cartes().sort((a, b) => a - b).join();
  ok('et « Carte statique » (dans Bloque) : cartes 1 et 2', triees() === '1,2', triees());
  ok('étiquette « Bloque ou Bloquée par est : … »', etiquette().startsWith('Bloque ou Bloquée par est : Rédiger le guide, Carte statique'), etiquette());
  ok('vue enregistrée : colonnes « ou » gardées', F.copier(STATE.filters)[0]?.ou?.join() === 'Bloquee_par');

  $('#filtre-autres .filtre-ou-x').click();
  await attendre(100);
  ok('✕ : colonne retirée, valeurs cochées gardées', !('ou' in STATE.filtreEdite) && STATE.filtreEdite.valeurs.length === 2,
    JSON.stringify(STATE.filtreEdite));
  ok('✕ : seule la carte 1 (Bloque) reste', Banc.cartes().join() === '1', Banc.cartes().join());
  ok('étiquette revenue à une colonne', etiquette().startsWith('Bloque est :'), etiquette());

  plusOu().click();
  await attendre(100);
  await choisirColonne('Priorite');
  ok('changer la première colonne : colonnes « ou » et valeurs retirées',
    !('ou' in STATE.filtreEdite) && STATE.filtreEdite.valeurs.length === 0 && autres().length === 0, JSON.stringify(STATE.filtreEdite));
  ok('Priorite : « ＋ ou » propose statut (choix)', !plusOu().disabled);
  plusOu().click();
  await attendre(100);
  ok('Priorite ou statut', STATE.filtreEdite.ou?.join() === 'statut', JSON.stringify(STATE.filtreEdite));
  ok('valeurs des choix réunies, dans l\'ordre des choix de Grist',
    noms().join('|') === 'Haute|Moyenne|Basse|🖐️ À faire|♻️ En cours|✅ Fait', noms().join('|'));
  ok('choix coloré dans Grist : toujours en pastille', $$('#filtre-valeurs .filtre-valeur-pastille').map(p => p.textContent).join() === 'Haute');
  $('#filtre-supprimer').click();
  await attendre(100);
  fenetreVue.fermer({ forcer: true });

  // ── C. « 👤 Moi » quand le filtre lit « Assigné à » ──
  STATE.moi = 2;
  const avecMoi = valeursProposees([STATE.mapping.assigne, 'Bloque'], []);
  ok('« 👤 Moi » proposé si l\'une des colonnes est « Assigné à »', avecMoi[0]?.valeur === MOI, avecMoi.map(v => v.valeur).join('|'));
  ok('« 👤 Moi » absent sinon', !valeursProposees(['Bloque', 'Bloquee_par'], []).some(v => v.valeur === MOI));
  STATE.moi = null;

  // ── D. « Nouvelle carte » : avis avec les colonnes réunies ──
  // (Priorite et statut : la carte en préparation donne les deux ; Bloque et
  // Bloquée par, elles, ne sont pas jugées : le formulaire ne les donne pas)
  STATE.filters = [{ col: 'Priorite', ou: ['statut'], op: 'est', valeurs: ['Haute'] }];
  await openAddCardModal('🖐️ À faire');
  await attendre(100);
  const alerte = () => $('#modal-avis-vue .avis-vue-alerte')?.textContent || '';
  ok('rien de prérempli : on ne sait pas quelle colonne remplir', $('#modal-priorite').value === '', $('#modal-priorite').value);
  ok('alerte « masquée par la vue (Priorite ou statut) »', /masquée par la vue \(Priorite ou statut\)/.test(alerte()), alerte());
  ok('avis visible', visible($('#modal-avis-vue')));
  $('#modal-priorite').value = 'Haute';
  $('#modal-priorite').dispatchEvent(new Event('change'));
  ok('Priorite = Haute : alerte retirée', alerte() === '', alerte());
  closeAddCardModal();
  STATE.filters = [];
});
