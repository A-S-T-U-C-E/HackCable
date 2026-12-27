/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2021, Clément Grennerat
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Figure draw2d d’un composant catalogue (géométrie, ports, rotation, sérialisation).
 *
 * Le rendu propre à chaque source (custom element Wokwi / Perso, SVG Fritzing)
 * est délégué à une `ComponentView` fournie par le registre ; la figure lui
 * expose un `FigureHost` (taille, ports, relayout).
 */
import draw2d from "draw2d";
import {
    componentRegistry,
    type CatalogComponentInfo,
    type ComponentView,
    type FigureHost,
    type PortPlacement,
} from "../components";
import {
    CoordinatePortLocator,
    PercentPortLocator,
    fritzingPortDiameter,
} from "./coordinate-port-locator";
import { resolvePortConnectionDirection } from "./port-connection-direction";
import { getConnectionWireLabelText } from "./connection-label";
import { rotationAwareAntSelectionPolicy } from "./rotation-aware-selection-policy";
import { css } from "../utils/dom";
import { DEFAULT_WIRE_COLOR, getConnectionWireColor } from "./connection-color";
import { hidePinTooltip, showPinTooltip } from "./pin-tooltip";
import type { Port } from "draw2d-types";
import { DEFAULT_MCU_SKETCH } from "librecircuit";
import type { FigureData, WiringData } from "../persistence/project-format";

export type { FigureData, WiringData } from "../persistence/project-format";

/** Diamètre des pastilles placées en pixels (custom elements). */
const PIXEL_PORT_DIAMETER = 6;

/** Pastille draw2d avec API étendue non couverte par draw2d-types. */
type HybridDraw2dPort = Port & {
    setAlpha(alpha: number): void;
    setDiameter(diameter: number): void;
    setCoronaWidth(width: number): void;
    setVisible(visible: boolean): void;
    getDiameter?: () => number;
    getWidth?: () => number;
    getConnectionDirection?: (peerPort?: unknown) => number;
    getParent(): unknown;
    getAbsoluteX(): number;
    getAbsoluteY(): number;
    on(event: "connect" | "disconnect" | "mouseenter" | "mouseleave" | "dragstart", handler: () => void): void;
};

/**
 * Corona draw2d = marge ajoutée autour du diamètre pour le hitTest
 * (zone cliquable = diameter + 2×corona). Défaut draw2d = 5.
 * Trop de corona → impossible de saisir le composant.
 */
function coronaForDiameter(diameter: number): number {
    return Math.max(3, Math.min(5, Math.round(diameter * 0.55)));
}

/** Configure l'apparence et le comportement d'une pastille de connexion hybride. */
function wireHybridPort(port: HybridDraw2dPort, diameter: number, alpha = 0.8): void {
    port.setAlpha(alpha);
    port.setBackgroundColor("#424B5A");
    port.setDiameter(diameter);
    port.setCoronaWidth(coronaForDiameter(diameter));
    port.on("connect", () => port.setVisible(false));
    port.on("disconnect", () => port.setVisible(true));
    port.on("mouseenter", () => {
        const figure = port.getParent() as unknown as ComponentFigure;
        const pinKey = String(port.getLocator().portId ?? "");
        showPinTooltip(port, componentRegistry.pinLabel(figure.getComponentInfo(), pinKey));
    });
    port.on("mouseleave", hidePinTooltip);
    port.on("dragstart", hidePinTooltip);
    // Bord le plus proche (pas le bug draw2d « intérieur → haut/bas »).
    port.getConnectionDirection = () => resolvePortConnectionDirection(port);
}

/**
 * Recale diamètre/corona selon la taille du composant et le zoom.
 * @param figure - Figure composant dont les ports sont ajustés.
 * @param zoomFactor - Facteur de zoom courant du canvas.
 */
