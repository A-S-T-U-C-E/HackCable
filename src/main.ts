/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2021, Clément Grennerat
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Point d’entrée bibliothèque HackCable : montage UI, catalogue et éditeur.
 *
 * Responsabilités :
 * - Classe `HackCable` : façade et sous-API (`pins`, `project`, `userParts`, `events`)
 * - Injection du template UI, i18n, sync Fritzing
 * - Redimensionnement de la barre latérale catalogue
 *
 * @see docs/architecture.md
 * @see docs/MAINTENANCE.md
 */
import "./ui/css.styl"
import { Catalog } from "./panels/catalog";
import {
    reportCatalogBoot,
    type CatalogBootProgressCallback,
} from "./panels/catalog-boot";
import { Editor } from "./editor/editor";
import type { TFunction } from "i18next";
import { hcI18n } from "./ui/i18n/instance";
import { componentRegistry } from "./components";
import type { EditorLoadMode, EditorSaveData, ProjectLoadResult } from "./editor/editor";
import type { FritzingCategory } from "./panels/fritzing-categories";
import { syncFritzingCatalog } from "./panels/fritzing-sync";
import type { FritzingSyncProgress, FritzingSyncResult } from "./panels/fritzing-types";
import type { UserPartDefinition } from "./user-parts/types";
import { applyDocumentLocale, normalizeHackCableLanguage } from "./ui/i18n/languages";
import { HackCableEvents, PinsApi, ProjectApi, UserPartsApi } from "./api";

export { syncFritzingCatalog } from "./panels/fritzing-sync";
export type { FritzingSyncProgress, FritzingSyncResult } from "./panels/fritzing-types";
export type { CatalogBootProgress, CatalogBootProgressCallback } from "./panels/catalog-boot";
export { initHackCableI18n } from "./ui/i18n/i18n-loader";
export { hcI18n } from "./ui/i18n/instance";
export {
    HACKCABLE_LANGUAGES,
    normalizeHackCableLanguage,
    type HackCableLanguage,
} from "./ui/i18n/languages";
export { isMicrocontrollerBoard } from "./panels/component";
export type {
    McuBoardPinTable,
    McuPinConnectionTable,
    McuPinPeerConnection,
    McuPinStatus,
    McuPinTableChangeListener,
} from "./editor/mcu-pin";
export {
    buildVelxioVlx,
    buildWokwiDiagram,
    resolveWokwiElementTag,
} from "./editor/sim-circuit-export";
export type {
    SimCircuitExportResult,
    VelxioVlxPayload,
    WokwiDiagram,
    WokwiDiagramPart,
} from "./editor/sim-circuit-export";
export * from "./api";

import './jquery-ui-draggable';

export class HackCable {
    private readonly _root: HTMLElement;
    private readonly _catalog: Catalog;
    private readonly _editor: Editor;

    /** Événements typés (`project:loaded`, `userParts:changed`…). */
    readonly events = new HackCableEvents();
    /** Table des broches MCU. */
    readonly pins: PinsApi;
    /** Sauvegarde / chargement / ouverture de fichier projet. */
    readonly project: ProjectApi;
    /** Pièces Perso. */
    readonly userParts: UserPartsApi;

    /**
     * Monte HackCable dans le DOM ; préférer {@link HackCable.create} pour un boot progressif.
     * @param mountDiv - Conteneur d’accueil de l’UI HackCable.
     * @param _language - Code langue (réservé ; i18n doit être initialisé avant).
     * @param options - `deferCatalogBuild` retarde la construction du catalogue.
     */
    constructor(
        mountDiv: HTMLElement,
        _language: string = "fr_fr",
        options?: { deferCatalogBuild?: boolean },
    ) {
        if (!hcI18n.isInitialized) {
            throw new Error(
                "HackCable: appelez d'abord await initHackCableI18n(lang) (voir web/index.ts)."
            );
        }

        // create() a déjà rafraîchi les maps ; sinon on le fait ici.
        if (!options?.deferCatalogBuild) {
            componentRegistry.refresh();
        }

        // Webpack native HTML exports the fragment as the module itself; html-loader used .default.
        const uiTemplate = require('./ui/ui.html') as string | { default: string };
        mountDiv.innerHTML = typeof uiTemplate === 'string' ? uiTemplate : uiTemplate.default;
        mountDiv.classList.add("hackCable-root");
        this._root = mountDiv;

        // Éditeur d’abord : le workspace (drop) est prêt pendant le montage du catalogue.
        this._editor = new Editor();
        this._catalog = new Catalog(this, { deferBuild: options?.deferCatalogBuild === true, root: mountDiv });

        this.pins = new PinsApi(this._editor);
        this.project = new ProjectApi(this._editor, this._catalog, this.events);
        this.userParts = new UserPartsApi(this._catalog, this.events);
        this.setupResizer();
    }

