// Étape 1 de la Liste (#316) : une ligne par élément, rangées par titre
// (règle commune tri.js), titre, description courte sans Markdown,
// pastilles (couleur de Grist, pastel, liste de références), 🔗 sûr
// seulement, titre piégé, recherche (règle commune recherche.js), clic qui
// place le curseur de Grist, sélection venue de Grist, associations
// manquantes, changement fait dans Grist, visibilité des éléments.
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
  //    seule ligne, texte complet au survol ; rien si vide
  const desc = ligne(1).querySelector('.element-description');
  ok('description : texte sans Markdown', desc?.textContent === 'Version signée par les deux parties', desc?.textContent);
  ok('description : texte complet au survol', desc?.title === 'Version signée par les deux parties');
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

  // 4. Lien : https ou http seulement, nouvel onglet, sans sélectionner la ligne
  const lien = ligne(1).querySelector('a.element-lien');
  ok('lien https : 🔗 nouvel onglet', lien?.getAttribute('href') === 'https://docs.exemple.org/convention'
    && lien.target === '_blank' && lien.rel.includes('noopener') && lien.textContent === '🔗');
  ok('lien : visible', visible(lien));
  ok('lien http : 🔗', ligne(7).querySelector('a.element-lien')?.getAttribute('href') === 'http://exemple.org/annexe');
  ok('adresse sans https:// : pas de 🔗', ligne(2).querySelector('a') === null);
  ok('lien vide : pas de 🔗', ligne(3).querySelector('a') === null);
  ok('lien javascript: : pas de 🔗', ligne(6).querySelector('a') === null && !$('#contenu').innerHTML.includes('javascript:'));
  const avant = FAUX_GRIST.curseur.length;
  lien.addEventListener('click', (e) => e.preventDefault(), { once: true });   // le banc n'ouvre rien
  lien.click();
  await Banc.attendre(50);
  ok('clic sur 🔗 : la ligne n\'est pas sélectionnée', FAUX_GRIST.curseur.length === avant
    && !ligne(1).classList.contains('selectionnee'));
  // Lien et pastilles alignés en colonnes : les 🔗 de deux lignes ont le même bord gauche
  ok('🔗 alignés d\'une ligne à l\'autre', Math.abs(lien.getBoundingClientRect().left
    - ligne(7).querySelector('a.element-lien').getBoundingClientRect().left) < 2);

  // 5. Titre piégé : affiché comme du texte
  ok('titre piégé : texte, pas de HTML', ligne(6).querySelector('.element-titre').textContent.includes('<img')
    && ligne(6).querySelector('img') === null);
  await Banc.attendre(100);
  ok('titre piégé : rien exécuté', window.PIEGE === undefined);

  // 6. Clic sur une ligne : curseur de Grist placé, ligne surlignée ;
  //    Entrée au clavier aussi ; sélection venue de Grist
  ligne(3).click();
  await Banc.attendre(50);
  ok('clic : curseur de Grist sur la ligne', FAUX_GRIST.curseur.at(-1) === 3);
  ok('clic : ligne surlignée, une seule', ligne(3).classList.contains('selectionnee') && $$('.selectionnee').length === 1);
  ligne(4).focus();
  ligne(4).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await Banc.attendre(50);
  ok('Entrée : curseur sur la ligne', FAUX_GRIST.curseur.at(-1) === 4 && ligne(4).classList.contains('selectionnee'));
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
