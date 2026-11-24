# Graph Report - HackCable  (2026-11-12)

## Corpus Check
- 99 files · ~95,234 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1073 nodes · 2328 edges · 60 communities (53 shown, 7 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `83c48fae`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 12|Community 12]]
- [[_COMMUNITY_Community 13|Community 13]]
- [[_COMMUNITY_Community 14|Community 14]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 16|Community 16]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 19|Community 19]]
- [[_COMMUNITY_Community 20|Community 20]]
- [[_COMMUNITY_Community 21|Community 21]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 23|Community 23]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 27|Community 27]]
- [[_COMMUNITY_Community 28|Community 28]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]
- [[_COMMUNITY_Community 45|Community 45]]
- [[_COMMUNITY_Community 46|Community 46]]
- [[_COMMUNITY_Community 47|Community 47]]
- [[_COMMUNITY_Community 48|Community 48]]
- [[_COMMUNITY_Community 49|Community 49]]
- [[_COMMUNITY_Community 50|Community 50]]
- [[_COMMUNITY_Community 51|Community 51]]
- [[_COMMUNITY_Community 52|Community 52]]
- [[_COMMUNITY_Community 53|Community 53]]
- [[_COMMUNITY_Community 54|Community 54]]
- [[_COMMUNITY_Community 55|Community 55]]
- [[_COMMUNITY_Community 59|Community 59]]

