/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Adaptateurs de sources de composants, par ordre de priorité catalogue.
 */
import type { CatalogComponentInfo, PartSource } from "../catalog-types";
import type { ComponentSourceAdapter } from "../component-source";
import { fritzingSource } from "./fritzing-source";
import { userSource } from "./user-source";
import { wokwiSource } from "./wokwi-source";

/** Ordre = ordre du catalogue (Wokwi, puis Fritzing, puis Perso). */
export const COMPONENT_SOURCES: readonly ComponentSourceAdapter[] = [
    wokwiSource as ComponentSourceAdapter,
    fritzingSource as ComponentSourceAdapter,
    userSource as ComponentSourceAdapter,
];

const BY_SOURCE = new Map<PartSource, ComponentSourceAdapter>(
    COMPONENT_SOURCES.map((adapter) => [adapter.source, adapter]),
);

/**
 * Adaptateur responsable d’une entrée catalogue.
 * @param info - Entrée Wokwi, Fritzing ou pièce utilisateur.
 */
export function sourceAdapterFor<C extends CatalogComponentInfo>(info: C): ComponentSourceAdapter<C> {
    const adapter = BY_SOURCE.get(info.source);
    if (!adapter) throw new Error(`[HackCable] Source de composant inconnue : ${String(info.source)}`);
    return adapter as unknown as ComponentSourceAdapter<C>;
}

export { fritzingSource, userSource, wokwiSource };
export { wokwiComponents } from "./wokwi-catalog";
