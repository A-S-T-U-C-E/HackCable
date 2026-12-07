/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Entrées : boutons, interrupteurs, DIP, capteurs cliquables, potentiomètres, capteurs AO.
 */
import { luxToSensorVolts, normalizedToAdcVolts, temperatureToSensorVolts } from "librecircuit";
import { BaseBinding, type BridgeServices, type DeviceBinding, type WorkerInputSink } from "../binding";
import { isAvrPin, type McuDrive, type McuPinRef } from "../mcu-drive";
import { clamp, wheelControl } from "../wheel-control";

export type DigitalInputMode = "button" | "switch" | "dip" | "toggle";

export type DigitalInputOptions = {
    /** Index 0–7 (DipSwitch8). */
    dipIndex?: number;
    /** LED de signal du module (capteurs cliquables). */
    ledProp?: string;
    /** `true` : actif → HIGH (PIR, tilt) ; sinon actif → LOW (modules DO). */
    activeHigh?: boolean;
};

type ButtonOverlay = { pressed?: boolean; value?: number; values?: number[] };

/** Entrée logique lue sur l’overlay et forcée sur la broche MCU. */
export class DigitalInput extends BaseBinding implements DeviceBinding {
    readonly hitTarget = true;
    private toggled = false;
    private cleanups: Array<() => void> = [];

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly element: HTMLElement,
        private readonly drive: McuPinRef,
        private readonly mode: DigitalInputMode,
        private readonly options: DigitalInputOptions = {},
    ) {
        super(services, mcu, figureId);
    }

    attach(): void {
        if (this.mode === "button") {
            this.listen("button-press", () => this.mcu.setInput(this.drive, false));
            this.listen("button-release", () => this.mcu.setInput(this.drive, true));
            this.mcu.setInput(this.drive, !(this.element as ButtonOverlay).pressed);
        } else if (this.mode === "toggle") {
            this.listen("click", (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                this.toggled = !this.toggled;
                const el = this.element as ButtonOverlay;
                if (typeof el.value === "number") el.value = this.toggled ? 90 : 10;
            });
        }
    }

    detach(): void {
        for (const off of this.cleanups) off();
        this.cleanups = [];
    }

    poll(): void {
        const level = this.level();
        if (level !== undefined) this.mcu.setInput(this.drive, level);
    }

    mirrorInput(sink: WorkerInputSink): void {
        const level = this.level();
        if (level === undefined) return;
        if (isAvrPin(this.drive)) sink.setGpio(this.mcu.figureId, this.drive.port, this.drive.bit, level);
        else sink.setRpGpio(this.mcu.figureId, this.drive.gpio, level);
    }

    reset(): void {
        if (this.options.ledProp) (this.element as unknown as Record<string, unknown>)[this.options.ledProp] = false;
        this.toggled = false;
    }

    /** Niveau vu par le firmware (pull-up : relâché = HIGH). */
    private level(): boolean | undefined {
        const el = this.element as ButtonOverlay;
        switch (this.mode) {
            case "button":
                return !el.pressed;
            case "switch":
                return Number(el.value ?? 0) === 0;
            case "dip":
                return Number(el.values?.[this.options.dipIndex ?? 0] ?? 0) === 0;
            case "toggle": {
                if (this.options.ledProp) {
                    (this.element as unknown as Record<string, unknown>)[this.options.ledProp] = this.toggled;
                }
                return this.options.activeHigh ? this.toggled : !this.toggled;
            }
        }
    }

    private listen(type: string, handler: (ev: Event) => void): void {
        this.element.addEventListener(type, handler);
        this.cleanups.push(() => this.element.removeEventListener(type, handler));
    }
}

export type AnalogInputMode = "pot" | "joystick-x" | "joystick-y" | "lux" | "sensor" | "ntc";

type AnalogOverlay = {
    value?: number;
    min?: number;
    max?: number;
    xValue?: number;
    yValue?: number;
    temperature?: number;
};

/** Entrée ADC : tension calculée depuis l’overlay (curseur, joystick, molette). */
export class AnalogInput extends BaseBinding implements DeviceBinding {
    readonly hitTarget = true;
    private unwheel: (() => void) | undefined;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly element: HTMLElement,
        private readonly channel: number,
        private readonly mode: AnalogInputMode,
    ) {
        super(services, mcu, figureId);
    }

    attach(): void {
        if (this.mode !== "lux" && this.mode !== "sensor" && this.mode !== "ntc") return;
        const ntc = this.mode === "ntc";
        const title = ntc ? "Molette : température NTC (°C)" : "Molette : intensité capteur";
        this.unwheel = wheelControl(this.element, title, (direction) => {
            const el = this.element as AnalogOverlay;
            const min = Number(el.min ?? (ntc ? -10 : 0));
            const max = Number(el.max ?? (ntc ? 50 : 100));
            const step = (max - min) / 20 || 1;
            const current = Number(ntc ? (el.temperature ?? el.value ?? 25) : (el.value ?? (min + max) / 2));
            const next = clamp(current + direction * step, min, max);
            el.value = next;
            if (ntc) el.temperature = next;
        });
    }

    detach(): void {
        this.unwheel?.();
        this.unwheel = undefined;
    }

    poll(): void {
        this.mcu.setAdc(this.channel, this.volts());
    }

    mirrorInput(sink: WorkerInputSink): void {
        sink.setAdc(this.mcu.figureId, this.channel, this.volts());
    }

    private volts(): number {
        const el = this.element as AnalogOverlay;
        if (this.mode === "joystick-x") return clamp(Number(el.xValue ?? 0.5) * 5, 0, 5);
        if (this.mode === "joystick-y") return clamp(Number(el.yValue ?? 0.5) * 5, 0, 5);
        if (this.mode === "ntc") {
            const t = Number(el.temperature ?? el.value ?? 25);
            return temperatureToSensorVolts(t, Number(el.min ?? -10), Number(el.max ?? 50));
        }
        const min = Number(el.min ?? 0);
        const max = Number(el.max ?? 100);
        const ratio = (Number(el.value ?? min) - min) / (max - min || 1);
        return this.mode === "lux" ? luxToSensorVolts(ratio * 1000, 1000) : normalizedToAdcVolts(ratio);
    }
}
