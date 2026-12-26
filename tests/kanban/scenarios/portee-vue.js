// Changer la nature d'une vue existante (#348) : 🔒 → 👥 et 👥 → 🔒, avec ce
// qui se passe si l'on oublie « Enregistrer » dans Grist. Le faux Grist écrit
// tout de suite les options : « oublier Enregistrer » = rouvrir le Kanban avec
// les options d'avant ; « enregistrer » = le rouvrir avec celles d'après.
Banc.lancer(async () => {
  const { ok, attendre, $, $$ } = Banc;
  const cle = 'kanban.vuesPerso.docTest.Taches.15';
  const memoire = () => JSON.parse(localStorage.getItem(cle) || '[]');
  const copie = (x) => JSON.parse(JSON.stringify(x));
  const document_ = () => copie(FAUX_GRIST.options.vues || []);
  const choisir = (valeur) => $(`input[name="fv-portee-choix"][value="${valeur}"]`).click();
  const choisie = () => $('input[name="fv-portee-choix"]:checked').value;
  const avertissement = () => $('#vue-avertissement').open;
  const modifiee = () => fenetreVue.element.classList.contains('modifiee');
  const trouver = (id) => STATE.vues.filter(v => v.id === id);
  const rouvrir = async (vues) => {
    STATE.optionsChargees = STATE.vuesLues = STATE.pret = false;
    FAUX_GRIST.options.vues = copie(vues);   // ce que contient le document
    FAUX_GRIST.demarrer({ vues: copie(vues) });
    await attendre(400);
    $$('dialog[open]').forEach(d => d.close());
  };
  const autre = { id: 'p7', nom: 'Projet 7', projet: 7, tri: [], colonnes: null, filtres: [] };
  const urgent = { col: 'Priorite', op: 'est', valeurs: ['Haute'] };

  await Banc.demarrer({ vues: [autre] });   // vide la mémoire du navigateur
  localStorage.setItem(cle, JSON.stringify([{ id: 'm1', nom: 'Mienne', tri: [], colonnes: null, filtres: [urgent] }]));
  await rouvrir([autre]);

  // ── 🔒 → 👥 ──
  switchView('m1');
  ouvrirFenetreVue('vue');
  ok('vue 🔒 existante : choix visible, « Pour moi » coché', $('#fv-choix-portee').offsetHeight > 0 && choisie() === 'perso');
  ok('rien de changé : pas « Non enregistré »', !modifiee());
  choisir('partagee');
  ok('👥 coché : « Non enregistré »', modifiee());
  fenetreVue.fermer({ forcer: true });
  ok('Annuler : toujours 🔒, rien d\'écrit', trouver('m1')[0].perso === true && document_().length === 1);
  ouvrirFenetreVue('vue');
  ok('réouverte : « Pour moi » de nouveau coché', choisie() === 'perso');
  choisir('partagee');
  enregistrerFenetreVue();
  await attendre(50);
  ok('🔒 → 👥 : sans avertissement', !avertissement() && !fenetreVue.estOuverte());
  const ecrite = document_().find(v => v.id === 'm1') || {};
  ok('… écrite dans le document, avec son projet, sans « perso »', ecrite.projet === 15 && !('perso' in ecrite), JSON.stringify(ecrite));
  ok('… vue du projet 7 toujours là', document_().some(v => v.id === 'p7'));
  ok('… toujours active, une seule fois', STATE.activeView === 'm1' && trouver('m1').length === 1 && !trouver('m1')[0].perso);
  ok('… message « Enregistrer » de Grist', $('#toast').textContent.includes('Enregistrer'), $('#toast').textContent);
  ok('… copie en réserve dans le navigateur', memoire().map(v => v.id).join() === 'm1');
  const apresPartage = document_();

  // « Enregistrer » oublié : la vue revient en 🔒
  await rouvrir([autre]);
  ok('« Enregistrer » oublié : la vue revient, en 🔒, active', trouver('m1').length === 1 && trouver('m1')[0].perso === true && STATE.activeView === 'm1');
  ok('… avec ses filtres', STATE.filters.length === 1 && Banc.cartes().join() === '1', Banc.cartes().join());

  // « Enregistrer » fait : la partagée seule
  await rouvrir(apresPartage);
  ok('« Enregistrer » fait : une seule vue, 👥', trouver('m1').length === 1 && !trouver('m1')[0].perso);
  VUES.enregistrer({ perso: true });
  ok('… la réserve survit à une écriture des vues perso', memoire().map(v => v.id).join() === 'm1');

  // Supprimer la partagée : sa copie part aussi
  supprimerVue();
  await attendre(50);
  ok('suppression : plus de copie en réserve', memoire().length === 0 && document_().map(v => v.id).join() === 'p7');

  // ── 👥 → 🔒 ──
  const equipe = { id: 'e1', nom: 'Équipe', projet: 15, tri: [], colonnes: null, filtres: [urgent] };
  await rouvrir([autre, equipe]);
  switchView('e1');
  ouvrirFenetreVue('vue');
  ok('vue 👥 : « Pour tous » coché', choisie() === 'partagee');
  $('#fv-nom').value = 'Équipe bis';
  choisir('perso');
  enregistrerFenetreVue();
  ok('👥 → 🔒 : avertissement, rien d\'écrit', avertissement() && document_().find(v => v.id === 'e1').nom === 'Équipe');
  ok('… il dit « définitivement pour tous les autres »', $('#vue-avertissement').textContent.includes('définitivement pour tous les autres'));
  ok('… il tient dans la largeur', $('#vue-avertissement').scrollWidth <= $('#vue-avertissement').clientWidth && $('#vue-avertissement').getBoundingClientRect().right <= innerWidth);
  $('#vue-avert-annuler').click();
  ok('Annuler : retour à « Gérer la vue », réglages intacts', !avertissement() && fenetreVue.estOuverte() && $('#fv-nom').value === 'Équipe bis' && choisie() === 'perso');

  // Copier
  enregistrerFenetreVue();
  $('#vue-avert-copier').click();
  await attendre(50);
  const copiee = VUES.active();
  ok('Copier : nouvelle vue 🔒 active, avec nom et filtres', copiee.perso === true && copiee.id !== 'e1' && copiee.nom === 'Équipe bis' && copiee.filtres.length === 1);
  ok('… la vue partagée ne change pas', JSON.stringify(document_().find(v => v.id === 'e1')) === JSON.stringify(equipe) && trouver('e1')[0].nom === 'Équipe');
  supprimerVue();

  // Transformer
  switchView('e1');
  ouvrirFenetreVue('vue');
  choisir('perso');
  enregistrerFenetreVue();
  $('#vue-avert-transformer').click();
  await attendre(50);
  ok('Transformer : 🔒, retirée du document', trouver('e1')[0].perso === true && document_().map(v => v.id).join() === 'p7');
  ok('… retenue par le navigateur, sans projet, toujours active', memoire()[0]?.id === 'e1' && !('projet' in memoire()[0]) && STATE.activeView === 'e1');
  const apresRetrait = document_();
  await rouvrir([autre, equipe]);
  ok('« Enregistrer » oublié : de nouveau 👥, une seule fois', trouver('e1').length === 1 && !trouver('e1')[0].perso);
  ok('… sans effacer la copie 🔒 d\'une autre page du même projet', memoire().map(v => v.id).join() === 'e1');
  await rouvrir(apresRetrait);
  ok('« Enregistrer » fait : 🔒 au rechargement', trouver('e1').length === 1 && trouver('e1')[0].perso === true);

  // Aller-retour dans la même séance
  VUES.changerPortee(trouver('e1')[0], false);
  VUES.changerPortee(trouver('e1')[0], true);
  await attendre(50);
  ok('aller-retour : une seule copie', memoire().length === 1 && document_().map(v => v.id).join() === 'p7');

  // Navigateur sans mémoire : la vue doit rester partagée, sinon elle serait perdue
  await rouvrir([autre, equipe]);
  switchView('e1');
  const ecrire = Storage.prototype.setItem;
  Storage.prototype.setItem = () => { throw new Error('refus'); };
  ouvrirFenetreVue('vue');
  choisir('perso');
  enregistrerFenetreVue();
  $('#vue-avert-transformer').click();
  await attendre(50);
  Storage.prototype.setItem = ecrire;
  ok('navigateur sans mémoire : la vue reste 👥, on le dit', !trouver('e1')[0].perso && trouver('e1')[0].projet === 15
    && document_().some(v => v.id === 'e1') && $('#toast').textContent.includes('reste partagée'), $('#toast').textContent);

  // ── « Mes tâches » partagée : retrouvée, pas recréée ──
  localStorage.clear();
  await rouvrir([{ id: 'mt', nom: 'Mes tâches', projet: 15, tri: [], colonnes: null, filtres: [{ col: STATE.mapping.assigne, op: 'est', valeurs: [MOI] }] }]);
  ouvrirMesTaches();
  ok('« Mes tâches » partagée : ouverte, pas recréée', STATE.activeView === 'mt' && STATE.vues.length === 1);
});
