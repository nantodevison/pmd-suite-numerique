// Fiche de consultation d'un objet lié d'une autre table (#240), dessinée
// par ../_commun/consultation.js : clic sur une tâche de l'EPIC, barre
// « ← Retour à « … » · Tâches #n », titre, pastilles (choix coloré, date,
// références par la table visée ou par la colonne cachée de Grist, %),
// paires, texte en Markdown, colonnes vides et pièce jointe omises, pied
// masqué, lecture fraîche ; retour par le bouton ou Échap ; envoi de Grist
// pendant la consultation ; carte modifiée (confirmation) ; élément
// introuvable ; Markdown piégé neutralisé ; fermeture.
//
// Données du faux Grist : carte 1 « Écrire la documentation », tâches
// 1 « Rédiger le guide » (tout rempli) et 2 « Relire le guide » (statut
// seul) ; carte 3, tâche 3 « Copier les pages » (note piégée).
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $, $$ } = Banc;
  const visible = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const tache = (nom) => $$('#fiche-corps .fiche-lie').find(p => p.querySelector('.fiche-lie-nom').textContent === nom);
  const textes = (sel) => $$(sel).map(e => e.textContent).join('|');
  const echap = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  // ── A. Ouvrir une tâche depuis la fiche de l'EPIC ──
  ouvrirFiche(1);
  await attendre(100);
  ok('tâche d\'une autre table : cliquable', tache('Rédiger le guide')?.tagName === 'BUTTON');
  const lectures = FAUX_GRIST.lectures.length;
  tache('Rédiger le guide').click();
  await attendre(200);
  ok('consultation de la tâche n° 1', ETAT.fiche.consultation?.table === 'Taches' && ETAT.fiche.consultation.id === 1
    && ETAT.fiche.id === 1, JSON.stringify(ETAT.fiche.consultation));
  ok('table visée relue au clic (valeurs fraîches)', FAUX_GRIST.lectures.slice(lectures).includes('Taches'),
    FAUX_GRIST.lectures.slice(lectures).join());
  ok('barre : « ← Retour à « Écrire la documentation » »',
    $('#fiche-libelle .fiche-retour')?.textContent === '← Retour à « Écrire la documentation »' && visible($('#fiche-libelle .fiche-retour')),
    $('#fiche-libelle')?.textContent);
  ok('barre : « · Tâches #1 »', $('#fiche-libelle .fiche-numero')?.textContent === '· Tâches #1', $('#fiche-libelle .fiche-numero')?.textContent);
  ok('titre : la colonne qu\'affiche la référence (Nom)', $('#fiche-corps .consultation-titre')?.textContent === 'Rédiger le guide'
    && visible($('#fiche-corps .consultation-titre')));
  ok('pastilles dans l\'ordre de Grist : statut, échéance, responsable, pilote, %',
    textes('#fiche-corps .consultation-pastilles .pastille') === 'Fait|01/01/2026|Personne 02|Personne 03|50 %',
    textes('#fiche-corps .consultation-pastilles .pastille'));
  const fait = $$('#fiche-corps .consultation-pastilles .pastille').find(p => p.textContent === 'Fait');
  ok('« Fait » aux couleurs de Grist', fait?.style.background === 'rgb(198, 246, 213)', fait?.style.background);
  ok('pastille : bulle « libellé : valeur »', fait?.title === 'Statut : Fait', fait?.title);
  ok('paires : « Durée (jours) : 3 » seulement (titre, pièce jointe et colonnes internes omis)',
    textes('#fiche-corps .consultation-paires .fiche-contexte-paire') === 'Durée (jours)3',
    textes('#fiche-corps .consultation-paires .fiche-contexte-paire'));
  ok('texte : libellé « Note » puis Markdown rendu',
    $('#fiche-corps .consultation-texte .fiche-libelle-texte')?.textContent === 'Note'
    && $('#fiche-corps .consultation-texte .fiche-md-rendu strong')?.textContent === 'Plan'
    && !!$('#fiche-corps .consultation-texte .fiche-md-rendu input[type="checkbox"]'));
  ok('prévu pour #300 : chaque valeur porte sa colonne (data-col)',
    $$('#fiche-corps .consultation [data-col]').map(e => e.dataset.col).join() === 'Nom,statut,Echeance,Responsable,Pilote,Avancement,Duree,Note',
    $$('#fiche-corps .consultation [data-col]').map(e => e.dataset.col).join());
  ok('pied « Sauvegarder / Annuler » masqué', !visible(piedFiche()));
  ok('rien d\'écrit dans Grist', FAUX_GRIST.actions.length === 0);

  // Grist renvoie les cartes pendant la consultation : elle reste affichée
  await grist.docApi.applyUserActions([['UpdateRecord', 'EPICs', 2, { Objectif: 'Objectif changé' }]]);
  await attendre(200);
  ok('envoi de Grist : la consultation reste', ETAT.fiche.consultation?.id === 1
    && $('#fiche-corps .consultation-titre')?.textContent === 'Rédiger le guide');

  // ── B. Retour à la carte : Échap, puis le bouton ──
  echap();
  await attendre(100);
  ok('Échap : retour à la carte, fiche ouverte', !ETAT.fiche.consultation && ETAT.fiche.id === 1
    && panneau().classList.contains('open') && $('#fiche-corps .fiche-titre')?.value === 'Écrire la documentation');
  ok('carte : barre « Fiche · #1 », pied visible', $('#fiche-libelle').textContent === 'Fiche· #1' && visible(piedFiche()),
    $('#fiche-libelle').textContent);
  tache('Relire le guide').click();
  await attendre(200);
  ok('tâche n° 2 : titre et statut seuls (colonnes vides omises)',
    $('#fiche-corps .consultation-titre')?.textContent === 'Relire le guide'
    && textes('#fiche-corps .consultation-pastilles .pastille') === 'En cours'
    && !$('#fiche-corps .consultation-paires') && !$('#fiche-corps .consultation-texte'),
    textes('#fiche-corps .consultation-pastilles .pastille'));
  $('#fiche-libelle .fiche-retour').click();
  await attendre(100);
  ok('bouton Retour : la carte revient', !ETAT.fiche.consultation && $('#fiche-corps .fiche-titre')?.value === 'Écrire la documentation');

  // ── C. Carte modifiée : confirmation ──
  const titre = $('#fiche-corps .fiche-titre');
  titre.value = 'Titre changé';
  titre.dispatchEvent(new Event('input'));
  Banc.repondre(false);
  tache('Rédiger le guide').click();
  await attendre(200);
  ok('carte modifiée, abandon refusé : on reste sur la carte, modification gardée',
    !ETAT.fiche.consultation && ficheModifiee() && $('#fiche-corps .fiche-titre')?.value === 'Titre changé');
  Banc.repondre(true);
  tache('Rédiger le guide').click();
  await attendre(200);
  ok('abandon accepté : consultation, plus de modification en attente', ETAT.fiche.consultation?.id === 1 && !ficheModifiee());
  echap();
  await attendre(100);
  ok('retour : titre d\'origine (modification abandonnée)', $('#fiche-corps .fiche-titre')?.value === 'Écrire la documentation');
  ok('toujours rien d\'écrit sur les cartes', !FAUX_GRIST.actions.some(a => a.some(x => x[2] === 1)));

  // ── D. Élément introuvable (supprimé entre-temps) ──
  // (la carte désigne toujours la tâche 2, mais la table Taches relue ne l'a plus)
  const lireTable = grist.docApi.fetchTable;
  grist.docApi.fetchTable = async (t) => {
    const table = await lireTable(t);
    return t === 'Taches' ? { ...table, id: table.id.map(n => (n === 2 ? 999 : n)) } : table;
  };
  tache('Relire le guide').click();
  await attendre(200);
  grist.docApi.fetchTable = lireTable;
  ok('élément introuvable : message, la carte reste', !ETAT.fiche.consultation && $('#toast').textContent.includes('introuvable'),
    $('#toast').textContent);

  // ── E. Markdown piégé : neutralisé par la liste blanche ──
  ouvrirFiche(3);
  await attendre(100);
  tache('Copier les pages').click();
  await attendre(200);
  ok('note piégée : texte affiché, aucun script exécuté', $('#fiche-corps .consultation-texte .fiche-md-rendu')?.textContent.includes('Texte')
    && !window.PIEGE && !$('#fiche-corps .consultation-texte [onerror]'));

  // ── F. Fermer pendant la consultation ──
  $('#fiche-fermer').click();
  await attendre(100);
  ok('✕ : fiche fermée, consultation terminée', !panneau().classList.contains('open') && !ETAT.fiche.consultation);
  ouvrirFiche(1);
  await attendre(100);
  ok('fiche rouverte : carte normale, pied visible', !ETAT.fiche.consultation && visible(piedFiche())
    && !$('#fiche-libelle').classList.contains('en-consultation'));
  fermerFiche(true);
});
