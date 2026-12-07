/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Bridge HackCable ↔ electroBlockly (board, pins, filtre blocs).
 *
 * Responsabilités :
 * - Détecter l’iframe eBlockly (`?host=electroBlockly`)
 * - Résoudre MCU / périphériques via `eb-component-map.json`
 * - Pousser config (carte + broches + suggestions de filtre keywords)
 * - Demander / recevoir le code généré par eBlockly
 */
import {
    isFritzingComponent,
    isWokwiComponent,
    type CatalogComponentInfo,
} from "../src/panels/component";
import type { ComponentFigure } from "../src/editor/component-figure";
import { buildMcuPinConnectionTable } from "../src/editor/mcu-pin";
import componentMap from "../src/eb-component-map.json";

/** Query flag set by electroBlockly on `/plugins/hackcable/?host=electroBlockly`. */
export const EB_HOST_QUERY = "host";
export const EB_HOST_VALUE = "electroBlockly";

/** HackCable → eBlockly: apply board + connected pins (+ optional keyword filter). */
export const EB_HACKCABLE_PUSH_CONFIG = "eb-hackcable-push-config";

/** HackCable → eBlockly: ask for current generated code. */
export const EB_HACKCABLE_REQUEST_CODE = "eb-hackcable-request-code";

/** eBlockly → HackCable: generated sketch. */
export const EB_PLUGIN_SET_CODE = "eb-plugin-set-code";

type MapEntry = {
    kind?: string;
    boardIds?: string[];
    packId?: string;
    keywords?: string[];
    blockTypes?: string[];
    label?: string;
    softwareKey?: string;
    source?: string;
    id?: string;
};

type ComponentMapFile = {
    byWokwiId?: Record<string, MapEntry>;
    byWokwiKey?: Record<string, MapEntry>;
    byFritzingId?: Record<string, MapEntry>;
    byFritzingModuleId?: Record<string, MapEntry>;
};

const MAP = componentMap as ComponentMapFile;

/**
 * Whether this page is embedded by electroBlockly (iframe + host query).
 * @returns True only inside the electroBlockly plugin iframe.
 */
export function isElectroBlocklyHostContext(): boolean {
    try {
        if (window.self === window.top) {
            return false;
        }
    } catch {
        /* cross-origin top ⇒ embedded, still require host query */
    }
    try {
        const host = new URLSearchParams(window.location.search).get(EB_HOST_QUERY);
        return host === EB_HOST_VALUE;
    } catch {
        return false;
    }
}

/**
 * Lookup catalogue entry in the generated HackCable ↔ eBlockly map.
 * @param info - Catalogue component.
 * @returns Map entry or null.
 */
export function lookupEbComponentMap(info: CatalogComponentInfo): MapEntry | null {
    if (isWokwiComponent(info)) {
        const byId = MAP.byWokwiId?.[String(info.id)];
        if (byId) return byId;
        /* Fallback: ServoElement → servo / LEDElement → led */
        const className = info.clasz?.name ?? "";
        const softKey = className.replace(/Element$/i, "");
        const camel = softKey.charAt(0).toLowerCase() + softKey.slice(1);
        if (camel && MAP.byWokwiKey?.[camel]) {
            return MAP.byWokwiKey[camel];
        }
    }
    if (isFritzingComponent(info)) {
        const byId = MAP.byFritzingId?.[String(info.id)];
        if (byId) return byId;
        const moduleId = info.moduleId ?? "";
        if (moduleId && MAP.byFritzingModuleId?.[moduleId]) {
            return MAP.byFritzingModuleId[moduleId];
        }
    }
    return null;
}

/**
 * Map a HackCable MCU catalogue entry to a µcBlockly / eBlockly board id.
 * Prefers `eb-component-map.json`, then legacy name heuristics.
 * @param info - Catalogue component.
 * @returns Board profile id or null when unknown.
 */
