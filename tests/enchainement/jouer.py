"""Vérifie le schéma d'enchaînement (widgets/_commun/enchainement.js) dans
Chrome (ou Edge) sans affichage : la page schemas.html se dessine et se vérifie
elle-même. Pour voir les schémas, ouvrir schemas.html dans un navigateur.

Usage (depuis la racine du dépôt) : py tests/enchainement/jouer.py
Code de sortie : 0 si tout est OK, 1 sinon.
"""
import pathlib
import sys

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / '_commun'))
from banc import jouer_page, trouver_navigateur  # noqa: E402  (après l'ajout du chemin ci-dessus)


def main():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    navigateur = trouver_navigateur()
    if not navigateur:
        print('Ni Chrome ni Edge trouvés : indiquez le chemin dans BANC_NAVIGATEUR.')
        return 1
    bilan = jouer_page(navigateur, ICI / 'schemas.html', 1200, 'enchainement')
    print(bilan or 'PAS DE RÉSULTAT (erreur de chargement ou délai dépassé)')
    return 0 if bilan and ' OK, 0 KO' in bilan.splitlines()[0] else 1


if __name__ == '__main__':
    sys.exit(main())
