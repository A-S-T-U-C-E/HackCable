/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Feedback visuel pédagogique pour composants en faute (grillé, bloqué…).
 *
 * Responsabilités :
 * - Marquer / démarquer n’importe quel overlay (Wokwi / Fritzing / MCU)
 * - Variantes CSS : burned / stalled / blown / short / overload
 * - Flash optionnel (LED / RGB avant extinction)
 */

/** Classe racine (voir `src/ui/css.styl`). */
export const SIM_FAULT_CLASS = "hackCable-sim-fault";

/** Variantes de faute pédagogique. */
export type SimFaultKind = "burned" | "stalled" | "blown" | "short" | "overload";

export type SimFaultVisual = {
    kind: SimFaultKind;
    message: string;
    /** Bref allumage avant aspect « grillé » (LED / RGB). */
    flash?: boolean;
};

const KIND_CLASS: Record<SimFaultKind, string> = {
    burned: `${SIM_FAULT_CLASS}--burned`,
    stalled: `${SIM_FAULT_CLASS}--stalled`,
    blown: `${SIM_FAULT_CLASS}--blown`,
    short: `${SIM_FAULT_CLASS}--short`,
    overload: `${SIM_FAULT_CLASS}--overload`,
};

const ALL_KIND_CLASSES = Object.values(KIND_CLASS);

/** Durée du flash avant extinction (ms), alignée sur l’anim CSS. */
const BURN_FLASH_MS = 320;

const flashTimers = new WeakMap<HTMLElement, number>();

type OverlayLike = HTMLElement & {
    value?: unknown;
    brightness?: unknown;
    ledRed?: number;
    ledGreen?: number;
    ledBlue?: number;
    title?: string;
};

/**
 * Applique ou retire l’état visuel de faute sur un overlay composant.
 * @param el - Overlay HTML (custom element Wokwi, wrapper Fritzing, etc.).
 * @param fault - Descripteur de faute, ou `null` pour nettoyer.
 */
export function setComponentFaultVisual(
    el: OverlayLike,
    fault: SimFaultVisual | null,
): void {
    const prev = flashTimers.get(el);
    if (prev !== undefined) {
        window.clearTimeout(prev);
        flashTimers.delete(el);
    }

    if (!fault) {
        el.classList?.remove(SIM_FAULT_CLASS, ...ALL_KIND_CLASSES);
        el.removeAttribute?.("data-fault-kind");
        el.removeAttribute?.("data-fault-msg");
        el.removeAttribute?.("data-burn-msg");
        return;
    }

    const msg = fault.message.trim() || defaultMessage(fault.kind);
    el.classList?.add(SIM_FAULT_CLASS, KIND_CLASS[fault.kind]);
    for (const cls of ALL_KIND_CLASSES) {
        if (cls !== KIND_CLASS[fault.kind]) el.classList?.remove(cls);
    }
    el.title = msg;
    el.setAttribute?.("data-fault-kind", fault.kind);
    el.setAttribute?.("data-fault-msg", msg);
    if (fault.kind === "burned") {
        el.setAttribute?.("data-burn-msg", msg);
    }

    if (fault.kind === "burned" && fault.flash) {
        flashBurnChannels(el, true);
        const timer = window.setTimeout(() => {
            flashTimers.delete(el);
            if (!el.classList.contains(KIND_CLASS.burned)) return;
            flashBurnChannels(el, false);
        }, BURN_FLASH_MS);
        flashTimers.set(el, timer);
    } else if (fault.kind === "burned") {
        flashBurnChannels(el, false);
    }
}

/**
 * Raccourci LED : brûlage avec flash pédagogique.
 * @param el - Overlay LED.
 * @param burned - True = grillée.
 * @param message - Tooltip.
 * @param flash - Flash initial.
 */
export function setLedBurnedVisual(
    el: OverlayLike,
    burned: boolean,
    message?: string,
    flash = false,
): void {
    if (!burned) {
        setComponentFaultVisual(el, null);
        return;
    }
    setComponentFaultVisual(el, {
        kind: "burned",
        message: message?.trim() || "LED grillée",
        flash,
    });
}

function flashBurnChannels(el: OverlayLike, on: boolean): void {
    if ("value" in el || el.value !== undefined) {
        el.value = on;
        el.brightness = on ? 1 : 0;
    }
    if ("ledRed" in el || el.ledRed !== undefined) {
        el.ledRed = on ? 1 : 0;
        el.ledGreen = on ? 1 : 0;
        el.ledBlue = on ? 1 : 0;
    }
}

function defaultMessage(kind: SimFaultKind): string {
    switch (kind) {
        case "burned":
            return "Composant grillé";
        case "stalled":
            return "Composant bloqué / non alimenté";
        case "blown":
            return "Fusible grillé";
        case "short":
            return "Court-circuit";
        case "overload":
            return "Surcharge alimentation";
        default:
            return "Défaut simulation";
    }
}
