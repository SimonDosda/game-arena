# Pas le rouge !

Jeu coopératif en ligne, à 4 ou 5 joueurs : chacun tient des fils que les autres ne voient pas, et l'équipe doit couper toutes les paires sans toucher au fil rouge. Dix bombes d'artifice, de plus en plus coriaces, et mortes de trouille.

L'un crée un salon et donne le code (ou le lien) aux autres. Chaque joueur a son panda, et des pandas robots peuvent compléter l'équipe.

| Fichier | Rôle |
| --- | --- |
| `sim.js` | Les règles et le robot. Les bombes (toutes à 12 numéros) sont dans `LEVELS`, les outils dans `GEAR`. |
| `room.js` | Le salon : places, équipement réglé par l'hôte (`opts`), bombe choisie, remplacements. |
| `net.js` | La liaison entre appareils. |
| `dessins.js` | La bombe et les pandas, avec leurs humeurs. `icone.svg` et la vignette de l'accueil en viennent (`Bombe.svg`, `Bombe.card`). |
| `visio.js` | Micro et caméra, d'appareil à appareil. |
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

## La visio

Micro et caméra sont éteints au départ, et chacun allume ce qu'il veut. L'image et le son vont directement d'un joueur à l'autre, sans passer par l'hôte ni être enregistrés ; on n'accepte que les appels des joueurs assis dans le salon. À cinq, chaque appareil envoie quatre fois sa vidéo : elle est donc petite et limitée à 160 kbit/s.

Quand la liaison directe est impossible (souvent en 4G), tout passe par le relais public de PeerJS, sans garantie. S'il ne suffit pas, il faudra un relais TURN à nous, à déclarer dans `opts` de `net.js`.
