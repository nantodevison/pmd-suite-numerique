/* ══════════════════════════════════════════════════════════════
   MOTEUR DE FICHE — ouvrir, modifier, créer, sauvegarder une ligne
   (Kanban, Galerie, Liste)
   ══════════════════════════════════════════════════════════════

   fiche.js fournit le PANNEAU et ses champs ; ce module, ce qui s'y PASSE :
     - quelle ligne est ouverte, ou en cours de création ;
     - ce qui a été modifié et pas encore écrit (« modifs ») ;
     - la question posée avant d'abandonner une saisie ;
     - « ✓ Sauvegarder » : modifier la ligne, ou la créer puis rester dessus ;
     - la fiche redessinée quand Grist renvoie les lignes, sauf pendant une
       saisie.

   Chaque widget garde le DESSIN de sa fiche (fonction `dessiner`) : une
   Galerie y met des objets liés, un Kanban ses liens « Bloque », une Liste
   reste simple. C'est voulu : le moteur ne contient aucun « si Galerie… si
   Kanban… ». Ce qui diffère passe par les options ci-dessous.

   L'ÉTAT (FICHE.etat(), à lire ; pour le changer, passer par les fonctions) :
     ouverte      : la fiche est affichée ;
     nouvelle     : ligne pas encore créée dans Grist (id vaut alors null) ;
     id           : numéro de la ligne ;
     modifs       : { colId: valeur au format d'écriture de Grist } (ou les
                    clés et valeurs du widget, s'il fournit `aEcrire`) ;
     apercu       : { colId: valeur affichée } des pastilles choisies ;
     vue          : nouvelle ligne : ce que la vue lui impose (#186, voir
                    preparerNouvelle dans edition.js) ;
     envoi        : écriture en cours ;
     attendue     : ligne créée, que Grist n'a pas encore renvoyée ;
     consultation : facultatif, le widget montre une ligne d'une AUTRE table à
                    la place de la sienne (objet lié de la Galerie, #240) :
                    { table, id, edition, apresSauvegarde }, voir consulter.
                    Les modifs portent alors sur cette ligne-là (#300).

   LA PAGE doit contenir #fiche-corps, #fiche-actions, #fiche-modifie,
   #fiche-fermer, #fiche-sauver et #fiche-annuler (voir galerie/index.html).
   Facultatif : #fiche-suivante, bouton « Créer et en ajouter une autre »,
   montré seulement à la création (voir l'option `suivante`).

   Scripts avant celui-ci : messages.js, fiche.js, et edition.js si le widget
   s'en sert (le Kanban a ses propres pastilles).

   UTILISATION (exemple)
     const FICHE = MoteurFiche.creer({
       nom: 'Galerie',                       // pour les messages de la console
       panneau: document.getElementById('fiche'),
       edition: EDITION,                     // pastilles et avis (edition.js)
       table:  () => ETAT.table,
       lignes: () => ETAT.lignes,
       colTitre: () => 'Nom',                // titre exigé à la création ; null si calculé
       dessiner: (etat) => …,                // remplit #fiche-corps
       selectionner: (id) => …,              // curseur de Grist sur la ligne
       messageCree: (id, recue) => '✓ Carte créée',   // recue : false si un filtre de Grist
     });                                              // la masque, null si on ne l'a pas attendue
     FICHE.ouvrir(12);
     FICHE.nouvelle(await EDITION.preparerNouvelle());

   OPTIONS FACULTATIVES (exemples dans kanban/kanban.js)
     aEcrire(etat)        : { colId: valeur } à envoyer à Grist, quand les modifs
                            ne sont pas déjà dans ce format ;
     avantEcriture(etat)  : dernier contrôle avant l'envoi. Renvoie null pour y
                            renoncer (la fiche garde sa saisie), sinon un objet
                            au choix, transmis à messageSauve et messageCree ;
     messageSauve(contexte) : message après une modification ;
     libelleCreer         : texte du bouton principal à la création ;
     dispositionNouvelle  : 'centre' ou 'cote', imposée à la création sans
                            changer celle que l'utilisateur a choisie ;
     surDisposition(d)    : fiche ouverte sur le 'cote' ou au 'centre', ou
                            fermée (null) : le widget peut lui faire de la place ;
     suivante(etat)       : pour #fiche-suivante. Appelée juste avant la création,
                            renvoie la fonction qui ouvrira la fiche d'après.
   ══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const DELAI_LIGNE = 2000;   // attente maximale d'une ligne créée (ms)

  /** État d'une fiche fermée ; toutes les autres en partent. */
  function etatVide() {
    return { ouverte: false, nouvelle: false, id: null, modifs: {}, apercu: {}, vue: null,
      envoi: false, attendue: false, consultation: null };
  }

  function creer({
    nom, panneau, edition, table, lignes, colTitre, dessiner, selectionner, messageCree,
    aEcrire = null,
    avantEcriture = () => ({}),
    messageSauve = () => '✓ Modifications sauvegardées',
    libelleCreer = '✓ Sauvegarder',
    dispositionNouvelle = null,
    surDisposition = () => {},
    suivante = null,
  }) {
    const element = (id) => document.getElementById(id);
    let etat = etatVide();

    /** Message d'écriture réussie ; un texte long reste affiché plus longtemps. */
    const annoncer = (texte) => Messages.toast(texte, texte.length > 60 ? 6000 : 4000);

    /* ── Lire l'état ── */

    const modifiee = () => Object.keys(etat.modifs).length > 0;

    /** Valeurs pas encore écrites : celles de la vue, puis les choix faits, qui l'emportent. */
    const enAttente = () => ({ ...(etat.vue ? etat.vue.ecrites : {}), ...etat.modifs });

    /** Ce qui part vers Grist : traduit par le widget s'il fournit `aEcrire`. */
    const valeursAEnvoyer = (f) => (aEcrire ? aEcrire(f) : enAttente());

    /* ── Ouvrir et fermer ── */

    /** Vrai s'il n'y a rien à perdre, ou si l'utilisateur accepte de le perdre. */
    const peutAbandonner = () => !modifiee() || Messages.abandonner('fiche');

    /** Redessine la fiche d'après Grist (ou la vue) : les modifs en attente sont oubliées. */
    function redessiner() {
      etat.modifs = {};
      etat.apercu = {};
      dessiner(etat);   // peut fermer la fiche, si la ligne a disparu
      majPied();
    }

    /** Ouvre la fiche de la ligne `id`. */
    function ouvrir(id) {
      // Même ligne, recliquée à côté de sa fiche : une saisie en cours est
      // gardée. Redessiner l'effacerait sans prévenir (#334).
      if (etat.ouverte && etat.id === id && !etat.consultation) { selectionner(id); return; }
      if (!peutAbandonner()) return;
      etat = { ...etatVide(), ouverte: true, id };
      redessiner();
      if (!etat.ouverte) return;
      surDisposition(Fiche.ouvrir(panneau));
      selectionner(id);
    }

    /**
     * Ouvre une fiche vide. Rien n'est créé dans Grist avant « Sauvegarder » :
     * la fermer ne laisse donc aucune ligne vide.
     *   vue : ce que la vue impose à la ligne (preparerNouvelle, edition.js, ou
     *         l'équivalent du widget : il la relit dans son dessin)
     */
    function nouvelle(vue) {
      if (!peutAbandonner()) return;
      etat = { ...etatVide(), ouverte: true, nouvelle: true, vue };
      redessiner();
      surDisposition(Fiche.ouvrir(panneau, { disposition: dispositionNouvelle }));
      placerCurseur();
    }

    /** Curseur dans le titre, prêt à saisir. */
    function placerCurseur() {
      const titre = panneau.querySelector('.fiche-titre');
      if (titre && !titre.readOnly) titre.focus();
    }

    /** Ferme la fiche ; demande confirmation si elle a des modifications (sauf forcer). */
    function fermer(forcer = false) {
      if (!forcer && !peutAbandonner()) return;
      Fiche.fermer(panneau);
      surDisposition(null);
      etat = etatVide();
      majPied();
    }

    /**
     * Le widget va montrer une ligne d'une autre table à la place de la ligne
     * `id` (il la dessine lui-même). Renvoie false si l'utilisateur garde sa
     * saisie. « ✓ Sauvegarder » écrit alors dans cette autre ligne (#300).
     *   consultation : { table, id : la ligne montrée ;
     *                    edition : menus de ses pastilles (edition.js) ;
     *                    apresSauvegarde : appelée une fois la ligne écrite,
     *                    pour la redessiner }, et ce que le widget y ajoute
     */
    function consulter(id, consultation) {
      if (!peutAbandonner()) return false;
      etat = { ...etatVide(), ouverte: true, id, consultation };
      majPied();
      return true;
    }

    /** Fin de la consultation : la ligne revient, à jour, sauf si l'utilisateur garde sa saisie. */
    function finConsultation() {
      if (!etat.consultation || !peutAbandonner()) return;
      etat = { ...etatVide(), ouverte: true, id: etat.id };
      redessiner();
    }

    /** Grist a renvoyé les lignes : fiche à jour, sauf pendant une saisie ou une création. */
    function rafraichir() {
      if (etat.ouverte && !etat.nouvelle && !etat.attendue && !etat.consultation && !modifiee()) redessiner();
    }

    /* ── Modifier ── */

    /** Retient une modification, au format d'écriture de Grist. */
    function noter(colId, valeur) {
      etat.modifs[colId] = valeur;
      majPied();
    }

    /** Point « non sauvegardé » et boutons du bas. */
    function majPied() {
      element('fiche-modifie').classList.toggle('visible', modifiee());
      const bouton = element('fiche-sauver');
      // Une nouvelle ligne peut être créée telle quelle ; une ligne existante
      // seulement s'il y a quelque chose à enregistrer.
      bouton.disabled = etat.envoi || !(modifiee() || etat.nouvelle);
      bouton.textContent = etat.envoi ? '…' : etat.nouvelle ? libelleCreer : '✓ Sauvegarder';
      const autre = element('fiche-suivante');
      if (autre) {
        autre.hidden = !etat.nouvelle;
        autre.disabled = etat.envoi;
      }
    }

    /**
     * Pastilles modifiables d'une colonne. Le choix s'affiche tout de suite
     * (apercu) mais n'est écrit qu'avec « ✓ Sauvegarder ». Une colonne
     * modifiable mais vide donne « + Priorité », pour pouvoir la remplir.
     *   surChoix : appelée après un choix, pour redessiner ces pastilles
     */
    function pastilles(colId, ligne, surChoix) {
      const f = etat;
      // Objet consulté : ses propres menus, qui lisent les colonnes de sa table (#300)
      const menus = f.consultation ? f.consultation.edition : edition;
      const valeur = colId in f.apercu ? f.apercu[colId] : ligne[colId];
      return menus.pastilles(colId, valeur, (ecrite, affichee) => {
        f.apercu[colId] = affichee;
        noter(colId, ecrite);
        surChoix();
        // Choix en attente compris (les références y sont des numéros)
        menus.alerteCoherence(ligne, colId, enAttente())
          .then(alerte => { if (alerte) Messages.toast(alerte, 8000); });
      }, {
        avecVide: true,
        contexte: () => ({ idLigne: ligne.id, enAttente: enAttente(), selonVue: f.nouvelle }),
      });
    }

    /**
     * Avis d'une nouvelle ligne (#186), dessiné dans `zone` : valeurs reprises
     * de la vue qu'on ne voit pas, et alerte si la ligne sera masquée.
     *   montrees : colonnes déjà visibles dans la fiche ; objet : « la carte », « la ligne »
     */
    function dessinerAvis(zone, montrees, objet) {
      if (etat.vue) edition.dessinerAvis(zone, { vue: etat.vue, apercu: etat.apercu, montrees, objet });
    }

    /* ── Écrire dans Grist ── */

    /**
     * « ✓ Sauvegarder » : écrit les modifications, ou crée la ligne. La fiche
     * reste ouverte (#249).
     *   enchainer : à la création, passer ensuite à une autre fiche vide
     */
    async function sauver({ enchainer = false } = {}) {
      const f = etat;
      if (!f.ouverte || f.envoi || !(f.nouvelle || modifiee())) return;
      const titre = colTitre();
      if (f.nouvelle && titre && !String(f.modifs[titre] ?? '').trim()) {
        Messages.toast('⚠️ Saisissez un titre avant de sauvegarder', 3000);
        placerCurseur();
        return;
      }
      if (Object.values(f.modifs).some(Fiche.imageEnPreparation)) {
        Messages.toast('⏳ Une image est en cours d\'enregistrement : réessayez dans un instant', 3500);
        return;
      }
      const contexte = avantEcriture(f);
      if (contexte === null) return;
      f.envoi = true;
      majPied();
      try {
        if (f.nouvelle) await creerLigne(f, contexte, enchainer && suivante ? suivante(f) : null);
        else await modifierLigne(f, contexte);
      } catch (err) {
        Messages.toast(`⚠️ Erreur : ${err.message || err}`, 4000);
        console.error(`${nom} – erreur de sauvegarde :`, err);
      } finally {
        f.envoi = false;
        majPied();
      }
    }

    async function modifierLigne(f, contexte) {
      const envoyees = { ...f.modifs };
      // Objet consulté : c'est lui qu'on écrit, dans sa table, pas la carte (#300)
      const { consultation } = f;
      const action = consultation
        ? ['UpdateRecord', consultation.table, consultation.id, envoyees]
        : ['UpdateRecord', table(), f.id, valeursAEnvoyer(f)];
      await grist.docApi.applyUserActions([action]);
      // Ce qui a été retouché pendant l'envoi reste à sauvegarder
      Object.keys(envoyees).forEach(cle => { if (f.modifs[cle] === envoyees[cle]) delete f.modifs[cle]; });
      annoncer(messageSauve(contexte));
      // Grist ne renvoie au widget que sa table : l'objet, lui, est à relire
      if (consultation && etat === f) await consultation.apresSauvegarde();
    }

    /**
     * Crée la ligne, puis passe la fiche dessus dès que Grist l'a renvoyée ;
     * ou, si `ouvrirSuivante` est donnée, ouvre aussitôt la fiche d'après.
     */
    async function creerLigne(f, contexte, ouvrirSuivante) {
      const corps = element('fiche-corps');
      corps.inert = true;   // ce qui serait tapé pendant la création serait perdu
      try {
        const resultat = await grist.docApi.applyUserActions([['AddRecord', table(), null, valeursAEnvoyer(f)]]);
        const id = resultat.retValues[0];   // numéro de la ligne créée
        f.modifs = {};                      // tout est écrit : plus rien à abandonner

        if (etat !== f) {
          // Fiche fermée, ou autre ligne ouverte, pendant l'envoi : on n'y touche pas
          corps.inert = false;
          annoncer(messageCree(id, await attendreLigne(id), contexte));
          return;
        }
        if (ouvrirSuivante) {
          annoncer(messageCree(id, null, contexte));
          await ouvrirSuivante();
          return;
        }

        const creee = { ...etatVide(), ouverte: true, id, attendue: true };
        etat = creee;
        selectionner(id);
        const recue = await attendreLigne(id);
        creee.attendue = false;
        // Entre-temps, la fiche a pu être fermée, ou une autre ouverte
        if (etat === creee) {
          if (recue) redessiner();
          else fermer(true);   // un filtre de Grist masque la ligne
        }
        annoncer(messageCree(id, recue, contexte));
      } finally {
        corps.inert = false;
        // Tant que la fiche était bloquée, le titre ne pouvait pas recevoir le curseur
        if (ouvrirSuivante && etat.nouvelle) placerCurseur();
      }
    }

    /** Attend que Grist renvoie la ligne `id` ; false si elle n'arrive pas (filtrée). */
    async function attendreLigne(id) {
      const arrivee = () => lignes().some(l => l.id === id);
      for (let attente = 0; attente < DELAI_LIGNE && !arrivee(); attente += 100) {
        await new Promise(r => setTimeout(r, 100));
      }
      return arrivee();
    }

    /* ── Brancher la page ── */

    Fiche.installer(panneau, {
      actions: element('fiche-actions'),
      fermer: () => fermer(),
      surBascule: (d) => { if (etat.ouverte) surDisposition(d); },
    });
    element('fiche-fermer').addEventListener('click', () => fermer());
    element('fiche-annuler').addEventListener('click', () => fermer());
    element('fiche-sauver').addEventListener('click', () => sauver());
    element('fiche-suivante')?.addEventListener('click', () => sauver({ enchainer: true }));

    return {
      etat: () => etat, modifiee, enAttente,
      ouvrir, nouvelle, fermer, consulter, finConsultation, rafraichir,
      noter, pastilles, dessinerAvis, sauver,
    };
  }

  // Seul objet rendu visible au reste de la page.
  window.MoteurFiche = { creer };
})();
