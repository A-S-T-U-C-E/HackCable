/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Netlist LibreCircuit du plan (résistances série, rails, pairs de contacts).
 */
import {
    buildNetlist,
    diagramFromMcuPinTable,
    type Diagram,
    type Endpoint,
    type Netlist,
    type Part,
} from "librecircuit";
import { isWokwiComponent } from "../../components/catalog-types";
import { ComponentFigure } from "../../editor/component-figure";
import type { McuPinConnectionTable } from "../../editor/mcu-pin";

type ValueOverlay = { value?: number | string; resistance?: number | string };

/**
 * Schéma LibreCircuit : table MCU + fils entre pièces (résistance ↔ LED…),
 * avec le type et la valeur de chaque pièce.
 * Le type Wokwi est la clé stable (`resistor`…) : LibreCircuit en déduit les passifs.
 */
export function buildEditorDiagram(figures: readonly unknown[], table: McuPinConnectionTable): Diagram {
    const partHints: Record<string, Partial<Part>> = {};
    const componentFigures = figures.filter((fig): fig is ComponentFigure => fig instanceof ComponentFigure);
    for (const fig of componentFigures) {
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
    const diagram = diagramFromMcuPinTable(table, { partHints });

    const known = new Set(diagram.parts.map((part) => part.id));
    const addPart = (id: string) => {
        if (known.has(id)) return;
        known.add(id);
        diagram.parts.push({ id, type: "component", ...partHints[id] });
    };
    const seen = new Set(diagram.wires.map((w) => wireKey(w.a, w.b)));
    for (const fig of componentFigures) {
        for (const wiring of fig.getWiringData()) {
            const a = { partId: String(wiring.fromFigure), pin: wiring.fromPortName };
            const b = { partId: String(wiring.targetFigure), pin: wiring.targetPortName };
            const key = wireKey(a, b);
            if (seen.has(key)) continue;
            seen.add(key);
            addPart(a.partId);
            addPart(b.partId);
            diagram.wires.push({ id: `w-${diagram.wires.length}`, a, b });
        }
    }
    return diagram;
}

function wireKey(a: Endpoint, b: Endpoint): string {
    return [`${a.partId}/${a.pin}`, `${b.partId}/${b.pin}`].sort().join("|");
}

export function buildEditorNetlist(figures: readonly unknown[], table: McuPinConnectionTable): Netlist {
    return buildNetlist(buildEditorDiagram(figures, table));
}
