# Fil rouge

Jeu coopératif en ligne, de 2 à 5 joueurs : chacun tient des fils que les autres ne voient pas, et l'équipe doit couper toutes les paires sans toucher au fil rouge. Dix bombes d'artifice, de plus en plus coriaces.

L'un crée un salon et donne le code (ou le lien) aux autres. On peut compléter l'équipe avec des robots.

| Fichier | Rôle |
| --- | --- |
| `sim.js` | Les règles et le robot. Les bombes sont dans `LEVELS`, les outils dans `GEAR`. |
| `room.js` | Le salon : places, outils, bombe choisie, remplacements. |
| `net.js` | La liaison entre appareils. |
| `index.html` | L'affichage et l'interface. |
| `vendor/` | PeerJS 1.5.5 (licence MIT), seule dépendance. |
| `test/` | Tests des règles, du salon, et parties entre robots. |

```
npm test        # vérifie les règles et le salon
npm run bots    # joue 200 parties par bombe et par nombre de joueurs, pour régler la difficulté
```

## Le réseau

Pas de serveur à nous : les appareils se parlent directement (WebRTC). Le serveur public de PeerJS sert à se trouver, et de relais quand la liaison directe est impossible.

L'appareil de l'hôte fait tourner la partie et n'envoie à chacun que ce qu'il a le droit de voir. Si un invité perd la connexion, il retrouve sa place tout seul. Si l'hôte recharge la page, le salon reprend ; s'il ferme le jeu, la partie attend son retour.