export function mapComponentToEbBoardId(info: CatalogComponentInfo): string | null {
    const mapped = lookupEbComponentMap(info);
    if (mapped?.kind === "board" && mapped.boardIds?.length) {
        return mapped.boardIds[0];
    }
    if (mapped?.boardIds?.length) {
        return mapped.boardIds[0];
    }

    if (isWokwiComponent(info)) {
        const name = (info.clasz?.name ?? "").toLowerCase();
        if (name.includes("mega")) return "arduino_mega";
        if (name.includes("nano") && name.includes("rp2040")) return "pi-pico";
        if (name.includes("nano")) return "arduino_nano";
        if (name.includes("esp32")) return "esp32-devkit-c";
        if (name.includes("franzininho")) return "franzininho_DIY";
        if (name.includes("uno") || name.includes("arduino")) return "arduino_uno";
        switch (info.id) {
            case 0: return "arduino_uno";
            case 26: return "arduino_mega";
            case 27: return "arduino_nano";
            case 28: return "esp32-devkit-c";
            case 29: return "franzininho_DIY";
            case 30: return "pi-pico";
            default: break;
        }
    }
    if (isFritzingComponent(info)) {
        const blob = `${info.name} ${info.moduleId ?? ""} ${info.family ?? ""}`.toLowerCase();
        if (blob.includes("mega")) return "arduino_mega";
        if (blob.includes("nano")) return "arduino_nano";
        if (blob.includes("esp32")) return "esp32-devkit-c";
        if (blob.includes("franzininho")) return "franzininho_DIY";
        if (blob.includes("uno")) return "arduino_uno";
        if (blob.includes("pico") || blob.includes("rp2040")) return "pi-pico";
    }
    return null;
}

export type EbFilterSuggestion = {
    label: string;
    keywords: string[];
    packId: string;
    blockTypes: string[];
};

/**
 * Resolve eBlockly filter suggestion for a catalogue component (peripheral).
 * @param info - Catalogue component.
 * @returns Suggestion or null when unmapped / board-only.
 */
export function resolveEbFilterSuggestion(
    info: CatalogComponentInfo,
): EbFilterSuggestion | null {
    const mapped = lookupEbComponentMap(info);
    if (!mapped || mapped.kind === "board") {
        return null;
    }
    const keywords = (mapped.keywords || [])
        .map((k) => String(k).toLowerCase().trim())
        .filter(Boolean);
    if (!keywords.length && !mapped.packId) {
        return null;
    }
    return {
        label: mapped.label || info.name || mapped.packId || "composant",
        keywords,
        packId: mapped.packId || "",
        blockTypes: mapped.blockTypes || [],
    };
}

/**
 * Collect unique filter suggestions from canvas figures (non-MCU peripherals).
 * @param figures - All figures on the canvas.
 * @returns Deduped suggestions + flat keyword union.
 */
export function collectEbFilterFromFigures(figures: ComponentFigure[]): {
    keywords: string[];
    suggestions: EbFilterSuggestion[];
} {
    /** @type {Map<string, EbFilterSuggestion>} */
    const byKey = new Map();
    const kwSet = new Set<string>();
    for (const figure of figures) {
        const info = figure.getComponentInfo();
        if (mapComponentToEbBoardId(info)) {
            continue;
        }
        const suggestion = resolveEbFilterSuggestion(info);
        if (!suggestion) {
            continue;
        }
        const key =
            suggestion.packId ||
            suggestion.keywords.slice().sort().join("|") ||
            suggestion.label;
        if (!byKey.has(key)) {
            byKey.set(key, suggestion);
        }
        for (const kw of suggestion.keywords) {
            kwSet.add(kw);
        }
    }
    return {
        keywords: [...kwSet],
        suggestions: [...byKey.values()],
    };
}

/** Power / non-GPIO names (Wokwi uses suffixes like `GND.1`, `GND.2`). */
const POWER_PIN_RE =
    /^(GND|VCC|5V|3V3|3\.3V|VIN|IOREF|RESET|AREF|NC|AGND|USB|VBUS|VSYS|3V)(\.|$)/i;

/**
 * Normalize a HackCable pin label/key to a Blockly dropdown value.
 * @param pinLabel - Human label (e.g. `D13`, `GND.1`, `A4.2`).
 * @param pinKey - Draw2d / Wokwi key.
 * @returns Blockly pin id or null when not an I/O pin.
 */
