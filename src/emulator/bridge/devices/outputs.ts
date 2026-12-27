/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Sorties GPIO : LED (physique), propriété booléenne, RGB, segments, servo, NeoPixel.
 */
import {
    estimateServoAngleDeg,
    evaluateLed,
    evaluateServo,
    TYPICAL_LOAD_MA,
    Ws2812Decoder,
    type AvrGpioPortName,
    type AvrPinRef,
    type WorkerDeviceState,
} from "librecircuit";
import { BaseBinding, type BridgeServices, type DeviceBinding, type WorkerNeoSpec } from "../binding";
import { changeTouches, isAvrPin, type McuDrive, type McuPinRef, type PinChange } from "../mcu-drive";
import { setComponentFaultVisual, setLedBurnedVisual } from "../../component-fault-visual";
import { emitGpioShortFault } from "../faults";
import type { RgbChannel } from "../pin-mapping";

/** Sortie suivant le niveau d’une seule broche MCU. */
abstract class PinOutput extends BaseBinding implements DeviceBinding {
    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, readonly drive: McuPinRef) {
        super(services, mcu, figureId);
    }

    onPinChange(change: PinChange): void {
        if (changeTouches(change, this.drive)) this.applyLevel(this.mcu.isHigh(this.drive));
    }

    applySnapshotPin(port: AvrGpioPortName, bit: number, high: boolean): void {
        if (isAvrPin(this.drive) && this.drive.port === port && this.drive.bit === bit) this.applyLevel(high);
    }

    abstract applyLevel(high: boolean): void;
}

/** Sortie GPIO « logique » : surveille en plus le court-circuit de la broche. */
abstract class GpioOutput extends PinOutput {
    private shortFaulted = false;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        drive: McuPinRef,
        private readonly mcuPinKey: string | undefined,
    ) {
        super(services, mcu, figureId, drive);
    }

    protected checkShort(drivenHigh: boolean): void {
        const netlist = this.services.netlist;
        if (!netlist || !this.mcuPinKey || this.shortFaulted) return;
        const emit = this.services.emitFault.bind(this.services);
        this.shortFaulted = emitGpioShortFault(netlist, this.mcu.figureId, this.mcuPinKey, drivenHigh, emit);
    }
}

/** Propriété booléenne de l’overlay (`led13`, `hasSignal`…). */
export class PropertyOutput extends GpioOutput {
    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        drive: McuPinRef,
        mcuPinKey: string | undefined,
        private readonly prop: string,
        private readonly activeLow = false,
    ) {
        super(services, mcu, figureId, drive, mcuPinKey);
    }

    applyLevel(high: boolean): void {
        this.checkShort(high);
        const el = this.overlay();
        if (el) el[this.prop] = this.activeLow ? !high : high;
    }

    reset(): void {
        const el = this.overlay();
        if (el) el[this.prop] = false;
    }
}

/** LED avec luminosité / brûlage selon la résistance série détectée. */
export class LedOutput extends GpioOutput {
    readonly loadMa = TYPICAL_LOAD_MA.led;
    private burned = false;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        drive: McuPinRef,
        mcuPinKey: string,
        private readonly activeLow: boolean,
        private readonly seriesOhms: number | undefined,
    ) {
        super(services, mcu, figureId, drive, mcuPinKey);
    }

    applyLevel(high: boolean): void {
        this.checkShort(high);
        const raw = this.overlay();
        if (!raw) return;
        const el = raw as unknown as HTMLElement & Record<string, unknown>;
        if (this.burned) {
            el.value = false;
            el.brightness = 0;
            setLedBurnedVisual(el, true, el.getAttribute("data-burn-msg") ?? "LED grillée");
            return;
        }
        const result = evaluateLed({ anodeHigh: this.activeLow ? !high : high, seriesOhms: this.seriesOhms });
        if (result.burned) {
            this.burned = true;
            el.value = false;
            el.brightness = 0;
            const msg = result.faultMessage ?? "LED grillée";
            setLedBurnedVisual(el, true, msg, true);
            this.services.emitFault({
                boardId: this.mcu.figureId,
                code: result.faultCode ?? "led-fault",
                message: msg,
            });
            return;
        }
        if (result.faultCode === "led-no-resistor") {
            setComponentFaultVisual(el, {
                kind: "overload",
                message: result.faultMessage ?? "LED sans résistance série.",
            });
        } else {
            setLedBurnedVisual(el, false);
            setComponentFaultVisual(el, null);
        }
        el.value = result.brightness > 0.02;
        el.brightness = result.brightness;
        el.title = this.seriesOhms !== undefined
            ? `LED ${Math.round(result.brightness * 100)} % (${this.seriesOhms} Ω)`
            : "LED";
    }

    reset(): void {
        this.burned = false;
        const raw = this.overlay();
        if (!raw) return;
        const el = raw as unknown as HTMLElement & Record<string, unknown>;
        el.value = false;
        setLedBurnedVisual(el, false);
        setComponentFaultVisual(el, null);
    }
}

