# HackCable

<table>
  <tr>
    <td width="148" valign="middle">
      <img src="web/assets/hackcable_logo.png" alt="Logo HackCable" width="128" height="128" />
    </td>
    <td valign="middle">

Éditeur de câblage électronique (Arduino, ESP32, et catalogue Fritzing) : placez des composants, tirez des fils, exportez le schéma.

**Dépôt de ce fork :** [github.com/A-S-T-U-C-E/HackCable](https://github.com/A-S-T-U-C-E/HackCable)  
**Démo en ligne :** [a-s-t-u-c-e.github.io/HackCable](https://a-s-t-u-c-e.github.io/HackCable/)

</td>
  </tr>
</table>

## Origine (projet amont)

Ce dépôt est un **fork** de **[HackCable](https://github.com/ClementGre/HackCable)** par **Clément Grennerat** ([@ClementGre](https://github.com/ClementGre)).  
Les idées, l’architecture d’origine et la licence du projet amont restent la référence ; ce fork y ajoute des évolutions et maintenance dans l’organisation [A-S-T-U-C-E](https://github.com/A-S-T-U-C-E).

- Amont / upstream : <https://github.com/ClementGre/HackCable>  
- Démo du projet d’origine : <https://clementgre.github.io/HackCable/>

## Deux couches

```
HackCable      →  place les composants, tire les fils, exporte le schéma (image, Wokwi, Velxio)
electroBlockly →  (ou un autre hôte) embarque HackCable dans un IDE par blocs
```

La branche `main` est l’éditeur de câblage seul. La simulation du microcontrôleur (LibreCircuit, AVR, Compiler / Exécuter, sondes, moniteur série) vit sur la branche [`feature/simulation`](https://github.com/A-S-T-U-C-E/HackCable/tree/feature/simulation).

## Objectifs

- Fournir une interface graphique pour câbler des composants sur une carte.
  - [Wokwi Elements](https://github.com/wokwi/wokwi-elements) pour la définition / l’affichage des composants
  - [Draw2D](http://www.draw2d.org) pour le système de câblage
- Intégrer un catalogue de pièces [Fritzing](https://github.com/fritzing/fritzing-parts) (vue breadboard)
- Exporter le plan (image, SVG) et sauvegarder / recharger un schéma (`.hackcable`)

### Structure du projet

HackCable est écrit en TypeScript, avec Webpack et Babel.

Une seule configuration npm, deux configurations Webpack et deux dossiers principaux :

- `src` : code de la bibliothèque
- `web` : site de test et d’exemple d’utilisation (`npm run build:web-app` / `npm run serve:web-app`, config `webpack.config.web.js`)

## Tâches npm

Vérification / génération TypeScript :

- `typecheck` (bibliothèque + démo, puis tests via `test/tsconfig.json`)
- `typecheck:watch`
- `build:type-declarations`

Qualité (exécutée aussi par `.github/workflows/ci.yml`) :

- `check:all` : enchaîne typecheck, lint, traductions et tests
- `lint` : oxlint (`.oxlintrc.json`) sur `src`, `web`, `scripts`, `test`
- `lint:biome` : lint Biome (`scripts/lint.mjs`)
- `check:translations` : parité des locales avec `fr_fr.json` et clés citées dans le code
- `test` / `test:watch` : vitest + happy-dom (`test/**/*.test.ts`)

### CI / GitHub Pages

Aucun dépôt voisin ni secret requis : `npm ci` suffit.

Node **24** pour CI et Pages.

Build de la bibliothèque :

- `build:library`

Build ou serveur de dev pour la page web :

- `build:web-app`
- `serve:web-app`

Documentation API (JSDoc → Markdown/HTML) :

- `docs:api` — génère `docs/api/`
- `docs:api-watch` — régénère à chaque changement sous `src/`

Catalogue et correspondance blocs :

- `export:components` — exporte le catalogue composants
- `export:component-mapping` — exporte la table composants → blocs
- `compare:components-blocks` — compare le catalogue et les blocs

## Démo vidéo

- [Découverte du logiciel](https://tube-sciences-technologies.apps.education.fr/w/1Yh5aTkkDMhW3VFuWXPmm3) — catalogue, placement, câblage  
- [Quelques fonctions essentielles](https://tube-sciences-technologies.apps.education.fr/w/ow3MJ9848d1KwZnhZNAFPE) — menu contextuel et actions du plan  

Plus de détails : [docs/demo/README.md](docs/demo/README.md).

## Documentation

- [Changelog](CHANGELOG.md) — ce qui a changé (releases 1.x…)
- [Raccourcis clavier](docs/keyboard-shortcuts.md) — Alt+O, Alt+S, menu contextuel…
- [Guide de maintenance](docs/MAINTENANCE.md) — où chercher dans le code
- [Architecture](docs/architecture.md) — catalogue, éditeur, persistance, sous-API
- [Tracé des fils](docs/wire-routers.md) — les différents routeurs draw2d
- [Broches MCU](docs/mcu-pin-api.md) — savoir ce qui est connecté (pour µcBlockly / eBlockly)
- [Référence API](docs/api-reference.md) — générer `docs/api/` avec `npm run docs:api`

## Licence

[AGPL-3.0-or-later](LICENSE) — Copyright (c) 2021 Clément Grennerat ; contributions du fork A-S-T-U-C-E / Sébastien Canet (2024–2026).

Copyleft renforcé (clause réseau AGPL §13) : une version modifiée proposée en service web doit offrir le **code source correspondant** aux utilisateurs. Voir [NOTICE](NOTICE) et [docs/COPYLEFT.md](docs/COPYLEFT.md).

Notes de version : [CHANGELOG.md](CHANGELOG.md).
