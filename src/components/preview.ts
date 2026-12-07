/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Helpers partagés de rendu : attente du SVG Lit, vignettes catalogue.
 */
import { scaleToCatalogPreview } from "../editor/canvas-scale";

type Size = { width: number; height: number };

/**
 * Attend que le custom element Lit ait rendu son `<svg>` (shadow DOM).
 * @param element - Élément Wokwi ou pièce utilisateur.
 * @param maxFrames - Nombre maximal de frames d’attente.
 * @returns Le SVG rendu, ou `null` s’il n’apparaît pas.
 */
export async function waitForShadowSvg(element: HTMLElement, maxFrames = 20): Promise<SVGElement | null> {
    const lit = element as HTMLElement & { updateComplete?: Promise<unknown> };
    try {
        if (lit.updateComplete) await lit.updateComplete;
    } catch {
        // Élément non Lit ou rendu déjà fait.
    }
    for (let frame = 0; frame < maxFrames; frame += 1) {
        const svg = element.shadowRoot?.querySelector("svg");
        if (svg) return svg;
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return null;
}

/**
 * Dimensionne un nœud de vignette catalogue à l’échelle de la liste.
 * @returns Facteur d’échelle appliqué au contenu.
 */
export function applyCatalogPreviewSize(node: HTMLElement, width: number, height: number): { scale: number } {
    const scaled = scaleToCatalogPreview(width, height);
    node.style.width = `${scaled.width}px`;
    node.style.height = `${scaled.height}px`;
    node.style.display = "block";
    node.style.margin = "0 auto";
    node.style.overflow = "hidden";
    node.style.position = "relative";
    return { scale: scaled.scale };
}

/**
 * Vignette d’un custom element (Wokwi / pièce utilisateur) : mesure réelle puis mise à l’échelle.
 * @param element - Élément à afficher (non interactif).
 * @param measure - Mesure du SVG rendu, propre à la source.
 */
export function createCustomElementPreview(
    element: HTMLElement,
    measure: (svg: SVGElement) => Size,
): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = "hackCable-catalog-preview";
    wrapper.appendChild(element);
    void fitCustomElementPreview(wrapper, element, measure);
    return wrapper;
}

async function fitCustomElementPreview(
    wrapper: HTMLElement,
    element: HTMLElement,
    measure: (svg: SVGElement) => Size,
): Promise<void> {
    const svg = await waitForShadowSvg(element);
    let { width, height } = svg ? measure(svg) : { width: 0, height: 0 };
    if (!(width > 0) || !(height > 0)) {
        const rect = element.getBoundingClientRect();
        width = rect.width || 100;
        height = rect.height || 100;
    }
    const { scale } = applyCatalogPreviewSize(wrapper, width, height);
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    element.style.maxWidth = "none";
    element.style.display = "block";
    element.style.transformOrigin = "top left";
    element.style.transform = scale === 1 ? "none" : `scale(${scale})`;
    element.style.pointerEvents = "none";
}
