/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Famille de MCU (AVR / RP2040) et variante de brochage d’une carte du catalogue.
 */
import type { AvrBoardVariant } from "librecircuit";
import { isWokwiComponent, type CatalogComponentInfo } from "../components/catalog-types";

export type McuFamily = "avr" | "rp2040";

function wokwiKey(info: CatalogComponentInfo): string {
    return isWokwiComponent(info) ? info.key : "";
}

/** Famille de MCU simulée pour une carte (RP2040 = Nano RP2040 Connect). */
export function mcuFamilyOf(info: CatalogComponentInfo): McuFamily {
    return wokwiKey(info) === "nanoRp2040" ? "rp2040" : "avr";
}

/** Variante de brochage AVR (`mega` pour l’Arduino Mega, sinon `uno`). */
export function avrVariantOf(info: CatalogComponentInfo): AvrBoardVariant {
    return wokwiKey(info) === "arduinoMega" ? "mega" : "uno";
}
