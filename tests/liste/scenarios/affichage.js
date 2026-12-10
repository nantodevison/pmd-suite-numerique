// Étape 1 de la Liste (#316) : une ligne par élément, rangées par titre
// (règle commune tri.js), titre, description courte sans Markdown,
// pastilles (couleur de Grist, pastel, liste de références), titre piégé,
// recherche (règle commune recherche.js), sélection venue de Grist,
// associations manquantes, changement fait dans Grist, visibilité des
// éléments. Étape 3 (#319) : la ligne est un vrai lien (adresse sûre
// seulement) signalé par « ↗ », sinon elle ouvre la fiche.
Banc.lancer(async () => {
  const { ok, $, $$ } = Banc;
  const ids = () => $$('.element').map(l => Number(l.dataset.id));
  const ligne = (id) => $(`.element[data-id="${id}"]`);
  const visible = (e) => Boolean(e) && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0;
  const chercher = async (texte) => {
    const champ = $('#recherche');
    champ.value = texte;
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    await Banc.attendre(50);
  };

  await Banc.demarrer();

  // 1. Une ligne par élément, rangées par titre (tri commun : accents et
  //    majuscules ignorés, « n° 2 » avant « n° 10 », titre vide à la fin)
  ok('sept lignes', ids().length === 7, ids().length);
  ok('rangées par titre de A à Z', JSON.stringify(ids()) === '[7,4,3,1,6,2,5]', JSON.stringify(ids()));
  ok('barre : « 📋 Liste » et la table en gris', $('#barre-titre').textContent === '📋 Liste · Documents'
    && $('#barre-titre .barre-nom')?.textContent === ' · Documents', $('#barre-titre').textContent);
  ok('compte dans la barre', $('#barre-compte').textContent === '7' && !$('#barre-compte').hidden
    && $('#barre-compte').title === '7 lignes affichées', $('#barre-compte').textContent);
  ok('titre vide : « Sans titre » en italique', ligne(5).querySelector('.element-sans-titre')?.textContent === 'Sans titre');

  // 2. Description courte : texte sans Markdown, sur la ligne du titre, une
  //    seule ligne, texte complet au survol de la ligne ; rien si vide
  const desc = ligne(1).querySelector('.element-description');
  ok('description : texte sans Markdown', desc?.textContent === 'Version signée par les deux parties', desc?.textContent);
  ok('description : texte complet au survol de la ligne',
    ligne(1).querySelector('.element-titre').title.includes('Version signée par les deux parties'));
  ok('description : visible', visible(desc));
  ok('description : une seule ligne', desc && desc.getBoundingClientRect().height < 24);
  ok('description : sur la ligne du titre (sauf widget étroit)', innerWidth <= 520 || (desc && Math.abs(desc.getBoundingClientRect().top
    - ligne(1).querySelector('.element-titre').getBoundingClientRect().top) < 4));
  ok('description vide : rien', ligne(3).querySelector('.element-description') === null);

  // 3. Pastilles : choix multiple (couleur de Grist ou pastel) et liste de références
  const textes = (id) => [...ligne(id).querySelectorAll('.element-pastilles .pastille')].map(p => p.textContent);
  ok('pastilles : une par valeur, dans l\'ordre de l\'association', JSON.stringify(textes(7))
    === JSON.stringify(['Thématique', 'Administratif', 'Atelier vélo']), JSON.stringify(textes(7)));
  ok('pastilles : liste de références, une par élément', JSON.stringify(textes(2))
    === JSON.stringify(['Thématique', 'Atelier vélo', 'Vitrine']), JSON.stringify(textes(2)));
  const temoin = document.createElement('span');
  temoin.style.background = '#FED7AA';
  document.body.appendChild(temoin);
  const administratif = [...ligne(1).querySelectorAll('.pastille')].find(p => p.textContent === 'Administratif');
  ok('pastille : couleur du choix de Grist', administratif
    && getComputedStyle(administratif).backgroundColor === getComputedStyle(temoin).backgroundColor);
  temoin.remove();
  ok('pastilles : visibles', visible(ligne(7).querySelector('.pastille')));
  ok('sans valeur : aucune pastille', ligne(5).querySelector('.pastille') === null);

  // 4. La ligne est un vrai lien : https ou http seulement, nouvel onglet,
  //    « ↗ » visible ; sans adresse sûre, un bouton qui ouvrira la fiche
  const titre = (id) => ligne(id).querySelector('.element-titre');
  const lien = titre(1);
  ok('lien https : la ligne est un lien, nouvel onglet', lien.tagName === 'A' && lien.target === '_blank'
    && lien.getAttribute('href') === 'https://docs.exemple.org/convention' && lien.rel.includes('noopener'));
  ok('lien : « ↗ » visible après le titre', visible(ligne(1).querySelector('.element-fleche')));
  ok('lien : adresse au survol', lien.title.includes('↗ Ouvrir : https://docs.exemple.org/convention'));
  ok('lien http : lien aussi', titre(7).getAttribute('href') === 'http://exemple.org/annexe');
  for (const [id, cas] of [[2, 'adresse sans https://'], [3, 'lien vide'], [6, 'lien javascript:']]) {
    ok(`${cas} : pas de lien, pas de « ↗ »`, titre(id).tagName === 'BUTTON' && ligne(id).querySelector('a') === null
      && ligne(id).querySelector('.element-fleche') === null);
  }
  ok('aucune adresse javascript: dans la page', !$('#contenu').innerHTML.includes('javascript:'));
  // Le titre couvre toute la ligne, sauf ✏️ : on regarde ce qu'il y a SOUS la souris
  const sous = (e, x, y) => document.elementFromPoint(e.left + e.width * x, e.top + e.height * y);
  for (const id of [1, 3]) {
    const cadre = ligne(id).getBoundingClientRect();
    ok(`ligne ${id} : cliquable à gauche, au milieu et sur les pastilles`,
      [0.01, 0.5, 0.8].every(x => sous(cadre, x, 0.5) === titre(id)),
      [0.01, 0.5, 0.8].map(x => sous(cadre, x, 0.5)?.className).join(' | '));
  }
  const crayon = ligne(1).querySelector('.element-details');
  ok('✏️ : visible, et au-dessus du lien', visible(crayon) && sous(crayon.getBoundingClientRect(), 0.5, 0.5) === crayon);
  ok('✏️ : nommé pour les lecteurs d\'écran', crayon.getAttribute('aria-label') === 'Détails et modification : Convention de partenariat');
  ok('✏️ alignés d\'une ligne à l\'autre', Math.abs(crayon.getBoundingClientRect().left
    - ligne(5).querySelector('.element-details').getBoundingClientRect().left) < 2);

  // 5. Titre piégé : affiché comme du texte
  ok('titre piégé : texte, pas de HTML', ligne(6).querySelector('.element-titre').textContent.includes('<img')
    && ligne(6).querySelector('img') === null);
  await Banc.attendre(100);
  ok('titre piégé : rien exécuté', window.PIEGE === undefined);

  // 6. Clic sur un lien : la ligne devient la ligne courante de Grist, sans
  //    ouvrir la fiche ; sélection venue de Grist
  let ouverts = 0;
  document.addEventListener('click', (e) => {   // le banc n'ouvre aucun onglet
    if (e.target.closest('a[target="_blank"]')) { ouverts++; e.preventDefault(); }
  });
  lien.click();
  await Banc.attendre(50);
  ok('clic sur un lien : lien suivi', ouverts === 1);
  ok('clic sur un lien : curseur de Grist sur la ligne', FAUX_GRIST.curseur.at(-1) === 1);
  ok('clic sur un lien : ligne surlignée, une seule', ligne(1).classList.contains('selectionnee') && $$('.selectionnee').length === 1);
  ok('clic sur un lien : la fiche reste fermée', !$('#fiche').classList.contains('open'));
  FAUX_GRIST.selectionner(2);
  await Banc.attendre(50);
  ok('sélection venue de Grist : surlignée', ligne(2).classList.contains('selectionnee') && $$('.selectionnee').length === 1);

  // 7. Recherche (règle commune) : accents ignorés, plusieurs mots, pastilles
  //    et références comprises, #numéro ; compte « n / total »
  await chercher('etude');
  ok('recherche sans accent', JSON.stringify(ids()) === '[2]', JSON.stringify(ids()));
  ok('compte « 1 / 7 »', $('#barre-compte').textContent === '1 / 7' && $('#barre-compte').title === '1 ligne affichée');
  await chercher('compte rendu');
  ok('recherche : tous les mots, ordre du tri gardé', JSON.stringify(ids()) === '[4,3]', JSON.stringify(ids()));
  await chercher('administratif velo');
  ok('recherche dans les pastilles et les références', JSON.stringify(ids()) === '[7,1]', JSON.stringify(ids()));
  await chercher('#6');
  ok('recherche #numéro', JSON.stringify(ids()) === '[6]', JSON.stringify(ids()));
  await chercher('introuvable');
  ok('aucun résultat : message', ($('#contenu .message')?.textContent || '').includes('Aucune ligne ne correspond'));
  await chercher('');
  ok('recherche vidée : tout revient', ids().length === 7 && $('#barre-compte').textContent === '7');

  // 8. Changement fait dans Grist : la liste suit, et se range à nouveau
  FAUX_GRIST.modifier(5, { Titre: 'Budget prévisionnel' });
  await Banc.attendre(200);
  ok('changement dans Grist : titre à jour et rangé', JSON.stringify(ids()) === '[7,5,4,3,1,6,2]', JSON.stringify(ids()));
  FAUX_GRIST.modifier(5, { Titre: '' });
  await Banc.attendre(200);

  // 9. Colonnes facultatives non associées
  await Banc.demarrer({ colonnes: { Lien: null, Description: null, Pastilles: null } });
  ok('sans colonnes facultatives : liste', ids().length === 7 && $('.element .pastille') === null
    && $('.element a') === null && $('.element-description') === null);
  ok('sans colonnes facultatives : titre visible', visible(ligne(1).querySelector('.element-titre')));

  // 10. Titre non associé : message, pas de compte
  await Banc.demarrer({ colonnes: { Titre: null } });
  ok('titre non associé : message', ($('#contenu .message')?.textContent || '').includes('« Titre »'), $('#contenu').textContent);
  ok('titre non associé : compte caché', $('#barre-compte').hidden);

  // 11. Mode d'emploi « ? »
  await Banc.demarrer();
  $('#bouton-aide').click();
  await Banc.attendre(50);
  const aide = $('dialog[open]');
  ok('« ? » : mode d\'emploi ouvert', Boolean(aide) && aide.textContent.includes('Bienvenue dans la liste'));
  ok('« ? » : lien vers le README', aide?.querySelector('a[href$="widgets/liste/README.md"]')?.target === '_blank');
});
