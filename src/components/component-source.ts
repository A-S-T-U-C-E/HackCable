/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Contrat d’une source de composants (Wokwi, Fritzing, pièces utilisateur).
 *
 * Toute logique qui dépend de l’origine d’une pièce (rendu, broches, taille,
 * vignette, référence stable) passe par un `ComponentSourceAdapter`.
 */
import type { FritzingCategory } from "../panels/fritzing-categories";
import type { CatalogComponentInfo, PartSource } from "./catalog-types";
import type { PartRef } from "./part-ref";

/** Broche telle que listée par le catalogue (clé draw2d + libellé humain). */
export type PinDescriptor = {
    key: string;
    label: string;
};

/** Emplacement d’une pastille : pixels figure, ou pourcentage de la taille. */
export type PortPlacement =
    | { unit: "px"; name: string; x: number; y: number }
    | { unit: "percent"; name: string; x: number; y: number };

/**
 * Opérations qu’une vue peut demander à sa figure draw2d.
 * Isole les vues de draw2d (testables sans canvas).
 */
export interface FigureHost {
    setSize(width: number, height: number): void;
    addPort(placement: PortPlacement): void;
    clearPorts(): void;
    /** Recalcule ports, overlay et zones cliquables après un changement de géométrie. */
    relayout(): void;
    /** Signale que les ports définitifs sont posés (géométrie chargée en asynchrone). */
    notifyPortsReady(): void;
}

/** Rendu HTML d’une pièce sur le canvas, posé au-dessus de la figure draw2d. */
export interface ComponentView {
    readonly element: HTMLElement;
    /**
     * Nœud posé dans le calque canvas. Pour un custom element à Shadow DOM,
     * c’est le wrapper : le cadran ± ne peut pas vivre dans le light DOM Lit.
     */
    readonly overlayHost?: HTMLElement;
    /** L’overlay peut recevoir des clics pendant la simulation (boutons, potentiomètres…). */
    readonly interactiveInSimulation: boolean;
    /** Taille initiale et ports, à la construction de la figure. */
    mount(host: FigureHost): void;
    /** La figure vient d’être ajoutée au canvas : mesure du rendu réel. */
    onAdded(host: FigureHost): void | Promise<void>;
}

export interface ComponentSourceAdapter<C extends CatalogComponentInfo = CatalogComponentInfo> {
    readonly source: PartSource;
    /** Entrées catalogue de cette source (état courant du stockage). */
    list(): C[];
    refOf(info: C): PartRef;
    /** Catégorie affichée dans le panneau catalogue. */
    catalogCategory(info: C): FritzingCategory;
    isMicrocontroller(info: C): boolean;
    /** Broches connues sans instancier la figure (vide si inconnues). */
    listPins(info: C): PinDescriptor[];
    /** Libellé humain d’une broche à partir de sa clé draw2d. */
    pinLabel(info: C, pinKey: string): string;
    createView(info: C): ComponentView;
    createPreview(info: C): HTMLElement;
    /**
     * Définition à embarquer dans un projet, pour les pièces absentes des autres postes.
     * Non défini : la pièce est disponible partout (Wokwi) ou resynchronisable (Fritzing).
     */
    embed?(info: C): unknown;
    /**
     * Réinstalle une définition embarquée.
     * @returns `true` si le stockage de la source a changé (catalogue à relire).
     */
    restoreEmbedded?(payload: unknown): boolean;
}
