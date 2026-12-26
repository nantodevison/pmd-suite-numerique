// Recherche dans les menus de références (#227) : au-delà de
// Fiche.SEUIL_RECHERCHE valeurs (seuil commun aux widgets), un champ en tête
// du menu de choix filtre les lignes, sans perdre « Afficher ▾ » (#226),
// les séparateurs (#186) ni la valeur actuelle.
Banc.lancer(async () => {
  const { ok, attendre } = Banc;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const boutonTexte = (txt) => $$('button').find(b => b.textContent.trim().startsWith(txt));
  const echap = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  // Lignes visibles d'un menu (libellés), hors liste des attributs
  const visibles = (menu) => [...menu.querySelectorAll(':scope > .fiche-menu-item')]
    .filter(i => !i.hidden).map(i => i.querySelector('.fiche-menu-libelle').textContent);
  const taper = async (saisie, texte) => {
    saisie.value = texte;
    saisie.dispatchEvent(new Event('input'));
    await attendre(20);
  };

  // 12 personnes inventées de plus : 14 en tout, au-dessus du seuil (12).
  // Aucune ne contient « dur », « bruno » ni « terrain ».
  const c = FAUX_GRIST.donnees.Contacts;
  ['Camille Martin', 'Chloé Petit', 'Denis Moreau', 'Élise Roux', 'Fabien Girard', 'Gaëlle Blanc',
    'Hugo Faure', 'Inès Mercier', 'Jules Bonnet', 'Karine Lambert', 'Léo Fontaine', 'Maëlle Chevalier']
    .forEach((nom, i) => { c.id.push(3 + i); c.Nom.push(nom); c.Equipe.push('Études'); });

  await Banc.demarrer();
  // (edition.js, qui le reprend, n'est pas chargé par le Kanban : voir le banc de la Galerie)
  ok('seuil commun exposé par fiche.js (12)', Fiche.SEUIL_RECHERCHE === 12, String(Fiche.SEUIL_RECHERCHE));

  // ── A. Fiche : EPIC (3 valeurs) → pas de champ de recherche ──
  await openEditPanel(4);
  await attendre(300);
  boutonTexte('🏷️ + Choisir un EPIC').click();
  await attendre(100);
  ok('menu EPIC (3 valeurs, sous le seuil) : pas de champ de recherche',
    !!$('.fiche-menu') && !$('.fiche-menu .fiche-menu-saisie'));
  echap();
  await attendre(50);

  // ── B. Fiche : Assigné à (14 personnes, liste de références) ──
  boutonTexte('👤 + Assigner').click();
  await attendre(100);
  let menu = $('.fiche-menu');
  let saisie = menu.querySelector('.fiche-menu-saisie');
  ok('menu Assigné à (14 personnes) : champ de recherche', !!saisie);
  ok('champ placé sous « Afficher ▾ »', saisie && saisie.previousElementSibling?.classList.contains('fiche-menu-entete'));
  ok('champ actif à l\'ouverture', document.activeElement === saisie);
  ok('14 personnes visibles au départ', visibles(menu).length === 14, String(visibles(menu).length));

  await taper(saisie, 'DUR');
  ok('« DUR » : Alice Durand seule (majuscules ignorées)', visibles(menu).join('|') === 'Alice Durand', visibles(menu).join('|'));
  await taper(saisie, 'lefevre');
  ok('« lefevre » : Bruno Lefèvre (accents ignorés)', visibles(menu).join('|') === 'Bruno Lefèvre', visibles(menu).join('|'));
  await taper(saisie, 'zzz');
  ok('« zzz » : aucune ligne, « Aucun résultat » affiché',
    visibles(menu).length === 0 && !menu.querySelector(':scope > .fiche-menu-vide').hidden);

  // Recherche dans les attributs affichés (#226) : Equipe
  await taper(saisie, '');
  menu.querySelector('.fiche-menu-afficher').click();
  menu.querySelector('.fiche-menu-attributs input').click();
  await attendre(50);
  await taper(saisie, 'terrain');
  ok('« terrain » : trouvé dans l\'attribut Equipe affiché', visibles(menu).join('|') === 'Bruno Lefèvre', visibles(menu).join('|'));
  ok('menu toujours ouvert, « Afficher (1) ▾ »', document.body.contains(menu)
    && menu.querySelector('.fiche-menu-afficher').textContent === 'Afficher (1) ▾');

  // Entrée (choix multiple) : coche la première ligne visible, vide le champ
  await taper(saisie, 'hugo');
  saisie.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await attendre(50);
  ok('Entrée : Hugo Faure coché, champ vidé, liste complète revenue',
    saisie.value === '' && visibles(menu).length === 14 && JSON.stringify(STATE.editPanel.fields.assigne) === '[9]',
    JSON.stringify(STATE.editPanel.fields.assigne));
  ok('Entrée : le menu reste ouvert pour enchaîner', document.body.contains(menu));
  echap();
  await attendre(50);
  ok('Échap ferme le menu, pas la fiche', !$('.fiche-menu') && STATE.editPanel.recordId === 4);
  closeEditPanel(true);
  await attendre(100);

  // ── C. Nouvelle carte : même menu, même recherche ──
  await ouvrirNouvelleCarte('🖐️ À faire');
  await attendre(200);
  $$('#edit-panel .fiche-pastille').find(b => b.textContent.startsWith('👤')).click();
  await attendre(100);
  ok('« Nouvelle carte » : champ de recherche dans Assigné à', !!$('.fiche-menu .fiche-menu-saisie'));
  echap();
  await attendre(50);

  // ── D. Module commun : choix simple, « — aucune — », séparateur ──
  const ancre = document.body.appendChild(document.createElement('button'));
  const noms = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel',
    'India', 'Juliett', 'Kilo', 'Lima', 'Mike'];
  let choisi = null;
  const options = [
    ...noms.slice(0, 10).map(n => ({ valeur: n, libelle: n })),
    { separateur: 'Hors de la vue' },
    ...noms.slice(10).map(n => ({ valeur: n, libelle: n })),
  ];
  menu = Fiche.menuChoix(ancre, { options, selection: ['Kilo'], vide: '— aucune —', recherche: true,
    surChoix: (v) => { choisi = v; } });
  saisie = menu.querySelector('.fiche-menu-saisie');
  const separateur = menu.querySelector('.fiche-menu-separateur');
  ok('module : 13 options → champ de recherche', !!saisie);
  await taper(saisie, 'lima');
  ok('« lima » : « — aucune — » reste proposé', visibles(menu).join('|') === '— aucune —|Lima', visibles(menu).join('|'));
  ok('« lima » : séparateur masqué (plus rien au-dessus)', separateur.hidden);
  await taper(saisie, 'a');
  ok('« a » : séparateur gardé (résultats des deux côtés)', !separateur.hidden);
  ok('valeur actuelle toujours mise en évidence', [...menu.querySelectorAll('.fiche-menu-item.choisi')].map(i => i.textContent).join() === 'Kilo');
  await taper(saisie, 'mik');
  saisie.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await attendre(50);
  ok('Entrée (choix simple) : Mike choisi, menu fermé', choisi === 'Mike' && !document.body.contains(menu), String(choisi));

  // Sans « recherche » : rien ne change, même au-delà du seuil
  menu = Fiche.menuChoix(ancre, { options, surChoix: () => {} });
  ok('module : sans l\'option recherche, pas de champ', !menu.querySelector('.fiche-menu-saisie'));
  Fiche.fermerMenu();
});