export function syncFigurePortHitTargets(figure: ComponentFigure, zoomFactor: number): void {
    const zoom = Math.max(0.01, zoomFactor);
    const figureSize = Math.min(
        Math.max(1, figure.getWidth?.() ?? 1),
        Math.max(1, figure.getHeight?.() ?? 1),
    );
    const ports = (figure.getPorts?.().data ?? []) as HybridDraw2dPort[];
    if (ports.length === 0) return;

    // Diamètre logique : petit, et encore plus discret si beaucoup de ports / petite pièce.
    const baseDiameter = fritzingPortDiameter(figureSize, figureSize);
    const diameter = Math.max(4, Math.min(baseDiameter, Math.floor(figureSize / Math.max(3, ports.length))));

    // Zone hit max ~30 % du côté : le centre reste draggable.
    const maxHitSpan = figureSize * 0.3;
    for (const port of ports) {
        if (typeof port.setDiameter === "function") {
            port.setDiameter(diameter);
        }
        if (typeof port.setCoronaWidth !== "function") continue;
        // Légère compensation au dézoom, mais hit total plafonné.
        const desiredCorona = coronaForDiameter(diameter) * Math.min(1.35, Math.max(1, Math.sqrt(zoom)));
        const maxCorona = Math.max(2, (maxHitSpan - diameter) / 2);
        port.setCoronaWidth(Math.max(2, Math.min(desiredCorona, maxCorona)));
    }
}

export class ComponentFigure extends draw2d.shape.basic.Rectangle {
    private readonly component: CatalogComponentInfo;
    private readonly view: ComponentView;
    private readonly overlay: HTMLElement;
    /** Nœud monté dans le calque (wrapper Wokwi, sinon l’overlay lui-même). */
    private readonly overlayHost: HTMLElement;
    /** Sketch Arduino (MCU) ; `undefined` = utiliser le défaut Blink. */
    private sketch: string | undefined;

    /**
     * Crée une figure draw2d pour un composant catalogue.
     * @param component - Métadonnées catalogue du composant.
     */
    constructor(component: CatalogComponentInfo) {
        super();
        this.component = component;

        this.setBackgroundColor(new draw2d.util.Color(0, 0, 0, 0.01));
        this.setColor(null);
        this.setStroke(0);
        this.setResizeable(false);
        this.setDraggable(true);
        this.installEditPolicy(new rotationAwareAntSelectionPolicy());

        const host = this.createFigureHost();
        this.view = componentRegistry.createView(component);
        this.overlay = this.view.element;
        this.overlayHost = this.view.overlayHost ?? this.overlay;
        this.view.mount(host);

        this.on("added", (_emitter: unknown, event: { canvas: { overlayContainer: HTMLElement; getZoom?: () => number; isSimulationInteractionMode?: () => boolean } }) => {
            event.canvas.overlayContainer.append(this.overlayHost);
            void this.view.onAdded(host);
            const zoom = typeof event.canvas.getZoom === "function" ? event.canvas.getZoom() : 1;
            syncFigurePortHitTargets(this, zoom);
            // Si ajout pendant une simu déjà active, appliquer le mode interaction.
            if (event.canvas.isSimulationInteractionMode?.()) {
                this.setSimulationInteraction(true);
            }
        });

        this.on("removed", () => {
            this.overlayHost.remove();
            hidePinTooltip();
        });
        this.on("move", (_emitter: unknown, event: { x: number; y: number }) => {
            this.syncOverlayLayout(event.x, event.y);
        });
        this.on("click", () => this.toFront());
    }

    private createFigureHost(): FigureHost {
        return {
            setSize: (width, height) => {
                this.setWidth(width);
                this.setHeight(height);
            },
            addPort: (placement) => this.addPlacedPort(placement),
            clearPorts: () => {
                for (const port of [...this.hybridPorts.data] as Port[]) {
                    this.removePort(port);
                }
            },
            relayout: () => {
                this.relocatePorts();
                this.syncOverlayLayout();
                syncFigurePortHitTargets(this, this.currentZoom());
            },
            notifyPortsReady: () => {
                // Ports définitifs posés → la table MCU peut se mettre à jour.
                this.getCanvas?.()?.fire?.("figure:ports", { figure: this });
            },
        };
    }

    private addPlacedPort(placement: PortPlacement): void {
        if (placement.unit === "px") {
            const port = this.createPort(
                "hybrid",
                new CoordinatePortLocator(placement.name, placement.x, placement.y),
            );
            wireHybridPort(port as HybridDraw2dPort, PIXEL_PORT_DIAMETER, 0.8);
            return;
        }
        const port = this.createPort(
            "hybrid",
            new PercentPortLocator(placement.name, placement.x, placement.y),
        );
        wireHybridPort(port as HybridDraw2dPort, fritzingPortDiameter(this.getWidth(), this.getHeight()));
    }

