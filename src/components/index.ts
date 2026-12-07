/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file API du modèle de composants : types, références stables, sources, registre.
 */
export {
    ComponentType,
    isFritzingComponent,
    isUserComponent,
    isWokwiComponent,
} from "./catalog-types";
export type {
    CatalogComponentInfo,
    FritzingComponentInfo,
    PartSource,
    UserCatalogComponentInfo,
    WokwiClass,
    WokwiComponent,
    WokwiComponentInfo,
} from "./catalog-types";
export { isPartRef, partRefToString, type PartRef } from "./part-ref";
export type {
    ComponentSourceAdapter,
    ComponentView,
    FigureHost,
    PinDescriptor,
    PortPlacement,
} from "./component-source";
export { COMPONENT_SOURCES, sourceAdapterFor, wokwiComponents } from "./sources";
export { ComponentRegistry, componentRegistry } from "./registry";
