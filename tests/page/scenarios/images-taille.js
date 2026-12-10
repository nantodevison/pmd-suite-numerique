// Taille des images collées (#332) : renvoi « image:Table/Colonne/N?l=50 »
// (nettoyage, bornes 10 à 100, rien d'autre ne passe), réécriture du renvoi
// dans le texte (rang, blocs de code, titre, renvois voisins, refus),
// barre des tailles au clic dans l'aperçu (position, taille en cours,
// fermeture), sauvegarde, retour à la taille d'origine, texte et rendu qui
// ne concordent pas, rendu en lecture seule sans barre, aide-mémoire.
// Images dessinées ici même : aucune image réelle.
Banc.lancer(async () => {
  const { ok, $, $$ } = Banc;
  // Battement de cœur (voir images-collage.js) : fait avancer l'horloge
  // virtuelle du banc à petits pas pendant le décodage des images.
  const battement = setInterval(() => {}, 4);
  const relancer = async (options) => { ETAT.criteres = null; ETAT.reglagesProposes = true; await Banc.demarrer(options); };
  const visible = (el) => Boolean(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const attendreQue = async (condition, max = 5000) => {
    for (let t = 0; t < max && !condition(); t += 50) await Banc.attendre(50);
  };
  const saisie = () => $('.page .fiche-md-saisie');
  const alerte = () => $('.page .fiche-md-alerte');
  const barre = () => $('.page .fiche-md-taille');
  const bouton = (libelle) => $$('.page .fiche-md-taille button').find(b => b.textContent === libelle);
  const enfonce = () => $$('.page .fiche-md-taille button').filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent);
  const imageAffichee = () => $('.page .fiche-md-rendu img[data-image-ligne][src]');
  const remettre = () => { Banc.repondre(true); if (!$('#barre-sauver').hidden) $('#bouton-annuler').click(); };

  // Image inventée (40 × 30 px), sous forme de texte
  const c = document.createElement('canvas');
  c.width = 40; c.height = 30;
  c.getContext('2d').fillRect(0, 0, 40, 30);
  FAUX_GRIST.images.push({ Contenu: c.toDataURL('image/png'), Source: 'Projets #2', Remarque: '' });   // ligne 1

  // ── 1. Nettoyage : la taille passe, rien d'autre ─────────────────
  const rendre = (markdown) => {
    const zone = document.createElement('div');
    zone.innerHTML = Fiche.markdownVersHtml(markdown);
    return zone;
  };
  let zone = rendre('![a](image:Images/Contenu/1?l=50)');
  let img = zone.querySelector('img');
  ok('nettoyage : « ?l=50 » → largeur 50 %, notée sur l\'image', img?.dataset.imageLigne === '1' && img.dataset.imageLargeur === '50'
    && img.style.width === '50%', zone.innerHTML);
  zone = rendre('![a](image:Images/Contenu/1?l=5) ![b](image:Images/Contenu/1?l=150) ![c](image:Images/Contenu/1?l=10) ![d](image:Images/Contenu/1?l=100)');
  const largeurs = [...zone.querySelectorAll('img')].map(i => i.style.width || '-');
  ok('nettoyage : hors de 10 à 100, image gardée à sa taille d\'origine', JSON.stringify(largeurs) === '["-","-","10%","100%"]', JSON.stringify(largeurs));
  const html = Fiche.markdownVersHtml('![a](image:Images/Contenu/1?l=abc) ![b](image:Images/Contenu/1?l=50&x=1) ![c](image:Images/Contenu/1?h=50)'
    + ' <img src="image:Images/Contenu/1" style="position:fixed;top:0">');
  ok('nettoyage : formes approchantes masquées', (html.match(/image externe masquée/g) || []).length === 3, html);
  ok('nettoyage : un style écrit dans le texte n\'est jamais gardé', !/position|style=/.test(html), html);
  ok('texte brut des cartes : taille sans texte parasite',
    Fiche.markdownVersTexte('Avant ![x](image:Images/Contenu/1?l=50) après') === 'Avant après');

  // ── 2. Réécriture du renvoi dans le texte ─────────────────────────
  const changer = Fiche.changerTailleImage;
  const R = 'image:Images/Contenu/1';
  ok('texte : taille ajoutée', changer('A ![i](image:Images/Contenu/1) B', R, 0, 1, 50) === 'A ![i](image:Images/Contenu/1?l=50) B');
  ok('texte : taille remplacée', changer('![i](image:Images/Contenu/1?l=50)', R, 0, 1, 75) === '![i](image:Images/Contenu/1?l=75)');
  ok('texte : taille retirée (origine)', changer('![i](image:Images/Contenu/1?l=50)', R, 0, 1, null) === '![i](image:Images/Contenu/1)');
  ok('texte : renvoi cité deux fois, seul le 2e change',
    changer('![a](image:Images/Contenu/1)\n![b](image:Images/Contenu/1)', R, 1, 2, 25) === '![a](image:Images/Contenu/1)\n![b](image:Images/Contenu/1?l=25)');
  ok('texte : renvoi d\'un bloc de code ignoré',
    changer('```\n![x](image:Images/Contenu/1)\n```\n![y](image:Images/Contenu/1)', R, 0, 1, 50)
      === '```\n![x](image:Images/Contenu/1)\n```\n![y](image:Images/Contenu/1?l=50)');
  ok('texte : renvoi avec un titre', changer('![i](image:Images/Contenu/1 "titre")', R, 0, 1, 25) === '![i](image:Images/Contenu/1?l=25 "titre")');
  ok('texte : renvois voisins (…/12, autre table) jamais touchés',
    changer('![a](image:Images/Contenu/12) ![b](image:Autre/Contenu/1) ![c](image:Images/Contenu/1)', R, 0, 1, 50)
      === '![a](image:Images/Contenu/12) ![b](image:Autre/Contenu/1) ![c](image:Images/Contenu/1?l=50)');
  ok('texte : compte qui ne concorde pas → rien de touché (null)', changer('![a](image:Images/Contenu/12)', R, 0, 1, 50) === null
    && changer('![a](image:Images/Contenu/1)', R, 1, 1, 50) === null);

  // ── 3. Barre des tailles dans l'aperçu ────────────────────────────
  FAUX_GRIST.modifier(2, { Presentation: 'Avant\n\n![schéma](image:Images/Contenu/1)\n\nAprès' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  await attendreQue(imageAffichee);
  ok('aperçu : image affichée, barre fermée', Boolean(imageAffichee()) && !visible(barre()));
  ok('aide-mémoire : ligne « Taille d\'une image »', $('.page .fiche-md-memo').textContent.includes('?l=50'));
  imageAffichee().click();
  ok('clic sur l\'image : barre des tailles visible', visible(barre()), barre()?.outerHTML);
  ok('barre : ¼ ½ ¾ Pleine ↺ Origine', $$('.page .fiche-md-taille button').map(b => b.textContent).join(' ') === '¼ ½ ¾ Pleine ↺ Origine');
  const coinImage = imageAffichee().getBoundingClientRect();
  const coinBarre = barre().getBoundingClientRect();
  ok('barre : posée sur le coin haut gauche de l\'image', Math.abs(coinBarre.top - coinImage.top - 6) <= 2
    && Math.abs(coinBarre.left - coinImage.left - 6) <= 2, `${coinBarre.top},${coinBarre.left} / ${coinImage.top},${coinImage.left}`);
  ok('barre : taille d\'origine enfoncée', JSON.stringify(enfonce()) === '["↺ Origine"]', JSON.stringify(enfonce()));
  ok('image choisie : encadrée', imageAffichee().classList.contains('md-image-choisie'));

  bouton('½').click();
  ok('½ : renvoi réécrit dans le texte', saisie().value === 'Avant\n\n![schéma](image:Images/Contenu/1?l=50)\n\nAprès', saisie().value);
  const ratio = imageAffichee().getBoundingClientRect().width / imageAffichee().parentElement.clientWidth;
  ok('½ : image sur la moitié de la largeur du texte', ratio > 0.45 && ratio < 0.55, ratio.toFixed(2));
  ok('½ : barre de sauvegarde visible, ½ enfoncé, barre restée ouverte', !$('#barre-sauver').hidden
    && JSON.stringify(enfonce()) === '["½"]' && visible(barre()));
  // Clic ailleurs : fermée
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  ok('clic ailleurs : barre fermée, image plus encadrée', !visible(barre()) && !imageAffichee().classList.contains('md-image-choisie'));
  // Échap : fermée
  imageAffichee().click();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok('Échap : barre fermée', !visible(barre()));

  // Sauvegarde : le texte garde la taille, l'aperçu redessiné aussi
  let avant = FAUX_GRIST.actions.length;
  $('#bouton-sauver').click();
  await Banc.attendre(200);
  ok('sauvegarde : renvoi avec sa taille', (Banc.actionsDepuis(avant)[0]?.[3]?.Presentation || '').includes('](image:Images/Contenu/1?l=50)'),
    JSON.stringify(Banc.actionsDepuis(avant)));
  await attendreQue(imageAffichee);
  ok('aperçu redessiné : image toujours à 50 %', imageAffichee()?.style.width === '50%');

  // Retour à la taille d'origine
  imageAffichee().click();
  ok('rouverte : ½ enfoncé', JSON.stringify(enfonce()) === '["½"]', JSON.stringify(enfonce()));
  bouton('↺ Origine').click();
  ok('↺ Origine : taille retirée du texte et de l\'image', saisie().value === 'Avant\n\n![schéma](image:Images/Contenu/1)\n\nAprès'
    && !imageAffichee().style.width, saisie().value);
  // Passer en Modifier ferme la barre
  $('.page .fiche-md-onglet-saisie').click();
  ok('onglet Modifier : barre fermée', !visible(barre()));
  remettre();

  // ── 4. Texte et rendu qui ne concordent pas ───────────────────────
  // Un renvoi cité dans du code en ligne n'est pas une image : le texte en
  // compte deux, l'aperçu une seule. On ne touche à rien.
  const texteDouteux = 'Voir `![x](image:Images/Contenu/1)` et ![y](image:Images/Contenu/1)';
  FAUX_GRIST.modifier(2, { Presentation: texteDouteux });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  await attendreQue(imageAffichee);
  imageAffichee().click();
  bouton('¼').click();
  ok('compte qui ne concorde pas : texte inchangé, message, barre fermée', saisie().value === texteDouteux
    && visible(alerte()) && alerte().textContent.includes('introuvable dans le texte') && !visible(barre()), alerte()?.textContent);
  ok('compte qui ne concorde pas : rien à sauvegarder', $('#barre-sauver').hidden);
  remettre();

  // ── 5. Rendu en lecture seule : la taille s'applique, pas de barre ──
  const lecture = document.createElement('div');
  lecture.className = 'fiche-md-rendu';
  lecture.innerHTML = Fiche.markdownVersHtml('![a](image:Images/Contenu/1?l=25)');
  document.body.appendChild(lecture);
  await Images.remplir(lecture);
  lecture.querySelector('img').click();
  ok('lecture seule (consultation, texte calculé) : image à 25 %, aucune barre', lecture.querySelector('img').style.width === '25%'
    && !$$('.fiche-md-taille').some(visible));
  lecture.remove();
  clearInterval(battement);
});
