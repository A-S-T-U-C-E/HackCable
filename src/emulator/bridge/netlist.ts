/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Netlist LibreCircuit du plan (résistances série, rails, pairs de contacts).
 */
import { buildNetlist, diagramFromMcuPinTable, type Diagram, type Netlist } from "librecircuit";
import { isWokwiComponent } from "../../components/catalog-types";
import { ComponentFigure } from "../../editor/component-figure";
import type { McuPinConnectionTable } from "../../editor/mcu-pin";

type ValueOverlay = { value?: number | string; resistance?: number | string };

/**
 * Schéma LibreCircuit depuis la table MCU, avec le type et la valeur de chaque pièce.
 * Le type Wokwi est la clé stable (`resistor`…) : LibreCircuit en déduit les passifs.
 */
export function buildEditorDiagram(figures: readonly unknown[], table: McuPinConnectionTable): Diagram {
    const partHints: Record<string, { type: string; attrs?: Record<string, string> }> = {};
    for (const fig of figures) {
        if (!(fig instanceof ComponentFigure)) continue;
        const info = fig.getComponentInfo();
        const overlay = fig.getOverlayElement() as ValueOverlay | null;
        const attrs: Record<string, string> = {};
        if (overlay?.resistance !== undefined) attrs.resistance = String(overlay.resistance);
        else if (overlay?.value !== undefined) attrs.value = String(overlay.value);
        partHints[String(fig.getId())] = {
            type: (isWokwiComponent(info) ? info.key : info.name) || "component",
            attrs,
        };
    }
    return diagramFromMcuPinTable(table, { partHints });
}

export function buildEditorNetlist(figures: readonly unknown[], table: McuPinConnectionTable): Netlist {
    return buildNetlist(buildEditorDiagram(figures, table));
}
