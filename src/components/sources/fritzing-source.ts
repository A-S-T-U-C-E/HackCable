/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Adaptateur de la source Fritzing (SVG breadboard + métadonnées FZP en cache).
 */
import { fritzingDisplaySizeFromInches } from "../../editor/coordinate-port-locator";
import { filterFritzingDuplicatesOfWokwi } from "../../panels/catalog-dedupe";
import { getStoredFritzingComponents } from "../../panels/fritzing-catalog-storage";
import {
    applySvgDisplaySize,
    buildConnectorRefs,
    extractConnectorPins,
    resolveSvgPhysicalInches,
} from "../../panels/fritzing-svg";
import type { FritzingComponentInfo } from "../../panels/fritzing-types";
import { css } from "../../utils/dom";
import type { ComponentSourceAdapter, ComponentView, FigureHost } from "../component-source";
import { applyCatalogPreviewSize } from "../preview";
import { wokwiComponents } from "./wokwi-catalog";

/** Vue canvas : wrapper dimensionné, SVG et ports chargés en asynchrone. */
class FritzingView implements ComponentView {
    readonly element: HTMLElement;
    readonly interactiveInSimulation = false;
    private loading = false;

    constructor(private readonly info: FritzingComponentInfo) {
        this.element = document.createElement("div");
        this.element.className = "hackCable-fritzing-overlay";
    }

    mount(host: FigureHost): void {
        const { width, height } = fritzingDisplaySizeFromInches(
            this.info.physicalWidthInches,
            this.info.physicalHeightInches,
        );
        host.setSize(width, height);
        css(this.element, { width, height });
        void this.loadGeometry(host);
    }

    onAdded(host: FigureHost): void {
        host.relayout();
    }

    private async loadGeometry(host: FigureHost): Promise<void> {
        if (this.loading) return;
        this.loading = true;
        try {
            const response = await fetch(this.info.breadboardSvgUrl);
            if (!response.ok) return;
            this.applyGeometry(host, await response.text());
        } catch (error) {
            console.error("[HackCable] Impossible de charger la géométrie Fritzing", error);
        } finally {
            this.loading = false;
        }
    }

    private applyGeometry(host: FigureHost, svgText: string): void {
        const { pins } = extractConnectorPins(svgText, buildConnectorRefs(this.info.pins));
        const physical = resolveSvgPhysicalInches(svgText);
        const { width, height } = fritzingDisplaySizeFromInches(physical.widthInches, physical.heightInches);

        this.element.innerHTML = svgText;
        const svg = this.element.querySelector("svg");
        if (!(svg instanceof SVGSVGElement)) return;

        applySvgDisplaySize(svg, width, height);
        host.setSize(width, height);
        css(this.element, { width, height });

        host.clearPorts();
        for (const pin of pins) {
            host.addPort({ unit: "percent", name: pin.id, x: pin.x, y: pin.y });
        }
        host.relayout();
        host.notifyPortsReady();
    }
}

function createFritzingPreview(info: FritzingComponentInfo): HTMLElement {
    const image = document.createElement("img");
    image.src = info.breadboardSvgUrl;
    image.alt = info.name;
    image.className = "hackCable-fritzing-preview";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => {
        image.classList.add("is-missing");
        image.removeAttribute("src");
    });
    const { width, height } = fritzingDisplaySizeFromInches(info.physicalWidthInches, info.physicalHeightInches);
    applyCatalogPreviewSize(image, width, height);
    image.style.objectFit = "contain";
    return image;
}

export const fritzingSource: ComponentSourceAdapter<FritzingComponentInfo> = {
    source: "fritzing",

    /** Pièces en cache, sans celles déjà couvertes par un composant Wokwi. */
    list: () => filterFritzingDuplicatesOfWokwi(getStoredFritzingComponents(), wokwiComponents()),

    refOf: (info) => ({ source: "fritzing", key: info.moduleId }),

    catalogCategory: (info) => info.category,

    isMicrocontroller: (info) => info.category === "Microcontroller" || info.category === "Computer",

    listPins: (info) => info.pins.map((pin) => ({ key: pin.id, label: pin.name || pin.id })),

    pinLabel: (info, pinKey) => info.pins.find((pin) => pin.id === pinKey)?.name ?? pinKey,

    createView: (info) => new FritzingView(info),

    createPreview: createFritzingPreview,
};
