// Ouverture et relectures (#369) : jamais de carte d'un autre projet à
// l'écran, même un instant. Les lectures sont ralenties pour observer ce que
// l'utilisateur voit pendant qu'elles durent.
Banc.lancer(async () => {
  const { ok, attendre, attendreQue } = Banc;
  const texte = () => document.getElementById('board').textContent;
  const charge = () => Banc.cartes().length > 0;

  // Cartes #2 et #4 dans un autre projet (inventé)
  FAUX_GRIST.records.forEach(r => { if (r.id % 2 === 0) r.Projet = 'Projet inventé B'; });

  // Note, à chaque changement du tableau, toute carte d'un autre projet
  const intrus = new Set();
  new MutationObserver(() => Banc.cartes().filter(id => id % 2 === 0).forEach(id => intrus.add(id)))
    .observe(document.getElementById('board'), { childList: true, subtree: true });

  // ── Ouverture lente ──
  localStorage.clear();
  FAUX_GRIST.delaiLecture = 200;
  FAUX_GRIST.demarrer();
  await attendre(100);
  ok('ouverture : « Chargement… » pendant la lecture', texte().includes('Chargement…'), texte());
  ok('ouverture : aucune carte pendant la lecture', Banc.cartes().length === 0, Banc.cartes().join());
  await attendreQue(charge);
  ok('ouverture : puis les cartes du projet', Banc.cartes().slice().sort().join() === '1,3', Banc.cartes().join());
  ok('ouverture : aucune carte d\'un autre projet, même un instant', intrus.size === 0, [...intrus].join());
  await attendreQue(() => document.querySelector('dialog[open]'));
  document.querySelectorAll('dialog[open]').forEach(d => d.close());

  // ── Relecture en cours d'usage (ouverture d'une fiche, ⚙…) ──
  const relecture = assurerReferences();
  await attendre(100);
  renderBoard();   // Grist renvoie des cartes pendant la relecture
  ok('relecture : les cartes du projet restent affichées', Banc.cartes().slice().sort().join() === '1,3', Banc.cartes().join());
  await relecture;
  ok('relecture : aucune carte d\'un autre projet', intrus.size === 0, [...intrus].join());
  FAUX_GRIST.delaiLecture = 0;

  // ── Table des projets illisible après coup : l'ancienne liste sert encore ──
  FAUX_GRIST.tablesIllisibles = ['Projets2'];
  await assurerReferences();
  renderBoard();
  ok('projets illisibles après coup : cartes du projet gardées', Banc.cartes().slice().sort().join() === '1,3', Banc.cartes().join());

  // ── Illisible dès l'ouverture : message, et pas les cartes de tous ──
  // (on remet le widget dans son état d'ouverture)
  const oublier = () => {
    DOC = null; REFS.epic = REFS.assigne = REFS.projet = null;
    STATE.pret = false;
  };
  oublier();
  FAUX_GRIST.demarrer();
  await attendre(400);
  ok('projets illisibles à l\'ouverture : message', texte().includes('Projet impossible à lire'), texte());
  ok('projets illisibles à l\'ouverture : aucune carte', Banc.cartes().length === 0, Banc.cartes().join());
  FAUX_GRIST.tablesIllisibles = [];
  document.getElementById('projet-reessayer')?.click();
  await attendre(400);
  ok('« Réessayer » : cartes du projet affichées', Banc.cartes().slice().sort().join() === '1,3', Banc.cartes().join());

  oublier();
  FAUX_GRIST.structureIllisible = true;
  FAUX_GRIST.demarrer();
  await attendre(400);
  ok('structure illisible à l\'ouverture : message', texte().includes('Projet impossible à lire'), texte());

  // ── Sans projet choisi, rien à filtrer : toutes les cartes, comme avant ──
  STATE.projetKanban = null;
  renderBoard();
  ok('sans projet dans ⚙ : toutes les cartes', Banc.cartes().length === 4, Banc.cartes().join());
});
