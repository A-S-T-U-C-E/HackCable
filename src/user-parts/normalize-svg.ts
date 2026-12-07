/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Normalise un SVG pièce utilisateur pour aligner pastilles et rendu canvas.
 *
 * Les broches sont stockées en coordonnées viewBox. Le canvas place les ports
 * en pixels figure via `CoordinatePortLocator` : width/height du SVG doivent
 * donc être les dimensions viewBox en px (sans mm), sinon décalage vertical.
 */

export type NormalizedUserSvg = {
    svg: string;
    width: number;
    height: number;
};

/**
 * Force `viewBox` + `width`/`height` unitless = même espace que les pastilles.
 */
export function normalizeUserPartSvg(svgMarkup: string): NormalizedUserSvg {
    const trimmed = svgMarkup.trim();
    if (!trimmed.includes("<svg")) {
        return { svg: trimmed, width: 72, height: 48 };
    }

    let doc: Document;
    try {
        doc = new DOMParser().parseFromString(trimmed, "image/svg+xml");
    } catch {
        return { svg: trimmed, width: 72, height: 48 };
    }

    const svg = doc.querySelector("svg");
    if (!svg) {
        return { svg: trimmed, width: 72, height: 48 };
    }

    const vb = readViewBox(svg);
    const attrW = parseSvgLength(svg.getAttribute("width"));
    const attrH = parseSvgLength(svg.getAttribute("height"));

    let width = vb?.width ?? attrW?.value ?? 72;
    let height = vb?.height ?? attrH?.value ?? 48;
    let minX = vb?.minX ?? 0;
    let minY = vb?.minY ?? 0;

    if (!(width > 0)) width = 72;
    if (!(height > 0)) height = 48;

    svg.setAttribute("viewBox", `${minX} ${minY} ${width} ${height}`);
    // Unitless = px canvas : même unité que les pastilles (viewBox).
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

    const serialized = new XMLSerializer().serializeToString(svg);
    return { svg: serialized, width, height };
}

function readViewBox(
    svg: Element,
): { minX: number; minY: number; width: number; height: number } | null {
    const raw = svg.getAttribute("viewBox");
    if (!raw) return null;
    const parts = raw.trim().split(/[\s,]+/).map(Number);
    if (parts.length < 4) return null;
    const minX = parts[0]!;
    const minY = parts[1]!;
    const width = parts[2]!;
    const height = parts[3]!;
    if (![minX, minY, width, height].every(Number.isFinite) || !(width > 0) || !(height > 0)) {
        return null;
    }
    return { minX, minY, width, height };
}

function parseSvgLength(
    value: string | null,
): { value: number; unit: string } | null {
    if (!value) return null;
    const m = value.trim().match(/^([\d.+-eE]+)\s*(px|mm|cm|in|pt|pc|%)?$/i);
    if (!m) return null;
    const num = Number(m[1]);
    if (!Number.isFinite(num) || !(num > 0)) return null;
    return { value: num, unit: (m[2] ?? "px").toLowerCase() };
}

/**
 * Taille figure canvas pour une pièce utilisateur (viewBox prioritaire, jamais mm→px).
 */
export function measureUserPartSvgSize(svg: SVGElement): { width: number; height: number } {
    const vb = readViewBox(svg);
    if (vb) return { width: vb.width, height: vb.height };
    const w = parseSvgLength(svg.getAttribute("width"))?.value ?? 0;
    const h = parseSvgLength(svg.getAttribute("height"))?.value ?? 0;
    if (w > 0 && h > 0) return { width: w, height: h };
    return { width: 100, height: 100 };
}
