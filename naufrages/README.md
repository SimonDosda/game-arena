# Les naufragés

Petit jeu de stratégie 2D : quatre rescapés sur une île doivent construire un bateau et repartir, entre les tempêtes et les sangliers.

Pour jouer, ouvre `index.html` dans un navigateur. Aucune installation, aucune dépendance.

| Fichier | Rôle |
| --- | --- |
| `sim.js` | Les règles. Les réglages sont dans `CFG`, les bâtiments dans `DEF`. |
| `index.html` | L'affichage (canvas) et l'interface. |
| `build.js` | Assemble les deux en un seul fichier, `dist/naufrages.html`. |
| `test/` | Tests des règles et parties simulées. |

```
npm test        # vérifie les règles
npm run bots    # joue 100 parties par stratégie, pour régler la difficulté
npm run build   # fichier unique à partager
```

Le numéro de version affiché dans le jeu est la constante `VERSION` de `index.html`.
