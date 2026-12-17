/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Format des projets `.hackcable` : types, validation, migration v1 → v2.
 *
 * v1 : `{ figures: [{ componentId, … }], connections }` — ids numériques runtime.
 * v2 : `version: 2`, chaque figure porte un `PartRef` stable ; les pièces
 *      utilisateur utilisées sont embarquées (`embeddedParts`).
 */
import { isPartRef, type PartRef } from "../components/part-ref";

export const PROJECT_FORMAT_VERSION = 2 as const;

export type FigureData = {
    /** Référence stable de la pièce (v2). */
    part?: PartRef;
    /** Id runtime au moment de la sauvegarde (v1, conservé pour les anciens lecteurs). */
    componentId?: number;
    figureId: string;
    x: number;
    y: number;
    rotation?: number;
    /** Sketch Arduino associé (cartes MCU uniquement). */
    sketch?: string;
};

export type WiringData = {
    svgPath: string;
    fromFigure: string;
    fromPortName: string;
    targetFigure: string;
    targetPortName: string;
    /** Texte du label sur le fil (optionnel). */
    label?: string;
    /** Couleur du fil `#rrggbb` (optionnel ; défaut bleu éditeur). */
    color?: string;
};

/** Définition de pièce embarquée (format propre à la source, ex. `UserPartDefinition`). */
export type EmbeddedPart = {
    part: PartRef;
    payload: unknown;
};

export type EditorSaveData = {
    version: typeof PROJECT_FORMAT_VERSION;
    figures: FigureData[];
    connections: WiringData[];
    embeddedParts?: EmbeddedPart[];
};

export type ProjectParseResult =
    | { ok: true; data: EditorSaveData; migratedFrom: number | null }
    | { ok: false; error: string };

/** Traduit un id runtime v1 en référence stable (registre courant). */
export type LegacyIdResolver = (componentId: number) => PartRef | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

function parseFigure(raw: unknown): FigureData | null {
    if (!isRecord(raw)) return null;
    const { part, componentId, figureId, x, y, rotation, sketch } = raw;
    if (typeof figureId !== "string" || !isFiniteNumber(x) || !isFiniteNumber(y)) return null;
    const hasPart = isPartRef(part);
    const hasId = isFiniteNumber(componentId);
    if (!hasPart && !hasId) return null;
    return {
        ...(hasPart ? { part: { source: part.source, key: part.key } } : {}),
        ...(hasId ? { componentId } : {}),
        figureId,
        x,
        y,
        ...(isFiniteNumber(rotation) ? { rotation } : {}),
        ...(typeof sketch === "string" ? { sketch } : {}),
    };
}

function parseWire(raw: unknown): WiringData | null {
    if (!isRecord(raw)) return null;
    const { svgPath, fromFigure, fromPortName, targetFigure, targetPortName, label, color } = raw;
    if (
        typeof fromFigure !== "string"
        || typeof fromPortName !== "string"
        || typeof targetFigure !== "string"
        || typeof targetPortName !== "string"
    ) {
        return null;
    }
    const colorHex = typeof color === "string" && /^#?[0-9a-fA-F]{3,8}$/.test(color.trim())
        ? (color.trim().startsWith("#") ? color.trim() : `#${color.trim()}`)
        : undefined;
    return {
        svgPath: svgPath as string,
        fromFigure,
        fromPortName,
        targetFigure,
        targetPortName,
        ...(typeof label === "string" && label ? { label } : {}),
        ...(colorHex ? { color: colorHex } : {}),
    };
}

function parseEmbedded(raw: unknown): EmbeddedPart | null {
    if (!isRecord(raw) || !isPartRef(raw.part)) return null;
    return { part: raw.part, payload: raw.payload };
}

function compact<T>(items: unknown, parse: (raw: unknown) => T | null): T[] {
    if (!Array.isArray(items)) return [];
    return items.map(parse).filter((item): item is T => item !== null);
}

/**
 * Indique si une valeur ressemble à un projet HackCable (toutes versions).
 * @param raw - JSON lu depuis un fichier.
 */
export function isProjectData(raw: unknown): boolean {
    return isRecord(raw) && Array.isArray(raw.figures) && Array.isArray(raw.connections);
}

/**
 * Valide un projet et le migre au format courant.
 * @param raw - JSON lu depuis un fichier ou une API hôte.
 * @param resolveLegacyId - Traduction des ids v1 ; les figures non résolues
 *   gardent leur `componentId` et seront signalées au chargement.
 */
export function parseProject(raw: unknown, resolveLegacyId: LegacyIdResolver): ProjectParseResult {
    if (!isProjectData(raw)) {
        return { ok: false, error: "Fichier projet HackCable invalide (figures / connections attendus)." };
    }
    const record = raw as Record<string, unknown>;
    const version = isFiniteNumber(record.version) ? record.version : 1;
    if (version > PROJECT_FORMAT_VERSION) {
        return {
            ok: false,
            error: `Projet au format v${version}, plus récent que cette version de HackCable (v${PROJECT_FORMAT_VERSION}).`,
        };
    }

    const figures = compact(record.figures, parseFigure).map((figure) => {
        if (figure.part || figure.componentId === undefined) return figure;
        const part = resolveLegacyId(figure.componentId);
        return part ? { ...figure, part } : figure;
    });

    const embeddedParts = compact(record.embeddedParts, parseEmbedded);
    return {
        ok: true,
        migratedFrom: version < PROJECT_FORMAT_VERSION ? version : null,
        data: {
            version: PROJECT_FORMAT_VERSION,
            figures,
            connections: compact(record.connections, parseWire),
            ...(embeddedParts.length > 0 ? { embeddedParts } : {}),
        },
    };
}