    private currentZoom(): number {
        const canvas = this.getCanvas?.();
        return canvas && typeof canvas.getZoom === "function" ? canvas.getZoom() : 1;
    }

    private relocatePorts(): void {
        if (this.getWidth() <= 0 || this.getHeight() <= 0) return;
        const self = this as unknown as { portRelayoutRequired: boolean; layoutPorts: () => void };
        self.portRelayoutRequired = true;
        self.layoutPorts();
    }

    /** Met la figure et son overlay au premier plan lors de la sélection. */
    public onSelected(): void {
        this.toFront();
    }

    /** Hook appelé quand la figure perd la sélection (réservé futur surlignage). */
    public onUnselected(): void {
        // Réservé pour un futur surlignage de sélection.
    }

    /**
     * Retourne l'élément HTML overlay (custom element Wokwi, ou wrapper Fritzing).
     * @returns Élément overlay du composant.
     */
    public getOverlayElement(): HTMLElement {
        return this.overlay;
    }

    /**
     * Bascule édition ↔ interaction Wokwi pendant la simulation.
     * @param enabled - `true` : figure gelée ; l’overlay n’est cliquable que s’il est
     *   marqué `hackCable-sim-hit` par le bridge (bouton, pot…).
     */
    public setSimulationInteraction(enabled: boolean): void {
        this.setDraggable(!enabled);
        this.setSelectable(!enabled);
        if (!enabled) {
            this.overlay.classList.remove("hackCable-sim-hit");
            this.overlayHost.classList.remove("hackCable-sim-hit");
            this.overlay.style.pointerEvents = "none";
            this.overlayHost.style.pointerEvents = "none";
            return;
        }
        // Par défaut non cliquable : le bridge active `hackCable-sim-hit` pour les entrées.
        this.overlay.style.pointerEvents = this.view.interactiveInSimulation ? "" : "none";
        this.overlayHost.style.pointerEvents = this.view.interactiveInSimulation ? "" : "none";
    }

    /** Marque l’overlay comme cible de pointeur pendant la simu (entrées). */
    public setSimulationHitTarget(hit: boolean): void {
        this.overlay.classList.toggle("hackCable-sim-hit", hit);
        this.overlayHost.classList.toggle("hackCable-sim-hit", hit);
    }

    /**
     * Sketch Arduino de cette instance (cartes MCU).
     * @returns Code source ; défaut Blink D13 si jamais édité.
     */
    public getSketch(): string {
        if (this.sketch !== undefined) return this.sketch;
        if (componentRegistry.isMicrocontroller(this.component)) return DEFAULT_MCU_SKETCH;
        return "";
    }

    /**
     * Associe un sketch Arduino à cette figure (persisté dans la sauvegarde).
     * @param code - Source `.ino` / C++.
     */
    public setSketch(code: string): void {
        this.sketch = code;
    }

    /**
     * Retourne les métadonnées catalogue du composant (Wokwi ou Fritzing).
     * @returns Entrée catalogue associée à cette figure.
     */
    public getComponentInfo(): CatalogComponentInfo {
        return this.component;
    }

    /**
     * Retourne les ports hybrides (pastilles de connexion) de cette figure.
     * @returns Copie du tableau des ports draw2d.
     */
    public getHybridPorts(): Port[] {
        return [...(this.hybridPorts?.data ?? [])] as Port[];
    }

    /** Remonte la figure draw2d et son overlay HTML au premier plan. */
    public toFront(): void {
        super.toFront();
        this.getCanvas().overlayContainer.append(this.overlayHost);
    }

    /**
     * Retourne le port hybride identifié par son nom draw2d.
     * @param name - Identifiant du port (`portId` du locateur).
     * @returns Port correspondant ou `undefined`.
     */
    public getPortByName(name: string): Port {
        return this.hybridPorts.data.find((port: Port) => port.getLocator().portId === name);
    }

