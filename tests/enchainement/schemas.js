// Schémas d'essai de l'enchaînement (#311) : dessin, puis vérifications.
// Le bilan s'écrit en bas de page, au format lu par tests/_commun/banc.py.

const lignes = [];
const ok = (nom, vrai, detail = '') => lignes.push(`${vrai ? 'OK' : 'KO'} ${nom}${vrai ? '' : ' → ' + detail}`);

/** 'D>E D>F' → cartes A à H (lettre = titre ; numéro = 1 pour A, 2 pour B…). */
function cartes(lettres, liens = '', details = {}) {
  const num = (l) => l.charCodeAt(0) - 64;
  return [...lettres].map(l => ({
    id: num(l), titre: 'Tâche ' + l, statut: '🖐️ À faire', couleur: '#f59e0b',
    bloque: liens.split(' ').filter(x => x[0] === l).map(x => num(x[2])),
    ...details[l],
  }));
}

/** Plan lisible : 'D0,0 E1,0' (lettre, rang, ligne), sans les passages. */
function plan(liste) {
  return Enchainement.calculer(liste).chaines.map(ch => ch.cases.filter(c => c.id !== null)
    .sort((a, b) => a.id - b.id).map(c => String.fromCharCode(64 + c.id) + c.rang + ',' + c.ligne).join(' ')).join(' | ');
}

/** Points du trait, tous les 2 pixels. */
function points(trait) {
  const total = trait.getTotalLength();
  return Array.from({ length: Math.floor(total / 2) + 1 }, (_, i) => trait.getPointAtLength(i * 2));
}

/** Défauts d'un cadre dessiné : flèche sur une carte, ou deux flèches sans rapport confondues. */
function defauts(cadre) {
  const trouves = [];
  cadre.querySelectorAll('.ench-chaine').forEach(zone => {
    const boites = [...zone.querySelectorAll('.ench-carte')].map(c => ({
      id: c.dataset.id, x: parseFloat(c.style.left), y: parseFloat(c.style.top),
      l: parseFloat(c.style.width), h: parseFloat(c.style.height) }));
    const traits = [...zone.querySelectorAll('.ench-trait')]
      .map(t => ({ de: t.dataset.de, vers: t.dataset.vers, pts: points(t) }));
    traits.forEach((t, i) => {
      const nom = `${t.de}>${t.vers}`;
      const touchee = boites.find(b => t.pts.some(p =>
        p.x > b.x + 1 && p.x < b.x + b.l - 1 && p.y > b.y + 1 && p.y < b.y + b.h - 1));
      if (touchee) trouves.push(`${nom} passe sur ${touchee.id}`);
      traits.slice(i + 1).forEach(u => {
        if (t.de === u.de || t.vers === u.vers) return;   // même départ ou même arrivée : fusion voulue
        const communs = t.pts.filter(p => u.pts.some(q => Math.hypot(p.x - q.x, p.y - q.y) < 1.1)).length;
        if (communs > 8) trouves.push(`${nom} se confond avec ${u.de}>${u.vers} (${communs * 2} px)`);
      });
    });
  });
  return trouves;
}

const zone = document.getElementById('schemas');
function schema(titre, liste, attendu) {
  const cadre = Enchainement.dessiner({ titre, cartes: liste, surOuvrir: (id) => { schema.ouverte = id; } });
  zone.appendChild(cadre);
  if (attendu !== undefined) ok(titre + ' : positions', plan(liste) === attendu, plan(liste));
  const d = defauts(cadre);
  ok(titre + ' : flèches lisibles', d.length === 0, d.join(' ; '));
  return cadre;
}

// ── Les 5 schémas du cadrage ──
let c = schema('1. Sans lien', cartes('ABCDEFGH'), '');
ok('sans lien : 8 cartes en grille', c.querySelectorAll('.ench-isolees .ench-carte').length === 8);
c = schema('2. Chaîne simple', cartes('ABCDEFG', 'D>E E>F F>G'), 'D0,0 E1,0 F2,0 G3,0');
ok('chaîne simple : A, B, C restent en grille', c.querySelectorAll('.ench-isolees .ench-carte').length === 3);
schema('3. Deux tâches en bloquent une', cartes('ABCDEFG', 'D>F E>F F>G'), 'D0,0 E0,1 F1,0 G2,0');
schema('4. Une tâche en bloque trois', cartes('ABCDEFG', 'D>E D>F D>G'), 'D0,0 E1,0 F1,1 G1,2');
schema('5. Séparation puis réunion', cartes('ABCDEFGH', 'D>E D>F D>G E>H F>H G>H'), 'D0,0 E1,0 F1,1 G1,2 H2,0');