    /**
     * Monte HackCable et charge le catalogue par lots avec progression.
     * @param mountDiv - Conteneur d’accueil de l’UI HackCable.
     * @param language - Code langue (ex. `fr_fr`).
     * @param onProgress - Callback de progression du boot catalogue.
     * @returns Instance HackCable prête à l’emploi.
     */
    static async create(
        mountDiv: HTMLElement,
        language: string = "fr_fr",
        onProgress?: CatalogBootProgressCallback,
    ): Promise<HackCable> {
        reportCatalogBoot(onProgress, "maps", 0, 1);
        componentRegistry.refresh();
        reportCatalogBoot(onProgress, "maps", 1, 1);

        const hackCable = new HackCable(mountDiv, language, { deferCatalogBuild: true });
        await hackCable._catalog.buildAsync(onProgress);
        return hackCable;
    }

    /**
     * Change la langue UI, reconstruit le catalogue et met à jour le document.
     * @param language - Code langue cible (ex. `en_us`).
     * @returns Fonction de traduction (`t`).
     */
    public async changeLanguage(language: string): Promise<TFunction> {
        const code = normalizeHackCableLanguage(language) ?? "fr_fr";
        await hcI18n.changeLanguage(code);
        componentRegistry.refresh();
        await this._catalog.rebuildFromLocaleAsync();
        applyDocumentLocale(code);
        this.events.emit("language:changed", { language: code });
        return hcI18n.t.bind(hcI18n);
    }

    /** Code langue actif (ex. `fr_fr`). */
    public getLanguage(): string {
        return hcI18n.language;
    }

    /**
     * Synchronise le catalogue Fritzing depuis GitHub et reconstruit le panneau.
     * @param onProgress - Progression de la sync Fritzing (index / intégration).
     * @param onCatalogProgress - Progression du rebuild catalogue local.
     * @returns Statistiques de la synchronisation (ajouts, mises à jour, etc.).
     */
    public async updateFritzingCatalog(
        onProgress?: (progress: FritzingSyncProgress) => void,
        onCatalogProgress?: CatalogBootProgressCallback,
    ): Promise<FritzingSyncResult> {
        const result = await syncFritzingCatalog(onProgress);
        componentRegistry.refresh();
        await this._catalog.rebuildFromCatalogAsync(onCatalogProgress);
        return result;
    }

    /** Ouvre le catalogue sur une catégorie (ex. `User` / Perso). */
    public revealCatalogCategory(category: FritzingCategory): void {
        this._catalog.revealCategory(category);
    }

    private setupResizer() {
        const resizerCanvas = this._root.querySelector<HTMLElement>('.resizerCanvas');
        const sideBar = this._root.querySelector<HTMLElement>('.hackCable-sideBar');

        if (!resizerCanvas || !sideBar) return;

        let isResizing = false;
        let startX = 0;
        let startWidth = 0;

        const onMouseMove = (e: MouseEvent) => {
            if (!isResizing) return;
            if (sideBar.classList.contains('is-catalog-collapsed')) return;

            const newWidth = startWidth + (e.clientX - startX);
            if (newWidth >= 220) {
                sideBar.style.width = `${newWidth}px`;
            }
            e.preventDefault();
        };

        const onMouseUp = () => {
            if (!isResizing) return;
            isResizing = false;
            document.body.classList.remove('resizing');
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };

        resizerCanvas.addEventListener('mousedown', (e) => {
            if (sideBar.classList.contains('is-catalog-collapsed')) return;
            isResizing = true;
            startX = e.clientX;
            startWidth = sideBar.offsetWidth;
            document.body.classList.add('resizing');
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });
    }

    /** Panneau catalogue (navigation, recherche, vignettes). */
    public get catalog() {
        return this._catalog;
    }
    /** Éditeur canvas Draw2D (figures, connexions, undo). */
    public get editor() {
        return this._editor;
    }

    // —— Méthodes historiques : délèguent aux sous-API ————————————————

    /** @see UserPartsApi.refreshCatalog */
    public refreshUserPartsCatalog(onCatalogProgress?: CatalogBootProgressCallback): Promise<void> {
        return this.userParts.refreshCatalog(onCatalogProgress);
    }
    /** @see UserPartsApi.setEditHandler */
    public setEditUserPartHandler(handler: ((part: UserPartDefinition) => void) | null): void {
        this.userParts.setEditHandler(handler);
    }
    /** @see UserPartsApi.requestEdit */
    public requestEditUserPart(part: UserPartDefinition): void {
        this.userParts.requestEdit(part);
    }

    /** @see ProjectApi.save */
    public saveProject(): EditorSaveData {
        return this.project.save();
    }
    /** @see ProjectApi.load */
    public loadProject(raw: unknown, mode: EditorLoadMode = "replace"): Promise<ProjectLoadResult> {
        return this.project.load(raw, mode);
    }

    /** @see PinsApi.table */
    public getMcuPinConnectionTable() {
        return this.pins.table();
    }
    /** @see PinsApi.board */
    public getMcuBoardPinTable(figureId: string) {
        return this.pins.board(figureId);
    }
    /** @see PinsApi.status */
    public getMcuPinStatus(figureId: string, pinKeyOrLabel: string) {
        return this.pins.status(figureId, pinKeyOrLabel);
    }
    /** @see PinsApi.isConnected */
    public isMcuPinConnected(figureId: string, pinKeyOrLabel: string) {
        return this.pins.isConnected(figureId, pinKeyOrLabel);
    }
    /** @see PinsApi.onChange */
    public onMcuPinTableChange(listener: Parameters<PinsApi["onChange"]>[0]) {
        return this.pins.onChange(listener);
    }
}
