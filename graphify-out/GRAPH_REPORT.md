# Graph Report - HackCable  (2026-12-27)

## Corpus Check
- 151 files · ~100,917 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1386 nodes · 3022 edges · 75 communities (66 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f43545b9`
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
- [[_COMMUNITY_Community 17|Community 17]]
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
- [[_COMMUNITY_Community 56|Community 56]]
- [[_COMMUNITY_Community 58|Community 58]]
- [[_COMMUNITY_Community 59|Community 59]]
- [[_COMMUNITY_Community 61|Community 61]]
- [[_COMMUNITY_Community 62|Community 62]]
- [[_COMMUNITY_Community 63|Community 63]]
- [[_COMMUNITY_Community 65|Community 65]]
- [[_COMMUNITY_Community 66|Community 66]]
- [[_COMMUNITY_Community 67|Community 67]]
- [[_COMMUNITY_Community 68|Community 68]]
- [[_COMMUNITY_Community 69|Community 69]]
- [[_COMMUNITY_Community 70|Community 70]]
- [[_COMMUNITY_Community 71|Community 71]]
- [[_COMMUNITY_Community 73|Community 73]]
- [[_COMMUNITY_Community 75|Community 75]]
- [[_COMMUNITY_Community 76|Community 76]]
- [[_COMMUNITY_Community 78|Community 78]]
- [[_COMMUNITY_Community 79|Community 79]]

## God Nodes (most connected - your core abstractions)
1. `Catalog` - 46 edges
2. `ComponentFigure` - 40 edges
3. `Editor` - 40 edges
4. `Canvas` - 32 edges
5. `CatalogComponentInfo` - 31 edges
6. `mountWebDemoApp()` - 28 edges
7. `HackCable` - 27 edges
8. `UserPartDefinition` - 27 edges
9. `FritzingCategory` - 23 edges
10. `UserPartDraft` - 22 edges

## Surprising Connections (you probably didn't know these)
- `A11ySettings` --references--> `WireRouterId`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts
- `normalizeA11ySettings()` --calls--> `normalizeWireRouterId()`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts
- `parseA11yFromUrlParams()` --calls--> `normalizeWireRouterId()`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts
- `applyA11ySettings()` --calls--> `setPreferredWireRouterId()`  [EXTRACTED]
  web/a11y-settings.ts → src/editor/connection-router-ids.ts
- `collectEbPushConfig()` --calls--> `buildMcuPinConnectionTable()`  [EXTRACTED]
  web/eb-host.ts → src/editor/mcu-pin/build-table.ts

## Import Cycles
- 2-file cycle: `src/components/catalog-types.ts -> src/user-parts/to-catalog.ts -> src/components/catalog-types.ts`

## Communities (75 total, 9 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (17): ButtonOptions, createButton(), FileDropZone, FileDropZoneOptions, FloatingPanel, FloatingPanelOptions, PanelPosition, Modal (+9 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (51): Canvas, addFigureWithUndo(), applyMinimapPosition(), clampMinimapPosition(), cssVar(), defaultMinimapPosition(), drawConnections(), drawFigures() (+43 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (20): behaviorStep(), hint(), identityStep(), pinsStep(), renderChooseScreen(), renderImportScreen(), SVG_ERROR_KEYS, Translate (+12 more)

### Community 3 - "Community 3"
Cohesion: 0.26
Nodes (13): isFritzingComponent(), isWokwiComponent(), collectEbFilterFromFigures(), collectEbPushConfig(), ComponentMapFile, EbFilterSuggestion, EbPushConfigPayload, lookupEbComponentMap() (+5 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (26): applyLink(), BOARD_TO_WOKWI, buildMapping(), buildRuntimeJson(), CATALOG_CSV, __dirname, DOCS, emptyRow() (+18 more)

### Community 5 - "Community 5"
Cohesion: 0.10
Nodes (6): biomeBin, extra, forwarded, lintBin, require, HackCable

### Community 6 - "Community 6"
Cohesion: 0.21
Nodes (7): chooseInModal(), hcI18n, BootProgressHandle, phaseLabel(), showBootProgress(), askLoadMergeChoice(), LoadMergeChoice

### Community 7 - "Community 7"
Cohesion: 0.09
Nodes (42): getStoredFritzingComponents(), loadFritzingCatalog(), migrateBreadboardSvgUrl(), migrateFritzingPart(), saveFritzingCatalog(), buildFamilyCategoryMap(), FritzingCategoryMaps, decodeHtml() (+34 more)

### Community 8 - "Community 8"
Cohesion: 0.14
Nodes (14): findMcuPinStatus(), indexMcuPinConnectionTable(), isMcuPinConnectedInTable(), McuBoardPinTable, McuPinConnectionTable, McuPinDescriptor, McuPinPeerConnection, McuPinStatus (+6 more)

### Community 9 - "Community 9"
Cohesion: 0.15
Nodes (23): OnChange, refreshA11yPanelI18n(), setupA11yPanel(), t(), A11Y_FONTS, A11yLabelMode, A11yTextAlign, A11yUiTheme (+15 more)

### Community 11 - "Community 11"
Cohesion: 0.08
Nodes (25): devDependencies, @babel/core, babel-loader, @babel/polyfill, @babel/preset-env, @babel/preset-typescript, @biomejs/biome, buffer (+17 more)

### Community 12 - "Community 12"
Cohesion: 0.16
Nodes (4): tr(), Catalog, categoryDomId(), FritzingCategory

### Community 13 - "Community 13"
Cohesion: 0.17
Nodes (12): UserPartsApi, UserPartsCatalogHost, clearLegacyLocalStorage(), deleteUserPartDefinition(), exportUserPartJson(), importAndSaveUserPart(), loadUserPartDefinitions(), readStore() (+4 more)

### Community 14 - "Community 14"
Cohesion: 0.17
Nodes (25): isMinimapVisible(), setMinimapVisible(), setupAboutPanel(), mountWebDemoApp(), paintBeforeHeavyWork(), getButtonLabelEl(), refreshUndoRedoButtons(), setButtonLabelText() (+17 more)

### Community 15 - "Community 15"
Cohesion: 0.13
Nodes (24): BOARD_ID_PREFIX, BOARD_KIND_BY_KEY, buildVelxioVlx(), buildWokwiDiagram(), defaultSketchForBoard(), mapFigures(), MappedPart, metadataIdFromWokwiType() (+16 more)

### Community 16 - "Community 16"
Cohesion: 0.10
Nodes (19): compilerOptions, allowSyntheticDefaultImports, declaration, declarationDir, esModuleInterop, lib, module, moduleResolution (+11 more)

### Community 17 - "Community 17"
Cohesion: 0.09
Nodes (23): HackCableEventMap, HackCableEvents, LoadModeChooser, ProjectApi, ProjectCatalogHost, ProjectOpenOutcome, isPartRef(), EditorLoadMode (+15 more)

### Community 18 - "Community 18"
Cohesion: 0.12
Nodes (16): useSimpleNumberKeys, files, ignoreUnknown, includes, formatter, enabled, indentStyle, indentWidth (+8 more)

### Community 19 - "Community 19"
Cohesion: 0.13
Nodes (23): CatalogUserPartsHost, setCatalogAutoCollapsePreference(), writeAutoCollapsePreference(), CATEGORY_I18N_KEYS, CATEGORY_ORDER, categoryFromFamily(), categoryFromFzpPath(), categoryFromTaxonomy() (+15 more)

### Community 20 - "Community 20"
Cohesion: 0.21
Nodes (16): cleanSignature(), collectClassMembers(), collectExports(), EMPTY_DOC, extractBalanced(), findMatchingParen(), jsDocBefore(), listTsFiles() (+8 more)

### Community 21 - "Community 21"
Cohesion: 0.22
Nodes (8): coronaForDiameter(), HybridDraw2dPort, syncFigurePortHitTargets(), wireHybridPort(), fritzingPortDiameter(), rotationAwareAntSelectionPolicy, SelectableFigure, SelectionBox

### Community 22 - "Community 22"
Cohesion: 0.06
Nodes (52): deleteFigureWithUndo(), buildContextActions(), CTX_SHORTCUTS, CtxAction, isResistorFigure(), promptResistorValue(), Removable, resolveRemovable() (+44 more)

### Community 24 - "Community 24"
Cohesion: 0.14
Nodes (13): author, bugs, url, description, exports, files, homepage, keywords (+5 more)

### Community 25 - "Community 25"
Cohesion: 0.11
Nodes (18): scripts, build:library, build:type-declarations, build:web-app, check:all, check:translations, compare:components-blocks, dev (+10 more)

### Community 26 - "Community 26"
Cohesion: 0.13
Nodes (21): ConnLike, createEditableRouter(), Draw2dRouterClass, editableRouterCache, RoutingMeta, VertexList, withVertexEditing(), getPreferredWireRouterId() (+13 more)

### Community 27 - "Community 27"
Cohesion: 0.14
Nodes (13): Canvas, Corona, Figure, HeadlessCanvas, HybridPort, InputPort, OutputPort, Port (+5 more)

### Community 28 - "Community 28"
Cohesion: 0.32
Nodes (9): applyLocaleResourceBundles(), Bundle, initHackCableI18n(), LOCALE_ALIASES, applyDocumentLocale(), htmlLangFor(), isRtlLanguage(), LANGUAGE_ALIASES (+1 more)

### Community 29 - "Community 29"
Cohesion: 0.17
Nodes (12): baseKey(), candidateKeys(), filterFritzingDuplicatesOfWokwi(), isFritzingDuplicateOfWokwi(), keysForWokwi(), matchesKey(), NOISE_TOKENS, normalizeCatalogKey() (+4 more)

### Community 30 - "Community 30"
Cohesion: 0.13
Nodes (14): [1.1.0] — 2026-09-27, [2.0.0] — 2026-12-27, Ajouté, Brancher dans electroBlockly, Ce que la simulation sait déjà faire (rappel), Changelog, Confort d’édition, Documentation — 27 décembre 2026 (+6 more)

### Community 31 - "Community 31"
Cohesion: 0.36
Nodes (9): HackCableLanguage, A11ySettings, writeA11yToUrlParams(), DemoOptionsState, parseBoolParam(), parseUrlDemoOptions(), shortLangCode(), UrlDemoOptions (+1 more)

### Community 32 - "Community 32"
Cohesion: 0.23
Nodes (6): CatalogBootPhase, CatalogBootProgress, CatalogBootProgressCallback, catalogBootRatio(), reportCatalogBoot(), yieldToBrowser()

### Community 34 - "Community 34"
Cohesion: 0.24
Nodes (11): ledPartInput(), defaultCategoryForKind(), isUserPartKind(), USER_PART_FORMAT_VERSION, parsePins(), resolvePinName(), resolveUserPartPinName(), slugifyType() (+3 more)

### Community 35 - "Community 35"
Cohesion: 0.40
Nodes (5): [1.0.0] — 2026-09-25, Ajouté, Breaking, Modifié, Retiré

### Community 36 - "Community 36"
Cohesion: 0.19
Nodes (7): WizardStep, defaultAttrsForKind(), defaultPinsForKind(), UserPartDraft, UserPartKind, UserPartPin, UserPartValidationResult

### Community 38 - "Community 38"
Cohesion: 0.10
Nodes (19): categories, correctness, suspicious, env, browser, es2022, ignorePatterns, plugins (+11 more)

### Community 39 - "Community 39"
Cohesion: 0.33
Nodes (6): dependencies, draw2d, i18next, jquery, jquery-ui, @wokwi/elements

### Community 40 - "Community 40"
Cohesion: 0.20
Nodes (10): CI / GitHub Pages, Deux couches, Documentation, Démo vidéo, HackCable, Licence, Objectifs, Origine (projet amont) (+2 more)

### Community 41 - "Community 41"
Cohesion: 0.13
Nodes (17): args, CACHE_DIR, CSV_PATH, __dirname, DOCS, fetchCoreFzpIndex(), fetchFritzingRows(), FRITZING_CACHE (+9 more)

### Community 42 - "Community 42"
Cohesion: 0.25
Nodes (8): Algorithmes de tracé des fils, Autres algorithmes, Famille Manhattan, Implémentation, Pourquoi plusieurs options semblent identiques, Pourquoi ça paraît souvent identique dans HackCable, Recommandations d’usage, Édition des fils (par défaut)

### Community 43 - "Community 43"
Cohesion: 0.06
Nodes (47): CatalogComponentInfo, ComponentType, PartSource, WokwiClass, WokwiComponent, WokwiComponentInfo, ComponentSourceAdapter, ComponentView (+39 more)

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
Cohesion: 0.25
Nodes (8): Architecture HackCable (aperçu), Catalogue : registre et sources, Composants UI (`src/ui/components/`), Façade et sous-API (`src/api/`), Flux câblage, Licence, Persistance, Simulation

### Community 48 - "Community 48"
Cohesion: 0.40
Nodes (5): Attribution, Copyleft HackCable (AGPL-3.0-or-later), Obligations pratiques, Pourquoi AGPL (et plus seulement GPL) ?, Texte juridique

### Community 49 - "Community 49"
Cohesion: 0.40
Nodes (5): API publique, API table des broches MCU, Cartes concernées, Forme des données, Implémentation (fichiers)

### Community 51 - "Community 51"
Cohesion: 0.40
Nodes (4): CopyWebpackPlugin, HtmlWebpackPlugin, path, webpack

### Community 52 - "Community 52"
Cohesion: 0.36
Nodes (8): downloadBlob(), downloadDataUrl(), downloadJsonFile(), downloadText(), triggerDownload(), buildHackCableExportFilename(), buildHackCableSaveFilename(), formatSyncProgress()

### Community 53 - "Community 53"
Cohesion: 0.67
Nodes (3): Contenu, Générer, Référence API générée

### Community 54 - "Community 54"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 56 - "Community 56"
Cohesion: 0.13
Nodes (15): canvasSizeFromInches(), applyPortRotationOnly(), CoordinatePortLocator, fritzingDisplaySize(), fritzingDisplaySizeFromInches(), PercentPortLocator, SizedParent, localPortPoint() (+7 more)

### Community 58 - "Community 58"
Cohesion: 0.11
Nodes (13): boards, dBoard, dHc, dKey, dLabel, fullDupes, fullMap, lines (+5 more)

### Community 59 - "Community 59"
Cohesion: 0.12
Nodes (16): addConnectionWireLabel(), ConnLike, eachChildFigure(), getConnectionWireLabel(), getConnectionWireLabelText(), LabelLike, removeConnectionWireLabel(), createWiringConnection() (+8 more)

### Community 61 - "Community 61"
Cohesion: 0.21
Nodes (14): bestHackMatch(), CSV_PATH, __dirname, DOCS, hackCableMcus(), loadBoardProfiles(), main(), normalize() (+6 more)

### Community 63 - "Community 63"
Cohesion: 0.26
Nodes (7): defaultSvgForKind(), escapeXml(), measureUserPartSvgSize(), NormalizedUserSvg, normalizeUserPartSvg(), parseSvgLength(), readViewBox()

### Community 65 - "Community 65"
Cohesion: 0.26
Nodes (4): CreatorContext, ImportSelection, t(), UserPartCreatorDialog

### Community 66 - "Community 66"
Cohesion: 0.20
Nodes (8): __dirname, flatten(), loadLocale(), locales, localesDir, reference, unknownKeys, verbose

### Community 68 - "Community 68"
Cohesion: 0.22
Nodes (8): API TypeScript, Exemple LED, Format JSON (v1), Les 7 profils MVP, Objectif, Pièces utilisateur (créateur type Kablix / Electra), Suite, Utilisation (démo web)

### Community 69 - "Community 69"
Cohesion: 0.25
Nodes (7): Actions recommandées (côté blocs uniquement), Cartes Blockly sans équivalent fiable dans HackCable, Concordance HackCable ↔ blocs / cartes (µcBlockly), Correspondances cartes (alias / fuzzy ≥ 0.7), Correspondances faibles (à valider), MCU HackCable sans boardId Blockly dédié, Périphériques Wokwi ↔ blocs / keywords (indicatif)

### Community 70 - "Community 70"
Cohesion: 0.25
Nodes (7): Analyse doublons — mapping-composants-cartes.csv, board_id (cartes), id_hackcable, label_filtre (périphériques), Périphériques liés (aperçu), software_key, Verdict

### Community 71 - "Community 71"
Cohesion: 0.26
Nodes (11): buildMcuPinConnectionTable(), buildOneBoardTable(), listFromLivePorts(), listMcuPinDescriptors(), collectPeerConnections(), ConnectionLike, dedupePeers(), peerFromConnection() (+3 more)

### Community 73 - "Community 73"
Cohesion: 0.33
Nodes (5): Colonnes CSV, electroBlockly (plugin), Fichiers, Flux, Mapping HackCable ↔ eBlockly

### Community 75 - "Community 75"
Cohesion: 0.21
Nodes (15): allocateUserPartId(), toUserPartCatalogEntry(), makeUserPartClass(), listUserPartKinds(), USER_PART_KIND_META, UserPartKindMeta, UserPartParamField, componentTypeForKind() (+7 more)

### Community 76 - "Community 76"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, rootDir, extends, include

### Community 78 - "Community 78"
Cohesion: 0.18
Nodes (11): overrides, css-select, css-what, domutils, htmlparser2, parse5, postcss-selector-parser, semver (+3 more)

## Knowledge Gaps
- **370 isolated node(s):** `$schema`, `plugins`, `browser`, `es2022`, `correctness` (+365 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ComponentFigure` connect `Community 10` to `Community 1`, `Community 3`, `Community 71`, `Community 43`, `Community 14`, `Community 15`, `Community 19`, `Community 21`, `Community 22`, `Community 59`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Why does `Editor` connect `Community 23` to `Community 1`, `Community 5`, `Community 8`, `Community 12`, `Community 14`, `Community 15`, `Community 17`, `Community 50`, `Community 19`, `Community 59`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `hcI18n` connect `Community 6` to `Community 1`, `Community 2`, `Community 9`, `Community 14`, `Community 15`, `Community 52`, `Community 28`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **What connects `$schema`, `plugins`, `browser` to the rest of the system?**
  _370 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.061495457721872815 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05034199726402189 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.1032258064516129 - nodes in this community are weakly interconnected._