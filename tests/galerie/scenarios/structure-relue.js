// Relecture de la structure du document (#234), règle commune de
// ../_commun/colonnes.js : au plus toutes les 10 s, à chaque envoi de Grist
// et au retour dans la Galerie ; cartes redessinées seulement si elle a changé
// (couleur d'un choix, libellé d'une colonne).
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $$ } = Banc;
  const nb = () => FAUX_GRIST.lectures.filter(t => t === '_grist_Tables_column').length;
  const cols = FAUX_GRIST.meta._grist_Tables_column;
  const iPrio = cols.colId.findIndex((c, i) => c === 'Priorite' && cols.parentId[i] === 1);
  const now = () => $$('.carte[data-id="1"] .pastille').find(p => p.textContent === 'Now');
  const fond = () => now() && getComputedStyle(now()).backgroundColor;
  const vieillir = () => { ETAT.doc.luLe -= Colonnes.AGE_MAX + 1000; };   // comme si 10 s étaient passées
  const revenir = async () => { window.dispatchEvent(new Event('focus')); await attendre(300); };

  ok('départ : « Now » en rouge (couleur de Grist)', fond() === 'rgb(254, 202, 202)', fond());

  // Nouvel envoi de Grist avant 10 s : pas de relecture
  FAUX_GRIST.lectures.length = 0;
  FAUX_GRIST.envoyer();
  await attendre(300);
  ok('envoi avant 10 s : structure non relue', nb() === 0, FAUX_GRIST.lectures.join());

  // Dans Grist : « Now » passe en bleu, et la colonne s'appelle « Importance »
  cols.widgetOptions[iPrio] = JSON.stringify({ choices: ['Now', 'Later'],
    choiceOptions: { Now: { fillColor: '#BFDBFE', textColor: '#1E3A8A' } } });
  cols.label[iPrio] = 'Importance';
  await revenir();
  ok('retour avant 10 s : rien de relu, « Now » encore rouge', nb() === 0 && fond() === 'rgb(254, 202, 202)', fond());

  vieillir();
  await revenir();
  ok('retour après 10 s : structure relue une fois', nb() === 1, FAUX_GRIST.lectures.join());
  ok('« Now » redessiné en bleu', fond() === 'rgb(191, 219, 254)', fond());
  ok('nouveau libellé dans la bulle', now()?.title.startsWith('Importance : Now'), now()?.title);
  ok('nouveau libellé dans les colonnes du tri', ETAT.colonnesTable.some(c => c.colId === 'Priorite' && c.label === 'Importance'));

  // Retour après 10 s, sans changement : relue, cartes non redessinées
  const carteAvant = $$('.carte[data-id="1"]')[0];
  vieillir();
  FAUX_GRIST.lectures.length = 0;
  await revenir();
  ok('sans changement : structure relue', nb() === 1, FAUX_GRIST.lectures.join());
  ok('sans changement : cartes non redessinées', $$('.carte[data-id="1"]')[0] === carteAvant);

  // Envoi de Grist après 10 s : relue à cette occasion
  vieillir();
  FAUX_GRIST.lectures.length = 0;
  FAUX_GRIST.envoyer();
  await attendre(300);
  ok('envoi après 10 s : structure relue', nb() === 1, FAUX_GRIST.lectures.join());
});
