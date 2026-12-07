/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Helpers catalogue pour pièces utilisateur (ids, entrées).
 */
import { USER_PART_ID_OFFSET, type UserPartCatalogEntry, type UserPartDefinition } from "./types";

/**
 * Alloue un id catalogue stable à partir du `type` (hash simple).
 * Plage {@link USER_PART_ID_OFFSET}+ — collision rare ; l’hôte peut surcharger.
 */
export function allocateUserPartId(type: string): number {
    let h = 0;
    for (let i = 0; i < type.length; i++) {
        h = (Math.imul(31, h) + type.charCodeAt(i)) | 0;
    }
    const positive = h === 0 ? 1 : Math.abs(h);
    return USER_PART_ID_OFFSET + (positive % 100_000);
}

/** Transforme une définition validée en entrée catalogue. */
export function toUserPartCatalogEntry(
    part: UserPartDefinition,
    id = allocateUserPartId(part.type),
): UserPartCatalogEntry {
    return { ...part, source: "user", id };
}
