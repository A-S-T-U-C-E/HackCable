/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Correspondances pastille de pièce → rôle (segment, bobine, ligne clavier…).
 *
 * Fonctions pures : les clés reçues sont déjà en majuscules.
 */
import { normalizeUnoPinKey } from "librecircuit";

export type StepperCoil = "ap" | "am" | "bp" | "bm";
export type ParallelLcdPin = "rs" | "e" | "d4" | "d5" | "d6" | "d7";
export type RgbChannel = "ledRed" | "ledGreen" | "ledBlue";

export function isCathodePin(pin: string): boolean {
    return pin === "C" || pin === "K" || pin === "CATHODE" || /^C\d+$/.test(pin);
}

export function rgbChannelFromPin(pin: string): RgbChannel | undefined {
    if (pin === "R" || pin === "RED") return "ledRed";
    if (pin === "G" || pin === "GREEN") return "ledGreen";
    if (pin === "B" || pin === "BLUE") return "ledBlue";
    return undefined;
}

const SEVEN_SEGMENT_INDEX: Record<string, number> = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5, G: 6, DP: 7 };

export function sevenSegmentIndexFromPin(pin: string): number {
    return SEVEN_SEGMENT_INDEX[pin] ?? -1;
}

export function ledBarIndexFromPin(pin: string): number {
    const m = /^[AC](\d+)$/.exec(pin);
    if (!m) return -1;
    const n = Number(m[1]);
    return n >= 1 && n <= 10 ? n - 1 : -1;
}

export function dipIndexFromPin(pin: string): number {
    const m = /^([1-8])[AB]$/.exec(pin);
    return m ? Number(m[1]) - 1 : -1;
}

export function parallelLcdPinFromPin(pin: string): ParallelLcdPin | undefined {
    if (pin === "RS") return "rs";
    if (pin === "E" || pin === "EN" || pin === "ENABLE") return "e";
    if (pin === "D4") return "d4";
    if (pin === "D5") return "d5";
    if (pin === "D6") return "d6";
    if (pin === "D7") return "d7";
    return undefined;
}

export function stepperCoilFromPin(pin: string): StepperCoil | undefined {
    if (pin === "A+" || pin === "A") return "ap";
    if (pin === "A-" || pin === "A−") return "am";
    if (pin === "B+" || pin === "B") return "bp";
    if (pin === "B-" || pin === "B−") return "bm";
    return undefined;
}

/** Biaxial : `A1+` → axe extérieur, bobine A+. */
export function biaxialCoilFromPin(
    pin: string,
): { angleProp: "outerHandAngle" | "innerHandAngle"; coil: StepperCoil } | undefined {
    const m = /^([AB])([12])([+-])$/.exec(pin);
    if (!m) return undefined;
    const angleProp = m[2] === "1" ? "outerHandAngle" : "innerHandAngle";
    const coil: StepperCoil = m[1] === "A" ? (m[3] === "+" ? "ap" : "am") : (m[3] === "+" ? "bp" : "bm");
    return { angleProp, coil };
}

export function keypadRowFromPin(pin: string): number {
    const m = /^R([1-4])$/.exec(pin);
    return m ? Number(m[1]) - 1 : -1;
}

export function keypadColFromPin(pin: string): number {
    const m = /^C([1-4])$/.exec(pin);
    return m ? Number(m[1]) - 1 : -1;
}

/** Canal ADC pour A0–A15 (Uno : 0–5 ; Mega : 0–15). */
export function analogChannelFromPinKey(pinKey: string): number | undefined {
    const raw = pinKey.trim();
    const base = raw.includes(".") ? raw.slice(0, raw.indexOf(".")) : raw;
    const m = /^A(\d{1,2})$/i.exec(base);
    if (!m) {
        const uno = normalizeUnoPinKey(pinKey);
        if (!uno) return undefined;
        const m2 = /^A([0-5])$/i.exec(uno);
        return m2 ? Number(m2[1]) : undefined;
    }
    const n = Number(m[1]);
    return n >= 0 && n <= 15 ? n : undefined;
}

/** Numéro de broche digitale Uno (0–13) depuis la clé silk. */
export function unoDigitalPinNumber(pinKey: string): number | undefined {
    const key = normalizeUnoPinKey(pinKey);
    if (!key || /^A\d$/i.test(key)) return undefined;
    const n = Number(key);
    return Number.isFinite(n) && n >= 0 && n <= 13 ? n : undefined;
}