export function normalizePinForBlockly(pinLabel: string, pinKey: string): string | null {
    const raw = (pinLabel || pinKey || "").trim();
    if (!raw || POWER_PIN_RE.test(raw)) return null;

    const dMatch = /^D(\d+)$/i.exec(raw);
    if (dMatch) return dMatch[1];

    /* Wokwi Uno dual A4/A5 pads: `A4.2` / `A5.2` → A4 / A5. */
    const aMatch = /^(A\d+)(?:\.\d+)?$/i.exec(raw);
    if (aMatch) return aMatch[1].toUpperCase();

    if (/^\d+$/.test(raw)) return raw;

    const gpio = /^(?:GPIO|GP|IO)(\d+)$/i.exec(raw);
    if (gpio) return gpio[1];

    /* Fritzing connector ids only — never strip `GND.1` → `1`. */
    if (/^connector\d+$/i.test(raw)) {
        return null;
    }

    return null;
}

export type EbPushConfigPayload = {
    boardId: string;
    boardName: string;
    figureId: string;
    connectedPins: string[];
    /** Union of keywords from peripherals on the canvas (for Filtrer). */
    keywords: string[];
    /** One entry per distinct peripheral family (UI proposal). */
    filterSuggestions: EbFilterSuggestion[];
};

/**
 * Collect board id + connected GPIO pins (+ peripheral filters) for a MCU figure.
 * @param figure - MCU on the canvas.
 * @param allFigures - Optional full canvas figures for peripheral keyword scan.
 * @returns Payload or null when board cannot be mapped.
 */
export function collectEbPushConfig(
    figure: ComponentFigure,
    allFigures?: ComponentFigure[],
): EbPushConfigPayload | null {
    const info = figure.getComponentInfo();
    const boardId = mapComponentToEbBoardId(info);
    if (!boardId) return null;

    const table = buildMcuPinConnectionTable([figure]);
    const board = table[0];
    const connectedPins: string[] = [];
    const seen = new Set<string>();
    for (const pin of board?.pins ?? []) {
        if (!pin.connected) continue;
        const normalized = normalizePinForBlockly(pin.pinLabel, pin.pinKey);
        if (!normalized || seen.has(normalized)) continue;
        seen.add(normalized);
        connectedPins.push(normalized);
    }
    connectedPins.sort((a, b) => {
        const na = Number.parseInt(a.replace(/\D/g, ""), 10);
        const nb = Number.parseInt(b.replace(/\D/g, ""), 10);
        if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
        return a.localeCompare(b, undefined, { numeric: true });
    });

    const peers = allFigures ?? [figure];
    const { keywords, suggestions } = collectEbFilterFromFigures(peers);

    return {
        boardId,
        boardName: info.name,
        figureId: String(figure.getId()),
        connectedPins,
        keywords,
        filterSuggestions: suggestions,
    };
}

/**
 * Post board + pins (+ keyword filter suggestions) to the electroBlockly parent.
 * @param payload - Config collected from a MCU figure.
 */
export function postConfigToElectroBlockly(payload: EbPushConfigPayload): void {
    if (!isElectroBlocklyHostContext() || !window.parent || window.parent === window) {
        throw new Error("electroBlockly host unavailable");
    }
    window.parent.postMessage(
        {
            source: "hackcable",
            type: EB_HACKCABLE_PUSH_CONFIG,
            boardId: payload.boardId,
            boardName: payload.boardName,
            figureId: payload.figureId,
            connectedPins: payload.connectedPins,
            keywords: payload.keywords,
            filterSuggestions: payload.filterSuggestions,
        },
        window.location.origin,
    );
}

/**
 * Ask electroBlockly for the current generated sketch.
 * @param figureId - Optional MCU target for the reply.
 */
export function requestCodeFromElectroBlockly(figureId?: string): void {
    if (!isElectroBlocklyHostContext() || !window.parent || window.parent === window) {
        return;
    }
    window.parent.postMessage(
        {
            source: "hackcable",
            type: EB_HACKCABLE_REQUEST_CODE,
            figureId: figureId ?? null,
        },
        window.location.origin,
    );
}
