/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Choix de la variante AVR (328P / 2560) d’une carte du catalogue.
 */

/** Variante AVR compilée pour une carte (`2560` pour les Mega, sinon `328p`). */
export type BoardAvrMcuKind = "2560" | "328p";

/**
 * Déduit la variante AVR à partir du nom de catalogue de la carte.
 * @param boardName - Nom affiché de la carte (ex. « Arduino Mega »).
 */
export function avrMcuKindForBoard(boardName: string | undefined): BoardAvrMcuKind {
    return (boardName ?? "").toLowerCase().includes("mega") ? "2560" : "328p";
}