    /**
     * Teste si un point canvas touche la figure (AABB locale après rotation inverse).
     * @param x - Abscisse logique du point.
     * @param y - Ordonnée logique du point.
     * @param corona - Marge de tolérance optionnelle.
     * @returns `true` si le point intersecte la figure.
     */
    public hitTest(x: number, y: number, corona?: number): boolean {
        const angle = ((Number(this.getRotationAngle()) || 0) % 360 + 360) % 360;
        if (angle === 0) {
            return super.hitTest(x, y, corona);
        }

        const w = this.getWidth();
        const h = this.getHeight();
        if (w <= 0 || h <= 0) return false;

        const cx = this.getAbsoluteX() + w / 2;
        const cy = this.getAbsoluteY() + h / 2;
        const lx = x - cx;
        const ly = y - cy;

        const rad = (-angle * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const rx = lx * cos - ly * sin;
        const ry = lx * sin + ly * cos;
        const pad = typeof corona === "number" ? corona : 0;

        return Math.abs(rx) <= w / 2 + pad && Math.abs(ry) <= h / 2 + pad;
    }

    /**
     * Rotation Raphael pure — sans le scale draw2d à 90°/270° qui déforme les pièces.
     * @returns this
     */
    public applyTransformation(): this {
        const shape = (this as unknown as { shape?: { transform: (ts: string) => void } }).shape;
        if (!shape) return this;
        const angle = Number(this.getRotationAngle()) || 0;
        shape.transform(angle ? `R${angle}` : "");
        return this;
    }

    /**
     * Synchronise position, taille et rotation de l'overlay HTML avec la figure.
     * @param canvasX - Position X optionnelle (sinon position courante).
     * @param canvasY - Position Y optionnelle (sinon position courante).
     */
    public syncOverlayLayout(canvasX?: number, canvasY?: number): void {
        const top = canvasY ?? this.getY();
        const left = canvasX ?? this.getX();
        const angle = ((Number(this.getRotationAngle()) || 0) % 360 + 360) % 360;
        const w = this.getWidth();
        const h = this.getHeight();

        css(this.overlayHost, {
            top,
            left,
            width: w,
            height: h,
            transform: angle === 0 ? "none" : `rotate(${angle}deg)`,
            transformOrigin: "center center",
        });
        if (this.overlayHost !== this.overlay) {
            css(this.overlay, { top: 0, left: 0, width: "100%", height: "100%" });
        }
    }

    /**
     * Fait pivoter la figure du delta indiqué et recalcule ports et overlay.
     * @param delta - Angle en degrés (positif = sens horaire draw2d).
     */
    public rotateByDegrees(delta: number): void {
        const cur = Number(this.getRotationAngle()) || 0;
        const next = ((cur + delta) % 360 + 360) % 360;
        this.setRotationAngle(next);
        this.relocatePorts();
        this.syncOverlayLayout();
        syncFigurePortHitTargets(this, this.currentZoom());
    }

    /**
     * Exporte les données sérialisables de la figure pour sauvegarde.
     * @returns Position, rotation, référence stable de la pièce et id de figure.
     */
    public getFigureData(): FigureData {
        const angle = Number(this.getRotationAngle()) || 0;
        return {
            part: componentRegistry.refOf(this.component),
            componentId: this.component.id,
            figureId: this.getId(),
            x: this.getX(),
            y: this.getY(),
            ...(angle !== 0 ? { rotation: angle } : {}),
            ...(this.sketch !== undefined ? { sketch: this.sketch } : {}),
        };
    }

    /**
     * Exporte les connexions sortantes de cette figure pour sauvegarde.
     * @returns Liste des fils dont cette figure est la source.
     */
    public getWiringData(): WiringData[] {
        const wiringData: WiringData[] = [];

        for (const sourcePort of this.hybridPorts.data as Port[]) {
            for (const connection of sourcePort.getConnections().data) {
                if (connection.sourcePort !== sourcePort) continue;
                const labelText = getConnectionWireLabelText(connection);
                const color = getConnectionWireColor(connection);
                wiringData.push({
                    svgPath: connection.getVertices().data,
                    fromFigure: this.getId(),
                    fromPortName: sourcePort.getLocator().portId,
                    targetFigure: connection.getTarget().getParent().getId(),
                    targetPortName: connection.getTarget().getLocator().portId,
                    ...(labelText ? { label: labelText } : {}),
                    ...(color !== DEFAULT_WIRE_COLOR ? { color } : {}),
                });
            }
        }

        return wiringData;
    }
}
