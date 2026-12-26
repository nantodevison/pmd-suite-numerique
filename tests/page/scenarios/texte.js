// Modification du texte : saisie, barre de sauvegarde, envoi de Grist qui
// n'efface pas la saisie, sauvegarde (UpdateRecord), Annuler, Ctrl + S,
// case cochée dans l'aperçu, changement de ligne avec un texte non sauvegardé.
Banc.lancer(async () => {
  const { ok, $ } = Banc;
  // Le widget ne lit ses options qu'une fois (comme dans Grist) : on les oublie
  // avant chaque nouveau départ, sans rouvrir la fenêtre ⚙ d'office.
  const relancer = async (options) => { ETAT.criteres = null; ETAT.reglagesProposes = true; await Banc.demarrer(options); };
  const barreVisible = () => !$('#barre-sauver').hidden;
  /** Passe en saisie et remplace le texte. */
  const saisir = (texte) => {
    const zone = $('.page .fiche-md-saisie');
    if (!$('.page .fiche-md').classList.contains('en-saisie')) $('.page .fiche-md-onglet-saisie').click();
    zone.value = texte;
    zone.dispatchEvent(new Event('input'));
  };

  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  ok('texte vide : invitation', ($('.page .fiche-md-rendu')?.textContent || '').includes('Aucune description'));
  saisir('Nouveau **texte**');
  ok('saisie : barre de sauvegarde visible', barreVisible());

  // Un envoi de Grist pendant la saisie ne l'efface pas
  FAUX_GRIST.renvoyer();
  await Banc.attendre(100);
  ok('envoi de Grist pendant la saisie : texte gardé', $('.page .fiche-md-saisie')?.value === 'Nouveau **texte**');

  // Sauvegarde
  let avant = FAUX_GRIST.actions.length;
  $('#bouton-sauver').click();
  await Banc.attendre(200);
  ok('sauvegarde : UpdateRecord de la seule colonne du texte', JSON.stringify(Banc.actionsDepuis(avant)) === JSON.stringify(
    [['UpdateRecord', 'Projets', 2, { Presentation: 'Nouveau **texte**' }]]), JSON.stringify(Banc.actionsDepuis(avant)));
  ok('sauvegarde : barre cachée', !barreVisible());
  ok('sauvegarde : aperçu mis à jour', $('.page .fiche-md-rendu strong')?.textContent === 'texte');
  ok('sauvegarde : message', $('#toast').textContent.includes('sauvegardé'), $('#toast').textContent);

  // Annuler : confirmation ; « non » garde la saisie, « oui » revient au texte de Grist
  saisir('Brouillon à jeter');
  Banc.repondre(false);
  $('#bouton-annuler').click();
  ok('Annuler, puis « non » : saisie gardée', barreVisible() && $('.page .fiche-md-saisie')?.value === 'Brouillon à jeter');
  Banc.repondre(true);
  $('#bouton-annuler').click();
  ok('Annuler, puis « oui » : texte de Grist', !barreVisible() && $('.page .fiche-md-rendu strong')?.textContent === 'texte');

  // Ctrl + S
  saisir('Texte par raccourci');
  avant = FAUX_GRIST.actions.length;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
  await Banc.attendre(200);
  ok('Ctrl + S : sauvegardé', JSON.stringify(Banc.actionsDepuis(avant)[0]?.[3]) === '{"Presentation":"Texte par raccourci"}',
    JSON.stringify(Banc.actionsDepuis(avant)));
  avant = FAUX_GRIST.actions.length;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
  await Banc.attendre(100);
  ok('Ctrl + S sans modification : rien d\'écrit', FAUX_GRIST.actions.length === avant);

  // Onglets « Aperçu | Modifier | ⓘ Markdown » (#278). La Page fait plus de
  // 700 px à 1200 px de large : l'aide-mémoire est alors en colonne à droite
  // de la saisie, et l'onglet « ⓘ Markdown » disparaît. À 480 px, c'est un
  // onglet. On vérifie ce qui est VISIBLE, pas seulement présent.
  const visible = (el) => Boolean(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const large = $('.page .fiche-md').offsetWidth >= 700;
  const memo = $('.page .fiche-md-memo');
  const ongletMemo = $('.page .fiche-md-onglet-memo');
  saisir('Essai');
  ok('onglets : « Modifier » actif en saisie', $('.page .fiche-md-onglet-saisie').classList.contains('actif'));
  ok('aide-mémoire : syntaxe en texte brut', memo.querySelector('pre')?.textContent === '# Titre 1\n## Titre 2\n### Titre 3');
  ok('aide-mémoire : liste numérotée, barré, code, tableau…', ['1. premier', '~~barré~~', '`code`', '| A | B |', '---']
    .every(t => memo.textContent.includes(t)));
  if (large) {
    ok('large : aide-mémoire visible à droite de la saisie', visible(memo)
      && memo.getBoundingClientRect().left >= $('.page .fiche-md-saisie').getBoundingClientRect().right);
    ok('large : onglet « ⓘ Markdown » masqué', !visible(ongletMemo));
    // En saisie, la page prend toute la largeur : aide-mémoire tout à droite,
    // la saisie occupe le reste (pas de colonne bornée à 1100 px).
    const champ = $('.page .fiche-md').getBoundingClientRect();
    const page = $('.page');
    const marges = parseFloat(getComputedStyle(page).paddingLeft) + parseFloat(getComputedStyle(page).paddingRight);
    ok('large : en saisie, le champ occupe toute la largeur du widget',
      Math.abs(champ.width - (document.documentElement.clientWidth - marges)) <= 2,
      `${champ.width} px pour ${document.documentElement.clientWidth} px`);
    ok('large : aide-mémoire collé au bord droit du champ',
      Math.abs(memo.getBoundingClientRect().right - champ.right) <= 2);
  } else {
    ok('étroit : aide-mémoire caché en saisie', !visible(memo));
    ok('étroit : onglet « ⓘ Markdown » visible', visible(ongletMemo));
    ongletMemo.click();
    ok('étroit : onglet « ⓘ Markdown » → aide-mémoire seul', visible(memo)
      && !visible($('.page .fiche-md-saisie')) && !visible($('.page .fiche-md-corps > .fiche-md-rendu')));
    $('.page .fiche-md-onglet-saisie').click();
  }
  // Hauteur de la zone : au moins 60 % du widget, puis elle grandit avec le texte
  const zone = $('.page .fiche-md-saisie');
  ok('saisie : au moins 60 % de la hauteur', zone.offsetHeight >= innerHeight * 0.6 - 1, `${zone.offsetHeight} px pour ${innerHeight} px`);
  saisir(Array.from({ length: 80 }, (_, i) => 'ligne ' + (i + 1)).join('\n'));
  ok('saisie : grandit avec le texte, sans ascenseur', zone.scrollHeight <= zone.clientHeight + 1 && zone.offsetHeight > innerHeight * 0.6,
    `${zone.scrollHeight} / ${zone.clientHeight}`);
  // Hiérarchie des titres dans l'aperçu : h1 > h2 > h3 > texte
  saisir('# Un\n\n## Deux\n\n### Trois\n\ntexte');
  $('.page .fiche-md-onglet-apercu').click();
  ok('aperçu : texte visible, saisie et aide-mémoire cachés', visible($('.page .fiche-md-corps > .fiche-md-rendu'))
    && !visible(zone) && !visible(memo));
  const taille = (sel) => parseFloat(getComputedStyle($('.page .fiche-md-rendu ' + sel)).fontSize);
  ok('titres : tailles nettement décroissantes', taille('h1') - taille('h2') >= 3 && taille('h2') - taille('h3') >= 3 && taille('h3') - taille('p') >= 2,
    ['h1', 'h2', 'h3', 'p'].map(taille).join(' > '));
  ok('aperçu : colonne de lecture étroite revenue', $('.page').offsetWidth <= 860, $('.page').offsetWidth);
  // Toute la syntaxe de l'aide-mémoire est rendue. Une liste blanche
  // incomplète (fiche.js) avait retiré les balises des listes, citations,
  // liens et blocs de code : leurs textes se collaient en un paragraphe.
  saisir('1. premier\n2. deuxième\n\n- une puce\n- une autre\n\n> citation\n\n'
    + '[lien](https://exemple.org)\n\n```\nbloc de code\n```');
  $('.page .fiche-md-onglet-apercu').click();
  const rendu = $('.page .fiche-md-corps > .fiche-md-rendu');
  const items = (sel) => [...rendu.querySelectorAll(sel)].map(e => e.textContent).join('|');
  ok('aperçu : liste numérotée', items('ol > li') === 'premier|deuxième', rendu.innerHTML);
  ok('aperçu : liste à puces', items('ul > li') === 'une puce|une autre', rendu.innerHTML);
  ok('aperçu : citation', items('blockquote').trim() === 'citation', rendu.innerHTML);
  ok('aperçu : lien', rendu.querySelector('a')?.getAttribute('href') === 'https://exemple.org', rendu.innerHTML);
  ok('aperçu : bloc de code', items('pre > code').trim() === 'bloc de code', rendu.innerHTML);
  ok('citation simple : pas d\'encadré', !rendu.querySelector('.md-encadre'), rendu.innerHTML);

  // Encadrés en couleur (#368) : citation commençant par un émoji connu.
  // « ⚠ » est essayé avec et sans son caractère invisible de variante (FE0F).
  // Une ligne vide suffit à séparer deux encadrés qui se suivent.
  saisir('> 💡 **info**\n> suite\n\n> ⚠\uFE0F attention\n\n> ⚠ sans variante\n\n'
    + '> ✅ succès\n\n> ⛔ interdit\n\n> citation avec 💡 au milieu\n\n💡 hors citation');
  $('.page .fiche-md-onglet-apercu').click();
  const encadres = [...rendu.querySelectorAll('blockquote')];
  ok('encadrés : une couleur par émoji, citation ordinaire intacte',
    encadres.map(e => e.className.replace('md-encadre md-encadre-', '')).join('|') === 'info|attention|attention|succes|interdit|',
    rendu.innerHTML);
  const fonds = encadres.map(e => getComputedStyle(e).backgroundColor);
  ok('encadrés : quatre fonds différents, aucun pour la citation', new Set([fonds[0], fonds[1], fonds[3], fonds[4], fonds[5]]).size === 5
    && fonds[5] === 'rgba(0, 0, 0, 0)', fonds.join(' | '));
  ok('encadrés : Markdown gardé à l\'intérieur', encadres[0].querySelector('strong')?.textContent === 'info');
  ok('encadrés : dans l\'aide-mémoire', memo.textContent.includes('> 💡'));
  // Le texte ne peut toujours pas choisir une classe ou un style lui-même
  const force = Fiche.markdownVersHtml('<blockquote class="md-encadre fenetre" style="position:fixed">x</blockquote>'
    + '<blockquote class="fenetre" onclick="alert(1)">⛔ y</blockquote>');
  ok('encadrés : classe, style et onclick du texte retirés', !/fenetre|style|onclick/.test(force)
    && (force.match(/class=/g) || []).length === 1, force);

  // Sections repliables : titre commençant par « > » (ou « ▸ »)
  const textePlie = 'avant\n\n## > Archives\n\n- [ ] case pliée\n\n### > Détail\n\nfond\n\n### Ouvert\n\nsuite\n\n'
    + '## Usages\n\ntexte visible\n\n## ▸ **Autre**\n\nfin\n\n# Grand titre\n\n> ## > cité';
  saisir(textePlie);
  $('.page .fiche-md-onglet-apercu').click();
  const replis = () => [...rendu.querySelectorAll('details')];
  ok('replis : trois sections, marque retirée du titre',
    replis().map(d => d.querySelector('summary').textContent).join('|') === 'Archives|Détail|Autre', rendu.innerHTML);
  ok('replis : fermés au départ', replis().every(d => !d.open));
  ok('replis : la section s\'arrête au titre de même niveau ou supérieur',
    [...rendu.children].map(e => e.nodeName).join('|') === 'P|DETAILS|H2|P|DETAILS|H1|BLOCKQUOTE', rendu.innerHTML);
  ok('replis : sous-section rangée dans sa section', replis()[0].contains(replis()[1])
    && replis()[1].textContent.includes('fond') && !replis()[1].textContent.includes('suite'));
  replis()[0].querySelector('summary').click();
  await Banc.attendre(50);
  ok('replis : un clic ouvre la section', replis()[0].open && visible(replis()[0].querySelector('input')));
  replis()[0].querySelector('summary').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  ok('replis : double-clic sur le titre, pas de saisie', !visible(zone));
  replis()[0].querySelector('input').click();
  ok('replis : case cochée à l\'intérieur, bonne ligne', zone.value === textePlie.replace('[ ]', '[x]'), zone.value);
  $('.page .fiche-md-onglet-saisie').click();
  $('.page .fiche-md-onglet-apercu').click();
  ok('replis : section ouverte gardée quand le texte est redessiné', replis()[0].open && !replis()[1].open && !replis()[2].open);
  ok('replis : dans l\'aide-mémoire', memo.textContent.includes('## > Titre'));
  const tape = Fiche.markdownVersHtml('<details open data-repli="x" class="fenetre"><summary onclick="alert(1)">s</summary>x</details>\n\n'
    + '## > <img src=x onerror=alert(1)>piège');
  ok('replis : <details> tapé dans le texte retiré, titre nettoyé', (tape.match(/<details/g) || []).length === 1
    && !/onclick|onerror|fenetre| open/.test(tape), tape);
  ok('replis : aperçu en texte brut', Fiche.markdownVersTexte('## > Titre\n\ntexte').replace(/\s+/g, '') === 'Titretexte');
  Banc.repondre(true);
  $('#bouton-annuler').click();

  // Case cochée dans l'aperçu, puis sauvegardée
  await relancer({ criteres: [{ col: 'id', valeur: 1 }] });
  const premiere = $('.page .fiche-md-rendu input[type="checkbox"]');
  premiere.click();
  ok('case cochée : barre visible', barreVisible());
  avant = FAUX_GRIST.actions.length;
  $('#bouton-sauver').click();
  await Banc.attendre(200);
  ok('case cochée : « [x] » écrit', (Banc.actionsDepuis(avant)[0]?.[3]?.Presentation || '').includes('- [x] Cartographier'),
    JSON.stringify(Banc.actionsDepuis(avant)));

  // Changer de ligne (⚙) avec un texte non sauvegardé : confirmation
  saisir('Texte pas encore sauvegardé');
  $('#bouton-reglages').click();
  const valeur = $('#criteres .critere select:nth-of-type(2)');
  const o = [...valeur.options].find(x => x.textContent === '#2 — Vitrine');
  valeur.value = o.value;
  valeur.dispatchEvent(new Event('change', { bubbles: true }));
  const appliquer = [...document.querySelectorAll('.fenetre-pied button')].find(b => b.textContent.includes('Appliquer'));
  const nb = Banc.confirmations.length;
  Banc.repondre(false);
  appliquer.click();
  await Banc.attendre(50);
  ok('changer de ligne, « non » : confirmation, fenêtre ouverte', Banc.confirmations.length === nb + 1 && $('dialog.fenetre').open);
  // Question commune (../_commun/messages.js, #249)
  ok('question : « Le texte modifié n\'est pas sauvegardé. L\'abandonner ? »',
    Banc.confirmations.at(-1) === 'Le texte modifié n\'est pas sauvegardé. L\'abandonner ?', Banc.confirmations.at(-1));
  Banc.repondre(true);
  appliquer.click();
  await Banc.attendre(100);
  ok('changer de ligne, « oui » : page de la ligne 2', $('.page')?.dataset.id === '2' && !barreVisible());
  ok('changer de ligne : texte abandonné non écrit', !FAUX_GRIST.actions.flat().some(a => a[3]?.Presentation === 'Texte pas encore sauvegardé'));
});
