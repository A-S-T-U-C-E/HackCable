/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file `hc.pins` : table des broches MCU, statut d’une broche, schéma et netlist.
 */
import { buildNetlist, type Diagram, type Netlist } from "librecircuit";
import type { Editor } from "../editor/editor";
import type { McuPinConnectionTable } from "../editor/mcu-pin";
import { buildEditorDiagram } from "../emulator/bridge/netlist";

export class PinsApi {
    constructor(private readonly editor: Editor) {}

    /** Table agrégée des broches MCU (connectées ou non) de toutes les cartes. */
    table(): McuPinConnectionTable {
        return this.editor.getMcuPinConnectionTable();
    }

    /** Table d’une carte, ou `undefined` si la figure n’est pas une carte MCU. */
    board(figureId: string) {
        return this.editor.getMcuBoardPinTable(figureId);
    }

    /** @param pinKeyOrLabel - Clé interne ou libellé de la broche. */
    status(figureId: string, pinKeyOrLabel: string) {
        return this.editor.getMcuPinStatus(figureId, pinKeyOrLabel);
    }

    isConnected(figureId: string, pinKeyOrLabel: string): boolean {
        return this.editor.isMcuPinConnected(figureId, pinKeyOrLabel);
    }

    /** @returns Désabonnement. */
    onChange(listener: (table: McuPinConnectionTable) => void): () => void {
        return this.editor.onMcuPinTableChange(listener);
    }

    /** Schéma LibreCircuit dérivé de la table (type de pièce = clé stable). */
    diagram(): Diagram {
        return buildEditorDiagram(this.editor.canvas.getFigures?.()?.data ?? [], this.table());
    }

    /** Netlist électrique (union-find) du plan courant. */
    netlist(): Netlist {
        return buildNetlist(this.diagram());
    }
}
