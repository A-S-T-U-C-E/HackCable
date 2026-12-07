/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Éditeur de broches : SVG zoomable, clic = nouvelle broche, pastilles numérotées.
 */
import type { UserPartDraft } from "../../src/user-parts/draft";
import type { UserPartPin } from "../../src/user-parts/types";
import { clientToSvgPoint, ensureSvgViewBox, svgNaturalSize } from "../../src/ui/svg-geometry";
import { createButton } from "../../src/ui/components";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const SVG_NS = "http://www.w3.org/2000/svg";

export type PinEditorLabels = { zoomIn: string; zoomOut: string; zoomReset: string };

export class PinEditorCanvas {
    readonly element: HTMLDivElement;
    private readonly zoomLabel = document.createElement("span");
    private readonly canvas = document.createElement("div");
    private readonly svg: SVGSVGElement | null;

    /**
     * @param zoom - Zoom courant (conservé entre deux rendus par l’appelant).
     * @param onPinAdded - Appelé après un clic qui ajoute une broche.
     */
    constructor(
        private readonly draft: UserPartDraft,
        private zoom: number,
        labels: PinEditorLabels,
        private readonly onPinAdded: () => void,
        private readonly onZoom: (zoom: number) => void,
    ) {
        this.element = document.createElement("div");

        const zoomBar = document.createElement("div");
        zoomBar.className = "hackCable-user-part-pin-zoom";
        this.zoomLabel.className = "hackCable-user-part-pin-zoom-label";
        zoomBar.append(
            createButton("−", { title: labels.zoomOut, onClick: () => this.setZoom(this.zoom / 1.25) }),
            this.zoomLabel,
            createButton("+", { title: labels.zoomIn, onClick: () => this.setZoom(this.zoom * 1.25) }),
            createButton(labels.zoomReset, { onClick: () => this.setZoom(1) }),
        );

        const viewport = document.createElement("div");
        viewport.className = "hackCable-user-part-pin-viewport";
        this.canvas.className = "hackCable-user-part-pin-canvas";
        this.canvas.innerHTML = draft.effectiveSvg;
        viewport.appendChild(this.canvas);
        this.element.append(zoomBar, viewport);

        const svg = this.canvas.querySelector("svg");
        this.svg = svg instanceof SVGSVGElement ? svg : null;
        if (!this.svg) {
            this.zoomLabel.textContent = "100 %";
            return;
        }
        this.prepareSvg(this.svg);
        viewport.addEventListener("wheel", (event) => {
            if (!event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            this.setZoom(this.zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
        }, { passive: false });
    }

    /** Applique le zoom courant (à appeler une fois l’élément inséré dans le DOM). */
    layout(): void {
        const svg = this.svg;
        if (!svg) return;
        this.zoomLabel.textContent = `${Math.round(this.zoom * 100)} %`;
        const natural = svgNaturalSize(svg);
        const baseWidth = Math.min(420, Math.max(120, natural.width));
        const scale = (baseWidth / Math.max(1, natural.width)) * this.zoom;
        const width = `${natural.width * scale}px`;
        const height = `${natural.height * scale}px`;
        this.canvas.style.width = width;
        this.canvas.style.height = height;
        svg.style.width = width;
        svg.style.height = height;
        this.paintMarkers();
    }

    /** Redessine les pastilles (après édition du nom / des coordonnées). */
    paintMarkers(): void {
        if (this.svg) paintPinMarkers(this.svg, this.draft.pins);
    }

    private setZoom(zoom: number): void {
        this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
        this.onZoom(this.zoom);
        this.layout();
    }

    private prepareSvg(svg: SVGSVGElement): void {
        ensureSvgViewBox(svg);
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        Object.assign(svg.style, { cursor: "crosshair", width: "100%", height: "auto", display: "block", maxWidth: "none" });
        svg.addEventListener("click", (event) => {
            const point = clientToSvgPoint(svg, event.clientX, event.clientY);
            if (!point) return;
            this.draft.addPin(point.x, point.y);
            this.onPinAdded();
        });
    }
}

/** Dessine les pastilles de broches dans le SVG (coordonnées utilisateur). */
function paintPinMarkers(svg: SVGSVGElement, pins: readonly UserPartPin[]): void {
    let layer = svg.querySelector("g[data-hackcable-pins]");
    if (!(layer instanceof SVGGElement)) {
        layer = document.createElementNS(SVG_NS, "g");
        layer.setAttribute("data-hackcable-pins", "1");
        svg.appendChild(layer);
    }
    layer.replaceChildren();

    const size = svgNaturalSize(svg);
    const r = Math.max(2.5, Math.min(size.width, size.height) * 0.045);
    pins.forEach((pin, index) => {
        const group = document.createElementNS(SVG_NS, "g");
        group.setAttribute("pointer-events", "none");
        const dot = svgElement("circle", {
            cx: pin.x, cy: pin.y, r, fill: "#1e88e5", stroke: "#fff", "stroke-width": r * 0.35,
        });
        const label = svgElement("text", {
            x: pin.x,
            y: pin.y - r * 1.6,
            "text-anchor": "middle",
            "font-size": Math.max(7, r * 1.8),
            "font-family": "Rubik, sans-serif",
            "font-weight": 600,
            fill: "#0d47a1",
            "paint-order": "stroke",
            stroke: "#fff",
            "stroke-width": 2,
        });
        label.textContent = pin.name || `P${index + 1}`;
        group.append(dot, label);
        layer.appendChild(group);
    });
}

function svgElement(tag: string, attrs: Record<string, string | number>): SVGElement {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
    return el;
}
