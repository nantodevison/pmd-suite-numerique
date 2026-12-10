// Toutes les valeurs possibles dans un filtre (#302), par le module commun
// avec le Kanban (../_commun/filtres.js) : un projet qui n'a encore aucune
// carte est proposé, grisé, à 0, en fin de liste, pour préparer une vue
// « Projet est … » avant sa première carte. Le projet est ajouté dans
// Grist après l'ouverture du widget : la Galerie relit la table visée.
Banc.lancer(async () => {
  await Banc.demarrer();
  const { ok, attendre, $, $$ } = Banc;
  const cartes = () => Banc.cartes().sort((a, b) => a - b).join();
  const lignes = () => $$('#filtre-valeurs .filtre-valeur');
  const nom = (v) => v.querySelector('.filtre-valeur-nom').textContent;
  const ligne = (texte) => lignes().find(v => nom(v) === texte);

  // Nouveau projet, sans carte, créé dans Grist pendant que la Galerie est ouverte
  const projets = FAUX_GRIST.donnees.Projets;
  projets.id.push(3); projets.Nom.push('Chantier'); projets.Etat.push('Ouvert');

  $('#filtres-bouton').click();
  $('#filtre-ajouter').click();
  await attendre(50);
  const colonne = $('#filtre-colonne');
  colonne.value = 'Projet';
  colonne.dispatchEvent(new Event('change'));
  await attendre(100);   // la table des projets est relue (promesse)

  // NB : la carte 4 a une référence en erreur, dont les morceaux (« E »…)
  // sont aussi proposés (défaut antérieur, hors #302) : on ne regarde que les projets.
  const vrais = ['Atelier', 'Vitrine', 'Chantier'];
  const projetsProposes = () => lignes().map(nom).filter(n => vrais.includes(n)).join('|');
  ok('projets : ceux des cartes, puis « Chantier »', projetsProposes() === 'Atelier|Vitrine|Chantier', projetsProposes());
  ok('« Chantier » en dernier', nom(lignes().at(-1)) === 'Chantier', nom(lignes().at(-1)));
  const chantier = ligne('Chantier');
  ok('« Chantier » grisé (classe absente)', chantier?.classList.contains('absente'));
  ok('« Chantier » : 0 carte', chantier?.querySelector('.filtre-valeur-nb').textContent === '0');
  ok('« Atelier » (2 cartes) n\'est pas grisé', !ligne('Atelier')?.classList.contains('absente'));
  ok('une seule valeur grisée', $$('#filtre-valeurs .filtre-valeur.absente').length === 1);

  // La recherche trouve aussi les valeurs sans carte
  const recherche = $('#filtre-recherche');
  recherche.value = 'chan';
  recherche.dispatchEvent(new Event('input'));
  ok('recherche « chan » : seulement « Chantier »', lignes().map(nom).join('|') === 'Chantier', lignes().map(nom).join('|'));
  recherche.value = '';
  recherche.dispatchEvent(new Event('input'));

  // Cocher « Chantier » : aucune carte, et le filtre est bien retenu
  ligne('Chantier').querySelector('input').click();
  await attendre(50);
  ok('« Projet est Chantier » : aucune carte', cartes() === '', cartes());
  ok('filtre retenu sur « Chantier »', AFFICHAGE.panneauFiltres.edite()?.valeurs.join() === 'Chantier',
    JSON.stringify(AFFICHAGE.panneauFiltres.edite()));

  // Rouvrir le filtre : « Chantier », coché, reste en tête (valeurs cochées d'abord)
  AFFICHAGE.panneauFiltres.fermer();
  AFFICHAGE.panneauFiltres.ouvrir(ETAT.filtres[0]);
  await attendre(100);
  ok('réouverture : « Chantier » coché en tête, sans doublon',
    nom(lignes()[0]) === 'Chantier' && lignes().filter(v => nom(v) === 'Chantier').length === 1,
    lignes().map(nom).join('|'));
});
