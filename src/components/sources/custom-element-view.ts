/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Vue canvas d’un custom element exposant `pinInfo` (Wokwi, pièces utilisateur).
 */
import type { ElementPin } from "@wokwi/elements";
import { css } from "../../utils/dom";
import type { ComponentView, FigureHost } from "../component-source";
import { waitForShadowSvg } from "../preview";

type Size = { width: number; height: number };

/** Nombre de frames d’attente du rendu Lit avant de garder l’emprise des broches. */
const RENDER_WAIT_FRAMES = 12;

export class CustomElementView implements ComponentView {
    readonly interactiveInSimulation = true;
    readonly overlayHost: HTMLElement;

    /**
     * @param element - Custom element déjà configuré.
     * @param measure - Taille canvas du SVG rendu (mm Wokwi ou viewBox utilisateur).
     */
    constructor(
        readonly element: HTMLElement,
        private readonly measure: (svg: SVGElement) => Size,
    ) {
        css(element, { pointerEvents: "none" });
        this.overlayHost = document.createElement("div");
        this.overlayHost.className = "hackCable-wokwi-overlay";
        css(this.overlayHost, { pointerEvents: "none" });
        this.overlayHost.append(element);
    }

    mount(host: FigureHost): void {
        const pins = (this.element as { pinInfo?: ElementPin[] }).pinInfo ?? [];
        // Taille dès la création : sinon le hit-test draw2d reste trop petit pour déplacer.
        const { width, height } = sizeFromPins(pins);
        host.setSize(width, height);
        for (const pin of pins) {
            host.addPort({ unit: "px", name: pin.name, x: pin.x, y: pin.y });
        }
    }

    async onAdded(host: FigureHost): Promise<void> {
        const svg = await waitForShadowSvg(this.element, RENDER_WAIT_FRAMES);
        if (svg) {
            const { width, height } = this.measure(svg);
            if (width > 0 && height > 0) {
                host.setSize(width, height);
                css(this.element, { width, height });
            }
        }
        host.relayout();
    }
}

/** Emprise approximative d’après les broches (avant mesure du SVG). */
function sizeFromPins(pins: ElementPin[]): Size {
    if (pins.length === 0) return { width: 80, height: 80 };
    let maxX = 0;
    let maxY = 0;
    for (const pin of pins) {
        maxX = Math.max(maxX, Number(pin.x) || 0);
        maxY = Math.max(maxY, Number(pin.y) || 0);
    }
    return {
        width: Math.max(40, Math.ceil(maxX + 10)),
        height: Math.max(40, Math.ceil(maxY + 10)),
    };
}
