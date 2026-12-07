/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Géométrie SVG : viewBox, taille naturelle, conversion écran → coordonnées utilisateur.
 */

const FALLBACK_SIZE = { width: 72, height: 48 };

/** Pose une `viewBox` déduite de `width` / `height` si elle manque. */
export function ensureSvgViewBox(svg: SVGSVGElement): void {
    const vb = svg.viewBox.baseVal;
    if (vb && vb.width > 0 && vb.height > 0) return;
    const w = parseFloat(String(svg.getAttribute("width") ?? ""));
    const h = parseFloat(String(svg.getAttribute("height") ?? ""));
    const width = Number.isFinite(w) && w > 0 ? w : FALLBACK_SIZE.width;
    const height = Number.isFinite(h) && h > 0 ? h : FALLBACK_SIZE.height;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
}

/** Taille en unités utilisateur (viewBox). */
export function svgNaturalSize(svg: SVGSVGElement): { width: number; height: number } {
    ensureSvgViewBox(svg);
    const vb = svg.viewBox.baseVal;
    return vb && vb.width > 0 && vb.height > 0 ? { width: vb.width, height: vb.height } : { ...FALLBACK_SIZE };
}

/**
 * Point écran → coordonnées utilisateur du SVG.
 * Utilise la CTM (gère letterboxing / `preserveAspectRatio`), sinon un calcul proportionnel.
 */
export function clientToSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = svg.getBoundingClientRect();
    if (!(rect.width > 0) || !(rect.height > 0)) return null;
    ensureSvgViewBox(svg);
    const ctm = svg.getScreenCTM();
    if (ctm) {
        const pt = svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const local = pt.matrixTransform(ctm.inverse());
        return { x: local.x, y: local.y };
    }
    const vb = svg.viewBox.baseVal;
    return {
        x: ((clientX - rect.left) / rect.width) * vb.width + vb.x,
        y: ((clientY - rect.top) / rect.height) * vb.height + vb.y,
    };
}
