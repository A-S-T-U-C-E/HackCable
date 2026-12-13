# Architecture HackCable (aperçu)

HackCable est un **éditeur de câblage** (draw2d + UI). Sur `main`, il n’embarque pas de simulation : le moteur LibreCircuit, le bridge GPIO et l’UI Compiler / Exécuter vivent sur la branche `feature/simulation`.

```
┌─────────────────────────────────────────────┐
│  HackCable (cette appli)                    │
│  web/  → HackCable.create() + UI toolbar    │
│  src/main.ts — catalogue + editor + API     │
└───────┬─────────────────────┬───────────────┘
        │                     │
┌───────▼────────┐   ┌────────▼───────────────┐
│ panels/        │   │ editor/                │
│ catalogue      │   │ canvas, figures, fils  │
│ Wokwi/Fritzing │   │ mcu-pin/, routers…     │
│ user-parts/    │   │                        │
│ (créateur JSON)│   │                        │
└────────────────┘   └────────────────────────┘

Pièces utilisateur (profs) : contrat JSON + 7 profils — voir [user-parts.md](user-parts.md).
        │
        ▼
   eBlockly / hôtes (dépendance sur HackCable)
```

## Flux câblage

1. L’utilisateur tire un fil entre deux pastilles (ports draw2d).
2. `createWiringConnection()` pose un `draw2d.Connection` + routeur.
3. Sur `connect` / `disconnect`, `McuPinTableStore` invalide son cache.
4. Un logiciel tiers appelle `hackCable.getMcuPinConnectionTable()`.

## Simulation

Pas sur `main`. Pour faire tourner un schéma : exporter vers Wokwi (`diagram.json`) ou Velxio (`.vlx`) depuis la barre d’outils, ou utiliser la branche `feature/simulation`.

## Catalogue : registre et sources

`src/components/` isole tout ce qui dépend de l’origine d’une pièce :

| Fichier | Rôle |
| --- | --- |
| `catalog-types.ts` | Types `WokwiComponentInfo` / `FritzingComponentInfo` / `UserComponentInfo`, gardes par `source` |
| `part-ref.ts` | `PartRef = { source, key }` — identité stable (Wokwi : clé i18n, Fritzing : `moduleId`, Perso : `type`) |
| `component-source.ts` | Contrat `ComponentSourceAdapter` + `ComponentView` / `FigureHost` |
| `sources/*-source.ts` | Un adaptateur par source (liste, broches, rendu, aperçu, embarquement) |
| `registry.ts` | `componentRegistry` : index par id runtime et par `PartRef`, délègue à l’adaptateur |

Ajouter une source = écrire un adaptateur et l’inscrire dans `sources/index.ts`. `ComponentFigure` ne connaît que `ComponentView` (taille, pastilles px ou %, relayout).

## Persistance

`hackCable.saveProject()` / `hackCable.loadProject(raw, mode)` (format dans `src/persistence/project-format.ts`) :

```jsonc
{
  "version": 2,
  "figures": [{ "part": { "source": "wokwi", "key": "led" }, "componentId": 0, "figureId": "…", "x": 0, "y": 0 }],
  "connections": [{ "fromFigure": "…", "fromPortName": "A", "targetFigure": "…", "targetPortName": "13", "svgPath": [] }],
  "embeddedParts": [{ "part": { "source": "user", "key": "custom-…" }, "payload": { /* UserPartDefinition */ } }]
}
```

- **v1** (sans `version`, `componentId` seul) : migré au chargement via le registre.
- **Pièces Perso** utilisées : embarquées ; réinstallées si absentes (la version locale gagne).
- **Bilan** `ProjectLoadResult` : `missingParts`, `droppedConnections`, `restoredParts`, `migratedFrom`. Les fils vers des pièces à géométrie asynchrone (Fritzing) sont posés à l’événement `figure:ports`.

Fichier utilisateur : extension `.hackcable` (JSON).

## Façade et sous-API (`src/api/`)

| Accès | Rôle |
| --- | --- |
| `hc.pins` | Table des broches MCU, statut, `onChange` |
| `hc.project` | `save`, `load(raw, mode)`, `openText(text, chooseMode)` → `invalidJson` / `invalidShape` / `cancelled` / `loaded` |
| `hc.userParts` | Liste, `save`, `import`, `remove`, `export`, éditeur branché par l’hôte |
| `hc.events` | `project:loaded`, `userParts:changed`, `language:changed` |

Les méthodes historiques (`saveProject`, `getMcuPinConnectionTable`…) restent et délèguent.

Les recherches DOM passent par la racine de l’instance (`mountDiv`, ou `canvas.root`). Seul l’id `hackCable-canvas` reste global (contrainte draw2d) : une instance par page.

i18n : instance dédiée `hcI18n` (exportée), initialisée par `initHackCableI18n` ; l’i18next global de l’hôte n’est pas touché.

## Composants UI (`src/ui/components/`)

| Composant | Rôle |
| --- | --- |
| `Modal` / `chooseInModal` | Modale avec focus piégé, Échap / fond pour fermer, restauration du focus |
| `FloatingPanel` | Panneau non modal déplaçable (moniteur série, broches, oscillo) |
| `FileDropZone` | Zone glisser-déposer + sélecteur de fichier |
| `Wizard` | Étapes avec barre de progression et validation avant « Suivant » |
| `createButton` | Bouton aux classes `hackCable-load-merge-btn[--primary]` |

Chaque composant reçoit un `classPrefix` : les styles existants de `web/css/main.styl` s’appliquent sans changement.

Créateur Perso : modèle `UserPartDraft` (`src/user-parts/draft.ts`, sans DOM, testé), lecture d’image `fileToSvgMarkup` (`svg-file.ts`), écrans dans `web/user-part-creator/` (`steps.ts`, `pin-editor-canvas.ts`), orchestration dans `web/user-part-creator.ts`.

## Licence

AGPL-3.0-or-later — voir `LICENSE`, `NOTICE` et [COPYLEFT.md](COPYLEFT.md).
