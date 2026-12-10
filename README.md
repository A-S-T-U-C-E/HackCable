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

## Trois couches, un même fil

```
LibreCircuit   →  fait tourner le microcontrôleur « en logiciel » (AVR)
HackCable      →  place les composants, tire les fils, montre le résultat
electroBlockly →  (ou un autre hôte) embarque HackCable dans un IDE par blocs
```

En clair : **LibreCircuit** est le moteur ; **HackCable** est le plan de câblage et le pont vers les LEDs / boutons dessinés ; l’IDE appelle HackCable sans avoir à connaître les détails AVR.

Dépôt voisin : [LibreCircuit](https://github.com/A-S-T-U-C-E/LibreCircuit) (`../LibreCircuit` en local).  
Compile dans le navigateur : `https://compile.libreduc.cc`. Pour flasher une vraie carte hors navigateur, c’est plutôt le chemin desktop BlocklyDuino (`loadBoardHex`).

```bash
# après un clone, ou si LibreCircuit a bougé :
npm run sync:librecircuit
# autre emplacement :
# $env:LIBRECIRCUIT_PATH="D:\chemin\LibreCircuit"; npm run sync:librecircuit
```

**Regarder une simu**  
- Bouton **Oscillo** : clique une broche dans le panneau Broches pour y poser une sonde.  
- `?worker=1` : la simu tourne aussi dans un fil parallèle (interface plus fluide).  
- `?worker=exclusive` : le calcul CPU est entièrement dans le worker ; l’UI ne fait qu’afficher les états.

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
- `web` : site de test et d’exemple d’utilisation (tâches `:web` avec `webpack.config.web.js`)

## Tâches npm

Vérification / génération TypeScript :

- `type-check` (bibliothèque + démo, puis tests via `test/tsconfig.json`)
- `type-check:watch`
- `build:types`

Qualité (exécutée aussi par `.github/workflows/ci.yml`) :

- `check` : enchaîne les quatre contrôles ci-dessous
- `lint` : oxlint (`.oxlintrc.json`) sur `src`, `web`, `scripts`, `test`
- `check:i18n` : parité des locales avec `fr_fr.json` et clés citées dans le code
- `test` / `test:watch` : vitest + happy-dom (`test/**/*.test.ts`)

### CI / GitHub Pages

Les workflows clonent **LibreCircuit** à côté de HackCable (`file:../LibreCircuit`).
Comme LibreCircuit est privé, il faut un secret de dépôt :

1. Créer un PAT (fine-grained : lecture contenu sur `A-S-T-U-C-E/LibreCircuit`, ou classic `repo`)
2. Settings → Secrets → Actions → `LIBRECIRCUIT_TOKEN`
3. Optionnel : variable `LIBRECIRCUIT_REPOSITORY` si le fork n’est pas `<owner>/LibreCircuit`

Node **24** pour CI et Pages.

Build de la bibliothèque :

- `build:src`

Build ou serveur de dev pour la page web :

- `build:web`
- `serve:web`

Documentation API (JSDoc → Markdown/HTML) :

- `docs` — génère `docs/api/`
- `docs:watch` — régénère à chaque changement sous `src/`

## Démo vidéo

- [Découverte du logiciel](https://tube-sciences-technologies.apps.education.fr/w/1Yh5aTkkDMhW3VFuWXPmm3) — catalogue, placement, câblage  
- [Quelques fonctions essentielles](https://tube-sciences-technologies.apps.education.fr/w/ow3MJ9848d1KwZnhZNAFPE) — menu contextuel et actions du plan  

Plus de détails : [docs/demo/README.md](docs/demo/README.md).

## Documentation

- [Changelog](CHANGELOG.md) — ce qui a changé (LibreCircuit, sondes, releases 1.x…)
- [API simulation](docs/simulation-api.md) — comment un IDE lance Compiler / Exécuter
- [Raccourcis clavier](docs/keyboard-shortcuts.md) — Alt+O, Alt+S, menu contextuel…
- [Guide de maintenance](docs/MAINTENANCE.md) — où chercher dans le code
- [Architecture](docs/architecture.md) — qui fait quoi entre HackCable et LibreCircuit
- [Tracé des fils](docs/wire-routers.md) — les différents routeurs draw2d
- [Broches MCU](docs/mcu-pin-api.md) — savoir ce qui est connecté (pour µcBlockly / eBlockly)
- [Référence API](docs/api-reference.md) — générer `docs/api/` avec `npm run docs`

## Licence

[AGPL-3.0-or-later](LICENSE) — Copyright (c) 2021 Clément Grennerat ; contributions du fork A-S-T-U-C-E / Sébastien Canet (2024–2026).

Copyleft renforcé (clause réseau AGPL §13) : une version modifiée proposée en service web doit offrir le **code source correspondant** aux utilisateurs. Voir [NOTICE](NOTICE) et [docs/COPYLEFT.md](docs/COPYLEFT.md).

Notes de version : [CHANGELOG.md](CHANGELOG.md).
