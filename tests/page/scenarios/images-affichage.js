// Images collées dans le texte (#312), 1/3 : affichage d'un texte qui
// contient des images embarquées (« ![image 1][image-1] » et, en fin de
// texte, « [image-1]: data:image/… »), saisie qui ne montre pas ces
// définitions, nettoyage.
// Les images sont dessinées ici même : aucune image réelle. Banc d'essai
// découpé en trois scénarios : chacun dispose du même budget de temps.
Banc.lancer(async () => {
  const { ok, $ } = Banc;
  // Battement de cœur (voir images-collage.js) : fait avancer l'horloge
  // virtuelle du banc à petits pas pendant le décodage des images.
  const battement = setInterval(() => {}, 4);
  const relancer = async (options) => { ETAT.criteres = null; ETAT.reglagesProposes = true; await Banc.demarrer(options); };
  const passerEnSaisie = () => {
    if (!$('.page .fiche-md').classList.contains('en-saisie')) $('.page .fiche-md-onglet-saisie').click();
  };
  const passerEnApercu = () => $('.page .fiche-md-onglet-apercu').click();
  const saisie = () => $('.page .fiche-md-saisie');
  const remettre = () => { Banc.repondre(true); if (!$('#barre-sauver').hidden) $('#bouton-annuler').click(); };
  /** Dernier texte écrit dans la colonne Presentation par la sauvegarde. */
  const sauver = async () => {
    const avant = FAUX_GRIST.actions.length;
    $('#bouton-sauver').click();
    await Banc.attendre(300);
    return Banc.actionsDepuis(avant)[0]?.[3]?.Presentation;
  };

  // Une petite image inventée (4 × 3 px), sous forme de texte
  const c = document.createElement('canvas');
  c.width = 4; c.height = 3;
  c.getContext('2d').fillRect(0, 0, 4, 3);
  const URL_IMAGE = c.toDataURL('image/png');
  const DEF = `[image-1]: ${URL_IMAGE}`;

  // ── 1. Rendu Markdown ────────────────────────────────────────────
  const zone = document.createElement('div');
  zone.innerHTML = Fiche.markdownVersHtml(`Avant ![image 1][image-1] après\n\n${DEF}`);
  let img = zone.querySelector('img');
  ok('rendu : image embarquée affichée', img?.getAttribute('src') === URL_IMAGE && img.classList.contains('md-image'), zone.innerHTML);
  ok('rendu : légende « image 1 »', img?.getAttribute('alt') === 'image 1');
  ok('rendu : la définition n\'apparaît pas dans le texte', !zone.textContent.includes('data:'), zone.textContent);
  ok('texte brut (aperçu des cartes) : sans base64', Fiche.markdownVersTexte(`Avant ![image 1][image-1] après\n\n${DEF}`) === 'Avant après',
    Fiche.markdownVersTexte(`Avant ![image 1][image-1] après\n\n${DEF}`));

  // ── 2. Nettoyage : l'image embarquée ne fait pas passer de code ──────
  const html = Fiche.markdownVersHtml('![a][p]\n\n[p]: data:image/svg+xml;base64,PHN2Zz4=\n\n'
    + '<img src="data:image/png;base64,AAAA" onerror="window.PIEGE_IMG=1"> <img src="https://ailleurs.example/x.png">');
  ok('nettoyage : aucun attribut onerror', !/onerror/i.test(html), html);
  ok('nettoyage : image externe toujours masquée', html.includes('image externe masquée'), html);
  await Banc.attendre(100);
  ok('nettoyage : rien d\'exécuté', window.PIEGE_IMG === undefined);

  // ── 3. La page : saisie sans les définitions ─────────────────────
  FAUX_GRIST.modifier(2, { Presentation: `Avant ![image 1][image-1] après\n\n${DEF}` });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  ok('aperçu : image affichée', $('.page .fiche-md-rendu img.md-image')?.getAttribute('src') === URL_IMAGE);
  passerEnSaisie();
  ok('saisie : citation visible, base64 caché', saisie().value === 'Avant ![image 1][image-1] après', saisie().value);
  // Une frappe : la définition est recollée en fin de texte
  saisie().value = 'Avant ![image 1][image-1] après, et plus';
  saisie().dispatchEvent(new Event('input'));
  ok('frappe : texte enregistré avec la définition en fin de texte',
    await sauver() === `Avant ![image 1][image-1] après, et plus\n\n${DEF}`);

  // ── 4. Citation effacée : image retirée ; Ctrl + Z la fait revenir ───
  passerEnSaisie();
  saisie().value = 'Avant après';
  saisie().dispatchEvent(new Event('input'));
  ok('citation effacée : l\'image n\'est plus dans le texte', ETAT.texteModifie === 'Avant après', ETAT.texteModifie);
  saisie().value = 'Avant ![image 1][image-1] après';   // ce que ferait Ctrl + Z
  saisie().dispatchEvent(new Event('input'));
  ok('citation remise : l\'image revient', ETAT.texteModifie === `Avant ![image 1][image-1] après\n\n${DEF}`, ETAT.texteModifie);
  remettre();

  // ── 5. Case cochée dans l'aperçu : images gardées, saisie sans base64 ─
  FAUX_GRIST.modifier(2, { Presentation: `- [ ] tâche\n\n![image 1][image-1]\n\n${DEF}` });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  const caseACocher = $('.page .fiche-md-rendu input[type="checkbox"]');
  caseACocher.click();
  await Banc.attendre(50);
  ok('case cochée : image gardée dans le texte', ETAT.texteModifie === `- [x] tâche\n\n![image 1][image-1]\n\n${DEF}`, ETAT.texteModifie);
  passerEnSaisie();
  ok('case cochée : la saisie ne montre toujours pas le base64', saisie().value === '- [x] tâche\n\n![image 1][image-1]', saisie().value);
  remettre();

  // ── 6. Texte sans image : rendu et saisie inchangés ──────────────
  FAUX_GRIST.modifier(2, { Presentation: 'Un texte simple\n\n' });
  await relancer({ criteres: [{ col: 'id', valeur: 2 }] });
  passerEnSaisie();
  ok('sans image : saisie identique au texte (rien de retiré)', saisie().value === 'Un texte simple\n\n', JSON.stringify(saisie().value));
  passerEnApercu();
  clearInterval(battement);
});