// ── Les cas ajoutés au cadrage ──
schema('6. Un lien saute une étape (D → H)', cartes('DEH', 'D>E E>H D>H'), 'D0,0 E1,0 H2,0');
c = schema('7. Boucle (F bloque D)', cartes('DEFG', 'D>E E>F F>D F>G'), 'D0,0 E1,0 F2,0 G3,0');
ok('boucle : une flèche rouge et un avis', c.querySelectorAll('.ench-trait.ench-boucle').length === 1 && /#6 bloque #4/.test(c.querySelector('.ench-avis').textContent));
c = schema('8. Terminée, en cours, hors du cadre', cartes('DEFG', 'D>E E>F G>F', {
  D: { terminee: true, statut: '✅ Fait', couleur: '#22c55e' },
  E: { statut: '♻️ En cours', couleur: '#3b82f6', titre: 'Contrôler les comptages reçus et relancer les gestionnaires qui n\'ont pas répondu' },
  G: { hors: 'EPIC « Diffusion »' } }));
ok('terminée grisée, hors en pointillés', c.querySelectorAll('.ench-terminee').length === 1 && c.querySelectorAll('.ench-hors').length === 1);
c.querySelector('[data-id="5"]').click();
ok('clic : numéro de la carte', schema.ouverte === 5, schema.ouverte);
schema('9. Cas chargé', cartes('ABCDEFGHIJ', 'A>C B>C B>D C>E D>E D>F A>F E>G F>G B>G H>I I>J H>J'));

// ── Robustesse ──
ok('liens en double, inconnus : ignorés', plan([{ id: 1, titre: '', bloque: [2, 2, 99] }, { id: 2, titre: '' }]) === 'A0,0 B1,0');
ok('carte qui se bloque elle-même : boucle', Enchainement.calculer([{ id: 1, titre: '', bloque: [1] }]).chaines[0].boucles.length === 1);
c = Enchainement.dessiner({ titre: '<img src=x>', cartes: [{ id: 1, titre: '<b>x</b>' }] });
ok('texte de Grist jamais lu comme du HTML', !c.querySelector('img, b') && /<b>x<\/b>/.test(c.textContent));

// 150 schémas tirés au hasard (suite fixe, donc toujours les mêmes)
let graine = 7;
const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const rates = [];
for (let n = 0; n < 150; n++) {
  const taille = 4 + Math.floor(hasard() * 9);
  const liste = Array.from({ length: taille }, (_, i) => ({ id: i + 1, titre: 'T' + (i + 1), bloque: [] }));
  for (let k = 0; k < taille * 1.4; k++) {
    const a = Math.floor(hasard() * taille), b = Math.floor(hasard() * taille);
    // Une fois sur cinq, on laisse le lien créer une boucle
    if (a !== b) liste[n % 5 ? Math.min(a, b) : a].bloque.push((n % 5 ? Math.max(a, b) : b) + 1);
  }
  const p = Enchainement.calculer(liste);
  p.chaines.forEach(ch => {
    const occupees = ch.cases.map(x => x.rang + ',' + x.ligne);
    if (new Set(occupees).size !== occupees.length) rates.push(`n° ${n} : deux cases superposées`);
    const rang = new Map(ch.cases.map(x => [x.id, x.rang]));
    if (ch.liens.some(l => rang.get(l.de) >= rang.get(l.vers))) rates.push(`n° ${n} : flèche vers la gauche`);
  });
  const vus = p.isolees.length + p.chaines.flatMap(ch => ch.cases).filter(x => x.id !== null).length;
  if (vus !== taille) rates.push(`n° ${n} : ${vus} cartes sur ${taille}`);
  const cadre = Enchainement.dessiner({ cartes: liste });
  zone.appendChild(cadre);
  defauts(cadre).forEach(d => rates.push(`n° ${n} : ${d}`));
  cadre.remove();
}
ok('150 schémas au hasard sans défaut', rates.length === 0, `${rates.length} défauts : ${rates.slice(0, 12).join(' ; ')}`);

const bilan = document.createElement('pre');
bilan.id = 'resultats';
const ko = lignes.filter(l => l.startsWith('KO')).length;
bilan.textContent = `BILAN ${lignes.length - ko} OK, ${ko} KO\n` + lignes.join('\n');
document.body.appendChild(bilan);
