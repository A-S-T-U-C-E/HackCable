/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Périphériques SPI : écran ILI9341, carte microSD.
 */
import { ili9341ToRgba, type Ili9341SpiDevice, type SdCardSpiDevice, type WorkerDeviceState } from "librecircuit";
import { BaseBinding, type BridgeServices, type DeviceBinding } from "../binding";
import { changeTouches, type McuDrive, type McuPinRef, type PinChange } from "../mcu-drive";

export class Ili9341Binding extends BaseBinding implements DeviceBinding {
    readonly loadMa = 40;
    dc: McuPinRef | undefined;
    cs: McuPinRef | undefined;
    private lastDcHigh: boolean | undefined;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly element: HTMLElement,
        readonly device: Ili9341SpiDevice,
    ) {
        super(services, mcu, figureId);
    }

    attach(): void {
        this.mcu.attachSpi(this.device, this.cs);
    }

    detach(): void {
        this.mcu.detachSpi(this.device.id);
    }

    onPinChange(change: PinChange): void {
        if (!this.dc || !changeTouches(change, this.dc)) return;
        const high = this.mcu.isHigh(this.dc);
        if (this.lastDcHigh === high) return;
        this.lastDcHigh = high;
        this.device.setDc(high);
    }

    poll(): void {
        if (!this.device.isDirty) return;
        this.device.clearDirty();
        this.paint();
    }

    applyWorkerState(state: WorkerDeviceState): void {
        if (state.kind !== "ili9341" || state.boardId !== this.mcu.figureId || state.deviceId !== this.device.id) return;
        this.device.pixels.set(state.pixels);
        this.device.displayOn = state.displayOn;
        this.paint();
    }

    private paint(): void {
        const canvas = (this.element as { canvas?: HTMLCanvasElement | null }).canvas ?? null;
        const ctx = canvas?.getContext("2d");
        if (!ctx) return;
        const img = ctx.createImageData(this.device.width, this.device.height);
        ili9341ToRgba(this.device, img.data);
        ctx.putImageData(img, 0, 0);
    }
}

/** Carte microSD : l’image disque est persistante (voir `PersistentDeviceState`). */
export class SdCardBinding extends BaseBinding implements DeviceBinding {
    readonly loadMa = 30;
    cs: McuPinRef | undefined;

    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, readonly device: SdCardSpiDevice) {
        super(services, mcu, figureId);
    }

    attach(): void {
        this.mcu.attachSpi(this.device, this.cs);
    }

    detach(): void {
        this.mcu.detachSpi(this.device.id);
    }
}
