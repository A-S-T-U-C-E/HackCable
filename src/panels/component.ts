/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2021, Clément Grennerat
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Vignettes du panneau catalogue + accès historiques au catalogue.
 *
 * Le modèle vit dans `src/components` (types, sources, registre). Ce module
 * garde `ComponentElement` et des fonctions de compatibilité qui délèguent
 * au registre.
 */
import {
    componentRegistry,
    type CatalogComponentInfo,
} from "../components";
import type { FritzingCategory } from "./fritzing-categories";

export {
    ComponentType,
    isFritzingComponent,
    isUserComponent,
    isWokwiComponent,
    wokwiComponents,
} from "../components";
export type {
    CatalogComponentInfo,
    FritzingComponentInfo,
    UserCatalogComponentInfo,
    WokwiClass,
    WokwiComponent,
    WokwiComponentInfo,
} from "../components";

/**
 * Catégorie d’affichage d’un composant catalogue.
 * @param component - Entrée catalogue.
 */
export function getCatalogCategory(component: CatalogComponentInfo): FritzingCategory {
    return componentRegistry.categoryOf(component);
}

/**
 * Indique si un composant est une carte programmable (MCU, SBC…).
 * @param component - Entrée catalogue.
 * @returns `true` si la pièce doit apparaître dans l’API table des broches MCU.
 */
export function isMicrocontrollerBoard(component: CatalogComponentInfo): boolean {
    return componentRegistry.isMicrocontroller(component);
}

/** Catalogue fusionné Wokwi + Fritzing (doublons masqués) + Perso. */
export function getCatalogComponents(): CatalogComponentInfo[] {
    return [...componentRegistry.all()];
}

/**
 * Relit les sources du catalogue.
 * @deprecated Utiliser `componentRegistry.refresh()`.
 */
export function refreshWokwiComponentMaps(): void {
    componentRegistry.refresh();
}

/**
 * Recherche un composant catalogue par identifiant runtime.
 * @param id - Identifiant catalogue.
 */
export function getComponentById(id: number): CatalogComponentInfo | undefined {
    return componentRegistry.getById(id);
}

/** Vignette d’un composant dans le panneau catalogue. */
export class ComponentElement {
    public readonly componentId: number;
    public readonly componentInfo: CatalogComponentInfo;
    public readonly previewNode: HTMLElement;
    public readonly name: string;
    public readonly description: string;
    public readonly category: FritzingCategory;

    /** @param component - Entrée catalogue à représenter. */
    constructor(component: CatalogComponentInfo) {
        this.componentInfo = component;
        this.componentId = component.id;
        this.name = component.name;
        this.description = component.description;
        this.category = componentRegistry.categoryOf(component);
        this.previewNode = componentRegistry.createPreview(component);
    }
}
