/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Liste les broches d’un composant catalogue (métadonnées source, sinon ports live).
 */
import { componentRegistry, type CatalogComponentInfo } from "../../components";
import type { ComponentFigure } from "../component-figure";
import type { McuPinDescriptor } from "./types";

/**
 * Liste les broches d'un composant catalogue pour l'API MCU.
 * @param component - Entrée catalogue.
 * @param figure - Instance sur le canvas (repli ports live).
 * @returns Descripteurs `{ pinKey, pinLabel }` ordonnés.
 */
export function listMcuPinDescriptors(
    component: CatalogComponentInfo,
    figure: ComponentFigure,
): McuPinDescriptor[] {
    const fromCatalog = componentRegistry
        .listPins(component)
        .map((pin) => ({ pinKey: pin.key, pinLabel: pin.label }));
    if (fromCatalog.length > 0) return fromCatalog;
    return listFromLivePorts(figure);
}

/** Repli : ports draw2d déjà montés sur la figure. */
function listFromLivePorts(figure: ComponentFigure): McuPinDescriptor[] {
    const result: McuPinDescriptor[] = [];
    for (const port of figure.getHybridPorts()) {
        const key = String(port.getLocator?.()?.portId ?? "");
        if (!key) continue;
        result.push({ pinKey: key, pinLabel: key });
    }
    return result;
}
