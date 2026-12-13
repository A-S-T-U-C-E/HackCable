# Guide de maintenance (néophyte)

Licence du projet : **AGPL-3.0-or-later** (`LICENSE`, `NOTICE`, [COPYLEFT.md](COPYLEFT.md)).  
En-tête recommandé en tête de chaque fichier source (bibliothèque `src/` et démo `web/`) :

**Fichier créé dans le fork A-S-T-U-C-E :**

```ts
/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Une phrase qui dit à quoi sert ce fichier.
 *
 * Responsabilités :
 * - Point fort n°1 (API, module ou comportement)
 * - Point fort n°2
 */
```

**Fichier issu du dépôt originel** ([ClementGre/HackCable](https://github.com/ClementGre/HackCable)) — même fortement modifié :

```ts
/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2021, Clément Grennerat
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file …
 */
```

Le script `scripts/apply-file-headers.mjs` régénère ces en-têtes à partir d’une carte fichier → méta  
(et d’un ensemble `UPSTREAM` pour le copyright Clément). À mettre à jour si vous ajoutez un fichier.

## Documentation API

```bash
npm run docs
# ou en surveillance :
npm run docs:watch
```

Génère la référence dans `docs/api/` (Markdown par module + `index.html`), à partir des JSDoc `@param` / `@returns`.
Le dossier `docs/api/` est ignoré par git (régénérable).  
Entrée documentée : [api-reference.md](api-reference.md).

Démo en ligne : [a-s-t-u-c-e.github.io/HackCable](https://a-s-t-u-c-e.github.io/HackCable/).

## Où chercher quoi

| Besoin | Dossier / fichier |
| --- | --- |
| Monter l’app / API publique | `src/main.ts` → classe `HackCable` |
| Canvas + zoom + sauvegarde | `src/editor/editor.ts`, `src/editor/canvas.ts` |
| Faire tourner le MCU en logiciel | dépôt **LibreCircuit** (`npm run sync:librecircuit`) ; pont vers le plan : `src/emulator/simulation-bridge.ts` |
| Oscillo, série de simu, worker | `web/sim-probe-panel.ts`, `sim-serial-panel.ts`, `sim.worker.ts`, `sim-worker-host.ts` |
| API pour un IDE (run / stop…) | [simulation-api.md](simulation-api.md) |
| Embarquer dans electroBlockly | `web/eb-host.ts` |
| Raccourcis clavier (utilisateur) | [keyboard-shortcuts.md](keyboard-shortcuts.md) + `src/editor/canvas-context-menu.ts`, `web/demo-handlers.ts` |
| Composant sur le plan | `src/editor/component-figure.ts` |
| Broches MCU connectées ? | `src/editor/mcu-pin/` + [mcu-pin-api.md](mcu-pin-api.md) |
| Tracé des fils | `src/editor/connection-router*.ts` + [wire-routers.md](wire-routers.md) |
| Catalogue Wokwi / Fritzing | `src/panels/` |
| Lien composants → blocs eBlockly | [mapping-composants.md](mapping-composants.md) + `npm run export:mapping` |
| Démos vidéo | [demo/README.md](demo/README.md) (PeerTube) |
| Page démo | `web/` |
| Traductions | `src/ui/i18n/*.json` |

## Règles simples

1. **Un fichier = un rôle.** Si un fichier dépasse ~300 lignes ou mélange 2 sujets, découper.
2. **JSDoc extractible** sur toute fonction / méthode publique (et helpers non triviaux) :

```ts
/**
 * Ajoute ou remplace un paramètre de requête dans une URL.
 * @param url - Chaîne URL d’entrée.
 * @param param - Nom du paramètre.
 * @param value - Valeur du paramètre.
 * @returns URL mise à jour avec le paramètre appliqué.
 */
export const addReplaceParamToUrl = (url: string, param: string, value: string): string => {
```

   - Une phrase de résumé (impératif ou descriptif, cohérent dans le fichier).
   - `@param nom - description` pour chaque argument (y compris optionnels).
   - `@returns description` si la fonction renvoie une valeur (sinon omettre, ou `@returns void` seulement si utile).
3. **Ne pas committer** de secrets (`.env`, tokens).
4. **Contrôles** avant de pousser : `npm run check` (types, lint, i18n, tests).
   Toute nouvelle clé i18n s’ajoute dans les 4 locales ; pas de texte de repli `t(…) || "…"`.
5. **Démo locale** : `npm run serve:web`.

## Module `mcu-pin` (exemple de modularité)

```
src/editor/mcu-pin/
  index.ts              ← réexporte tout (importer depuis ici)
  types.ts              ← formes de données
  list-pins.ts          ← quelles broches existent
  port-connections.ts   ← quels fils sont branchés
  build-table.ts        ← snapshot
  query.ts              ← recherches
  watch.ts              ← cache + événements canvas
```

L’`Editor` ne fait que déléguer à `McuPinTableStore` : plus facile à lire et à tester.

## Module routeurs de fils

```
connection-router-ids.ts       ← ids + préférence utilisateur
connection-router-editable.ts  ← poignées de sommets (VertexSelection)
connection-router-preference.ts← factory createWireRouterInstance
connection-router.ts           ← Manhattan interactif + ponts (défaut)
```

## Documentation à jour

- [Architecture](architecture.md)
- [Copyleft / AGPL](COPYLEFT.md)
- [API broches MCU](mcu-pin-api.md)
- [API simulation hôte](simulation-api.md) (`pushSketch`, run/stop)
- [Référence API générée](api-reference.md) (`npm run docs`)
- [Routeurs de fils](wire-routers.md)
- [Démos vidéo](demo/README.md)
