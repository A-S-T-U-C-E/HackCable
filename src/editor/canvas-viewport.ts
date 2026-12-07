/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Utilitaires viewport : scroll, zoom et bornes monde du canvas.
 *
 * Responsabilités :
 * - Conversions document ↔ canvas
 * - Scroll horizontal Alt+molette
 * - Helpers de centrage / bornes visibles
 */
import type { Canvas } from "./canvas";
import type { ContentBounds } from "./canvas-zoom";
import { CANVAS_WORLD_HEIGHT, CANVAS_WORLD_WIDTH } from "./canvas-scale";

export { CANVAS_WORLD_HEIGHT, CANVAS_WORLD_WIDTH } from "./canvas-scale";

const VIEWPORT_SELECTOR = ".hackCable-editor-viewport";

/**
 * Retourne l'élément viewport scrollable de l'éditeur.
 * @returns Élément `.hackCable-editor-viewport` ou `null` s'il est absent.
 */
export function getEditorViewport(root: ParentNode = document): HTMLElement | null {
    const viewport = root.querySelector(VIEWPORT_SELECTOR);
    return viewport instanceof HTMLElement ? viewport : null;
}

/**
 * Mesure la zone visible du viewport en pixels CSS.
 * @returns Largeur et hauteur client ; valeurs par défaut si le viewport est absent.
 */
export function getViewportClientSize(root: ParentNode = document): { width: number; height: number } {
    const viewport = getEditorViewport(root);
    if (viewport) {
        return { width: viewport.clientWidth, height: viewport.clientHeight };
    }
    return { width: 800, height: 600 };
}

export interface ViewportState {
    scrollLeft: number;
    scrollTop: number;
    zoom: number;
    clientWidth: number;
    clientHeight: number;
    viewX: number;
    viewY: number;
    viewWidth: number;
    viewHeight: number;
}

/**
 * Calcule l'état scroll/zoom et la zone logique draw2d visible dans le viewport.
 * @param canvas - Instance canvas draw2d.
 * @returns Scroll, zoom et rectangle de vue en coordonnées logiques.
 */
export function getViewportState(canvas: Canvas): ViewportState {
    const viewport = getEditorViewport(canvas.root);
    const zoom = canvas.getZoom();
    const scrollLeft = viewport?.scrollLeft ?? canvas.getScrollLeft();
    const scrollTop = viewport?.scrollTop ?? canvas.getScrollTop();
    const { width: clientWidth, height: clientHeight } = getViewportClientSize(canvas.root);

    return {
        scrollLeft,
        scrollTop,
        zoom,
        clientWidth,
        clientHeight,
        viewX: scrollLeft * zoom,
        viewY: scrollTop * zoom,
        viewWidth: clientWidth * zoom,
        viewHeight: clientHeight * zoom,
    };
}

/**
 * Retourne les bornes logiques du monde canvas (viewBox draw2d).
 * @param canvas - Instance canvas draw2d.
 * @returns Rectangle monde en coordonnées logiques.
 */
export function getCanvasLogicalBounds(canvas: Canvas): ContentBounds {
    const dim = canvas.getDimension();
    const width = typeof dim?.getWidth === "function" ? dim.getWidth() : Number(dim?.w ?? dim?.width ?? CANVAS_WORLD_WIDTH);
    const height = typeof dim?.getHeight === "function" ? dim.getHeight() : Number(dim?.h ?? dim?.height ?? CANVAS_WORLD_HEIGHT);
    // WheelZoomPolicy : monde logique = taille initiale (viewBox fixe), pas × zoom.
    return {
        x: 0,
        y: 0,
        width: Math.max(1, width),
        height: Math.max(1, height),
    };
}

/**
 * Positionne le scroll du viewport (avec clamp aux limites).
 * @param canvas - Instance canvas draw2d.
 * @param scrollLeft - Défilement horizontal en pixels CSS.
 * @param scrollTop - Défilement vertical en pixels CSS.
 */
export function setViewportScroll(canvas: Canvas, scrollLeft: number, scrollTop: number): void {
    const viewport = getEditorViewport(canvas.root);
    if (!viewport) {
        canvas.setScrollLeft(Math.max(0, scrollLeft));
        canvas.setScrollTop(Math.max(0, scrollTop));
        return;
    }

    const maxLeft = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    const maxTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    canvas.setScrollLeft(Math.min(maxLeft, Math.max(0, scrollLeft)));
    canvas.setScrollTop(Math.min(maxTop, Math.max(0, scrollTop)));
}

/**
 * Centre le viewport sur un point logique du canvas.
 * @param canvas - Instance canvas draw2d.
 * @param centerX - Abscisse logique du centre cible.
 * @param centerY - Ordonnée logique du centre cible.
 */
export function scrollViewportToCanvasCenter(canvas: Canvas, centerX: number, centerY: number): void {
    const zoom = canvas.getZoom();
    const { width: viewW, height: viewH } = getViewportClientSize(canvas.root);
    setViewportScroll(
        canvas,
        centerX / zoom - viewW / 2,
        centerY / zoom - viewH / 2,
    );
}

/** Dernier événement molette (capture) — pour Alt hors API draw2d. */
let lastWheelEvent: WheelEvent | null = null;

/**
 * Indique si le dernier `wheel` a Alt enfoncé (scroll horizontal).
 * @returns True si Alt était actif sur le dernier wheel capturé.
 */
export function isAltWheelModifier(): boolean {
    return Boolean(lastWheelEvent?.altKey);
}

/**
 * Active Alt+molette pour le défilement horizontal du viewport.
 * Capture en phase capture pour que le zoom molette puisse ignorer Alt.
 * @returns Fonction de nettoyage retirant l'écouteur wheel.
 */
export function setupViewportAltHorizontalScroll(root: ParentNode = document): () => void {
    const viewport = getEditorViewport(root);
    if (!viewport) return () => undefined;

    const onWheel = (event: WheelEvent) => {
        lastWheelEvent = event;
        if (!event.altKey) return;
        event.preventDefault();
        viewport.scrollLeft += event.deltaY;
    };

    viewport.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => {
        viewport.removeEventListener("wheel", onWheel, { capture: true } as EventListenerOptions);
        lastWheelEvent = null;
    };
}
