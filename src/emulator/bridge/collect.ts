/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Parcours de la table MCU → liaisons (une par pièce et par rôle).
 */
import {
    isAvrBuiltinLedPin,
    isNanoRp2040BuiltinLedPin,
    resolveAvrBoardPin,
    resolveNanoRp2040Gpio,
    type AvrBoardVariant,
    type EmulatorManager,
} from "librecircuit";
import { componentRegistry } from "../../components";
import type { ComponentFigure } from "../../editor/component-figure";
import type { McuBoardPinTable, McuPinConnectionTable } from "../../editor/mcu-pin";
import { collectPeerConnections, type PortLike } from "../../editor/mcu-pin/port-connections";
import { deviceAdapterFor } from "./adapters";
import type { BridgeServices } from "./binding";
import { isAvrPin, McuDrive, type McuPinRef } from "./mcu-drive";
import { analogChannelFromPinKey } from "./pin-mapping";
import { PropertyOutput } from "./devices/outputs";
import { avrVariantOf, mcuFamilyOf, type McuFamily } from "../board-family";

type BoardProfile = { family: McuFamily; variant: AvrBoardVariant };

function boardProfile(figure: ComponentFigure): BoardProfile {
    const info = figure.getComponentInfo();
    return { family: mcuFamilyOf(info), variant: avrVariantOf(info) };
}

type PinContext = { mcu: McuDrive; mcuPinKey: string; drive: McuPinRef; adcChannel: number | undefined };

export class BindingCollector {
    /**
     * @param getFigure - Figure du plan par id (undefined si absente).
     */
    constructor(
        private readonly services: BridgeServices,
        private readonly emulator: EmulatorManager,
        private readonly getFigure: (figureId: string) => ComponentFigure | undefined,
    ) {}

    collect(table: McuPinConnectionTable): void {
        for (const board of table) {
            const figure = this.getFigure(board.figureId);
            if (figure) this.collectBoard(board, figure);
        }
    }

    private collectBoard(board: McuBoardPinTable, figure: ComponentFigure): void {
        const { family, variant } = boardProfile(figure);
        const mcu = new McuDrive(this.emulator, board.figureId, family);
        for (const pin of board.pins) {
            const drive: McuPinRef | undefined = family === "rp2040"
                ? resolveNanoRp2040Gpio(pin.pinKey)
                : resolveAvrBoardPin(pin.pinKey, variant);
            if (!drive) continue;
            this.bindBuiltinLed(mcu, pin.pinKey, drive, variant);
            const context: PinContext = {
                mcu,
                mcuPinKey: pin.pinKey,
                drive,
                adcChannel: family === "avr" ? analogChannelFromPinKey(pin.pinKey) : undefined,
            };
            for (const peer of pin.connections) {
                this.visit(context, peer.peerFigureId, peer.peerPortKey, new Set([board.figureId]));
            }
        }
    }

    private bindBuiltinLed(mcu: McuDrive, pinKey: string, drive: McuPinRef, variant: AvrBoardVariant): void {
        const builtin = mcu.family === "rp2040"
            ? (!isAvrPin(drive) && isNanoRp2040BuiltinLedPin(pinKey) ? "ledBuiltIn" : undefined)
            : (isAvrPin(drive) && isAvrBuiltinLedPin(pinKey, variant) ? "led13" : undefined);
        if (!builtin) return;
        const s = this.services;
        s.bindings.addOnce(`${mcu.figureId}|${builtin}`, () =>
            new PropertyOutput(s, mcu, mcu.figureId, drive, pinKey, builtin));
    }

    private visit(context: PinContext, figureId: string, portKey: string, visited: Set<string>): void {
        if (visited.has(figureId)) return;
        visited.add(figureId);
        const figure = this.getFigure(figureId);
        if (!figure) return;
        const info = figure.getComponentInfo();
        if (componentRegistry.isMicrocontroller(info)) return;
        const adapter = deviceAdapterFor(info);
        if (!adapter) return;

        if (adapter.kind === "pass-through") {
            for (const port of figure.getHybridPorts()) {
                const localKey = String((port as PortLike).getLocator?.()?.portId ?? "");
                if (!localKey || localKey === portKey) continue;
                for (const next of collectPeerConnections(port as PortLike)) {
                    this.visit(context, next.peerFigureId, next.peerPortKey, visited);
                }
            }
            return;
        }

        adapter.bind({
            ...context,
            figure,
            figureId,
            info,
            overlay: figure.getOverlayElement(),
            pin: portKey.trim().toUpperCase(),
            port: portKey,
        }, this.services);
    }
}