export class RgbChannelOutput extends PinOutput {
    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, drive: McuPinRef, private readonly channel: RgbChannel) {
        super(services, mcu, figureId, drive);
    }

    applyLevel(high: boolean): void {
        const el = this.overlay();
        if (el) el[this.channel] = high ? 1 : 0;
    }

    reset(): void {
        const el = this.overlay();
        if (el) el[this.channel] = 0;
    }
}

/** Un segment d’afficheur 7 segments ou une barre de bargraph (`values[index]`). */
export class SegmentOutput extends PinOutput {
    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        drive: McuPinRef,
        private readonly index: number,
        private readonly activeLow: boolean,
    ) {
        super(services, mcu, figureId, drive);
    }

    applyLevel(high: boolean): void {
        const el = this.overlay<{ values?: number[] }>();
        if (!el) return;
        const values = el.values ? [...el.values] : [];
        while (values.length <= this.index) values.push(0);
        values[this.index] = (this.activeLow ? !high : high) ? 1 : 0;
        el.values = values;
    }

    reset(): void {
        const el = this.overlay<{ values?: number[] }>();
        if (!el || !Array.isArray(el.values) || this.index >= el.values.length) return;
        const values = [...el.values];
        values[this.index] = 0;
        el.values = values;
    }
}

/**
 * Servo : la bibliothèque Arduino `Servo` pilote Timer1 en interruptions, pas en PWM.
 * Lire OCR1A donne alors la période (~20 ms) et bloque l’angle à 180°.
 * On mesure donc la largeur d’impulsion sur la broche ; l’OCR ne sert qu’en repli `analogWrite`.
 */
export class ServoOutput extends BaseBinding implements DeviceBinding {
    private lastAngleDeg = 90;
    private riseCycle: number | undefined;
    private lastHigh: boolean | undefined;
    private measuredDeg: number | undefined;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly pwmPin: number,
        private readonly powered: boolean,
        private readonly drive: McuPinRef,
    ) {
        super(services, mcu, figureId);
    }

    onPinChange(change: PinChange): void {
        if (changeTouches(change, this.drive)) this.samplePulse();
    }

    applySnapshotPin(port: AvrGpioPortName, bit: number, _high: boolean): void {
        if (isAvrPin(this.drive) && this.drive.port === port && this.drive.bit === bit) this.samplePulse();
    }

    /** Front montant → descendant : 544 µs = 0°, 2400 µs = 180°. */
    private samplePulse(): void {
        const cycles = this.mcu.cycles();
        if (cycles === undefined) return;
        const high = this.mcu.isHigh(this.drive);
        if (this.lastHigh === high) return;
        this.lastHigh = high;
        if (high) {
            this.riseCycle = cycles;
            return;
        }
        if (this.riseCycle === undefined) return;
        const pulseUs = (cycles - this.riseCycle) / this.mcu.cyclesPerUs;
        this.riseCycle = undefined;
        if (pulseUs < 400 || pulseUs > 3000) return;
        this.measuredDeg = Math.min(180, Math.max(0, ((pulseUs - 544) / (2400 - 544)) * 180));
    }

    poll(): void {
        const runner = this.mcu.avr;
        const el = this.overlay<{ angle?: number; title?: string }>();
        if (!runner || !el) return;
        this.samplePulse();
        const commandedDeg = this.measuredDeg ?? estimateServoAngleDeg(runner.cpu, this.pwmPin, runner.speed);
        const phys = evaluateServo({ commandedDeg, powered: this.powered }, this.lastAngleDeg);
        el.angle = phys.angleDeg;
        this.lastAngleDeg = phys.angleDeg;
        const host = el as unknown as HTMLElement & { angle?: number; title?: string };
        if (phys.stalled) {
            const msg = phys.faultMessage ?? "Servo bloqué";
            host.title = msg;
            setComponentFaultVisual(host, { kind: "stalled", message: msg });
        } else {
            host.title = `Servo ${Math.round(phys.angleDeg)}°`;
            setComponentFaultVisual(host, null);
        }
    }

    reset(): void {
        this.riseCycle = undefined;
        this.lastHigh = undefined;
        this.measuredDeg = undefined;
        const el = this.overlay();
        if (!el) return;
        el.angle = 0;
        setComponentFaultVisual(el as unknown as HTMLElement, null);
    }
}

