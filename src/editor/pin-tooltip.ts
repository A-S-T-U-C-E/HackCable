/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Infobulle du nom de broche au survol d’une pastille (toutes sources).
 */

/** Pastille draw2d : position absolue (coordonnées canvas) et canvas parent. */
export type TooltipPort = {
    getAbsoluteX(): number;
    getAbsoluteY(): number;
    getCanvas?: () => { fromCanvasToDocumentCoordinate(x: number, y: number): { x: number; y: number } } | null;
};

let bubble: HTMLElement | undefined;

function ensureBubble(): HTMLElement {
    if (bubble?.isConnected) return bubble;
    bubble = document.createElement("div");
    bubble.className = "hackCable-pin-tooltip";
    bubble.setAttribute("role", "tooltip");
    bubble.hidden = true;
    document.body.append(bubble);
    return bubble;
}

/**
 * Affiche le nom de la broche juste au-dessus de la pastille.
 * @param port - Pastille survolée.
 * @param label - Nom affiché.
 */
export function showPinTooltip(port: TooltipPort, label: string): void {
    const canvas = port.getCanvas?.();
    if (!canvas || !label) return;
    const { x, y } = canvas.fromCanvasToDocumentCoordinate(port.getAbsoluteX(), port.getAbsoluteY());
    const el = ensureBubble();
    el.textContent = label;
    el.style.left = `${x - window.scrollX}px`;
    el.style.top = `${y - window.scrollY}px`;
    el.hidden = false;
}

export function hidePinTooltip(): void {
    if (bubble) bubble.hidden = true;
}
