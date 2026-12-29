// « Qui suis-je ? » (#202) : bouton 👤 et panneau communs avec la Galerie
// (../_commun/moi.js, #371) : invitation à se déclarer, « Vous êtes : … »,
// équipe projet de ⚙, choix retenu par le navigateur, oubli, fermetures.
// Personnes inventées du faux Grist : Alice Durand (1) et Bruno Lefèvre (2).
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $, $$ } = Banc;
  const bouton = () => $('#btn-moi');
  const ouvert = () => !$('#moi-popover').classList.contains('hidden');
  const lignes = () => $$('#moi-liste .filtre-valeur');
  const noms = () => lignes().map(l => l.textContent).join('|');
  const cliquer = async (e) => { e.click(); await attendre(100); };
  const cle = Moi.cle(_docName, tablePersonnes());
  const echap = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

  // ── A. Personne de déclaré ──
  ok('bouton : « 👤 Qui suis-je ? », visible', getComputedStyle(bouton()).display !== 'none'
    && bouton().textContent === '👤 Qui suis-je ?', bouton().textContent);
  STATE.filters = [{ col: STATE.mapping.assigne, op: 'est', valeurs: [MOI] }];
  renderBoard();
  ok('filtre « 👤 Moi » sans nom : bouton en rouge', bouton().classList.contains('a-declarer'));
  await cliquer(bouton());
  ok('panneau ouvert, dans la fenêtre', ouvert() && $('#moi-popover').getBoundingClientRect().right <= window.innerWidth);
  ok('« pas encore indiqué votre nom », rien à oublier', /pas encore indiqué/.test($('#moi-actuel').textContent)
    && getComputedStyle($('#moi-oublier')).display === 'none', $('#moi-actuel').textContent);
  ok('aide : « Assigné à est 👤 Moi »', $('#moi-aide').textContent.includes('« Assigné à est 👤 Moi »'), $('#moi-aide').textContent);
  ok('sans équipe : toute la table, de A à Z', noms() === 'Alice Durand|Bruno Lefèvre', noms());

  // ── B. Se déclarer ──
  await cliquer(lignes()[1].querySelector('input'));
  ok('choix fait : panneau fermé, numéro retenu', !ouvert() && localStorage.getItem(cle) === '2', localStorage.getItem(cle));
  ok('bouton réduit à 👤, nom dans la bulle, plus de rouge', bouton().textContent === '👤'
    && bouton().title.includes('Bruno Lefèvre') && !bouton().classList.contains('a-declarer'), bouton().title);
  await cliquer(bouton());
  ok('« Vous êtes : Bruno Lefèvre »', $('#moi-actuel').textContent === 'Vous êtes : Bruno Lefèvre', $('#moi-actuel').textContent);
  ok('son nom en tête, coché', noms() === 'Bruno Lefèvre|Alice Durand' && lignes()[0].querySelector('input').checked, noms());
  $('#moi-recherche').value = 'ALICE';
  $('#moi-recherche').dispatchEvent(new Event('input'));
  ok('recherche : sans tenir compte des majuscules', noms() === 'Alice Durand', noms());

  // ── C. Fermetures ──
  echap();
  ok('Échap ferme le panneau', !ouvert());
  await cliquer(bouton());
  ok('réouverture : recherche vidée', ouvert() && lignes().length === 2);
  await cliquer(bouton());
  ok('un second clic sur 👤 le referme', !ouvert());
  await cliquer(bouton());
  document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  ok('un clic ailleurs le ferme', !ouvert());

  // ── D. Équipe projet de ⚙ (#148) : elle seule est proposée, plus soi-même ──
  STATE.equipe = { table: tablePersonnes(), ids: [1] };
  await cliquer(bouton());
  ok('hors de l\'équipe : soi-même reste proposé, en tête', noms() === 'Bruno Lefèvre|Alice Durand', noms());

  // ── E. Oublier ──
  await cliquer($('#moi-oublier'));
  ok('nom oublié : clé effacée, bouton d\'origine en rouge', localStorage.getItem(cle) === null
    && bouton().textContent === '👤 Qui suis-je ?' && bouton().classList.contains('a-declarer'));
  await cliquer(bouton());
  ok('équipe projet : elle seule', noms() === 'Alice Durand', noms());
  echap();

  // ── F. Mode d'emploi, « Mes tâches » : le panneau s'ouvre si l'on n'est pas déclaré ──
  STATE.filters = [];
  ouvrirMesTaches();
  await attendre(100);
  ok('« Mes tâches » sans nom : panneau ouvert', ouvert());
  echap();

  // ── G. Navigateur qui refuse la mémoire : l'avertissement reste affiché ──
  const ecrire = Storage.prototype.setItem;
  Storage.prototype.setItem = () => { throw new Error('mémoire refusée'); };
  choisirMoi(1);
  Storage.prototype.setItem = ecrire;
  ok('mémoire refusée : le message prévient', /sera oublié au rechargement/.test($('#toast').textContent), $('#toast').textContent);
});
