// Moteur commun de la fiche (_commun/moteur-fiche.js), vérifié dans la
// Galerie : écriture en cours, saisie pendant l'envoi, erreurs de Grist,
// image pas encore enregistrée, carte créée jamais renvoyée par Grist.
Banc.lancer(async () => {
  const { ok, $, attendre, attendreQue } = Banc;
  const battement = setInterval(() => {}, 4);   // voir tests/page/README.md
  const titre = () => $('#fiche-corps .fiche-titre');
  const saisie = () => $('#fiche-corps .fiche-md-saisie');
  const bouton = $('#fiche-sauver');
  const ecrire = (zone, texte) => { zone.value = texte; zone.dispatchEvent(new Event('input', { bubbles: true })); };
  const ajouts = (depuis) => Banc.actionsDepuis(depuis).filter(a => a[0] === 'AddRecord' && a[1] === ETAT.table);
  const colTitre = () => ETAT.colonnes.Titre;
  await Banc.demarrer();
  const [a, b] = ETAT.lignes.map(l => l.id);
  const envoyer = grist.docApi.applyUserActions;

  // ── 1. Même carte recliquée : la saisie reste, sans question ──
  ouvrirFiche(a);
  ecrire(titre(), 'Titre en cours');
  ouvrirFiche(a);
  ok('même carte recliquée : saisie gardée, sans question', titre().value === 'Titre en cours' && Banc.confirmations.length === 0);
  Banc.repondre(false);
  ouvrirFiche(b);
  ok('autre carte, « Annuler » : on reste sur la première', ETAT.fiche.id === a && titre().value === 'Titre en cours' && Banc.confirmations.length === 1);
  Banc.repondre(true);

  // ── 2. Modification pendant l'envoi : elle reste à sauvegarder ──
  let liberer;
  grist.docApi.applyUserActions = (x) => { FAUX_GRIST.actions.push(x); return new Promise(r => { liberer = () => r({ retValues: [null] }); }); };
  let avant = FAUX_GRIST.actions.length;
  let envoi = FICHE.sauver();
  ok('envoi : bouton « … » désactivé', bouton.disabled && bouton.textContent === '…');
  await FICHE.sauver();
  ok('double clic : un seul envoi', FAUX_GRIST.actions.length === avant + 1);
  ecrire(titre(), 'Titre retouché');
  liberer();
  await envoi;
  ok('retouche pendant l\'envoi : encore à sauvegarder', FICHE.etat().modifs[colTitre()] === 'Titre retouché' && !bouton.disabled);

  // ── 3. Erreur à la modification : rien de perdu ──
  grist.docApi.applyUserActions = async () => { throw new Error('refus simulé'); };
  await FICHE.sauver();
  ok('erreur : message, saisie gardée, bouton réactivé', $('#toast').textContent.includes('refus simulé') && titre().value === 'Titre retouché' && !bouton.disabled);
  fermerFiche(true);

  // ── 4. Erreur à la création ──
  await ouvrirNouvelleFiche();
  ecrire(titre(), 'Carte refusée');
  await FICHE.sauver();
  ok('création refusée : fiche encore nouvelle et modifiable', ETAT.fiche.nouvelle && titre().value === 'Carte refusée' && !$('#fiche-corps').inert && !bouton.disabled);
  grist.docApi.applyUserActions = envoyer;

  // ── 5. Image pas encore enregistrée ──
  $('#fiche-corps .fiche-md-onglet-saisie').click();
  avant = FAUX_GRIST.actions.length;
  Banc.coller(saisie(), [await Banc.imageInventee()]);
  await FICHE.sauver();
  ok('image en cours d\'enregistrement : création refusée', ajouts(avant).length === 0 && ETAT.fiche.nouvelle);
  await attendreQue(() => !saisie().value.includes('⏳'));

  // ── 6. Création : bloquée pendant l'envoi ; carte que Grist ne renvoie pas ──
  // (le faux Grist renvoie toute carte créée : on simule ici un filtre qui la retient)
  grist.docApi.applyUserActions = async (x) => { FAUX_GRIST.actions.push(x); return { retValues: [9999] }; };
  avant = FAUX_GRIST.actions.length;
  envoi = FICHE.sauver();
  FICHE.sauver();
  await attendre(50);
  ok('création : saisie bloquée, une seule carte', $('#fiche-corps').inert && ajouts(avant).length === 1, ajouts(avant).length);
  ok('création : texte avec le renvoi de l\'image', (ajouts(avant)[0]?.[3]?.[ETAT.colonnes.Description] || '').includes('](image:'));
  await envoi;
  ok('carte jamais renvoyée : fiche fermée, message', !$('#fiche').classList.contains('open') && !$('#fiche-corps').inert
    && $('#toast').textContent.includes('masquée par un filtre de Grist'), $('#toast').textContent);

  // ── 7. Fiche fermée, ou autre carte ouverte, pendant l'envoi d'une création ──
  const retenir = () => { grist.docApi.applyUserActions = (x) => { FAUX_GRIST.actions.push(x); return new Promise(r => { liberer = () => r({ retValues: [a] }); }); }; };
  retenir();
  await ouvrirNouvelleFiche();
  ecrire(titre(), 'Fermée trop tôt');
  envoi = FICHE.sauver();
  fermerFiche(true);
  liberer();
  await envoi;
  ok('fermée pendant l\'envoi : elle reste fermée, message de création', !ETAT.fiche.ouverte && !$('#fiche').classList.contains('open')
    && !$('#fiche-corps').inert && $('#toast').textContent.includes('Carte créée'), $('#toast').textContent);
  await ouvrirNouvelleFiche();
  ecrire(titre(), 'Remplacée');
  envoi = FICHE.sauver();
  ouvrirFiche(b);   // question d'abandon acceptée : la création est déjà partie
  liberer();
  await envoi;
  ok('autre carte ouverte pendant l\'envoi : on y reste, modifiable', ETAT.fiche.id === b && !$('#fiche-corps').inert);
  fermerFiche(true);
  grist.docApi.applyUserActions = envoyer;
  clearInterval(battement);
});
