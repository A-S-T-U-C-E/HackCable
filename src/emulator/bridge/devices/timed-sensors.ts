/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Capteurs à protocole temporisé : HC-SR04, DHT22, HX711, récepteur IR.
 */
import { Dht22Simulator, HcSr04Simulator, Hx711Simulator, IrReceiverSimulator } from "librecircuit";
import { BaseBinding, type BridgeServices, type DeviceBinding } from "../binding";
import { changeTouches, type McuDrive, type McuPinRef, type PinChange } from "../mcu-drive";
import { clamp, wheelControl, wheelValueControl } from "../wheel-control";

type RangedOverlay = { value?: number; min?: number; max?: number };

/** Télémètre ultrason : écho programmé sur l’horloge CPU AVR après un TRIG valide. */
export class HcSr04Binding extends BaseBinding implements DeviceBinding {
    readonly hitTarget = true;
    trig: McuPinRef | undefined;
    echo: McuPinRef | undefined;
    private readonly sim: HcSr04Simulator;
    private lastTrigHigh: boolean | undefined;
    private unwheel: (() => void) | undefined;

    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, private readonly element: HTMLElement) {
        super(services, mcu, figureId);
        const el = element as RangedOverlay;
        if (el.value === undefined) {
            el.min = 2;
            el.max = 400;
            el.value = 100;
        }
        el.min ??= 2;
        el.max ??= 400;
        this.sim = new HcSr04Simulator({ distanceCm: Number(el.value) || 100 });
    }

    attach(): void {
        this.unwheel = wheelValueControl(
            this.element,
            "Molette : distance HC-SR04 (cm)",
            { min: 2, max: 400, value: 100 },
            40,
            (cm) => this.sim.setDistanceCm(cm),
        );
    }

    detach(): void {
        this.unwheel?.();
        this.unwheel = undefined;
        this.sim.clearScheduledEcho(this.mcu.avrCpu);
        if (this.echo) this.mcu.setInput(this.echo, false);
    }

    onPinChange(change: PinChange): void {
        if (!this.trig || !changeTouches(change, this.trig)) return;
        const cpu = this.mcu.avrCpu;
        if (!cpu) return;
        const high = this.mcu.isHigh(this.trig);
        if (this.lastTrigHigh === high) return;
        this.lastTrigHigh = high;
        this.sim.onTrig(cpu.cycles, high);
        const echo = this.echo;
        if (!high && echo) this.sim.scheduleEcho(cpu, (level) => this.mcu.setInput(echo, level));
    }

    poll(): void {
        const value = (this.element as RangedOverlay).value;
        if (typeof value === "number") this.sim.setDistanceCm(value);
    }
}

type ClimateOverlay = { temperature?: number; humidity?: number };

/** DHT22 : protocole 1 fil, réponse programmée sur l’horloge CPU AVR. */
export class Dht22Binding extends BaseBinding implements DeviceBinding {
    readonly hitTarget = true;
    private readonly sim: Dht22Simulator;
    private lastHigh: boolean | undefined;
    private unwheel: (() => void) | undefined;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly element: HTMLElement,
        private readonly data: McuPinRef,
    ) {
        super(services, mcu, figureId);
        const el = element as ClimateOverlay;
        el.temperature ??= 25;
        el.humidity ??= 50;
        this.sim = new Dht22Simulator({ temperatureC: Number(el.temperature), humidity: Number(el.humidity) });
    }

    attach(): void {
        const title = "Molette : température (°C) — Maj+molette : humidité (%)";
        this.unwheel = wheelControl(this.element, title, (direction, event) => {
            const el = this.element as ClimateOverlay;
            if (event.shiftKey) el.humidity = clamp(Number(el.humidity ?? 50) + direction * 2, 0, 100);
            else el.temperature = clamp(Number(el.temperature ?? 25) + direction * 0.5, -40, 80);
            this.sim.setClimate(Number(el.temperature), Number(el.humidity));
        });
    }

    detach(): void {
        this.unwheel?.();
        this.unwheel = undefined;
        this.sim.clear(this.mcu.avrCpu);
    }

    onPinChange(change: PinChange): void {
        if (!changeTouches(change, this.data)) return;
        const cpu = this.mcu.avrCpu;
        if (!cpu) return;
        const high = !this.mcu.isDrivenLow(this.data);
        if (this.lastHigh === high) return;
        this.lastHigh = high;
        this.sim.onDataLevel(cpu.cycles, high, cpu, (level) => this.mcu.setInput(this.data, level));
    }

    poll(): void {
        const el = this.element as ClimateOverlay;
        this.sim.setClimate(Number(el.temperature ?? 25), Number(el.humidity ?? 50));
    }
}

/** Amplificateur de pesée : bit DT décalé à chaque front SCK. */
export class Hx711Binding extends BaseBinding implements DeviceBinding {
    readonly hitTarget = true;
    dt: McuPinRef | undefined;
    sck: McuPinRef | undefined;
    private readonly sim = new Hx711Simulator();
    private lastSckHigh: boolean | undefined;
    private unwheel: (() => void) | undefined;

    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, private readonly element: HTMLElement) {
        super(services, mcu, figureId);
        const el = element as RangedOverlay;
        el.value ??= 0;
        el.min = 0;
        el.max = 5000;
        this.sim.setGrams(Number(el.value));
    }

    attach(): void {
        this.unwheel = wheelValueControl(
            this.element,
            "Molette : masse HX711 (g)",
            { min: 0, max: 5000, value: 0 },
            50,
            (grams) => this.sim.setGrams(grams),
        );
    }

    detach(): void {
        this.unwheel?.();
        this.unwheel = undefined;
    }

    onPinChange(change: PinChange): void {
        if (!this.sck || !changeTouches(change, this.sck)) return;
        const high = this.mcu.isHigh(this.sck);
        if (this.lastSckHigh === high) return;
        this.lastSckHigh = high;
        this.sim.onSck(high);
        this.pushDt();
    }

    poll(): void {
        const value = (this.element as RangedOverlay).value;
        if (typeof value === "number") this.sim.setGrams(value);
        this.pushDt();
    }

    private pushDt(): void {
        if (this.dt) this.mcu.setInput(this.dt, this.sim.dtLevel);
    }
}

/** Récepteur IR : trame NEC reçue des télécommandes du plan. */
export class IrReceiverBinding extends BaseBinding implements DeviceBinding {
    private readonly sim: IrReceiverSimulator;

    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, private readonly drive: McuPinRef) {
        super(services, mcu, figureId);
        this.sim = new IrReceiverSimulator({ cyclesPerUs: mcu.cyclesPerUs });
    }

    transmit(command: number): void {
        const cycles = this.mcu.cycles();
        if (cycles !== undefined) this.sim.transmit(command, cycles);
    }

    poll(): void {
        const cycles = this.mcu.cycles();
        if (cycles !== undefined) this.mcu.setInput(this.drive, this.sim.datLevel(cycles));
    }
}
