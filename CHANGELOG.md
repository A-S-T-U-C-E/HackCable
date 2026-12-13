# Changelog

Tous les changements notables de ce fork sont documentés ici.

Le format s’inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
et le projet suit le [versionnage sémantique](https://semver.org/lang/fr/).

## [Unreleased]

### Simulation déplacée sur `feature/simulation`
`main` redevient un éditeur de câblage autonome : plus de dépendance `librecircuit` / `avr8js` / `intel-hex`, plus de dépôt voisin ni de secret en CI. La simulation (bridge GPIO, `hc.simulation`, Compiler / Exécuter, sondes, série, worker, URL de compile) vit sur la branche `feature/simulation`. Restent sur `main` : export Wokwi / Velxio, pont electroBlockly (« → eBlockly »), pièces Perso, table des broches MCU. Les sections ci-dessous décrivent l’état de `feature/simulation`.

Depuis la **1.1.0**, deux idées ont guidé le travail : **séparer clairement** « moteur de simulation » et « éditeur de câblage », puis **mieux voir** ce qui se passe pendant une simu. Mis à jour en **novembre 2026**.

### LibreCircuit porte le moteur, HackCable le plan
Le cœur AVR (compilation HEX, exécution, broches…) vit maintenant dans le dépôt voisin **LibreCircuit**. HackCable garde ce qu’on voit et manipule : le canvas, le catalogue, le pont vers les composants dessinés (`SimulationBridge`).

Pour relier les deux en local : `npm run sync:librecircuit`.  
Les logiciels qui appellent déjà `pushSketch` / `runSimulation` / etc. n’ont **pas** à changer leur façon de parler à HackCable — voir [docs/simulation-api.md](docs/simulation-api.md).

### Mieux observer une simulation
- Option **worker** (`?worker=1` ou `?worker=exclusive`) : la simu lourde peut tourner à part, l’interface reste plus réactive.
- Panneau **Oscillo** (sondes sur les broches) et panneau **série** de la simu.
- Petits retours visuels : composant en défaut, LED « brûlée » si on force trop.
- Catalogue : PCA9685 ; logos / favicons HackCable et LibreCircuit.

### Brancher dans electroBlockly
Un pont dédié (`web/eb-host.ts`) et l’URL de compile LibrEduc (`web/compile-url.ts`) facilitent l’intégration dans la coquille électronique.

### Confort d’édition
Menus et dialogues plus proches des usages navigateur actuels ; zoom à la molette ; traductions fr / en / es / ar enrichies. La doc d’architecture suit le découpage LibreCircuit.

### Ce que la simulation sait déjà faire (rappel)
Toujours vrai, désormais via LibreCircuit + le pont HackCable : un runner **par carte** sur le plan ; LEDs, boutons, potards, NeoPixel approximatif, etc. ; boutons Compiler / Exécuter / Pause / Pas / Stop ; panneau Broches ; sketch par MCU. Détail composants et API : inchangés pour l’intégrateur — [simulation-api.md](docs/simulation-api.md).

## [1.1.0] — 2026-09-27

### Ajouté

- Export du schéma vers **Wokwi** (`diagram.json`) et **Velxio** (`.vlx`) depuis la toolbar
- **Thème clair** en complément du thème sombre, réglable dans le panneau Accessibilité
  (persisté + synchro URL `theme=`)
- Favicons officiels Wokwi / Velxio sur les boutons d’export

### Modifié

- Chrome UI (catalogue, zoom, minicarte, menus, dialogues) aligné sur le thème choisi
- Contrastes toolbar / catalogue renforcés pour le **RGAA** (placeholders, icônes, états désactivés)

## [1.0.0] — 2026-09-25

Première release stable du fork **A-S-T-U-C-E** : éditeur de câblage électronique
(Draw2D + Wokwi Elements + catalogue Fritzing), prêt pour intégration (ex. µcBlockly)
et démo en ligne.

### Breaking

- **Licence** : passage de **GPL-3.0-or-later** à **AGPL-3.0-or-later**.
  Une version modifiée proposée en service réseau (site, IDE embarqué…) doit offrir
  le *Corresponding Source* aux utilisateurs (AGPL §13). Voir `LICENSE`, `NOTICE`
  et `docs/COPYLEFT.md`.

### Ajouté

- Dialogue « À propos » avec liens AGPL, offre de source (§13) et `NOTICE`
- Documentation copyleft (`docs/COPYLEFT.md`)
- Vidéos de démo sur PeerTube (liens dans `docs/demo/README.md` et le README)
- API table des broches MCU pour intégrateurs (`docs/mcu-pin-api.md`)

### Modifié

- En-têtes source `@license AGPL-3.0-or-later` + attribution fork A-S-T-U-C-E
- README recentré sur l’éditeur de câblage (plus de promesse de simulateur intégré)

### Retiré

- Scripts Playwright de captation vidéo (`demo:record*`) et dépendance associée
- Ancienne couche d’émulation AVR (retirée plus tôt dans l’historique du fork)

[1.1.0]: https://github.com/A-S-T-U-C-E/HackCable/releases/tag/v1.1.0
[1.0.0]: https://github.com/A-S-T-U-C-E/HackCable/releases/tag/v1.0.0