export type NeoLayout =
    | { mode: "single" }
    | { mode: "ring"; count: number }
    | { mode: "matrix"; rows: number; cols: number };

type Rgb = { r: number; g: number; b: number };
type NeoOverlay = {
    r?: number;
    g?: number;
    b?: number;
    setPixel?: (a: number, b: number | Rgb, c?: Rgb) => void;
    reset?: () => void;
};

/** NeoPixel / anneau / matrice : décodage WS2812 des fronts sur DIN. */
export class NeoPixelOutput extends BaseBinding implements DeviceBinding {
    private readonly decoder: Ws2812Decoder;
    private lastLevel: boolean | undefined;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly drive: AvrPinRef,
        private readonly layout: NeoLayout,
    ) {
        super(services, mcu, figureId);
        const count = layout.mode === "single" ? 1 : layout.mode === "ring" ? layout.count : layout.rows * layout.cols;
        this.decoder = new Ws2812Decoder(count, 16);
    }

    onPinChange(change: PinChange): void {
        if (!changeTouches(change, this.drive)) return;
        const cpu = this.mcu.avrCpu;
        if (!cpu) return;
        const high = this.mcu.isHigh(this.drive);
        if (this.lastLevel !== high) {
            this.decoder.edge(cpu.cycles, high);
            this.lastLevel = high;
        }
        this.paint();
    }

    poll(): void {
        this.paint();
    }

    applyWorkerState(state: WorkerDeviceState): void {
        if (state.kind !== "neopixel" || state.boardId !== this.mcu.figureId || state.deviceId !== this.figureId) return;
        const count = Math.min(state.colors.length, this.decoder.colors.length);
        for (let i = 0; i < count; i++) {
            const c = state.colors[i]!;
            this.decoder.colors[i] = { r: c.r, g: c.g, b: c.b };
        }
        this.paint();
    }

    neoSpec(): WorkerNeoSpec {
        return {
            boardId: this.mcu.figureId,
            deviceId: this.figureId,
            port: this.drive.port,
            bit: this.drive.bit,
            count: this.decoder.colors.length,
        };
    }

    reset(): void {
        const el = this.overlay<NeoOverlay>();
        if (!el) return;
        if (this.layout.mode === "single") {
            el.r = 0;
            el.g = 0;
            el.b = 0;
        } else {
            el.reset?.();
        }
    }

    private paint(): void {
        this.decoder.flush();
        const el = this.overlay<NeoOverlay>();
        if (!el) return;
        const colors = this.decoder.colors;
        const at = (i: number): Rgb => colors[i] ?? { r: 0, g: 0, b: 0 };
        const unit = (c: Rgb): Rgb => ({ r: c.r / 255, g: c.g / 255, b: c.b / 255 });
        if (this.layout.mode === "single") {
            const c = at(0);
            el.r = c.r;
            el.g = c.g;
            el.b = c.b;
            return;
        }
        if (!el.setPixel) return;
        if (this.layout.mode === "ring") {
            for (let i = 0; i < this.layout.count; i++) el.setPixel(i, unit(at(i)));
            return;
        }
        const { rows, cols } = this.layout;
        for (let i = 0; i < rows * cols; i++) {
            el.setPixel(Math.floor(i / cols), i % cols, unit(at(i)));
        }
    }
}
