# Architecture HackCable (aperçu)

HackCable est la **couche application** (éditeur draw2d + UI). Le **noyau de simulation** vit dans le dépôt voisin [LibreCircuit](https://github.com/A-S-T-U-C-E/LibreCircuit) (`librecircuit`).

```
LibreCircuit (npm: librecircuit)
        │
        ▼
┌─────────────────────────────────────────────┐
│  HackCable (cette appli)                    │
│  web/  → HackCable.create() + UI toolbar    │
│  src/main.ts — catalogue + editor + bridge  │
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

## Simulation AVR

1. **Socle (LibreCircuit)** — `EmulatorManager`, `AVRRunner`, HEX via LibrEduc (`compileToHex`) **ou** injecté (`loadBoardHex`), snapshots GPIO
2. **Bridge (HackCable)** — `SimulationBridge` : GPIO/ADC → overlays Wokwi sur le canvas draw2d (détail ci-dessous)
3. **API hôte** — `pushSketch` / `runSimulation` / … (voir [simulation-api.md](simulation-api.md))
4. **UI démo** — Compiler / Exécuter / Pause / Pas / Stop ; panneau Broches

### Structure du bridge (`src/emulator/bridge/`)

| Fichier | Rôle |
| --- | --- |
| `mcu-drive.ts` | `McuDrive` : seule porte vers un runner (AVR ou RP2040) — niveaux, entrées, ADC, bus I²C / SPI |
| `binding.ts` | Contrat `DeviceBinding` (attach / detach / onPinChange / poll / reset), `BindingStore`, `PersistentDeviceState` |
| `adapters.ts` | Une entrée par clé Wokwi (+ profils Perso) → crée ou complète la liaison |
| `collect.ts` | Parcourt la table MCU (résistances traversées) et appelle les adaptateurs |
| `devices/*.ts` | Familles : sorties, entrées, I²C, SPI, capteurs temporisés, multi-broches |
| `faults.ts` / `netlist.ts` / `wheel-control.ts` | Défauts pédagogiques, netlist LibreCircuit, réglage molette |

`SimulationBridge` ne fait qu’orchestrer : reconstruire au recâblage, router `onGpio` / `onRpGpio` vers les liaisons de la carte, appeler `poll()` toutes les 50 ms. Ajouter un composant = une classe dans `devices/` + une ligne dans `adapters.ts`.

L’image microSD et l’heure DS1307 vivent dans `PersistentDeviceState` : elles survivent au recâblage et au stop / run.

**Compile offline / flash carte** : pas dans LibreCircuit ni HackCable — rôle de **BDuino** desktop (arduino-cli). L’hôte peut aussi injecter un HEX.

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
| `hc.simulation` | Cartes, sketchs, `compileAll`, `loadFirmwareFile` (cible et format choisis), run / pause / pas, série, sondes, microSD |
| `hc.pins` | Table des broches MCU, statut, `onChange`, schéma et netlist (type de pièce = clé stable) |
| `hc.project` | `save`, `load(raw, mode)`, `openText(text, chooseMode)` → `invalidJson` / `invalidShape` / `cancelled` / `loaded` |
| `hc.userParts` | Liste, `save`, `import`, `remove`, `export`, éditeur branché par l’hôte |
| `hc.events` | `simulation:state`, `firmware:loaded`, `project:loaded`, `userParts:changed`, `language:changed` |

Les méthodes historiques (`runSimulation`, `pushSketch`, `getMcuPinConnectionTable`…) restent et délèguent. `emulatorManager` / `simulationBridge` restent exposés pour le bas niveau (worker).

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
LibreCircuit est sous la même licence (dépôt séparé).
