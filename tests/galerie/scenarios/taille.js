// Taille des cartes (#237) : bouton « ▦ Moyenne ▾ », menu des trois tailles,
// compacte (titre seul, cartes plus étroites), grande (début du texte en
// texte simple, Notepad compris, nombre d'objets liés et leurs 3 premiers
// noms puis « + n »), choix retenu par
// le navigateur pour cette Galerie, gardé après un nouveau dessin et dans
// les zones de regroupement, sans toucher aux vues.
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $, $$ } = Banc;
  const carte = (id) => $(`#grille .carte[data-id="${id}"]`);
  const colonnes = () => getComputedStyle($('#grille')).gridTemplateColumns.split(' ').length;
  const choisir = async (libelleDebut) => {
    $('#taille-bouton').click();
    await attendre(50);
    [...document.querySelectorAll('.fiche-menu .fiche-menu-item')].find(i => i.textContent.startsWith(libelleDebut)).click();
    await attendre(50);
  };
  const vuesAvant = localStorage.getItem('galerie.vuesPerso.doc-invente.EPICs');

  // ── Par défaut : moyenne ──
  ok('bouton « ▦ Moyenne ▾ » dans la barre', $('#taille-bouton')?.textContent === '▦ Moyenne ▾', $('#taille-bouton')?.textContent);
  ok('taille moyenne : titre et pastilles, sans résumé', $('#grille').dataset.taille === 'moyenne'
    && carte(1).querySelector('.carte-contexte') && !carte(1).querySelector('.carte-resume'));
  const colonnesMoyenne = colonnes();

  // ── Le menu ──
  $('#taille-bouton').click();
  await attendre(50);
  const items = [...document.querySelectorAll('.fiche-menu .fiche-menu-item')];
  ok('menu : les trois tailles, expliquées', items.map(i => i.textContent).join('|')
    === 'Compacte : le titre seul|Moyenne : titre et pastilles|Grande : avec le début du texte et les objets liés',
    items.map(i => i.textContent).join('|'));
  ok('taille actuelle marquée', items[1].classList.contains('choisi'));
  Fiche.fermerMenu();

  // ── Compacte ──
  await choisir('Compacte');
  ok('compacte : titre seul, sans pastilles', $('#grille').dataset.taille === 'compacte'
    && !carte(1).querySelector('.carte-contexte') && carte(1).querySelector('.carte-titre'));
  ok('compacte : plus de cartes par ligne', colonnes() > colonnesMoyenne, `${colonnes()} / ${colonnesMoyenne}`);
  ok('bouton « ▦ Compacte ▾ »', $('#taille-bouton').textContent === '▦ Compacte ▾');
  ok('choix retenu par le navigateur, sous la clé de cette Galerie',
    localStorage.getItem('galerie.taille.doc-invente.EPICs') === 'compacte');
  carte(1).click();
  await attendre(50);
  ok('compacte : un clic ouvre toujours la fiche', $('#fiche').classList.contains('open'));
  fermerFiche(true);

  // ── Grande ──
  await choisir('Grande');
  ok('grande : pastilles toujours là', carte(1).querySelector('.carte-contexte'));
  const resume1 = carte(1).querySelector('.carte-resume')?.textContent || '';
  ok('grande : début du texte, sans les symboles du Markdown', resume1.includes('Plan') && resume1.includes('Sommaire')
    && !resume1.includes('[ ]') && !resume1.includes('- '), resume1);
  ok('grande : ancien texte Notepad lisible', carte(2).querySelector('.carte-resume')?.textContent === 'Ancien texte souligné',
    carte(2).querySelector('.carte-resume')?.textContent);
  ok('grande : pas de résumé sans texte', !carte(4).querySelector('.carte-resume'));
  ok('grande : nombre d\'objets liés (« Tâches 2 »)', carte(1).querySelector('.carte-lies-compte')?.textContent === 'Tâches 2',
    carte(1).querySelector('.carte-lies-compte')?.textContent);
  ok('grande : rien pour une liste vide', !carte(2).querySelector('.carte-lies'));
  // Noms des objets liés sur la carte : les 3 premiers, puis « + n »
  const nomsLies = (id) => [...carte(id).querySelectorAll('.carte-lie')].map(p => p.textContent).join(',');
  ok('grande : noms des objets liés, dans l\'ordre de la fiche', nomsLies(1) === 'Rédiger le guide,Relire le guide', nomsLies(1));
  ok('grande : pas de « + n » jusqu\'à 3 objets', !carte(1).querySelector('.carte-lies-plus'));
  ok('grande : bulle avec le nom et ses attributs', carte(1).querySelector('.carte-lie').title === 'Rédiger le guide\nStatut : Fait',
    carte(1).querySelector('.carte-lie').title);
  ok('grande : nom affiché comme du texte, pas cliquable', carte(1).querySelector('.carte-lie').tagName === 'SPAN'
    && !carte(1).querySelector('.carte-lie').children.length);
  carte(1).querySelector('.carte-lie').click();
  await attendre(50);
  ok('grande : clic sur un nom = fiche de la carte', $('#fiche').classList.contains('open') && ETAT.fiche.id === 1);
  fermerFiche(true);
  // Longue liste : 5 tâches inventées de plus, dont une au nom très long
  const t = FAUX_GRIST.donnees.Taches;
  const avant = { id: [...t.id], Nom: [...t.Nom], statut: [...t.statut] };
  for (let i = 10; i < 15; i++) { t.id.push(i); t.Nom.push(`Tâche inventée ${i}`); t.statut.push('À faire'); }
  t.Nom[0] = 'Rédiger un guide au nom inventé beaucoup trop long pour tenir dans une pastille';
  await grist.docApi.applyUserActions([['UpdateRecord', 'EPICs', 1, {
    Taches: ['L', 1, 2, 10, 11, 12, 13, 14],
    Taches_statut: ['L', 'Fait', 'En cours', 'À faire', 'À faire', 'À faire', 'À faire', 'À faire'],
  }]]);
  await attendre(300);
  ok('grande, 7 objets : nombre total', carte(1).querySelector('.carte-lies-compte')?.textContent === 'Tâches 7',
    carte(1).querySelector('.carte-lies-compte')?.textContent);
  ok('grande, 7 objets : 3 noms seulement', carte(1).querySelectorAll('.carte-lie').length === 3, nomsLies(1));
  ok('grande, 7 objets : « + 4 »', carte(1).querySelector('.carte-lies-plus')?.textContent === '+ 4',
    carte(1).querySelector('.carte-lies-plus')?.textContent);
  const longue = carte(1).querySelector('.carte-lie');
  ok('grande : nom trop long coupé, entier dans la bulle', longue.scrollWidth > longue.clientWidth
    && longue.title.startsWith(t.Nom[0]), `${longue.scrollWidth} / ${longue.clientWidth}`);
  ok('grande : la rangée ne déborde pas de la carte',
    carte(1).querySelector('.carte-lies').getBoundingClientRect().right <= carte(1).getBoundingClientRect().right);
  ok('grande : numéro dans la rangée des objets liés, en dernier',
    carte(1).querySelector('.carte-lies').lastElementChild.classList.contains('carte-id'));
  // Deux colonnes d'objets liés : une rangée chacune, numéro dans la dernière
  await grist.docApi.applyUserActions([['UpdateRecord', 'EPICs', 1, { Voir_aussi: ['L', 2, 3] }]]);
  FAUX_GRIST.associer({ ObjetsLies: ['Taches', 'Voir_aussi'] });
  await attendre(300);
  const rangees = [...carte(1).querySelectorAll('.carte-lies')];
  ok('grande, 2 colonnes : une rangée par colonne', rangees.length === 2
    && rangees[1].querySelector('.carte-lies-compte')?.textContent === 'Voir aussi 2',
    rangees.map(r => r.querySelector('.carte-lies-compte')?.textContent).join('|'));
  ok('grande, 2 colonnes : un seul numéro, dans la dernière rangée', carte(1).querySelectorAll('.carte-id').length === 1
    && rangees[1]?.querySelector('.carte-id'));
  ok('grande, 2 colonnes : rangées l\'une sous l\'autre, sans vide entre elles',
    rangees[1].getBoundingClientRect().top - rangees[0].getBoundingClientRect().bottom < 16,
    String(rangees[1].getBoundingClientRect().top - rangees[0].getBoundingClientRect().bottom));
  // Retour aux données de départ
  Object.assign(t, avant);
  await grist.docApi.applyUserActions([['UpdateRecord', 'EPICs', 1, {
    Taches: ['L', 1, 2], Taches_statut: ['L', 'Fait', 'En cours'], Voir_aussi: null,
  }]]);
  FAUX_GRIST.associer({});
  await attendre(300);
  // Hauteur réellement affichée (le résumé ne doit pas être écrasé par la carte)
  await grist.docApi.applyUserActions([['UpdateRecord', 'EPICs', 3, {
    Description: Array(12).fill('Une phrase inventée assez longue pour remplir plusieurs lignes de la carte.').join(' '),
  }]]);
  await attendre(200);
  // Comme dans une vraie Galerie de 20 cartes : la grille déborde et défile.
  // (Une grille qui manque de place réduit ses rangées à leur hauteur minimale.)
  const grille = $('#grille');
  grille.style.flex = 'none';
  grille.style.height = '200px';
  await attendre(50);
  const resume3 = carte(3).querySelector('.carte-resume');
  const ligneHaut = parseFloat(getComputedStyle(resume3).lineHeight);
  ok('grande : long texte affiché sur 4 lignes, pas écrasé', Math.round(resume3.offsetHeight / ligneHaut) === 4,
    `${resume3.offsetHeight} px pour des lignes de ${ligneHaut} px`);
  ok('grande : la carte s\'agrandit (plus haute qu\'une carte moyenne)', carte(3).offsetHeight > 150, `${carte(3).offsetHeight} px`);
  grille.style.flex = '';
  grille.style.height = '';
  ok('grande : cartes plus larges', colonnes() < colonnesMoyenne || colonnesMoyenne === 1, `${colonnes()} / ${colonnesMoyenne}`);

  // ── Gardée : nouveau dessin, données de Grist, zones de regroupement ──
  // Comme au rechargement du widget : ni état, ni choix de la séance
  ETAT.taille = null;
  _tailleSeance = null;
  afficherGrille();
  ok('nouveau dessin : relue dans la mémoire du navigateur', $('#grille').dataset.taille === 'grande');
  FAUX_GRIST.associer({});
  await attendre(100);
  ok('données renvoyées par Grist : toujours grande', carte(1)?.querySelector('.carte-resume'));
  ETAT.groupe = 'Projet';
  afficherGrille();
  ok('regroupement : grandes cartes dans les zones', $('#grille .groupe .carte .carte-resume') !== null);
  ETAT.groupe = null;
  afficherGrille();
  ok('vues inchangées (préférence personnelle, hors des vues)',
    localStorage.getItem('galerie.vuesPerso.doc-invente.EPICs') === vuesAvant && !FAUX_GRIST.options.vues);

  // Retour à la taille par défaut
  await choisir('Moyenne');
  ok('retour à moyenne', $('#grille').dataset.taille === 'moyenne' && !carte(1).querySelector('.carte-resume'));
});
