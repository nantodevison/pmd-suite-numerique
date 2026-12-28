/* ══════════════════════════════════════════════════════════════
   DATES — lire, afficher et saisir une date de Grist
   ══════════════════════════════════════════════════════════════

   Grist range une date en SECONDES depuis le 1er janvier 1970 :
     - Date     : minuit en temps universel (UTC) du jour choisi ;
     - DateTime : l'instant exact, à lire dans le fuseau de la colonne, écrit
                  dans son type (« DateTime:Europe/Paris »).
   On convertit toujours dans ce fuseau : le résultat ne dépend pas du
   réglage de l'ordinateur.

   Une même date arrive au widget sous deux formes : un objet Date par
   onRecords (colonne associée), un nombre de secondes par fetchTable.
   enSecondes() ramène les deux à des secondes.

   Repris d'Interactions pour la Liste (#349). Interactions garde sa propre
   copie : ce widget sera retiré quand la Liste l'aura remplacé.

   Ce module ne connaît AUCUN nom de table ni de colonne, et ne lit rien dans
   Grist. `type` est partout le type Grist complet de la colonne.

   UTILISATION (exemple)
     Dates.afficher(ligne.Date, 'DateTime:Europe/Paris');   // « 10 mars 2026 · 09:30 »
     saisie.value = Dates.versSaisie(ligne.Date, type);     // « 2026-03-10T09:30 »
     Dates.depuisSaisie(saisie.value, type);                // secondes, pour Grist
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /** La colonne garde-t-elle l'heure ? */
  const avecHeure = (type) => /^DateTime/.test(type || '');

  /** Valeur reçue de Grist → secondes, ou null (cellule vide, texte, erreur). */
  function enSecondes(valeur) {
    const s = valeur instanceof Date ? valeur.getTime() / 1000 : valeur;
    return typeof s === 'number' && Number.isFinite(s) ? s : null;
  }

  /** Fuseau de la colonne ; undefined (celui du navigateur) s'il est absent ou inconnu. */
  function fuseau(type) {
    const m = /^DateTime:(.+)$/.exec(type || '');
    if (!m) return undefined;
    try {
      new Intl.DateTimeFormat('fr-FR', { timeZone: m[1] });
      return m[1];
    } catch (_) {
      return undefined;
    }
  }

  /** Année, mois, jour, heure et minute d'un instant (en millisecondes) dans un fuseau. */
  function parties(ms, timeZone) {
    const format = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    return Object.fromEntries(format.formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  }

  /** Date lisible : « 10 mars 2026 », suivie de « · 09:30 » avec l'heure ; '' si vide. */
  function afficher(valeur, type) {
    const secondes = enSecondes(valeur);
    if (secondes === null) return '';
    const d = new Date(secondes * 1000);
    const timeZone = avecHeure(type) ? fuseau(type) : 'UTC';
    const jour = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone });
    if (!avecHeure(type)) return jour;
    return jour + ' · ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone });
  }

  /** Valeur de Grist → texte d'un champ de saisie (« AAAA-MM-JJ », ou « AAAA-MM-JJTHH:MM »). */
  function versSaisie(valeur, type) {
    const secondes = enSecondes(valeur);
    if (secondes === null) return '';
    if (!avecHeure(type)) return new Date(secondes * 1000).toISOString().slice(0, 10);
    const p = parties(secondes * 1000, fuseau(type));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  }

  /** Texte d'un champ de saisie → secondes pour Grist (null si vide ou illisible). */
  function depuisSaisie(texte, type) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(texte || '');
    if (!m) return null;
    const [an, mois, jour, heure, minute] = m.slice(1).map(x => Number(x || 0));
    const horloge = Date.UTC(an, mois - 1, jour, heure, minute);   // l'heure lue « sur l'horloge »
    if (!avecHeure(type)) return horloge / 1000;
    // On cherche l'instant qui affiche cette heure dans le fuseau de la colonne :
    // on corrige de l'écart observé (deux fois, pour les changements d'heure).
    let ms = horloge;
    for (let essai = 0; essai < 2; essai++) {
      const p = parties(ms, fuseau(type));
      ms += horloge - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    }
    return Math.round(ms / 1000);
  }

  /** Date d'une nouvelle ligne, en secondes : maintenant (à la minute), ou aujourd'hui. */
  function maintenant(type) {
    const d = new Date();
    if (avecHeure(type)) return Math.floor(d.getTime() / 60000) * 60;
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 1000;   // le jour de l'ordinateur
  }

  // Seul objet rendu visible au reste de la page.
  window.Dates = { avecHeure, enSecondes, afficher, versSaisie, depuisSaisie, maintenant };
})();
