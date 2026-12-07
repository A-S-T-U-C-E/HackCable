/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Défauts pédagogiques détectés sur le câblage (courts-circuits, fusibles, budget rail).
 */
import {
    detectGpioShort,
    detectNamedRailShorts,
    detectRailShorts,
    estimateShortCurrentMa,
    evaluateFuse,
    evaluateFusesForNetlist,
    evaluateRailBudget,
    TYPICAL_LOAD_MA,
    type Netlist,
} from "librecircuit";
import type { BridgeFault } from "./binding";

type Emit = (fault: BridgeFault) => void;

/** Court-circuit VCC↔GND (et fusibles associés), dès la construction de la netlist. */
export function emitRailShortFaults(netlist: Netlist, emit: Emit): void {
    const named = detectNamedRailShorts(netlist);
    if (!named.shorted) {
        const generic = detectRailShorts(netlist);
        if (!generic.shorted) return;
        emit({ code: generic.faultCode ?? "rail-short", message: generic.faultMessage ?? "Court-circuit alimentation." });
        return;
    }
    emit({ code: named.faultCode ?? "rail-short", message: named.faultMessage ?? "Court-circuit alimentation." });
    for (const fuse of evaluateFusesForNetlist(netlist)) {
        emit({ code: fuse.faultCode ?? "fuse-blown", message: fuse.faultMessage ?? `Fusible ${fuse.rail} grillé.` });
    }
}

/**
 * Budget courant du rail (MCU au repos + charges déclarées par les périphériques).
 * @param loadMa - Somme des consommations des périphériques.
 */
export function emitRailBudgetFaults(netlist: Netlist, loadMa: number, emit: Emit): void {
    const shorted = detectRailShorts(netlist).shorted;
    const result = evaluateRailBudget({ loadMa: TYPICAL_LOAD_MA.mcuIdle + loadMa, shorted });
    if (!result.faultCode || result.faultCode === "rail-short") return;
    emit({ code: result.faultCode, message: result.faultMessage ?? "Rail en défaut." });
}

/**
 * GPIO en sortie câblée directement sur un rail.
 * @returns `true` si un court-circuit a été signalé.
 */
export function emitGpioShortFault(
    netlist: Netlist,
    boardId: string,
    mcuPinKey: string,
    drivenHigh: boolean,
    emit: Emit,
): boolean {
    const short = detectGpioShort(netlist, boardId, mcuPinKey, drivenHigh);
    if (!short.shorted) return false;
    emit({ boardId, code: short.faultCode ?? "gpio-short", message: short.faultMessage ?? "Court-circuit GPIO." });
    const fuse = evaluateFuse({
        shorted: true,
        currentMa: estimateShortCurrentMa(short.faultCode === "rail-short" ? "rail" : "gpio"),
    });
    if (fuse.blown) {
        emit({ boardId, code: fuse.faultCode ?? "fuse-blown", message: fuse.faultMessage ?? "Fusible grillé." });
    }
    return true;
}