## God Nodes (most connected - your core abstractions)
1. `SimulationBridge` - 90 edges
2. `HackCable` - 51 edges
3. `ComponentFigure` - 49 edges
4. `Catalog` - 45 edges
5. `Editor` - 36 edges
6. `Canvas` - 32 edges
7. `mountWebDemoApp()` - 27 edges
8. `isWokwiComponent()` - 26 edges
9. `tr()` - 18 edges
10. `isMicrocontrollerBoard()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `setupMinimapToggle()` --calls--> `isMinimapVisible()`  [EXTRACTED]
  web/demo-handlers.ts → src/editor/canvas-minimap.ts
- `A11ySettings` --references--> `WireRouterId`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts
- `normalizeA11ySettings()` --calls--> `normalizeWireRouterId()`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts
- `parseA11yFromUrlParams()` --calls--> `normalizeWireRouterId()`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts
- `applyA11ySettings()` --calls--> `setPreferredWireRouterId()`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts

## Import Cycles
- None detected.

## Communities (60 total, 7 thin omitted)

### Community 1 - "Community 1"
Cohesion: 0.15
Nodes (21): applyMinimapPosition(), clampMinimapPosition(), cssVar(), defaultMinimapPosition(), drawConnections(), drawFigures(), drawViewport(), MinimapPosition (+13 more)

### Community 2 - "Community 2"
Cohesion: 0.21
Nodes (4): isPinDrivenHigh(), isPinDrivenLow(), portByName(), readKeypadPressed()

### Community 3 - "Community 3"
Cohesion: 0.18
Nodes (14): chopTrailingNonDigits(), extractConnectorPins(), fallbackInchesFromViewBox(), findConnectorElement(), findGraphicsChild(), FritzingConnectorRef, fritzingConvertToInches(), getElementCenterFromAttributes() (+6 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (36): AnalogInBinding, biaxialCoilFromPort(), contactPeerFigureIds(), Dht22Binding, DigitalInBinding, DigitalOutBinding, dipIndexFromPort(), HcSr04Binding (+28 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (9): biomeBin, extra, forwarded, lintBin, require, HackCable, levelClass(), pinChip() (+1 more)

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (31): isMinimapVisible(), EditorSaveData, getButtonLabelEl(), refreshUndoRedoButtons(), setButtonLabelText(), setupCatalogUrlSync(), setupSimulation(), setupUndoRedo() (+23 more)

### Community 7 - "Community 7"
Cohesion: 0.08
Nodes (49): getStoredFritzingComponents(), loadFritzingCatalog(), migrateBreadboardSvgUrl(), migrateFritzingPart(), saveFritzingCatalog(), buildFamilyCategoryMap(), CATEGORY_I18N_KEYS, CATEGORY_ORDER (+41 more)

### Community 8 - "Community 8"
Cohesion: 0.06
Nodes (35): getConnectionWireLabelText(), Draw2dCommandStack, Editor, EditorLoadMode, newFigureId(), buildMcuPinConnectionTable(), buildOneBoardTable(), listFromCatalog() (+27 more)

### Community 9 - "Community 9"
Cohesion: 0.16
Nodes (20): OnChange, refreshA11yPanelI18n(), t(), A11Y_FONTS, A11yLabelMode, A11yTextAlign, A11yUiTheme, applyA11ySettings() (+12 more)

### Community 10 - "Community 10"
Cohesion: 0.13
Nodes (3): ComponentFigure, CatalogComponentInfo, WokwiComponentInfo

### Community 11 - "Community 11"
Cohesion: 0.09
Nodes (22): devDependencies, @babel/core, babel-loader, @babel/polyfill, @babel/preset-env, @babel/preset-typescript, @biomejs/biome, buffer (+14 more)

### Community 12 - "Community 12"
Cohesion: 0.05
Nodes (43): scaleToCatalogPreview(), tr(), CatalogBootPhase, CatalogBootProgressCallback, catalogBootRatio(), reportCatalogBoot(), yieldToBrowser(), Catalog (+35 more)

### Community 13 - "Community 13"
Cohesion: 0.24
Nodes (7): canvasSizeFromInches(), applyPortRotationOnly(), CoordinatePortLocator, fritzingDisplaySize(), fritzingDisplaySizeFromInches(), PercentPortLocator, SizedParent

### Community 14 - "Community 14"
Cohesion: 0.15
Nodes (19): setMinimapVisible(), CatalogBootProgress, setCatalogAutoCollapsePreference(), setupA11yPanel(), readA11ySettings(), writeA11ySettings(), setupAboutPanel(), mountWebDemoApp() (+11 more)

### Community 15 - "Community 15"
Cohesion: 0.18
Nodes (18): BOARD_ID_PREFIX, BOARD_KIND_BY_CLASS, buildVelxioVlx(), buildWokwiDiagram(), defaultSketchForBoard(), mapFigures(), MappedPart, metadataIdFromWokwiType() (+10 more)

### Community 16 - "Community 16"
Cohesion: 0.10
Nodes (19): compilerOptions, allowSyntheticDefaultImports, declaration, declarationDir, esModuleInterop, lib, module, moduleResolution (+11 more)

### Community 18 - "Community 18"
Cohesion: 0.12
Nodes (16): useSimpleNumberKeys, files, ignoreUnknown, includes, formatter, enabled, indentStyle, indentWidth (+8 more)

### Community 19 - "Community 19"
Cohesion: 0.20
Nodes (10): coronaForDiameter(), FigureData, HybridDraw2dPort, syncFigurePortHitTargets(), wireHybridPort(), WiringData, fritzingPortDiameter(), rotationAwareAntSelectionPolicy (+2 more)

### Community 20 - "Community 20"
Cohesion: 0.21
Nodes (16): cleanSignature(), collectClassMembers(), collectExports(), EMPTY_DOC, extractBalanced(), findMatchingParen(), jsDocBefore(), listTsFiles() (+8 more)

### Community 22 - "Community 22"
Cohesion: 0.05
Nodes (59): deleteFigureWithUndo(), buildContextActions(), CTX_SHORTCUTS, CtxAction, isResistorFigure(), promptResistorValue(), Removable, resolveRemovable() (+51 more)

### Community 23 - "Community 23"
Cohesion: 0.15
Nodes (10): ALL_KIND_CLASSES, defaultMessage(), flashBurnChannels(), flashTimers, KIND_CLASS, OverlayLike, setComponentFaultVisual(), setLedBurnedVisual() (+2 more)

### Community 24 - "Community 24"
Cohesion: 0.12
Nodes (15): author, bugs, url, description, exports, files, homepage, keywords (+7 more)

### Community 25 - "Community 25"
Cohesion: 0.12
Nodes (16): scripts, build:librecircuit, build:src, build:types, build:web, docs, docs:watch, lint (+8 more)

### Community 26 - "Community 26"
Cohesion: 0.13
Nodes (21): ConnLike, createEditableRouter(), Draw2dRouterClass, editableRouterCache, RoutingMeta, VertexList, withVertexEditing(), getPreferredWireRouterId() (+13 more)

### Community 27 - "Community 27"
Cohesion: 0.14
Nodes (13): Canvas, Corona, Figure, HeadlessCanvas, HybridPort, InputPort, OutputPort, Port (+5 more)

### Community 28 - "Community 28"
Cohesion: 0.28
Nodes (10): applyLocaleResourceBundles(), Bundle, initHackCableI18n(), LOCALE_ALIASES, applyDocumentLocale(), HACKCABLE_LANGUAGES, htmlLangFor(), isRtlLanguage() (+2 more)

### Community 29 - "Community 29"
Cohesion: 0.41
Nodes (9): createButton(), setupCanvasZoomToolbar(), ZoomAction, clampZoom(), getFiguresContentBounds(), zoomInCanvas(), zoomOutCanvas(), zoomResetCanvas() (+1 more)

### Community 30 - "Community 30"
Cohesion: 0.17
Nodes (11): [1.0.0] — 2026-09-25, [1.1.0] — 2026-09-27, Ajouté, Ajouté, Ajouté, Breaking, Changelog, Modifié (+3 more)

### Community 31 - "Community 31"
Cohesion: 0.36
Nodes (9): HackCableLanguage, A11ySettings, writeA11yToUrlParams(), DemoOptionsState, parseBoolParam(), parseUrlDemoOptions(), shortLangCode(), UrlDemoOptions (+1 more)

### Community 32 - "Community 32"
Cohesion: 0.27
Nodes (7): hackCablePanningPolicy, hasActivePortDrag(), isWireDragInProgress(), PanningCanvas, createWiringConnection(), connectionsPolicy, VertexDragConnectionPolicy

### Community 34 - "Community 34"
Cohesion: 0.43
Nodes (6): applyHackCableCompileUrl(), hasSameOriginCompileProxy(), resolveHackCableCompileUrl(), isElectroBlocklyHostContext(), postConfigToElectroBlockly(), requestCodeFromElectroBlockly()

### Community 35 - "Community 35"
Cohesion: 0.26
Nodes (4): applySvgDisplaySize(), buildConnectorRefs(), FritzingComponentInfo, css()

### Community 36 - "Community 36"
Cohesion: 0.22
Nodes (9): Accès bas niveau, API simulation (hôte externe), Envoi rapide (cas nominal), Multi-cartes, Méthodes, Offline / BDuino (HEX déjà compilé), Options `pushSketch`, Prérequis (+1 more)

### Community 37 - "Community 37"
Cohesion: 0.20
Nodes (10): getCanvasLogicalBounds(), getEditorViewport(), getViewportClientSize(), getViewportState(), isAltWheelModifier(), scrollViewportToCanvasCenter(), setupViewportAltHorizontalScroll(), setViewportScroll() (+2 more)

### Community 38 - "Community 38"
Cohesion: 0.36
Nodes (7): localPortPoint(), nearestEdgeDirection(), PORT_DIR, PortLike, resolvePortConnectionDirection(), rotatePortDirection(), SizedParent

### Community 39 - "Community 39"
Cohesion: 0.22
Nodes (9): dependencies, avr8js, draw2d, i18next, intel-hex, jquery, jquery-ui, librecircuit (+1 more)

### Community 40 - "Community 40"
Cohesion: 0.22
Nodes (9): Couches (LibreCircuit → HackCable → eBlockly), Documentation, Démo vidéo, HackCable, Licence, Objectifs, Origine (projet amont), Structure du projet (+1 more)

### Community 41 - "Community 41"
Cohesion: 0.42
Nodes (8): __dirname, ensurePackageJsonPointsTo(), hackCableRoot, main(), readJson(), resolveLibreCircuitRoot(), runCommand(), runNpm()

### Community 42 - "Community 42"
Cohesion: 0.25
Nodes (8): Algorithmes de tracé des fils, Autres algorithmes, Famille Manhattan, Implémentation, Pourquoi plusieurs options semblent identiques, Pourquoi ça paraît souvent identique dans HackCable, Recommandations d’usage, Édition des fils (par défaut)

### Community 44 - "Community 44"
Cohesion: 0.29
Nodes (7): Documentation API, Documentation à jour, Guide de maintenance (néophyte), Module `mcu-pin` (exemple de modularité), Module routeurs de fils, Où chercher quoi, Règles simples

### Community 45 - "Community 45"
Cohesion: 0.38
Nodes (6): applyOne(), makeHeader(), META, stripExistingHeader(), targets, UPSTREAM

### Community 46 - "Community 46"
Cohesion: 0.33
Nodes (6): Composant sélectionné, Fichiers et historique, Fil sélectionné, Notes, Plan de travail (toujours disponibles), Raccourcis clavier

### Community 47 - "Community 47"
Cohesion: 0.40
Nodes (5): Architecture HackCable (aperçu), Flux câblage, Licence, Persistance, Simulation AVR

### Community 48 - "Community 48"
Cohesion: 0.40
Nodes (5): Attribution, Copyleft HackCable (AGPL-3.0-or-later), Obligations pratiques, Pourquoi AGPL (et plus seulement GPL) ?, Texte juridique

### Community 49 - "Community 49"
Cohesion: 0.40
Nodes (5): API publique, API table des broches MCU, Cartes concernées, Forme des données, Implémentation (fichiers)

### Community 50 - "Community 50"
Cohesion: 0.40
Nodes (3): addFigureWithUndo(), snapPointToCanvasGrid(), snapToCanvasGrid()

### Community 51 - "Community 51"
Cohesion: 0.40
Nodes (4): CopyWebpackPlugin, HtmlWebpackPlugin, path, webpack

### Community 53 - "Community 53"
Cohesion: 0.67
Nodes (3): Contenu, Générer, Référence API générée

### Community 54 - "Community 54"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **275 isolated node(s):** `$schema`, `ignoreUnknown`, `includes`, `enabled`, `indentStyle` (+270 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SimulationBridge` connect `Community 0` to `Community 2`, `Community 4`, `Community 5`, `Community 8`, `Community 15`, `Community 17`, `Community 23`, `Community 59`?**
  _High betweenness centrality (0.125) - this node is a cross-community bridge._
- **Why does `ComponentFigure` connect `Community 10` to `Community 1`, `Community 35`, `Community 4`, `Community 5`, `Community 6`, `Community 8`, `Community 12`, `Community 15`, `Community 19`, `Community 52`, `Community 22`, `Community 29`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Why does `HackCable` connect `Community 5` to `Community 0`, `Community 6`, `Community 7`, `Community 8`, `Community 12`, `Community 14`, `Community 15`, `Community 28`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **What connects `$schema`, `ignoreUnknown`, `includes` to the rest of the system?**
  _275 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.1076923076923077 - nodes in this community are weakly interconnected._
- **Should `Community 4` be split into smaller, more focused modules?**
  _Cohesion score 0.06538461538461539 - nodes in this community are weakly interconnected._
- **Should `Community 5` be split into smaller, more focused modules?**
  _Cohesion score 0.05851063829787234 - nodes in this community are weakly interconnected._