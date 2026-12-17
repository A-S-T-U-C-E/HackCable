/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2021, Clément Grennerat
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Éditeur de schéma : sérialisation, zoom, undo/redo, API MCU.
 *
 * Responsabilités :
 * - Canvas draw2d (`Canvas`)
 * - Sauvegarde / chargement JSON (`EditorSaveData`)
 * - Délégation de la table des broches MCU à `mcu-pin/McuPinTableStore`
 */
import type { Port } from "draw2d-types";
import {
    componentRegistry,
    partRefToString,
    type CatalogComponentInfo,
    type PartRef,
} from "../components";
import {
    PROJECT_FORMAT_VERSION,
    parseProject,
    type EditorSaveData,
    type EmbeddedPart,
    type FigureData,
    type WiringData,
} from "../persistence/project-format";
import { Canvas } from "./canvas";
import { ComponentFigure } from "./component-figure";
import { addConnectionWireLabel } from "./connection-label";
import { setConnectionWireColor } from "./connection-color";
import { createWiringConnection, markConnectionUserRouted } from "./connection-router";
import {
    asMcuPinWatchCanvas,
    McuPinTableStore,
    type McuBoardPinTable,
    type McuPinConnectionTable,
    type McuPinStatus,
    type McuPinTableChangeListener,
} from "./mcu-pin";
import { buildVelxioVlx, buildWokwiDiagram } from "./sim-circuit-export";

export type { EditorSaveData } from "../persistence/project-format";

export type EditorLoadMode = "replace" | "append";

/** Figure du fichier dont la pièce est introuvable dans le catalogue courant. */
export type MissingPart = {
    figureId: string;
    part?: PartRef;
    componentId?: number;
};

export type ProjectLoadResult =
    | {
        ok: true;
        /** Figures effectivement posées sur le plan. */
        loadedFigures: number;
        missingParts: MissingPart[];
        /** Fils ignorés (extrémité absente ou broche inconnue). */
        droppedConnections: number;
        /** Pièces embarquées ajoutées au catalogue de l’onglet. */
        restoredParts: number;
        /** Version d’origine si le fichier a été migré. */
        migratedFrom: number | null;
    }
    | { ok: false; error: string };

export type {
    McuBoardPinTable,
    McuPinConnectionTable,
    McuPinPeerConnection,
    McuPinStatus,
    McuPinTableChangeListener,
} from "./mcu-pin";

interface Draw2dCommandStack {
    undo(): void;
    redo(): void;
    canUndo(): boolean;
    canRedo(): boolean;
    markSaveLocation?: () => void;
}

/** Délai max d’attente des pastilles chargées en asynchrone (SVG Fritzing distant). */
const PENDING_WIRE_TIMEOUT_MS = 30_000;

type PendingWire = { source: ComponentFigure; target: ComponentFigure; data: WiringData };

/** Figure dont les pastilles ne sont pas encore posées (géométrie en cours de chargement). */
function hasPendingPorts(figure: ComponentFigure): boolean {
    return figure.getHybridPorts().length === 0;
}

