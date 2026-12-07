/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Périphériques pilotés par plusieurs GPIO : LCD parallèle, pas-à-pas, clavier, relais.
 */
import { Hd44780, StepperSimulator } from "librecircuit";
import { BaseBinding, type BridgeServices, type DeviceBinding } from "../binding";
import { changeTouches, type McuDrive, type McuPinRef, type PinChange } from "../mcu-drive";
import type { ParallelLcdPin, StepperCoil } from "../pin-mapping";
import { LedOutput } from "./outputs";

/** HD44780 en mode 4 bits : nibble lu sur le front descendant de E. */
export class ParallelLcdBinding extends BaseBinding implements DeviceBinding {
    readonly pins: Partial<Record<ParallelLcdPin, McuPinRef>> = {};
    private readonly core: Hd44780;
    private lastEHigh: boolean | undefined;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly element: HTMLElement,
        cols: number,
        rows: number,
    ) {
        super(services, mcu, figureId);
        this.core = new Hd44780(cols, rows);
    }

    onPinChange(change: PinChange): void {
        const { e, rs, d4, d5, d6, d7 } = this.pins;
        if (!e || !changeTouches(change, e)) return;
        const high = this.mcu.isHigh(e);
        if (this.lastEHigh === high) return;
        this.lastEHigh = high;
        if (high) return;
        const bit = (ref: McuPinRef | undefined, weight: number) => (this.mcu.isHigh(ref) ? weight : 0);
        this.core.writeNibble(bit(d7, 8) | bit(d6, 4) | bit(d5, 2) | bit(d4, 1), this.mcu.isHigh(rs));
        this.show();
    }

    poll(): void {
        this.show();
    }

    private show(): void {
        (this.element as { text?: string }).text = this.core.text.join("");
    }
}

/** Moteur pas-à-pas (NEMA ou un axe du biaxial) : angle suivi bobine par bobine. */
export class StepperBinding extends BaseBinding implements DeviceBinding {
    readonly coils: Partial<Record<StepperCoil, McuPinRef>> = {};
    private readonly sim = new StepperSimulator();

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly element: HTMLElement,
        private readonly angleProp: "angle" | "outerHandAngle" | "innerHandAngle",
    ) {
        super(services, mcu, figureId);
    }

    onPinChange(): void {
        this.update();
    }

    poll(): void {
        this.update();
    }

    private update(): void {
        if (!this.mcu.avr && !this.mcu.rp) return;
        const { ap, am, bp, bm } = this.coils;
        const high = (ref: McuPinRef | undefined) => this.mcu.isHigh(ref);
        const angle = this.sim.update(high(ap), high(am), high(bp), high(bm));
        const el = this.element as unknown as Record<string, unknown>;
        el[this.angleProp] = ((angle % 360) + 360) % 360;
        if (this.angleProp === "angle") {
            el.value = `${Math.round(angle)}`;
            el.units = "deg";
        }
    }
}

/** Clavier matriciel : la ligne scannée à LOW tire les colonnes des touches enfoncées. */
export class KeypadBinding extends BaseBinding implements DeviceBinding {
    readonly hitTarget = true;
    readonly rows: Array<McuPinRef | undefined> = [undefined, undefined, undefined, undefined];
    readonly cols: Array<McuPinRef | undefined> = [undefined, undefined, undefined, undefined];
    private readonly colCount: 3 | 4;

    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, private readonly element: HTMLElement) {
        super(services, mcu, figureId);
        this.colCount = String((element as { columns?: string }).columns ?? "4") === "3" ? 3 : 4;
    }

    onPinChange(): void {
        this.scan();
    }

    poll(): void {
        this.scan();
    }

    private scan(): void {
        if (!this.mcu.avr && !this.mcu.rp) return;
        for (const col of this.cols) this.mcu.setInput(col, true);
        const pressed = readKeypadPressed(this.element);
        const keys = (this.element as { keys?: string[] }).keys ?? [];
        const stride = keys.length >= 16 ? 4 : this.colCount;
        for (let r = 0; r < 4; r++) {
            if (!this.mcu.isDrivenLow(this.rows[r])) continue;
            for (let c = 0; c < this.colCount; c++) {
                const label = keys[r * stride + c];
                if (label && pressed.has(label.toUpperCase())) this.mcu.setInput(this.cols[c], false);
            }
        }
    }
}

/** Relais KS2E : bobine ON → P1↔NO1, OFF → P1↔NC1 (recopié sur les LED de contact). */
export class RelayBinding extends BaseBinding implements DeviceBinding {
    readonly order = 10;
    coil: McuPinRef | undefined;
    common: McuPinRef | undefined;
    private leds: LedOutput[] | undefined;

    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        private readonly normallyOpenIds: readonly string[],
        private readonly normallyClosedIds: readonly string[],
    ) {
        super(services, mcu, figureId);
    }

    onPinChange(): void {
        this.update();
    }

    poll(): void {
        this.update();
    }

    reset(): void {
        const el = this.overlay();
        if (el) el.energized = false;
    }

    private update(): void {
        const energized = this.mcu.isHigh(this.coil);
        const el = this.overlay();
        if (el) {
            el.energized = energized;
            el.title = energized ? "Relais : contacts NO fermés" : "Relais : contacts NC fermés";
        }
        if (!this.common) return;
        const commonHigh = this.mcu.isHigh(this.common);
        const closed = energized ? this.normallyOpenIds : this.normallyClosedIds;
        for (const led of this.contactLeds()) {
            led.applyLevel(closed.includes(led.figureId) && commonHigh);
        }
    }

    /** LED liées aux contacts (résolues une fois : le registre est figé après la collecte). */
    private contactLeds(): LedOutput[] {
        this.leds ??= this.services.bindings.ofType(LedOutput).filter(
            (led) => this.normallyOpenIds.includes(led.figureId) || this.normallyClosedIds.includes(led.figureId),
        );
        return this.leds;
    }
}

/** Touches enfoncées sur le keypad Wokwi (shadow DOM). */
function readKeypadPressed(overlay: HTMLElement): Set<string> {
    const out = new Set<string>();
    for (const node of overlay.shadowRoot?.querySelectorAll(".pressed") ?? []) {
        const name = (node as HTMLElement).dataset?.keyName ?? node.textContent?.trim() ?? "";
        if (name) out.add(name);
    }
    return out;
}
