/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Référence stable d’une pièce catalogue (sauvegardes, échanges).
 *
 * Les ids numériques du catalogue sont des handles runtime : les ids Fritzing
 * dépendent de l’ordre de synchronisation, ceux des pièces utilisateur d’un hash.
 * Un `PartRef` (`source` + `key`) désigne la même pièce sur tout poste.
 */
import type { PartSource } from "./catalog-types";

export type { PartSource } from "./catalog-types";

/** `key` : clé Wokwi (`led`), `moduleId` Fritzing, ou `type` de pièce utilisateur. */
export type PartRef = {
    source: PartSource;
    key: string;
};

const PART_SOURCES: readonly PartSource[] = ["wokwi", "fritzing", "user"];

/**
 * Sérialise une référence en chaîne (`wokwi:led`), utilisable comme clé de map.
 * @param ref - Référence de pièce.
 */
export function partRefToString(ref: PartRef): string {
    return `${ref.source}:${ref.key}`;
}

/**
 * Valide un objet JSON comme `PartRef`.
 * @param value - Valeur inconnue (fichier de sauvegarde).
 */
export function isPartRef(value: unknown): value is PartRef {
    if (!value || typeof value !== "object") return false;
    const { source, key } = value as Record<string, unknown>;
    return (
        typeof source === "string"
        && (PART_SOURCES as readonly string[]).includes(source)
        && typeof key === "string"
        && key.length > 0
    );
}