/** Nouvel id de figure (évite les collisions en mode « Ajouter »). */
function newFigureId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `fig-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export class Editor {
    private readonly _canvas: Canvas;
    private readonly mcuPins: McuPinTableStore;

    /** Crée l'éditeur, le canvas draw2d et le store de broches MCU. */
    constructor() {
        this._canvas = new Canvas("hackCable-canvas");
        this.mcuPins = new McuPinTableStore(asMcuPinWatchCanvas(this._canvas));
        this.mcuPins.startWatching();
    }

    private getCommandStack(): Draw2dCommandStack {
        return this._canvas.getCommandStack() as Draw2dCommandStack;
    }

    // —— API broches MCU (voir docs/mcu-pin-api.md) ————————————————

    /**
     * Table entretenue des broches MCU (Arduino, Raspberry, STM, PICAXE…).
     * @returns Snapshot courant ; source de vérité = état live du canvas.
     */
    public getMcuPinConnectionTable(): McuPinConnectionTable {
        return this.mcuPins.getTable();
    }

    /**
     * Retourne la table d'une carte MCU du plan.
     * @param figureId - Identifiant de l'instance figure.
     * @returns Table de la carte ou `undefined` si absente.
     */
    public getMcuBoardPinTable(figureId: string): McuBoardPinTable | undefined {
        return this.mcuPins.getBoard(figureId);
    }

    /**
     * Retourne le statut d'une broche MCU.
     * @param figureId - Identifiant de l'instance figure.
     * @param pinKeyOrLabel - Clé draw2d ou libellé humain (ex. `D13`).
     * @returns Statut de la broche ou `undefined`.
     */
    public getMcuPinStatus(figureId: string, pinKeyOrLabel: string): McuPinStatus | undefined {
        return this.mcuPins.getPinStatus(figureId, pinKeyOrLabel);
    }

    /**
     * Indique si une broche MCU est câblée.
     * @param figureId - Identifiant de l'instance figure.
     * @param pinKeyOrLabel - Clé draw2d ou libellé humain.
     * @returns `true` si au moins un fil est branché.
     */
    public isMcuPinConnected(figureId: string, pinKeyOrLabel: string): boolean {
        return this.mcuPins.isPinConnected(figureId, pinKeyOrLabel);
    }

    /**
     * Abonnement aux changements de câblage / figures MCU.
     * @param listener - Callback invoqué à chaque mise à jour de la table.
     * @returns Fonction de désabonnement.
     */
    public onMcuPinTableChange(listener: McuPinTableChangeListener): () => void {
        return this.mcuPins.subscribe(listener);
    }

    // —— Undo / redo ——————————————————————————————————————————————

    /** Annule la dernière commande si possible. */
    public undo(): void {
        if (this.canUndo()) this.getCommandStack().undo();
    }

    /** Rétablit la dernière commande annulée si possible. */
    public redo(): void {
        if (this.canRedo()) this.getCommandStack().redo();
    }

    /** @returns `true` si une commande peut être annulée. */
    public canUndo(): boolean {
        return Boolean(this.getCommandStack().canUndo?.());
    }

    /** @returns `true` si une commande peut être rétablie. */
    public canRedo(): boolean {
        return Boolean(this.getCommandStack().canRedo?.());
    }

    // —— Workspace ————————————————————————————————————————————————

    /**
     * Indique si le workspace ne contient aucun composant.
     * @returns `true` s'il n'y a aucune figure composant sur le plan.
     */
    public isWorkspaceEmpty(): boolean {
        return !this._canvas.getFigures().data.some(
            (figure: unknown) => figure instanceof ComponentFigure,
        );
    }

    /**
     * Exporte le schéma pour fichier `.hackcable` (format v2).
     * @returns Figures, fils et définitions des pièces non partagées (Perso).
     */
    public getEditorSaveData(): EditorSaveData {
        const data: EditorSaveData = { version: PROJECT_FORMAT_VERSION, figures: [], connections: [] };
        const embedded = new Map<string, EmbeddedPart>();

        this._canvas.getFigures().data.forEach((figure: unknown) => {
            if (!(figure instanceof ComponentFigure)) return;
            data.figures.push(figure.getFigureData());
            data.connections.push(...figure.getWiringData());
            const part = componentRegistry.embed(figure.getComponentInfo());
            if (part) embedded.set(partRefToString(part.part), part);
        });
        if (embedded.size > 0) data.embeddedParts = [...embedded.values()];
        return data;
    }

    /**
     * Exporte le schéma au format Wokwi `diagram.json`.
     * @see ./sim-circuit-export.ts
     */
    public exportWokwiDiagram(options?: { author?: string; editor?: string }) {
        return buildWokwiDiagram(this.getEditorSaveData(), options);
    }

    /**
     * Exporte le schéma au format projet Velxio (`.vlx`).
     * @see ./sim-circuit-export.ts
     */
    public exportVelxioVlx(options?: { name?: string }) {
        return buildVelxioVlx(this.getEditorSaveData(), options);
    }

    /**
     * Charge un projet (v1 migré à la volée, ou v2).
     * Les pièces Perso embarquées sont d’abord réinstallées dans l’onglet.
     * @param raw - JSON du fichier `.hackcable` (ou objet `EditorSaveData`).
     * @param mode - `replace` vide le plan ; `append` ajoute avec remap d'ids.
     * @returns Bilan du chargement (pièces manquantes, fils ignorés…), ou l’erreur de format.
     */
    public loadEditorSaveData(raw: unknown, mode: EditorLoadMode = "replace"): ProjectLoadResult {
        const parsed = parseProject(raw, (id) => {
            const info = componentRegistry.getById(id);
            return info ? componentRegistry.refOf(info) : undefined;
        });
        if (!parsed.ok) return parsed;

        const { data } = parsed;
        const restoredParts = componentRegistry.restoreEmbedded(data.embeddedParts ?? []);

        if (mode === "replace") this._canvas.clear();
        const idMap = mode === "replace" ? null : this.buildAppendIdMap(data);
        const report = this.importSaveData(data, idMap);

        this.getCommandStack().markSaveLocation?.();
        this.mcuPins.invalidate();
        return { ok: true, ...report, restoredParts, migratedFrom: parsed.migratedFrom };
    }

    private resolveFigurePart(figureData: FigureData): CatalogComponentInfo | undefined {
        if (figureData.part) return componentRegistry.resolve(figureData.part);
        return figureData.componentId === undefined
            ? undefined
            : componentRegistry.getById(figureData.componentId);
    }

    /**
     * Construit une map ancien figureId → nouvel id pour le mode append.
     */
    private buildAppendIdMap(data: EditorSaveData): Map<string, string> {
        const usedIds = new Set<string>();
        this._canvas.getFigures().data.forEach((figure: unknown) => {
            if (figure instanceof ComponentFigure) usedIds.add(figure.getId());
        });

        const idMap = new Map<string, string>();
        for (const figureData of data.figures) {
            let nextId = figureData.figureId;
            if (usedIds.has(nextId)) {
                do {
                    nextId = newFigureId();
                } while (usedIds.has(nextId));
            }
            idMap.set(figureData.figureId, nextId);
            usedIds.add(nextId);
        }
        return idMap;
    }

    /**
     * Importe figures puis connexions.
     * @param idMap - `null` = garder les ids du fichier ; sinon remap
     */
    private importSaveData(
        data: EditorSaveData,
        idMap: Map<string, string> | null,
    ): { loadedFigures: number; missingParts: MissingPart[]; droppedConnections: number } {
        const resolveId = (id: string) => idMap?.get(id) ?? id;
        const missingParts: MissingPart[] = [];
        let loadedFigures = 0;
        let droppedConnections = 0;

        for (const figureData of data.figures) {
            const componentInfo = this.resolveFigurePart(figureData);
            if (!componentInfo) {
                missingParts.push({
                    figureId: figureData.figureId,
                    ...(figureData.part ? { part: figureData.part } : {}),
                    ...(figureData.componentId !== undefined ? { componentId: figureData.componentId } : {}),
                });
                continue;
            }
            loadedFigures += 1;
            const figure = new ComponentFigure(componentInfo);
            figure.setId(resolveId(figureData.figureId));
            this._canvas.add(figure.setX(figureData.x).setY(figureData.y));
            if (typeof figureData.rotation === "number" && figureData.rotation !== 0) {
                figure.setRotationAngle(figureData.rotation);
            }
            if (typeof figureData.sketch === "string") {
                figure.setSketch(figureData.sketch);
            }
        }

        const pending: PendingWire[] = [];
        for (const connectionData of data.connections) {
            const source: ComponentFigure | undefined = this._canvas.getFigure(resolveId(connectionData.fromFigure));
            const target: ComponentFigure | undefined = this._canvas.getFigure(resolveId(connectionData.targetFigure));
            if (!source || !target) {
                droppedConnections += 1;
                continue;
            }
            if (this.connectWire(source, target, connectionData)) continue;
            if (hasPendingPorts(source) || hasPendingPorts(target)) {
                pending.push({ source, target, data: connectionData });
            } else {
                droppedConnections += 1;
            }
        }
        if (pending.length > 0) this.connectWhenPortsReady(pending);
        return { loadedFigures, missingParts, droppedConnections };
    }

    /**
     * Pose un fil entre deux figures si les deux pastilles existent.
     * @returns `false` si une pastille est introuvable.
     */
    private connectWire(source: ComponentFigure, target: ComponentFigure, data: WiringData): boolean {
        const sourcePort: Port | undefined = source.getPortByName(data.fromPortName);
        const targetPort: Port | undefined = target.getPortByName(data.targetPortName);
        if (!sourcePort || !targetPort) return false;

        const con = createWiringConnection();
        con.setSource(sourcePort);
        con.setTarget(targetPort);
        con.setVertices(data.svgPath);
        markConnectionUserRouted(con);
        if (data.color) setConnectionWireColor(con, data.color);
        this._canvas.add(con);
        if (data.label) {
            addConnectionWireLabel(con, data.label, { startEdit: false });
        }
        return true;
    }

    /**
     * Fils vers des pièces dont la géométrie arrive en asynchrone (SVG Fritzing) :
     * posés à l’événement `figure:ports`, abandonnés après {@link PENDING_WIRE_TIMEOUT_MS}.
     */
    private connectWhenPortsReady(pending: PendingWire[]): void {
        let remaining = pending;
        const stop = () => {
            this._canvas.off(onPortsReady);
            window.clearTimeout(timer);
            if (remaining.length > 0) {
                console.warn(`[HackCable] ${remaining.length} fil(s) non restauré(s) : pastilles introuvables.`);
            }
        };
        const onPortsReady = () => {
            remaining = remaining.filter((wire) => !this.connectWire(wire.source, wire.target, wire.data));
            if (remaining.length === 0) stop();
        };
        const timer = window.setTimeout(stop, PENDING_WIRE_TIMEOUT_MS);
        this._canvas.on("figure:ports", onPortsReady);
    }

    /** Instance canvas draw2d sous-jacente. */
    get canvas(): Canvas {
        return this._canvas;
    }

    /** Augmente le zoom du canvas. */
    public zoomIn(): void {
        this._canvas.zoomIn();
    }

    /** Diminue le zoom du canvas. */
    public zoomOut(): void {
        this._canvas.zoomOut();
    }

    /** Réinitialise le zoom à 100 %. */
    public zoomReset(): void {
        this._canvas.zoomReset();
    }

    /** Ajuste le zoom pour afficher toutes les figures. */
    public zoomToFit(): void {
        this._canvas.zoomToFit();
    }
}
