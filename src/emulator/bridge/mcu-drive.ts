/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Accès uniforme aux broches / bus d’une carte simulée (AVR ou RP2040).
 *
 * Les périphériques du bridge ne touchent jamais un runner directement :
 * ils passent par {@link McuDrive}, qui résout le runner à chaque appel
 * (les runners sont recréés à chaque `run()`).
 */
import { PinState, type AVRIOPort, type CPU } from "avr8js";
import {
    isMegaAvrRunner,
    type AvrGpioPortName,
    type AvrPinRef,
    type AvrRunnerLike,
    type EmulatorManager,
    type I2cDevice,
    type RP2040Runner,
    type SpiDevice,
} from "librecircuit";

/** Broche pilotée : AVR (port + bit) ou RP2040 (index GPIO). */
export type McuPinRef = AvrPinRef | { gpio: number };

export function isAvrPin(ref: McuPinRef): ref is AvrPinRef {
    return "port" in ref;
}

/** Clé courte d’une broche (`B5`, `GP25`) pour dédoublonner les liaisons. */
export function pinRefKey(ref: McuPinRef): string {
    return isAvrPin(ref) ? `${ref.port}${ref.bit}` : `GP${ref.gpio}`;
}

/** Changement signalé par l’émulateur, ou resynchronisation complète. */
export type PinChange =
    | { kind: "avr"; port: AvrGpioPortName }
    | { kind: "rp"; gpio: number }
    | { kind: "sync" };

/**
 * Indique si un changement concerne une broche donnée.
 * @param change - Événement GPIO reçu.
 * @param ref - Broche suivie (absente = jamais concernée, sauf sync).
 */
export function changeTouches(change: PinChange, ref: McuPinRef | undefined): boolean {
    if (change.kind === "sync") return true;
    if (!ref) return false;
    if (change.kind === "avr") return isAvrPin(ref) && ref.port === change.port;
    return !isAvrPin(ref) && ref.gpio === change.gpio;
}

/** Fréquence RP2040 simulée (cycles / µs). */
const RP2040_CYCLES_PER_US = 125;
/** Fréquence ATmega (cycles / µs). */
const AVR_CYCLES_PER_US = 16;

export class McuDrive {
    /**
     * @param emulator - Gestionnaire multi-cartes.
     * @param figureId - Id draw2d de la carte.
     * @param family - Famille déduite du catalogue (fixe pour une figure).
     */
    constructor(
        private readonly emulator: EmulatorManager,
        readonly figureId: string,
        readonly family: "avr" | "rp2040",
    ) {}

    get avr(): AvrRunnerLike | undefined {
        return this.family === "avr" ? this.emulator.getRunner(this.figureId) : undefined;
    }

    get rp(): RP2040Runner | undefined {
        return this.family === "rp2040" ? this.emulator.getRp2040Runner(this.figureId) : undefined;
    }

    /** CPU AVR (horloge pour les capteurs à timing : HC-SR04, DHT22, NeoPixel). */
    get avrCpu(): CPU | undefined {
        return this.avr?.cpu;
    }

    get cyclesPerUs(): number {
        return this.family === "rp2040" ? RP2040_CYCLES_PER_US : AVR_CYCLES_PER_US;
    }

    /**
     * Compteur de cycles courant. RP2040 : approximé par l’horloge murale
     * (le cœur Cortex-M0 n’expose pas de compteur cumulatif simple).
     */
    cycles(): number | undefined {
        const avr = this.avr;
        if (avr) return avr.cpu.cycles;
        if (this.rp) return Math.floor(performance.now() * RP2040_CYCLES_PER_US * 1000);
        return undefined;
    }

    avrPort(name: AvrGpioPortName): AVRIOPort | undefined {
        const avr = this.avr;
        return avr ? portByName(avr, name) : undefined;
    }

    /** Niveau HIGH piloté par le firmware. */
    isHigh(ref: McuPinRef | undefined): boolean {
        if (!ref) return false;
        if (isAvrPin(ref)) return this.avrPort(ref.port)?.pinState(ref.bit) === PinState.High;
        return this.rp?.isGpioHigh(ref.gpio) ?? false;
    }

    /** Niveau LOW piloté par le firmware (entrée / pull-up ≠ LOW). */
    isDrivenLow(ref: McuPinRef | undefined): boolean {
        if (!ref) return false;
        if (isAvrPin(ref)) return this.avrPort(ref.port)?.pinState(ref.bit) === PinState.Low;
        const rp = this.rp;
        return rp ? !rp.isGpioHigh(ref.gpio) : false;
    }

    /** Force le niveau vu par le firmware sur une entrée (bouton, capteur). */
    setInput(ref: McuPinRef | undefined, high: boolean): void {
        if (!ref) return;
        if (isAvrPin(ref)) {
            this.avrPort(ref.port)?.setPin(ref.bit, high);
            return;
        }
        this.rp?.setGpioInput(ref.gpio, high);
    }

    /** Tension sur un canal ADC (AVR uniquement). */
    setAdc(channel: number, volts: number): void {
        const avr = this.avr;
        if (avr) avr.adc.channelValues[channel] = volts;
    }

    attachI2c(device: I2cDevice): void {
        this.emulator.attachI2cDevice(this.figureId, device);
    }

    detachI2c(address: number): void {
        this.avr?.bus.detachI2c(address);
        const rp = this.rp;
        rp?.bus.detachI2c(address);
        rp?.bus1.detachI2c(address);
    }

    /**
     * Branche un esclave SPI ; sélection suivie sur `cs` si câblé, sinon permanente.
     */
    attachSpi(device: SpiDevice, cs: McuPinRef | undefined): void {
        if (!cs) {
            this.emulator.attachSpiDevice(this.figureId, device, true);
            return;
        }
        this.emulator.attachSpiDevice(this.figureId, device, {
            select: false,
            cs: isAvrPin(cs) ? { kind: "avr", port: cs.port, bit: cs.bit } : { kind: "rp", gpio: cs.gpio },
        });
    }

    detachSpi(deviceId: string): void {
        this.avr?.bus.detachSpi(deviceId);
        const rp = this.rp;
        rp?.bus.detachSpi(deviceId);
        rp?.bus1.detachSpi(deviceId);
    }
}

function portByName(runner: AvrRunnerLike, name: AvrGpioPortName): AVRIOPort | undefined {
    if (isMegaAvrRunner(runner)) return runner.portByName(name);
    if (name === "B") return runner.portB;
    if (name === "C") return runner.portC;
    if (name === "D") return runner.portD;
    return undefined;
}
